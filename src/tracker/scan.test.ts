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
      {
        A: selected(0x11ec),
        B: selected(0x11ec),
        C: selected(0x11ec),
        D: { kind: "hrr", selectedGroup: 0x11ec },
        E: { kind: "hrr", selectedGroup: 0x11ec },
      },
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
      { A: failed, B: failed, C: failed, D: failed, E: failed },
      "2026-12-18T00:00:00.000Z",
      4000,
    );

    expect(observation.verdict).toBe("probe_failed");
    expect(observation.tier).toBeNull();
  });
});
