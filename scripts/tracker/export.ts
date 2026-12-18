import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TRACKER_SCAN_TARGETS } from "../../src/tracker/model";
import { buildPayload, scanTargets } from "../../src/tracker/scan";
import {
  latestObservationFor,
  loadHistory,
  splitTargetsForScan,
} from "./skip-unranked";

const output = process.env.TRACKER_OUTPUT_DIR;
if (!output) {
  throw new Error("TRACKER_OUTPUT_DIR is required");
}

const scheduledFor = chinaDate();
const startedAt = new Date().toISOString();
const now = new Date();
const history = loadHistory(output);
const { scan, skipped } = splitTargetsForScan(
  TRACKER_SCAN_TARGETS,
  history,
  now,
);
const fresh = await scanTargets(scan);
const carried = skipped
  .map((target) => latestObservationFor(history, target.id))
  .filter(
    (observation): observation is NonNullable<typeof observation> =>
      observation !== undefined,
  );
const observations = [...fresh, ...carried].sort((left, right) =>
  left.target_id.localeCompare(right.target_id),
);
const payload = buildPayload(observations, {
  runId: `run-${randomUUID()}`,
  vantageId: "github-overseas",
  scheduledFor,
  startedAt,
  triggerKind: "scheduled",
});

const [year, month, day] = scheduledFor.split("-");
const historyPath = path.join(
  output,
  "history",
  year,
  month,
  `${day}.json`,
);
fs.mkdirSync(path.dirname(historyPath), { recursive: true });
const json = `${JSON.stringify(payload, null, 2)}\n`;
fs.writeFileSync(historyPath, json);
fs.writeFileSync(path.join(output, "latest.json"), json);

const counts = new Map<string, number>();
for (const observation of observations) {
  const key =
    observation.tier === null ? "unranked" : `tier-${observation.tier}`;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
console.log(
  JSON.stringify({
    run_id: payload.run_id,
    scheduled_for: scheduledFor,
    observations: observations.length,
    skipped_unranked: skipped.map((target) => target.id),
    failed: observations
      .filter((observation) => observation.tier === null)
      .map((observation) => ({
        target_id: observation.target_id,
        verdict: observation.verdict,
        error_kind: observation.error_kind,
      })),
    summary: Object.fromEntries(counts),
  }),
);

function chinaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}
