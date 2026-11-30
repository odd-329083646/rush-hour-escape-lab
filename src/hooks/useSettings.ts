import { useSyncExternalStore } from "react";
import {
  getPanelsVisible,
  setPanelsVisible,
  getControlSetting,
  setControlSetting,
  storageService,
} from "@/services/storageService";

const readDrag = () => getControlSetting("dragEnabled");
const readKeyboard = () => getControlSetting("keyboardEnabled");
const readMusic = () => getControlSetting("musicEnabled");
const readSfx = () => getControlSetting("sfxEnabled");
const defaultOn = () => true;
const defaultOff = () => false;
const setDragEnabled = (enabled: boolean) => setControlSetting("dragEnabled", enabled);
const setKeyboardEnabled = (enabled: boolean) => setControlSetting("keyboardEnabled", enabled);
const setMusicEnabled = (enabled: boolean) => setControlSetting("musicEnabled", enabled);
const setSfxEnabled = (enabled: boolean) => setControlSetting("sfxEnabled", enabled);

export function useSettings() {
  const dragEnabled = useSyncExternalStore(storageService.subscribe, readDrag, defaultOn);
  const keyboardEnabled = useSyncExternalStore(storageService.subscribe, readKeyboard, defaultOn);
  const musicEnabled = useSyncExternalStore(storageService.subscribe, readMusic, defaultOn);
  const sfxEnabled = useSyncExternalStore(storageService.subscribe, readSfx, defaultOn);
  const panelsVisible = useSyncExternalStore(storageService.subscribe, getPanelsVisible, defaultOff);
  return {
    panelsVisible,
    setPanelsVisible,
    dragEnabled,
    keyboardEnabled,
    setDragEnabled,
    setKeyboardEnabled,
    musicEnabled,
    sfxEnabled,
    setMusicEnabled,
    setSfxEnabled,
  };
}
