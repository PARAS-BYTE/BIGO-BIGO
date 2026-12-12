import { CONFIG } from '../config';
import { AudioManager } from './audioManager';
import { chapters, opening } from './storyLogic';
import { getInitialChapterFromSearch } from './chapterLogic';
import { computeAudioRms, isBlowDetected, setBirthdayWish } from './cakeLogic';
import { advanceMoonTapCount } from './gardenLogic';
import { diary } from './diary';

export class ChapterManager {
  audio = new AudioManager(CONFIG.musicUrl);
  dob = CONFIG.birthdayDate;
  index = -1;
  phase = 'lock';
  time = 0;
  phaseAt = 0;
  beat = 0;
  read = new Map<number, number>();
  closed = new Map<number, number>();
  modal: number | null = null;
  moon = 0;
  cut = 0;
  wishLength = 0;
  motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly level = 'ultra';
  private presented = false;
  fallback = true;
  mic = '';
  private stream?: MediaStream;
  private input?: AudioContext;
  private analyser?: AnalyserNode;
  private bins = new Uint8Array(512);
  private micToken = 0;
  private raf = 0;
  private prev = 0;
  private tick = 0;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  version = () => this.tick;
  refresh = () => {
    this.tick++;
    this.listeners.forEach((f) => f());
  };
  render?: (dt: number) => void;
  fire?: (x: number, y: number) => void;
  get elapsed() {
    return this.time - this.phaseAt;
  }
  get stopped() {
    return document.hidden;
  }
  get backdrop() {
    return chapters[Math.max(0, this.index)][2];
  }
  get celebrate() {
    return (this.index === 4 && this.phase !== 'lights') || this.index === 5 || this.phase === 'final';
  }
  start() {
    let resume = false;
    try {
      this.dob = sessionStorage.getItem('birthday-dob') || CONFIG.birthdayDate;
      resume = sessionStorage.getItem('birthday-unlocked') === 'yes';
    } catch {
      // Some embedded browsers disable storage. The invitation still works in memory.
    }
    if (resume) this.enter();
    document.addEventListener('visibilitychange', this.sync);
    this.raf = requestAnimationFrame(this.frame);
  }
  // Fullscreen needs a trusted gesture. Do not trap visitors who exit with Escape.
  present() {
    if (this.presented || document.fullscreenElement) return;
    this.presented = true;
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      if (document.fullscreenEnabled && el.requestFullscreen)
        void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      else el.webkitRequestFullscreen?.();
    } catch {
      // In-app browsers can restrict fullscreen. Keep the viewport-filling stage.
    }
  }
  unlock(dob: string) {
    this.present();
    this.dob = dob;
    try {
      sessionStorage.setItem('birthday-dob', dob);
      sessionStorage.setItem('birthday-unlocked', 'yes');
    } catch {
      // Keep the entered date in this instance until the page closes.
    }
    this.enter();
  }
  enter() {
    this.goto(getInitialChapterFromSearch(location.search, chapters.length));
  }
  sync = () => {
    if (this.stopped) this.stopMic();
    this.audio.pause(this.stopped);
    this.refresh();
  };
  gesture = () => {
    if (this.audio.needsGesture && !this.stopped) {
      this.audio.start();
      this.audio.score(Math.max(0, this.index));
    }
  };
  goto(i: number) {
    this.stopMic();
    this.audio.voice.stop();
    this.audio.score(i);
    if (i === 0) setBirthdayWish('');
    this.index = i;
    this.time = 0;
    this.read.clear();
    this.closed.clear();
    this.modal = null;
    this.beat = this.moon = this.cut = this.wishLength = 0;
    document.body.dataset.chapter = String(i);
    document.body.dataset.chapterId = chapters[i][0];
    this.set(chapters[i][1]);
    if (i === 1) this.narrate();
    // Warm only the next set of photographs, after the invitation has opened.
    if (i === 4 || i === 6) {
      const images =
        i === 4
          ? [
              ...CONFIG.friendsMessages.map(({ name }) => '/people/' + name.toLowerCase() + '.PNG'),
              '/people/ajay.PNG',
            ]
          : [...CONFIG.photos.map(({ url }) => url), '/memories/ours.jpeg'];
      for (const url of images) {
        const photo = new Image();
        photo.fetchPriority = 'low';
        photo.src = url;
      }
    }
  }
  next = () => {
    this.audio.cue(this.index < 3 ? 'warp' : 'chime');
    this.goto((this.index + 1) % chapters.length);
  };
  set(phase: string) {
    this.phase = phase;
    this.phaseAt = this.time;
    document.body.dataset.chapterPhase = phase;
    this.refresh();
  }
  narrate() {
    const line = opening(CONFIG.friendName)[this.beat];
    this.audio.say(this.beat === 2 ? line[0] : line.join('. '));
  }
  advance = () => {
    if (this.index !== 1) return;
    if (++this.beat === opening(CONFIG.friendName).length) {
      this.next();
      return;
    }
    this.set('typing');
    this.narrate();
    this.audio.cue('chime', this.beat);
  };
  blow = () => {
    if (this.phase !== 'candles') return;
    this.stopMic();
    this.audio.cue('puff');
    this.set('blowing');
  };
  slice = () => {
    if (this.phase !== 'cut-ready') return;
    this.cut = 1;
    this.audio.cue('slice');
    this.set('cutting');
  };
  choose = (i: number) => {
    if (this.modal !== null || this.stopped) return;
    if (this.index === 2 && this.phase !== 'settled') return;
    if (this.index === 6 && !this.phase.startsWith('garden')) return;
    if (this.index === 5) {
      if (this.phase !== 'ready' || i === CONFIG.friendsMessages.length + 1) return;
      this.audio.cue('gift', i, ((i % 3) - 1) * 0.6);
      if (!this.read.has(i)) {
        this.read.set(i, this.time);
        this.beat = i;
        this.set('unwrapping');
        return;
      }
    } else if (this.index === 6) {
      if (i === -1) {
        const hit = advanceMoonTapCount(this.moon);
        this.moon = hit.nextCount;
        this.audio.cue('chime', this.moon);
        this.refresh();
        if (!hit.unlocked) return;
        this.moon = 0;
      } else if (!['garden', 'garden-ready'].includes(this.phase)) return;
      else this.audio.cue('chime', i);
    } else if (this.index === 7) this.audio.cue('shutter');
    else this.audio.cue('chime');
    this.open(i);
  };
  open(i: number) {
    this.modal = i;
    if (i >= 0 && !this.read.has(i)) this.read.set(i, this.time);
    this.refresh();
  }
  close = () => {
    if (this.modal !== null && !this.closed.has(this.modal)) this.closed.set(this.modal, this.time);
    this.audio.voice.stop();
    this.audio.cue(this.index === 5 ? 'slip' : 'tap');
    this.modal = null;
    this.refresh();
  };
  turn = (step: -1 | 1 = 1) => {
    if (this.phase !== 'note' || (step < 0 && this.beat === 0)) return;
    if (step > 0 && this.beat === diary.length - 1) {
      this.audio.cue('seal');
      this.next();
      return;
    }
    this.beat += step;
    this.audio.cue('page');
    this.set('note');
    this.audio.say(diary[this.beat].line);
  };
  async listen() {
    if (this.mic || this.phase !== 'candles') return;
    this.mic = 'Waiting for permission…';
    this.refresh();
    const token = ++this.micToken;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== this.micToken) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.input = new AudioContext();
      this.analyser = this.input.createAnalyser();
      this.analyser.fftSize = this.bins.length;
      this.input.createMediaStreamSource(stream).connect(this.analyser);
      this.mic = 'Listening…';
    } catch {
      if (token === this.micToken) {
        this.stopMic();
        this.mic = 'Mic unavailable. Tap to blow.';
      }
    }
    this.refresh();
  }
  stopMic() {
    ++this.micToken;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.analyser = undefined;
    void this.input?.close();
    this.input = undefined;
    this.mic = '';
  }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.prev ? Math.min(0.2, (now - this.prev) / 1000) : 0;
    this.prev = now;
    if (this.stopped) return;
    if (this.modal === null) this.time += dt;
    const t = this.elapsed,
      fast = !this.motion;
    if (this.analyser) {
      this.analyser.getByteTimeDomainData(this.bins);
      if (isBlowDetected(computeAudioRms(this.bins))) this.blow();
    }
    switch (this.phase) {
      case 'guide':
        if (t > (fast ? 0.1 : 2.6)) this.set('ready');
        break;
      case 'typing':
        if (t > (this.beat === 2 ? 3.6 : this.beat === 0 ? 3.75 : 2.55) && (!this.audio.voice.talking || t > 7)) this.advance();
        break;
      case 'warp':
        if (t > (fast ? 0.2 : 5)) {
          this.audio.cue('light');
          this.set('settled');
        }
        break;
      case 'sealed':
        if (t > (fast ? 0.6 : 2.85)) this.next();
        break;
      case 'blowing':
        if (t > (fast ? 0.25 : 1.55)) {
          this.audio.cue('seal');
          this.set('blown');
        }
        break;
      case 'blown':
        if (t > (fast ? 0.7 : 2.7)) this.set('cut-ready');
        break;
      case 'cutting':
        if (t > (fast ? 0.2 : 1.8)) {
          this.audio.cue('drop');
          this.set('sliced');
        }
        break;
      case 'distributing':
        if (t > (fast ? 1 : 5.4)) this.set('ready');
        else if (this.beat === 0 && t > (fast ? 0.2 : 2)) {
          this.beat = 1;
          this.audio.cue('slip');
          this.audio.say('Wait, Ajay’s slice is slipping!');
          this.refresh();
        } else if (this.beat === 1 && t > (fast ? 0.55 : 3.5)) {
          this.beat = 2;
          this.audio.cue('drop');
          this.refresh();
        }
        break;
      case 'unwrapping':
        if (t > (fast ? 0.1 : 1.15)) {
          this.set('ready');
          this.open(this.beat);
        }
        break;
      case 'rising':
        if (t > (fast ? 0.3 : 3.3)) {
          this.audio.cue('chime');
          this.set('garden');
        }
        break;
      case 'garden':
        if (
          this.closed.size - Number(this.closed.has(-1)) >= CONFIG.reasons.length &&
          this.time - Math.max(...this.closed.values()) > (fast ? 0.1 : 1.65)
        )
          this.set('garden-ready');
        break;
    }
    this.audio.update(dt, this.celebrate);
    this.render?.(dt);
  };
  destroy() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.sync);
    this.stopMic();
    this.audio.destroy();
  }
}
