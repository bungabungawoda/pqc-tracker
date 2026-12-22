import {
  classify,
  isPqcGroup,
  selectedGroup,
  type ProbeSet,
  type Verdict,
} from "./classify";
import { groupName } from "./tls-wire";
import {
  aggregateTier,
  tierForVerdict,
  type BaseTier,
  type Tier,
} from "./tiers";
import type { ProbeOutcome } from "./types";

export type ProbeKey = keyof ProbeSet;
export type SelectedMap = Record<ProbeKey, string | null>;
export type AggregateVerdict = Verdict | "mixed";

export interface AddressResult {
  address: string;
  verdict: Verdict;
  tier: BaseTier | null;
  tls13: boolean;
  pqc_supported: boolean;
  selected: SelectedMap;
  probes: ProbeSet;
  error_kind: string | null;
  latency_ms: number;
}

export type AddressSummary = Omit<AddressResult, "probes">;

export interface TierDistribution {
  counts: Record<BaseTier, number>;
  total: number;
  percentages: Record<BaseTier, number>;
}

export interface AddressAggregate {
  verdict: AggregateVerdict;
  tier: Tier | null;
  distribution: TierDistribution;
}

export function buildAddressResult(
  address: string,
  probes: ProbeSet,
  latencyMs: number,
): AddressResult {
  const verdict = classify(probes);
  const outcomes = Object.values(probes);
  return {
    address,
    verdict,
    tier: tierForVerdict(verdict),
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
  };
}

export function summarizeAddress(result: AddressResult): AddressSummary {
  const { probes: _probes, ...summary } = result;
  return summary;
}

export function summarizeTiers(
  addresses: Array<Pick<AddressSummary, "tier">>,
): TierDistribution {
  const counts: Record<BaseTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const address of addresses) {
    if (address.tier != null) counts[address.tier] += 1;
  }
  const total = counts[1] + counts[2] + counts[3] + counts[4];
  const percentages: Record<BaseTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  if (total > 0) {
    for (const tier of [1, 2, 3, 4] as const) {
      percentages[tier] = Math.round((counts[tier] / total) * 1000) / 10;
    }
  }
  return { counts, total, percentages };
}

export function aggregateAddresses(
  addresses: Array<Pick<AddressSummary, "tier" | "verdict">>,
): AddressAggregate {
  const tier = aggregateTier(addresses.map((address) => address.tier));
  return {
    verdict: aggregateVerdict(addresses, tier),
    tier,
    distribution: summarizeTiers(addresses),
  };
}

export function selectedLabel(outcome: ProbeOutcome): string | null {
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

function aggregateVerdict(
  addresses: Array<Pick<AddressSummary, "tier" | "verdict">>,
  tier: Tier | null,
): AggregateVerdict {
  if (tier === null) {
    return addresses.length > 0 &&
      addresses.every((address) => address.verdict === "blocked")
      ? "blocked"
      : "probe_failed";
  }

  const valid = addresses.filter((address) => address.tier != null);
  const verdicts = new Set(valid.map((address) => address.verdict));
  if (verdicts.size === 1) return valid[0].verdict;

  switch (tier) {
    case 1:
      return "pqc_preferred";
    case 1.5:
    case 2.5:
    case 3.5:
      return "mixed";
    case 2:
      return "pqc_supported";
    case 3:
      return "classical_only";
    case 4:
      return "tls13_unsupported";
  }
}
