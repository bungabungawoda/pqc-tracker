import targetsData from "../../config/tracker-targets.json";
import productData from "../../config/product-targets.json";
import popularityData from "../../config/brand-popularity-top100.json";
import vantagesData from "../../config/tracker-vantages.json";

export type TrackerCategory =
  | "domestic-internet"
  | "international-internet"
  | "ai-cloud"
  | "ai-models"
  | "product"
  | "brand-top100";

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

export interface BrandPopularityEntry {
  rank: number;
  hostname: string;
  name: string;
  name_en: string;
}

export interface BrandPopularityTopList {
  source: {
    name: string;
    period_start: string;
    period_end: string;
    projects: string[];
    access: string;
    generated_on: string;
    description: string;
  };
  targets: BrandPopularityEntry[];
}

export const BRAND_POPULARITY_TOP100 =
  popularityData as BrandPopularityTopList;
export const TRACKER_TARGETS = targetsData as TrackerTarget[];
export const PRODUCT_TARGETS = productData as TrackerTarget[];
export const TRACKER_VANTAGES = vantagesData as TrackerVantage[];

const BRAND_POPULARITY_TARGETS: TrackerTarget[] =
  BRAND_POPULARITY_TOP100.targets.map(
  (entry) => {
    const slug = `brand-${entry.rank}-${entry.hostname.replace(/[^a-z0-9]+/gi, "-")}`;
    return {
      id: `brand-${entry.rank}`,
      slug,
      name: entry.name,
      name_en: entry.name_en,
      hostname: entry.hostname,
      category: "brand-top100" as const,
    };
  },
);

export const ALL_TARGETS: TrackerTarget[] = dedupeTargets([
  ...TRACKER_TARGETS,
  ...PRODUCT_TARGETS,
  ...BRAND_POPULARITY_TARGETS,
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
