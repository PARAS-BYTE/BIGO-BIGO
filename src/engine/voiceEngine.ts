const NEURAL_KEYWORDS = ['natural', 'neural', 'online', 'google', 'enhanced', 'premium', 'wavenet'];
const PREFERRED_MALE_NAMES = [
  'ryan',
  'christopher',
  'guy',
  'eric',
  'andrew',
  'brian',
  'prabhat',
  'daniel',
  'alex',
  'liam',
  'oliver',
  'arthur',
  'thomas',
  'aaron',
  'uk english male',
  'us english male',
  'male',
];
const LEGACY_ROBOTIC_NAMES = ['david', 'mark', 'zira', 'hazel', 'heera', 'ravi'];

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;

  if (lang.startsWith('en-in')) score += 25;
  else if (lang.startsWith('en-gb') || lang.startsWith('en-us')) score += 20;
  else if (lang.startsWith('en')) score += 10;
  else score -= 40;

  if (NEURAL_KEYWORDS.some((kw) => name.includes(kw))) score += 100;
  if (PREFERRED_MALE_NAMES.some((kw) => name.includes(kw))) score += 45;
  if (LEGACY_ROBOTIC_NAMES.some((kw) => name.includes(kw))) score -= 30;
  if (!voice.localService) score += 15; // Cloud/Online neural voices sound much more human

  return score;
}

function pickBestNaturalVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

/**
 * Native Web Speech API narrator tuned to prioritize Natural/Neural voices
 * with a clean, warm, slightly youthful cadence (no harsh pitch distortion).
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
      this.selectedVoice = pickBestNaturalVoice(voices) ?? null;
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
      utterance.volume = 0.9;
      utterance.rate = 0.96;
      utterance.pitch = 1.08;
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
