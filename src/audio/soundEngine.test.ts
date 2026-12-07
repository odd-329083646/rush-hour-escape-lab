import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { soundEngine } from "./soundEngine";

// A context that cannot be created: effects that pass their gate try to build one.
const contextAttempts = vi.fn(function () {
  throw new Error("no audio device");
});
type FakeAudio = HTMLAudioElement & {
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
};
const sfxAudioInstances: FakeAudio[] = [];

function createAudio(src: string): FakeAudio {
  const audio = {
    src,
    volume: 1,
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    onerror: null,
    onended: null,
  } as unknown as FakeAudio;
  sfxAudioInstances.push(audio);
  return audio;
}

beforeEach(() => {
  contextAttempts.mockClear();
  sfxAudioInstances.length = 0;
  vi.stubGlobal("AudioContext", contextAttempts);
  vi.stubGlobal(
    "Audio",
    vi.fn(function AudioStub(this: unknown, src: string) {
      return createAudio(src);
    }),
  );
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
  soundEngine.setSfxEnabled(false);
  soundEngine.stopMusic();
  vi.unstubAllGlobals();
});

it("silences effects only when the sound-effects channel is off", () => {
  soundEngine.setSfxEnabled(false);
  soundEngine.playCollision();
  soundEngine.playNotification();
  soundEngine.playFailure();
  soundEngine.playWin();
  soundEngine.playCarReleased();
  soundEngine.playHint();
  soundEngine.playReset();
  soundEngine.playPurchase();
  soundEngine.playPackUnlock();
  soundEngine.playInsufficientCoins();
  expect(contextAttempts).not.toHaveBeenCalled();
  expect(sfxAudioInstances).toHaveLength(0);
});

it("keeps effects playing while background music is off", () => {
  soundEngine.setMusicEnabled(false);
  soundEngine.playCollision();
  expect(sfxAudioInstances).toHaveLength(1);
  expect(sfxAudioInstances[0]?.src).toBe("/audio/collision.mp3");
  expect(sfxAudioInstances[0]?.play).toHaveBeenCalledTimes(1);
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
  expect(sfxAudioInstances).toHaveLength(1);

  now.mockReturnValue(1_000_300);
  soundEngine.playCollision();
  expect(sfxAudioInstances).toHaveLength(2);
  now.mockRestore();
});

it("plays event MP3s at the configured SFX volume and stops them when muted", () => {
  soundEngine.setSfxVolume(0.45);
  soundEngine.playNotification();
  soundEngine.playFailure();
  soundEngine.playWin();

  expect(sfxAudioInstances.map((audio) => audio.src)).toEqual([
    "/audio/notification.mp3",
    "/audio/fail.mp3",
    "/audio/win.mp3",
  ]);
  expect(sfxAudioInstances[0]?.volume).toBe(0.45);
  soundEngine.setSfxVolume(0.2);
  expect(sfxAudioInstances[0]?.volume).toBe(0.2);
  soundEngine.setSfxEnabled(false);
  expect(
    sfxAudioInstances.every((audio) => audio.pause.mock.calls.length === 1),
  ).toBe(true);
});

it("falls back to synthesized sound when an event MP3 cannot play", async () => {
  const audio = createAudio("/audio/fail.mp3");
  audio.play = vi.fn(() => Promise.reject(new Error("load failed")));
  vi.stubGlobal(
    "Audio",
    vi.fn(function AudioStub() {
      return audio;
    }),
  );

  soundEngine.playFailure();
  await Promise.resolve();

  expect(contextAttempts).toHaveBeenCalledTimes(1);
});

it("controls background audio through a Web Audio gain node", () => {
  const source = {
    connect: vi.fn(),
    disconnect: vi.fn(),
  } as unknown as MediaElementAudioSourceNode;
  const createGainNode = () => ({
    gain: {
      value: 1,
      cancelScheduledValues: vi.fn(),
      setTargetAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  }) as unknown as GainNode;
  const elementGain = createGainNode();
  const musicBus = createGainNode();
  const audioContext = {
    state: "running",
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createMediaElementSource: vi.fn(() => source),
    createGain: vi.fn().mockReturnValueOnce(elementGain).mockReturnValueOnce(musicBus),
  } as unknown as AudioContext;
  const audio = {
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(),
    volume: 1,
    loop: false,
    onerror: null as (() => void) | null,
  };
  vi.stubGlobal("AudioContext", vi.fn(() => audioContext));
  vi.stubGlobal("Audio", vi.fn(() => audio));

  soundEngine.startMusic();
  soundEngine.setMusicVolume(0.25);

  expect(audioContext.createMediaElementSource).toHaveBeenCalledTimes(1);
  expect(source.connect).toHaveBeenCalledWith(elementGain);
  expect(elementGain.connect).toHaveBeenCalledWith(musicBus);
  expect(musicBus.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.25, 0, 0.04);
  expect(audio.volume).toBe(1);

  soundEngine.stopMusic();
});
