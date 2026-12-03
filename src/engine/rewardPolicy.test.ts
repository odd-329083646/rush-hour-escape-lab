import { expect, it } from "vitest";
import type { StoragePort } from "./contracts";
import { getPurchasedPackNumbers, purchasePackUnlock } from "./rewardPolicy";
import { getCoins } from "./rewards";

function createMemoryStorage(): StoragePort {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

it("charges 100 coins once for a pack and persists the purchase", () => {
  const storage = createMemoryStorage();
  storage.setItem("rush_hour_coins", "100");

  expect(purchasePackUnlock("easy", 2, storage)).toBe(true);
  expect(getCoins(storage)).toBe(0);
  expect(getPurchasedPackNumbers("easy", storage)).toEqual([2]);

  storage.setItem("rush_hour_coins", "100");
  expect(purchasePackUnlock("easy", 2, storage)).toBe(true);
  expect(getCoins(storage)).toBe(100);
});

it("does not unlock or charge when the balance is insufficient", () => {
  const storage = createMemoryStorage();
  storage.setItem("rush_hour_coins", "99");

  expect(purchasePackUnlock("easy", 2, storage)).toBe(false);
  expect(getCoins(storage)).toBe(99);
  expect(getPurchasedPackNumbers("easy", storage)).toEqual([]);
});
