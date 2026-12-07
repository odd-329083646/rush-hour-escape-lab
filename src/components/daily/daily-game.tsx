import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import { useDailyGame } from "@/hooks/useDailyGame";
import { useExitAnimation } from "@/hooks/useExitAnimation";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Coins, Home, RotateCcw } from "lucide-react";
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
import { GameArena } from "@/components/game-board";
import { DailyCalendar } from "./daily-calendar";
import { blApi } from "@/engine/blApi";
import { BOARD_RESET_COST } from "@/engine/rewardPolicy";
import { soundEngine } from "@/audio/soundEngine";

export function DailyGame({
  date,
  openCalendar = false,
}: {
  date: string;
  openCalendar?: boolean;
}) {
  const storage = blApi.ports.storage;
  const {
    t,
    start,
    par,
    cars,
    moves,
    setStartedAt,
    setNow,
    wonAt,
    loading,
    sel,
    setSel,
    steps,
    setSteps,
    move,
    setMove,
    hidden,
    setHidden,
    bumps,
    warn,
    coins,
    life,
    setCoins,
    spendCoins,
    result,
    hints,
    boardCars,
    calOpen,
    setCalOpen,
    dragStart,
    drag,
    setDrag,
    failed,
    failReason,
    reset,
    elapsed,
    started,
    useHint,
    execute,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    label,
  } = useDailyGame({ date, openCalendar });

  const [resetConfirmationOpen, setResetConfirmationOpen] = useState(false);
  const [resetInsufficient, setResetInsufficient] = useState(false);
  const victoryReady = useExitAnimation(wonAt);
  const { panelsVisible } = useSettings();
  const requestReset = () => {
    const boardChanged =
      cars.length !== start.length ||
      cars.some((car, index) => {
        const initialCar = start[index];
        return (
          !initialCar ||
          car.id !== initialCar.id ||
          car.row !== initialCar.row ||
          car.col !== initialCar.col ||
          car.dir !== initialCar.dir
        );
      });

    if (moves > 0 || bumps > 0 || boardChanged) {
      setResetInsufficient(false);
      setResetConfirmationOpen(true);
    }
    else reset(start);
  };

  return (
    <main className="lot-bg flex h-dvh flex-col gap-2 overflow-hidden px-2 py-2 sm:px-4">
      <header className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2">
        <Button asChild variant="ghost" className="chip role-home px-2 sm:px-3.5">
          <Link to="/" aria-label={t("backHome")}>
            <Home className="h-4 w-4" />
            <span className="hidden sm:inline">{t("backHome")}</span>
          </Link>
        </Button>
        <h1 className="min-w-0 truncate font-display text-sm font-bold md:text-xl">
          {t("daily")} <span className="text-muted-foreground">· {label}</span>
        </h1>

        <div className="flex shrink-0 items-center gap-2">
          <CoinsBadge />

          <Button
            variant="ghost"
            className="chip role-calendar px-2 sm:px-3.5"
            onClick={() => setCalOpen(true)}
            aria-label={t("calendar")}
          >
            <CalendarDays className="h-4 w-4" />
            <span className="hidden sm:inline">{t("calendar")}</span>
          </Button>
          <Button
            variant="ghost"
            className="chip role-reset px-2 sm:px-3.5"
            onClick={requestReset}
            aria-label={t("reset")}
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
        level="medium"
        cars={cars}
        hidden={hidden}
        coins={coins}
        onUse={useHint}
      />

      <GameArena
        t={t}
        showControlsPanel={!started || panelsVisible}
        showCarsPanel={panelsVisible}
        controls={{
          started,
          startDisabled: loading,
          onStart: () => {
            setHidden(blApi.game.pickHidden(cars, "medium"));
            setStartedAt(Date.now());
            setNow(Date.now());
          },
          move,
          onMoveChange: setMove,
          steps,
          onStepsChange: setSteps,
          showHint: true,
          hintDisabled: !started || !!result || failed || hints.peek,
          onHintClick: () => {
            setCoins(blApi.rewards.getCoins(storage));
            hints.setOpen(true);
          },
          executeDisabled: !started || !!result || failed,
          onExecute: execute,
        }}
        board={{
          cars: boardCars,
          selectedId: sel,
          hiddenIds: hidden,
          revealed: hints.peek,
          won: wonAt !== null,
          warn,
          drag,
          getCarLabel: (c, isHidden) => (isHidden ? t("hiddenCar") : c.name),
          onCarClick: (c) => {
            if (started && !result) setSel(c.id);
          },
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: handlePointerUp,
          onPointerCancel: () => {
            dragStart.current = null;
            setDrag(null);
          },
          children: (
            <FailureOverlay
              reason={failReason}
              onRetry={() => reset(start)}
              isDaily
              life={{ ...life, coins }}
            />
          ),
        }}
        boardFooter={
          <div
            className="game-stats flex w-full items-center justify-between gap-3 text-sm"
            style={{ maxWidth: "var(--board)" }}
          >
            <span>
              {t("movesLabel")} <b className="font-display">{moves}</b>{" "}
              <span className="text-muted-foreground">/ {t("par", { n: par })}</span>
            </span>
            <span className="font-display">{blApi.dailyScores.fmtTime(elapsed)}</span>
            <span>
              {t("bumps")} <b className="font-display">{bumps}</b>
            </span>
          </div>
        }
        paletteCars={cars}
        paletteDisabled={!started || !!result}
        getPaletteCarLabel={(c) => `Select ${c.id} · ${c.name}`}
        onSelectCar={setSel}
      />

      {result && victoryReady && (
        <VictoryOverlay label={t("solved")} confetti={result.isRecord}>
          <div>
            <h2 className="font-display text-2xl font-bold">
              {result.isRecord ? t("newRecord") : t("solved")}
            </h2>
            <div className="mt-2 flex flex-col items-center text-muted-foreground">
              <span>{t("statMoves", { n: moves })}</span>
              <span>{t("statTime", { t: blApi.dailyScores.fmtTime(result.time) })}</span>
              <span>{t("statPar", { n: par })}</span>
            </div>
            {result.best !== null && (
              <div className="mt-1 text-sm">
                <p>
                  {t("yourVsBest", {
                    time: blApi.dailyScores.fmtTime(result.time),
                    best: blApi.dailyScores.fmtTime(result.best),
                  })}
                </p>
                {result.bestPlayerName && (
                  <p>
                    <bdi dir="auto">
                      {t("dailyRecordHolder", { name: result.bestPlayerName })}
                    </bdi>
                  </p>
                )}
              </div>
            )}

            <div className="mt-3 flex justify-center">
              {result.coinsEarned > 0 ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-sm font-bold text-amber-400">
                  <Coins className="h-4 w-4 fill-amber-400" />
                  <span>
                    {t("coinsEarned", { n: result.coinsEarned })}{" "}
                    {result.isRecord ? t("recordBonus") : ""}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">{t("replayNoCoins")}</span>
              )}
            </div>

            <div className="victory-actions">
              <Button
                variant="ghost"
                className="chip"
                onClick={() => {
                  setCalOpen(false);
                  reset(start);
                }}
                aria-label={t("playAgain")}
                title={t("playAgain")}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="chip role-calendar"
                onClick={() => setCalOpen(true)}
              >
                <CalendarDays className="h-4 w-4" /> {t("calendar")}
              </Button>
              <Button asChild variant="secondary" className="victory-home role-home">
                <Link to="/">
                  <Home className="h-4 w-4" /> {t("home")}
                </Link>
              </Button>
            </div>
          </div>
        </VictoryOverlay>
      )}
      <DailyCalendar open={calOpen} onClose={() => setCalOpen(false)} current={date} />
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
                reset(start);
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