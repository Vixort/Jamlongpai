import 'server-only';
import type { Feed } from './cache';
import { type Level, pmBand, skyText, uvText } from './levels';
import {
  type Day,
  type Hour,
  type Now,
  openMeteo,
  pmStations,
  radar,
  rain24h,
  type Station,
  tmd7Days,
  tmdNow,
  tmdWarnings,
  type Warning,
  type WaterLevel,
  waterLevels,
} from './sources';

export interface Risk {
  level: Level;
  title: string;
  advice: string;
}

export interface SourceRow {
  name: string;
  use: string;
  at: number | null;
  state: 'ok' | 'stale' | 'down' | 'off';
}

export interface Today {
  now: (Now & { source: string; rain24h: number | null }) | null;
  headline: string;
  hours: Hour[];
  days: (Day & { source: string })[];
  warnings: Warning[];
  rain: Station[];
  pm: Station[];
  /** City PM2.5: the median of the stations, else Open-Meteo's model. */
  pm25: { value: number; from: 'stations' | 'model' } | null;
  water: WaterLevel[];
  radar: { tiles: string; time: number } | null;
  risks: { rain: Risk; pm: Risk; heat: Risk };
  sources: SourceRow[];
  /** False when we have no TMD key, so the page links to TMD's own warnings instead. */
  warningsLive: boolean;
}

const state = (f: Feed<unknown>): SourceRow['state'] =>
  f.off ? 'off' : f.data == null ? 'down' : f.failed ? 'stale' : 'ok';

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

const hhmm = (iso: string) => iso.slice(11, 16);

/** Everything the page shows, from whichever sources answered. Never throws. */
export async function getToday(): Promise<Today> {
  const [om, tNow, t7, warn, rain, water, pm, rad] = await Promise.all([
    openMeteo(),
    tmdNow(),
    tmd7Days(),
    tmdWarnings(),
    rain24h(),
    waterLevels(),
    pmStations(),
    radar(),
  ]);

  const omd = om.data;
  const hours = omd?.hours ?? [];

  // Now: TMD's Bangkok station when it is recent (it reports every 3 hours), else Open-Meteo's model.
  let now: Today['now'] = null;
  const tn = tNow.data;
  if (tn?.temp != null && Date.now() - Date.parse(`${tn.time}:00+07:00`) < 4 * 3600_000) {
    now = {
      time: tn.time,
      temp: tn.temp,
      feels: omd?.now.feels ?? null,
      humidity: tn.humidity,
      windKmh: tn.windKmh,
      windDeg: tn.windDeg,
      code: omd?.now.code ?? null,
      sky: tn.sky ?? undefined,
      station: 'สถานีกรุงเทพมหานคร (คลองเตย)',
      source: 'กรมอุตุนิยมวิทยา',
      rain24h: tn.rain24h,
    };
  } else if (omd) {
    now = { ...omd.now, source: 'Open-Meteo', rain24h: null };
  }
  if (now && !now.sky) now.sky = skyText(now.code);

  const days: Today['days'] = t7.data?.length
    ? t7.data.map((d) => ({ ...d, source: 'กรมอุตุนิยมวิทยา' }))
    : (omd?.days ?? []).map((d) => ({ ...d, sky: skyText(d.code), source: 'Open-Meteo' }));

  const rainSt = rain.data ?? [];
  const pmSt = pm.data ?? [];
  const pmMid = median(pmSt.map((s) => s.value));
  const pm25: Today['pm25'] =
    pmMid != null ? { value: pmMid, from: 'stations' } : omd?.pm25 != null ? { value: omd.pm25, from: 'model' } : null;

  /* Rain: the next 12 hours of forecast, and how much has already fallen. */
  const next12 = hours.slice(0, 12);
  const wet = next12.filter((h) => h.rainChance >= 60);
  const rainSum = next12.reduce((a, h) => a + h.rain, 0);
  const wettest = rainSt.reduce<Station | null>((a, s) => (!a || s.value > a.value ? s : a), null);
  const high = water.data?.filter((w) => w.situation >= 4) ?? [];
  const rainLevel: Level =
    rainSum >= 20 || (wettest?.value ?? 0) >= 60 || high.some((w) => w.situation >= 5)
      ? 'high'
      : wet.length || rainSum >= 5 || high.length
        ? 'watch'
        : 'low';
  const first = wet[0];
  const last = wet.at(-1);
  const window = first && last ? `${hhmm(first.time)}–${hhmm(last.time)} น.` : null;
  const rainRisk: Risk = {
    level: rainLevel,
    title: window
      ? `ฝนมีโอกาสตกช่วง ${window}`
      : rainSum >= 1
        ? `อาจมีฝนรวม ${rainSum.toFixed(0)} มม. ใน 12 ชม.`
        : 'ไม่น่าจะมีฝนใน 12 ชั่วโมงข้างหน้า',
    advice: [
      wettest && wettest.value >= 10
        ? `ฝน 24 ชม. ที่ผ่านมามากสุดที่${wettest.district ? `เขต${wettest.district}` : wettest.name} ${wettest.value.toFixed(0)} มม.`
        : null,
      high.length
        ? `ระดับน้ำสูงที่ ${high
            .slice(0, 2)
            .map((w) => w.name)
            .join(' และ ')}`
        : null,
      rainLevel === 'high'
        ? 'เลี่ยงถนนที่น้ำขังบ่อย และเตรียมกลับบ้านก่อนฝนหนัก'
        : wet.length || rainSum >= 5
          ? 'พกร่ม และเผื่อเวลาเดินทางช่วงฝนตก'
          : high.length
            ? 'บ้านริมคลองหรือริมแม่น้ำควรเก็บของมีค่าไว้ที่สูง'
            : 'เดินทางได้ตามปกติ',
    ]
      .filter(Boolean)
      .join(' · '),
  };

  /* Dust. */
  const band = pm25 ? pmBand(pm25.value) : null;
  const pmRisk: Risk = {
    level: !pm25 || pm25.value <= 25 ? 'low' : pm25.value <= 37.5 ? 'watch' : 'high',
    title: pm25
      ? `PM2.5 ${pm25.from === 'stations' ? 'กลางเมือง' : 'โดยประมาณ'} ${pm25.value.toFixed(0)} มคก./ลบ.ม.`
      : 'ยังไม่มีข้อมูลฝุ่น',
    advice: band ? `${band.name}: ${band.advice}` : 'ลองเปิดหน้านี้อีกครั้งในอีกสักครู่',
  };

  /* Heat and sun: the rest of today. */
  const today = hours.filter((h) => h.time.slice(0, 10) === (hours[0]?.time.slice(0, 10) ?? ''));
  const uvMax = Math.max(0, ...today.map((h) => h.uv));
  const feels = now?.feels ?? now?.temp ?? null;
  const heatLevel: Level =
    (feels ?? 0) >= 41 || uvMax >= 11 ? 'high' : (feels ?? 0) >= 35 || uvMax >= 8 ? 'watch' : 'low';
  const heatRisk: Risk = {
    level: heatLevel,
    title:
      feels != null
        ? `รู้สึกเหมือน ${Math.round(feels)}°` + (uvMax >= 3 ? ` · UV ${Math.round(uvMax)}` : '')
        : 'ยังไม่มีข้อมูลอุณหภูมิ',
    advice:
      heatLevel === 'low'
        ? uvMax >= 3
          ? `แดด${uvText(uvMax)} ทาครีมกันแดดถ้าอยู่กลางแจ้งนาน`
          : 'อากาศไม่ร้อนจัด'
        : `ดื่มน้ำบ่อย หลบแดดช่วง 11:00–15:00 น. ดูแลผู้สูงอายุกับเด็กเล็กเป็นพิเศษ${uvMax >= 8 ? ` (UV ${uvText(uvMax)})` : ''}`,
  };

  const headline =
    warn.data?.[0]?.title && rainLevel !== 'low'
      ? `${rainRisk.title} ${rainLevel === 'high' ? 'เลี่ยงถนนที่น้ำขังบ่อย' : 'พกร่มไว้ด้วย'}`
      : rainLevel === 'high'
        ? `${rainRisk.title} เลี่ยงถนนที่น้ำขังบ่อย`
        : pmRisk.level === 'high'
          ? `ฝุ่นสูง ${band?.name} ใส่หน้ากากเมื่อออกนอกบ้าน`
          : heatLevel !== 'low'
            ? `ร้อน ${heatRisk.title} ดื่มน้ำบ่อยและหลบแดดเที่ยง`
            : rainLevel === 'watch'
              ? `${rainRisk.title} พกร่มไว้ด้วย`
              : 'วันนี้อากาศไม่มีอะไรน่าห่วง ใช้ชีวิตได้ตามปกติ';

  const sources: SourceRow[] = [
    {
      name: 'กรมอุตุนิยมวิทยา',
      use: t7.off ? 'อากาศตอนนี้ สถานีคลองเตย (ประกาศเตือนดูที่เว็บกรมอุตุฯ)' : 'อากาศตอนนี้ ประกาศเตือน พยากรณ์ 7 วัน',
      at: tNow.at ?? t7.at,
      state: state(tNow),
    },
    { name: 'ThaiWater (สสน.)', use: 'ฝน 24 ชม. และระดับน้ำ', at: rain.at, state: state(rain) },
    { name: 'Air4Thai (กรมควบคุมมลพิษ)', use: 'PM2.5 รายสถานี', at: pm.at, state: state(pm) },
    { name: 'Open-Meteo', use: 'รายชั่วโมง UV และค่าสำรอง', at: om.at, state: state(om) },
    { name: 'RainViewer', use: 'เรดาร์ฝน', at: rad.data?.time ?? rad.at, state: state(rad) },
  ];

  return {
    now,
    headline,
    hours,
    days,
    warnings: warn.data ?? [],
    rain: rainSt,
    pm: pmSt,
    pm25,
    water: water.data ?? [],
    radar: rad.data,
    risks: { rain: rainRisk, pm: pmRisk, heat: heatRisk },
    sources,
    warningsLive: !warn.off,
  };
}
