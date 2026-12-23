import { describe, expect, it } from "vitest";
import {
  classifyAddress,
  compareAddresses,
  normalizeIpv6,
  selectBalancedAddresses,
} from "./address";

describe("tracker address formatting", () => {
  it("normalizes and sorts dual-stack addresses", () => {
    expect(normalizeIpv6("2606:4700:0:0:0:0:0:1")).toBe("2606:4700::1");
    expect(
      ["2606:4700::1", "104.16.1.2", "104.16.1.1"]
        .map((value) => classifyAddress(value)!)
        .sort((a, b) => compareAddresses(a.address, b.address))
        .map((item) => item.address),
    ).toEqual(["104.16.1.1", "104.16.1.2", "2606:4700::1"]);
  });

  it("rejects malformed addresses", () => {
    expect(normalizeIpv6("2001:db8::1::2")).toBeNull();
    expect(classifyAddress("example.com")).toBeNull();
  });

  it("balances IPv4 and IPv6 when truncating", () => {
    const addresses = [
      "104.16.1.1",
      "104.16.1.2",
      "104.16.1.3",
      "2606:4700::1",
      "2606:4700::2",
      "2606:4700::3",
    ]
      .map((value) => classifyAddress(value)!)
      .sort((a, b) => compareAddresses(a.address, b.address));
    expect(
      selectBalancedAddresses(addresses, 4).map((item) => item.address),
    ).toEqual([
      "104.16.1.1",
      "104.16.1.2",
      "2606:4700::1",
      "2606:4700::2",
    ]);
  });
});
