import { VoiceEngine } from './voiceEngine';

type Cue =
  | 'tap'
  | 'warp'
  | 'light'
  | 'puff'
  | 'slice'
  | 'drop'
  | 'slip'
  | 'chime'
  | 'page'
  | 'seal'
  | 'lantern'
  | 'shutter'
  | 'firework'
  | 'gift'
  | 'key';
const chords = [
  [196, 293.66, 369.99],
  [220, 329.63, 392],
  [164.81, 246.94, 369.99],
  [196, 293.66, 440],
  [261.63, 329.63, 392],
  [174.61, 261.63, 349.23],
  [146.83, 220, 329.63],
  [196, 293.66, 392],
];

/** One gesture-unlocked bus, including media, effects and the crossfading ambient score. */
export class AudioManager {
  readonly voice = new VoiceEngine();
  muted = false;
  playing = false;
  pulse = 0;
  private ac?: AudioContext;
  private master!: GainNode;
  private bed!: GainNode;
  private music!: GainNode;
  private analyser!: AnalyserNode;
  private bins = new Uint8Array(64);
  private noise!: AudioBuffer;
  private song?: HTMLAudioElement;
  private chapter = -1;
  private wind?: AudioBufferSourceNode;
  private ticks = 0;
  private pads: OscillatorNode[] = [];
  private padGain?: GainNode;
  constructor(private url: string) {}
  start() {
    if (!this.ac && window.AudioContext) {
      const a = (this.ac = new AudioContext());
      this.master = a.createGain();
      this.master.gain.value = this.muted ? 0 : 0.82;
      this.master.connect(a.destination);
      this.bed = a.createGain();
      this.bed.connect(this.master);
      this.music = a.createGain();
      this.music.gain.value = 0;
      this.analyser = a.createAnalyser();
      this.analyser.fftSize = 128;
      this.music.connect(this.analyser);
      this.analyser.connect(this.master);
      this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      if (this.url) {
        this.song = new Audio(this.url);
        this.song.loop = true;
        a.createMediaElementSource(this.song).connect(this.music);
      }
    }
    this.pause(false);
  }
  setMuted(on: boolean) {
    this.muted = on;
    if (on) this.voice.stop();
    if (this.ac) this.master.gain.setTargetAtTime(on ? 0 : 0.82, this.ac.currentTime, 0.02);
  }
  pause(on: boolean) {
    if (!this.ac) return;
    this.playing = !on;
    this.voice.pause(on);
    if (on) {
      this.song?.pause();
      void this.ac.suspend();
    } else {
      void this.ac.resume().catch(() => {});
      if (this.song && this.song.paused) void this.song.play().catch(() => {});
    }
  }
  say(text: string) {
    if (!this.muted && this.playing) this.voice.speak(text);
  }
  score(index: number) {
    const a = this.ac;
    if (!a || index === this.chapter) return;
    this.chapter = index;
    this.voice.stop();
    this.ticks = 0;
    const t = a.currentTime;
    this.padGain?.gain.setTargetAtTime(0, t, 0.38);
    for (const o of this.pads) o.stop(t + 2);
    this.wind?.stop(t + 2);
    this.wind = undefined;
    const gain = (this.padGain = a.createGain());
    gain.connect(this.bed);
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.02, t, 0.7);
    this.pads = chords[index].map((freq, i) => {
      const o = a.createOscillator();
      o.frequency.value = freq / (i === 0 ? 2 : 1);
      o.detune.value = i * 1.4;
      o.connect(gain);
      o.start();
      return o;
    });
    if (index === 6 || index === 0) {
      this.wind = a.createBufferSource();
      this.wind.buffer = this.noise;
      this.wind.loop = true;
      const f = a.createBiquadFilter();
      f.frequency.value = 950;
      this.wind.connect(f).connect(gain);
      this.wind.start();
    }
    if (this.song && (index === 7 || index === 4)) this.song.currentTime = 0;
  }
  update(dt: number, celebrate: boolean) {
    const a = this.ac;
    if (!a || !this.playing) return;
    this.ticks += dt;
    if (this.ticks > 3.4) {
      this.ticks = 0;
      const i = Math.floor(Math.random() * 3);
      if (this.chapter === 6) {
        this.tone(2300, 3150, 0.16, 0.018, 0.5);
        this.tone(2900, 2200, 0.18, 0.012, 0.48, 0.21);
      } else if (!celebrate)
        this.tone(chords[this.chapter]?.[i] * 2 || 523, 0, 2.5, 0.028, i * 0.6 - 0.5);
    }
    const duck = this.voice.talking ? 0.18 : 1;
    this.music.gain.setTargetAtTime(celebrate ? 0.62 * duck : 0, a.currentTime, 0.33);
    this.bed.gain.setTargetAtTime((celebrate ? 0.2 : 1) * duck, a.currentTime, 0.35);
    this.analyser.getByteFrequencyData(this.bins);
    this.pulse = (this.bins[1] + this.bins[2] + this.bins[3]) / 765;
  }
  private tone(
    f: number,
    end: number,
    d: number,
    volume: number,
    pan: number,
    delay = 0,
    noise = false,
  ) {
    const a = this.ac!,
      t = a.currentTime + delay;
    const g = a.createGain(),
      p = a.createStereoPanner();
    p.pan.value = Math.min(0.95, Math.max(-0.95, pan));
    g.connect(p).connect(this.master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    if (noise) {
      const n = a.createBufferSource(),
        filter = a.createBiquadFilter();
      n.buffer = this.noise;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(f, t);
      filter.frequency.exponentialRampToValueAtTime(end || 140, t + d);
      n.connect(filter).connect(g);
      n.start(t);
      n.stop(t + d);
      return;
    }
    const o = a.createOscillator();
    o.frequency.setValueAtTime(f, t);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t + d);
    o.connect(g);
    o.start(t);
    o.stop(t + d);
  }
  cue(type: Cue, index = 0, pan = 0) {
    if (!this.ac || this.muted || !this.playing) return;
    const chime = [523, 587, 659, 784, 880, 988, 1046][index % 7];
    switch (type) {
      case 'firework': {
        const v = 0.45 / (1 + index * 0.4);
        this.tone(115, 32, 0.85, v, pan, 0.05 * index);
        this.tone(1800, 110, 1.7, v * 1.4, pan, 0.05 * index, true);
        for (let i = 0; i < 9; i++)
          this.tone(6000, 1400, 0.09, 0.04, pan, 0.2 + Math.random() * 0.55, true);
        break;
      }
      case 'warp':
        this.tone(220, 1450, 1.4, 0.17, pan, 0, true);
        this.tone(140, 330, 1.3, 0.08, pan);
        break;
      case 'drop':
        this.tone(150, 52, 0.35, 0.23, pan);
        this.tone(950, 0, 0.24, 0.07, pan, 0.04);
        break;
      case 'slip':
        this.tone(890, 145, 0.66, 0.075, pan);
        break;
      case 'page':
      case 'slice':
      case 'shutter':
      case 'puff':
        this.tone(
          type === 'page' ? 4600 : 2300,
          380,
          type === 'shutter' ? 0.1 : 0.48,
          0.2,
          pan,
          0,
          true,
        );
        break;
      case 'key':
        this.tone(880, 740, 0.08, 0.025, 0);
        break;
      case 'tap':
        this.tone(830, 1010, 0.18, 0.045, 0);
        break;
      default:
        [1, 1.25, 1.5, 2]
          .slice(0, type === 'chime' ? 2 : 4)
          .forEach((k, i) => this.tone(chime * k, 0, 0.98, 0.07, pan, i * 0.105));
    }
  }
  destroy() {
    this.voice.stop();
    this.song?.pause();
    this.song?.removeAttribute('src');
    void this.ac?.close();
    this.ac = undefined;
  }
}
