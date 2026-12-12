import { useState } from 'react';
import { ArrowRight, LockKeyhole, Eye, EyeOff, Headphones } from 'lucide-react';
import type { ChapterManager } from '../engine/chapterManager';
import { CONFIG } from '../config';
import { resolveBirthday } from '../engine/storyLogic';
import { Crest } from './shared';

export function Entrance({ s }: { s: ChapterManager }) {
  const [pin, setPin] = useState(''),
    [error, setError] = useState(false),
    [show, setShow] = useState(false);
  return (
    <section className="entrance">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const dob = resolveBirthday(pin);
          if (!dob) {
            setError(true);
            setPin('');
            e.currentTarget.querySelector('input')?.focus();
            return;
          }
          s.gesture();
          s.audio.cue('light');
          s.unlock(dob);
        }}
      >
        <Crest />
        <h1>For {CONFIG.friendName}</h1>
        <p className="subtitle">A little world is waiting for you.</p>
        <div className="lock">
          <label className="field">
            <LockKeyhole size={18} />
            <input
              aria-label="Enter the password"
              inputMode="numeric"
              type={show ? 'text' : 'password'}
              autoComplete="off"
              placeholder="Enter your password"
              maxLength={8}
              aria-invalid={error}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
            />
            <button
              className="icon"
              type="button"
              aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </label>
          {error && <p role="alert">Wrong password. Please try again.</p>}
          <button type="submit" className="gold">
            Open the story <ArrowRight size={19} />
          </button>
        </div>
      </form>
      <span className="phones">
        <Headphones size={16} />
        Best with headphones
      </span>
    </section>
  );
}
