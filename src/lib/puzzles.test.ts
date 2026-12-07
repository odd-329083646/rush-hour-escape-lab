import { describe, it, expect } from "vitest";
import {
  applyMove,
  generateRandomPuzzleOnTheFly,
  isSolved,
  minSolution,
  pickHidden,
  runPlan,
  getPuzzlePacks,
  getPuzzlesForTier,
  getSolvedCountInPuzzlePack,
  isPuzzlePackUnlocked,
  TIERS,
  type Car,
} from "./puzzles";

// Fixed layout used by every assertion below, so a change to the puzzle data file
// can never quietly change what these tests prove.
const FIXTURE: Car[] = [
  { id: "X", name: "Red Racer", color: "var(--car-red)", row: 2, col: 0, len: 2, dir: "h" },
  { id: "A", name: "Green Car", color: "var(--car-green)", row: 0, col: 4, len: 2, dir: "h" },
  { id: "O", name: "Yellow Truck", color: "var(--car-yellow)", row: 0, col: 2, len: 3, dir: "v" },
  { id: "Q", name: "Blue Truck", color: "var(--car-blue)", row: 3, col: 5, len: 3, dir: "v" },
  { id: "P", name: "Orange Truck", color: "var(--car-orange)", row: 3, col: 0, len: 3, dir: "h" },
];

it("keeps global display numbers and source progress indices across tiers", () => {
  const puzzles = [5, 9, 10, 14, 15].map((par) => ({ par, cars: FIXTURE }));
  const items = TIERS.flatMap((tier) => getPuzzlesForTier(tier, puzzles));
  expect(items.map((item) => item.tierLevelNum)).toEqual([1, 2, 3, 4, 5]);
  expect(items.map((item) => item.globalIdx)).toEqual([0, 1, 2, 3, 4]);
  expect(items.map((item) => item.progressIdx)).toEqual([0, 1, 2, 3, 4]);
  const secondTier = TIERS[1];
  if (!secondTier) throw new Error("Missing second tier");
  expect(getPuzzlesForTier(secondTier, puzzles).map((item) => item.tierLevelNum)).toEqual([3, 4]);
});

it("sorts tier puzzles globally by par and canonical board while preserving source indices", () => {
  const boardA = FIXTURE.map((car) => car.id === "A" ? { ...car, col: 3 } : car);
  const boardB = FIXTURE.map((car) => car.id === "A" ? { ...car, col: 4 } : car);
  const puzzles = [
    { par: 8, cars: boardB },
    { par: 5, cars: FIXTURE },
    { par: 8, cars: boardA },
  ];
  const tier = TIERS[0];
  if (!tier) throw new Error("Missing first tier");

  const items = getPuzzlesForTier(tier, puzzles);

  expect(items.map((item) => item.globalIdx)).toEqual([0, 1, 2]);
  expect(items.map((item) => item.progressIdx)).toEqual([1, 2, 0]);
  expect(items.map((item) => item.tierLevelNum)).toEqual([1, 2, 3]);
  expect(items.map((item) => item.puzzle.cars)).toEqual([FIXTURE, boardA, boardB]);
});

describe("stable puzzle packs", () => {
  const seedCatalogue = () =>
    Array.from({ length: 1300 }, (_, sourceIndex) => ({
      par: 5 + (sourceIndex % 5) * 10,
      cars: FIXTURE,
      sourceIndex,
    }));

  it("creates sequential 50-level packs with continuous global numbering", () => {
    const packs = getPuzzlePacks(seedCatalogue());

    expect(packs).toHaveLength(26);
    expect(packs.map((pack) => pack.levels.length)).toEqual(Array(26).fill(50));
    for (const [packIndex, pack] of packs.entries()) {
      expect(pack.packNumber).toBe(packIndex + 1);
      expect(
        pack.levels
          .map(({ puzzle }) => puzzle.sourceIndex)
          .sort((a, b) => (a ?? -1) - (b ?? -1)),
      ).toEqual(Array.from({ length: 50 }, (_, index) => packIndex * 50 + index));
    }
    expect(packs.flatMap((pack) => pack.levels.map((level) => level.globalLevelNumber))).toEqual(
      Array.from({ length: 1300 }, (_, index) => index + 1),
    );
    expect(
      packs.flatMap((pack) => pack.levels.map((level) => level.packLevelNumber)),
    ).toEqual(packs.flatMap((pack) => pack.levels.map((_, index) => index + 1)));
    expect(packs.flatMap((pack) => pack.levels.map((level) => level.globalIdx))).toEqual(
      Array.from({ length: 1300 }, (_, index) => index),
    );
    expect(
      packs
        .flatMap((pack) => pack.levels)
        .every((level) => level.progressIdx === level.puzzle.sourceIndex),
    ).toBe(true);
    for (const pack of packs) {
      expect(new Set(pack.levels.map(({ puzzle }) => puzzle.par)).size).toBe(5);
    }
  });

  it("keeps complete packs stable when later puzzles start a new pack", () => {
    const initial = getPuzzlePacks(seedCatalogue());
    const appended = seedCatalogue();
    for (let sourceIndex = 1300; sourceIndex <= 1301; sourceIndex++) {
      appended.push({ par: 5 + (sourceIndex % 5) * 10, cars: FIXTURE, sourceIndex });
    }
    const updated = getPuzzlePacks(appended);

    for (let packIndex = 0; packIndex < 26; packIndex++) {
      expect(updated[packIndex]?.levels.map(({ progressIdx }) => progressIdx)).toEqual(
        initial[packIndex]?.levels.map(({ progressIdx }) => progressIdx),
      );
    }
    expect(
      updated[26]?.levels.map(({ progressIdx }) => progressIdx).sort((a, b) => a - b),
    ).toEqual([1300, 1301]);
    expect(updated.flatMap((pack) => pack.levels.map((level) => level.globalLevelNumber))).toEqual(
      Array.from({ length: 1302 }, (_, index) => index + 1),
    );
  });

  it("unlocks the next pack only after every puzzle in the previous pack is solved", () => {
    const packs = getPuzzlePacks(seedCatalogue());
    const previousPack = packs[0];
    if (!previousPack) throw new Error("Missing first pack");
    const progress = Object.fromEntries(
      previousPack.levels.slice(1).map(({ progressIdx }) => [
        progressIdx,
        { stars: 3, bestTime: 10, bestMoves: 5 },
      ]),
    );

    expect(getSolvedCountInPuzzlePack(previousPack, progress)).toBe(49);
    expect(isPuzzlePackUnlocked(1, packs, progress)).toBe(false);
    expect(isPuzzlePackUnlocked(1, packs, progress, [2])).toBe(true);

    const firstLevel = previousPack.levels[0];
    if (!firstLevel) throw new Error("Missing first level");
    progress[firstLevel.progressIdx] = { stars: 1, bestTime: 12, bestMoves: 7 };
    expect(getSolvedCountInPuzzlePack(previousPack, progress)).toBe(50);
    expect(isPuzzlePackUnlocked(1, packs, progress)).toBe(true);
  });
});

describe("applyMove", () => {
  it("blocks moves across orientation", () => {
    expect(applyMove(FIXTURE, "X", "up", 1).error).toBe("This car can't move that way");
  });
  it("blocks when another car is in the way", () => {
    expect(applyMove(FIXTURE, "X", "right", 1).error).toBe("Blocked by another car");
  });
  it("cars can't leave the grid", () => {
    expect(applyMove(FIXTURE, "A", "right", 1).error).toBe("Can't leave the parking lot");
  });
  it("moves exactly the chosen steps", () => {
    expect(applyMove(FIXTURE, "A", "left", 1).cars.find((c) => c.id === "A")?.col).toBe(3);
  });
  it("leaves the other cars where they were", () => {
    const r = applyMove(FIXTURE, "A", "left", 1);
    expect(r.error).toBeUndefined();
    expect(r.cars.find((c) => c.id === "O")).toMatchObject({ row: 0, col: 2 });
    expect(r.cars.find((c) => c.id === "X")).toMatchObject({ row: 2, col: 0 });
  });
});

describe("win condition", () => {
  it("solved when red front reaches the exit cell", () => {
    expect(isSolved([{ ...FIXTURE[0]!, col: 4 }])).toBe(true);
  });
  it("not solved one cell short", () => {
    expect(isSolved([{ ...FIXTURE[0]!, col: 3 }])).toBe(false);
  });
  it("not solved when the red car is off the exit row", () => {
    expect(isSolved([{ ...FIXTURE[0]!, col: 4, row: 1 }])).toBe(false);
  });
});

describe("the built-in puzzle is solvable", () => {
  it("clears in 9 slides, its stated par", () => {
    expect(minSolution(FIXTURE)).toBe(9);
  });
});

describe("runPlan", () => {
  it("reports the first invalid planned move", () => {
    const r = runPlan(FIXTURE, [
      { id: "A", move: "left", steps: 1 },
      { id: "X", move: "up", steps: 1 },
    ]);
    expect(r.failedAt).toBe(1);
    // the valid first move was still applied
    expect(r.cars.find((c) => c.id === "A")?.col).toBe(3);
  });
});

describe("pickHidden", () => {
  it("easy hides nothing", () => expect(pickHidden(FIXTURE, "easy").size).toBe(0));
  it("hard hides every car", () => expect(pickHidden(FIXTURE, "hard").size).toBe(FIXTURE.length));
  it("murderer hides every car", () =>
    expect(pickHidden(FIXTURE, "murderer").size).toBe(FIXTURE.length));
  it("medium hides some, never the red car", () => {
    const h = pickHidden(FIXTURE, "medium");
    expect(h.size).toBe(Math.ceil((FIXTURE.length - 1) / 2));
    expect(h.has("X")).toBe(false);
  });
});

describe("generateRandomPuzzleOnTheFly", () => {
  // Each attempt is validated with a breadth-first search, and how many attempts
  // a layout needs is random — this one needs well past the default 5s budget.
  it("returns a playable puzzle that really needs the claimed effort", () => {
    const p = generateRandomPuzzleOnTheFly(6);
    expect(p.cars.some((c) => c.id === "X")).toBe(true);
    expect(p.par).toBeGreaterThanOrEqual(6);
    expect(minSolution(p.cars)).toBe(p.par);
  }, 60_000);
});
