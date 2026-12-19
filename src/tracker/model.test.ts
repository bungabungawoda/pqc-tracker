import { describe, expect, it } from "vitest";
import {
  ALL_TARGETS,
  BRAND_POPULARITY_TOP100,
  TRACKER_SCAN_TARGETS,
} from "./model";

describe("tracker scan targets", () => {
  it("deduplicates the Wikipedia ranking against existing targets", () => {
    expect(BRAND_POPULARITY_TOP100.targets).toHaveLength(100);
    expect(TRACKER_SCAN_TARGETS).toHaveLength(152);
    expect(new Set(ALL_TARGETS.map((target) => target.hostname)).size).toBe(
      ALL_TARGETS.length,
    );
  });

  it("scans new ranked brands and drops the old bandwidth list", () => {
    const roblox = TRACKER_SCAN_TARGETS.find(
      (target) => target.hostname === "roblox.com",
    );

    expect(roblox).toMatchObject({
      id: "brand-7",
      category: "brand-top100",
    });
    expect(
      TRACKER_SCAN_TARGETS.some(
        (target) =>
          (target.category as string) === "traffic-top100" ||
          target.hostname === "fbcdn.net",
      ),
    ).toBe(false);
  });
});
