import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Settings2, Volume2, VolumeX, Play, Pause, Maximize, Minimize } from 'lucide-react';
import { ChapterManager } from './engine/chapterManager';
import { profiles, type Quality } from './engine/storyLogic';
import { Dialog } from './ui/shared';
import { Entrance } from './ui/entrance';
import { Chapters, Note } from './ui/chapters';

function Controls({ s }: { s: ChapterManager }) {
  const change = () => {
    s.settings = !s.settings;
    s.sync();
  };
  const pause = () => {
    s.paused = !s.paused;
    s.sync();
  };
  const mute = () => {
    s.audio.setMuted(!s.audio.muted);
    s.refresh();
  };
  const [full, setFull] = useState(false);
  const [voice, setVoice] = useState(!!s.audio.voice.voice);
  useEffect(() => {
    const fs = () => setFull(!!document.fullscreenElement);
    const voices = () => setVoice(!!s.audio.voice.voice);
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !s.settings && s.modal === null && s.paused) pause();
    };
    document.addEventListener('fullscreenchange', fs);
    window.addEventListener('keydown', keys);
    window.speechSynthesis?.addEventListener('voiceschanged', voices);
    return () => {
      document.removeEventListener('fullscreenchange', fs);
      window.removeEventListener('keydown', keys);
      window.speechSynthesis?.removeEventListener('voiceschanged', voices);
    };
  }, [s]);
  return (
    <>
      <aside className="controls" inert={s.settings || s.paused} aria-hidden={s.settings || s.paused}>
        {s.index >= 0 && (
          <button className="icon" aria-label={s.paused ? 'Resume' : 'Pause'} onClick={pause}>
            {s.paused ? <Play /> : <Pause />}
          </button>
        )}
        <button className="icon" aria-label={s.audio.muted ? 'Unmute' : 'Mute'} onClick={mute}>
          {s.audio.muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button className="icon" aria-label="Settings" onClick={change}>
          <Settings2 />
        </button>
      </aside>
      {s.settings && (
        <Dialog label="Story settings" close={change} kind="settings">
          <h2>Story settings</h2>
          <label>
            Graphics
            <select
              value={s.quality}
              onChange={(e) => {
                s.quality = e.target.value as Quality | 'auto';
                s.refresh();
              }}
            >
              <option value="auto">Auto · {s.level}</option>
              {Object.keys(profiles).map((q) => (
                <option value={q} key={q}>
                  {q[0].toUpperCase() + q.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reduce motion
            <input
              type="checkbox"
              checked={!s.motion}
              onChange={() => {
                s.motion = !s.motion;
                s.refresh();
              }}
            />
          </label>
          <label>
            Local narration
            <input
              type="checkbox"
              disabled={!voice}
              checked={s.audio.voice.enabled}
              onChange={(e) => {
                s.audio.voice.enabled = e.target.checked;
                if (!e.target.checked) s.audio.voice.stop();
                s.refresh();
              }}
            />
          </label>
          {!voice && <p>No local English voice is available on this device.</p>}
          {document.fullscreenEnabled && (
            <button
              className="text"
              onClick={() =>
                void (
                  full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              {full ? <Minimize size={16} /> : <Maximize size={16} />}
              {full ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          )}
        </Dialog>
      )}
      {s.paused && !s.settings && (
        <Dialog label="Paused" close={pause}>
          <h2>Story paused</h2>
          <button className="gold" onClick={pause}>
            <Play size={18} /> Resume
          </button>
        </Dialog>
      )}
    </>
  );
}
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
      document.fonts.load('600 72px "Cormorant Garamond"').catch(() => {}),
    ])
      .then(([{ install }]) => {
        if (live) stop = install(s, root.current!, canvas.current!);
      })
      .catch((e) => console.warn('Using the illustrated experience.', e));
    const gesture = (e: Event) => {
      if (!(e.target as Element)?.closest?.('[aria-label="Mute"]')) s.gesture();
    };
    document.addEventListener('pointerdown', gesture);
    document.addEventListener('keydown', gesture);
    return () => {
      live = false;
      stop?.();
      s.destroy();
      document.removeEventListener('pointerdown', gesture);
      document.removeEventListener('keydown', gesture);
    };
  }, [s]);
  return (
    <main
      ref={root}
      data-world={s.backdrop}
      data-motion={s.motion ? 'full' : 'reduced'}
      data-paused={s.stopped}
      className={s.fallback ? 'illustrated' : ''}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="story" key={s.index} inert={s.stopped}>
        {s.index < 0 ? <Entrance s={s} /> : <Chapters s={s} />}
      </div>
      <Controls s={s} />
      {s.modal !== null && <Note s={s} i={s.modal} />}
    </main>
  );
}
