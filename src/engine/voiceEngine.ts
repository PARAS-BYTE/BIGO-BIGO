import Speech, { type SpeakTtsVoice } from 'speak-tts';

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

function pickBoyLikeMaleVoice(voices: SpeakTtsVoice[]): SpeakTtsVoice | undefined {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;

  for (const kw of MALE_VOICE_KEYWORDS) {
    const match = pool.find((v) => v.name.toLowerCase().includes(kw));
    if (match) return match;
  }
  return pool[0];
}

/**
 * Client-side speech engine using `speak-tts` (Web Speech API)
 * tuned with a young boy / kid male timbre (male voice + elevated pitch).
 */
export class VoiceEngine {
  private speech = new Speech();
  private ready = false;
  private initStarted = false;
  private muted = false;
  private pendingText: string | null = null;

  init(): void {
    if (this.initStarted) return;
    this.initStarted = true;

    try {
      if (!this.speech.hasBrowserSupport()) return;
      this.speech
        .init({
          volume: 0.92,
          lang: 'en-US',
          rate: 1.04,
          pitch: 1.36, // Young boy / kid male register
          splitSentences: false,
          listeners: {
            onvoiceschanged: (voices) => {
              const picked = pickBoyLikeMaleVoice(voices);
              if (picked) {
                try {
                  this.speech.setVoice(picked.name);
                  this.speech.setLanguage(picked.lang);
                } catch {
                  // Ignore if browser rejects dynamic voice switch
                }
              }
            },
          },
        })
        .then((data) => {
          this.ready = true;
          const picked = pickBoyLikeMaleVoice(data?.voices || []);
          if (picked) {
            try {
              this.speech.setVoice(picked.name);
              this.speech.setLanguage(picked.lang);
            } catch {
              // Keep default voice if unavailable
            }
          }
          if (this.pendingText && !this.muted) {
            const toSpeak = this.pendingText;
            this.pendingText = null;
            this.speak(toSpeak, true);
          }
        })
        .catch(() => {
          // Speech synthesis optional if unsupported in headless/restricted environment
        });
    } catch {
      // Ignore initialization errors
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

    if (!this.initStarted) {
      this.init();
    }
    if (!this.ready) {
      this.pendingText = clean;
      return;
    }

    try {
      if (interrupt) {
        this.speech.cancel();
      }
      this.speech
        .speak({
          text: clean,
          queue: !interrupt,
        })
        .catch(() => {});
    } catch {
      // Ignore speech errors
    }
  }

  stop(): void {
    this.pendingText = null;
    try {
      if (this.ready) {
        this.speech.cancel();
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore cancel errors
    }
  }

  destroy(): void {
    this.stop();
    this.ready = false;
  }
}
