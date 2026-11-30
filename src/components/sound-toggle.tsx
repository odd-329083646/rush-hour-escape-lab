import { Music, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSettings } from "@/hooks/useSettings";
import { useI18n } from "@/lib/i18n";

/** Settings rows: one switch per audio channel. */
export function AudioSwitches() {
  const { t } = useI18n();
  const { musicEnabled, sfxEnabled, setMusicEnabled, setSfxEnabled } = useSettings();
  const SfxIcon = sfxEnabled ? Volume2 : VolumeX;
  return (
    <>
      <label className="flex items-center justify-between gap-3 text-sm" htmlFor="music-enabled">
        <span className="flex items-center gap-2">
          <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
          {t("backgroundMusic")}
        </span>
        <Switch
          aria-label={t("backgroundMusic")}
          id="music-enabled"
          checked={musicEnabled}
          onCheckedChange={setMusicEnabled}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm" htmlFor="sfx-enabled">
        <span className="flex items-center gap-2">
          <SfxIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          {t("soundEffects")}
        </span>
        <Switch
          aria-label={t("soundEffects")}
          id="sfx-enabled"
          checked={sfxEnabled}
          onCheckedChange={setSfxEnabled}
        />
      </label>
    </>
  );
}

/** Quick toggles: one icon button per audio channel. */
export function AudioToggles() {
  const { t } = useI18n();
  const { musicEnabled, sfxEnabled, setMusicEnabled, setSfxEnabled } = useSettings();
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="sound-toggle chip shrink-0 px-2"
        onClick={() => setMusicEnabled(!musicEnabled)}
        aria-label={t("backgroundMusic")}
        aria-pressed={musicEnabled}
        title={t("backgroundMusic")}
        data-channel="music"
      >
        <Music aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="sound-toggle chip shrink-0 px-2"
        onClick={() => setSfxEnabled(!sfxEnabled)}
        aria-label={t("soundEffects")}
        aria-pressed={sfxEnabled}
        title={t("soundEffects")}
        data-channel="sfx"
      >
        {sfxEnabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      </Button>
    </>
  );
}
