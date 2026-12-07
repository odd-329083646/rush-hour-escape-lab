import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  IS_OFFLINE_MODE,
  loadPuzzlesAsync,
  getPuzzlePacks,
  getPuzzlesForTier,
  TIERS,
  type PuzzleRaw,
} from "@/engine/game";
import { puzzleRepository } from "@/services/puzzleRepository";

const JSON_PATH = path.resolve(process.cwd(), "public/puzzles.json");

function readRawPuzzles(): unknown {
  return JSON.parse(readFileSync(JSON_PATH, "utf-8"));
}

afterEach(() => vi.unstubAllGlobals());

describe("public/puzzles.json", () => {
  const data = readRawPuzzles();

  it("is a single valid JSON array", () => {
    expect(Array.isArray(data)).toBe(true);
  });

  it("has at least one puzzle and every entry is playable", () => {
    const list = data as PuzzleRaw[];
    expect(list.length).toBeGreaterThan(0);
    for (const p of list) {
      expect(typeof p.par).toBe("number");
      expect(p.par).toBeGreaterThan(0);
      expect(p.cars.some((c) => c.id === "X")).toBe(true);
      for (const c of p.cars) {
        expect(["h", "v"]).toContain(c.dir);
        expect(c.row).toBeGreaterThanOrEqual(0);
        expect(c.row).toBeLessThanOrEqual(5);
        expect(c.col).toBeGreaterThanOrEqual(0);
        expect(c.col).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe("loadPuzzlesAsync", () => {
  it("sorts the loaded catalogue and inflates vehicle definitions", async () => {
    const raw: PuzzleRaw[] = [
      {
        par: 20,
        cars: [
          { id: "X", row: 2, col: 0, dir: "h" },
          { id: "O", row: 0, col: 2, dir: "v" },
        ],
      },
      { par: 5, cars: [{ id: "X", row: 2, col: 3, dir: "h" }] },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 })),
    );
    const loaded = await loadPuzzlesAsync(puzzleRepository);
    expect(loaded.map((p) => p.par)).toEqual([5, 20]);
    expect(loaded.map((p) => p.globalLevelNumber)).toEqual([1, 2]);
    expect(loaded.map((p) => p.sourceIndex)).toEqual([1, 0]);
    // every car got its full definition inflated from CAR_DEFAULTS
    for (const p of loaded)
      for (const c of p.cars) {
        expect(c.name).toBeTruthy();
        expect(c.color).toBeTruthy();
        expect([2, 3]).toContain(c.len);
      }
    expect(IS_OFFLINE_MODE).toBe(false);
  });

  it("assigns 1,300 puzzles to 26 difficulty-progressing packs", async () => {
    const raw = readRawPuzzles() as PuzzleRaw[];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 })),
    );

    const loaded = await loadPuzzlesAsync(puzzleRepository);

    const packs = getPuzzlePacks(loaded);
    expect(loaded).toHaveLength(1300);
    expect(packs).toHaveLength(26);
    expect(packs.map((pack) => pack.levels.length)).toEqual(Array(26).fill(50));
    expect(packs.flatMap((pack) => pack.levels.map((puzzle) => puzzle.globalLevelNumber))).toEqual(
      Array.from({ length: 1300 }, (_, index) => index + 1),
    );
    const progressIndices = packs.flatMap((pack) =>
      pack.levels.map((puzzle) => puzzle.progressIdx),
    );
    expect(new Set(progressIndices).size).toBe(1300);
    expect([...progressIndices].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 1300 }, (_, index) => index),
    );
    for (const [packIndex, pack] of packs.entries()) {
      expect(pack.packNumber).toBe(packIndex + 1);
      const pars = pack.levels.map(({ puzzle }) => puzzle.par);
      expect(pars).toEqual([...pars].sort((a, b) => a - b));
      expect(pars[0]).toBe(Math.min(...pars));
      expect(pars[49]).toBe(Math.max(...pars));
      expect(Math.max(...pars) - Math.min(...pars)).toBeGreaterThanOrEqual(20);
      expect(pack.levels.map(({ packLevelNumber }) => packLevelNumber)).toEqual(
        Array.from({ length: 50 }, (_, index) => index + 1),
      );
    }

    const firstTier = TIERS[0];
    if (!firstTier) throw new Error("Missing first tier");
    const tierItems = getPuzzlesForTier(firstTier, loaded);
    expect(
      tierItems.every(
        ({ puzzle }) => puzzle.par >= firstTier.minPar && puzzle.par <= firstTier.maxPar,
      ),
    ).toBe(true);
    expect(tierItems.map((item) => item.tierLevelNum)).toEqual(
      tierItems.map((item) => item.globalIdx + 1),
    );
  });

  // The offline path builds its stages on the fly and validates each one with a
  // breadth-first search, so it needs far more than the default 5s budget.
  it("switches to the offline generator when the fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not json", { status: 500 })),
    );
    const loaded = await loadPuzzlesAsync(puzzleRepository);
    expect(loaded.length).toBeGreaterThan(0);
    for (const p of loaded) {
      expect(p.cars.some((c) => c.id === "X")).toBe(true);
      expect(p.par).toBeGreaterThan(0);
    }
    expect(IS_OFFLINE_MODE).toBe(true);
  }, 60_000);

  it("switches to the offline generator when the JSON is malformed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("[{oops", { status: 200 })),
    );
    const loaded = await loadPuzzlesAsync(puzzleRepository);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded[0]?.cars.some((c) => c.id === "X")).toBe(true);
    expect(IS_OFFLINE_MODE).toBe(true);
  }, 60_000);

  it("drops invalid entries instead of crashing", async () => {
    const raw = [
      { par: 7, cars: [{ id: "X", row: 2, col: 0, dir: "h" }] },
      { par: 8, cars: [] }, // no red car — must be dropped
      { par: "nine", cars: [{ id: "X", row: 2, col: 0, dir: "h" }] }, // bad par
      { par: 9, cars: [{ id: "X", row: 99, col: 0, dir: "h" }] }, // off the board
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 })),
    );
    const loaded = await loadPuzzlesAsync(puzzleRepository);
    expect(loaded.map((p) => p.par)).toEqual([7]);
  });
});
