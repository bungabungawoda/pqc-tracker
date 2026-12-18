/**
 * TLS 1.3 线格式工具。
 *
 * 这里只实现“探测”需要的最小集合：构造 ClientHello，解析 ServerHello /
 * HelloRetryRequest（HRR）。不校验证书、不派生会话密钥、不发送 Finished，
 * 因此不需要任何私钥。
 */
import {
  HRR_RANDOM_HEX,
  PQC_X25519_MLKEM768,
  SECP256R1,
  SECP256R1_MLKEM768,
  X25519,
} from "./constants";
import { MLKEM768_EK_B64, P256_PUB_B64, X25519_PUB_B64 } from "./keys";
import type { ProbeOutcome, ProbeSpec } from "./types";

// TLS 1.3 套件在前，TLS 1.2 ECDHE 套件在后，保证只支持 1.2 的站点也能回 ServerHello。
const CIPHER_SUITES = [
  0x1301, 0x1302, 0x1303, 0xc02b, 0xc02f, 0xc02c, 0xc030, 0xcca9, 0xcca8,
];
// 覆盖主流 CDN 的签名算法，避免服务器因找不到共同算法而直接 handshake_failure。
const SIGALGS = [
  0x0804, 0x0403, 0x0805, 0x0503, 0x0806, 0x0603, 0x0807, 0x0808, 0x0401,
  0x0501, 0x0601,
];

const encoder = new TextEncoder();
// 固定公钥在模块加载时解码一次；长度错误会在启动阶段直接暴露。
const HRR_RANDOM = hex(HRR_RANDOM_HEX);
const MLKEM768_EK = b64(MLKEM768_EK_B64);
const X25519_PUB = b64(X25519_PUB_B64);
const P256_PUB = b64(P256_PUB_B64);
// 0x11EC 的 key share 是“ML-KEM 封装公钥 || X25519 公钥”，
// 服务器用前半段封装共享密钥，用后半段做经典 ECDHE。
const PQC_SHARE = concat(MLKEM768_EK, X25519_PUB);

if (MLKEM768_EK.length !== 1184) {
  throw new Error(`bad ML-KEM-768 public key length: ${MLKEM768_EK.length}`);
}
if (X25519_PUB.length !== 32) {
  throw new Error(`bad X25519 public key length: ${X25519_PUB.length}`);
}
if (P256_PUB.length !== 65) {
  throw new Error(`bad P-256 public key length: ${P256_PUB.length}`);
}

function utf8(value: string): Uint8Array {
  return encoder.encode(value);
}

// ---- TLS 线格式编码：TLS 的整数一律大端，长度前缀分 1/2/3 字节 ----

function u8(value: number): Uint8Array {
  return new Uint8Array([value & 0xff]);
}

function u16(value: number): Uint8Array {
  return new Uint8Array([(value >>> 8) & 0xff, value & 0xff]);
}

function u24(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

// 1 字节长度前缀 + 内容。
function v8(bytes: Uint8Array): Uint8Array {
  return concat(u8(bytes.length), bytes);
}

// 2 字节长度前缀 + 内容。
function v16(bytes: Uint8Array): Uint8Array {
  return concat(u16(bytes.length), bytes);
}

// 扩展统一格式：2 字节 type + 2 字节长度 + body。
function ext(type: number, body: Uint8Array): Uint8Array {
  return concat(u16(type), v16(body));
}

// 每次探测都重新生成 random/session_id，避免被服务器当成重放。
function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
}

// 十六进制字符串转字节；用于 HRR 固定 random。
function hex(value: string): Uint8Array {
  if (value.length % 2 !== 0) throw new Error("hex string has odd length");
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

// base64 公钥转字节；公钥常量见 keys.ts。
function b64(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

// 只返回公钥字节，不涉及私钥；探测从不完成握手，所以无需解封装。
function shareFor(group: number): Uint8Array | null {
  if (group === PQC_X25519_MLKEM768) return PQC_SHARE;
  if (group === X25519) return X25519_PUB;
  if (group === SECP256R1) return P256_PUB;
  return null;
}

// HRR 重试前用它判断服务器要求的 group 是否有现成公钥。
export function hasShareFor(group: number | undefined): boolean {
  return group !== undefined && shareFor(group) !== null;
}

/**
 * 构造一个完整的 TLS 1.3 ClientHello（含 TLS record 头）。
 *
 * @param host SNI 中的域名，必须是已规范化的主机名
 * @param spec 声明支持的 group 顺序，以及实际预发 key share 的 group
 *
 * 记录布局：record header (5) | handshake header (4) | ClientHello body
 */
export function buildClientHello(host: string, spec: ProbeSpec): Uint8Array {
  // key_share 条目：2 字节 group + 2 字节长度 + 公钥。
  const shareEntries = spec.shares.map((group) => {
    const key = shareFor(group);
    if (!key) {
      throw new Error(`no key share for group 0x${group.toString(16)}`);
    }
    return concat(u16(group), v16(key));
  });

  const extensions = concat(
    ext(0, v16(concat(u8(0), v16(utf8(host))))), // server_name（SNI）
    ext(10, v16(concat(...spec.groups.map(u16)))), // supported_groups
    ext(13, v16(concat(...SIGALGS.map(u16)))), // signature_algorithms
    ext(43, v8(concat(u16(0x0304), u16(0x0303)))), // supported_versions：TLS 1.3 / 1.2
    ext(51, v16(concat(...shareEntries))), // key_share
    ext(16, v16(concat(v8(utf8("h2")), v8(utf8("http/1.1"))))), // ALPN
    ext(11, v8(u8(0))), // ec_point_formats：uncompressed
    ext(35, new Uint8Array()), // session_ticket
    ext(0xff01, u8(0)), // renegotiation_info
    ext(45, v8(u8(1))), // psk_key_exchange_modes：psk_ke
    ext(50, v16(concat(...SIGALGS.map(u16)))), // signature_algorithms_cert
    ext(5, concat(u8(1), u16(0), u16(0))), // status_request（OCSP）
    ext(18, new Uint8Array()), // signed_certificate_timestamp
  );

  const body = concat(
    u16(0x0303), // legacy_version：TLS 1.3 固定写 0x0303
    randomBytes(32), // ClientHello.random
    v8(randomBytes(32)), // legacy_session_id
    u16(CIPHER_SUITES.length * 2),
    concat(...CIPHER_SUITES.map(u16)),
    u8(1),
    u8(0), // compression_methods：null
    v16(extensions),
  );

  // handshake header：type=1（ClientHello）+ 3 字节长度。
  const handshake = concat(u8(1), u24(body.length), body);
  // TLS record：type=22（handshake）+ legacy record version 0x0301 + 长度。
  return concat(u8(22), u16(0x0301), v16(handshake));
}

/**
 * 从字节流中按 TLS record 逐条解析，返回第一个可判定的结果。
 *
 * 只处理 alert 和 handshake；其他 record 类型直接跳过。未消费完的字节
 * 通过 rest 返回，调用方在下次 read() 后继续拼接。
 */
export function parseTlsRecords(buffer: Uint8Array): {
  outcome?: ProbeOutcome;
  rest: Uint8Array;
} {
  let offset = 0;

  while (buffer.length - offset >= 5) {
    const type = buffer[offset];
    const length = (buffer[offset + 3] << 8) | buffer[offset + 4];
    // 头都不完整，或 record body 还没收全，等更多数据。
    if (buffer.length - offset < 5 + length) break;

    const body = buffer.slice(offset + 5, offset + 5 + length);
    offset += 5 + length;

    // alert：握手失败、协议错误等都会走这里。
    if (type === 21) {
      return {
        outcome: {
          kind: "alert",
          alertLevel: body[0] ?? 0,
          alertDescription: body[1] ?? 0,
        },
        rest: buffer.slice(offset),
      };
    }

    // handshake：只关心 ServerHello（type=2）。
    if (type === 22) {
      const outcome = parseHandshake(body);
      if (outcome) return { outcome, rest: buffer.slice(offset) };
    }
  }

  return { rest: buffer.slice(offset) };
}

// 解析 handshake 头；不是 ServerHello 或消息不完整时返回 undefined。
function parseHandshake(body: Uint8Array): ProbeOutcome | undefined {
  if (body.length < 4) return undefined;

  const type = body[0];
  const length = (body[1] << 16) | (body[2] << 8) | body[3];
  if (body.length < 4 + length) return undefined;
  if (type !== 2) return undefined;

  return parseServerHello(body.slice(4, 4 + length));
}

/**
 * 解析 ServerHello / HRR 的消息体（不含 handshake 头和 record 头）。
 *
 * ServerHello 与 HRR 的 handshake type 都是 2，只能通过固定的 HRR random
 * 区分。这里读取 selected_version 和 key_share.selected_group，这两个字段
 * 就是整个探测要的答案。
 */
export function parseServerHello(message: Uint8Array): ProbeOutcome {
  if (message.length < 38) {
    return { kind: "error", message: "short ServerHello" };
  }

  // 2 字节 legacy_version + 32 字节 random + 1 字节 session_id 长度。
  const legacyVersion = (message[0] << 8) | message[1];
  const random = message.slice(2, 34);
  let offset = 34;

  const sessionIdLength = message[offset++];
  offset += sessionIdLength;
  if (offset + 3 > message.length) {
    return { kind: "error", message: "short ServerHello" };
  }

  const cipherSuite = (message[offset] << 8) | message[offset + 1];
  offset += 2;
  offset += 1;

  // 没有扩展段时按 TLS 1.2 处理。
  if (offset + 2 > message.length) {
    return { kind: "tls12", selectedVersion: legacyVersion, cipherSuite };
  }

  const extensionsLength = (message[offset] << 8) | message[offset + 1];
  offset += 2;
  if (offset + extensionsLength > message.length) {
    return { kind: "tls12", selectedVersion: legacyVersion, cipherSuite };
  }
  const extensionsEnd = Math.min(offset + extensionsLength, message.length);

  let selectedGroup: number | undefined;
  let selectedVersion: number | undefined;

  // 扩展 51 = key_share，HRR 中它只包含 2 字节 selected_group。
  // 扩展 43 = supported_versions，TLS 1.3 选中值应为 0x0304。
  while (offset + 4 <= extensionsEnd) {
    const type = (message[offset] << 8) | message[offset + 1];
    const length = (message[offset + 2] << 8) | message[offset + 3];
    offset += 4;
    const data = message.slice(offset, offset + length);
    offset += length;

    if (type === 51 && data.length >= 2) {
      selectedGroup = (data[0] << 8) | data[1];
    }
    if (type === 43 && data.length >= 2) {
      selectedVersion = (data[0] << 8) | data[1];
    }
  }

  // RFC 8446 规定的 HRR 固定 random，是区分 HRR 与普通 ServerHello 的唯一标志。
  if (equalBytes(random, HRR_RANDOM)) {
    return { kind: "hrr", selectedGroup };
  }

  // 没有选中 TLS 1.3，按 TLS 1.2（或更低）处理。
  if (selectedVersion !== 0x0304) {
    return {
      kind: "tls12",
      selectedVersion: selectedVersion ?? legacyVersion,
      cipherSuite,
    };
  }

  // TLS 1.3 ServerHello 必须带 key_share，否则无法判断服务器选择。
  if (selectedGroup === undefined) {
    return {
      kind: "error",
      message: "TLS 1.3 ServerHello without key_share",
      selectedVersion,
      cipherSuite,
    };
  }

  return { kind: "server_hello", selectedGroup, selectedVersion, cipherSuite };
}

// 只比较 32 字节固定值，不需要常量时间。
function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// 把 group ID 转成展示名；未知 group 保留十六进制。
export function groupName(group: number | undefined): string | null {
  switch (group) {
    case PQC_X25519_MLKEM768:
      return "X25519MLKEM768";
    case SECP256R1_MLKEM768:
      return "SecP256r1MLKEM768";
    case X25519:
      return "X25519";
    case SECP256R1:
      return "secp256r1";
    default:
      return group === undefined ? null : `0x${group.toString(16)}`;
  }
}

export { HRR_RANDOM };
