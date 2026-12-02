/**
 * Voice narration disabled per user request; kept as a lightweight no-op interface.
 */
export class VoiceEngine {
  init(): void {}
  setMuted(_muted: boolean): void {}
  speak(_text: string, _interrupt = true): void {}
  stop(): void {}
  destroy(): void {}
}
