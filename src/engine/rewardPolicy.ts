// src/engine/rewardPolicy.ts
import type { StoragePort } from "./contracts";
import { addCoins, getCoins } from "./rewards";

const fallbackStorage: StoragePort = {
  getItem: () => null,
  setItem: () => {},
};

export const BOARD_RESET_COST = 5;
export const PACK_UNLOCK_COST = 100;

const purchasedPacksKey = (level: string) => `rush_hour_purchased_packs_${level}`;

export function getPurchasedPackNumbers(
  level: string,
  storage: StoragePort = fallbackStorage,
): number[] {
  try {
    const saved: unknown = JSON.parse(storage.getItem(purchasedPacksKey(level)) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved.filter((value): value is number =>
      Number.isSafeInteger(value) && value > 1,
    ))].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

/** Idempotent purchase: an already-purchased pack never charges twice. */
export function purchasePackUnlock(
  level: string,
  packNumber: number,
  storage: StoragePort = fallbackStorage,
): boolean {
  if (!Number.isSafeInteger(packNumber) || packNumber <= 1) return false;
  const purchased = getPurchasedPackNumbers(level, storage);
  if (purchased.includes(packNumber)) return true;
  if (!spendCoins(PACK_UNLOCK_COST, storage)) return false;
  storage.setItem(
    purchasedPacksKey(level),
    JSON.stringify([...purchased, packNumber].sort((a, b) => a - b)),
  );
  return true;
}

/** Device reward checks are not a security boundary; tournament settlement remains server-authoritative. */
export function spendCoins(amount: number, storage: StoragePort = fallbackStorage): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0 || getCoins(storage) < amount) return false;
  addCoins(-amount, storage);
  return true;
}

export function awardOnce(
  key: string,
  amount: number,
  storage: StoragePort = fallbackStorage,
): boolean {
  if (!Number.isSafeInteger(amount) || amount < 0 || storage.getItem(key) === "1") return false;
  storage.setItem(key, "1");
  addCoins(amount, storage);
  return true;
}