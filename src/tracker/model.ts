import targetsData from "../../config/tracker-targets.json";
import productData from "../../config/product-targets.json";
import vantagesData from "../../config/tracker-vantages.json";

export type TrackerCategory =
  | "domestic-internet"
  | "international-internet";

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

export const TRACKER_TARGETS = targetsData as TrackerTarget[];
export const PRODUCT_TARGETS = productData as TrackerTarget[];
export const TRACKER_VANTAGES = vantagesData as TrackerVantage[];

export const ALL_TARGETS: TrackerTarget[] = dedupeTargets([
  ...TRACKER_TARGETS,
  ...PRODUCT_TARGETS,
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
