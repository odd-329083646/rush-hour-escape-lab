import { useCompetitions } from "@/hooks/useCompetitions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  CircleHelp,
  Coins,
  Copy,
  Home,
  LoaderCircle,
  Shuffle,
  Trophy,
  Users,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SettingsButton } from "@/components/settings-dialog";
import { TournamentBoard } from "@/components/tournament-board";
import { flag } from "@/lib/profile";
import { fmtTime } from "@/lib/daily-scores";
import { formatRoomCode, normalizeRoomCode } from "@/lib/tournament";
import { notificationToast as toast } from "@/lib/notificationToast";
import { CoinsBadge } from "@/components/coins-badge";
import { VictoryOverlay } from "@/components/victory-overlay";
import { PlayerAvatar } from "@/components/player-avatar";
import { RaceVersus } from "@/components/race-versus";

export const Route = createFileRoute("/competitions")({
  validateSearch: (search: Record<string, unknown>): { room?: string } => {
    const room = typeof search["room"] === "string" ? normalizeRoomCode(search["room"]) : null;
    return room ? { room } : {};
  },
  head: () => ({
    meta: [
      { title: "Live Duel Tournament - Rush Hour Vanishing Cars" },
      {
        name: "description",
        content:
          "Race a guest opponent through three shared Rush Hour puzzles. Find a random rival or join a friend's private room.",
      },
      { property: "og:title", content: "Competitions - Rush Hour Vanishing Cars" },
      {
        property: "og:description",
        content:
          "Live guest competitions, private room codes, and three-puzzle head-to-head races.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Competitions,
});

function Competitions() {
  const {
    t,
    ready,
    busy,
    connected,
    action,
    profile,
    joinOpen,
    setJoinOpen,
    forfeitOpen,
    setForfeitOpen,
    code,
    setCode,
    match,
    mine,
    opponent,
    opponentName,
    opponentCountry,
    opponentAvatarId,
    start,
    serverNow,
    countdown,
    elapsed,
    waitRemaining,
    winner,
    resultElapsed,
    begin,
    commit,
    dismiss,
    friendOpen,
    setFriendOpen,
    closeFriend,
    unavailable,
    recipientCode,
    setRecipientCode,
    sendingInvite,
    sendInvite,
    phase,
  } = useCompetitions();
  const navigate = useNavigate();
  const { room } = Route.useSearch();
  const joinedRoom = useRef<string | undefined>(undefined);
  const [raceInfoOpen, setRaceInfoOpen] = useState(false);
  useEffect(() => {
    if (!room || !ready || busy || joinedRoom.current === room) return;
    joinedRoom.current = room;
    void begin("join", room);
    void navigate({ to: "/competitions", search: {}, replace: true });
  }, [room, ready, busy, begin, navigate]);
  const backHome = async () => {
    await dismiss();
    void navigate({ to: "/" });
  };

  const resultBody = (
    <>
      <div className="grid grid-cols-2 divide-x divide-border border-y border-border py-4 text-sm">
        <div className="flex min-w-0 flex-col gap-2 px-2">
          <strong className="flex items-center justify-center gap-2">
            <PlayerAvatar avatarId={profile?.avatarId} />
            <span className="truncate">{profile.username}</span>
          </strong>
          <span>
            {t("statTime", { t: fmtTime(mine?.index === 3 ? mine.elapsed : resultElapsed) })}
          </span>
          <span>{t("statMoves", { n: mine?.totalMoves ?? 0 })}</span>
          <span className="text-xs text-muted-foreground">
            {mine?.index === 3 ? t("raceFinished") : t("raceIncomplete")}
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-2 px-2">
          <strong className="flex items-center justify-center gap-2">
            <PlayerAvatar avatarId={opponentAvatarId} />
            <span className="truncate">{opponentName}</span>
          </strong>
          <span>
            {t("statTime", {
              t: fmtTime(opponent?.index === 3 ? opponent.elapsed : resultElapsed),
            })}
          </span>
          <span>{t("statMoves", { n: opponent?.totalMoves ?? 0 })}</span>
          <span className="text-xs text-muted-foreground">
            {opponent?.index === 3 ? t("raceFinished") : t("raceIncomplete")}
          </span>
        </div>
      </div>
      <div className="victory-actions">
        <Button
          className="victory-next"
          disabled={busy}
          onClick={() => {
            void dismiss();
          }}
        >
          {t("playAgain")}
        </Button>
        <Button
          variant="secondary"
          className="victory-home"
          disabled={busy}
          onClick={() => {
            void backHome();
          }}
        >
          <Home className="h-4 w-4" />
          {t("backHome")}
        </Button>
      </div>
    </>
  );

  return (
    <main
      className="tournament lot-bg flex h-dvh flex-col gap-3 overflow-hidden px-3 py-3"
      dir="ltr"
    >
      <header className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2">
        {match?.status === "playing" ? (
          <Button
            variant="ghost"
            size="icon"
            className="chip role-back"
            aria-label={t("raceForfeit")}
            title={t("raceForfeit")}
            onClick={() => setForfeitOpen(true)}
          >
            <Home className="h-4 w-4" />
          </Button>
        ) : match?.status === "waiting" ? (
          <Button
            variant="ghost"
            size="icon"
            className="chip role-back"
            aria-label={t("raceCancel")}
            onClick={() => {
              void action("cancel");
            }}
          >
            <Home className="h-4 w-4" />
          </Button>
        ) : (
          <Button asChild variant="ghost" size="icon" className="chip role-home">
            <Link to="/" aria-label={t("backMenu")}>
              <Home className="h-4 w-4" />
            </Link>
          </Button>
        )}

        <h1 className="font-display text-base font-bold sm:text-xl">{t("raceTitle")}</h1>

        <div className="flex items-center gap-2">
          <CoinsBadge />
          <SettingsButton />
        </div>
      </header>

      {match?.status === "playing" && mine ? (
        <>
          <div className="race-hud mx-auto grid w-full max-w-6xl shrink-0 grid-cols-2 gap-2 text-sm">
            <div className="race-hud-card min-w-0">
              <PlayerAvatar avatarId={profile?.avatarId} />
              <div className="min-w-0 flex-1">
                <p dir="auto" className="truncate font-semibold">
                  {profile?.country ? flag(profile.country) : ""} {profile?.username}
                </p>
                <p dir="auto" className="truncate text-xs opacity-80">
                  {t("raceProgress", { n: Math.min(mine.index + 1, 3), moves: mine.moves })} ·{" "}
                  {fmtTime(elapsed)}
                </p>
              </div>
            </div>
            <div className="race-hud-card min-w-0 flex-row-reverse text-right">
              <PlayerAvatar avatarId={opponentAvatarId} />
              <div className="min-w-0 flex-1">
                <p dir="auto" className="truncate font-semibold">
                  {opponentCountry ? flag(opponentCountry) : ""} {opponentName}
                </p>
                <p dir="auto" className="truncate text-xs opacity-80">
                  {opponent?.index === 3
                    ? t("raceFinished")
                    : t("raceProgress", {
                        n: Math.min((opponent?.index ?? 0) + 1, 3),
                        moves: opponent?.moves ?? 0,
                      })}
                </p>
              </div>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <TournamentBoard
              key={mine.index}
              state={mine}
              blocked={countdown > 0 || forfeitOpen || mine.index >= 3}
              onMove={commit}
            />
          </div>
          <p className="mx-auto flex items-center gap-1 text-[10px] text-muted-foreground">
            <Wifi className="h-3 w-3" />
            {connected ? t("raceLive") : t("raceReconnecting")}
          </p>
          {phase === "vs" && (
            <RaceVersus
              players={[
                { name: match.a_name, country: match.a_country, avatarId: match.a_avatar_id },
                {
                  name: match.b_name ?? "",
                  country: match.b_country ?? "",
                  avatarId: match.b_avatar_id,
                },
              ]}
            />
          )}
          {phase !== "vs" && countdown >= 0 && serverNow < start + 700 && (
            <div className="modal-backdrop fixed inset-0 z-40 grid place-items-center">
              <span className="font-display text-6xl font-bold text-primary">
                {countdown > 0 ? countdown : t("raceGo")}
              </span>
            </div>
          )}
        </>
      ) : !match ? (
        <section className="race-lobby profile-glass mx-auto my-auto flex w-full max-w-3xl flex-none flex-col justify-center">
          <div className="race-lobby-intro">
            <div className="race-lobby-copy">
              <div className="race-lobby-summary">
                <p dir="auto" className="font-display text-lg font-semibold">
                  {t("raceDescription")}
                </p>
                <div className="flex flex-wrap gap-2 text-sm">
                  <span dir="auto" className="race-lobby-pill">
                    <Coins className="h-4 w-4" />
                    {t("raceEntry")}
                  </span>
                  <span dir="auto" className="race-lobby-pill race-lobby-pill-prize">
                    <Trophy className="h-4 w-4" />
                    {t("racePrize")}
                  </span>
                </div>
              </div>
              <Button
                variant="outline"
                className="race-info-button"
                dir="auto"
                aria-haspopup="dialog"
                aria-expanded={raceInfoOpen}
                onClick={() => setRaceInfoOpen(true)}
              >
                <CircleHelp className="h-4 w-4" />
                {t("raceInfo")}
              </Button>
            </div>
          </div>
          <div className="race-lobby-actions">
            <Button
              className="race-action race-action-primary h-auto"
              dir="auto"
              disabled={!ready || busy}
              onClick={() => begin("random")}
            >
              <Shuffle className="race-action-icon h-5 w-5" />
              <span className="race-action-copy" dir="auto">
                <strong>{t("raceRandom")}</strong>
                <small>{t("raceRandomDetail")}</small>
              </span>
            </Button>
            <Button
              variant="outline"
              className="race-action race-action-friend h-auto"
              dir="auto"
              disabled={!ready || busy}
              onClick={() => setFriendOpen(true)}
            >
              <Users className="race-action-icon h-5 w-5" />
              <span className="race-action-copy" dir="auto">
                <strong>{t("raceFriend")}</strong>
                <small>{t("raceFriendDetail")}</small>
              </span>
            </Button>
          </div>
          {!ready && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {t("raceConnecting")}
            </p>
          )}
        </section>
      ) : null}

      {match?.status === "finished" && winner && (
        <VictoryOverlay label={t("raceWon")} confetti>
          <h2 className="font-display">{t("raceWon")}</h2>
          <p className="mt-2">{t("raceReward")}</p>
          <div className="mt-3">{resultBody}</div>
        </VictoryOverlay>
      )}

      <Dialog
        open={
          unavailable ||
          (!friendOpen && match?.status === "waiting") ||
          (match?.status === "finished" && !winner) ||
          match?.status === "cancelled"
        }
      >
        <DialogContent
          className={`w-[calc(100%-2rem)] rounded-lg bg-card text-center [&>button:last-child]:hidden`}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          {match?.status === "waiting" ? (
            <>
              <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-primary" />
              <DialogTitle className="font-display text-xl">
                {t(match.private ? "raceWaiting" : "raceSearching")}
              </DialogTitle>
              <DialogDescription>{t("raceWaitRemaining", { n: waitRemaining })}</DialogDescription>
              {match.room_code && (
                <div className="flex items-center justify-center gap-2">
                  <strong className="font-display text-4xl text-primary">
                    {formatRoomCode(match.room_code)}
                  </strong>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("raceCopy")}
                    title={t("raceCopy")}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(formatRoomCode(match.room_code ?? ""));
                        toast.success(t("raceCopied"));
                      } catch {
                        toast.error(t("raceConnectionError"));
                      }
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              )}
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void action("cancel");
                }}
              >
                {t("raceCancel")}
              </Button>
            </>
          ) : match?.status === "finished" ? (
            <>
              <Trophy className="mx-auto h-12 w-12 text-primary" />
              <DialogTitle className="font-display text-2xl">{t("raceLost")}</DialogTitle>
              <DialogDescription>{t("raceNoReward")}</DialogDescription>
              {resultBody}
            </>
          ) : (
            <>
              <DialogTitle>
                {t(
                  unavailable
                    ? "raceUnavailable"
                    : match?.private
                      ? "racePrivateExpired"
                      : "raceTimeout",
                )}
              </DialogTitle>
              <DialogDescription>
                {t(
                  unavailable ? "raceCoinsSafe" : match?.private ? "raceRefund" : "raceTimeoutBody",
                )}
              </DialogDescription>
              <Button
                className="execute"
                disabled={busy}
                onClick={() => {
                  void dismiss();
                }}
              >
                {t("tryAgain")}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void backHome();
                }}
              >
                {t("backHome")}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={friendOpen}
        onOpenChange={(open) => {
          if (open) setFriendOpen(true);
          else closeFriend();
        }}
      >
        <DialogContent className="text-center">
          <DialogTitle>{t("raceFriend")}</DialogTitle>
          <DialogDescription>{t("raceEntry")}</DialogDescription>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void sendInvite();
            }}
          >
            <label className="text-sm" htmlFor="recipient-code">
              {t("raceRecipientCode")}
            </label>
            <input
              id="recipient-code"
              autoFocus
              autoComplete="off"
              value={recipientCode}
              placeholder={t("raceRecipientPlaceholder")}
              onChange={(event) => setRecipientCode(event.target.value)}
              className="min-w-0 rounded-md border border-input bg-background p-3 text-sm"
            />
            <Button
              className="execute"
              type="submit"
              disabled={busy || sendingInvite || !recipientCode.trim()}
            >
              {sendingInvite && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {t("raceSendInvite")}
            </Button>
            <Button variant="outline" type="button" onClick={closeFriend}>
              {t("close")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={raceInfoOpen} onOpenChange={setRaceInfoOpen}>
        <DialogContent className="race-rules-dialog" dir="auto">
          <DialogTitle className="font-display text-xl">{t("raceInfoTitle")}</DialogTitle>
          <DialogDescription>{t("raceInfoLead")}</DialogDescription>
          <ul className="race-rules-list">
            <li>{t("raceInfoRounds")}</li>
            <li>{t("raceInfoCoins")}</li>
            <li>{t("raceInfoRefunds")}</li>
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-lg bg-card [&>button:last-child]:hidden">
          <DialogTitle>{t("raceJoin")}</DialogTitle>
          <DialogDescription>{t("raceEntry")}</DialogDescription>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const room = normalizeRoomCode(code);
              if (!room) {
                toast.error(t("raceInvalidCode"));
                return;
              }
              setJoinOpen(false);
              begin("join", room);
            }}
          >
            <label className="flex flex-col gap-2 text-sm">
              {t("raceRoomCode")}
              <input
                aria-label={t("raceRoomCode")}
                autoFocus
                inputMode="numeric"
                maxLength={7}
                placeholder="000-000"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="rounded-md border border-input bg-background px-3 py-3 text-center font-display text-2xl text-foreground"
              />
            </label>
            <Button className="execute" type="submit" disabled={busy}>
              {t("raceJoin")}
            </Button>
            <Button variant="outline" type="button" onClick={() => setJoinOpen(false)}>
              {t("close")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={forfeitOpen} onOpenChange={setForfeitOpen}>
        <DialogContent className="w-[calc(100%-2rem)] rounded-lg bg-card [&>button:last-child]:hidden">
          <DialogTitle>{t("raceForfeit")}</DialogTitle>
          <DialogDescription>{t("raceForfeitBody")}</DialogDescription>
          <div className="flex gap-3">
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                await action("forfeit");
                setForfeitOpen(false);
              }}
            >
              {t("raceForfeit")}
            </Button>
            <Button variant="outline" onClick={() => setForfeitOpen(false)}>
              {t("close")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
