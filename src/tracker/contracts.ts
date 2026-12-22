import type { AggregateVerdict } from "../address-results";
import type { ProbeSet, Verdict } from "../classify";
import type { BaseTier, Tier } from "../tiers";

export interface TrackerAddressInput {
  address: string;
  verdict: Verdict;
  tier?: BaseTier | null;
  tls13: boolean;
  pqc_supported: boolean;
  selected: Record<keyof ProbeSet, string | null>;
  error_kind: string | null;
  latency_ms: number;
}

export interface TrackerAddressRow extends TrackerAddressInput {
  tier: BaseTier | null;
}

export interface TrackerObservationInput {
  target_id: string;
  checked_at: string;
  verdict: AggregateVerdict;
  tier: Tier | null;
  tier_rule_version: string;
  tls13: boolean;
  pqc_supported: boolean;
  addresses?: TrackerAddressInput[];
  selected: Record<keyof ProbeSet, string | null>;
  probes: ProbeSet;
  error_kind: string | null;
  latency_ms: number;
  probe_version: string;
}

export interface TrackerPayload {
  run_id: string;
  vantage_id: string;
  scheduled_for: string;
  started_at: string;
  completed_at: string;
  trigger_kind: "scheduled" | "manual";
  scanner_version: string;
  observations: TrackerObservationInput[];
}

export interface TrackerObservationRow {
  id: number;
  run_id: string;
  vantage_id: string;
  target_id: string;
  scheduled_for: string;
  checked_at: string;
  verdict: string;
  tier: Tier | null;
  tier_rule_version: string;
  tls13: number;
  pqc_supported: number;
  addresses_json?: string;
  selected_json: string;
  evidence_json: string;
  error_kind: string | null;
  latency_ms: number | null;
  probe_version: string;
}
