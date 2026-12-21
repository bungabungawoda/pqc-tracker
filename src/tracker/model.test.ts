import { describe, expect, it } from "vitest";
import {
  ALL_TARGETS,
  TRACKER_SCAN_TARGETS,
} from "./model";

describe("tracker scan targets", () => {
  it("keeps one target per hostname across the scan list", () => {
    expect(TRACKER_SCAN_TARGETS).toHaveLength(152);
    expect(new Set(ALL_TARGETS.map((target) => target.hostname)).size).toBe(
      ALL_TARGETS.length,
    );
  });

  it("scans moved brand targets in the two internet categories", () => {
    const roblox = TRACKER_SCAN_TARGETS.find(
      (target) => target.hostname === "roblox.com",
    );

    expect(roblox).toMatchObject({
      id: "brand-7",
      category: "international-internet",
    });
    const wechat = TRACKER_SCAN_TARGETS.find(
      (target) => target.hostname === "weixin.qq.com",
    );
    expect(wechat).toMatchObject({
      id: "brand-83",
      category: "domestic-internet",
    });
    expect(
      TRACKER_SCAN_TARGETS.some(
        (target) =>
          (target.category as string) === "traffic-top100" ||
          (target.category as string) === "brand-top100" ||
          target.hostname === "fbcdn.net",
      ),
    ).toBe(false);
  });
});
