import { classify, isPqcGroup, selectedGroup, type ProbeSet } from "../classify";
import { groupName } from "../tls-wire";
import type { ProbeOutcome } from "../types";
import { PROBE_VERSION } from "../version";
import type { TrackerObservationInput } from "./contracts";
import type { TrackerTarget } from "./model";
import { TIER_RULE_VERSION, tierForVerdict } from "./tier";

/**
 * 把五组探针结果整理成可入库的观测记录。
 *
 * Node 扫描器和 Worker 补扫共用这一份逻辑，避免两个观测点对同一组
 * 握手结果给出不同判定。
 */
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
    case "unreachable":
      return "unreachable";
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
