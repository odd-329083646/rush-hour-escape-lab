import { useEffect, useRef } from "react";
import { soundEngine } from "@/audio/soundEngine";
import { getControlSetting } from "@/services/storageService";
import { useSettings } from "@/hooks/useSettings";

/**
 * App-wide bridge between the saved audio preferences and the sound engine.
 * Mounted once in the root shell; each channel is synced on its own so that
 * toggling one never touches the other.
 */
export function useAudioSync() {
  const { musicEnabled, sfxEnabled, musicVolume, sfxVolume } = useSettings();
  const previousMusicEnabled = useRef(musicEnabled);

  useEffect(() => {
    // Read the device value directly: the first render uses the server default.
    soundEngine.setSfxEnabled(getControlSetting("sfxEnabled"));
  }, [sfxEnabled]);

  useEffect(() => {
    soundEngine.setSfxVolume(sfxVolume);
  }, [sfxVolume]);

  useEffect(() => {
    soundEngine.setMusicVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    const enabled = getControlSetting("musicEnabled");
    soundEngine.setMusicEnabled(enabled);
    if (enabled) {
      // Capture gestures anywhere in the app, before a control can stop propagation.
      const start = () => {
        if (getControlSetting("musicEnabled")) soundEngine.startMusic();
      };
      window.addEventListener("pointerdown", start, true);
      window.addEventListener("keydown", start, true);

      // Turning music back on is itself a user gesture and should start it now.
      if (!previousMusicEnabled.current) start();

      previousMusicEnabled.current = true;
      return () => {
        window.removeEventListener("pointerdown", start, true);
        window.removeEventListener("keydown", start, true);
      };
    }

    previousMusicEnabled.current = false;
    return undefined;
  }, [musicEnabled]);
}
