// Client-only: used inside client forms (no 'use client' here, so it can take callback props).
import { useEffect, useId, useState } from 'react';
import { CATEGORIES, CATEGORY_IDS, DETAIL_MAX, PHOTO_MAX_BYTES } from '../../_lib/reports/labels';
import { CategoryIcon, nowBangkok } from './bits';

/**
 * Shrinks a photo in the browser before it is sent: at most 1600 px, re-drawn on a canvas, which also
 * leaves the EXIF (GPS position) behind. The server re-encodes it again anyway.
 */
async function shrinkPhoto(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')?.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('encode failed');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

/** Depth by the body, which people can judge standing in it, rather than centimetres. */
const DEPTHS = [
  { cm: 10, label: 'ข้อเท้า', hint: '~10 ซม.' },
  { cm: 30, label: 'หน้าแข้ง', hint: '~30 ซม.' },
  { cm: 50, label: 'เข่า', hint: '~50 ซม.' },
  { cm: 80, label: 'เอว', hint: '~80 ซม.' },
];

const legend = 'mb-2 font-semibold text-[15px] text-ink';
const err = 'font-medium text-[14px] text-alert';
const chip =
  'flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[14px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary';
const chipOn = 'border-ink bg-ink text-white';
const chipOff = 'border-line bg-white text-ink hover:border-ink-2';

/**
 * The fields of a risk report, shared by "new report" and "edit report". Text fields are uncontrolled
 * (the parent reads them with FormData); the photo is shrunk here and handed up with `onPhoto`.
 */
export function ReportFields({
  defaults,
  errors = {},
  photo,
  onPhoto,
  existingPhotoUrl,
}: {
  defaults: { category?: string; detail?: string; depth?: string; observedAt?: string };
  errors?: Partial<Record<string, string>>;
  photo: File | null;
  onPhoto: (f: File | null) => void;
  existingPhotoUrl?: string | null;
}) {
  const id = useId();
  const [category, setCategory] = useState<string>(defaults.category ?? '');
  const [depth, setDepth] = useState<string>(defaults.depth ?? '');
  // A new report starts at "now"; an edit (or a form sent back with a time) shows the time it has.
  const [pickTime, setPickTime] = useState(Boolean(defaults.observedAt));
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeOld, setRemoveOld] = useState(false);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function pick(file: File | undefined) {
    setPhotoErr(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoErr('เลือกไฟล์รูปภาพ');
      return;
    }
    setBusy(true);
    try {
      const small = await shrinkPhoto(file);
      if (small.size > PHOTO_MAX_BYTES) setPhotoErr('รูปใหญ่เกินไป ลองรูปอื่น');
      else onPhoto(small);
    } catch {
      setPhotoErr('เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกรูป JPG');
    } finally {
      setBusy(false);
    }
  }

  const photoError = photoErr ?? errors.photo;
  const shownPhoto = preview ?? (existingPhotoUrl && !removeOld ? existingPhotoUrl : null);
  const customDepth = depth && !DEPTHS.some((d) => String(d.cm) === depth);

  return (
    <div className="flex flex-col gap-6">
      <fieldset aria-describedby={errors.category ? `${id}-cat-err` : undefined}>
        <legend className={legend}>เจออะไร</legend>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORY_IDS.map((c) => {
            const on = category === c;
            return (
              <label
                key={c}
                className={`flex min-h-[72px] cursor-pointer flex-col justify-between gap-1.5 rounded-[14px] p-2.5 font-semibold text-[14px] leading-snug has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                  on ? 'border-2' : 'border border-line bg-white hover:border-ink-2'
                }`}
                style={on ? { borderColor: CATEGORIES[c].color, background: `${CATEGORIES[c].color}14` } : undefined}
              >
                <input
                  type="radio"
                  name="category"
                  value={c}
                  checked={on}
                  onChange={() => setCategory(c)}
                  className="sr-only"
                />
                <CategoryIcon category={c} />
                {CATEGORIES[c].short}
              </label>
            );
          })}
        </div>
        {errors.category && (
          <p id={`${id}-cat-err`} className={`${err} mt-2`}>
            {errors.category}
          </p>
        )}
      </fieldset>

      {category === 'flood_repeat' && (
        <fieldset>
          <legend className={legend}>
            น้ำลึกแค่ไหน <span className="font-normal text-ink-2">ไม่บังคับ · แตะอีกครั้งเพื่อยกเลิก</span>
          </legend>
          <input type="hidden" name="depth" value={depth} />
          <div className="flex flex-wrap gap-2">
            {DEPTHS.map((d) => {
              const on = depth === String(d.cm);
              return (
                <button
                  key={d.cm}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDepth(on ? '' : String(d.cm))}
                  className={`${chip} ${on ? chipOn : chipOff}`}
                >
                  <span className="font-semibold">{d.label}</span>
                  <span className={on ? 'text-white/75' : 'text-ink-2'}>{d.hint}</span>
                </button>
              );
            })}
          </div>
          {customDepth && <p className="mt-2 text-[14px] text-ink-2">ตอนนี้บันทึกไว้ {depth} ซม.</p>}
          {errors.depth && <p className={`${err} mt-2`}>{errors.depth}</p>}
        </fieldset>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-detail`} className="font-semibold text-[15px] text-ink">
          เล่าสั้นๆ
        </label>
        <textarea
          id={`${id}-detail`}
          name="detail"
          rows={3}
          maxLength={DETAIL_MAX}
          defaultValue={defaults.detail}
          placeholder="เช่น ฝนตกครึ่งชั่วโมง น้ำขังเต็มปากซอย รถเก๋งผ่านไม่ได้"
          aria-invalid={errors.detail ? true : undefined}
          aria-describedby={`${id}-detail-hint${errors.detail ? ` ${id}-detail-err` : ''}`}
          className={`w-full resize-y rounded-[12px] border bg-white px-3.5 py-3 text-[16px] text-ink leading-relaxed outline-none focus-visible:border-primary ${
            errors.detail ? 'border-alert' : 'border-line'
          }`}
        />
        <p id={`${id}-detail-hint`} className="text-[13px] text-ink-2">
          อย่าใส่ชื่อ เบอร์โทร หรือทะเบียนรถของคนอื่น
        </p>
        {errors.detail && (
          <p id={`${id}-detail-err`} className={err}>
            {errors.detail}
          </p>
        )}
      </div>

      <fieldset>
        <legend className={legend}>เจอเมื่อไหร่</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!pickTime}
            onClick={() => setPickTime(false)}
            className={`${chip} ${!pickTime ? chipOn : chipOff}`}
          >
            ตอนนี้
          </button>
          <button
            type="button"
            aria-pressed={pickTime}
            onClick={() => setPickTime(true)}
            className={`${chip} ${pickTime ? chipOn : chipOff}`}
          >
            เลือกวันเวลา
          </button>
        </div>
        {pickTime ? (
          <input
            name="observedAt"
            type="datetime-local"
            aria-label="วันและเวลาที่พบ"
            defaultValue={defaults.observedAt ?? nowBangkok()}
            max={nowBangkok()}
            aria-invalid={errors.observedAt ? true : undefined}
            className={`mt-2 min-h-12 w-full rounded-[12px] border bg-white px-3.5 text-[16px] text-ink outline-none focus-visible:border-primary ${
              errors.observedAt ? 'border-alert' : 'border-line'
            }`}
          />
        ) : (
          <input type="hidden" name="observedAt" value={nowBangkok()} />
        )}
        {errors.observedAt && <p className={`${err} mt-2`}>{errors.observedAt}</p>}
      </fieldset>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3.5 rounded-[14px] border-[#C9BFAE] border-[1.5px] border-dashed bg-white p-3">
          {shownPhoto ? (
            // biome-ignore lint/performance/noImgElement: a local preview (blob URL) or a private photo, not for next/image
            <img src={shownPhoto} alt="รูปที่จะแนบ" className="size-14 flex-none rounded-[10px] object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-14 flex-none items-center justify-center rounded-[10px] bg-paper"
            >
              <svg
                aria-hidden="true"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#5A534A"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 8h3l2-3h6l2 3h3v11H4ZM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
              </svg>
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-x-3">
              <label className="cursor-pointer font-semibold text-[15px] text-primary has-[:focus-visible]:underline">
                {busy ? 'กำลังย่อรูป…' : shownPhoto ? 'เปลี่ยนรูป' : 'ถ่ายหรือเลือกรูป'}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    void pick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {photo && (
                <button
                  type="button"
                  onClick={() => onPhoto(null)}
                  className="cursor-pointer font-semibold text-[15px] text-ink-2 hover:text-ink"
                >
                  เอาออก
                </button>
              )}
              {existingPhotoUrl && !photo && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[14px] text-ink-2">
                  <input
                    type="checkbox"
                    name="removePhoto"
                    checked={removeOld}
                    onChange={(e) => setRemoveOld(e.target.checked)}
                    className="size-4"
                  />
                  ลบรูปเดิม
                </label>
              )}
            </div>
            <p className="text-[13px] text-ink-2 leading-snug">
              ไม่บังคับ · เราลบพิกัดในรูปออก และให้เห็นเฉพาะทีมผู้ตรวจ ระวังอย่าให้เห็นหน้าคนหรือทะเบียนรถชัดๆ
            </p>
          </div>
        </div>
        {photoError && (
          <p role="alert" className={err}>
            {photoError}
          </p>
        )}
      </div>
    </div>
  );
}
