const MALE_VOICE_KEYWORDS = [
  'david',
  'mark',
  'daniel',
  'alex',
  'ryan',
  'guy',
  'fred',
  'george',
  'james',
  'thomas',
  'arthur',
  'oliver',
  'liam',
  'rishi',
  'prabhat',
  'aaron',
  'male',
];

function pickBoyLikeMaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;

  for (const kw of MALE_VOICE_KEYWORDS) {
    const match = pool.find((v) => v.name.toLowerCase().includes(kw));
    if (match) return match;
  }
  return pool[0];
}

/**
 * Crash-proof native Web Speech API narrator tuned to a young boy / kid male timbre
 * (male voice selection + elevated pitch 1.36). Zero CommonJS/external runtime failures.
 */
export class VoiceEngine {
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private ready = false;
  private initStarted = false;
  private muted = false;
  private pendingText: string | null = null;

  private getSynth(): SpeechSynthesis | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    return window.speechSynthesis;
  }

  private refreshVoices(): void {
    const synth = this.getSynth();
    if (!synth) return;
    const voices = synth.getVoices();
    if (voices.length > 0) {
      this.selectedVoice = pickBoyLikeMaleVoice(voices) ?? null;
      this.ready = true;
      if (this.pendingText && !this.muted) {
        const toSpeak = this.pendingText;
        this.pendingText = null;
        this.speak(toSpeak, true);
      }
    }
  }

  init(): void {
    if (this.initStarted) return;
    this.initStarted = true;

    try {
      const synth = this.getSynth();
      if (!synth) return;

      this.refreshVoices();
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', () => this.refreshVoices());
      } else {
        synth.onvoiceschanged = () => this.refreshVoices();
      }
      // Mark ready even if browser delays/omits voice list so default utterance still works
      this.ready = true;
    } catch {
      // Speech synthesis optional on restricted devices
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stop();
    }
  }

  speak(text: string, interrupt = true): void {
    const clean = text.trim();
    if (!clean || this.muted) return;

    const synth = this.getSynth();
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

    if (!this.initStarted) {
      this.init();
    }
    if (!this.ready) {
      this.pendingText = clean;
      return;
    }

    try {
      if (interrupt) {
        synth.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.volume = 0.95;
      utterance.rate = 1.04;
      utterance.pitch = 1.36; // Young boy / kid male voice register
      utterance.lang = this.selectedVoice?.lang || 'en-US';
      if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }
      synth.speak(utterance);
    } catch {
      // Ignore speech errors
    }
  }

  stop(): void {
    this.pendingText = null;
    try {
      this.getSynth()?.cancel();
    } catch {
      // Ignore cancel errors
    }
  }

  destroy(): void {
    this.stop();
    this.ready = false;
  }
}
