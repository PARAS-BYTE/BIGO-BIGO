import { useState, useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowRight,
  FastForward,
  Mic,
  Lightbulb,
  Check,
  Wind,
  Stars,
  ArrowUpRight,
} from 'lucide-react';
import { CONFIG as c } from '../config';
import { type ChapterManager } from '../engine/chapterManager';
import { opening } from '../engine/storyLogic';
import { formatBirthdaySubtitle } from '../engine/chapterLogic';
import {
  getBirthdayWish,
  setBirthdayWish,
  computeSwipeProgress,
  isSwipeCutComplete,
} from '../engine/cakeLogic';
import { resolveDisplayWish } from '../engine/gardenLogic';
import { Crest, Dialog, Guide, Portrait } from './shared';
import { Memories } from './memories';

type Props = { s: ChapterManager };
const skip = (s: ChapterManager) => (
  <button className="skip text" onClick={() => (s.index === 1 ? s.next() : s.set('settled'))}>
    Skip <FastForward size={14} />
  </button>
);

function Opening({ s }: Props) {
  const [a, b] = opening(c.friendName)[s.beat];
  const send = s.beat === 2;
  const [typed, type] = useState(a);
  useEffect(() => {
    if (!send || !s.motion) return;
    type('');
    let raf = 0,
      prev = 0;
    const tick = () => {
      const chars = Math.min(Math.floor(s.elapsed * 11), a.length);
      if (chars > prev) {
        s.audio.cue('key');
        prev = chars;
        type(a.slice(0, chars));
      }
      if (chars < a.length) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [a, s, send, s.motion]);
  return (
    <>
      <section className="center line" aria-live="polite">
        <div className={send ? 'message' : 'beat'} key={a}>
          <h1>{send && s.motion ? typed : a}</h1>
          {send ? (
            <button className="gold" onClick={s.advance}>
              Send <ArrowUpRight size={17} />
            </button>
          ) : (
            b && <p className="subtitle">{b}</p>
          )}
        </div>
      </section>
      <button className="text bottom" onClick={s.advance}>
        Next <ArrowRight size={17} />
      </button>
      {skip(s)}
    </>
  );
}

function Wish({ s }: Props) {
  const [wish, set] = useState('');
  return s.phase === 'sealed' ? (
    <p className="bottom">Saved in the stars</p>
  ) : (
    <form
      className="center wish"
      onSubmit={(e) => {
        e.preventDefault();
        setBirthdayWish(wish || 'May this next year bring you the kind of joy that stays.');
        s.audio.cue('seal');
        s.set('sealed');
      }}
    >
      <h1>Make a wish</h1>
      <p>Write it here or keep it to yourself.</p>
      <textarea
        maxLength={180}
        rows={2}
        placeholder="This year, I wish…"
        aria-label="Birthday wish"
        value={wish}
        onChange={(e) => set(e.target.value)}
      />
      <button className="gold">
        Send to the stars <Stars size={18} />
      </button>
    </form>
  );
}

function Cut({ s }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const update = (y: number) => {
    const r = ref.current!.getBoundingClientRect();
    s.cut = computeSwipeProgress(y, r.top, r.height);
    ref.current!.style.setProperty('--cut', s.cut * 100 + '%');
    if (isSwipeCutComplete(s.cut)) s.slice();
  };
  return (
    <>
      <button
        ref={ref}
        className="track"
        aria-label="Cut the cake"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          update(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e.clientY);
        }}
        onLostPointerCapture={() => {
          if (s.phase === 'cut-ready') {
            s.cut = 0;
            ref.current?.style.setProperty('--cut', '0%');
          }
        }}
        onClick={(e) => {
          if (e.detail === 0) s.slice();
        }}
      >
        <span>
          <ArrowDown />
        </span>
      </button>
      <div className="bottom cut-copy">
        <p>Swipe down to cut the cake</p>
        <button className="text" onClick={s.slice}>
          Cut for me
        </button>
      </div>
    </>
  );
}

function Ceremony({ s }: Props) {
  const p = s.phase;
  const switchLights = () => {
    s.stopMic();
    s.audio.cue('light');
    s.set(p === 'lights' ? 'candles' : 'lights');
    if (p === 'lights') s.audio.say('Make a wish, then blow out the candles.');
  };
  return (
    <>
      {s.fallback && (
        <div className="fallbackCake" aria-label="Birthday cake">
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} className={p === 'candles' ? 'lit' : ''} />
          ))}
        </div>
      )}
      {p === 'lights' && (
        <div className="bottom">
          <button className="gold" onClick={switchLights}>
            <Lightbulb size={18} />
            Turn on lights
          </button>
        </div>
      )}
      {p === 'candles' && (
        <>
          <button className="text skip" onClick={switchLights}>
            Lights off
          </button>
          <div className="bottom">
            <button className="gold" onClick={s.blow}>
              <Wind size={19} /> Tap to blow
            </button>
            <button className="text mic" disabled={!!s.mic} onClick={() => void s.listen()}>
              <Mic size={15} /> {s.mic || 'Use microphone'}
            </button>
          </div>
        </>
      )}
      {p === 'blown' && (
        <div className="cheer">
          {c.friendsMessages.map(({ name }) => (
            <Portrait name={name} key={name} />
          ))}
          <h2>Happy Birthday!</h2>
        </div>
      )}
      {p === 'cut-ready' && <Cut s={s} />}
      {p === 'sliced' && <Guide onClick={s.next}>Share the cake</Guide>}
    </>
  );
}
function Gifts({ s }: Props) {
  const names = [...c.friendsMessages.map((o) => o.name), c.friendName, 'Ajay'];
  const finished = s.read.size >= names.length - 1,
    intro = s.phase === 'distributing';
  const cue = [
    'A slice for everyone.',
    'Wait, Ajay’s slice is slipping!',
    'Ajay’s slice landed in the dustbin.',
  ][s.beat];
  return (
    <>
      <h2 className="top">{intro ? cue : finished ? 'A slice for everyone.' : 'Open each gift'}</h2>
      <div className="anchors">
        {names.map((name, i) =>
          name === 'Ajay' && !intro ? null : (
            <button
              className="anchor gift"
              key={name}
              data-anchor={i}
              aria-label={'Open ' + name + '’s gift'}
              disabled={s.phase !== 'ready'}
              onClick={() => s.choose(i)}
            >
              <Portrait name={name} />
              <span>
                {name}
                {s.read.has(i) && <Check size={14} />}
              </span>
            </button>
          ),
        )}
      </div>
      {!intro &&
        (finished ? (
          <Guide onClick={s.next}>See the flowers</Guide>
        ) : (
          <p className="bottom count">
            {s.read.size} of {names.length - 1} notes opened
          </p>
        ))}
    </>
  );
}
function Garden({ s }: Props) {
  const ready = s.phase.startsWith('garden');
  return (
    <>
      {s.phase === 'lantern' && (
        <section className="center lantern">
          <h2>A wish for you</h2>
          <p>“{resolveDisplayWish(getBirthdayWish())}”</p>
          <button
            className="gold"
            onClick={() => {
              s.audio.cue('lantern');
              s.set('rising');
            }}
          >
            Release lantern <ArrowUpRight size={18} />
          </button>
        </section>
      )}
      {ready && (
        <>
          <h2 className="top">
            {s.phase === 'garden-ready' ? 'A sky full of memories' : 'Touch each flower'}
          </h2>
          <button
            className="anchor moon"
            data-anchor="-1"
            onClick={() => s.choose(-1)}
            aria-label="Tap the moon"
          >
            {s.moon > 0 && <span>{s.moon} / 5</span>}
          </button>
          <div className="anchors">
            {c.reasons.map((_, i) => (
              <button
                className="anchor flower"
                data-anchor={i}
                key={i}
                onClick={() => s.choose(i)}
                aria-label={'Read memory from flower ' + (i + 1)}
              >
                <span>
                  {s.read.has(i) ? 'Star ' : 'Flower '}
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
          {s.phase === 'garden-ready' ? (
            <Guide onClick={s.next}>See our photos</Guide>
          ) : (
            <p className="bottom count">
              {Array.from(s.read.keys()).filter((i) => i >= 0).length} of {c.reasons.length} flowers
              became stars
            </p>
          )}
        </>
      )}
    </>
  );
}

export function Note({ s, i }: Props & { i: number }) {
  const gift = s.index === 5,
    letter = s.index === 7 && i === -2,
    photo = s.index === 7 && !letter,
    entry = c.friendsMessages[i],
    item = c.photos[i];
  const who = entry?.name || c.friendName;
  const title = letter
    ? 'For ' + c.friendName
    : gift
      ? entry
        ? who
        : 'This slice is yours, ' + c.friendName + '.'
      : i === -1
        ? 'Moon secret'
        : photo
          ? 'Photo ' + (i + 1)
          : 'Memory ' + (i + 1);
  const message = letter
    ? c.finalLetter
    : gift
      ? entry?.message ||
        (getBirthdayWish()
          ? 'Here is the biggest slice on the table — plus an extra cheer for your wish (“' +
            getBirthdayWish() +
            '”). Ready for what comes next? — ' +
            c.myName
          : c.finalLetter)
      : photo
        ? item.caption
        : i === -1
          ? c.secretMessage
          : c.reasons[i];
  useEffect(() => {
    s.audio.say((gift && entry ? who + ' says, ' : '') + message);
  }, [message, s]);
  return (
    <Dialog label={title} close={s.close} kind={photo ? 'lightbox' : 'note'}>
      {photo ? (
        <img src={item.url} alt={title} />
      ) : (
        <>
          {gift ? <Portrait name={who} /> : <Crest />}
          <h2>{title}</h2>
        </>
      )}
      {letter && (
        <div className="souvenirs">
          {[...c.photos.map((p) => p.url), '/memories/ours.jpeg'].map((src, j) => (
            <img key={src} src={src} alt={'Keepsake ' + (j + 1)} />
          ))}
        </div>
      )}
      <p>{message}</p>
      {!photo && (
        <button className="text" onClick={s.close}>
          Back to the story
        </button>
      )}
    </Dialog>
  );
}

export function Chapters({ s }: Props) {
  switch (s.index) {
    case 0:
      return (
        <>
          <div className="center welcome">
            <h1>{c.friendName}, this one’s for you.</h1>
            <p className="subtitle">I’m your mate today. I’ll guide you through your birthday story.</p>
          </div>
          <Guide onClick={s.next}>Tap me to begin</Guide>
        </>
      );
    case 1:
      return <Opening s={s} />;
    case 2:
      return s.phase === 'warp' ? (
        skip(s)
      ) : (
        <>
          <div className="universe">
            <h1>{c.friendName}</h1>
            <p>{formatBirthdaySubtitle(s.dob)}</p>
          </div>
          <button
            aria-label="Reveal a small memory"
            className="anchor rock"
            data-anchor="0"
            onClick={() => s.choose(0)}
          >
            <span>Memory</span>
          </button>
          <Guide onClick={s.next}>Keep going</Guide>
        </>
      );
    case 3:
      return <Wish s={s} />;
    case 4:
      return <Ceremony s={s} />;
    case 5:
      return <Gifts s={s} />;
    case 6:
      return <Garden s={s} />;
    case 7:
      return <Memories s={s} />;
  }
}
