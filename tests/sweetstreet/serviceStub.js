import { SHOP_UPGRADES } from '/src/apps/sweetstreet/sweetPlayData.js';

export function getShopProgress(state) {
  const star = state?.star ?? 1;
  const exp = state?.exp ?? 0;
  const rule = SHOP_UPGRADES.find((r) => r.fromStar === star);
  return {
    star, exp, atMax: !rule, expNeeded: rule?.expNeeded ?? null,
    heartCost: rule?.heartCost ?? null,
    prevExpNeeded: SHOP_UPGRADES.find((r) => r.fromStar === star - 1)?.expNeeded ?? 0,
    expEnough: Boolean(rule && exp >= rule.expNeeded),
  };
}

export async function submitRunResult(id, shopId, result) {
  return { companion: { id, hearts: result.totalHearts }, shopState: { star: 5, exp: result.expGain } };
}

export async function upgradeShopStar() {
  return { ok: false, reason: 'max' };
}
