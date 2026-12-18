/**
 * 结果判定：把 A~E 五组探测结果映射成 verdict。
 *
 * 判定只依赖服务器实际选中的 group，不依赖证书、签名算法或 HTTP 行为。
 */
import { PQC_X25519_MLKEM768, SECP256R1_MLKEM768 } from "./constants";
import type { ProbeOutcome } from "./types";

export type Verdict =
  | "pqc_preferred"
  | "pqc_order_dependent"
  | "pqc_supported"
  | "pqc_supported_not_preferred"
  | "classical_only"
  | "tls13_unsupported"
  | "blocked"
  | "probe_failed";

export interface ProbeSet {
  A: ProbeOutcome;
  B: ProbeOutcome;
  C: ProbeOutcome;
  D: ProbeOutcome;
  E: ProbeOutcome;
}

// 只有 ServerHello 和 HRR 才携带“服务器选中的 group”。
export function selectedGroup(outcome: ProbeOutcome): number | undefined {
  return outcome.kind === "server_hello" || outcome.kind === "hrr"
    ? outcome.selectedGroup
    : undefined;
}

// 0x11EC = X25519MLKEM768，0x11EB = SecP256r1MLKEM768。
export function isPqcGroup(group: number | undefined): boolean {
  return group === PQC_X25519_MLKEM768 || group === SECP256R1_MLKEM768;
}

function bothSelectPqc(a: ProbeOutcome, b: ProbeOutcome): boolean {
  return isPqcGroup(selectedGroup(a)) && isPqcGroup(selectedGroup(b));
}

// A/B 都选 PQC：服务器不依赖客户端把哪个 share 放在前面。
export function strictPqcPreference(results: ProbeSet): boolean {
  return bothSelectPqc(results.A, results.B);
}

// D/E 都通过 HRR 要求 PQC：即使 PQC 排在最后且没有预发 share，服务器仍坚持 PQC。
export function hrrPrefersPqc(results: ProbeSet): boolean {
  return bothSelectPqc(results.D, results.E);
}

/**
 * 判定优先级：
 *   1. 全部 blocked -> blocked
 *   2. A/B 都是 TLS 1.2 -> tls13_unsupported
 *   3. 全部是网络错误 -> probe_failed
 *   4. A/B 都拿到 ServerHello -> 比较两者选择
 *   5. A/B 不完整 -> 用 C/D/E 做降级判断
 */
export function classify(results: ProbeSet): Verdict {
  const outcomes = [results.A, results.B, results.C, results.D, results.E];

  // 五组都被运行时拒绝，说明目标落在 Cloudflare 禁止连接的地址段。
  if (outcomes.every((outcome) => outcome.kind === "blocked")) {
    return "blocked";
  }

  if (results.A.kind === "tls12" && results.B.kind === "tls12") {
    return "tls13_unsupported";
  }

  if (
    outcomes.every(
      (outcome) =>
        outcome.kind === "error" ||
        outcome.kind === "timeout" ||
        outcome.kind === "unreachable" ||
        outcome.kind === "closed",
    )
  ) {
    return "probe_failed";
  }

  const a = selectedGroup(results.A);
  const b = selectedGroup(results.B);
  const c = selectedGroup(results.C);
  const d = selectedGroup(results.D);
  const e = selectedGroup(results.E);
  const aOk = results.A.kind === "server_hello";
  const bOk = results.B.kind === "server_hello";

  // A/B 是主判据：两者都拿到 TLS 1.3 ServerHello 时才比较“是否跟随客户端顺序”。
  if (aOk && bOk) {
    if (isPqcGroup(a) && isPqcGroup(b)) return "pqc_preferred";
    if (isPqcGroup(a) || isPqcGroup(b)) return "pqc_order_dependent";
    if (isPqcGroup(c)) return "pqc_supported_not_preferred";
    if (isPqcGroup(d) || isPqcGroup(e)) return "pqc_supported";
    return "classical_only";
  }

  // A/B 都没有最终 ServerHello 时，HRR 是唯一证据；只要 D/E 指向 PQC 就判 preferred。
  if ((isPqcGroup(d) || isPqcGroup(e)) && !aOk && !bOk) {
    return "pqc_preferred";
  }
  // 任意一组看到 PQC 都说明服务器至少支持，但证据不足以判断偏好。
  if (
    isPqcGroup(a) ||
    isPqcGroup(b) ||
    isPqcGroup(c) ||
    isPqcGroup(d) ||
    isPqcGroup(e)
  ) {
    return "pqc_supported";
  }

  return "probe_failed";
}
