import type * as ThreeNamespace from 'three';

/** Minimal strongly-typed GSAP interface matching the CDN build (v3.12.5). */
export interface GsapTweenLike {
  kill: () => void;
  progress: (value?: number) => GsapTweenLike | number;
}

export interface GsapTimelineLike {
  to: (
    target: unknown,
    vars: Record<string, unknown>,
    position?: string | number
  ) => GsapTimelineLike;
  fromTo: (
    target: unknown,
    fromVars: Record<string, unknown>,
    toVars: Record<string, unknown>,
    position?: string | number
  ) => GsapTimelineLike;
  call: (callback: () => void, params?: unknown[], position?: string | number) => GsapTimelineLike;
  add: (child: unknown, position?: string | number) => GsapTimelineLike;
  kill: () => void;
  pause: () => GsapTimelineLike;
  play: () => GsapTimelineLike;
  progress: (value?: number) => GsapTimelineLike | number;
}

export interface GsapLike {
  to: (target: unknown, vars: Record<string, unknown>) => GsapTweenLike;
  fromTo: (
    target: unknown,
    fromVars: Record<string, unknown>,
    toVars: Record<string, unknown>
  ) => GsapTweenLike;
  set: (target: unknown, vars: Record<string, unknown>) => GsapTweenLike;
  timeline: (vars?: Record<string, unknown>) => GsapTimelineLike;
  killTweensOf: (target: unknown) => void;
  delayedCall: (delay: number, callback: () => void) => GsapTweenLike;
}

export type ThreeModule = typeof ThreeNamespace;

export interface CdnLibs {
  THREE: ThreeModule;
  gsap: GsapLike;
}

declare global {
  interface Window {
    __THREE_CDN__?: ThreeModule;
    gsap?: GsapLike;
  }
}

const THREE_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const GSAP_CDN_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js';

let cachedLibsPromise: Promise<CdnLibs> | null = null;

function waitForGsap(): Promise<GsapLike> {
  if (window.gsap) {
    return Promise.resolve(window.gsap);
  }
  return new Promise<GsapLike>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src*="gsap"]');
    const deadline = window.setTimeout(() => {
      if (window.gsap) resolve(window.gsap);
      else reject(new Error('GSAP CDN failed to load in time.'));
    }, 10000);

    const onReady = () => {
      if (window.gsap) {
        window.clearTimeout(deadline);
        resolve(window.gsap);
      }
    };

    if (existing) {
      existing.addEventListener('load', onReady, { once: true });
      const poll = window.setInterval(() => {
        if (window.gsap) {
          window.clearInterval(poll);
          onReady();
        }
      }, 30);
    } else {
      const script = document.createElement('script');
      script.src = GSAP_CDN_URL;
      script.async = true;
      script.onload = onReady;
      script.onerror = () => {
        window.clearTimeout(deadline);
        reject(new Error('Failed to load GSAP from CDN.'));
      };
      document.head.appendChild(script);
    }
  });
}

async function waitForThree(): Promise<ThreeModule> {
  if (window.__THREE_CDN__) {
    return window.__THREE_CDN__;
  }

  return new Promise<ThreeModule>((resolve, reject) => {
    let settled = false;

    const finish = (mod: ThreeModule) => {
      if (settled) return;
      settled = true;
      window.__THREE_CDN__ = mod;
      resolve(mod);
    };

    const onEvent = () => {
      if (window.__THREE_CDN__) {
        finish(window.__THREE_CDN__);
      }
    };
    window.addEventListener('three-cdn-ready', onEvent, { once: true });

    // Direct ESM import from the same jsDelivr CDN URL (browser deduplicates module graph)
    import(/* @vite-ignore */ THREE_CDN_URL)
      .then((mod) => finish(mod as ThreeModule))
      .catch((err) => {
        if (!settled) {
          window.removeEventListener('three-cdn-ready', onEvent);
          reject(err);
        }
      });
  });
}

/**
 * Resolves Three.js and GSAP loaded via CDN.
 * Safe to call multiple times; memoizes the resolved promise.
 */
export function loadCdnLibraries(): Promise<CdnLibs> {
  if (!cachedLibsPromise) {
    cachedLibsPromise = Promise.all([waitForThree(), waitForGsap()]).then(([THREE, gsap]) => ({
      THREE,
      gsap,
    }));
  }
  return cachedLibsPromise;
}
