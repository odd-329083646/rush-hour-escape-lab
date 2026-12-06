import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AudioSwitches, AudioToggle } from "./sound-toggle";
import { useAudioSync } from "@/hooks/useAudio";
import { useSettings } from "@/hooks/useSettings";
import { storageService } from "@/services/storageService";

const engine = vi.hoisted(() => ({
  setSfxEnabled: vi.fn(),
  setMusicEnabled: vi.fn(),
  setSfxVolume: vi.fn(),
  setMusicVolume: vi.fn(),
  setGameplayActive: vi.fn(),
  setVictoryActive: vi.fn(),
  startMusic: vi.fn(),
}));

vi.mock("@/audio/soundEngine", () => ({ soundEngine: engine }));

function App() {
  useAudioSync();
  return <AudioToggle />;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  storageService.flush();
  localStorage.clear();
  storageService.resetCache();
});

it("toggles background music and sound effects together, and saves both", () => {
  render(<App />);
  const audio = screen.getByRole("button", { name: "Music and sound effects" });
  expect(audio).toHaveAttribute("aria-pressed", "true");
  vi.clearAllMocks();

  fireEvent.click(audio);
  expect(audio).toHaveAttribute("aria-pressed", "false");
  expect(engine.setMusicEnabled).toHaveBeenLastCalledWith(false);
  expect(engine.setSfxEnabled).toHaveBeenLastCalledWith(false);
  expect(engine.startMusic).not.toHaveBeenCalled();

  storageService.flush();
  expect(localStorage.getItem("musicEnabled")).toBe("false");
  expect(localStorage.getItem("sfxEnabled")).toBe("false");

  fireEvent.click(audio);
  expect(audio).toHaveAttribute("aria-pressed", "true");
  expect(engine.setMusicEnabled).toHaveBeenLastCalledWith(true);
  expect(engine.setSfxEnabled).toHaveBeenLastCalledWith(true);
  expect(engine.startMusic).toHaveBeenCalledTimes(1);
});

it("treats a partially enabled audio state as mixed and mutes both on toggle", () => {
  storageService.setItem("musicEnabled", "false");
  render(<App />);
  const audio = screen.getByRole("button", { name: "Music and sound effects" });
  expect(audio).toHaveAttribute("aria-pressed", "mixed");
  vi.clearAllMocks();

  fireEvent.click(audio);
  expect(audio).toHaveAttribute("aria-pressed", "false");
  expect(engine.setSfxEnabled).toHaveBeenLastCalledWith(false);

  storageService.flush();
  expect(localStorage.getItem("sfxEnabled")).toBe("false");
  expect(localStorage.getItem("musicEnabled")).toBe("false");
});

it("starts background music on the first app-wide pointer or keyboard gesture", () => {
  render(<App />);
  expect(engine.startMusic).not.toHaveBeenCalled();

  fireEvent.pointerDown(document.body);
  expect(engine.startMusic).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document.body, { key: "Enter" });
  expect(engine.startMusic).toHaveBeenCalledTimes(2);
});

it("does not start music from a gesture while the saved music preference is off", () => {
  storageService.setItem("musicEnabled", "false");
  render(<App />);

  fireEvent.pointerDown(document.body);
  fireEvent.keyDown(document.body, { key: "Enter" });
  expect(engine.startMusic).not.toHaveBeenCalled();
});

it("applies and persists music and effects volume changes immediately", () => {
  const { result } = renderHook(() => {
    useAudioSync();
    return useSettings();
  });
  vi.clearAllMocks();

  act(() => {
    result.current.setMusicVolume(0.4);
    result.current.setSfxVolume(0.65);
  });

  expect(engine.setMusicVolume).toHaveBeenLastCalledWith(0.4);
  expect(engine.setSfxVolume).toHaveBeenLastCalledWith(0.65);
  expect(localStorage.getItem("musicVolume")).toBe("0.4");
  expect(localStorage.getItem("sfxVolume")).toBe("0.65");
});

it("shows independent accessible volume controls for music and effects", () => {
  render(<AudioSwitches />);
  expect(screen.getByRole("slider", { name: "Music volume" })).toBeInTheDocument();
  expect(screen.getByRole("slider", { name: "Effects volume" })).toBeInTheDocument();
});

it("keeps the Settings channel switches independent", () => {
  render(<AudioSwitches />);
  const music = screen.getByRole("switch", { name: "Background Music" });
  const sfx = screen.getByRole("switch", { name: "Sound Effects" });

  fireEvent.click(music);

  expect(music).toHaveAttribute("aria-checked", "false");
  expect(sfx).toHaveAttribute("aria-checked", "true");
});
