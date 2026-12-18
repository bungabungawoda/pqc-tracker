import type { ProbeSet } from "../classify";
import type { ProbeOutcome } from "../types";
import type { TrackerTarget } from "./model";
import { probeFromNode } from "./node-probe";
import { buildObservation } from "./observation";
import { TRACKER_SCANNER_VERSION } from "../version";
import { STANDARD_SPECS } from "../specs";
import type {
  TrackerObservationInput,
  TrackerPayload,
} from "./contracts";

export { buildObservation };

export async function scanTarget(
  target: TrackerTarget,
): Promise<TrackerObservationInput> {
  const started = Date.now();
  const attempts = scanAttempts();
  let probes: ProbeSet | null = null;

  try {
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      probes = await probeTarget(target);
      if (!isTransientProbeSet(probes) || attempt === attempts) break;
      await sleep(backoffMs(attempt));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    probes = failedProbeSet(message);
  }

  return buildObservation(
    target,
    probes ?? failedProbeSet("probe did not produce a result"),
    new Date().toISOString(),
    Date.now() - started,
  );
}

export async function scanTargets(
  targets: TrackerTarget[],
  concurrency = scanConcurrency(),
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

async function probeTarget(target: TrackerTarget): Promise<ProbeSet> {
  const [A, B, C, D, E] = await Promise.all([
    probeFromNode(target.hostname, STANDARD_SPECS.A),
    probeFromNode(target.hostname, STANDARD_SPECS.B),
    probeFromNode(target.hostname, STANDARD_SPECS.C),
    probeFromNode(target.hostname, STANDARD_SPECS.D),
    probeFromNode(target.hostname, STANDARD_SPECS.E),
  ]);
  return { A, B, C, D, E };
}

function failedProbeSet(message: string): ProbeSet {
  const failed: ProbeOutcome = { kind: "error", message };
  return { A: failed, B: failed, C: failed, D: failed, E: failed };
}

function isTransientProbeSet(probes: ProbeSet): boolean {
  const outcomes = Object.values(probes);
  return outcomes.every((outcome) =>
    outcome.kind === "timeout" ||
    outcome.kind === "closed" ||
    outcome.kind === "error",
  );
}

function scanConcurrency(): number {
  const value = Number(process.env.TRACKER_CONCURRENCY ?? "3");
  return Number.isInteger(value) && value > 0 ? Math.min(value, 16) : 3;
}

function scanAttempts(): number {
  const value = Number(process.env.TRACKER_ATTEMPTS ?? "3");
  return Number.isInteger(value) && value > 0 ? Math.min(value, 5) : 3;
}

function backoffMs(attempt: number): number {
  const base = Number(process.env.TRACKER_RETRY_BASE_MS ?? "1500");
  const jitter = Math.floor(Math.random() * 250);
  return Math.max(0, base) * 2 ** (attempt - 1) + jitter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

