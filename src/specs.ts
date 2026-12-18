/**
 * 标准 A~E 探针定义。Worker 和本地 live-probe 脚本共用，避免两份配置漂移。
 *
 * 五组探针的差异只在 supported_groups 顺序和预发 key_share。
 * P-256 只声明不预发，用来兼容只支持 TLS 1.2 的站点。
 */
import { PQC_X25519_MLKEM768, SECP256R1, X25519 } from "./constants";
import type { ProbeSpec } from "./types";

export const STANDARD_SPECS: Record<
  "A" | "B" | "C" | "D" | "E",
  ProbeSpec
> = {
  // 浏览器式请求：PQC 在前，且预发 PQC + X25519。
  A: {
    name: "A",
    groups: [PQC_X25519_MLKEM768, X25519, SECP256R1],
    shares: [PQC_X25519_MLKEM768, X25519],
  },
  // 反转顺序：验证服务器是否跟随客户端顺序。
  B: {
    name: "B",
    groups: [X25519, PQC_X25519_MLKEM768, SECP256R1],
    shares: [X25519, PQC_X25519_MLKEM768],
  },
  // 只提供 PQC：验证服务器是否接受。
  C: {
    name: "C",
    groups: [PQC_X25519_MLKEM768],
    shares: [PQC_X25519_MLKEM768],
  },
  // PQC 排第一但不预发：验证服务器是否发 HRR。
  D: {
    name: "D",
    groups: [PQC_X25519_MLKEM768, X25519, SECP256R1],
    shares: [X25519],
    retryHrr: false,
  },
  // PQC 排最后且不预发：验证服务器是否仍发 HRR。
  E: {
    name: "E",
    groups: [X25519, PQC_X25519_MLKEM768, SECP256R1],
    shares: [X25519],
    retryHrr: false,
  },
};
