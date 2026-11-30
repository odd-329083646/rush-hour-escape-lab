# src/audio

- Audio has two independent channels: soundEngine gates effects and music separately, useSettings persists `musicEnabled`/`sfxEnabled` through storageService, and one root-level useAudioSync pushes them to the engine and retries music on user gestures; UI toggles only write settings, so neither channel can silence the other.
