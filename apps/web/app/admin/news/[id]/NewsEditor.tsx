'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { hazardLook } from '../../../_home/content';
import type { NewsState } from '../../../_lib/admin/news';
import { deleteDraft, type NewsIntent, saveNews, uploadCover } from '../../../_lib/admin/news-actions';
import { type NewsFields, newsChecks, SUMMARY_MAX, UPLOADED } from '../../../_lib/admin/news-check';
import { plainText } from '../../../_lib/article';
import { type Photo, photoBySrc, photos } from '../../../_lib/photos';
import { card, chip, dangerBtn, input, primaryBtn, quietBtn, TONE } from '../../ui';

const AUTOSAVE_MS = 1500;
const LICENCES = [
  'CC BY 4.0',
  'CC BY-SA 4.0',
  'CC0',
  'Public domain',
  'ได้รับอนุญาตจากเจ้าของภาพ',
  'ภาพของทีมจำลองภัย',
  'ภาพสร้างด้วย AI',
];
const STATE: Record<NewsState, { label: string; tone: string }> = {
  draft: { label: 'ฉบับร่าง', tone: TONE.grey },
  scheduled: { label: 'ตั้งเวลาไว้', tone: TONE.blue },
  published: { label: 'เผยแพร่แล้ว', tone: TONE.green },
  hidden: { label: 'ซ่อนอยู่', tone: TONE.red },
};
/** What each toolbar button puts around the selected words (the markup of _lib/article.ts). */
const TOOLS: { label: string; before: string; after?: string; sample: string; block?: boolean }[] = [
  { label: 'หัวข้อย่อย', before: '## ', sample: 'หัวข้อ', block: true },
  { label: 'รายการ', before: '- ', sample: 'ข้อแรก', block: true },
  { label: 'ประเด็น', before: '==', after: '|ป้ายสั้น==', sample: 'ประเด็นสำคัญ' },
  { label: 'ตัวเลข', before: '^^', after: '^^', sample: '10 เมตร' },
  { label: 'สิ่งที่ต้องทำ', before: '++', after: '++', sample: 'ย้ายของขึ้นที่สูง' },
  { label: 'ลิงก์', before: '[', after: '](https://)', sample: 'ข้อความลิงก์' },
  { label: 'ข้อมูลโดยย่อ', before: ': ', after: ' = ค่า', sample: 'เวลา', block: true },
];

/** "2026-12-04T18:30" in Bangkok, as a datetime-local field wants it. */
const localInput = (d: Date) => d.toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16).replace(' ', 'T');

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold text-[15px]">
          {label}
        </label>
        {hint && <span className="text-[13px] text-ink-2">{hint}</span>}
      </div>
      {children(id)}
    </div>
  );
}

/** The credited photos that come with the site; picking one closes the dialog. */
function PhotoPicker({
  open,
  onPick,
  onClose,
}: {
  open: boolean;
  onPick: (id: string, p: Photo) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="เลือกรูปจากคลัง"
      className="m-auto h-[min(80dvh,760px)] w-[min(94vw,960px)] rounded-2xl bg-surface p-0 text-ink backdrop:bg-black/50"
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-line border-b px-5 py-3">
            <h2 className="font-semibold text-[19px]">เลือกรูปจากคลัง</h2>
            <button type="button" onClick={onClose} className={quietBtn}>
              ปิด
            </button>
          </div>
          <ul className="grid grid-cols-2 gap-3 overflow-y-auto p-5 md:grid-cols-4">
            {Object.entries<Photo>(photos).map(([id, p]) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onPick(id, p)}
                  className="flex w-full cursor-pointer flex-col gap-1 text-left text-[13px]"
                >
                  <span className="relative block aspect-[3/2] w-full overflow-hidden rounded-[10px] bg-paper">
                    <Image src={p.src} alt="" fill sizes="230px" className="object-cover" />
                  </span>
                  <span className="font-semibold">{p.caption}</span>
                  <span className="text-ink-2">
                    {p.author} · {p.license}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </dialog>
  );
}

/**
 * The story editor. Drafts (and hidden stories) save themselves a moment after the last change;
 * stories the public can see change only when someone presses the button.
 */
export function NewsEditor({
  id,
  base,
  state,
  publishedAt,
  seen,
  initial,
}: {
  id: string;
  base: number;
  state: NewsState;
  publishedAt: string | null;
  /** The public may have opened it, so its address is fixed. */
  seen: boolean;
  initial: NewsFields;
}) {
  const router = useRouter();
  const uid = useId();
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [picker, setPicker] = useState<'cover' | 'body' | null>(null);
  const [later, setLater] = useState(state === 'scheduled');
  const [at, setAt] = useState(state === 'scheduled' && publishedAt ? localInput(new Date(publishedAt)) : '');
  const [sure, setSure] = useState(false);
  const body = useRef<HTMLTextAreaElement>(null);
  const baseRef = useRef(base);
  // Saves run one after another, so each knows when the one before it was written.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(f);
  latest.current = f;

  const set = (patch: Partial<NewsFields>) => {
    setF((x) => ({ ...x, ...patch }));
    setDirty(true);
  };

  const save = useCallback(
    (intent: NewsIntent, time?: string) => {
      const run = async () => {
        const sent = latest.current;
        setBusy(true);
        try {
          const r = await saveNews(id, baseRef.current, sent, intent, time);
          if (r.base) baseRef.current = r.base;
          if (r.ok && latest.current === sent) setDirty(false);
          setMsg(r);
          return Boolean(r.ok);
        } catch {
          setMsg({ error: 'บันทึกไม่ได้ ตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่' });
          return false;
        } finally {
          setBusy(false);
        }
      };
      const next = queue.current.then(run);
      queue.current = next;
      return next;
    },
    [id],
  );

  const auto = state === 'draft' || state === 'hidden';
  // biome-ignore lint/correctness/useExhaustiveDependencies: every change of `f` restarts the wait
  useEffect(() => {
    if (!auto || !dirty) return;
    const t = setTimeout(() => save('save'), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [f, auto, dirty, save]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const act = async (intent: NewsIntent, time?: string) => {
    if (await save(intent, time)) router.refresh();
  };

  /** Puts markup around the selected words; block markup starts its own paragraph. */
  const insert = (before: string, after: string, sample: string, block = false) => {
    const el = body.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const picked = value.slice(a, b) || sample;
    const lead = block && a > 0 && !value.slice(0, a).endsWith('\n\n') ? (value[a - 1] === '\n' ? '\n' : '\n\n') : '';
    const tail = block && b < value.length && !value.slice(b).startsWith('\n') ? '\n\n' : '';
    set({ body: value.slice(0, a) + lead + before + picked + after + tail + value.slice(b) });
    const start = a + lead.length + before.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + picked.length);
    });
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.set('file', file);
    const r = await uploadCover(fd).catch(() => ({ url: undefined, error: 'ส่งรูปไม่ได้ ลองรูปที่เล็กกว่า 4 MB' }));
    setBusy(false);
    if (r.url) set({ coverUrl: r.url, coverCredit: '' });
    else setMsg({ error: r.error });
  };

  const checks = newsChecks(f);
  const ready = checks.every((c) => c.ok);
  const summaryLen = plainText(f.summary).trim().length;
  const photo = photoBySrc(f.coverUrl || null);
  const [author = '', licence = ''] = f.coverCredit.split(' · ');
  const live = state === 'published' || state === 'scheduled';

  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-col gap-1">
        <Link href="/admin/news" className="w-fit font-semibold text-[14px]">
          ‹ ข่าวทั้งหมด
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-bold text-[30px]">{initial.title ? 'แก้ไขข่าว' : 'เขียนข่าว'}</h1>
          <span className={`${chip} ${STATE[state].tone}`}>{STATE[state].label}</span>
          <span role="status" className="text-[14px] text-ink-2">
            {busy ? 'กำลังบันทึก…' : dirty ? 'มีส่วนที่ยังไม่บันทึก' : (msg.ok ?? '')}
          </span>
        </div>
      </div>
      {msg.error && (
        <p role="alert" className="rounded-[12px] bg-alert-tint px-4 py-3 font-medium text-[#9A2B16] text-[15px]">
          {msg.error}
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className={`flex flex-col gap-5 p-4 md:p-6 ${card}`}>
          <Row label="หัวข้อ">
            {(i) => (
              <input
                id={i}
                value={f.title}
                maxLength={200}
                onChange={(e) => set({ title: e.target.value })}
                className={`${input} font-semibold text-[19px]`}
              />
            )}
          </Row>
          <Row
            label="สรุป"
            hint={
              <span className={summaryLen > SUMMARY_MAX ? 'font-semibold text-alert' : ''}>
                {summaryLen}/{SUMMARY_MAX}
              </span>
            }
          >
            {(i) => (
              <textarea
                id={i}
                rows={3}
                value={f.summary}
                maxLength={500}
                onChange={(e) => set({ summary: e.target.value })}
                className={input}
              />
            )}
          </Row>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${uid}-body`} className="font-semibold text-[15px]">
              เนื้อข่าว
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TOOLS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => insert(t.before, t.after ?? '', t.sample, t.block)}
                  className="min-h-9 cursor-pointer rounded-[9px] border border-line bg-white px-2.5 text-[13.5px] hover:bg-paper"
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPicker('body')}
                className="min-h-9 cursor-pointer rounded-[9px] border border-line bg-white px-2.5 text-[13.5px] hover:bg-paper"
              >
                รูป
              </button>
            </div>
            <textarea
              id={`${uid}-body`}
              ref={body}
              rows={18}
              value={f.body}
              onChange={(e) => set({ body: e.target.value })}
              className={`${input} leading-[1.8]`}
            />
            <p className="text-[13px] text-ink-2">
              เว้นบรรทัดว่างเพื่อขึ้นย่อหน้าใหม่ เลือกคำแล้วกดปุ่มด้านบนเพื่อเน้น ดูผลจริงได้ที่ “ดูหน้าจริง”
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold text-[15px]">ภัยที่เกี่ยวข้อง</legend>
            <div className="flex flex-wrap gap-1.5">
              {[['', 'ไม่ระบุ'] as const, ...Object.entries(hazardLook).map(([k, v]) => [k, v.kind] as const)].map(
                ([k, label]) => (
                  <label
                    key={k}
                    className="flex min-h-9 cursor-pointer items-center rounded-full border border-line bg-white px-3 text-[14px] has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-primary has-focus-visible:outline-offset-2"
                  >
                    <input
                      type="radio"
                      name="hazard"
                      checked={f.hazard === k}
                      onChange={() => set({ hazard: k })}
                      className="sr-only"
                    />
                    {label}
                  </label>
                ),
              )}
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <Row label="ที่มา">
              {(i) => (
                <input
                  id={i}
                  value={f.sourceName}
                  maxLength={100}
                  placeholder="เช่น กรมอุตุนิยมวิทยา"
                  onChange={(e) => set({ sourceName: e.target.value })}
                  className={input}
                />
              )}
            </Row>
            <Row label="ลิงก์ที่มา" hint="ไม่บังคับ">
              {(i) => (
                <input
                  id={i}
                  type="url"
                  value={f.sourceUrl}
                  placeholder="https://"
                  onChange={(e) => set({ sourceUrl: e.target.value })}
                  className={input}
                />
              )}
            </Row>
          </div>
          <Row label="ที่อยู่หน้าเว็บ" hint={seen ? 'เผยแพร่แล้ว เปลี่ยนไม่ได้' : 'a-z 0-9 และ -'}>
            {(i) => (
              <div className="flex items-center gap-2">
                <span className="text-[14px] text-ink-2">/news/</span>
                <input
                  id={i}
                  value={f.slug}
                  readOnly={seen}
                  maxLength={80}
                  onChange={(e) => set({ slug: e.target.value.toLowerCase() })}
                  className={`${input} font-mono read-only:bg-paper`}
                />
              </div>
            )}
          </Row>

          <section aria-labelledby={`${uid}-cover`} className="flex flex-col gap-3">
            <h2 id={`${uid}-cover`} className="font-semibold text-[15px]">
              รูปปก
            </h2>
            <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
              <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden rounded-[12px] border border-line bg-paper text-[14px] text-ink-2">
                {f.coverUrl ? (
                  <Image src={f.coverUrl} alt="รูปปกที่เลือก" fill sizes="260px" className="object-cover" />
                ) : (
                  'ยังไม่มีรูป'
                )}
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setPicker('cover')} className={quietBtn}>
                    เลือกจากคลัง
                  </button>
                  <label className={`${quietBtn} has-focus-visible:outline-2 has-focus-visible:outline-primary`}>
                    อัปโหลดรูป
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        upload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {f.coverUrl && (
                    <button type="button" onClick={() => set({ coverUrl: '', coverCredit: '' })} className={quietBtn}>
                      เอารูปออก
                    </button>
                  )}
                </div>
                {photo && (
                  <p className="text-[14px] text-ink-2">
                    เครดิตใส่ให้อัตโนมัติ: {photo.author} · {photo.license}
                  </p>
                )}
                {f.coverUrl && !photo && UPLOADED.test(f.coverUrl) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Row label="ผู้ถ่ายหรือเจ้าของภาพ">
                      {(i) => (
                        <input
                          id={i}
                          value={author}
                          maxLength={100}
                          onChange={(e) => set({ coverCredit: `${e.target.value.replaceAll('·', '')} · ${licence}` })}
                          className={input}
                        />
                      )}
                    </Row>
                    <Row label="สัญญาอนุญาต">
                      {(i) => (
                        <select
                          id={i}
                          value={licence}
                          onChange={(e) => set({ coverCredit: `${author} · ${e.target.value}` })}
                          className={input}
                        >
                          <option value="">เลือก</option>
                          {LICENCES.map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </select>
                      )}
                    </Row>
                  </div>
                )}
                {f.coverUrl && !photo && !UPLOADED.test(f.coverUrl) && (
                  <Row label="เครดิตรูป">
                    {(i) => (
                      <input
                        id={i}
                        value={f.coverCredit}
                        maxLength={200}
                        onChange={(e) => set({ coverCredit: e.target.value })}
                        className={input}
                      />
                    )}
                  </Row>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside aria-label="เผยแพร่" className="flex flex-col gap-4 xl:sticky xl:top-5">
          <section className={`flex flex-col gap-3.5 p-4.5 ${card}`}>
            <h2 className="font-semibold text-[17px]">ตรวจก่อนเผยแพร่</h2>
            <ul className="flex flex-col gap-1.5 text-[14.5px]">
              {checks.map((c) => (
                <li key={c.label} className="flex gap-2.5">
                  <span aria-hidden="true" className={`font-bold ${c.ok ? 'text-[#1E5A2E]' : 'text-[#9A2B16]'}`}>
                    {c.ok ? '✓' : '✕'}
                  </span>
                  <span>
                    {c.label}
                    <span className="sr-only">{c.ok ? ' ผ่าน' : ' ยังไม่ผ่าน'}</span>
                  </span>
                </li>
              ))}
            </ul>
            {!seen && (
              <fieldset className="flex flex-col gap-2 border-line border-t pt-3.5 text-[14.5px]">
                <legend className="sr-only">เวลาเผยแพร่</legend>
                <label className="flex min-h-8 cursor-pointer items-center gap-2.5">
                  <input
                    type="radio"
                    name="when"
                    checked={!later}
                    onChange={() => setLater(false)}
                    className="size-4.5 accent-[var(--color-primary)]"
                  />
                  เผยแพร่ทันที
                </label>
                <label className="flex min-h-8 cursor-pointer items-center gap-2.5">
                  <input
                    type="radio"
                    name="when"
                    checked={later}
                    onChange={() => setLater(true)}
                    className="size-4.5 accent-[var(--color-primary)]"
                  />
                  ตั้งเวลา
                </label>
                {later && (
                  <input
                    type="datetime-local"
                    aria-label="วันและเวลาเผยแพร่ (เวลาไทย)"
                    value={at}
                    onChange={(e) => setAt(e.target.value)}
                    className={input}
                  />
                )}
              </fieldset>
            )}
            <div className="flex flex-col gap-2">
              {state === 'published' ? (
                <button type="button" disabled={!ready || busy} onClick={() => act('save')} className={primaryBtn}>
                  บันทึกและอัปเดตหน้าเว็บ
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!ready || busy || (later && !seen && !at)}
                  onClick={() => (later && !seen ? act('schedule', at) : act('publish'))}
                  className={primaryBtn}
                >
                  {later && !seen ? 'ตั้งเวลาเผยแพร่' : state === 'hidden' ? 'เผยแพร่อีกครั้ง' : 'เผยแพร่'}
                </button>
              )}
              {auto && (
                <button type="button" disabled={busy} onClick={() => act('save')} className={quietBtn}>
                  {state === 'draft' ? 'บันทึกร่าง' : 'บันทึก'}
                </button>
              )}
              <a
                href={state === 'published' ? `/news/${initial.slug}` : `/news/preview/${id}`}
                target="_blank"
                rel="noopener"
                className={quietBtn}
              >
                ดูหน้าจริง
              </a>
              {live && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act(state === 'published' ? 'hide' : 'draft')}
                  className={dangerBtn}
                >
                  {state === 'published' ? 'ซ่อนจากหน้าเว็บ' : 'ยกเลิกการตั้งเวลา'}
                </button>
              )}
              {state === 'draft' &&
                (sure ? (
                  <div className="flex flex-col gap-2 rounded-[12px] bg-alert-tint p-3 text-[14px]">
                    ลบแล้วกู้คืนไม่ได้
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await queue.current;
                          setDirty(false);
                          const r = await deleteDraft(id);
                          if (r?.error) setMsg(r);
                        }}
                        className={dangerBtn}
                      >
                        ลบเลย
                      </button>
                      <button type="button" onClick={() => setSure(false)} className={quietBtn}>
                        ไม่ลบ
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setSure(true)} className={dangerBtn}>
                    ลบฉบับร่าง
                  </button>
                ))}
            </div>
          </section>

          <section aria-label="ตัวอย่างการ์ดข่าว" className={`overflow-hidden ${card}`}>
            <div className="relative aspect-[16/9] bg-paper">
              {f.coverUrl && <Image src={f.coverUrl} alt="" fill sizes="360px" className="object-cover" />}
            </div>
            <div className="flex flex-col gap-1.5 p-4">
              <p className="font-semibold text-[13px] text-ink-2">{hazardLook[f.hazard]?.kind ?? 'เรื่องอื่นๆ'}</p>
              <p className="font-semibold text-[18px] leading-snug">{f.title || 'หัวข้อข่าว'}</p>
              <p className="text-[15px] text-ink-body">{plainText(f.summary) || 'สรุปสั้นๆ ที่ผู้อ่านเห็นบนการ์ด'}</p>
            </div>
          </section>
        </aside>
      </div>

      <PhotoPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={(name, p) => {
          if (picker === 'cover') set({ coverUrl: p.src, coverCredit: `${p.author} · ${p.license}` });
          else insert('![', ']', name, true);
          setPicker(null);
        }}
      />
    </div>
  );
}
