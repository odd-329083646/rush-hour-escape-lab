// src/services/supabaseService.ts
import { supabase } from "@/integrations/supabase/client";
import type { DailyScoreDO } from "./types";
import { ensureGuestCredential as ensureDeviceGuestCredential } from "@/engine/tournament-device";
import type { GuestCredential } from "@/engine/tournament";
import { getProfile } from "@/engine/profile";
import { getCoins } from "@/engine/rewards";
import { storageService } from "./storageService";
import type { DailyScoreBest } from "@/engine/contracts";

type RegisterFn = (args: {
  data: {
    username: string;
    country: string;
    avatarId: string;
    coins: number;
  };
}) => Promise<unknown>;

export async function ensureGuestCredential(register: RegisterFn): Promise<GuestCredential> {
  const profile = getProfile(storageService);
  return ensureDeviceGuestCredential(
    register,
    {
      username: profile.username,
      country: profile.country,
      avatarId: profile.avatarId,
      coins: getCoins(storageService),
    },
    storageService,
  );
}

export async function readDailyBest(date: string): Promise<number | null> {
  return (await readDailyBestRecord(date))?.solve_time ?? null;
}

export async function readDailyBestRecord(date: string): Promise<DailyScoreBest | null> {
  const { data, error } = await supabase.rpc("daily_best_time", { p_date: date });
  if (error) throw error;
  const record = data?.[0];
  if (!record || typeof record.player_name !== "string") return null;
  const solveTime = Number(record.solve_time);
  return Number.isFinite(solveTime)
    ? { solve_time: solveTime, player_name: record.player_name }
    : null;
}

export async function writeDailyScore(score: DailyScoreDO): Promise<void> {
  const { error } = await supabase.from("daily_scores").insert(score);
  if (error) throw error;
}

export function subscribeRace(
  matchId: string,
  refresh: () => void,
  connected: (value: boolean) => void,
) {
  const channel = supabase
    .channel(`race-${matchId}`)
    .on("broadcast", { event: "refresh" }, refresh)
    .subscribe((status) => connected(status === "SUBSCRIBED"));
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeDuelInvitations(guestId: string, refresh: () => void) {
  const channel = supabase
    .channel(`duel-${guestId}`)
    .on("broadcast", { event: "refresh" }, refresh)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}