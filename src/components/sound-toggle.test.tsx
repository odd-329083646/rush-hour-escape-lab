import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AudioToggles } from "./sound-toggle";
import { useAudioSync } from "@/hooks/useAudio";
import { storageService } from "@/services/storageService";

const engine = vi.hoisted(() => ({
  setSfxEnabled: vi.fn(),
  setMusicEnabled: vi.fn(),
  startMusic: vi.fn(),
}));

vi.mock("@/audio/soundEngine", () => ({ soundEngine: engine }));

function App() {
  useAudioSync();
  return <AudioToggles />;
}

beforeEach(() => vi.clearAllMocks());

afterEach(() => {
  cleanup();
  storageService.flush();
  localStorage.clear();
  storageService.resetCache();
});

it("turns background music off without touching sound effects, and saves it", () => {
  render(<App />);
  const music = screen.getByRole("button", { name: "Background Music" });
  const sfx = screen.getByRole("button", { name: "Sound Effects" });
  expect(music).toHaveAttribute("aria-pressed", "true");
  expect(sfx).toHaveAttribute("aria-pressed", "true");
  vi.clearAllMocks();

  fireEvent.click(music);
  expect(music).toHaveAttribute("aria-pressed", "false");
  expect(sfx).toHaveAttribute("aria-pressed", "true");
  expect(engine.setMusicEnabled).toHaveBeenLastCalledWith(false);
  expect(engine.setSfxEnabled).not.toHaveBeenCalled();
  expect(engine.startMusic).not.toHaveBeenCalled();

  storageService.flush();
  expect(localStorage.getItem("musicEnabled")).toBe("false");
  expect(localStorage.getItem("sfxEnabled")).not.toBe("false");

  fireEvent.click(music);
  expect(engine.setMusicEnabled).toHaveBeenLastCalledWith(true);
  expect(engine.startMusic).toHaveBeenCalledTimes(1);
});

it("turns sound effects off without stopping background music, and saves it", () => {
  render(<App />);
  const music = screen.getByRole("button", { name: "Background Music" });
  const sfx = screen.getByRole("button", { name: "Sound Effects" });
  vi.clearAllMocks();

  fireEvent.click(sfx);
  expect(sfx).toHaveAttribute("aria-pressed", "false");
  expect(music).toHaveAttribute("aria-pressed", "true");
  expect(engine.setSfxEnabled).toHaveBeenLastCalledWith(false);
  expect(engine.setMusicEnabled).not.toHaveBeenCalled();

  storageService.flush();
  expect(localStorage.getItem("sfxEnabled")).toBe("false");
  expect(localStorage.getItem("musicEnabled")).not.toBe("false");
});
