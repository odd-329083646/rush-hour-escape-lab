import type { StoragePort } from "./contracts";

const DIFFICULTY_EXPLANATION_DISMISSED_KEY = "difficultyExplanationDismissed";

const fallbackStorage: StoragePort = {
  getItem: () => null,
  setItem: () => {},
};

export function getDifficultyExplanationDismissed(
  storage: StoragePort = fallbackStorage,
): boolean {
  return storage.getItem(DIFFICULTY_EXPLANATION_DISMISSED_KEY) === "true";
}

export function setDifficultyExplanationDismissed(
  dismissed: boolean,
  storage: StoragePort = fallbackStorage,
): void {
  storage.setItem(DIFFICULTY_EXPLANATION_DISMISSED_KEY, String(dismissed));
}
