import { describe, expect, it, vi } from "vitest";
import {
  commitWalletDelta,
  ensureGuestCredential,
  getGuestCredential,
  saveGuestCredential,
  walletDelta,
} from "./tournament-device";
import { addCoins } from "./rewards";

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("cloud coin delta", () => {
  it("is not resent after a successful sync", () => {
    const s = mem();
    saveGuestCredential({ guestId: "g", token: "t" } as never, s);
    addCoins(90, s);
    expect(walletDelta(s)).toBe(90);
    commitWalletDelta(90, s);
    expect(walletDelta(s)).toBe(0);
    addCoins(-50, s);
    expect(walletDelta(s)).toBe(-50);
  });
});

it("coalesces concurrent guest registration for the same device storage", async () => {
  const s = mem();
  const credential = { id: "guest-id", token: "guest-token" };
  const register = vi.fn(async (_args: {
    data: { username: string; country: string; avatarId: string; coins: number };
  }) => credential);

  const [first, second] = await Promise.all([
    ensureGuestCredential(register, { username: "Guest", country: "", avatarId: "car", coins: 0 }, s),
    ensureGuestCredential(register, { username: "Guest", country: "", avatarId: "car", coins: 0 }, s),
  ]);

  expect(register).toHaveBeenCalledTimes(1);
  expect(first).toEqual(credential);
  expect(second).toEqual(credential);
  expect(getGuestCredential(s)).toEqual(credential);
});
