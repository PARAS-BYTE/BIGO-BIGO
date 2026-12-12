import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { CONFIG } from '../config';
export function Portrait({ name = CONFIG.friendName }: { name?: string }) {
  return <img className="portrait" src={'/people/' + name.toLowerCase() + '.PNG'} alt={name} />;
}
export function Avatar() {
  return (
    <span className="avatar">
      <img src="/avatar.webp" alt={CONFIG.friendName + '’s illustrated avatar'} />
    </span>
  );
}
export function Guide({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      className="guide"
      aria-label={typeof children === 'string' ? children : undefined}
      onClick={onClick}
    >
      <Avatar />
      <span>{children}</span>
      <ArrowRight size={17} />
    </button>
  );
}
export function Dialog({
  close,
  children,
  label,
  kind = '',
}: {
  close: () => void;
  children: ReactNode;
  label: string;
  kind?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={label}
      className={kind}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <article>
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </article>
    </dialog>
  );
}
export function Crest() {
  return (
    <svg className="crest" viewBox="0 0 260 80" aria-hidden="true" fill="none" stroke="currentColor">
      <defs>
        <path id="star" d="M0 -11 Q1 0 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 0 0 -11" fill="currentColor" />
        <g id="arm">
          <path d="M4 46H72 M87 46H96" strokeWidth=".75" />
          <path d="M75 46l5 -3 5 3 -5 3z" />
          <circle cx="99" cy="46" r="1" />
        </g>
      </defs>
      <use href="#arm" />
      <use href="#arm" transform="translate(260 0) scale(-1 1)" />
      <path d="M131 14a26 26 0 1 0 23 39A24.6 24.6 0 0 1 131 14Z" fill="currentColor" stroke="none" />
      <use href="#star" x="141" y="34" />
      <use href="#star" transform="translate(154 16) scale(.46)" />
      <use href="#star" transform="translate(105 21) scale(.36)" />
      <circle cx="123" cy="7" r="1.3" fill="currentColor" />
      <circle cx="158" cy="40" r="1.1" />
    </svg>
  );
}
