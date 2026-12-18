import type { ProbeSet } from "../classify";

export interface TrackerObservationInput {
  target_id: string;
  checked_at: string;
  verdict: string;
  tier: number | null;
  tier_rule_version: string;
  tls13: boolean;
  pqc_supported: boolean;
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
  tier: 1 | 2 | 3 | 4 | null;
  tier_rule_version: string;
  tls13: number;
  pqc_supported: number;
  selected_json: string;
  evidence_json: string;
  error_kind: string | null;
  latency_ms: number | null;
  probe_version: string;
}
