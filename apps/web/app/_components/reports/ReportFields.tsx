// Client-only: used inside client forms (no 'use client' here, so it can take callback props).
import { useEffect, useId, useState } from 'react';
import { CATEGORY_IDS, type Category, DETAIL_MAX, PHOTO_MAX_BYTES } from '../../_lib/reports/labels';
import { nowBangkok } from './bits';
import { NamedStamp, stampBtn, stampGrid, TapedPhoto } from './letter';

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

const legend = 'mb-3 font-semibold text-ink';
const err = 'font-medium text-[14px] text-alert';
const chip =
  'flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[15px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary';
const chipOn = 'border-ink bg-ink text-white';
const chipOff = 'border-[#B8AB96] bg-white text-ink hover:border-ink-2';

/** After the server said no: bring the first message into view, since the letter is longer than the screen. */
export function showFirstError(form: HTMLElement | null) {
  form?.querySelector('[data-error], [role="alert"]')?.scrollIntoView({ block: 'center' });
}

/**
 * The fields of a risk report, shared by "new report" and "edit report". Text fields are uncontrolled
 * (the parent reads them with FormData); the photo is shrunk here and handed up with `onPhoto`. The parent keeps the category, for the letter's stamp.
 */
export function ReportFields({
  category,
  onCategory,
  defaults,
  errors = {},
  photo,
  onPhoto,
  existingPhotoUrl,
}: {
  category: Category | null;
  onCategory: (c: Category) => void;
  defaults: { detail?: string; depth?: string; observedAt?: string };
  errors?: Partial<Record<string, string>>;
  photo: File | null;
  onPhoto: (f: File | null) => void;
  existingPhotoUrl?: string | null;
}) {
  const id = useId();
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
      <fieldset className="min-w-0" aria-describedby={errors.category ? `${id}-cat-err` : undefined}>
        <legend className={legend}>เจออะไร เลือกแสตมป์หนึ่งดวง</legend>
        <div className={`${stampGrid} max-w-[420px]`}>
          {CATEGORY_IDS.map((c) => (
            <label key={c} className={stampBtn(category === c)}>
              <input
                type="radio"
                name="category"
                value={c}
                checked={category === c}
                onChange={() => onCategory(c)}
                className="sr-only"
              />
              <NamedStamp category={c} />
            </label>
          ))}
        </div>
        {errors.category && (
          <p data-error id={`${id}-cat-err`} className={`${err} mt-2`}>
            {errors.category}
          </p>
        )}
      </fieldset>

      {category === 'flood_repeat' && (
        <fieldset className="min-w-0">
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
          {errors.depth && (
            <p data-error className={`${err} mt-2`}>
              {errors.depth}
            </p>
          )}
        </fieldset>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-detail`} className="font-semibold text-ink">
          เล่าสั้นๆ
        </label>
        <textarea
          id={`${id}-detail`}
          name="detail"
          rows={4}
          maxLength={DETAIL_MAX}
          defaultValue={defaults.detail}
          placeholder="เช่น ฝนตกครึ่งชั่วโมง น้ำขังเต็มปากซอย รถเก๋งผ่านไม่ได้"
          aria-invalid={errors.detail ? true : undefined}
          aria-describedby={`${id}-detail-hint${errors.detail ? ` ${id}-detail-err` : ''}`}
          className={`jlp-lined block w-full resize-y px-1 font-hand text-[18px] text-ink leading-10 placeholder:text-ink-2 focus-visible:outline-2 focus-visible:outline-primary ${
            errors.detail ? 'outline-2 outline-alert' : 'outline-none'
          }`}
        />
        <p id={`${id}-detail-hint`} className="text-[14px] text-ink-2">
          อย่าใส่ชื่อ เบอร์โทร หรือทะเบียนรถของคนอื่น
        </p>
        {errors.detail && (
          <p data-error id={`${id}-detail-err`} className={err}>
            {errors.detail}
          </p>
        )}
      </div>

      <fieldset className="min-w-0">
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
            className={`mt-2 min-h-12 w-full max-w-[320px] rounded-md border bg-white px-3.5 text-[16px] text-ink outline-none focus-visible:border-primary ${
              errors.observedAt ? 'border-alert' : 'border-line'
            }`}
          />
        ) : (
          <input type="hidden" name="observedAt" value={nowBangkok()} />
        )}
        {errors.observedAt && (
          <p data-error className={`${err} mt-2`}>
            {errors.observedAt}
          </p>
        )}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className={legend}>
          รูปถ่าย <span className="font-normal text-ink-2">ไม่บังคับ</span>
        </legend>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-5">
          {shownPhoto && <TapedPhoto src={shownPhoto} alt="รูปที่จะแนบ" />}
          <label className="relative flex min-h-[108px] min-w-[170px] flex-[0_1_220px] cursor-pointer items-center justify-center rounded-md border-2 border-primary border-dashed p-3.5 text-center font-semibold text-primary hover:bg-primary-tint has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary">
            {busy ? 'กำลังย่อรูป…' : shownPhoto ? 'ถ่ายใหม่หรือเปลี่ยนรูป' : 'ถ่ายหรือเลือกรูป'}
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
              className="min-h-11 cursor-pointer font-semibold text-[15px] text-ink-body hover:text-ink"
            >
              เอารูปออก
            </button>
          )}
          {existingPhotoUrl && !photo && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-ink-body">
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
        <p className="text-[14px] text-ink-2">เห็นเฉพาะทีมผู้ตรวจ เราลบพิกัดในรูปออกให้ ระวังอย่าให้เห็นหน้าคนหรือทะเบียนรถชัดๆ</p>
        {photoError && (
          <p role="alert" className={err}>
            {photoError}
          </p>
        )}
      </fieldset>
    </div>
  );
}
