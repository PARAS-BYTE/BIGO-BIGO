import { useEffect, useState } from 'react';

const messageLines = [
  'I love you,',
  'ya, you.',
  'I used to love you.',
  'Ya, I really used to love you,',
  'but neither of us was able to tell you.',
];

export default function App() {
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [visibleLines, setVisibleLines] = useState(0);

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (secondsLeft !== 0 || visibleLines >= messageLines.length) return;
    const reveal = window.setTimeout(() => setVisibleLines((count) => count + 1), 1800);
    return () => window.clearTimeout(reveal);
  }, [secondsLeft, visibleLines]);

  return (
    <main className="love-page">
      {secondsLeft > 0 ? (
        <p className="love-countdown" role="timer" aria-label={`${secondsLeft} seconds`}>
          {secondsLeft}
        </p>
      ) : (
        <div className="love-message" aria-live="polite">
          {messageLines.slice(0, visibleLines).map((line, index) => (
            <p className="love-line" key={line} style={{ animationDelay: `${index * 80}ms` }}>
              {line}
            </p>
          ))}
        </div>
      )}
    </main>
  );
}
