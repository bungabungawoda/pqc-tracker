export const TIER_RULE_VERSION = "2";

export type TrackerTier = 1 | 2 | 3 | 4 | null;

export function tierForVerdict(verdict: string): TrackerTier {
  switch (verdict) {
    case "pqc_preferred":
      return 1;
    case "pqc_order_dependent":
    case "pqc_supported_not_preferred":
    case "pqc_supported":
      return 2;
    case "classical_only":
      return 3;
    case "tls13_unsupported":
      return 4;
    case "blocked":
    case "probe_failed":
      return null;
    default:
      return null;
  }
}

export function tierLabel(tier: TrackerTier, locale: "zh" | "en") {
  if (tier === 1) return locale === "en" ? "Tier 1" : "第一梯队";
  if (tier === 2) return locale === "en" ? "Tier 2" : "第二梯队";
  if (tier === 3) return locale === "en" ? "Tier 3" : "第三梯队";
  if (tier === 4) return locale === "en" ? "Tier 4" : "第四梯队";
  return locale === "en" ? "Unranked" : "待判定";
}

export function tierDescription(tier: TrackerTier, locale: "zh" | "en") {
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
