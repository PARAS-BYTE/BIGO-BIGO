import { useEffect, useRef, useState } from 'react';
import { BookOpen, ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { CONFIG as c } from '../config';
import { type ChapterManager } from '../engine/chapterManager';
import { diary, ageToday } from '../engine/diary';
import { formatDateFriendly } from '../engine/chapterLogic';
import { Guide, Portrait } from './shared';

export function Memories({ s }: { s: ChapterManager }) {
  const go = (p: string) => {
    s.audio.voice.stop();
    s.audio.cue(p === 'final' ? 'seal' : 'page');
    s.set(p);
  };
  useEffect(() => {
    if (s.phase === 'final') s.audio.say(c.finalLetter);
    if (s.phase === 'ours') s.audio.say('ekloti picture we have together till now');
    if (s.phase === 'note') s.audio.say(diary[0].line);
  }, [s.phase, s]);
  const ours = (
    <figure className="ours">
      <img src="/memories/ours.jpeg" alt="Our selfie together" />
      <figcaption>ekloti picture we have together till now</figcaption>
    </figure>
  );
  if (s.phase === 'photo-string')
    return (
      <>
        <h2 className="top">Tap each photo to see it in full</h2>
        <div className="prints">
          {c.photos.map((p, i) => (
            <button
              className="print"
              aria-label={'Open photo ' + (i + 1)}
              onClick={() => s.choose(i)}
              key={p.url}
              style={{
                transform:
                  'translateZ(' +
                  [0, 42, 86, 28, 8][i] +
                  'px) rotate(' +
                  [-6, 4, -3, 5, -4][i] +
                  'deg)',
              }}
            >
              <img src={p.url} alt={'Photo ' + (i + 1) + ' of ' + c.friendName} />
              {s.read.has(i) && <Check size={23} className="seen" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {s.read.size >= c.photos.length ? (
          <Guide onClick={() => go('ours')}>See our selfie</Guide>
        ) : (
          <p className="bottom count" aria-live="polite">{s.read.size} of {c.photos.length} photos opened</p>
        )}
      </>
    );
  if (s.phase === 'ours')
    return (
      <>
        <div className="center">{ours}</div>
        <Guide onClick={() => go('final')}>Celebrate</Guide>
      </>
    );
  if (s.phase === 'final')
    return (
      <>
        <section className="finale">
          <h1>Happy Birthday, {c.friendName}.</h1>
          <p>{ageToday(s.dob)}</p>
          <div className="group">
            {[...c.friendsMessages.map((o) => o.name), c.friendName].map((n) => (
              <div key={n}>
                <Portrait name={n} />
                <span>{n === c.friendName ? 'This is the end. That’s it.' : 'Happy Birthday!'}</span>
              </div>
            ))}
          </div>
          <button className="text" onClick={() => s.choose(-2)}>
            Read my letter
          </button>
          {s.motion && !s.fallback && (
            <button className="text" onClick={() => s.fire?.(Math.random() - 0.5, 0.5)}>
              Light the sky
            </button>
          )}
        </section>
        <Guide onClick={() => go('note')}>Open diary</Guide>
      </>
    );
  return <Diary s={s} />;
}

function Diary({ s }: { s: ChapterManager }) {
  const [turn, setTurn] = useState<'open' | 'forward' | 'back' | 'seal' | null>(
    s.motion ? 'open' : null,
  );
  const start = useRef<{ x: number; y: number } | null>(null);
  const last = s.beat === diary.length - 1;
  const move = (back = false) => {
    if (turn || (back && !s.beat)) return;
    if (!back && last && s.motion) {
      s.audio.cue('seal');
      setTurn('seal');
      return;
    }
    if (s.motion) setTurn(back ? 'back' : 'forward');
    s.turn(back ? -1 : 1);
  };
  const page = (i: number) => (
    <>
      <BookOpen size={22} aria-hidden="true" />
      <h2>{c.friendName}’s Keepsake Diary</h2>
      <small>{formatDateFriendly(s.dob)}</small>
      <div className="entry">
        <h3>{diary[i].tag}</h3>
        <p>{diary[i].line}</p>
      </div>
    </>
  );
  return (
    <div className="center binding">
      <section className="diary"
        onTouchStart={({ touches }) => {
          const touch = touches[0];
          start.current = touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!start.current) return;
          const dx = changedTouches[0].clientX - start.current.x;
          const dy = changedTouches[0].clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.4) && (dx > 0 || !last))
            move(dx > 0);
        }}>
        <div className="paper" aria-live="polite" aria-atomic="true">
          {page(turn === 'back' ? s.beat + 1 : s.beat)}
        </div>
        {turn && (
          <div key={s.beat} className={'leaf ' + turn} aria-hidden="true"
            onAnimationEnd={(event) => {
              if (event.target !== event.currentTarget) return;
              if (turn === 'seal') s.next();
              else setTurn(null);
            }}>
            {turn === 'open' || turn === 'seal' ? (
              <div className="cover">
                <BookOpen size={35} />
                <h2>{c.friendName}’s<br />Keepsake Diary</h2>
                <small>{formatDateFriendly(s.dob)}</small>
              </div>
            ) : (
              <div className="paper">{page(turn === 'back' ? s.beat : s.beat - 1)}</div>
            )}
            <div className="verso" />
          </div>
        )}
        <footer>
          <button className="icon" aria-label="Previous page" disabled={!s.beat || !!turn}
            onClick={() => move(true)}><ArrowLeft /></button>
          <small>Page {s.beat + 1} of {diary.length}</small>
          <button className="text" disabled={!!turn} onClick={() => move()}>
            {last ? 'Seal & Replay' : 'Turn page'} <ArrowRight size={16} />
          </button>
        </footer>
      </section>
    </div>
  );
}
