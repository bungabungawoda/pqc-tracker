import {
  aggregateAddresses,
  buildAddressResult,
  summarizeAddress,
} from "../address-results";
import type { ProbeSet } from "../classify";
import type { ProbeOutcome } from "../types";
import { PROBE_VERSION } from "../version";
import type { TrackerObservationInput } from "./contracts";
import type { TrackerTarget } from "./model";
import { TIER_RULE_VERSION } from "./tier";

export interface AddressProbeSet {
  address: string;
  probes: ProbeSet;
  latencyMs: number;
}

/**
 * 把五组探针结果整理成可入库的观测记录。
 *
 * Node 扫描器和 Worker 补扫共用这一份逻辑，避免两个观测点对同一组
 * 握手结果给出不同判定。
 */
export function buildObservation(
  target: TrackerTarget,
  addressProbes: AddressProbeSet[],
  checkedAt: string,
  latencyMs: number,
): TrackerObservationInput {
  const results = addressProbes.map(({ address, probes, latencyMs }) =>
    buildAddressResult(address, probes, latencyMs),
  );
  const addresses = results.map(summarizeAddress);
  const aggregate = aggregateAddresses(addresses);
  const first = results[0];

  return {
    target_id: target.id,
    checked_at: checkedAt,
    verdict: aggregate.verdict,
    tier: aggregate.tier,
    tier_rule_version: TIER_RULE_VERSION,
    tls13: addresses.some((address) => address.tls13),
    pqc_supported: addresses.some((address) => address.pqc_supported),
    addresses,
    selected: first?.selected ?? emptySelected(),
    probes: first?.probes ?? failedProbeSet("no resolved addresses"),
    error_kind:
      aggregate.tier === null
        ? aggregate.verdict === "blocked"
          ? "blocked"
          : "probe_failed"
        : null,
    latency_ms: latencyMs,
    probe_version: PROBE_VERSION,
  };
}

function emptySelected() {
  return { A: null, B: null, C: null, D: null, E: null };
}

function failedProbeSet(message: string): ProbeSet {
  const failed: ProbeOutcome = { kind: "error", message };
  return { A: failed, B: failed, C: failed, D: failed, E: failed };
}
