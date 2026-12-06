'use client';

import { useEffect, useRef, useState } from 'react';
import type { Hl } from '../flood/_game/highlight';
import { displayFont } from '../flood/HighlightReel';

/** The best format this browser can record a canvas in: MP4 where it can, otherwise WebM. */
function pickFormat() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(type)) return { type, ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' };
  }
  return null;
}

type State = 'making' | 'ready' | 'cannot';

/**
 * On the phone of the player whose save was the highlight: the phone draws the same 3D reel itself,
 * records it into a vertical video, and offers to save it. Nothing is uploaded anywhere.
 * Follows PhoneHighlightSave in the design.
 */
export function HighlightSave({ hl, onDone }: { hl: Hl; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>('making');
  const [clip, setClip] = useState<{ url: string; file: File } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState('');
  const hlRef = useRef(hl);
  hlRef.current = hl;
  const key = `${hl.pid}:${hl.id}`;

  // The object URL lives as long as the clip it points at.
  useEffect(() => () => (clip ? URL.revokeObjectURL(clip.url) : undefined), [clip]);

  useEffect(() => {
    if (!key) return;
    let raf = 0;
    let gone = false;
    let cleanup = () => {};
    import('../flood/_game/reel')
      .then(({ Reel, REEL_SECONDS }) => {
        if (gone || !box.current) return;
        const reel = new Reel(hlRef.current, { width: 540, height: 960, font: displayFont() });
        const cv = reel.canvas;
        cv.className = 'h-full w-full object-cover';
        box.current.replaceChildren(cv);
        const fmt = pickFormat();
        let rec: MediaRecorder | null = null;
        const chunks: Blob[] = [];
        if (fmt && typeof cv.captureStream === 'function') {
          try {
            rec = new MediaRecorder(cv.captureStream(30), { mimeType: fmt.type, videoBitsPerSecond: 2_500_000 });
            rec.ondataavailable = (e) => {
              if (e.data.size) chunks.push(e.data);
            };
            rec.onstop = () => {
              if (gone) return;
              const base = fmt.type.split(';')[0] as string;
              const blob = new Blob(chunks, { type: base });
              setClip({
                url: URL.createObjectURL(blob),
                file: new File([blob], `namma-highlight.${fmt.ext}`, { type: base }),
              });
              setState('ready');
            };
            rec.start(250);
          } catch {
            rec = null;
          }
        }
        if (!rec) setState('cannot');
        const start = performance.now();
        const frame = (now: number) => {
          const t = (now - start) / 1000;
          reel.draw(Math.min(t, REEL_SECONDS));
          if (t >= REEL_SECONDS + 0.2) {
            if (rec?.state === 'recording') rec.stop();
            // Leave the last shot on the preview instead of the fade to black.
            reel.draw(REEL_SECONDS - 1.2);
            return;
          }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        cleanup = () => {
          if (rec?.state === 'recording') rec.stop();
          reel.dispose();
        };
      })
      .catch(() => setState('cannot'));
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      cleanup();
    };
  }, [key]);

  const save = async () => {
    if (!clip) return;
    setNote('');
    try {
      if (navigator.canShare?.({ files: [clip.file] })) {
        await navigator.share({ files: [clip.file], title: 'ไฮไลต์จากเกมน้ำมา!' });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = clip.url;
    a.download = clip.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNote('บันทึกแล้ว ดูได้ในโฟลเดอร์ดาวน์โหลด');
  };

  const line = [
    hl.late ? 'ทันรถก่อนออก' : hl.air ? 'ชูตกลางอากาศ' : 'โยนสวย',
    hl.bull ? 'ลงกลางที่นอน' : 'ขึ้นรถพอดี',
    'คุณยายรอดแล้ว',
  ].join(' ');
  const ext = clip?.file.name.split('.').pop()?.toUpperCase() ?? 'MP4';

  return (
    <main className="flex min-h-dvh flex-col gap-[18px] bg-ink px-[22px] py-[26px] text-[#fbf8f2]">
      <div className="flex flex-col gap-2">
        <span className="-rotate-3 self-start rounded-[10px] border-[3px] border-[#fbf8f2] bg-[#f2c230] px-3 py-0.5 font-display text-base font-bold text-ink">
          ไฮไลต์!
        </span>
        <h1 className="font-display text-3xl leading-tight font-bold">ช็อตของคุณขึ้นจอใหญ่</h1>
        <p className="text-base text-[#c9c0b2]">{line}</p>
      </div>

      <div
        className="relative mx-auto aspect-[9/16] h-[min(420px,50dvh)] overflow-hidden rounded-2xl border-[3px] bg-[#9cc0dc]"
        style={{ borderColor: hl.color }}
      >
        <div ref={box} className={`absolute inset-0 ${clip && playing ? 'hidden' : ''}`} />
        {clip && (
          <video
            ref={video}
            src={clip.url}
            playsInline
            muted
            onPlay={() => setPlaying(true)}
            onEnded={() => setPlaying(false)}
            onPause={() => setPlaying(false)}
            className={`absolute inset-0 h-full w-full object-cover ${playing ? '' : 'hidden'}`}
          />
        )}
        {clip && !playing && (
          <button
            type="button"
            aria-label="เล่นวิดีโอไฮไลต์"
            onClick={() => video.current?.play()}
            className="absolute top-3.5 left-3.5 grid size-[52px] cursor-pointer place-items-center rounded-full border-[3px] border-ink bg-[#fbf8f2]"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 3 L17 10 L5 17 Z" fill="#1d1b18" />
            </svg>
          </button>
        )}
        {state === 'making' && (
          <span
            role="status"
            className="absolute top-3.5 right-3 rounded-lg bg-ink px-2.5 py-0.5 text-sm motion-safe:animate-pulse"
          >
            กำลังสร้างวิดีโอ…
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        {state !== 'cannot' && (
          <button
            type="button"
            disabled={state !== 'ready'}
            onClick={save}
            className="flex h-[60px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#fbf8f2] bg-[#3ecf8e] font-display text-[21px] font-bold text-ink disabled:cursor-wait disabled:opacity-60"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#1d1b18"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3 V15 M6 10 L12 16 L18 10 M4 20 H20" />
            </svg>
            {state === 'ready' ? 'บันทึกวิดีโอ' : 'รอสักครู่…'}
          </button>
        )}
        <button
          type="button"
          onClick={onDone}
          className="h-[52px] cursor-pointer rounded-2xl border-[3px] border-[#6f6a62] font-display text-lg font-semibold"
        >
          ไม่เป็นไร ไปดูผลของฉัน
        </button>
        <p className="text-center text-[13px] leading-normal text-[#a8a196]" aria-live="polite">
          {note ||
            (state === 'cannot'
              ? 'เบราว์เซอร์นี้อัดวิดีโอไม่ได้ ดูไฮไลต์บนจอใหญ่ได้เลย'
              : `วิดีโอ ${ext} แนวตั้ง ราว 9 วิ สร้างบนมือถือนี้เอง ไม่อัปโหลดไปที่ไหน`)}
        </p>
      </div>
    </main>
  );
}
