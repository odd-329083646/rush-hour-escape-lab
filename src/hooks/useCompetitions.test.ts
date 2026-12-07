import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  action: vi.fn(),
  send: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));
vi.mock("@/lib/notificationToast", () => ({
  notificationToast: { error: mocks.error, success: mocks.success },
}));
vi.mock("@/hooks/use-tournament", () => ({
  useTournament: () => ({
    snapshot: null,
    ready: true,
    busy: false,
    action: mocks.action,
    commitMove: vi.fn(),
    clockOffset: 0,
  }),
}));
vi.mock("@/hooks/useProfile", () => ({
  useProfile: () => ({ profile: { username: "Guest", country: "IL", avatarId: "car" } }),
}));
vi.mock("@/hooks/useDuelInvitations", () => ({
  useDuelInvitations: () => ({
    inbox: { playerCode: "", invitations: [] },
    send: mocks.send,
    accept: vi.fn(),
    dismiss: vi.fn(),
  }),
}));
import { useCompetitions } from "./useCompetitions";
import { storageService } from "@/services/storageService";

beforeEach(() => {
  storageService.resetCache();
  localStorage.clear();
  localStorage.setItem("rush_hour_coins", "100");
});

afterEach(() => {
  cleanup();
  mocks.action.mockReset();
  mocks.send.mockReset();
  mocks.error.mockReset();
  mocks.success.mockReset();
  storageService.resetCache();
  localStorage.clear();
});
it("shows unavailable-room state only for a failed join, never a cancelled search", async () => {
  mocks.action.mockResolvedValue({ error: "unavailable" });
  const { result } = renderHook(() => useCompetitions());
  await act(async () => {
    await result.current.begin("join", "000000");
  });
  expect(result.current.unavailable).toBe(true);
  await act(async () => {
    await result.current.begin("random");
  });
  expect(result.current.unavailable).toBe(false);
  await act(async () => {
    await result.current.action("cancel");
  });
  expect(result.current.unavailable).toBe(false);
});

it("opens friend name entry without matchmaking and waits for a successful send", async () => {
  localStorage.setItem("rush_hour_coins", "100");
  let resolveSend!: (value: { sent: boolean }) => void;
  mocks.action.mockResolvedValue({ match: { id: "private-room" } });
  mocks.send.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveSend = resolve;
      }),
  );
  const { result } = renderHook(() => useCompetitions());

  act(() => {
    result.current.setFriendOpen(true);
    result.current.setRecipientCode("Friend");
  });
  expect(mocks.action).not.toHaveBeenCalled();
  expect(mocks.send).not.toHaveBeenCalled();
  expect(result.current.friendOpen).toBe(true);

  let sending!: Promise<void>;
  act(() => {
    sending = result.current.sendInvite();
  });
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(mocks.action).toHaveBeenCalledWith("create", undefined);
  expect(mocks.send).toHaveBeenCalledWith("Friend");
  expect(result.current.friendOpen).toBe(true);

  resolveSend({ sent: true });
  await act(async () => {
    await sending;
  });
  expect(result.current.friendOpen).toBe(false);
});

it("surfaces rejected invitation sends and resets the sending state", async () => {
  mocks.action.mockResolvedValue({ match: { id: "private-room" } });
  mocks.send.mockRejectedValue(new Error("network unavailable"));
  const { result } = renderHook(() => useCompetitions());

  act(() => {
    result.current.setFriendOpen(true);
    result.current.setRecipientCode("friend-code");
  });
  await act(async () => {
    await result.current.sendInvite();
  });

  expect(mocks.error).toHaveBeenCalled();
  expect(result.current.sendingInvite).toBe(false);
  expect(result.current.friendOpen).toBe(true);
});
