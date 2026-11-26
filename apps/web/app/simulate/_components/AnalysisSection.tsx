import type { FloodImpact } from '@jamlongpai/sim-core';
import { depthColor } from '@jamlongpai/ui';
import type { CityData } from '../_lib/model';
import { bodyLabel } from '../_lib/model';
import { DepthChart } from './DepthChart';
import { DepthGauge } from './DepthGauge';

const poiLabel = { hospital: 'โรงพยาบาล', school: 'โรงเรียน', station: 'สถานี' } as const;

function Tile({ value, unit, label }: { value: string; unit: string; label: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[18px] border border-white/10 bg-white/5 p-3 md:p-4">
      <span className="flex flex-col font-display font-bold text-white leading-none md:flex-row md:items-baseline md:gap-1.5">
        <span className="font-mono text-[24px] md:text-[34px]">{value}</span>
        <span className="font-normal font-sans text-[#C9D6D1] text-[13px] md:text-base">{unit}</span>
      </span>
      <span className="text-[#C9D6D1] text-[13px] leading-snug md:text-sm">{label}</span>
    </div>
  );
}

export function AnalysisSection({
  city,
  impact,
  lowCm,
  rain,
  drain,
  excess,
  networkPct,
  chart,
}: {
  city: CityData;
  impact: FloodImpact;
  lowCm: number;
  rain: number;
  drain: number;
  excess: number;
  /** How full the drains and canals are, 0–100+. */
  networkPct: number;
  chart: React.ComponentProps<typeof DepthChart>;
}) {
  const wet = impact.wetPois.map((i) => city.pois[i]).filter((p) => p != null);
  const zoneMax = Math.max(60, ...impact.zones.map((z) => z.cm));

  return (
    <section aria-labelledby="analysis-h" className="bg-[#0E1F1D] px-4 py-12 text-[#F2F6F4] md:px-8 md:py-16">
      <div className="mx-auto flex max-w-[1920px] flex-col gap-8">
        <header className="flex flex-col gap-1">
          <h2 id="analysis-h" className="font-bold text-[26px] text-white md:text-[32px]">
            วิเคราะห์ผล
          </h2>
          <p className="text-[#C9D6D1]">
            ผลจากการจำลอง ณ เวลาที่เลือก ฝนตกทั่วพื้นที่แล้วไหลไปตามพื้นจริงรอบตึกและถนน แต่ระดับพื้นยังเป็นแบบจำลองอย่างง่าย
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col gap-3 rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-semibold text-lg text-white">
              ที่{city.lowSpot.name} {bodyLabel(lowCm)}
            </h3>
            <DepthGauge cm={lowCm} />
            <p className="text-[#C9D6D1] text-sm">
              วาดสเกลเดียวกัน: รถเก๋งมองจากด้านหน้าสูง 145 ซม. เด็กสูง 120 ซม. ผู้ใหญ่สูง 170 ซม.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2 md:gap-3">
              <Tile value={String(impact.buildingsOver30cm)} unit="หลัง" label="ตึกที่น้ำรอบตัวลึกเกิน 30 ซม." />
              <Tile value={impact.roadKmImpassable.toFixed(1)} unit="กม." label="ถนนที่รถเก๋งผ่านไม่ได้" />
              <Tile value={impact.affectedAreaKm2.toFixed(2)} unit="ตร.กม." label="พื้นที่น้ำขังเกิน 10 ซม." />
            </div>
            <div className="flex flex-col gap-3 rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
              <h3 className="font-semibold text-lg text-white">น้ำมาจากไหน</h3>
              <div className="flex flex-wrap items-center gap-2 text-[15px]">
                <span className="rounded-full bg-[#1F5A92] px-3 py-1.5">
                  ฝนตอนนี้ <span className="font-mono font-semibold">{Math.round(rain)}</span>
                </span>
                <span aria-hidden="true" className="font-bold text-xl">
                  −
                </span>
                <span className="rounded-full bg-[#2C4B44] px-3 py-1.5">
                  ท่อระบายได้ <span className="font-mono font-semibold">{Math.round(drain)}</span>
                </span>
                <span aria-hidden="true" className="font-bold text-xl">
                  =
                </span>
                <span
                  className={`rounded-full px-3 py-1.5 font-semibold ${excess > 0 ? 'bg-accent text-[#1A1206]' : 'bg-[rgba(127,214,154,0.2)] text-[#A8E6BC]'}`}
                >
                  ล้น <span className="font-mono">{Math.round(excess)}</span> มม./ชม.
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="flex items-baseline justify-between text-[#C9D6D1] text-sm">
                  <span>น้ำในท่อและคลอง</span>
                  <span className={`font-mono font-semibold ${networkPct >= 100 ? 'text-accent' : 'text-white'}`}>
                    {Math.round(networkPct)}%
                  </span>
                </span>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${networkPct >= 100 ? 'bg-accent' : 'bg-[#4B8CC4]'}`}
                    style={{ width: `${Math.min(100, Math.max(0, networkPct))}%` }}
                  />
                </div>
              </div>
              <p className="text-[#C9D6D1] text-sm">
                {networkPct >= 100
                  ? 'คลองเต็มแล้ว ท่อระบายได้ช้าลงมาก และน้ำคลองเริ่มล้นขึ้นถนน'
                  : excess > 0
                    ? 'ฝนตกทั่วทั้งพื้นที่ น้ำส่วนที่ท่อรับไม่ทันไหลไปตามถนนลงที่ต่ำ ยิ่งคลองเต็ม ท่อยิ่งระบายช้า'
                    : rain > 0
                      ? 'ท่อรับน้ำฝนได้ทัน ลองเพิ่มฝนหรือเติมน้ำในคลองดู'
                      : 'ฝนหยุดแล้ว ท่อกำลังระบายน้ำที่ยังขังอยู่ลงคลอง'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-3 rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-semibold text-lg text-white">ความลึกที่{city.lowSpot.name} ตลอดช่วงเวลา</h3>
            <DepthChart {...chart} />
          </div>
          <div className="flex flex-col gap-4 rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-semibold text-lg text-white">น้ำลึกสุดตามถนน</h3>
            <div className="grid grid-cols-4 gap-3">
              {impact.zones.map((z) => (
                <div key={z.name} className="flex flex-col items-center gap-2">
                  <span className="font-mono font-semibold text-white">{z.cm}</span>
                  <div className="relative h-32 w-full max-w-14 overflow-hidden rounded-[12px] border border-white/15 bg-white/5">
                    <div
                      className="absolute inset-x-0 bottom-0 transition-[height] duration-300"
                      style={{ height: `${(z.cm / zoneMax) * 100}%`, background: depthColor(z.cm) ?? 'transparent' }}
                    />
                  </div>
                  <span className="text-center text-[#C9D6D1] text-[13px] leading-snug">
                    {z.name.replace(/^ถนน/, 'ถ.')}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-white/10 border-t pt-3">
              <span className="text-[#C9D6D1] text-sm">สถานที่สำคัญที่น้ำเข้าถึง</span>
              {wet.length ? (
                <ul className="flex flex-wrap gap-2">
                  {wet.map((p) => (
                    <li
                      key={`${p.kind}-${p.x}-${p.y}`}
                      className="rounded-full bg-alert-tint px-3 py-1 font-semibold text-alert text-sm"
                    >
                      {poiLabel[p.kind]}
                      {p.name ? ` · ${p.name}` : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-[#A8E6BC] text-sm">ยังไม่มีโรงพยาบาล โรงเรียน หรือสถานีที่น้ำเข้าถึง</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
