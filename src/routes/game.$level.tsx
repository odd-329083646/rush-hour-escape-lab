import { useSettings } from "@/hooks/useSettings";
import { useStandardGame } from "@/hooks/useStandardGame";
import { useExitAnimation } from "@/hooks/useExitAnimation";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Home,
  Layers,
  Lock,
  Coins,
  RotateCcw,
  Send,
  Shuffle,
  Star,
  Timer,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { LEVELS, IS_OFFLINE_MODE, type Level, type Move } from "@/engine/game";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SettingsButton } from "@/components/settings-dialog";
import { HintSelection } from "@/components/hint-selection";
import { VictoryOverlay, FailureOverlay } from "@/components/victory-overlay";
import { CoinsBadge } from "@/components/coins-badge";
import { BoardWarning, GameArena } from "@/components/game-board";
import { BOARD_RESET_COST, PACK_UNLOCK_COST } from "@/engine/rewardPolicy";
import { soundEngine } from "@/audio/soundEngine";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/game/$level")({
  beforeLoad: ({ params }) => {
    if (!(params.level in LEVELS)) throw notFound();
  },
  head: ({ params }) => {
    const t = `${LEVELS[params.level as Level]?.title ?? "Game"} — Rush Hour Vanishing Cars`;
    return {
      meta: [
        { title: t },
        { name: "description", content: "Pick a car, choose a direction and steps, and execute." },
        { property: "og:title", content: t },
        {
          property: "og:description",
          content: "Pick a car, choose a direction and steps, and execute.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Game,
});

const ARROW: Record<Move, string> = { up: "↑", down: "↓", left: "←", right: "→" };

function Game() {
  const { panelsVisible } = useSettings();
  const { level } = Route.useParams() as { level: Level };
  const {
    openHints,
    packs,
    drawRandom,
    t,
    lang,
    murderer,
    idx,
    puzzle,
    puzzles,
    cars,
    initialCars,
    moves,
    sel,
    setSel,
    move,
    setMove,
    steps,
    setSteps,
    msg,
    warn,
    started,
    hidden,
    plan,
    setPlan,
    levelsOpen,
    setLevelsOpen,
    failed,
    failReason,
    simulating,
    wonStars,
    isRecord,
    coins,
    life,
    spendCoins,
    hints,
    boardRevealed,
    boardCars,
    murdererBoard,
    setMurdererBoard,
    collapsedPacks,
    noticeOpen,
    dismissNotice,
    won,
    wonAt,
    clock,
    progress,
    togglePack,
    formatTime,
    loadPuzzle,
    jumpTo,
    unlockPack,
    start,
    useHint,
    execute,
    submitPlan,
    isLast,
    showBoard,
    dragStart,
    drag,
    setDrag,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = useStandardGame(level);

  const showStartPrompt = !started && level !== "easy" && !noticeOpen;
  const warnText = typeof warn === "string" ? warn : warn?.text;
  const startWarningAction =
    showStartPrompt && warnText === t("needStart") ? (
      <Button
        type="button"
        className="game-start-warning-button execute"
        onClick={start}
      >
        {t("startSolving")}
      </Button>
    ) : undefined;
  const nextPuzzle = puzzles[idx + 1];
  const currentPack = packs.find((pack) => pack.packIndex === (puzzle.packIndex ?? 0));
  const firstLockedPack = packs.find((pack) => !pack.unlocked);
  const nextUnsolvedInCurrentPack = currentPack?.levels.find(
    ({ progressIdx }) => (progress[progressIdx]?.stars ?? 0) === 0,
  );
  const nextPackUnlocked = nextPuzzle
    ? (packs.find((pack) => pack.packIndex === (nextPuzzle.packIndex ?? 0))?.unlocked ?? false)
    : false;
  const nextLevelIndex =
    nextPuzzle &&
    ((nextPuzzle.packIndex ?? 0) === (puzzle.packIndex ?? 0) || nextPackUnlocked)
      ? idx + 1
      : nextUnsolvedInCurrentPack?.globalIdx;
  const victoryReady = useExitAnimation(wonAt);
  const planEndRef = useRef<HTMLDivElement | null>(null);
  const [resetConfirmationOpen, setResetConfirmationOpen] = useState(false);
  const [resetInsufficient, setResetInsufficient] = useState(false);
  const [packUnlockError, setPackUnlockError] = useState<number | null>(null);
  const requestReset = () => {
    const boardChanged =
      cars.length !== initialCars.length ||
      cars.some((car, index) => {
        const initialCar = initialCars[index];
        return (
          !initialCar ||
          car.id !== initialCar.id ||
          car.row !== initialCar.row ||
          car.col !== initialCar.col ||
          car.dir !== initialCar.dir
        );
      });

    if (moves > 0 || plan.length > 0 || boardChanged) {
      setResetInsufficient(false);
      setResetConfirmationOpen(true);
    }
    else loadPuzzle(idx);
  };

  useEffect(() => {
    if (murderer && plan.length > 0) {
      if (window.matchMedia("(max-width: 768px)").matches) {
        const list = planEndRef.current?.parentElement;
        if (list) list.scrollTop = list.scrollHeight;
        return;
      }
      planEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [plan, murderer]);

  return (
    <main
      className={`lot-bg flex h-dvh flex-col gap-2 overflow-hidden px-2 py-2 sm:px-4 ${
        murderer && started && !showBoard ? "planned-game-screen" : ""
      }`}
    >
      {IS_OFFLINE_MODE && (
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-xs text-amber-600 dark:text-amber-400 sm:text-sm">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t("offline")}</span>
          </div>
          <Button size="sm" variant="outline" onClick={drawRandom} className="h-7 gap-1 text-xs">
            <Shuffle className="h-3 w-3" /> {t("randomLevel")}
          </Button>
        </div>
      )}

      <header className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 overflow-x-auto">
        <div className="flex shrink-0 items-center gap-2">
          <Button
            asChild
            variant="ghost"
            className="chip role-home px-2 sm:px-2.5"
            disabled={simulating}
          >
            <Link to="/" aria-label={t("backHome")} title={t("backHome")}>
              <Home className="h-4 w-4" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            onClick={() => window.history.back()}
            aria-label={t("back")}
            title={t("back")}
            className="chip role-back gap-1.5 px-2 sm:px-3.5"
            disabled={simulating}
          >
            <ArrowRight className="h-4 w-4" />
            <span className="hidden sm:inline">{t("back")}</span>
          </Button>
        </div>

        <h1 className="min-w-0 truncate font-display text-sm font-bold md:text-xl">
          {t(`level.${level}`)}{" "}
          <span className="text-muted-foreground">
            · {t("packTitle", { n: puzzle.packNumber ?? (puzzle.packIndex ?? 0) + 1 })}
            {" · "}
            {t("level", { n: puzzle.packLevelNumber ?? idx + 1 })}
          </span>
        </h1>

        <div className="flex shrink-0 items-center gap-2">
          <CoinsBadge />

          <Button
            variant="ghost"
            onClick={() => setLevelsOpen(true)}
            aria-label={t("chooseLevel")}
            title={t("chooseLevel")}
            className="chip role-levels px-2 sm:px-3.5"
            disabled={simulating}
          >
            <Layers className="h-4 w-4" />
            <span className="hidden sm:inline">{t("levels")}</span>
          </Button>
          <Button
            variant="ghost"
            onClick={requestReset}
            aria-label={t("reset")}
            title={t("reset")}
            className="chip role-reset px-2 sm:px-3.5"
            disabled={simulating}
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">{t("reset")}</span>
          </Button>
          <SettingsButton />
        </div>
      </header>

      <HintSelection
        open={hints.open}
        onOpenChange={hints.setOpen}
        level={level}
        cars={cars}
        hidden={hidden}
        plan={plan}
        coins={coins}
        onUse={useHint}
      />

      <GameArena
        t={t}
        overlay={
          noticeOpen ? (
            <div
              className="game-notice-overlay modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="pre-game-notice-title"
            >
              <section
                className="game-notice-card panel"
                dir={lang === "he" ? "rtl" : "ltr"}
              >
                <h2 id="pre-game-notice-title" className="panel-title">
                  {t("preGameNoticeTitle")}
                </h2>
                <ul className="game-notice-conditions">
                  <li>
                    <Star className="h-4 w-4 shrink-0 fill-yellow-400 text-yellow-400" />
                    <span>{t("threeStarParCondition", { par: puzzle.par })}</span>
                  </li>
                  <li>
                    <Star className="h-4 w-4 shrink-0 fill-yellow-400 text-yellow-400" />
                    <span>{t("threeStarCollisionCondition")}</span>
                  </li>
                </ul>
                <Button className="execute" onClick={dismissNotice}>
                  {t("startPlaying")}
                </Button>
              </section>
            </div>
          ) : undefined
        }
        plannedMovesLayout={murderer && started && !showBoard}
        showQuickActions={!won && !simulating && (started || level === "easy")}
        showControlsPanel={
          !won &&
          !simulating &&
          ((!started && level !== "easy") || panelsVisible || (murderer && started))
        }
        showCarsPanel={!won && !simulating && (panelsVisible || (murderer && started))}
        controls={{
          started,
          showStartControl: level !== "easy",
          onStart: start,
          move,
          onMoveChange: setMove,
          steps,
          onStepsChange: setSteps,
          controlsDisabled: simulating,
          showHint: !won && !simulating && (started || level === "easy"),
          hintDisabled: simulating || won || failed || hints.peek,
          onHintClick: openHints,
          executeLabel: murderer ? t("addMove") : t("execute"),
          executeIcon: murderer ? "plus" : "play",
          executeDisabled: won || simulating,
          onExecute: execute,
        }}
        boardHeader={
          murderer &&
          started &&
          !simulating &&
          !won &&
          !failed &&
          !hints.peek &&
          hidden.size < cars.length ? (
            <Button
              variant="ghost"
              className="chip"
              onClick={() => setMurdererBoard((value) => !value)}
            >
              {murdererBoard ? <Layers className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {t(murdererBoard ? "plannedMoves" : "hintRevealedBoard")}
            </Button>
          ) : null
        }
        board={{
          cars: boardCars,
          selectedId: sel,
          hiddenIds: hidden,
          revealed: boardRevealed,
          won,
          warn,
          warnAction: startWarningAction,
          drag,
          getCarLabel: (c, isHidden) => (isHidden ? t("hiddenCar") : c.name),
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: handlePointerUp,
          onPointerCancel: () => {
            dragStart.current = null;
            setDrag(null);
          },
          children: failed ? (
            <FailureOverlay
              reason={failReason}
              onRetry={() => loadPuzzle(idx)}
              life={{ ...life, coins }}
            />
          ) : null,
        }}
        customCenter={
          !showBoard ? (
            <div
              data-has-moves={plan.length > 0 ? "true" : "false"}
              className="planned-moves-panel panel relative flex min-h-0 w-full flex-1 flex-col gap-2 self-start max-h-[var(--board)]"
            >
              <BoardWarning warn={warn} action={startWarningAction} />
              <h2 className="panel-title mb-0">{t("plannedMoves")}</h2>
              {plan.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">{t("planEmpty")}</p>
              ) : (
                <ol className="planned-moves-list flex min-h-0 max-h-[35vh] flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto pr-1 sm:max-h-[50vh]">
                  {plan.map((p, i) => {
                    const c = cars.find((x) => x.id === p.id);
                    if (!c) return null;
                    return (
                      <li
                        key={i}
                        className="flex min-w-0 items-center gap-3 rounded-lg border bg-background px-3 py-2 text-sm"
                      >
                        <span className="w-6 shrink-0 font-display text-muted-foreground">{i + 1}.</span>
                        <span className="h-3 w-5 shrink-0 rounded-sm" style={{ background: c.color }} />
                        <span className="min-w-0 flex-1 truncate">
                          {c.id} · {c.name}
                        </span>
                        <span className="shrink-0 font-display">
                          {ARROW[p.move]} {p.steps}
                        </span>
                        <Button
                          variant="ghost"
                          aria-label={t("removeMove")}
                          onClick={() => setPlan((q) => q.filter((_, j) => j !== i))}
                          className="shrink-0 text-muted-foreground hover:text-foreground"
                          disabled={simulating}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    );
                  })}
                  <div ref={planEndRef} />
                </ol>
              )}
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setPlan([])}
                  disabled={!plan.length || simulating}
                  className="chip"
                >
                  {t("clear")}
                </Button>
                <Button
                  variant="ghost"
                  onClick={submitPlan}
                  disabled={simulating}
                  className="execute flex flex-1 items-center justify-center gap-2"
                >
                  <Send className="h-4 w-4" /> {t("submitSolution")}
                </Button>
              </div>
            </div>
          ) : undefined
        }
        boardFooter={
          <div
            className={`game-stats flex w-full shrink-0 items-center justify-between gap-3 text-sm text-muted-foreground ${
              murderer && started && !showBoard ? "planning-status" : ""
            }`}
            style={{ width: "var(--board)" }}
          >
            <span>
              {t("movesLabel")}:{" "}
              <b className="font-display text-foreground">
                {murderer && !won ? plan.length : moves}
              </b>
            </span>
            <span className="min-w-0 flex-1 truncate text-center">{msg}</span>
            <span className="flex items-center gap-1">
              <Timer className="h-4 w-4" />
              <span className="font-display text-foreground">{clock}</span>
            </span>
          </div>
        }
        paletteCars={cars}
        paletteDisabled={simulating}
        onSelectCar={setSel}
      />

      {won && victoryReady && (
        <VictoryOverlay label={t("victory")} stars={wonStars} confetti={isRecord}>
          <h2 className="font-display">{t("victory")}</h2>
          {isLast && <p className="mt-2">{t("allDone")}</p>}
          <div className="mt-3 flex flex-col items-center gap-1 text-lg">
            <span>{t("statMoves", { n: moves })}</span>
            <span>{t("statTime", { t: clock })}</span>
            <span>{t("statPar", { n: puzzle.par })}</span>
          </div>
          <div className="victory-actions">
            <Button
              variant="ghost"
              className="chip"
              onClick={() => loadPuzzle(idx)}
              aria-label={t("playAgain")}
              title={t("playAgain")}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              className="victory-next"
              disabled={!isLast && nextLevelIndex === undefined}
              onClick={() => {
                if (isLast) loadPuzzle(idx);
                else if (nextLevelIndex !== undefined) jumpTo(nextLevelIndex);
              }}
            >
              {t(isLast ? "playAgain" : "nextLevel")}
            </Button>
            <Button asChild variant="secondary" className="victory-home role-home">
              <Link to="/">
                <Home />
                {t("home")}
              </Link>
            </Button>
          </div>
        </VictoryOverlay>
      )}

      {levelsOpen && (
        <div
          className="toy-dialog-overlay modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setLevelsOpen(false)}
        >
          <div
            className={`panel level-picker difficulty-${level} flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden p-0`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="level-picker-header sticky top-0 z-10 border-b bg-card px-4 py-3"
              data-has-locked-pack={!!firstLockedPack}
              dir={lang === "he" ? "rtl" : "ltr"}
            >
              <h2 className="level-picker-title font-display text-xl font-bold">
                {t("chooseLevel")}
              </h2>
              {firstLockedPack && (
                <div className="level-picker-unlock">
                  <Button
                    type="button"
                    variant="ghost"
                    className="level-picker-unlock-button"
                    onClick={() => {
                      if (unlockPack(firstLockedPack.packIndex)) setPackUnlockError(null);
                      else setPackUnlockError(firstLockedPack.packIndex);
                    }}
                  >
                    <Coins className="h-4 w-4 shrink-0" />
                    {t("unlockNextPack", { cost: PACK_UNLOCK_COST })}
                  </Button>
                  {packUnlockError === firstLockedPack.packIndex && (
                    <p className="level-picker-unlock-error" role="alert">
                      {t("packUnlockInsufficient", {
                        cost: PACK_UNLOCK_COST,
                        have: coins,
                      })}
                    </p>
                  )}
                </div>
              )}
              <Button
                variant="ghost"
                aria-label={t("close")}
                onClick={() => setLevelsOpen(false)}
                className="level-picker-close chip"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-auto p-4">
              {packs.map((pack) => {
                const isCollapsed = collapsedPacks[pack.packNumber] ?? !pack.unlocked;

                return (
                  <div
                    key={pack.packNumber}
                    className="pack-card rounded-lg border bg-card p-3"
                    data-unlocked={pack.unlocked}
                  >
                    <div className="pack-card-header">
                      <Button
                        variant="ghost"
                        onClick={() => togglePack(pack.packNumber, isCollapsed)}
                        className="pack-heading flex w-full items-center justify-between text-start transition-colors hover:opacity-80"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-sm font-bold sm:text-base">
                          {!pack.unlocked ? (
                            <Lock className="h-4 w-4 shrink-0 text-amber-500" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                          )}
                          <span>{t("packTitle", { n: pack.packNumber })}</span>
                          {isCollapsed ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                          )}
                        </span>
                        <span className="pack-card-progress text-xs text-muted-foreground">
                          {pack.unlocked
                            ? t("tierSolved", {
                                a: pack.solvedCount,
                                b: pack.levels.length,
                              })
                            : t("packLocked", { n: pack.remainingToUnlock })}
                        </span>
                      </Button>
                    </div>

                    {!isCollapsed && (
                      <div className="pack-level-grid mt-3 grid border-t border-border/50 pt-2">
                        {pack.levels.map(({ globalIdx, progressIdx, globalLevelNumber, packLevelNumber }) => {
                          const done = (progress[progressIdx]?.stars ?? 0) > 0;
                          const starCount = progress[progressIdx]?.stars ?? 0;
                          const bestSecs = progress[progressIdx]?.bestTime;

                          return (
                            <Button
                              variant="ghost"
                              key={globalLevelNumber}
                              disabled={!pack.unlocked}
                              onClick={() => jumpTo(globalIdx)}
                              data-active={globalIdx === idx}
                              className="ctrl level-tile relative flex min-h-[4rem] flex-col items-center justify-center p-2 font-display disabled:opacity-40"
                            >
                              {packLevelNumber}
                              {!pack.unlocked && (
                                <Lock className="h-3 w-3 text-muted-foreground" />
                              )}
                              {done && (
                                <CheckCircle2 className="absolute -right-1 -top-1 h-4 w-4 text-primary" />
                              )}

                              {pack.unlocked && starCount > 0 && (
                                <div className="mt-1 flex gap-0.5">
                                  {[1, 2, 3].map((s) => (
                                    <Star
                                      key={s}
                                      className={`h-2.5 w-2.5 ${s <= starCount ? "fill-yellow-400 text-yellow-400" : "text-gray-400"}`}
                                    />
                                  ))}
                                </div>
                              )}

                              {pack.unlocked && done && bestSecs !== undefined && (
                                <span className="mt-0.5 font-display text-[10px] font-semibold text-muted-foreground">
                                  {formatTime(bestSecs)}
                                </span>
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <AlertDialog
        open={resetConfirmationOpen}
        onOpenChange={(open) => {
          setResetConfirmationOpen(open);
          if (!open) setResetInsufficient(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("resetConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("resetConfirmDescription")}
              <span className="mt-1 block font-semibold">
                {t("resetCost", { cost: BOARD_RESET_COST })}
              </span>
              {resetInsufficient && (
                <span className="mt-1 block text-destructive" role="alert">
                  {t("resetInsufficient", { cost: BOARD_RESET_COST, have: coins })}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="role-reset-cancel">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="role-reset-confirm"
              onClick={(event) => {
                if (!spendCoins(BOARD_RESET_COST)) {
                  event.preventDefault();
                  setResetInsufficient(true);
                  return;
                }
                soundEngine.playReset();
                loadPuzzle(idx);
              }}
            >
              {t("reset")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
