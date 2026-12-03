'use client';

import { useEffect, useState } from 'react';
import { loadPref, QUALITY_HINT, QUALITY_LABEL, type QualityPref, savePref } from '../../simulate/_components/quality';

/** The simulator's picture quality, kept in this browser. The same choice as in the simulator's scene menu. */
export function SceneQuality() {
  const [pref, setPref] = useState<QualityPref>('auto');
  const [saved, setSaved] = useState(false);
  useEffect(() => setPref(loadPref()), []);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="scene-quality" className="font-semibold text-[15px]">
        คุณภาพภาพ 3 มิติในเครื่องนี้
      </label>
      <select
        id="scene-quality"
        value={pref}
        onChange={(e) => {
          const p = e.target.value as QualityPref;
          setPref(p);
          savePref(p);
          setSaved(true);
        }}
        className="min-h-12 w-full cursor-pointer rounded-[12px] border border-line bg-white px-3 text-[16px] text-ink"
      >
        {(Object.keys(QUALITY_LABEL) as QualityPref[]).map((p) => (
          <option key={p} value={p}>
            {QUALITY_LABEL[p]}
          </option>
        ))}
      </select>
      <p className="text-[14px] text-ink-2">{QUALITY_HINT[pref]}</p>
      <p role="status" className="font-medium text-[14px] text-primary-strong">
        {saved && 'บันทึกแล้ว ใช้ครั้งต่อไปที่เปิดเมืองจำลอง'}
      </p>
    </div>
  );
}
