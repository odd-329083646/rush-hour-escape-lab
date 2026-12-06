import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Coins, Eye, ScanEye, ListChecks, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useI18n, type TKey } from "@/lib/i18n";
import { blApi } from "@/engine/blApi";
import type { HintType } from "@/engine/hints";
import type { Car, Level, Move } from "@/engine/game";
import { soundEngine } from "@/audio/soundEngine";

type PlannedMove = { id: string; move: Move; steps: number };

const OPTIONS: { type: HintType; title: TKey; Icon: typeof Eye }[] = [
  { type: "next", title: "hintNext", Icon: ArrowRight },
  { type: "peek", title: "hintPeek", Icon: ScanEye },
  { type: "reveal", title: "hintReveal", Icon: Eye },
  { type: "validate", title: "hintValidate", Icon: ListChecks },
];

export function HintSelection({
  open,
  onOpenChange,
  level,
  cars,
  hidden,
  plan = [],
  coins,
  onUse,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  level: Level;
  cars: Car[];
  hidden: Set<string>;
  plan?: PlannedMove[];
  coins: number;
  onUse: (type: HintType, id?: string) => string | void | Promise<string | void>;
}) {
  const { t } = useI18n();
  const [selecting, setSelecting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  useEffect(() => {
    if (!open) {
      setSelecting(false);
      setAnalyzing(false);
    }
  }, [open]);
  const showHintMessage = (message: string) => {
    if (message === t("noHint") || message === t("hintNoHidden")) {
      soundEngine.playNotification();
    }
    toast(message);
  };
  const use = (type: HintType, id?: string) => {
    const response = onUse(type, id);
    if (response instanceof Promise) {
      setAnalyzing(true);
      void response
        .then((nextMessage) => {
          setAnalyzing(false);
          if (nextMessage) showHintMessage(nextMessage);
          onOpenChange(false);
        })
        .catch(() => {
          setAnalyzing(false);
          showHintMessage(t("noHint"));
          onOpenChange(false);
        });
      return;
    }
    if (response) {
      showHintMessage(response);
      if (type === "reveal") setSelecting(false);
    }
    onOpenChange(false);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setSelecting(false);
        onOpenChange(value);
      }}
    >
      <DialogContent
        dir="ltr"
        aria-describedby={undefined}
        className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-auto rounded-lg [&>button:last-child]:hidden"
      >
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>{t(selecting ? "hintSelectCar" : "hintSelection")}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("close")}>
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Coins className="h-4 w-4" />
          {coins}
        </p>
        {selecting ? (
          <div className="grid grid-cols-4 gap-2">
            {cars
              .filter((c) => hidden.has(c.id))
              .map((c) => (
                <Button key={c.id} variant="outline" onClick={() => use("reveal", c.id)}>
                  {c.id}
                </Button>
              ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {OPTIONS.map(({ type, title, Icon }) => (
              <Button
                key={type}
                variant="outline"
                className="h-auto justify-start gap-3 whitespace-normal py-3 text-start"
                disabled={
                  analyzing ||
                  (type !== "reveal" && !blApi.hints.available(type, level, hidden, plan))
                }
                onClick={() => {
                  if (type === "reveal") {
                    if (hidden.size === 0) {
                      setSelecting(false);
                      showHintMessage(t("hintNoHidden"));
                      onOpenChange(false);
                    } else {
                      setSelecting(true);
                    }
                  } else {
                    if (type === "peek") {
                      onOpenChange(false);
                    }
                    use(type);
                  }
                }}
              >
                <Icon className="h-5 w-5 shrink-0 text-primary" />
                <span className="flex-1">{t(title)}</span>
                <span className="flex items-center gap-1">
                  <Coins className="h-4 w-4" />
                  {blApi.constants.hintCosts[type]}
                </span>
              </Button>
            ))}
          </div>
        )}
        {analyzing && (
          <p role="status" className="text-sm text-primary">
            {t("hintAnalyzing")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}