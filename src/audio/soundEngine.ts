const AUDIO_ASSETS = {
  bgm: "/audio/bgm.mp3",
  collision: "/audio/collision.mp3",
  notification: "/audio/notification.mp3",
  fail: "/audio/fail.mp3",
  win: "/audio/win.mp3",
} as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  // Two independent channels: effects and background music never gate each other.
  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 1;
  private musicVolume = 1;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private gameplayActive = false;
  private victoryActive = false;
  private victoryMusicStarted = false;
  private musicWasActiveBeforeVictory = false;
  private musicActive = false;
  private musicAudio: HTMLAudioElement | null = null;
  private musicAudioSource: MediaElementAudioSourceNode | null = null;
  private musicAudioGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicNodes = new Set<OscillatorNode>();
  private victoryNodes = new Set<OscillatorNode>();
  private activeSfxAudio = new Map<HTMLAudioElement, () => void>();
  private chordIndex = 0;
  private lastMoveSoundAt = 0;
  private lastCollisionSoundAt = Number.NEGATIVE_INFINITY;
  private lastNotificationSoundAt = Number.NEGATIVE_INFINITY;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  /** Sound-effects channel gates all synthesized and file-based effects. */
  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (!enabled) {
      for (const cancel of this.activeSfxAudio.values()) cancel();
    }
    this.updateChannelGain(this.sfxBus, enabled ? this.sfxVolume : 0);
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = this.clampVolume(volume);
    this.updateChannelGain(this.sfxBus, this.sfxEnabled ? this.sfxVolume : 0);
    for (const audio of this.activeSfxAudio.keys()) audio.volume = this.sfxVolume;
  }

  /** Music channel: turning it off stops the track at once; effects keep playing. */
  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.updateMusicVolume();
    if (!enabled) {
      this.stopMusic();
      this.stopVictoryMusic();
    } else if (this.victoryActive) {
      this.startVictoryMusic();
    }
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = this.clampVolume(volume);
    this.updateMusicVolume();
  }

  public setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    this.updateMusicVolume();
  }

  public setVictoryActive(active: boolean): void {
    if (this.victoryActive === active) return;

    if (active) {
      this.musicWasActiveBeforeVictory = this.musicActive;
      this.victoryActive = true;
      this.updateMusicVolume();
      this.pauseBackgroundMusic();
      this.startVictoryMusic();
      return;
    }

    this.stopVictoryMusic();
    this.victoryActive = false;
    this.updateMusicVolume();
    const shouldResume = this.musicWasActiveBeforeVictory;
    this.musicWasActiveBeforeVictory = false;
    if (shouldResume && this.musicEnabled) this.resumeBackgroundMusic();
  }

  private clampVolume(volume: number): number {
    return Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  }

  private musicGain(): number {
    if (!this.musicEnabled) return 0;
    return this.musicVolume * (this.gameplayActive && !this.victoryActive ? 0.3 : 1);
  }

  private backgroundAudioVolume(): number {
    if (!this.musicEnabled || this.victoryActive) return 0;
    return 0.18 * this.musicVolume * (this.gameplayActive ? 0.3 : 1);
  }

  private updateMusicVolume(): void {
    this.updateChannelGain(this.musicBus, this.musicGain());
    if (this.musicAudio && !this.musicAudioSource) {
      this.musicAudio.volume = this.backgroundAudioVolume();
    }
  }

  private routeMusicAudio(audio: HTMLAudioElement): boolean {
    const ctx = this.ensureContext();
    if (!ctx || typeof ctx.createMediaElementSource !== "function") return false;

    try {
      const source = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      gain.gain.value = 0.18;
      source.connect(gain);
      gain.connect(this.getChannelBus(ctx, "music"));
      this.musicAudioSource = source;
      this.musicAudioGain = gain;
      return true;
    } catch {
      return false;
    }
  }

  private disconnectMusicAudio(): void {
    this.musicAudioSource?.disconnect();
    this.musicAudioGain?.disconnect();
    this.musicAudioSource = null;
    this.musicAudioGain = null;
  }

  private getChannelBus(ctx: AudioContext, channel: "music" | "sfx"): GainNode {
    const current = channel === "music" ? this.musicBus : this.sfxBus;
    if (current) return current;

    const bus = ctx.createGain();
    bus.gain.value = channel === "music"
      ? this.musicGain()
      : this.sfxEnabled
        ? this.sfxVolume
        : 0;
    bus.connect(ctx.destination);
    if (channel === "music") this.musicBus = bus;
    else this.sfxBus = bus;
    return bus;
  }

  private updateChannelGain(bus: GainNode | null, volume: number): void {
    if (!bus || !this.ctx) return;
    const now = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(volume, now, 0.04);
  }

  private createSoftNoise(ctx: AudioContext, durationSec: number): AudioBufferSourceNode {
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      // Pink/brown-ish smoothing so noise is warm, not hissy
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i] ?? 0;
      data[i] = (data[i] ?? 0) * 2.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    return noise;
  }

  /** צליל מנוע/גלישה עדין בזמן תנועה או גרירה */
  public playEngineMove(intensity = 1): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const nowMs = performance.now();
    // מניעת הצפה בזמן גרירה רציפה בעכבר/אצבע
    if (nowMs - this.lastMoveSoundAt < 85) return;
    this.lastMoveSoundAt = nowMs;

    const now = ctx.currentTime;
    const clamped = Math.max(0.5, Math.min(1.4, intensity));

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "triangle";

    const baseFreq = 72 * clamped;
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + 0.09);

    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.8, now + 0.09);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.08);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.getChannelBus(ctx, "sfx"));

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.12);
    osc2.stop(now + 0.12);
  }

  public playHint(): void {
    this.playSfxNotes([880, 1174]);
  }

  public playReset(): void {
    this.playSfxNotes([587, 392], 0.08, "triangle");
  }

  public playPurchase(): void {
    this.playSfxNotes([523, 659, 784], 0.075);
  }

  public playPackUnlock(): void {
    this.playSfxNotes([392, 523, 659, 1047], 0.065);
  }

  public playInsufficientCoins(): void {
    this.playSfxNotes([246, 196], 0.1, "triangle");
  }

  public playNotification(): void {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastNotificationSoundAt < 250) return;
    this.lastNotificationSoundAt = nowMs;
    this.playSfxAsset(AUDIO_ASSETS.notification, () =>
      this.playSfxNotes([784, 988, 1175], 0.065),
    );
  }

  public playFailure(): void {
    this.playSfxAsset(AUDIO_ASSETS.fail, () =>
      this.playSfxNotes([392, 311, 233], 0.11, "triangle"),
    );
  }

  private playSfxAsset(path: string, fallback: () => void): void {
    if (!this.sfxEnabled || this.sfxVolume === 0) return;
    if (typeof window === "undefined" || typeof Audio === "undefined") {
      fallback();
      return;
    }

    let audio: HTMLAudioElement;
    try {
      audio = new Audio(path);
    } catch {
      fallback();
      return;
    }

    let settled = false;
    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
      this.activeSfxAudio.delete(audio);
    };
    const cancel = () => {
      if (settled) return;
      settled = true;
      cleanup();
      audio.pause();
    };
    const playFallback = () => {
      if (settled) return;
      settled = true;
      cleanup();
      audio.pause();
      if (this.sfxEnabled && this.sfxVolume > 0) fallback();
    };

    audio.volume = this.sfxVolume;
    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
    };
    audio.onerror = playFallback;
    this.activeSfxAudio.set(audio, cancel);

    try {
      const playback = audio.play();
      if (playback && typeof playback.catch === "function") {
        void playback.catch(playFallback);
      }
    } catch {
      playFallback();
    }
  }

  private playSfxNotes(
    frequencies: readonly number[],
    spacing = 0.07,
    type: OscillatorType = "sine",
  ): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime;
    frequencies.forEach((frequency, index) => {
      const at = start + index * spacing;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.12, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      oscillator.connect(gain);
      gain.connect(this.getChannelBus(ctx, "sfx"));
      oscillator.start(at);
      oscillator.stop(at + 0.15);
    });
  }

  /** צליל התנגשות עמום (מתאים גם למכוניות בלתי נראות / חסימה) */
  public playCollision(): void {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCollisionSoundAt < 280) return;
    this.lastCollisionSoundAt = nowMs;
    this.playSfxAsset(AUDIO_ASSETS.collision, () => this.playCollisionFallback());
  }

  private playCollisionFallback(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // חלק 1: חבטה נמוכה ועמומה
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = "sine";
    thudOsc.frequency.setValueAtTime(125, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    thudOsc.connect(thudGain);
    thudGain.connect(this.getChannelBus(ctx, "sfx"));
    thudOsc.start(now);
    thudOsc.stop(now + 0.16);

    // חלק 2: חיכוך/מגע רך של פגוש
    const noise = this.createSoftNoise(ctx, 0.11);
    const filter = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(340, now);
    filter.Q.setValueAtTime(1.2, now);

    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.getChannelBus(ctx, "sfx"));
    noise.start(now);
    noise.stop(now + 0.11);
  }

  /** צליל נעים לשחרור מכונית */
  public playCarReleased(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Cmaj7 רך ונעים
    const chord = [261.63, 329.63, 392.0, 493.88];

    chord.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1100, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.getChannelBus(ctx, "sfx"));

      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /** מנגינת סיום שלב רכה */
  public playWin(): void {
    this.playSfxAsset(AUDIO_ASSETS.win, () => this.playWinFallback());
  }

  private playWinFallback(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.getChannelBus(ctx, "sfx"));

      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  /** מוזיקת רקע רגועה ונעימה (אקורדים רכים ומסוננים) */
  public startMusic(): void {
    if (!this.musicEnabled || typeof window === "undefined") return;
    if (this.victoryActive) {
      this.startVictoryMusic();
      return;
    }
    if (this.musicActive) return;
    this.musicActive = true;

    if (typeof Audio !== "undefined") {
      try {
        const audio = new Audio(AUDIO_ASSETS.bgm);
        this.musicAudio = audio;
        audio.loop = true;
        audio.volume = this.routeMusicAudio(audio) ? 1 : this.backgroundAudioVolume();
        audio.onerror = () => this.startFallbackMusic(audio);

        const playback = audio.play();
        if (playback && typeof playback.catch === "function") {
          void playback.catch((error: unknown) => {
            if (error instanceof DOMException && error.name === "NotAllowedError") {
              // Autoplay blocked: release the channel so the next user gesture retries.
              if (this.musicAudio === audio) {
                audio.onerror = null;
                audio.pause();
                this.disconnectMusicAudio();
                this.musicAudio = null;
                this.musicActive = false;
              }
              return;
            }
            this.startFallbackMusic(audio);
          });
        }
        return;
      } catch {
        this.startFallbackMusic();
        return;
      }
    }

    this.startFallbackMusic();
  }

  private startFallbackMusic(failedAudio?: HTMLAudioElement): void {
    if (!this.musicActive || !this.musicEnabled || this.victoryActive) return;
    if (failedAudio && this.musicAudio !== failedAudio) return;

    if (this.musicAudio) {
      this.musicAudio.onerror = null;
      this.musicAudio.pause();
      this.disconnectMusicAudio();
      this.musicAudio = null;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const chords: readonly (readonly number[])[] = [
      [196.0, 246.94, 293.66], // Gmaj
      [164.81, 246.94, 293.66], // Em7
      [130.81, 196.0, 246.94], // Cmaj7
      [146.83, 220.0, 293.66], // D6 / D
    ];

    const playChord = () => {
      if (!this.musicEnabled || !this.ctx) return;
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => undefined);
      }

      const now = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length] ?? [196.0, 246.94, 293.66];
      this.chordIndex += 1;

      chord.forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(520, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.028, now + 0.35);
        gain.gain.linearRampToValueAtTime(0.022, now + 1.45);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.getChannelBus(this.ctx, "music"));

        this.musicNodes.add(osc);
        osc.addEventListener("ended", () => this.musicNodes.delete(osc), { once: true });
        osc.start(now);
        osc.stop(now + 2.2);
      });
    };

    try {
      playChord();
      this.musicTimer = window.setInterval(playChord, 2100);
    } catch {
      this.stopMusic();
    }
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    if (this.musicAudio) {
      this.musicAudio.onerror = null;
      try {
        this.musicAudio.pause();
      } catch {
        // Ignore browser/media teardown errors.
      }
      this.disconnectMusicAudio();
      this.musicAudio = null;
    }

    for (const node of this.musicNodes) {
      try {
        node.stop();
      } catch {
        // Nodes that already ended cannot be stopped again.
      }
    }
    this.musicNodes.clear();
  }

  private pauseBackgroundMusic(): void {
    if (!this.musicActive) return;
    if (this.musicAudio) {
      this.musicAudio.pause();
      return;
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    for (const node of this.musicNodes) {
      try {
        node.stop();
      } catch {
        // Nodes that already ended cannot be stopped again.
      }
    }
    this.musicNodes.clear();
  }

  private resumeBackgroundMusic(): void {
    if (!this.musicActive || !this.musicEnabled || this.victoryActive) return;
    if (this.musicAudio) {
      const audio = this.musicAudio;
      if (!this.musicAudioSource) audio.volume = this.backgroundAudioVolume();
      try {
        const playback = audio.play();
        if (playback && typeof playback.catch === "function") {
          void playback.catch(() => this.startFallbackMusic(audio));
        }
      } catch {
        this.startFallbackMusic(audio);
      }
      return;
    }
    this.startFallbackMusic();
  }

  private startVictoryMusic(): void {
    if (!this.victoryActive || !this.musicEnabled || this.victoryMusicStarted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.victoryMusicStarted = true;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const firstAt = ctx.currentTime + 0.03;
    notes.forEach((frequency, index) => {
      const at = firstAt + index * 0.2;
      const oscillator = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, at);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1800, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.1, at + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(this.getChannelBus(ctx, "music"));
      this.victoryNodes.add(oscillator);
      oscillator.addEventListener("ended", () => this.victoryNodes.delete(oscillator), {
        once: true,
      });
      oscillator.start(at);
      oscillator.stop(at + 0.27);
    });
  }

  private stopVictoryMusic(): void {
    for (const node of this.victoryNodes) {
      try {
        node.stop();
      } catch {
        // Nodes that already ended cannot be stopped again.
      }
    }
    this.victoryNodes.clear();
    this.victoryMusicStarted = false;
  }
}

export const soundEngine = new SoundEngine();