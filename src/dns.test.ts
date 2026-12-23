import { describe, expect, it, vi } from "vitest";
import { parseDohAddresses, resolveAddresses } from "./dns";

describe("tracker DoH resolution", () => {
  it("merges A and AAAA records from resolvers", async () => {
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      const isA = url.endsWith("type=A");
      const answer = url.includes("dns.google")
        ? isA
          ? { type: 1, data: "203.0.113.10" }
          : { type: 28, data: "2001:db8::10" }
        : isA
          ? { type: 1, data: "203.0.113.10" }
          : { type: 28, data: "2001:db8:0:0:0:0:0:10" };
      return new Response(JSON.stringify({ Answer: [answer] }), {
        status: 200,
      });
    });

    await expect(resolveAddresses("example.com", fetcher)).resolves.toEqual({
      addresses: [
        { address: "203.0.113.10", family: 4 },
        { address: "2001:db8::10", family: 6 },
      ],
      resolver: "google, cloudflare, alidns",
      resolvers: ["google", "cloudflare", "alidns"],
    });
  });

  it("keeps parser output canonical", () => {
    expect(
      parseDohAddresses({
        Answer: [
          { type: 28, data: "2606:4700:0:0:0:0:0:1" },
          { type: 28, data: "2606:4700::1" },
        ],
      }),
    ).toEqual([{ address: "2606:4700::1", family: 6 }]);
  });
});
