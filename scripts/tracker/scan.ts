import { TRACKER_SCAN_TARGETS } from "../../src/tracker/model";
import type { TrackerPayload } from "../../src/tracker/contracts";
import {
  buildPayload,
  scanTargets,
} from "../../src/tracker/scan";

const vantageId = process.env.TRACKER_VANTAGE_ID ?? "github-overseas";
const scheduledFor = process.env.TRACKER_SCHEDULE_DATE ?? chinaDate();
const triggerKind =
  process.env.GITHUB_EVENT_NAME === "schedule" ? "scheduled" : "manual";
const runId =
  process.env.TRACKER_RUN_ID ??
  `github-${process.env.GITHUB_RUN_ID ?? Date.now()}-${scheduledFor}`;
const startedAt = new Date().toISOString();

const observations = await scanTargets(TRACKER_SCAN_TARGETS);
const payload = buildPayload(observations, {
  runId,
  vantageId,
  scheduledFor,
  startedAt,
  triggerKind,
});

printSummary(payload);

function printSummary(payload: TrackerPayload) {
  const counts = new Map<string, number>();
  for (const observation of payload.observations) {
    const key = observation.tier === null ? "unranked" : `tier-${observation.tier}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  console.log(
    JSON.stringify({
      run_id: payload.run_id,
      vantage_id: payload.vantage_id,
      scheduled_for: payload.scheduled_for,
      observations: payload.observations.length,
      failed: payload.observations
        .filter((observation) => observation.tier === null)
        .map((observation) => ({
          target_id: observation.target_id,
          verdict: observation.verdict,
          error_kind: observation.error_kind,
        })),
      summary: Object.fromEntries(counts),
    }),
  );
}

function chinaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
