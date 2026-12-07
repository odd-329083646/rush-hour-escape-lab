import { useSettings } from "@/hooks/useSettings";
import { soundEngine } from "@/audio/soundEngine";
import { useRewardSystem } from "./useRewardSystem";
import { blApi } from "@/engine/blApi";
import { LIFE_COST, applyLife, lifeOptions, type LifeOption } from "@/engine/life";
import { useEffect, useState, useRef } from "react";
import type { Car, Level, Move } from "@/engine/game";
import { useI18n } from "@/lib/i18n";
import { useHints } from "@/hooks/use-hints";
import type { HintType } from "@/engine/hints";
import { useGameEngine, movementRange, blockerOf, dragMoveIntent } from "@/hooks/useGameEngine";

const ARROW: Record<Move, string> = { up: "↑", down: "↓", left: "←", right: "→" };
type Planned = { id: string; move: Move; steps: number };

export function useStandardGame(level: Level) {
  const { dragEnabled, keyboardEnabled } = useSettings();
  const { t, te, lang } = useI18n();
  const rewards = useRewardSystem();
  const storage = blApi.ports.storage;
  const startedRef = useRef(false);
  const murderer = level === "murderer";
  const idxKey = `rush_hour_puzzle_index_${level}`;

  const [puzzles, setPuzzles] = useState([...blApi.constants.defaultPuzzles]);
  const [idx, setIdx] = useState(0);
  const puzzle = puzzles[idx] ?? puzzles[0] ?? { par: 0, cars: [] as Car[] };
  const {
    cars,
    currentCars,
    setCars,
    moves,
    setMoves,
    startedAt,
    setStartedAt,
    now,
    setNow,
    wonAt,
    setWonAt,
    commitMove,
  } = useGameEngine(puzzle?.cars ?? []);
  const [initialCars, setInitialCars] = useState<Car[]>(puzzle?.cars ?? []);
  const [sel, setSel] = useState<string | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [steps, setSteps] = useState(1);

  const [msg, setMsg] = useState<string>(
    level === "easy" ? t("msgEasyReady") : t("msgStudy"),
  );
  const [warn, setWarn] = useState<{ text: string; key: number } | null>(null);
  const [started, setStarted] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const [plan, setPlan] = useState<Planned[]>([]);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [failReason, setFailReason] = useState<"bumps" | "moves" | "plan" | null>(null);
  const failed = failReason !== null;
  const [simulating, setSimulating] = useState(false);
  const [invisibleBumps, setInvisibleBumps] = useState(0);
  const [bumpRecoveryUsed, setBumpRecoveryUsed] = useState(false);
  const [wonStars, setWonStars] = useState(3);
  const [isRecord, setIsRecord] = useState(false);
  const [coins, setCoinsState] = useState(0);
  const hints = useHints(setCoinsState);
  const spendCoins = (amount: number) => {
    const spent = rewards.spend(amount, storage);
    setCoinsState(blApi.rewards.getCoins(storage));
    if (!spent) soundEngine.playInsufficientCoins();
    return spent;
  };
  const boardRevealed = hints.peek;
  const boardCars = blApi.hints.peekBoardCars(initialCars, cars, hints.peek);
  const [murdererBoard, setMurdererBoard] = useState(false);
  const [collapsedPacks, setCollapsedPacks] = useState<Record<number, boolean>>({});

  const won = wonAt !== null;

  useEffect(() => {
    soundEngine.setGameplayActive(started && !won && !failed);
    return () => soundEngine.setGameplayActive(false);
  }, [started, won, failed]);

  useEffect(() => {
    if (!started) setMsg(t(level === "easy" ? "msgEasyReady" : "msgStudy"));
  }, [lang, level, started]);
  useEffect(() => {
    if (won && simulating) setSimulating(false);
  }, [won, simulating]);
  const elapsed = startedAt ? Math.floor(((wonAt ?? now) - startedAt) / 1000) : 0;
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

  const progress = blApi.rewards.getSavedProgress(level, storage);

  const togglePack = (packNumber: number, isCollapsed: boolean) => {
    setCollapsedPacks((prev) => ({ ...prev, [packNumber]: !isCollapsed }));
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const loadPuzzle = (i: number, currentPuzzles = puzzles) => {
    const p = currentPuzzles[i] ?? currentPuzzles[0];
    if (!p) return;
    hints.reset();
    setMurdererBoard(false);
    startedRef.current = false;
    setIdx(currentPuzzles.indexOf(p));
    setCars(p.cars);
    setInitialCars(p.cars);
    setSel(null);
    setMove(null);
    setSteps(1);
    setMoves(0);
    setMsg(t(level === "easy" ? "msgEasyReady" : "msgStudy"));
    setWarn(null);
    setStarted(false);
    setNoticeOpen(true);
    setHidden(new Set());
    setStartedAt(null);
    setWonAt(null);
    setPlan([]);
    setFailReason(null);
    setSimulating(false);
    setInvisibleBumps(0);
    setBumpRecoveryUsed(false);
    setWonStars(3);
    setCoinsState(blApi.rewards.getCoins(storage));
  };

  useEffect(() => {
    const basePuzzles = [...blApi.constants.defaultPuzzles];
    setPuzzles(basePuzzles);
    const firstUnsolvedIndex = (catalogue: typeof basePuzzles) => {
      const savedProgress = blApi.rewards.getSavedProgress(level, storage);
      const firstUnsolved = catalogue.findIndex(
        (item, globalIdx) =>
          (savedProgress[item.sourceIndex ?? globalIdx]?.stars ?? 0) === 0,
      );
      return firstUnsolved < 0 ? Math.max(0, catalogue.length - 1) : firstUnsolved;
    };

    let live = true;
    void blApi.game.loadPuzzles().then((loaded) => {
      if (live && !startedRef.current) {
        setPuzzles(loaded);
        loadPuzzle(firstUnsolvedIndex(loaded), loaded);
      }
    });
    setCoinsState(blApi.rewards.getCoins(storage));

    loadPuzzle(firstUnsolvedIndex(basePuzzles), basePuzzles);
    return () => {
      live = false;
    };
  }, [level]);

  const markWon = (finalMoves = moves) => {
    if (won) return false;
    if (
      bumpRecoveryUsed &&
      (invisibleBumps >= 3 || finalMoves > puzzle.par + 6)
    ) {
      setFailReason(invisibleBumps >= 3 ? "bumps" : "moves");
      return false;
    }
    setWonAt(Date.now());
    setSel(null);

    const timeInSeconds =
      startedAt === null ? 0 : Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const {
      stars,
      coinsEarned,
      isRecord: record,
    } = rewards.saveLevelProgress(
      level,
      puzzle.sourceIndex ?? idx,
      finalMoves,
      puzzle.par,
      timeInSeconds,
      invisibleBumps,
      storage,
      bumpRecoveryUsed,
    );

    setWonStars(stars);
    setIsRecord(record);
    setCoinsState(blApi.rewards.getCoins(storage));
    setMsg(t("msgWon", { stars, coins: coinsEarned }));

    return true;
  };

  const evaluateBoardAfterMove = (updatedCars: Car[], nextMoves: number) => {
    if (bumpRecoveryUsed && invisibleBumps >= 3) {
      setFailReason("bumps");
    } else if (bumpRecoveryUsed && nextMoves > puzzle.par + 6) {
      setFailReason("moves");
    } else if (blApi.game.isSolved(updatedCars)) {
      markWon(nextMoves);
    } else if (nextMoves > puzzle.par + 6) {
      setFailReason("moves");
    } else {
      setMsg(t("msgMoved"));
    }
  };

  const jumpTo = (i: number) => {
    const target = puzzles[i];
    if (!target) return;
    const puzzlePacks = blApi.game.getPuzzlePacks(puzzles);
    const purchasedPackNumbers = blApi.rewards.getPurchasedPackNumbers(level, storage);
    if (
      !blApi.game.isPuzzlePackUnlocked(
        target.packIndex ?? 0,
        puzzlePacks,
        blApi.rewards.getSavedProgress(level, storage),
        purchasedPackNumbers,
      )
    ) {
      return;
    }
    storage.setItem(idxKey, String(i));
    loadPuzzle(i);
    setLevelsOpen(false);
  };

  const unlockPack = (packIndex: number): boolean => {
    const puzzlePacks = blApi.game.getPuzzlePacks(puzzles);
    const pack = puzzlePacks.find((item) => item.packIndex === packIndex);
    if (!pack || packIndex <= 0) return false;

    const purchasedPackNumbers = blApi.rewards.getPurchasedPackNumbers(level, storage);
    const savedProgress = blApi.rewards.getSavedProgress(level, storage);
    if (
      blApi.game.isPuzzlePackUnlocked(
        packIndex,
        puzzlePacks,
        savedProgress,
        purchasedPackNumbers,
      )
    ) {
      return true;
    }

    const unlocked = blApi.rewards.purchasePackUnlock(level, pack.packNumber, storage);
    setCoinsState(blApi.rewards.getCoins(storage));
    if (unlocked) soundEngine.playPackUnlock();
    else soundEngine.playInsufficientCoins();
    return unlocked;
  };

  const start = () => {
    if (noticeOpen) return;
    startedRef.current = true;
    setHidden(blApi.game.pickHidden(cars, level));
    setStarted(true);
    setStartedAt(Date.now());
    setMsg(
      t(
        murderer
          ? "msgMurderer"
          : level === "hard"
            ? "msgHard"
            : level === "medium"
              ? "msgMedium"
              : "msgEasy",
      ),
    );
  };

  const flash = (text: string, notify = true) => {
    if (notify) soundEngine.playNotification();
    const key = Date.now();
    setWarn({ text, key });
    setTimeout(() => setWarn((w) => (w?.key === key ? null : w)), 1800);
  };

  const chargeHint = (type: HintType): string | null => {
    if (hints.charge(type)) return null;
    const have = blApi.rewards.getCoins(storage);
    return t("hintCost", { cost: blApi.constants.hintCosts[type], have });
  };

  const useHint = async (type: HintType, id?: string): Promise<string | void> => {
    if (type === "reveal" && hidden.size === 0) return t("hintNoHidden");
    if (!started || won || failed || simulating || !blApi.hints.available(type, level, hidden, plan))
      return t("noHint");
    const currentCoins = blApi.rewards.getCoins(storage);
    if (currentCoins < blApi.constants.hintCosts[type])
      return t("hintCost", { cost: blApi.constants.hintCosts[type], have: currentCoins });
    if (type === "next") {
      const before = cars;
      const nextMove =
        typeof Worker === "undefined"
          ? blApi.game.getNextBestMove(cars)
          : await blApi.game.findNextMove(cars).catch(() => null);
      if (before !== currentCars.current || !startedRef.current) return t("noHint");
      if (!nextMove) return t("noHint");
      const chargeError = chargeHint(type);
      if (chargeError) return chargeError;
      setSel(nextMove.id);
      setMove(nextMove.move);
      setSteps(nextMove.steps);
      flash(
        t("hintMsg", { id: nextMove.id, arrow: ARROW[nextMove.move], steps: nextMove.steps }),
        false,
      );
    } else if (type === "peek") {
      const chargeError = chargeHint(type);
      if (chargeError) return chargeError;
      hints.startPeek();
      return t("hintPeekActive");
    } else if (type === "reveal") {
      if (!id || !hidden.has(id)) return t("noHint");
      const chargeError = chargeHint(type);
      if (chargeError) return chargeError;
      setHidden((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      if (murderer) setMurdererBoard(true);
      return t("hintRevealed", { id });
    } else {
      const result = blApi.hints.validatePlan(cars, plan);
      const chargeError = chargeHint(type);
      if (chargeError) return chargeError;
      return result.error
        ? t("hintPlanInvalid", { n: (result.failedAt ?? 0) + 1, error: te(result.error) })
        : t("hintPlanValid");
    }
  };

  const checkInvisibleBump = (car: Car, direction: Move, count: number) => {
    if (level !== "medium" && level !== "hard") return false;
    const blocker = blockerOf(cars, car, direction, count);
    return !!blocker && hidden.has(blocker) && !boardRevealed;
  };

  const execute = () => {
    if (noticeOpen || hints.peek || won || failed) return;
    if (!started && level !== "easy") return flash(t("needStart"));
    if (!sel) return flash(t("needCar"));
    if (!move) return flash(t("needDir"));
    if (!started) start();
    if (murderer) {
      setPlan((p) => [...p, { id: sel, move, steps }]);
      return;
    }

    const c = cars.find((x) => x.id === sel);
    if (c && checkInvisibleBump(c, move, steps)) {
      const newBumps = invisibleBumps + 1;
      setInvisibleBumps(newBumps);
      soundEngine.playCollision();
      if (newBumps >= 3) {
        setFailReason("bumps");
      } else {
        flash(t("invisibleBump", { n: newBumps }), false);
      }
      return;
    }

    const r = commitMove(sel, move, steps);
    if (r.error) return flash(te(r.error), false);
    setWarn(null);
    evaluateBoardAfterMove(r.cars, moves + 1);
  };

  const submitPlan = async () => {
    if (simulating || hints.peek) return;
    if (!plan.length) return flash(t("needPlan"));

    setSimulating(true);
    setHidden(new Set());
    setMsg(t("msgSimulating"));

    let currentStepCars = puzzle.cars.map((c) => ({ ...c }));
    let simulationCollisions = 0;

    for (let i = 0; i < plan.length; i++) {
      const p = plan[i];
      if (!p) continue;

      const r = blApi.game.applyMove(currentStepCars, p.id, p.move, p.steps);

      if (r.error) {
        simulationCollisions += 1;
        soundEngine.playCollision();
        setWarn({ text: t("planCollision", { n: simulationCollisions }), key: Date.now() });
        await new Promise((res) => setTimeout(res, 500));
        if (simulationCollisions >= 3) {
          setCars(currentStepCars.map((c) => ({ ...c })));
          setSimulating(false);
          setFailReason("bumps");
          return;
        }
        continue;
      }

      const previousCar = currentStepCars.find((car) => car.id === p.id);
      const nextCar = r.cars.find((car) => car.id === p.id);
      if (
        previousCar &&
        nextCar &&
        (previousCar.row !== nextCar.row || previousCar.col !== nextCar.col)
      ) {
        if (blApi.game.isSolved(r.cars)) soundEngine.playWin();
        else soundEngine.playCarReleased();
      }
      currentStepCars = r.cars;
      setCars(currentStepCars.map((c) => ({ ...c })));
      setMoves(i + 1);

      await new Promise((res) => setTimeout(res, 400));

      if (!blApi.game.isSolved(currentStepCars) && i + 1 > puzzle.par + 6) {
        setSimulating(false);
        setFailReason("moves");
        return;
      }
    }

    if (blApi.game.isSolved(currentStepCars)) {
      if (markWon(plan.length)) return;
    } else {
      await new Promise((res) => setTimeout(res, 400));
      setFailReason("plan");
    }
    setSimulating(false);
  };

  const isLast = idx >= puzzles.length - 1;
  const standard = cars.filter((c) => c.len === 2);
  const trucks = cars.filter((c) => c.len === 3);

  const showBoard =
    hints.peek || murdererBoard || simulating || !(murderer && started && !won && !failed);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        !keyboardEnabled ||
        noticeOpen ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        simulating ||
        hints.open ||
        hints.peek
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [role=dialog]")
      )
        return;

      let char = e.key.toUpperCase();
      if (e.code.startsWith("Key")) char = e.code.replace("Key", "");

      const carExists = cars.some((c) => c.id === char);
      if (carExists) {
        setSel(char);
        return;
      }

      if (["1", "2", "3", "4"].includes(e.key)) {
        setSteps(parseInt(e.key, 10));
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMove("up");
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMove("down");
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setMove("left");
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setMove("right");
        return;
      }

      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (murderer && started) submitPlan();
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        if (!started) {
          if (level === "easy") execute();
          else start();
        } else if (murderer) {
          if (sel && move) {
            setPlan((p) => [...p, { id: sel, move, steps }]);
          } else {
            flash(t("needCarDir"));
          }
        } else {
          execute();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    cars,
    sel,
    move,
    steps,
    started,
    murderer,
    plan,
    simulating,
    invisibleBumps,
    hints.open,
    hints.peek,
    hidden,
    boardRevealed,
    keyboardEnabled,
    level,
    noticeOpen,
  ]);

  const dragStart = useRef<{
    id: string;
    x: number;
    y: number;
    pitch: number;
    min: number;
    max: number;
  } | null>(null);
  const [drag, setDrag] = useState<{ id: string; offset: number } | null>(null);
  useEffect(() => {
    if (!dragEnabled) {
      dragStart.current = null;
      setDrag(null);
    }
  }, [dragEnabled]);

  const freeRange = (car: Car) => movementRange(cars, car);

  const handlePointerDown = (c: Car, e: React.PointerEvent) => {
    if (
      !dragEnabled ||
      noticeOpen ||
      won ||
      failed ||
      simulating ||
      (murderer && started) ||
      hints.open ||
      hints.peek
    )
      return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on unsupported devices/pointers.
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const gap = 6;
    const size = c.dir === "h" ? rect.width : rect.height;
    const pitch = (size + gap) / c.len;
    const { back, fwd } =
      (started || level === "easy") && !won ? freeRange(c) : { back: 0, fwd: 0 };
    dragStart.current = {
      id: c.id,
      x: e.clientX,
      y: e.clientY,
      pitch,
      min: -back * pitch,
      max: fwd * pitch,
    };
  };

  const handlePointerMove = (c: Car, e: React.PointerEvent) => {
    if (!dragEnabled || noticeOpen || simulating || hints.peek) return;
    const d = dragStart.current;
    if (!d || d.id !== c.id) return;
    const raw = c.dir === "h" ? e.clientX - d.x : e.clientY - d.y;
    const offset = Math.max(d.min, Math.min(d.max, raw));
    setDrag({ id: c.id, offset });
  };

  const handlePointerUp = (c: Car, e: React.PointerEvent) => {
    if (!dragEnabled || noticeOpen || simulating || hints.peek) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore pointer release errors if capture was not active.
    }
    const d = dragStart.current;
    dragStart.current = null;
    setDrag(null);
    if (!d || d.id !== c.id) return;

    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      setSel(c.id);
      return;
    }
    if (!started && level !== "easy") {
      flash(t("needStart"));
      return;
    }

    setSel(c.id);
    const raw = c.dir === "h" ? dx : dy;
    const intent = dragMoveIntent(cars, c, raw, d.pitch);
    const cellsMoved = intent.clampedSteps;

    let hiddenCollisionCount: number | null = null;
    if (intent.blocker && hidden.has(intent.blocker) && (level === "medium" || level === "hard" || level === "murderer")) {
      hiddenCollisionCount = invisibleBumps + 1;
      setInvisibleBumps(hiddenCollisionCount);
      soundEngine.playCollision();
    }

    if (cellsMoved === 0) {
      if (hiddenCollisionCount !== null) {
        flash(t("invisibleBump", { n: hiddenCollisionCount }), false);
        if (hiddenCollisionCount >= 3) setFailReason("bumps");
      }
      return;
    }
    if (!started) start();
    const moveDir: Move = intent.direction;
    const calculatedSteps = Math.abs(cellsMoved);
    setMove(moveDir);
    setSteps(Math.min(4, calculatedSteps));

    if (murderer) {
      setPlan((p) => [...p, { id: c.id, move: moveDir, steps: calculatedSteps }]);
      if (hiddenCollisionCount !== null) {
        flash(t("invisibleBump", { n: hiddenCollisionCount }), false);
        if (hiddenCollisionCount >= 3) setFailReason("bumps");
      }
      return;
    }

    const r = commitMove(c.id, moveDir, calculatedSteps);
    if (r.error) return flash(te(r.error), false);
    setWarn(null);
    evaluateBoardAfterMove(r.cars, moves + 1);
    if (hiddenCollisionCount !== null) {
      flash(t("invisibleBump", { n: hiddenCollisionCount }), false);
      if (hiddenCollisionCount >= 3) setFailReason("bumps");
    }
  };

  const puzzlePacks = blApi.game.getPuzzlePacks(puzzles);
  const purchasedPackNumbers = blApi.rewards.getPurchasedPackNumbers(level, storage);
  const packs = puzzlePacks.map((pack) => {
    const previousPack = puzzlePacks.find((item) => item.packIndex === pack.packIndex - 1);
    const previousSolvedCount = previousPack
      ? blApi.game.getSolvedCountInPuzzlePack(previousPack, progress)
      : 0;
    return {
      ...pack,
      unlocked: blApi.game.isPuzzlePackUnlocked(
        pack.packIndex,
        puzzlePacks,
        progress,
        purchasedPackNumbers,
      ),
      solvedCount: blApi.game.getSolvedCountInPuzzlePack(pack, progress),
      remainingToUnlock: previousPack
        ? previousPack.levels.length - previousSolvedCount
        : 0,
    };
  });
  const openHints = () => {
    setCoinsState(blApi.rewards.getCoins(storage));
    hints.setOpen(true);
  };
  const drawRandom = () => {
    void blApi.game
      .generatePuzzle()
      .then((next) => {
        setCars(next.cars);
        setInitialCars(next.cars);
        setMsg(t("randomDrawn"));
      })
      .catch(() => flash(t("noHint"), false));
  };

  const life = {
    cost: LIFE_COST,
    options: lifeOptions(failReason, { moves, bumps: invisibleBumps }),
    /** Spend coins for 1 Life and adjust one failure counter, keeping the board as it is. */
    buy: (option: LifeOption): boolean => {
      if (!lifeOptions(failReason, { moves, bumps: invisibleBumps })[option]) return false;
      if (!spendCoins(LIFE_COST)) return false;
      soundEngine.playPurchase();
      const next = applyLife(option, { moves, bumps: invisibleBumps });
      setMoves(next.moves);
      setInvisibleBumps(next.bumps);
      if (option === "bump") setBumpRecoveryUsed(true);
      setFailReason(null);
      setWarn(null);
      return true;
    },
  };

  return {
    life,
    openHints,
    packs,
    drawRandom,
    t,
    te,
    lang,
    murderer,
    idxKey,
    puzzles,
    setPuzzles,
    idx,
    setIdx,
    puzzle,
    cars,
    setCars,
    moves,
    setMoves,
    startedAt,
    setStartedAt,
    now,
    setNow,
    wonAt,
    setWonAt,
    commitMove,
    initialCars,
    setInitialCars,
    sel,
    setSel,
    move,
    setMove,
    steps,
    setSteps,
    msg,
    setMsg,
    warn,
    setWarn,
    started,
    setStarted,
    hidden,
    setHidden,
    plan,
    setPlan,
    levelsOpen,
    setLevelsOpen,
    noticeOpen,
    dismissNotice: () => setNoticeOpen(false),
    failed,
    failReason,
    setFailReason,
    simulating,
    setSimulating,
    invisibleBumps,
    setInvisibleBumps,
    wonStars,
    setWonStars,
    isRecord,
    coins,
    setCoinsState,
    spendCoins,
    hints,
    boardRevealed,
    boardCars,
    murdererBoard,
    setMurdererBoard,
    collapsedPacks,
    setCollapsedPacks,
    won,
    elapsed,
    clock,
    progress,
    togglePack,
    formatTime,
    loadPuzzle,
    markWon,
    jumpTo,
    unlockPack,
    start,
    flash,
    useHint,
    checkInvisibleBump,
    execute,
    submitPlan,
    isLast,
    standard,
    trucks,
    showBoard,
    dragStart,
    drag,
    setDrag,
    freeRange,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}