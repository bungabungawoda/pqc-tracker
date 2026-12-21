import { describe, expect, it } from "vitest";
import type { TrackerPayload } from "../../src/tracker/contracts";
import type { TrackerTarget } from "../../src/tracker/model";
import {
  latestObservationFor,
  RECHECK_DAYS,
  splitTargetsForScan,
} from "./skip-unranked";

const target: TrackerTarget = {
  id: "openai",
  slug: "openai",
  name: "OpenAI",
  name_en: "OpenAI",
  hostname: "openai.com",
  category: "international-internet",
};

function run(
  day: string,
  observations: TrackerPayload["observations"],
): TrackerPayload {
  return {
    run_id: `run-${day}`,
    vantage_id: "github-overseas",
    scheduled_for: day,
    started_at: `${day}T00:00:00.000Z`,
    completed_at: `${day}T00:01:00.000Z`,
    trigger_kind: "scheduled",
    scanner_version: "1",
    observations,
  };
}

function observation(day: string, tier: number | null) {
  return {
    target_id: "openai",
    checked_at: `${day}T00:00:30.000Z`,
    verdict: tier === null ? "probe_failed" : "classical_only",
    tier,
    tier_rule_version: "2",
    tls13: true,
    pqc_supported: false,
    selected: { A: null, B: null, C: null, D: null, E: null },
    probes: {},
    error_kind: null,
    latency_ms: 100,
    probe_version: "3",
  } as unknown as TrackerPayload["observations"][number];
}

describe("skip unranked targets", () => {
  it("skips a target after three unranked runs", () => {
    const decision = splitTargetsForScan(
      [target],
      [
        run("2026-12-15", [observation("2026-12-15", null)]),
        run("2026-12-16", [observation("2026-12-16", null)]),
        run("2026-12-17", [observation("2026-12-17", null)]),
      ],
      new Date("2026-12-18T00:00:00.000Z"),
    );

    expect(decision.scan).toHaveLength(0);
    expect(decision.skipped.map((item) => item.id)).toEqual(["openai"]);
  });

  it("keeps scanning when a recent run produced a tier", () => {
    const decision = splitTargetsForScan(
      [target],
      [
        run("2026-12-16", [observation("2026-12-16", null)]),
        run("2026-12-17", [observation("2026-12-17", null)]),
        run("2026-12-18", [observation("2026-12-18", 3)]),
      ],
      new Date("2026-12-19T00:00:00.000Z"),
    );

    expect(decision.scan.map((item) => item.id)).toEqual(["openai"]);
    expect(decision.skipped).toHaveLength(0);
  });

  it("retries a skipped target after the recheck window", () => {
    const old = new Date(
      Date.parse("2026-12-01T00:00:00.000Z") +
        (RECHECK_DAYS + 1) * 24 * 60 * 60 * 1000,
    );
    const decision = splitTargetsForScan(
      [target],
      [
        run("2026-11-29", [observation("2026-11-29", null)]),
        run("2026-11-30", [observation("2026-11-30", null)]),
        run("2026-12-01", [observation("2026-12-01", null)]),
      ],
      old,
    );

    expect(decision.scan.map((item) => item.id)).toEqual(["openai"]);
  });

  it("reuses the most recent observation for a skipped target", () => {
    const older = run("2026-12-16", [observation("2026-12-16", null)]);
    const newer = run("2026-12-17", [observation("2026-12-17", null)]);

    expect(latestObservationFor([newer, older], "openai")?.checked_at).toBe(
      "2026-12-17T00:00:30.000Z",
    );
  });
});
