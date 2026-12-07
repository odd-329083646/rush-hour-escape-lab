import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useI18n } from "@/lib/i18n";
import { useTournament } from "@/hooks/use-tournament";
import { blApi } from "@/engine/blApi";
import { notificationToast as toast } from "@/lib/notificationToast";
import { useProfile } from "@/hooks/useProfile";
import { useDuelInvitations } from "@/hooks/useDuelInvitations";

const RACE_WIN_COINS = 90;

export function useCompetitions() {
  const { t } = useI18n();
  const storage = blApi.ports.storage;
  const { snapshot, ready, busy, connected, clockOffset, action, commitMove } = useTournament({
    resetResultsOnEntry: true,
  });
  const { profile } = useProfile();
  const [joinOpen, setJoinOpen] = useState(false);
  const [friendOpen, setFriendOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [recipientCode, setRecipientCode] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const { send } = useDuelInvitations();
  const [forfeitOpen, setForfeitOpen] = useState(false);
  const [code, setCode] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [coins, setCoins] = useState(() => blApi.rewards.getCoins(storage));

  const paidMatchId = useRef<string | null>(null);
  const rewardedMatchId = useRef<string | null>(null);
  const pendingFriendMatchId = useRef<string | null>(null);

  const refreshCoins = useCallback(() => {
    setCoins(blApi.rewards.getCoins(storage));
  }, [storage]);

  useEffect(() => {
    refreshCoins();
    const onCoinsUpdated = () => refreshCoins();
    window.addEventListener("rush_hour_coins_updated", onCoinsUpdated);
    return () => window.removeEventListener("rush_hour_coins_updated", onCoinsUpdated);
  }, [refreshCoins]);

  const match = snapshot?.match;
  const isMatchActive = match?.status === "playing" || match?.status === "waiting";

  useEffect(() => {
    if (!isMatchActive) return;
    setNow(Date.now());
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, [isMatchActive]);

  const guestId = snapshot?.guest.id;
  const isHost = match?.a === guestId;

  // זיכוי פרס ניצחון מקומי פעם אחת לכל match.id
  useEffect(() => {
    if (
      match?.id &&
      match.status === "finished" &&
      guestId &&
      match.winner === guestId &&
      rewardedMatchId.current !== match.id
    ) {
      rewardedMatchId.current = match.id;
      blApi.rewards.addCoins(RACE_WIN_COINS, storage);
      refreshCoins();
    }
  }, [match?.id, match?.status, match?.winner, guestId, storage, refreshCoins]);

  const mine = useMemo(
    () => (match ? (isHost ? match.a_state : match.b_state) : null),
    [match, isHost],
  );
  const opponent = useMemo(
    () => (match ? (isHost ? match.b_state : match.a_state) : null),
    [match, isHost],
  );
  const opponentName = match ? (isHost ? match.b_name : match.a_name) : null;
  const opponentCountry = match ? (isHost ? match.b_country : match.a_country) : null;
  const opponentAvatarId = match ? (isHost ? match.b_avatar_id : match.a_avatar_id) : undefined;

  const start = useMemo(
    () => (match?.started_at ? Date.parse(match.started_at) : 0),
    [match?.started_at],
  );
  const serverNow = now + clockOffset;
  const countdown = match?.status === "playing" ? Math.ceil((start - serverNow) / 1000) : 0;
  const elapsed = Math.max(0, Math.floor((serverNow - start) / 1000)) || 0;

  const waitRemaining = useMemo(() => {
    if (!match?.created_at) return 0;
    return blApi.tournament.raceWaitRemaining(match, serverNow);
  }, [match?.created_at, match?.private, serverNow]);

  const winner = match?.winner === guestId;
  const resultElapsed = useMemo(() => {
    if (!match?.started_at || !match?.updated_at) return 0;
    return Math.max(
      0,
      Math.floor((Date.parse(match.updated_at) - Date.parse(match.started_at)) / 1000),
    );
  }, [match?.started_at, match?.updated_at]);

  const begin = useCallback(
    async (kind: "random" | "create" | "join", room?: string, keepFriendOpen = false) => {
      const fee = blApi.constants.entryFee;
      const spent = blApi.rewards.spendCoins(fee, storage);
      refreshCoins();
      if (!spent) {
        toast.error(t("raceNeedCoins"));
        return null;
      }
      setUnavailable(false);
      if (!keepFriendOpen) setFriendOpen(false);
      const result = await action(kind, room ? { code: room } : undefined);
      if (!result?.match || (kind === "join" && result?.error === "unavailable")) {
        blApi.rewards.addCoins(fee, storage);
        refreshCoins();
        if (kind === "join" && result?.error === "unavailable") setUnavailable(true);
      } else {
        paidMatchId.current = result.match.id;
      }
      return result;
    },
    [action, t, storage, refreshCoins],
  );

  const dismiss = useCallback(async () => {
    const wasCancelled = match?.status === "cancelled";
    const currentMatchId = match?.id ?? null;
    setUnavailable(false);
    await action("leave");
    if (wasCancelled && currentMatchId && paidMatchId.current === currentMatchId) {
      blApi.rewards.addCoins(blApi.constants.entryFee, storage);
      paidMatchId.current = null;
    }
    refreshCoins();
  }, [action, match?.id, match?.status, storage, refreshCoins]);

  const closeFriend = useCallback(() => {
    setFriendOpen(false);
    setRecipientCode("");
    const pendingId = pendingFriendMatchId.current;
    pendingFriendMatchId.current = null;
    if (!pendingId) return;
    if (paidMatchId.current === pendingId) {
      blApi.rewards.addCoins(blApi.constants.entryFee, storage);
      paidMatchId.current = null;
      refreshCoins();
    }
    void action("cancel").then(() => action("leave"));
  }, [action, storage, refreshCoins]);

  const sendInvite = async () => {
    const recipient = recipientCode.trim();
    if (!recipient || sendingInvite) return;
    setSendingInvite(true);
    try {
      if (!pendingFriendMatchId.current) {
        if (match?.status === "waiting" && match.private) {
          pendingFriendMatchId.current = match.id;
        } else {
          const created = await begin("create", undefined, true);
          if (!created?.match) return;
          pendingFriendMatchId.current = created.match.id;
        }
      }
      const result = await send(recipient);
      if (result.sent) {
        pendingFriendMatchId.current = null;
        toast.success(t("raceInviteSent"));
        setRecipientCode("");
        setFriendOpen(false);
      } else {
        toast.error(
          t(
            result.error === "not_found"
              ? "raceInviteNotFound"
              : result.error === "ambiguous"
                ? "raceInviteAmbiguous"
                : result.error === "rate"
                  ? "raceInviteRateLimit"
                  : "raceInviteFailed",
          ),
        );
      }
    } catch {
      toast.error(t("raceInviteFailed"));
    } finally {
      setSendingInvite(false);
    }
  };

  return {
    t,
    snapshot,
    ready,
    busy,
    connected,
    clockOffset,
    action,
    profile,
    joinOpen,
    setJoinOpen,
    friendOpen,
    setFriendOpen,
    closeFriend,
    unavailable,
    recipientCode,
    setRecipientCode,
    sendingInvite,
    sendInvite,
    phase: blApi.tournament.raceIntroPhase(match?.started_at ?? null, serverNow),
    forfeitOpen,
    setForfeitOpen,
    code,
    setCode,
    now,
    coins,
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
    commit: commitMove,
    dismiss,
  };
}