export type BaseTier = 1 | 2 | 3 | 4;
export type MixedTier = 1.5 | 2.5 | 3.5;
export type Tier = BaseTier | MixedTier;

export function tierForVerdict(verdict: string): BaseTier | null {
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
    default:
      return null;
  }
}

/**
 * 多个 IP 的观察结果合成站点梯队。
 *
 * 全部落在同一梯队时保持原梯队；出现混合时取最高（数字最小）梯队加 0.5。
 * 没有有效结果的 IP 不参与计算。
 */
export function aggregateTier(
  tiers: Array<BaseTier | null | undefined>,
): Tier | null {
  const valid = tiers.filter((tier): tier is BaseTier => tier != null);
  if (valid.length === 0) return null;

  const best = Math.min(...valid);
  const allSame = valid.every((tier) => tier === best);
  return allSame ? (best as BaseTier) : ((best + 0.5) as MixedTier);
}

export function allTiers(): Tier[] {
  return [1, 1.5, 2, 2.5, 3, 3.5, 4];
}
