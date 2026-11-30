import { useEffect } from "react";
import { soundEngine } from "@/audio/soundEngine";
import { getControlSetting } from "@/services/storageService";
import { useSettings } from "@/hooks/useSettings";

/**
 * App-wide bridge between the saved audio preferences and the sound engine.
 * Mounted once in the root shell; each channel is synced on its own so that
 * toggling one never touches the other.
 */
export function useAudioSync() {
  const { musicEnabled, sfxEnabled } = useSettings();

  useEffect(() => {
    // Read the device value directly: the first render uses the server default.
    soundEngine.setSfxEnabled(getControlSetting("sfxEnabled"));
  }, [sfxEnabled]);

  useEffect(() => {
    const enabled = getControlSetting("musicEnabled");
    soundEngine.setMusicEnabled(enabled);
    if (!enabled) return;

    // Browsers may block playback until the player interacts; the engine
    // swallows that refusal and every gesture retries until music is running.
    const start = () => soundEngine.startMusic();
    start();
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [musicEnabled]);
}
