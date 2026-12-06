/* Used only inside client components, so it needs no "use client" of its own. */
import { useState } from 'react';

/**
 * A 6-digit room code shown as six boxes (3 + 3, like the big screen). One real input lies over the
 * boxes, so typing, pasting, the phone's number pad and screen readers all work as usual.
 */
export function CodeBoxes({
  id,
  value,
  onChange,
  tone,
  bad = false,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  tone: 'dark' | 'light';
  bad?: boolean;
  describedBy?: string;
}) {
  const [focus, setFocus] = useState(false);
  const box =
    'flex h-[60px] w-[46px] items-center justify-center rounded-[10px] border-[3px] font-mono font-semibold text-[30px] text-ink sm:h-[72px] sm:w-[58px] sm:rounded-xl sm:text-[36px]';
  const look = (i: number) => {
    const d = value[i];
    const active = focus && i === Math.min(value.length, 5) && value.length < 6;
    if (bad) return 'border-alert bg-surface';
    if (active) return 'border-accent bg-surface shadow-[0_0_0_4px_rgba(232,155,45,.35)]';
    if (d) return tone === 'dark' ? 'border-surface bg-surface' : 'border-ink bg-surface';
    return tone === 'dark' ? 'border-[#5d7186] bg-[#2c3d50]' : 'border-[#b5a993] border-dashed bg-surface-muted';
  };
  return (
    <div className="relative flex w-fit items-center gap-1.5 sm:gap-2">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="contents">
          <span aria-hidden="true" className={`${box} ${look(i)}`}>
            {value[i] ?? ''}
          </span>
          {i === 2 && (
            <span
              aria-hidden="true"
              className={`h-[3px] w-2.5 rounded-sm sm:h-1 sm:w-3.5 ${tone === 'dark' ? 'bg-[#5d7186]' : 'bg-[#b5a993]'}`}
            />
          )}
        </span>
      ))}
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={value}
        aria-invalid={bad || undefined}
        aria-describedby={describedBy}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
      />
    </div>
  );
}
