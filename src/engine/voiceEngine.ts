/** Never submit a personal note to a remote voice. */
export class VoiceEngine {
  enabled = false;
  talking = false;
  private active?: SpeechSynthesisUtterance;
  private get synth() {
    return window.speechSynthesis;
  }
  get voice() {
    return this.synth
      ?.getVoices()
      .filter((v) => v.localService && /^en/i.test(v.lang))
      .sort((a, b) => Number(b.lang === 'en-IN') - Number(a.lang === 'en-IN'))[0];
  }
  speak(text: string) {
    this.stop();
    if (!this.enabled || !this.voice) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = this.voice;
    u.rate = 1;
    u.volume = 0.9;
    this.active = u;
    u.onstart = () => {
      if (this.active === u) this.talking = true;
    };
    u.onerror = u.onend = () => {
      if (this.active === u) {
        this.active = undefined;
        this.talking = false;
      }
    };
    this.synth.speak(u);
  }
  pause(on: boolean) {
    if (this.active) on ? this.synth.pause() : this.synth.resume();
  }
  stop() {
    if (this.active) {
      this.active = undefined;
      this.synth.cancel();
    }
    this.talking = false;
  }
}
