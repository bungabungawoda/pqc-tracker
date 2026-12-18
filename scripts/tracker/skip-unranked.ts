import fs from "node:fs";
import path from "node:path";
import type { TrackerTarget } from "../../src/tracker/model";
import type { TrackerPayload } from "../../src/tracker/contracts";

/**
 * 连续多次没有梯队的目标不再占用 GitHub Runner 的扫描时间。
 *
 * 判据只看最近的 GitHub 观测：连续 N 次都是 NULL 才跳过。跳过不是永久
 * 放弃，而是把这些目标交给 Cloudflare 边缘补扫，并每隔若干天回到
 * GitHub 重试一次，避免网络策略变化后一直漏扫。
 */
export const UNRANKED_STREAK = 3;
export const RECHECK_DAYS = 7;

export interface SkipDecision {
  scan: TrackerTarget[];
  skipped: TrackerTarget[];
}

export function splitTargetsForScan(
  targets: TrackerTarget[],
  history: TrackerPayload[],
  now: Date,
): SkipDecision {
  const byTarget = new Map<string, TrackerPayload["observations"]>();
  for (const run of [...history].sort((left, right) =>
    left.scheduled_for.localeCompare(right.scheduled_for),
  )) {
    for (const observation of run.observations) {
      const list = byTarget.get(observation.target_id) ?? [];
      list.push(observation);
      byTarget.set(observation.target_id, list);
    }
  }

  const scan: TrackerTarget[] = [];
  const skipped: TrackerTarget[] = [];
  for (const target of targets) {
    if (shouldSkip(byTarget.get(target.id) ?? [], now)) skipped.push(target);
    else scan.push(target);
  }
  return { scan, skipped };
}

function shouldSkip(
  observations: TrackerPayload["observations"],
  now: Date,
): boolean {
  if (observations.length < UNRANKED_STREAK) return false;

  const recent = observations.slice(-UNRANKED_STREAK);
  if (recent.some((observation) => observation.tier !== null)) return false;

  const lastChecked = new Date(
    observations[observations.length - 1].checked_at,
  ).getTime();
  if (!Number.isFinite(lastChecked)) return false;

  const ageMs = now.getTime() - lastChecked;
  return ageMs < RECHECK_DAYS * 24 * 60 * 60 * 1000;
}

export function loadHistory(output: string): TrackerPayload[] {
  const root = path.join(output, "history");
  if (!fs.existsSync(root)) return [];

  const files: string[] = [];
  for (const year of fs.readdirSync(root)) {
    const yearPath = path.join(root, year);
    if (!fs.statSync(yearPath).isDirectory()) continue;
    for (const month of fs.readdirSync(yearPath)) {
      const monthPath = path.join(yearPath, month);
      if (!fs.statSync(monthPath).isDirectory()) continue;
      for (const file of fs.readdirSync(monthPath)) {
        if (file.endsWith(".json")) files.push(path.join(monthPath, file));
      }
    }
  }

  return files
    .sort()
    .slice(-30)
    .map((file) => JSON.parse(fs.readFileSync(file, "utf8")) as TrackerPayload);
}

/**
 * 取某个目标在 GitHub 观测点上的最近一条观测。
 *
 * 被跳过的目标仍然要出现在 `latest.json` 里，否则 Worker 会以为这个目标
 * 从未采集过，历史页和“确认变化”都会断档。这里沿用旧观测，只更新本次
 * 运行的日期归属，不伪造新的探测结果。
 */
export function latestObservationFor(
  history: TrackerPayload[],
  targetId: string,
  vantageId = "github-overseas",
) {
  let latest: TrackerPayload["observations"][number] | undefined;
  for (const run of history) {
    if (run.vantage_id !== vantageId) continue;
    for (const observation of run.observations) {
      if (observation.target_id !== targetId) continue;
      if (
        latest === undefined ||
        observation.checked_at > latest.checked_at
      ) {
        latest = observation;
      }
    }
  }
  return latest;
}
