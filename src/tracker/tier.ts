import {
  aggregateTier,
  tierForVerdict,
  type BaseTier,
  type Tier,
} from "../tiers";

export const TIER_RULE_VERSION = "3";

export type TrackerTier = Tier | null;

export { aggregateTier, tierForVerdict };

export function tierLabel(tier: TrackerTier, locale: "zh" | "en") {
  if (tier === 1) return locale === "en" ? "Tier 1" : "第一梯队";
  if (tier === 1.5) return locale === "en" ? "Tier 1.5" : "1.5 梯队";
  if (tier === 2) return locale === "en" ? "Tier 2" : "第二梯队";
  if (tier === 2.5) return locale === "en" ? "Tier 2.5" : "2.5 梯队";
  if (tier === 3) return locale === "en" ? "Tier 3" : "第三梯队";
  if (tier === 3.5) return locale === "en" ? "Tier 3.5" : "3.5 梯队";
  if (tier === 4) return locale === "en" ? "Tier 4" : "第四梯队";
  return locale === "en" ? "Unranked" : "待判定";
}

export function tierDescription(tier: TrackerTier, locale: "zh" | "en") {
  if (tier === 1.5 || tier === 2.5 || tier === 3.5) {
    const best = (tier - 0.5) as BaseTier;
    return locale === "en"
      ? `Resolved IPs span multiple tiers; the best result is Tier ${best}.`
      : `不同 IP 的观测结果混合；最高为${tierLabel(best, locale)}。`;
  }
  if (tier === 1) {
    return locale === "en"
      ? "Server prefers PQC regardless of client order."
      : "改变客户端顺序后，服务器仍优先选择 PQC。";
  }
  if (tier === 2) {
    return locale === "en"
      ? "PQC is observed, but selection depends on the client or evidence is incomplete."
      : "已观察到 PQC，但依赖客户端顺序或证据不完整。";
  }
  if (tier === 3) {
    return locale === "en"
      ? "TLS 1.3 works, but only classical key exchange was observed."
      : "支持 TLS 1.3，但只观察到经典密钥交换。";
  }
  if (tier === 4) {
    return locale === "en"
      ? "TLS 1.3 was not negotiated, so hybrid PQC key exchange could not be observed."
      : "未协商到 TLS 1.3，无法观察到混合 PQC 密钥交换。";
  }
  return locale === "en"
    ? "The result cannot be classified from this observation."
    : "本次观测不足以进行梯队判断。";
}
