import { describe, expect, it } from "vitest";
import { buildObservation } from "./scan";
import { TRACKER_TARGETS } from "./model";
import type { ProbeOutcome } from "../types";

const selected = (group: number): ProbeOutcome => ({
  kind: "server_hello",
  selectedGroup: group,
});

describe("tracker observation", () => {
  it("records the same verdict and tier as the checker", () => {
    const observation = buildObservation(
      TRACKER_TARGETS[0],
      [
        {
          address: "192.0.2.1",
          probes: {
            A: selected(0x11ec),
            B: selected(0x11ec),
            C: selected(0x11ec),
            D: { kind: "hrr", selectedGroup: 0x11ec },
            E: { kind: "hrr", selectedGroup: 0x11ec },
          },
          latencyMs: 120,
        },
      ],
      "2026-12-18T00:00:00.000Z",
      120,
    );

    expect(observation.verdict).toBe("pqc_preferred");
    expect(observation.tier).toBe(1);
    expect(observation.pqc_supported).toBe(true);
  });

  it("keeps probe failures unranked", () => {
    const failed: ProbeOutcome = { kind: "timeout" };
    const observation = buildObservation(
      TRACKER_TARGETS[0],
      [
        {
          address: "192.0.2.1",
          probes: { A: failed, B: failed, C: failed, D: failed, E: failed },
          latencyMs: 4000,
        },
      ],
      "2026-12-18T00:00:00.000Z",
      4000,
    );

    expect(observation.verdict).toBe("probe_failed");
    expect(observation.tier).toBeNull();
  });

  it("mixes different IP tiers to the best tier plus 0.5", () => {
    const classical = {
      A: selected(0x1d),
      B: selected(0x1d),
      C: { kind: "alert" as const, alertDescription: 40 },
      D: selected(0x1d),
      E: selected(0x1d),
    };
    const pqc = {
      A: selected(0x11ec),
      B: selected(0x11ec),
      C: selected(0x11ec),
      D: { kind: "hrr" as const, selectedGroup: 0x11ec },
      E: { kind: "hrr" as const, selectedGroup: 0x11ec },
    };

    const observation = buildObservation(
      TRACKER_TARGETS[0],
      [
        { address: "192.0.2.1", probes: pqc, latencyMs: 50 },
        { address: "192.0.2.2", probes: classical, latencyMs: 60 },
      ],
      "2026-12-18T00:00:00.000Z",
      120,
    );

    expect(observation.tier).toBe(1.5);
    expect(observation.verdict).toBe("mixed");
    expect(observation.addresses?.map((item) => item.tier)).toEqual([1, 3]);
  });
});
