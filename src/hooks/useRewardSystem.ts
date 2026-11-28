import { useSyncExternalStore } from "react";
import { blApi } from "@/engine/blApi";
import { spendCoins, awardOnce } from "@/engine/rewardPolicy";

export { spendCoins, awardOnce } from "@/engine/rewardPolicy";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("rush_hour_coins_updated", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("rush_hour_coins_updated", callback);
    window.removeEventListener("storage", callback);
  };
}

export function useRewardSystem() {
  const storage = blApi.ports.storage;
  const coins = useSyncExternalStore(
    subscribe,
    () => blApi.rewards.getCoins(storage),
    () => 0,
  );
  return {
    coins,
    spend: spendCoins,
    awardOnce,
    saveLevelProgress: blApi.rewards.saveLevelProgress,
    canEnter: coins >= blApi.constants.entryFee,
  };
}