import targetsData from "../../config/tracker-targets.json";
import productData from "../../config/product-targets.json";
import trafficData from "../../config/traffic-top100.json";
import vantagesData from "../../config/tracker-vantages.json";

export type TrackerCategory =
  | "domestic-internet"
  | "international-internet"
  | "ai-cloud"
  | "ai-models"
  | "product"
  | "traffic-top100";

export interface TrackerTarget {
  id: string;
  slug: string;
  name: string;
  name_en: string;
  hostname: string;
  category: TrackerCategory;
}

export interface TrackerVantage {
  id: string;
  name: string;
  name_en: string;
  short_name: string;
  short_name_en: string;
  default: boolean;
}

export interface TrafficTopEntry {
  rank: number;
  hostname: string;
}

export interface TrafficTopList {
  source: {
    name: string;
    list_id: string;
    created_on: string;
    url: string;
    combination_method: string;
    providers: string[];
  };
  targets: TrafficTopEntry[];
}

export const TRAFFIC_TOP100 = trafficData as TrafficTopList;
export const TRACKER_TARGETS = targetsData as TrackerTarget[];
export const PRODUCT_TARGETS = productData as TrackerTarget[];
export const TRACKER_VANTAGES = vantagesData as TrackerVantage[];

const TRAFFIC_TARGETS: TrackerTarget[] = TRAFFIC_TOP100.targets.map(
  (entry) => {
    const slug = `top-${entry.rank}-${entry.hostname.replace(/[^a-z0-9]+/gi, "-")}`;
    return {
      id: `traffic-${entry.rank}`,
      slug,
      name: `${entry.hostname}（Tranco #${entry.rank}）`,
      name_en: `${entry.hostname} (Tranco #${entry.rank})`,
      hostname: entry.hostname,
      category: "traffic-top100" as const,
    };
  },
);

export const ALL_TARGETS: TrackerTarget[] = dedupeTargets([
  ...TRACKER_TARGETS,
  ...PRODUCT_TARGETS,
  ...TRAFFIC_TARGETS,
]);

export const TRACKER_SCAN_TARGETS = ALL_TARGETS;

export const TRACKER_TARGET_BY_ID = new Map(
  ALL_TARGETS.map((target) => [target.id, target]),
);

export const TRACKER_TARGET_BY_SLUG = new Map(
  ALL_TARGETS.map((target) => [target.slug, target]),
);

export const TRACKER_VANTAGE_BY_ID = new Map(
  TRACKER_VANTAGES.map((vantage) => [vantage.id, vantage]),
);

export function targetName(target: TrackerTarget, locale: "zh" | "en") {
  return locale === "en" ? target.name_en : target.name;
}

export function vantageName(vantage: TrackerVantage, locale: "zh" | "en") {
  return locale === "en" ? vantage.name_en : vantage.name;
}

function dedupeTargets(targets: TrackerTarget[]): TrackerTarget[] {
  const seen = new Set<string>();
  return targets.filter((target) => {
    if (seen.has(target.hostname)) return false;
    seen.add(target.hostname);
    return true;
  });
}
