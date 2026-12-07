import { useSyncExternalStore } from "react";
import {
  getPanelsVisible,
  setPanelsVisible,
  getControlSetting,
  setControlSetting,
  getAudioVolume,
  setAudioVolume,
  getDarkMode,
  setDarkMode,
  storageService,
} from "@/services/storageService";

const readDrag = () => getControlSetting("dragEnabled");
const readKeyboard = () => getControlSetting("keyboardEnabled");
const readMusic = () => getControlSetting("musicEnabled");
const readSfx = () => getControlSetting("sfxEnabled");
const readMusicVolume = () => getAudioVolume("music");
const readSfxVolume = () => getAudioVolume("sfx");
const defaultOn = () => true;
const defaultOff = () => false;
const defaultVolume = () => 1;
const setDragEnabled = (enabled: boolean) => setControlSetting("dragEnabled", enabled);
const setKeyboardEnabled = (enabled: boolean) => setControlSetting("keyboardEnabled", enabled);
const setMusicEnabled = (enabled: boolean) => setControlSetting("musicEnabled", enabled);
const setSfxEnabled = (enabled: boolean) => setControlSetting("sfxEnabled", enabled);

export function useSettings() {
  const dragEnabled = useSyncExternalStore(storageService.subscribe, readDrag, defaultOn);
  const keyboardEnabled = useSyncExternalStore(storageService.subscribe, readKeyboard, defaultOn);
  const musicEnabled = useSyncExternalStore(storageService.subscribe, readMusic, defaultOn);
  const sfxEnabled = useSyncExternalStore(storageService.subscribe, readSfx, defaultOn);
  const musicVolume = useSyncExternalStore(storageService.subscribe, readMusicVolume, defaultVolume);
  const sfxVolume = useSyncExternalStore(storageService.subscribe, readSfxVolume, defaultVolume);
  const panelsVisible = useSyncExternalStore(storageService.subscribe, getPanelsVisible, defaultOff);
  const darkMode = useSyncExternalStore(storageService.subscribe, getDarkMode, defaultOff);
  return {
    panelsVisible,
    setPanelsVisible,
    darkMode,
    setDarkMode,
    dragEnabled,
    keyboardEnabled,
    setDragEnabled,
    setKeyboardEnabled,
    musicEnabled,
    sfxEnabled,
    setMusicEnabled,
    setSfxEnabled,
    musicVolume,
    sfxVolume,
    setMusicVolume: (volume: number) => setAudioVolume("music", volume),
    setSfxVolume: (volume: number) => setAudioVolume("sfx", volume),
  };
}
