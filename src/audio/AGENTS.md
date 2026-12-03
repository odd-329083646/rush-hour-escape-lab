# src/audio

- Audio has separate music and SFX channels. `useSettings` persists each channel's enabled state and volume through `storageService`; root-level `useAudioSync` starts music on captured app-wide pointer/keyboard gestures and applies preference changes without restarting playback.
- Game hooks report gameplay and victory state to `soundEngine`: gameplay ducks background music, victory pauses it for a distinct music-channel flourish, and leaving victory resumes the prior track when it had been playing.
- Keep every effect, including action feedback and collision sounds, behind the SFX mute/volume bus. Collision feedback is throttled; do not put audio policy in UI components.
