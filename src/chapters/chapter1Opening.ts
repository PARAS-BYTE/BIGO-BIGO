import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import { createNightSky } from '../engine/nightSky';
import {
  createLoopController,
  createManagedRenderer,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type * as ThreeTypes from 'three';

/**
 * Chapter 1 — OPENING LINES (ksonone/happy-birthday flow)
 * Starry Three.js background with occasional shooting star + GSAP storytelling:
 * 1. "Hey {friendName}" + "I really like your name btw!"
 * 2. "It's your birthday!!! :D"
 * 3. Chatbox typing "Happy birthday to you!! Yeee! Many many happy blah..." + Send click
 * 4. "That's what I was going to do." -> "But then I stopped." ->
 *    "I realised, I wanted to do something special." -> "Because," -> "You are Special :)" -> "SO"
 * 5. Reveals "Enter the Universe" button.
 */
export function createChapter1Opening(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let skyTextures: ThreeTypes.Texture[] = [];
  let mainTl: ReturnType<typeof ctx.libs.gsap.timeline> | null = null;
  let sfxCtx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let lastKeySound = 0;

  let continueBtn: HTMLButtonElement | null = null;
  let skipBtn: HTMLButtonElement | null = null;
  let onContinue: (() => void) | null = null;
  let onSkip: (() => void) | null = null;

  const playEditSound = (kind: 'key' | 'sweep' | 'finish') => {
    if (ctx.audio.getState().muted) return;
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!sfxCtx) sfxCtx = new AudioCtor();
      if (sfxCtx.state === 'suspended') void sfxCtx.resume().catch(() => {});
      const now = sfxCtx.currentTime;
      if (kind === 'key' && now - lastKeySound < 0.065) return;
      if (kind === 'key') lastKeySound = now;
      if (kind === 'finish') {
        const tone = sfxCtx.createOscillator();
        const gain = sfxCtx.createGain();
        tone.type = 'sine';
        tone.frequency.setValueAtTime(520, now);
        tone.frequency.exponentialRampToValueAtTime(780, now + 0.28);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        tone.connect(gain).connect(sfxCtx.destination);
        tone.start(now);
        tone.stop(now + 0.58);
        return;
      }
      if (!noiseBuffer) {
        noiseBuffer = sfxCtx.createBuffer(1, Math.ceil(sfxCtx.sampleRate * 0.4), sfxCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const source = sfxCtx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = sfxCtx.createBiquadFilter();
      const gain = sfxCtx.createGain();
      if (kind === 'key') {
        filter.type = 'highpass';
        filter.frequency.value = 1900;
        gain.gain.setValueAtTime(0.028, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      } else {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(450, now);
        filter.frequency.exponentialRampToValueAtTime(2600, now + 0.27);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.022, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      }
      source.connect(filter).connect(gain).connect(sfxCtx.destination);
      source.start(now);
      source.stop(now + (kind === 'key' ? 0.04 : 0.36));
    } catch {
      // Sound is optional when browser audio is unavailable.
    }
  };

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName } = ctx.config;

    // Prepare effects shortly after the Begin gesture, before the timed text starts.
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        sfxCtx = new AudioCtor();
        if (sfxCtx.state === 'suspended') void sfxCtx.resume().catch(() => {});
      }
    } catch {
      // Text remains readable if audio is unavailable.
    }

    // 1. Keep the opening beneath the same starfield as the invitation.
    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 140);
    camera.position.set(0, 0, 16);
    managed.resize(camera);

    const nightSky = createNightSky(THREE, width / height);
    skyTextures = nightSky.textures;
    scene.add(nightSky.group);

    loop = createLoopController(
      managed.renderer,
      (_delta, elapsed) => {
        if (!scene || !managed) return;
        nightSky.update(elapsed, width, height);

        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();

    // 2. Floating text over the night sky.
    const wrapper = document.createElement('section');
    wrapper.className =
      'relative w-full h-full flex flex-col items-center justify-center px-5 sm:px-8 pb-20 pt-16 pointer-events-none';
    wrapper.setAttribute('aria-label', 'Opening Lines');

    // Center storytelling stage (no glass-card box)
    const stage = document.createElement('div');
    stage.className =
      'relative w-full max-w-[580px] min-h-[240px] flex flex-col items-center justify-center text-center overflow-hidden';
    stage.setAttribute('aria-live', 'polite');

    // Beat 1: "Hey {friendName}" + "I really like your name btw!"
    const beatOne = document.createElement('div');
    beatOne.className = 'flex flex-col items-center gap-2 opacity-0';
    const heyHeading = document.createElement('h1');
    heyHeading.className = 'font-display text-3xl sm:text-5xl font-bold text-[#fff2de]';
    heyHeading.innerHTML = `Hey <span class="text-[#f0bd78]">${friendName}</span>`;
    const greetingSub = document.createElement('p');
    greetingSub.className = 'text-sm sm:text-base text-[#dfc4af] opacity-0';
    greetingSub.textContent = 'I really like your name btw!';
    beatOne.append(heyHeading, greetingSub);

    // Beat 2: "It's your birthday!!! :D"
    const beatThree = document.createElement('div');
    beatThree.className = 'absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none';
    const bdayCallout = document.createElement('p');
    bdayCallout.className = 'font-display text-2xl sm:text-4xl font-semibold text-[#f0bd78]';
    bdayCallout.textContent = "Today is yours.";
    beatThree.appendChild(bdayCallout);

    // Beat 3: Chatbox ("Happy birthday to you!! Yeee! Many many happy blah..." + Send)
    const beatFour = document.createElement('div');
    beatFour.className = 'absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none px-1';
    const chatBox = document.createElement('div');
    chatBox.className =
      'w-full max-w-[420px] rounded-2xl border border-[#dfc4af]/25 bg-[#25171a]/90 p-3.5 sm:p-4 text-left flex flex-col gap-3 shadow-lg';
    const chatText = document.createElement('p');
    chatText.className = 'text-sm sm:text-base text-[#fff2de] leading-relaxed min-h-[48px]';
    const chatSpan = document.createElement('span');
    const chatCursor = document.createElement('span');
    chatCursor.className = 'typing-cursor';
    chatText.append(chatSpan, chatCursor);
    const fakeSendBtn = document.createElement('span');
    fakeSendBtn.className =
      'self-end px-4 py-1.5 rounded-full bg-[#f0bd78] text-[#25171a] font-display text-xs sm:text-sm font-semibold';
    fakeSendBtn.textContent = 'Send';
    chatBox.append(chatText, fakeSendBtn);
    beatFour.appendChild(chatBox);

    // Beat 4: Ideas ("That's what I was going to do." -> "But then I stopped." -> "special" -> "Because," -> "You are Special :)" -> "SO")
    const beatFive = document.createElement('div');
    beatFive.className = 'absolute inset-0 flex items-center justify-center px-2 pointer-events-none';
    const idea1 = document.createElement('p');
    idea1.className = 'absolute font-display text-xl sm:text-2xl text-[#fff2de] opacity-0';
    idea1.textContent = "That's what I was going to do.";

    const idea2 = document.createElement('p');
    idea2.className = 'absolute font-display text-xl sm:text-2xl text-[#dfc4af] opacity-0';
    idea2.textContent = 'But then I stopped.';

    const idea3 = document.createElement('p');
    idea3.className = 'absolute font-display text-xl sm:text-2xl text-[#fff2de] opacity-0 max-w-[26ch]';
    idea3.innerHTML =
      'I realised, I wanted to do something <strong class="text-[#f0bd78] font-bold px-2 py-0.5 rounded-lg bg-[#f0bd78]/15">special</strong>.';

    const idea4 = document.createElement('p');
    idea4.className = 'absolute font-display text-2xl sm:text-3xl text-[#dfc4af] opacity-0';
    idea4.textContent = 'Because,';

    const idea5 = document.createElement('p');
    idea5.className = 'absolute font-display text-2xl sm:text-4xl font-bold text-[#f0bd78] opacity-0';
    idea5.textContent = 'You are so special.';

    const idea6 = document.createElement('p');
    idea6.className = 'absolute font-display text-5xl sm:text-7xl font-bold tracking-widest text-[#fff2de] opacity-0';
    idea6.textContent = 'SO';

    const effortOne = document.createElement('p');
    effortOne.className = 'absolute font-display text-2xl sm:text-4xl text-[#fff2de] opacity-0';
    effortOne.textContent = 'It took a few tries.';
    const effortBits = document.createElement('p');
    effortBits.className = 'absolute font-display text-xl sm:text-3xl tracking-wide text-[#f0bd78] opacity-0';
    effortBits.textContent = 'Build. Break. Fix. Repeat.';
    const effortFinal = document.createElement('p');
    effortFinal.className = 'absolute font-display text-2xl sm:text-4xl text-[#fff2de] opacity-0 max-w-[23ch]';
    effortFinal.textContent = 'I wanted it to feel like you.';

    beatFive.append(idea1, idea2, idea3, idea4, idea5, idea6, effortOne, effortBits, effortFinal);

    stage.append(beatOne, beatThree, beatFour, beatFive);
    wrapper.appendChild(stage);
    ctx.overlayHost.appendChild(wrapper);

    const finishChapter = () => {
      ctx.setPhase('complete');
      ctx.nextChapter();
    };

    const fullChatMsg = 'I was going to send you an ordinary birthday message...';
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ctx.setPhase('typing');

    mainTl = gsap.timeline();

    if (prefersReduced) {
      gsap.set([beatOne, beatThree, beatFour, idea1, idea2, idea3, idea4, idea5, idea6, effortOne, effortBits], { opacity: 0 });
      gsap.set(effortFinal, { opacity: 1 });
      mainTl.to(effortFinal, { opacity: 0, duration: 0.4, delay: 1.8 }).call(finishChapter);
    } else {
      const chatProxy = { count: 0 };

      mainTl
        // 1. Hey {friendName} + greeting
        .fromTo(beatOne, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out' })
        .fromTo(greetingSub, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5 }, '+=0.2')
        .to(beatOne, { opacity: 0, y: -12, duration: 0.55, delay: 1.5 })
        // 2. It's your birthday!!! :D
        .fromTo(beatThree, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.65, ease: 'back.out(1.6)' })
        .to(beatThree, { opacity: 0, y: -14, duration: 0.45, delay: 1.3 })
        // 3. Chatbox typing + Send click
        .fromTo(beatFour, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.45 })
        .to(chatProxy, {
          count: fullChatMsg.length,
          duration: 1.55,
          ease: 'none',
          onUpdate: () => {
            chatSpan.textContent = fullChatMsg.slice(0, Math.round(chatProxy.count));
            playEditSound('key');
          },
          onComplete: () => {
            chatSpan.textContent = fullChatMsg;
            chatCursor.classList.add('hidden');
          },
        })
        .to(fakeSendBtn, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1 }, '+=0.2')
        .to(beatFour, { opacity: 0, scale: 0.95, duration: 0.45, delay: 0.45 })
        // 4. Ideas sequence
        .fromTo(idea1, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.55 })
        .to(idea1, { opacity: 0, y: -10, duration: 0.45, delay: 1.15 })
        .fromTo(idea2, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.55 })
        .to(idea2, { opacity: 0, y: -10, duration: 0.45, delay: 1.1 })
        .fromTo(idea3, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.6 })
        .to(idea3, { opacity: 0, y: -10, duration: 0.45, delay: 1.45 })
        .fromTo(idea4, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 })
        .to(idea4, { opacity: 0, y: -10, duration: 0.4, delay: 0.85 })
        .fromTo(idea5, { opacity: 0, scale: 0.78 }, { opacity: 1, scale: 1.04, duration: 0.7, ease: 'elastic.out(1, 0.55)' })
        .to(idea5, { opacity: 0, scale: 1.12, duration: 0.45, delay: 1.25 })
        .fromTo(idea6, { opacity: 0, scale: 2.0 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power4.out' })
        .to(idea6, { opacity: 0, scale: 1.6, duration: 0.45, delay: 0.85, ease: 'power2.in' })
        .call(() => playEditSound('sweep'))
        .fromTo(effortOne, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power2.out' })
        .to(effortOne, { opacity: 0, y: -8, duration: 0.27, delay: 0.75 })
        .call(() => playEditSound('key'))
        .fromTo(effortBits, { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.22 })
        .to(effortBits, { opacity: 0, y: -7, duration: 0.22, delay: 0.48 })
        .call(() => playEditSound('sweep'))
        .fromTo(effortFinal, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' })
        .call(() => playEditSound('finish'))
        .to(effortFinal, { opacity: 0, duration: 0.45, delay: 1.35 })
        .call(finishChapter);
    }
  };

  const destroy = () => {
    if (continueBtn && onContinue) {
      continueBtn.removeEventListener('click', onContinue);
    }
    if (skipBtn && onSkip) {
      skipBtn.removeEventListener('click', onSkip);
    }
    if (mainTl) {
      mainTl.kill();
      mainTl = null;
    }
    if (loop) {
      loop.stop();
      loop = null;
    }
    if (sfxCtx) {
      void sfxCtx.close().catch(() => {});
      sfxCtx = null;
      noiseBuffer = null;
    }
    if (managed && scene) {
      managed.cleanupResize();
      disposeThreeScene(scene, managed.renderer, skyTextures);
    }
    skyTextures = [];
    scene = null;
    managed = null;
    continueBtn = null;
    skipBtn = null;
    onContinue = null;
    onSkip = null;
  };

  return { init, destroy };
}
