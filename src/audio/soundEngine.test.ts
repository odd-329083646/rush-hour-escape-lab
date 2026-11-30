import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { soundEngine } from "./soundEngine";

// A context that cannot be created: effects that pass their gate try to build one.
const contextAttempts = vi.fn(function () {
  throw new Error("no audio device");
});

beforeEach(() => {
  contextAttempts.mockClear();
  vi.stubGlobal("AudioContext", contextAttempts);
  soundEngine.setSfxEnabled(true);
  soundEngine.setMusicEnabled(true);
});
afterEach(() => vi.unstubAllGlobals());

it("silences effects only when the sound-effects channel is off", () => {
  soundEngine.setSfxEnabled(false);
  soundEngine.playCollision();
  soundEngine.playWin();
  soundEngine.playCarReleased();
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
