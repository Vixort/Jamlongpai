import { bodyLabel, formatHours } from '../_lib/model';

export interface Probe {
  x: number;
  y: number;
}

export interface ProbeRoute {
  /** Where it ends: a place name and what kind of place. */
  name: string;
  kind: string;
  lengthM: number;
  maxCm: number;
}

/**
 * Depth at the point the user picked: now, over the whole timeline, and the safest walk out.
 * `series` covers the frames computed so far.
 */
export function ProbeCard({
  cm,
  building,
  series,
  hours,
  end,
  duration,
  route,
  onClose,
}: {
  cm: number;
  building: boolean;
  series: { h: number; cm: number }[];
  hours: number;
  end: number;
  duration: number;
  /** undefined = nothing to route yet, null = cut off. */
  route: ProbeRoute | null | undefined;
  onClose: () => void;
}) {
  const W = 248;
  const H = 64;
  const top = Math.max(30, ...series.map((p) => p.cm));
  const x = (h: number) => (h / end) * W;
  const y = (v: number) => H - (v / top) * (H - 6);
  const line = series.map((p, i) => `${i ? 'L' : 'M'}${x(p.h).toFixed(1)} ${y(p.cm).toFixed(1)}`).join(' ');
  const peak = series.reduce((m, p) => (p.cm > m.cm ? p : m), { h: 0, cm: 0 });
  const walkMin = route ? Math.max(1, Math.round(route.lengthM / 50)) : 0;

  return (
    <aside
      aria-label="จุดที่เลือก"
      className="jlp-in pointer-events-auto absolute right-3 bottom-3 left-[68px] z-10 rounded-[18px] border border-white/16 bg-[rgba(14,31,29,0.88)] p-3 text-[#F2F6F4] text-[13px] backdrop-blur-[16px] md:top-[132px] md:right-6 lg:top-24 md:bottom-auto md:left-auto md:w-[280px] md:p-4 md:text-[14px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[#A9BDB6] text-[12px]">จุดที่เลือก · ตอน {formatHours(hours)} ชม.</p>
          {building ? (
            <p className="font-semibold text-[17px]">ตรงนี้เป็นอาคาร</p>
          ) : (
            <p className="font-semibold text-[17px]">
              น้ำลึก <span className="font-mono text-[#F0B45A]">{Math.round(cm)}</span> ซม.
              <span className="ml-2 font-normal text-[#C9D6D1] text-[14px]">{bodyLabel(cm)}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="ปิด"
          onClick={onClose}
          className="-mr-2 -mt-2 flex size-10 flex-none cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" stroke="currentColor" strokeWidth={2}>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      {!building && (
        <figure className="mt-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-10 w-full md:h-16"
            role="img"
            aria-label="ความลึกตลอดช่วงเวลา"
          >
            <rect x="0" y="0" width={x(duration)} height={H} fill="rgba(141,187,224,0.08)" />
            {series.length > 1 && (
              <>
                <path
                  d={`${line} L${x(series[series.length - 1]?.h ?? 0)} ${H} L0 ${H} Z`}
                  fill="rgba(75,140,196,0.35)"
                />
                <path d={line} fill="none" stroke="#8DBBE0" strokeWidth="2" />
              </>
            )}
            <line x1={x(hours)} x2={x(hours)} y1="0" y2={H} stroke="#F0B45A" strokeWidth="1.5" />
          </svg>
          <figcaption className="text-[#A9BDB6] text-[12px]">
            {peak.cm >= 1
              ? `ลึกสุด ${Math.round(peak.cm)} ซม. ตอน ${formatHours(peak.h)} ชม. · แถบฟ้า = ช่วงฝนตก`
              : 'ยังไม่มีน้ำขังตรงนี้ · แถบฟ้า = ช่วงฝนตก'}
          </figcaption>
        </figure>
      )}

      <div className="mt-2 border-white/10 border-t pt-2 md:mt-3 md:pt-3">
        <p className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true" className="h-1 w-5 rounded-full bg-[#3BD16F]" />
          เดินไปที่ปลอดภัย
        </p>
        {route === undefined ? null : route ? (
          <p className="mt-1 text-[#C9D6D1]">
            {route.kind} <span className="text-[#F2F6F4]">{route.name}</span> · {Math.round(route.lengthM)} ม. (เดินราว{' '}
            {walkMin} นาที)
            <br />
            {route.maxCm < 3 ? (
              'ทางแห้งตลอด'
            ) : route.maxCm > 50 ? (
              <span className="text-[#F3A28E]">
                ต้องลุยน้ำลึกสุด {Math.round(route.maxCm)} ซม. ลึกเกินกว่าจะเดินได้ปลอดภัย ถ้ายังไม่จำเป็นให้รออยู่ที่สูง
              </span>
            ) : (
              `ต้องลุยน้ำลึกสุด ${Math.round(route.maxCm)} ซม.`
            )}
          </p>
        ) : (
          <p className="mt-1 text-[#F3A28E]">ไม่มีทางเดินที่น้ำตื้นกว่า 50 ซม. ควรอยู่ในที่สูงและรอความช่วยเหลือ</p>
        )}
      </div>
    </aside>
  );
}
