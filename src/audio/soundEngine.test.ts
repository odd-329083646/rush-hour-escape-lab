import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { soundEngine } from "./soundEngine";

// A context that cannot be created: effects that pass their gate try to build one.
const contextAttempts = vi.fn(function () {
  throw new Error("no audio device");
});

beforeEach(() => {
  contextAttempts.mockClear();
  vi.stubGlobal("AudioContext", contextAttempts);
  soundEngine.setVictoryActive(false);
  soundEngine.setGameplayActive(false);
  soundEngine.setSfxEnabled(true);
  soundEngine.setMusicEnabled(true);
  soundEngine.setSfxVolume(1);
  soundEngine.setMusicVolume(1);
});
afterEach(() => {
  soundEngine.setVictoryActive(false);
  soundEngine.setGameplayActive(false);
  soundEngine.stopMusic();
  vi.unstubAllGlobals();
});

it("silences effects only when the sound-effects channel is off", () => {
  soundEngine.setSfxEnabled(false);
  soundEngine.playCollision();
  soundEngine.playWin();
  soundEngine.playCarReleased();
  soundEngine.playHint();
  soundEngine.playReset();
  soundEngine.playPurchase();
  soundEngine.playPackUnlock();
  soundEngine.playInsufficientCoins();
  expect(contextAttempts).not.toHaveBeenCalled();
});

it("keeps effects playing while background music is off", () => {
  soundEngine.setMusicEnabled(false);
  soundEngine.playCollision();
  expect(contextAttempts).toHaveBeenCalledTimes(1);
});

it("does not start music while the music channel is off, whatever effects are set to", () => {
  const play = vi.fn(() => Promise.resolve());
  const AudioStub = vi.fn(function (this: { play: typeof play; pause: () => void }) {
    this.play = play;
    this.pause = () => undefined;
  });
  vi.stubGlobal("Audio", AudioStub);

  soundEngine.setMusicEnabled(false);
  soundEngine.startMusic();
  expect(AudioStub).not.toHaveBeenCalled();

  soundEngine.setSfxEnabled(false);
  soundEngine.setMusicEnabled(true);
  soundEngine.startMusic();
  expect(play).toHaveBeenCalledTimes(1);
  soundEngine.stopMusic();
});

it("updates music volume in place without restarting playback", () => {
  const play = vi.fn(() => Promise.resolve());
  const audio = {
    play,
    pause: vi.fn(),
    volume: 0,
    loop: false,
    onerror: null as (() => void) | null,
  };
  const AudioStub = vi.fn(function AudioStub() {
    return audio;
  });
  vi.stubGlobal("Audio", AudioStub);

  soundEngine.startMusic();
  soundEngine.setMusicVolume(0.5);

  expect(audio.volume).toBe(0.09);
  expect(AudioStub).toHaveBeenCalledTimes(1);
  expect(play).toHaveBeenCalledTimes(1);
  soundEngine.stopMusic();
});

it("ducks active gameplay music and restores its menu volume without restarting", () => {
  const play = vi.fn(() => Promise.resolve());
  const audio = {
    play,
    pause: vi.fn(),
    volume: 0,
    loop: false,
    onerror: null as (() => void) | null,
  };
  vi.stubGlobal("Audio", vi.fn(function AudioStub() {
    return audio;
  }));

  soundEngine.startMusic();
  expect(audio.volume).toBe(0.18);
  soundEngine.setGameplayActive(true);
  expect(audio.volume).toBeCloseTo(0.054);
  soundEngine.setGameplayActive(false);
  expect(audio.volume).toBe(0.18);
  expect(play).toHaveBeenCalledTimes(1);
});

it("pauses background music for victory and resumes the same track afterward", () => {
  const play = vi.fn(() => Promise.resolve());
  const pause = vi.fn();
  const audio = {
    play,
    pause,
    volume: 0,
    loop: false,
    onerror: null as (() => void) | null,
  };
  vi.stubGlobal("Audio", vi.fn(function AudioStub() {
    return audio;
  }));

  soundEngine.startMusic();
  soundEngine.setVictoryActive(true);
  expect(pause).toHaveBeenCalledTimes(1);
  expect(audio.volume).toBe(0);

  soundEngine.setVictoryActive(false);
  expect(audio.volume).toBe(0.18);
  expect(play).toHaveBeenCalledTimes(2);
});

it("limits repeated collision sounds with a short cooldown", () => {
  const now = vi.spyOn(performance, "now");
  now.mockReturnValue(1_000_000);
  soundEngine.playCollision();
  soundEngine.playCollision();
  expect(contextAttempts).toHaveBeenCalledTimes(1);

  now.mockReturnValue(1_000_300);
  soundEngine.playCollision();
  expect(contextAttempts).toHaveBeenCalledTimes(2);
  now.mockRestore();
});
