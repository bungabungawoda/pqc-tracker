import { classify, isPqcGroup, selectedGroup, type ProbeSet } from "../classify";
import { groupName } from "../tls-wire";
import type { ProbeOutcome } from "../types";
import type { TrackerTarget } from "./model";
import { probeFromNode } from "./node-probe";
import { tierForVerdict, TIER_RULE_VERSION } from "./tier";
import { PROBE_VERSION, TRACKER_SCANNER_VERSION } from "../version";
import { STANDARD_SPECS } from "../specs";
import type {
  TrackerObservationInput,
  TrackerPayload,
} from "./contracts";

export function buildObservation(
  target: TrackerTarget,
  probes: ProbeSet,
  checkedAt: string,
  latencyMs: number,
): TrackerObservationInput {
  const verdict = classify(probes);
  const outcomes = Object.values(probes);
  return {
    target_id: target.id,
    checked_at: checkedAt,
    verdict,
    tier: tierForVerdict(verdict),
    tier_rule_version: TIER_RULE_VERSION,
    tls13: outcomes.some(
      (outcome) =>
        outcome.kind === "server_hello" || outcome.kind === "hrr",
    ),
    pqc_supported: outcomes.some((outcome) =>
      isPqcGroup(selectedGroup(outcome)),
    ),
    selected: {
      A: selectedLabel(probes.A),
      B: selectedLabel(probes.B),
      C: selectedLabel(probes.C),
      D: selectedLabel(probes.D),
      E: selectedLabel(probes.E),
    },
    probes,
    error_kind:
      verdict === "blocked" || verdict === "probe_failed" ? verdict : null,
    latency_ms: latencyMs,
    probe_version: PROBE_VERSION,
  };
}

export async function scanTarget(
  target: TrackerTarget,
): Promise<TrackerObservationInput> {
  const started = Date.now();
  try {
    const [A, B, C, D, E] = await Promise.all([
      probeFromNode(target.hostname, STANDARD_SPECS.A),
      probeFromNode(target.hostname, STANDARD_SPECS.B),
      probeFromNode(target.hostname, STANDARD_SPECS.C),
      probeFromNode(target.hostname, STANDARD_SPECS.D),
      probeFromNode(target.hostname, STANDARD_SPECS.E),
    ]);
    return buildObservation(
      target,
      { A, B, C, D, E },
      new Date().toISOString(),
      Date.now() - started,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failed: ProbeOutcome = { kind: "error", message };
    return buildObservation(
      target,
      { A: failed, B: failed, C: failed, D: failed, E: failed },
      new Date().toISOString(),
      Date.now() - started,
    );
  }
}

export async function scanTargets(
  targets: TrackerTarget[],
  concurrency = 4,
): Promise<TrackerObservationInput[]> {
  const observations: TrackerObservationInput[] = [];
  let next = 0;

  async function worker() {
    while (next < targets.length) {
      const target = targets[next];
      next += 1;
      observations.push(await scanTarget(target));
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, worker),
  );
  return observations.sort((left, right) =>
    left.target_id.localeCompare(right.target_id),
  );
}

export function buildPayload(
  observations: TrackerObservationInput[],
  options: {
    runId: string;
    vantageId: string;
    scheduledFor: string;
    startedAt: string;
    triggerKind: "scheduled" | "manual";
  },
): TrackerPayload {
  return {
    run_id: options.runId,
    vantage_id: options.vantageId,
    scheduled_for: options.scheduledFor,
    started_at: options.startedAt,
    completed_at: new Date().toISOString(),
    trigger_kind: options.triggerKind,
    scanner_version: TRACKER_SCANNER_VERSION,
    observations,
  };
}

function selectedLabel(outcome: ProbeOutcome): string | null {
  if (outcome.kind === "hrr") {
    return outcome.selectedGroup === undefined
      ? "hrr"
      : `hrr:${groupName(outcome.selectedGroup)}`;
  }

  const group = selectedGroup(outcome);
  if (group !== undefined) return groupName(group);

  switch (outcome.kind) {
    case "tls12":
      return "tls1.2";
    case "alert":
      return `alert:${outcome.alertDescription ?? "?"}`;
    case "timeout":
      return "timeout";
    case "blocked":
      return "blocked";
    case "closed":
      return "closed";
    case "error":
      return "error";
    default:
      return null;
  }
}
