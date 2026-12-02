declare module 'zzfx' {
  export function zzfx(...parameters: Array<number | undefined>): AudioBufferSourceNode;
  export const ZZFX: {
    volume: number;
    sampleRate: number;
    audioContext: AudioContext;
    play: (...parameters: Array<number | undefined>) => AudioBufferSourceNode;
  };
}

declare module 'speak-tts' {
  export interface SpeakTtsVoice {
    name: string;
    lang: string;
    localService?: boolean;
    default?: boolean;
  }

  export interface SpeakTtsInitOptions {
    volume?: number;
    lang?: string;
    rate?: number;
    pitch?: number;
    voice?: string;
    splitSentences?: boolean;
    listeners?: {
      onvoiceschanged?: (voices: SpeakTtsVoice[]) => void;
    };
  }

  export default class Speech {
    hasBrowserSupport(): boolean;
    init(options?: SpeakTtsInitOptions): Promise<{ voices: SpeakTtsVoice[] }>;
    setVoice(voiceName: string): void;
    setLanguage(lang: string): void;
    setVolume(vol: number): void;
    setRate(rate: number): void;
    setPitch(pitch: number): void;
    speak(options: {
      text: string;
      queue?: boolean;
      listeners?: Record<string, () => void>;
    }): Promise<void>;
    cancel(): void;
    pause(): void;
    resume(): void;
  }
}
