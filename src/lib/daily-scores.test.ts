import { describe, it, expect, beforeEach } from "vitest";
import type { DailyScoreRemotePort, StoragePort } from "@/engine/contracts";
import { getWorldRecordCount } from "@/engine/daily-scores";
import { getBestRecord, getBestTime, getMySolves, isSolvedOn, submitScore } from "@/lib/daily-scores";

const rows: { date: string; solve_time: number; player_name: string }[] = [];
const storage: StoragePort = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};
const remote: DailyScoreRemotePort = {
  readDailyBest: async (date) => (await remote.readDailyBestRecord(date))?.solve_time ?? null,
  readDailyBestRecord: async (date) =>
    rows
      .filter((row) => row.date === date)
      .sort((a, b) => a.solve_time - b.solve_time || a.player_name.localeCompare(b.player_name))[0] ??
    null,
  writeDailyScore: async (score) => {
    rows.push(score);
  },
};

beforeEach(() => {
  localStorage.clear();
  rows.length = 0;
});

describe("daily scores", () => {
  it("first solve of a date is a record", async () => {
    const result = await submitScore(
      { date: "2026-03-01", solve_time: 50, player_name: "a" },
      storage,
      remote,
    );
    expect(result.isRecord).toBe(true);
    expect(result.bestPlayerName).toBe("a");
  });
  it("only a strictly faster time beats the global best", async () => {
    await submitScore({ date: "2026-03-01", solve_time: 50, player_name: "a" }, storage, remote);
    expect(
      await submitScore({ date: "2026-03-01", solve_time: 60, player_name: "b" }, storage, remote),
    ).toEqual({ best: 50, bestPlayerName: "a", isRecord: false });
    expect(
      (
        await submitScore(
          { date: "2026-03-01", solve_time: 50, player_name: "d" },
          storage,
          remote,
        )
      ).isRecord,
    ).toBe(false);
    expect(
      (
        await submitScore(
          { date: "2026-03-01", solve_time: 40, player_name: "c" },
          storage,
          remote,
        )
      ).isRecord,
    ).toBe(true);
    expect(await getBestTime("2026-03-01", remote)).toBe(40);
    expect(await getBestRecord("2026-03-01", remote)).toEqual({
      solve_time: 40,
      player_name: "c",
    });
    expect(getMySolves(storage)["2026-03-01"]).toBe(40);
  });
  it("marks a date solved after a submit", async () => {
    expect(isSolvedOn("2026-03-02", storage)).toBe(false);
    await submitScore({ date: "2026-03-02", solve_time: 30, player_name: "a" }, storage, remote);
    expect(isSolvedOn("2026-03-02", storage)).toBe(true);
  });
  it("counts world records from the supplied device storage", () => {
    storage.setItem("daily_world_records", "3");
    expect(getWorldRecordCount(storage)).toBe(3);
  });
});
