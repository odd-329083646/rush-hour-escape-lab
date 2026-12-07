import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LEVELS, type Level } from "@/engine/game";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n";
import { SettingsButton } from "@/components/settings-dialog";
import { CoinsBadge } from "@/components/coins-badge";
import { blApi } from "@/engine/blApi";

export const Route = createFileRoute("/play")({
  head: () => ({
    meta: [
      { title: "Regular Games - Rush Hour Vanishing Cars" },
      {
        name: "description",
        content: "Choose a difficulty mode: Easy, Medium, Hard or Murderer, then start solving.",
      },
      { property: "og:title", content: "Regular Games - Rush Hour Vanishing Cars" },
      {
        property: "og:description",
        content: "Four difficulty modes of parking-lot puzzles, from Easy to Murderer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Play,
});

function Play() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [explanationLevel, setExplanationLevel] = useState<Level | null>(null);
  const [continueLevel, setContinueLevel] = useState<Level | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  function showExplanation(level: Level, proceedAfterward: boolean) {
    setExplanationLevel(level);
    setContinueLevel(proceedAfterward ? level : null);
    setDontShowAgain(false);
    setExplanationOpen(true);
  }

  function closeExplanation(open: boolean) {
    setExplanationOpen(open);
    if (!open) {
      setExplanationLevel(null);
      setContinueLevel(null);
      setDontShowAgain(false);
    }
  }

  function continueToDifficulty() {
    if (!continueLevel) return;
    if (dontShowAgain) blApi.settings.setDifficultyExplanationDismissed(true);
    void navigate({ to: "/game/$level", params: { level: continueLevel } });
    closeExplanation(false);
  }

  return (
    <main className="mode-screen lot-bg flex h-dvh flex-col items-center justify-center gap-5 overflow-hidden px-5 py-5">
      <header className="mode-tools grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <Button asChild variant="ghost" className="chip role-back px-3">
          <Link to="/" aria-label={t("backMenu")} title={t("backMenu")}>
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t("menu")}</span>
          </Link>
        </Button>
        <div className="flex shrink-0 items-center gap-2">
          <CoinsBadge />
          <SettingsButton />
        </div>
      </header>

      <div className="home-title text-center !pt-0">
        <p className="home-edition font-display text-sm font-semibold">{t("regularGames")}</p>
        <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">{t("chooseMode")}</h1>
      </div>

      <nav className="flex w-full max-w-sm flex-col gap-3" aria-label={t("chooseMode")}>
        {(Object.keys(LEVELS) as Level[]).map((l) => (
          <div className="relative w-full" key={l}>
            <Button asChild className={`mode-entry mode-${l} h-14 text-lg`}>
              <Link
                to="/game/$level"
                params={{ level: l }}
                className="w-full"
                onClick={(event) => {
                  if (blApi.settings.getDifficultyExplanationDismissed()) return;
                  event.preventDefault();
                  showExplanation(l, true);
                }}
              >
                <span>{t(`level.${l}`)}</span>
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="difficulty-info-trigger"
              aria-label={t("difficultyExplanationInfo", { level: t(`level.${l}`) })}
              title={t("difficultyExplanationInfo", { level: t(`level.${l}`) })}
              onClick={() => showExplanation(l, false)}
            >
              <span className="flex h-full w-full items-center justify-center">?</span>
            </Button>
          </div>
        ))}
      </nav>

      <Dialog open={explanationOpen} onOpenChange={closeExplanation}>
        <DialogContent
          closeLabel={t("close")}
          className={lang === "he" ? "text-right" : undefined}
        >
          {explanationLevel && (
            <>
              <DialogHeader
                dir={lang === "he" ? "rtl" : undefined}
                className={lang === "he" ? "text-right sm:text-right" : undefined}
              >
                <DialogTitle>
                  {t("difficultyExplanationTitle", {
                    level: t(`level.${explanationLevel}`),
                  })}
                </DialogTitle>
                <DialogDescription className={lang === "he" ? "text-right" : undefined}>
                  {t(`modeDesc.${explanationLevel}`)}
                </DialogDescription>
              </DialogHeader>
              {continueLevel && (
                <div
                  dir={lang === "he" ? "rtl" : undefined}
                  className="flex items-center gap-2"
                >
                  <Checkbox
                    id="difficulty-explanation-dismiss"
                    checked={dontShowAgain}
                    onCheckedChange={(checked) => setDontShowAgain(checked === true)}
                  />
                  <Label htmlFor="difficulty-explanation-dismiss">
                    {t("difficultyExplanationDontShowAgain")}
                  </Label>
                </div>
              )}
              <DialogFooter>
                {continueLevel ? (
                  <Button onClick={continueToDifficulty}>
                    {t("difficultyExplanationContinue", {
                      level: t(`level.${continueLevel}`),
                    })}
                  </Button>
                ) : (
                  <Button onClick={() => closeExplanation(false)}>
                    {t("difficultyExplanationGotIt")}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
