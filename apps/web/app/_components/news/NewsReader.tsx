'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { MarkKind } from '../../_lib/article';
import { MARK_SWATCH } from './Marked';

const MODES = [
  ['all', 'อ่านเต็ม'],
  ['focus', 'จับประเด็น'],
  ['off', 'ปิดไฮไลต์'],
] as const;
const KINDS: [MarkKind, string][] = [
  ['k', 'ประเด็น'],
  ['n', 'ตัวเลข'],
  ['d', 'สิ่งที่ต้องทำ'],
];
const SIZES = [17, 19, 22, 25];

const btn =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#C9BDA9] bg-surface px-4 font-semibold text-[16px] text-ink-body hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface disabled:cursor-default disabled:opacity-50';

/** The reading tools above an article: highlight mode, which highlights show, and text size. */
export function NewsReader({
  hasMarks,
  aside,
  children,
}: {
  hasMarks: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('all');
  const [hidden, setHidden] = useState<MarkKind[]>([]);
  const [size, setSize] = useState(1);

  // The marker pen runs over each highlight as it is scrolled to.
  const read = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const marks = read.current?.querySelectorAll<HTMLElement>('.jlp-mark') ?? [];
    const seen = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          seen.unobserve(target);
          target.removeAttribute('data-pen');
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    );
    for (const m of marks) {
      if (m.getBoundingClientRect().top < window.innerHeight) continue;
      m.dataset.pen = 'off';
      seen.observe(m);
    }
    return () => seen.disconnect();
  }, []);

  return (
    <>
      <section aria-label="เครื่องมืออ่าน" className="border-line border-b bg-paper">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-x-9 gap-y-3 px-4 py-4 md:px-8 xl:px-12">
          {hasMarks && (
            <>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">วิธีอ่าน</legend>
                {MODES.map(([id, label]) => (
                  <button key={id} type="button" className={btn} aria-pressed={mode === id} onClick={() => setMode(id)}>
                    {label}
                  </button>
                ))}
              </fieldset>
              <fieldset className="flex flex-wrap gap-2" disabled={mode === 'off'}>
                <legend className="sr-only">ไฮไลต์ที่แสดง</legend>
                {KINDS.map(([id, label]) => {
                  const on = !hidden.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={btn}
                      aria-pressed={on}
                      disabled={mode === 'off'}
                      onClick={() => setHidden(on ? [...hidden, id] : hidden.filter((h) => h !== id))}
                    >
                      <span
                        aria-hidden="true"
                        className="size-4 rounded-[3px]"
                        style={{ background: MARK_SWATCH[id] }}
                      />
                      {label}
                    </button>
                  );
                })}
              </fieldset>
            </>
          )}
          <fieldset className="flex gap-2">
            <legend className="sr-only">ขนาดตัวอักษร</legend>
            <button
              type="button"
              className={btn}
              aria-label="ตัวอักษรเล็กลง"
              disabled={size === 0}
              onClick={() => setSize(size - 1)}
            >
              ก−
            </button>
            <button
              type="button"
              className={`${btn} text-[20px]`}
              aria-label="ตัวอักษรใหญ่ขึ้น"
              disabled={size === SIZES.length - 1}
              onClick={() => setSize(size + 1)}
            >
              ก+
            </button>
          </fieldset>
        </div>
      </section>
      <div
        className={`mx-auto grid w-full gap-x-18 gap-y-10 px-4 py-10 md:px-8 md:py-14 ${aside ? 'max-w-[1344px] justify-between lg:grid-cols-[minmax(0,740px)_minmax(0,340px)]' : 'max-w-[804px]'}`}
      >
        {aside && <aside className="lg:sticky lg:top-36 lg:col-start-2 lg:row-start-1 lg:self-start">{aside}</aside>}
        <div
          ref={read}
          className="jlp-read min-w-0 lg:col-start-1 lg:row-start-1"
          data-mode={mode}
          data-hide={hidden.join(' ')}
          style={{ fontSize: SIZES[size] }}
        >
          {children}
        </div>
      </div>
    </>
  );
}
