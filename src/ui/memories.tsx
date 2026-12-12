import { useEffect } from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';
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
  const entry = diary[s.beat],
    last = s.beat === diary.length - 1;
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
            </button>
          ))}
        </div>
        <Guide onClick={() => go('ours')}>Move ahead</Guide>
      </>
    );
  if (s.phase === 'ours')
    return (
      <>
        <div className="center">{ours}</div>
        <Guide onClick={() => go('final')}>Move ahead</Guide>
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
  return (
    <div className="center">
      <section className="diary">
        <BookOpen size={22} />
        <h2>{c.friendName}’s Keepsake Diary</h2>
        <small>{formatDateFriendly(s.dob)}</small>
        <div key={s.beat} aria-live="polite">
          <h3>{entry.tag}</h3>
          <p>{entry.line}</p>
        </div>
        <footer>
          <small>
            Page {s.beat + 1} of {diary.length}
          </small>
          <button className="text" onClick={s.turn}>
            {last ? 'Seal & Replay' : 'Turn page'}
            <ArrowRight size={16} />
          </button>
        </footer>
      </section>
    </div>
  );
}
