import targetsData from "../../config/tracker-targets.json";
import vantagesData from "../../config/tracker-vantages.json";

export type TrackerCategory =
  | "domestic-internet"
  | "international-internet"
  | "ai-cloud"
  | "ai-models";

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
export const TRACKER_VANTAGES = vantagesData as TrackerVantage[];

export const TRACKER_TARGET_BY_ID = new Map(
  TRACKER_TARGETS.map((target) => [target.id, target]),
);

export const TRACKER_TARGET_BY_SLUG = new Map(
  TRACKER_TARGETS.map((target) => [target.slug, target]),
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
