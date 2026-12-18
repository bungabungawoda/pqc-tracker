import { describe, expect, it } from "vitest";
import { classify, hrrPrefersPqc, strictPqcPreference } from "./classify";
import { PQC_X25519_MLKEM768, X25519 } from "./constants";
import type { ProbeOutcome } from "./types";

function serverHello(group: number): ProbeOutcome {
  return { kind: "server_hello", selectedGroup: group };
}

const tls12: ProbeOutcome = { kind: "tls12" };
const blocked: ProbeOutcome = { kind: "blocked" };
const timeout: ProbeOutcome = { kind: "timeout" };

describe("classify", () => {
  it("detects PQC preference", () => {
    expect(
      classify({
        A: serverHello(PQC_X25519_MLKEM768),
        B: serverHello(PQC_X25519_MLKEM768),
        C: serverHello(PQC_X25519_MLKEM768),
        D: serverHello(PQC_X25519_MLKEM768),
        E: serverHello(PQC_X25519_MLKEM768),
      }),
    ).toBe("pqc_preferred");
  });

  it("detects order-dependent PQC", () => {
    expect(
      classify({
        A: serverHello(PQC_X25519_MLKEM768),
        B: serverHello(X25519),
        C: serverHello(PQC_X25519_MLKEM768),
        D: serverHello(X25519),
        E: serverHello(X25519),
      }),
    ).toBe("pqc_order_dependent");
  });

  it("detects order-dependent PQC even if only B sees it", () => {
    expect(
      classify({
        A: serverHello(X25519),
        B: serverHello(PQC_X25519_MLKEM768),
        C: serverHello(PQC_X25519_MLKEM768),
        D: serverHello(X25519),
        E: serverHello(X25519),
      }),
    ).toBe("pqc_order_dependent");
  });

  it("detects PQC support without preference", () => {
    expect(
      classify({
        A: serverHello(X25519),
        B: serverHello(X25519),
        C: serverHello(PQC_X25519_MLKEM768),
        D: serverHello(X25519),
        E: serverHello(X25519),
      }),
    ).toBe("pqc_supported_not_preferred");
  });

  it("keeps the verdict inconclusive when A/B fail but PQC is seen", () => {
    expect(
      classify({
        A: timeout,
        B: timeout,
        C: serverHello(PQC_X25519_MLKEM768),
        D: serverHello(X25519),
        E: timeout,
      }),
    ).toBe("pqc_supported");
  });

  it("does not call a target classical-only when A/B failed", () => {
    expect(
      classify({
        A: timeout,
        B: timeout,
        C: timeout,
        D: serverHello(X25519),
        E: timeout,
      }),
    ).toBe("probe_failed");
  });

  it("detects classical-only", () => {
    expect(
      classify({
        A: serverHello(X25519),
        B: serverHello(X25519),
        C: { kind: "alert", alertDescription: 40 },
        D: serverHello(X25519),
        E: serverHello(X25519),
      }),
    ).toBe("classical_only");
  });

  it("detects TLS 1.2-only", () => {
    expect(
      classify({ A: tls12, B: tls12, C: tls12, D: tls12, E: tls12 }),
    ).toBe("tls13_unsupported");
  });

  it("detects TLS 1.2-only when the PQC-only probe is rejected", () => {
    expect(
      classify({
        A: tls12,
        B: tls12,
        C: { kind: "alert", alertDescription: 40 },
        D: tls12,
        E: tls12,
      }),
    ).toBe("tls13_unsupported");
  });

  it("detects blocked targets", () => {
    expect(
      classify({
        A: blocked,
        B: blocked,
        C: blocked,
        D: blocked,
        E: blocked,
      }),
    ).toBe("blocked");
  });

  it("detects failed probes", () => {
    expect(
      classify({
        A: timeout,
        B: timeout,
        C: timeout,
        D: timeout,
        E: timeout,
      }),
    ).toBe("probe_failed");
  });

  it("detects strict PQC preference from A/B", () => {
    const results = {
      A: serverHello(PQC_X25519_MLKEM768),
      B: serverHello(PQC_X25519_MLKEM768),
      C: serverHello(PQC_X25519_MLKEM768),
      D: { kind: "hrr" as const, selectedGroup: PQC_X25519_MLKEM768 },
      E: { kind: "hrr" as const, selectedGroup: PQC_X25519_MLKEM768 },
    };

    expect(classify(results)).toBe("pqc_preferred");
    expect(strictPqcPreference(results)).toBe(true);
    expect(hrrPrefersPqc(results)).toBe(true);
  });

  it("detects PQC demanded by HRR when PQC is advertised last", () => {
    const results = {
      A: serverHello(X25519),
      B: serverHello(X25519),
      C: { kind: "alert" as const, alertDescription: 40 },
      D: { kind: "hrr" as const, selectedGroup: PQC_X25519_MLKEM768 },
      E: { kind: "hrr" as const, selectedGroup: PQC_X25519_MLKEM768 },
    };

    expect(hrrPrefersPqc(results)).toBe(true);
    expect(classify(results)).toBe("pqc_supported");
  });

  it("does not call it strict when only D demands PQC", () => {
    const results = {
      A: serverHello(X25519),
      B: serverHello(X25519),
      C: { kind: "alert" as const, alertDescription: 40 },
      D: { kind: "hrr" as const, selectedGroup: PQC_X25519_MLKEM768 },
      E: serverHello(X25519),
    };

    expect(hrrPrefersPqc(results)).toBe(false);
    expect(classify(results)).toBe("pqc_supported");
  });
});
