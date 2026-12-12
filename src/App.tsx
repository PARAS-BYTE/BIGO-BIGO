import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChapterManager } from './engine/chapterManager';
import { Entrance } from './ui/entrance';
import { Chapters, Note } from './ui/chapters';

export default function App() {
  const [s] = useState(() => new ChapterManager());
  useSyncExternalStore(s.subscribe, s.version);
  const root = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true,
      stop: (() => void) | undefined;
    s.start();
    Promise.all([
      import('./engine/cinema'),
      document.fonts.load('72px "The Wildeast"').catch(() => {}),
    ])
      .then(([{ install }]) => {
        if (live) stop = install(s, root.current!, canvas.current!);
      })
      .catch((e) => console.warn('Using the illustrated experience.', e));
    // A returning visitor can already be past the invitation on the first tap.
    const enterScreen = () => {
      if (s.index >= 0) s.present();
    };
    document.addEventListener('pointerdown', s.gesture);
    document.addEventListener('pointerup', s.gesture);
    document.addEventListener('keydown', s.gesture);
    document.addEventListener('click', enterScreen);
    return () => {
      live = false;
      stop?.();
      s.destroy();
      document.removeEventListener('pointerdown', s.gesture);
      document.removeEventListener('pointerup', s.gesture);
      document.removeEventListener('keydown', s.gesture);
      document.removeEventListener('click', enterScreen);
    };
  }, [s]);
  return (
    <main
      ref={root}
      data-world={s.backdrop}
      data-motion={s.motion ? 'full' : 'reduced'}
      data-paused={s.stopped}
      data-quality={s.level}
      className={s.fallback ? 'illustrated' : ''}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="story" key={s.index} inert={s.stopped}>
        {s.index < 0 ? <Entrance s={s} /> : <Chapters s={s} />}
      </div>
      {s.modal !== null && <Note s={s} i={s.modal} />}
    </main>
  );
}
