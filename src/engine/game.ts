import type { PuzzleRepositoryPort } from "./contracts";
export type Dir = "h" | "v";
export type Level = "easy" | "medium" | "hard" | "murderer";
export type Move = "up" | "down" | "left" | "right";

export type Car = {
  id: string;
  name: string;
  color: string;
  row: number;
  col: number;
  len: 2 | 3;
  dir: Dir;
};
export type ShortCar = { id: string; row: number; col: number; dir: Dir };

// משתנה דגל המציין אם האפליקציה פועלת כרגע במצב אופליין
export let IS_OFFLINE_MODE = false;

// מיפוי מרכזי לכל מכונית (שם, צבע ואורך מוגדרים פעם אחת בלבד)
const CAR_DEFAULTS: Record<string, { name: string; color: string; len: 2 | 3 }> = {
  X: { name: "Red Racer", color: "var(--car-red)", len: 2 },
  A: { name: "Green Car", color: "var(--car-green)", len: 2 },
  B: { name: "Orange Car", color: "var(--car-orange)", len: 2 },
  C: { name: "Teal Car", color: "var(--car-teal)", len: 2 },
  D: { name: "Pink Car", color: "var(--car-pink)", len: 2 },
  E: { name: "Light Purple Car", color: "var(--car-light-purple)", len: 2 },
  F: { name: "Dark Green Car", color: "var(--car-dark-green)", len: 2 },
  G: { name: "Slate Truck", color: "var(--car-slate)", len: 2 },
  H: { name: "Blue Car", color: "var(--car-blue)", len: 2 },
  I: { name: "Yellow Car", color: "var(--car-yellow)", len: 2 },
  J: { name: "Purple Car", color: "var(--car-purple)", len: 2 },
  K: { name: "Lime Car", color: "var(--car-lime)", len: 2 },
  O: { name: "Yellow Truck", color: "var(--car-yellow)", len: 3 },
  Q: { name: "Blue Truck", color: "var(--car-blue)", len: 3 },
  P: { name: "Orange Truck", color: "var(--car-orange)", len: 3 },
  R: { name: "Green Truck", color: "var(--car-green)", len: 3 },
};

export function inflateCars(shortCars: ShortCar[]): Car[] {
  return shortCars.map((c) => {
    const defs = CAR_DEFAULTS[c.id] || { name: `Car ${c.id}`, color: "var(--car-slate)", len: 2 };
    return {
      ...c,
      name: defs.name,
      color: defs.color,
      len: defs.len,
    };
  });
}

const INITIAL_FALLBACK = [
  {
    par: 9,
    cars: inflateCars([
      { id: "X", row: 2, col: 0, dir: "h" },
      { id: "A", row: 0, col: 4, dir: "h" },
      { id: "O", row: 0, col: 2, dir: "v" },
      { id: "Q", row: 3, col: 5, dir: "v" },
      { id: "P", row: 3, col: 0, dir: "h" },
    ]),
  },
];

export type PuzzleCatalogueItem = {
  par: number;
  cars: Car[];
  sourceIndex?: number;
  globalLevelNumber?: number;
  packIndex?: number;
  packNumber?: number;
  packLevelNumber?: number;
};

export let DEFAULT_PUZZLES: PuzzleCatalogueItem[] = INITIAL_FALLBACK;

export interface PuzzleRaw {
  par: number;
  cars: { id: string; row: number; col: number; dir: "h" | "v" }[];
}

export function isValidPuzzle(p: unknown): p is PuzzleRaw {
  if (!p || typeof p !== "object") return false;
  const { par, cars } = p as PuzzleRaw;
  if (typeof par !== "number" || !Number.isFinite(par) || !Array.isArray(cars)) return false;
  if (!cars.some((c) => c?.id === "X")) return false;
  return cars.every(
    (c) =>
      !!c &&
      typeof c.id === "string" &&
      (c.dir === "h" || c.dir === "v") &&
      Number.isInteger(c.row) &&
      c.row >= 0 &&
      c.row <= 5 &&
      Number.isInteger(c.col) &&
      c.col >= 0 &&
      c.col <= 5,
  );
}

export function generateRandomPuzzleOnTheFly(minPar: number = 7): { par: number; cars: Car[] } {
  const availableIds = Object.keys(CAR_DEFAULTS).filter((id) => id !== "X");

  while (true) {
    const cars: Car[] = [];
    const occupied = new Set<string>();

    const canPlace = (r: number, c: number, len: number, dir: Dir) => {
      if (dir === "h" && c + len > 6) return false;
      if (dir === "v" && r + len > 6) return false;
      if (dir === "h" && r === 2) return false;
      for (let i = 0; i < len; i++) {
        const key = dir === "h" ? `${r},${c + i}` : `${r + i},${c}`;
        if (occupied.has(key)) return false;
      }
      return true;
    };

    const place = (cid: string, r: number, c: number, dir: Dir, len: 2 | 3) => {
      const defs = CAR_DEFAULTS[cid] || { name: `Car ${cid}`, color: "var(--car-slate)", len };
      cars.push({
        id: cid,
        name: defs.name,
        color: defs.color,
        row: r,
        col: c,
        len: defs.len,
        dir,
      });
      for (let i = 0; i < len; i++) {
        occupied.add(dir === "h" ? `${r},${c + i}` : `${r + i},${c}`);
      }
    };

    const xCol = Math.floor(Math.random() * 3);
    place("X", 2, xCol, "h", 2);

    const shuffled = [...availableIds].sort(() => Math.random() - 0.5);
    const numCars = Math.floor(Math.random() * 4) + 6;

    for (let i = 0; i < Math.min(numCars, shuffled.length); i++) {
      const cid = shuffled[i];
      if (!cid) continue;
      const len = CAR_DEFAULTS[cid]?.len ?? 2;
      for (let attempt = 0; attempt < 25; attempt++) {
        const dir: Dir = Math.random() > 0.5 ? "h" : "v";
        const r = Math.floor(Math.random() * 6);
        const c = Math.floor(Math.random() * 6);
        if (canPlace(r, c, len, dir)) {
          place(cid, r, c, dir, len);
          break;
        }
      }
    }

    const par = minSolution(cars);
    if (par >= minPar) {
      return { par, cars };
    }
  }
}

export const LEVELS: Record<Level, { title: string; he: string }> = {
  easy: { title: "Easy", he: "קל" },
  medium: { title: "Medium", he: "בינוני" },
  hard: { title: "Hard", he: "קשה" },
  murderer: { title: "Murderer", he: "רוצח" },
};

export function runPlan(
  cars: Car[],
  plan: { id: string; move: Move; steps: number }[],
): { cars: Car[]; failedAt?: number; error?: string } {
  let cur = cars;
  for (let i = 0; i < plan.length; i++) {
    const entry = plan[i];
    if (!entry) continue;
    const r = applyMove(cur, entry.id, entry.move, entry.steps);
    if (r.error) return { cars: cur, failedAt: i, error: r.error };
    cur = r.cars;
  }
  return { cars: cur };
}

export function getRandomPuzzle(rand: () => number = Math.random): { par: number; cars: Car[] } {
  if (IS_OFFLINE_MODE) {
    return generateRandomPuzzleOnTheFly(7);
  }
  const index = Math.floor(rand() * DEFAULT_PUZZLES.length);
  return (
    DEFAULT_PUZZLES[index] ?? { par: 1, cars: inflateCars([{ id: "X", row: 2, col: 0, dir: "h" }]) }
  );
}

export function cells(c: Car): [number, number][] {
  return Array.from({ length: c.len }, (_, i) =>
    c.dir === "h" ? [c.row, c.col + i] : [c.row + i, c.col],
  );
}

export function isSolved(cars: Car[]): boolean {
  const x = cars.find((c) => c.id === "X");
  return !!x && x.row === 2 && x.col + x.len - 1 >= 5;
}

export function isOutOfMoves(moves: number, par: number): boolean {
  return par > 0 && moves > par + 6;
}

export function applyMove(
  cars: Car[],
  id: string,
  move: Move,
  steps: number,
): { cars: Car[]; error?: string } {
  if (!Number.isInteger(steps) || steps < 1 || steps > 4) {
    return { cars, error: "Invalid move" };
  }
  const car = cars.find((c) => c.id === id);
  if (!car) {
    return { cars, error: "Select a car first" };
  }
  const horiz = move === "left" || move === "right";
  if ((car.dir === "h") !== horiz) {
    return { cars, error: "This car can't move that way" };
  }
  const d = move === "right" || move === "down" ? 1 : -1;
  const occ = new Set(
    cars
      .filter((c) => c.id !== id)
      .flatMap(cells)
      .map(([r, c]) => `${r},${c}`),
  );
  let { row, col } = car;

  for (let s = 0; s < steps; s++) {
    const nr = horiz ? row : d > 0 ? row + car.len : row - 1;
    const nc = horiz ? (d > 0 ? col + car.len : col - 1) : col;

    if (id === "X" && row === 2 && move === "right") {
      if (occ.has(`${row},${nc}`)) {
        return { cars, error: "Blocked by another car" };
      }
      col += 1;
      if (col + car.len - 1 >= 5) {
        col = 6 - car.len;
        break;
      }
      continue;
    }

    if (nr < 0 || nr > 5 || nc < 0 || nc > 5) {
      return { cars, error: "Can't leave the parking lot" };
    }
    if (occ.has(`${nr},${nc}`)) {
      return { cars, error: "Blocked by another car" };
    }
    if (horiz) col += d;
    else row += d;
  }

  const nextCars = cars.map((c) => (c.id === id ? { ...c, row, col } : c));
  return { cars: nextCars };
}

export function minSolution(start: Car[]): number {
  const key = (cs: Car[]) => cs.map((c) => `${c.row}${c.col}`).join("");
  const seen = new Set([key(start)]);
  let frontier = [start];
  for (let depth = 0; frontier.length; depth++) {
    const next: Car[][] = [];
    for (const st of frontier) {
      if (isSolved(st)) return depth;
      for (const c of st) {
        const dirs: Move[] = c.dir === "h" ? ["left", "right"] : ["up", "down"];
        for (const m of dirs)
          for (let s = 1; s <= 4; s++) {
            const r = applyMove(st, c.id, m, s);
            if (r.error) break;
            const k = key(r.cars);
            if (!seen.has(k)) {
              seen.add(k);
              next.push(r.cars);
            }
          }
      }
    }
    frontier = next;
  }
  return -1;
}

export function pickHidden(
  cars: Car[],
  level: Level,
  rand: () => number = Math.random,
): Set<string> {
  if (level === "easy") return new Set();
  if (level === "hard" || level === "murderer") return new Set(cars.map((c) => c.id));
  const pool = cars
    .filter((c) => c.id !== "X")
    .map((c) => c.id)
    .sort(() => rand() - 0.5);
  return new Set(pool.slice(0, Math.ceil(pool.length / 2)));
}

export function todayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export interface LevelStats {
  stars: number;
  bestTime: number;
  bestMoves: number;
}

export function calculateStars(moves: number, par: number, bumps: number = 0): number {
  if (moves > par + 6) return 1; // A solved level always earns at least one star.

  if (bumps > 0) {
    if (bumps >= 2) return 1;
    if (moves <= par + 2) return 2;
    return 1;
  }
  if (moves <= par) return 3;
  if (moves <= par + 3) return 2;
  return 1;
}

export interface HintResult {
  id: string;
  move: Move;
  steps: number;
}

export function getNextBestMove(startCars: Car[]): HintResult | null {
  if (isSolved(startCars)) return null;

  const key = (cs: Car[]) => cs.map((c) => `${c.row}${c.col}`).join("");
  const seen = new Set([key(startCars)]);

  type QueueItem = {
    cars: Car[];
    firstMove: HintResult | null;
  };

  let frontier: QueueItem[] = [{ cars: startCars, firstMove: null }];

  while (frontier.length > 0) {
    const next: QueueItem[] = [];
    for (const item of frontier) {
      for (const c of item.cars) {
        const dirs: Move[] = c.dir === "h" ? ["left", "right"] : ["up", "down"];
        for (const m of dirs) {
          for (let s = 1; s <= 4; s++) {
            const r = applyMove(item.cars, c.id, m, s);
            if (r.error) break;

            const k = key(r.cars);
            if (!seen.has(k)) {
              seen.add(k);
              const moveTaken = item.firstMove ?? { id: c.id, move: m, steps: s };
              if (isSolved(r.cars)) {
                return moveTaken;
              }
              next.push({ cars: r.cars, firstMove: moveTaken });
            }
          }
        }
      }
    }
    frontier = next;
  }

  return null;
}

export interface TierConfig {
  id: string;
  heTitle: string;
  minPar: number;
  maxPar: number;
  requiredSolvesToNext: number;
}

export const TIERS: TierConfig[] = [
  { id: "tier_1", heTitle: "רמה 1 (5–9 מהלכים)", minPar: 5, maxPar: 9, requiredSolvesToNext: 0 },
  {
    id: "tier_2",
    heTitle: "רמה 2 (10–14 מהלכים)",
    minPar: 10,
    maxPar: 14,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_3",
    heTitle: "רמה 3 (15–19 מהלכים)",
    minPar: 15,
    maxPar: 19,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_4",
    heTitle: "רמה 4 (20–24 מהלכים)",
    minPar: 20,
    maxPar: 24,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_5",
    heTitle: "רמה 5 (25–29 מהלכים)",
    minPar: 25,
    maxPar: 29,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_6",
    heTitle: "רמה 6 (30–34 מהלכים)",
    minPar: 30,
    maxPar: 34,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_7",
    heTitle: "רמה 7 (35–39 מהלכים)",
    minPar: 35,
    maxPar: 39,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_8",
    heTitle: "רמה 8 (40–44 מהלכים)",
    minPar: 40,
    maxPar: 44,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_9",
    heTitle: "רמה 9 (45–49 מהלכים)",
    minPar: 45,
    maxPar: 49,
    requiredSolvesToNext: 4,
  },
  {
    id: "tier_10",
    heTitle: "רמה 10 (50+ מהלכים)",
    minPar: 50,
    maxPar: 60,
    requiredSolvesToNext: 4,
  },
];

export const PUZZLE_PACK_SIZE = 50;
// This source-index spread preserves the existing 541-puzzle packs as the catalogue grows.
const PACK_SEED_CATALOGUE_SIZE = 541;
const PACK_SEED_COUNT = Math.ceil(PACK_SEED_CATALOGUE_SIZE / PUZZLE_PACK_SIZE);
const LAST_SEED_PACK_ITEM_COUNT =
  Math.floor(
    (PACK_SEED_CATALOGUE_SIZE - 1 - (PACK_SEED_COUNT - 1)) / PACK_SEED_COUNT,
  ) + 1;
const REMAINING_LAST_SEED_PACK_SLOTS = PUZZLE_PACK_SIZE - LAST_SEED_PACK_ITEM_COUNT;

export interface PuzzlePackLevel {
  puzzle: PuzzleCatalogueItem;
  globalIdx: number;
  progressIdx: number;
  globalLevelNumber: number;
  packLevelNumber: number;
}

export interface PuzzlePack {
  packIndex: number;
  packNumber: number;
  levels: PuzzlePackLevel[];
}

function packIndexForSource(sourceIndex: number, useSeedDistribution: boolean): number {
  if (!useSeedDistribution) return Math.floor(sourceIndex / PUZZLE_PACK_SIZE);
  if (sourceIndex < PACK_SEED_CATALOGUE_SIZE) return sourceIndex % PACK_SEED_COUNT;
  const appendedIndex = sourceIndex - PACK_SEED_CATALOGUE_SIZE;
  if (appendedIndex < REMAINING_LAST_SEED_PACK_SLOTS) return PACK_SEED_COUNT - 1;
  return (
    PACK_SEED_COUNT +
    Math.floor((appendedIndex - REMAINING_LAST_SEED_PACK_SLOTS) / PUZZLE_PACK_SIZE)
  );
}

export function getPuzzlesForTier(
  tier: TierConfig,
  allPuzzles: readonly PuzzleCatalogueItem[],
): {
  puzzle: PuzzleCatalogueItem;
  globalIdx: number;
  progressIdx: number;
  tierLevelNum: number;
}[] {
  return sortPuzzleCatalogue(allPuzzles)
    .map((puzzle, globalIdx) => ({ puzzle, globalIdx }))
    .filter(
      ({ puzzle }) => puzzle.par >= tier.minPar && puzzle.par <= tier.maxPar,
    )
    .map(({ puzzle, globalIdx }) => ({
      puzzle,
      globalIdx,
      progressIdx: puzzle.sourceIndex ?? globalIdx,
      tierLevelNum: puzzle.globalLevelNumber ?? globalIdx + 1,
    }));
}

export function getSolvesCountInTier(
  tier: TierConfig,
  puzzles: readonly PuzzleCatalogueItem[],
  progress: Record<number, LevelStats>,
): number {
  const tierItems = getPuzzlesForTier(tier, puzzles);
  let count = 0;
  tierItems.forEach(({ progressIdx }) => {
    if (progress[progressIdx] && progress[progressIdx].stars > 0) {
      count++;
    }
  });
  return count;
}

export function isTierUnlocked(
  tierIdx: number,
  puzzles: readonly PuzzleCatalogueItem[],
  progress: Record<number, LevelStats>,
): boolean {
  if (tierIdx === 0) return true;
  const prevTier = TIERS[tierIdx - 1];
  if (!prevTier) return true;

  const solvedInPrev = getSolvesCountInTier(prevTier, puzzles, progress);
  return solvedInPrev >= prevTier.requiredSolvesToNext;
}

function boardSignature(puzzle: PuzzleCatalogueItem): string {
  return JSON.stringify(
    [...puzzle.cars]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map(({ id, row, col, dir }) => [id, row, col, dir]),
  );
}

/** Packs spread the original catalogue across difficulty bands and keep appended entries stable. */
export function sortPuzzleCatalogue(
  puzzles: readonly PuzzleCatalogueItem[],
): PuzzleCatalogueItem[] {
  const sourceItems = puzzles.map((puzzle, originalIndex) => ({
    puzzle,
    sourceIndex: puzzle.sourceIndex ?? originalIndex,
  }));
  const useSeedDistribution = sourceItems.some(
    ({ sourceIndex }) => sourceIndex >= PACK_SEED_CATALOGUE_SIZE - 1,
  );
  const grouped = new Map<number, typeof sourceItems>();

  for (const item of sourceItems) {
    const packIndex = packIndexForSource(item.sourceIndex, useSeedDistribution);
    const pack = grouped.get(packIndex);
    if (pack) pack.push(item);
    else grouped.set(packIndex, [item]);
  }

  const ordered: PuzzleCatalogueItem[] = [];
  for (const packIndex of [...grouped.keys()].sort((a, b) => a - b)) {
    const pack = grouped.get(packIndex);
    if (!pack) continue;
    pack.sort((a, b) => {
      if (a.puzzle.par !== b.puzzle.par) return a.puzzle.par - b.puzzle.par;
      const signatureA = boardSignature(a.puzzle);
      const signatureB = boardSignature(b.puzzle);
      if (signatureA !== signatureB) return signatureA < signatureB ? -1 : 1;
      return a.sourceIndex - b.sourceIndex;
    });

    pack.forEach(({ puzzle, sourceIndex }, packLevelIndex) => {
      ordered.push({
        ...puzzle,
        sourceIndex,
        packIndex,
        packNumber: packIndex + 1,
        packLevelNumber: packLevelIndex + 1,
        globalLevelNumber: ordered.length + 1,
      });
    });
  }
  return ordered;
}

export function getPuzzlePacks(puzzles: readonly PuzzleCatalogueItem[]): PuzzlePack[] {
  const sorted = sortPuzzleCatalogue(puzzles);
  const packs = new Map<number, PuzzlePack>();

  sorted.forEach((puzzle, globalIdx) => {
    const packIndex = puzzle.packIndex ?? 0;
    let pack = packs.get(packIndex);
    if (!pack) {
      pack = { packIndex, packNumber: packIndex + 1, levels: [] };
      packs.set(packIndex, pack);
    }
    pack.levels.push({
      puzzle,
      globalIdx,
      progressIdx: puzzle.sourceIndex ?? globalIdx,
      globalLevelNumber: puzzle.globalLevelNumber ?? globalIdx + 1,
      packLevelNumber: puzzle.packLevelNumber ?? pack.levels.length + 1,
    });
  });

  return [...packs.values()].sort((a, b) => a.packIndex - b.packIndex);
}

export function getSolvedCountInPuzzlePack(
  pack: PuzzlePack,
  progress: Record<number, LevelStats>,
): number {
  return pack.levels.filter((level) => (progress[level.progressIdx]?.stars ?? 0) > 0).length;
}

/** A pack unlocks only after every puzzle in the preceding pack has been solved. */
export function isPuzzlePackUnlocked(
  packIndex: number,
  packs: readonly PuzzlePack[],
  progress: Record<number, LevelStats>,
  purchasedPackNumbers: readonly number[] = [],
): boolean {
  if (packIndex <= 0) return true;
  const pack = packs.find((item) => item.packIndex === packIndex);
  if (pack && purchasedPackNumbers.includes(pack.packNumber)) return true;
  const previousPack = packs.find((pack) => pack.packIndex === packIndex - 1);
  return !!previousPack && getSolvedCountInPuzzlePack(previousPack, progress) === previousPack.levels.length;
}

export function setPuzzleCatalogue(puzzles: readonly PuzzleCatalogueItem[], offline: boolean) {
  DEFAULT_PUZZLES = sortPuzzleCatalogue(puzzles);
  IS_OFFLINE_MODE = offline;
}

export async function loadPuzzlesAsync(
  repo: PuzzleRepositoryPort,
): Promise<PuzzleCatalogueItem[]> {
  try {
    const raw = await repo.fetchCatalogue();
    const valid = raw.flatMap((puzzle, sourceIndex) =>
      isValidPuzzle(puzzle)
        ? [{ par: puzzle.par, cars: inflateCars(puzzle.cars), sourceIndex }]
        : [],
    );
    if (valid.length > 0) {
      setPuzzleCatalogue(valid, false);
      return DEFAULT_PUZZLES;
    }
  } catch {
    /* Fallback to offline mode */
  }
  setPuzzleCatalogue(DEFAULT_PUZZLES, true);
  return DEFAULT_PUZZLES;
}

export async function getDailyPuzzleAsync(
  dateKey: string,
  repo: PuzzleRepositoryPort,
): Promise<{ par: number; cars: Car[] }> {
  try {
    const raw = await repo.fetchDailyPuzzle(dateKey);
    if (isValidPuzzle(raw)) {
      return {
        par: raw.par,
        cars: inflateCars(raw.cars),
      };
    }
  } catch {
    /* Fallback to random puzzle */
  }
  return getRandomPuzzle();
}
