import { describe, expect, it } from "vitest";
import { tierForVerdict } from "./tier";

describe("tracker tier", () => {
  it("maps server preference to tier 1", () => {
    expect(tierForVerdict("pqc_preferred")).toBe(1);
  });

  it("maps partial or order-dependent support to tier 2", () => {
    expect(tierForVerdict("pqc_order_dependent")).toBe(2);
    expect(tierForVerdict("pqc_supported_not_preferred")).toBe(2);
    expect(tierForVerdict("pqc_supported")).toBe(2);
  });

  it("separates classical TLS 1.3 from no TLS 1.3", () => {
    expect(tierForVerdict("classical_only")).toBe(3);
    expect(tierForVerdict("tls13_unsupported")).toBe(4);
  });

  it("does not rank failed observations", () => {
    expect(tierForVerdict("probe_failed")).toBeNull();
    expect(tierForVerdict("blocked")).toBeNull();
    expect(tierForVerdict("unknown")).toBeNull();
  });
});
