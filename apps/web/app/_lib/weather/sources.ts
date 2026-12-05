import 'server-only';
import { cached, type Feed, get } from './cache';

/** Bangkok, Sanam Luang: the point we ask grid forecasts for. */
const BKK = { lat: 13.755, lon: 100.493 };
const MIN = 60_000;

/* ─────────────────────────── Open-Meteo (CC BY 4.0, free for non-commercial use) ─────────────────────────── */

export interface Hour {
  time: string; // "2026-12-05T17:00"
  temp: number;
  rainChance: number;
  rain: number;
  uv: number;
  pm25: number | null;
}

export interface Day {
  date: string; // "2026-12-05"
  hi: number;
  lo: number;
  rainChance: number;
  sky: string;
  code: number | null;
}

export interface Now {
  time: string;
  temp: number;
  feels: number | null;
  humidity: number | null;
  windKmh: number | null;
  windDeg: number | null;
  code: number | null;
  sky?: string;
  station?: string;
}

interface OmForecast {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    uv_index: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
}

export function openMeteo() {
  return cached('open-meteo', 15 * MIN, async () => {
    const q = new URLSearchParams({
      latitude: String(BKK.lat),
      longitude: String(BKK.lon),
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m',
      hourly: 'temperature_2m,precipitation_probability,precipitation,uv_index',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Asia/Bangkok',
      forecast_hours: '24',
      forecast_days: '7',
    });
    const aq = new URLSearchParams({
      latitude: String(BKK.lat),
      longitude: String(BKK.lon),
      current: 'pm2_5',
      hourly: 'pm2_5',
      timezone: 'Asia/Bangkok',
      forecast_hours: '24',
    });
    const [f, a] = await Promise.all([
      get(`https://api.open-meteo.com/v1/forecast?${q}`).then((r) => r.json() as Promise<OmForecast>),
      get(`https://air-quality-api.open-meteo.com/v1/air-quality?${aq}`)
        .then(
          (r) =>
            r.json() as Promise<{ current: { pm2_5: number }; hourly: { time: string[]; pm2_5: (number | null)[] } }>,
        )
        .catch(() => null),
    ]);
    const pmAt = new Map(a?.hourly.time.map((t, i) => [t, a.hourly.pm2_5[i]]) ?? []);
    const hours: Hour[] = f.hourly.time.map((time, i) => ({
      time,
      temp: f.hourly.temperature_2m[i] ?? 0,
      rainChance: f.hourly.precipitation_probability[i] ?? 0,
      rain: f.hourly.precipitation[i] ?? 0,
      uv: f.hourly.uv_index[i] ?? 0,
      pm25: pmAt.get(time) ?? null,
    }));
    const days: Day[] = f.daily.time.map((date, i) => ({
      date,
      hi: f.daily.temperature_2m_max[i] ?? 0,
      lo: f.daily.temperature_2m_min[i] ?? 0,
      rainChance: f.daily.precipitation_probability_max[i] ?? 0,
      sky: '',
      code: f.daily.weather_code[i] ?? null,
    }));
    const c = f.current;
    const now: Now = {
      time: c.time,
      temp: c.temperature_2m,
      feels: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      windKmh: c.wind_speed_10m,
      windDeg: c.wind_direction_10m,
      code: c.weather_code,
    };
    return { now, hours, days, pm25: a?.current.pm2_5 ?? null };
  });
}

/* ─────────────────────────── กรมอุตุนิยมวิทยา (TMD), free with uid/ukey ─────────────────────────── */

const tmdKey = () => {
  const uid = process.env.TMD_UID;
  const ukey = process.env.TMD_UKEY;
  return uid && ukey ? `uid=${encodeURIComponent(uid)}&ukey=${encodeURIComponent(ukey)}` : null;
};

/** TMD answers in XML; these few tags are flat, so a small reader is enough. */
const tag = (xml: string, name: string) =>
  xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? null;
const tags = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1] ?? '');
const num = (s: string | null) => (s == null || s === '' || Number.isNaN(Number(s)) ? null : Number(s));

const THAI_WIND: Record<string, number> = {
  เหนือ: 0,
  ตะวันออกเฉียงเหนือ: 45,
  ตะวันออก: 90,
  ตะวันออกเฉียงใต้: 135,
  ใต้: 180,
  ตะวันตกเฉียงใต้: 225,
  ตะวันตก: 270,
  ตะวันตกเฉียงเหนือ: 315,
};

/**
 * Bangkok Metropolis station (48455) from TMD's public RSS, which needs no key.
 * Sign-up for uid/ukey has been broken since at least 2026-12-05 (the site cannot send mail).
 */
function tmdNowPublic() {
  return cached('tmd-now-rss', 20 * MIN, async () => {
    const xml = await get('https://www.tmd.go.th/api/xml/weather-report?stationnumber=48455').then((r) => r.text());
    const item = tag(xml, 'item');
    if (!item) throw new Error('no item in TMD weather-report');
    // "Sat, 05 Dec 2026 16:00:00 +07:00"
    const at = Date.parse(tag(item, 'pubDate') ?? '');
    if (Number.isNaN(at)) throw new Error('unreadable TMD weather-report time');
    const text = (tag(item, 'description') ?? '')
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');
    const field = (label: string) => text.match(new RegExp(`${label}\\s*:\\s*([^:]*?)(?=\\s\\S+\\s*:|$)`))?.[1]?.trim();
    const first = (s: string | undefined) => num(s?.match(/-?\d+(\.\d+)?/)?.[0] ?? null);
    const dir = field('ทิศทางลม')?.replace(/^ทิศ/, '').split(/\s/)[0] ?? '';
    return {
      time: new Date(at + 7 * 3600_000).toISOString().slice(0, 16),
      temp: first(field('อุณหภูมิ')),
      humidity: first(field('ความชื้นสัมพัทธ์')),
      windKmh: first(text.match(/ความเร็ว\s*([\d.]+)/)?.[1]),
      windDeg: THAI_WIND[dir] ?? null,
      rain24h: first(field('ฝนสะสมวันนี้')),
      sky: field('ลักษณะอากาศ') ?? null,
    };
  });
}

/** Bangkok Metropolis station (48455), every 3 hours. Uses the keyed API when we have a key, else the public RSS. */
export function tmdNow(): Promise<
  Feed<{
    time: string;
    temp: number | null;
    humidity: number | null;
    windKmh: number | null;
    windDeg: number | null;
    rain24h: number | null;
    sky?: string | null;
  }>
> {
  const key = tmdKey();
  if (!key) return tmdNowPublic();
  return cached('tmd-now', 20 * MIN, async () => {
    const xml = await get(`https://data.tmd.go.th/api/Weather3Hours/V2/?${key}`).then((r) => r.text());
    const st = tags(xml, 'Station').find((s) => tag(s, 'WmoStationNumber') === '48455');
    if (!st) throw new Error('no Bangkok station in Weather3Hours');
    // "12/05/2026 16:00:00" is month/day/year.
    const dt = (tag(st, 'DateTime') ?? '').match(/(\d+)\/(\d+)\/(\d+) (\d+:\d+)/);
    if (!dt) throw new Error('unreadable Weather3Hours time');
    return {
      time: `${dt[3]}-${dt[1]}-${dt[2]}T${dt[4]}`,
      temp: num(tag(st, 'AirTemperature')),
      humidity: num(tag(st, 'RelativeHumidity')),
      windKmh: num(tag(st, 'WindSpeed')),
      windDeg: num(tag(st, 'WindDirection')),
      rain24h: num(tag(st, 'Rainfall24Hr')),
    };
  });
}

export function tmd7Days() {
  const key = tmdKey();
  if (!key) return Promise.resolve({ data: null, at: null, failed: false, off: true });
  return cached('tmd-7days', 2 * 60 * MIN, async () => {
    const xml = await get(`https://data.tmd.go.th/api/WeatherForecast7Days/V2/?${key}`).then((r) => r.text());
    const bkk = tags(xml, 'Province').find((p) => tag(p, 'ProvinceNameEnglish') === 'Bangkok');
    if (!bkk) throw new Error('no Bangkok in the 7-day forecast');
    const body = tag(bkk, 'SevenDaysForecast') ?? '';
    const pick = (n: string) => tags(body, n);
    const dates = pick('ForecastDate');
    const [hi, lo, rain, sky] = [
      pick('MaximumTemperature'),
      pick('MinimumTemperature'),
      pick('PercentRainCover'),
      pick('DescriptionThai'),
    ];
    const days: Day[] = dates.map((dmy, i) => {
      const [d = '', m = '', y = ''] = dmy.split('/');
      return {
        date: `${y}-${m}-${d}`,
        hi: Number(hi[i]),
        lo: Number(lo[i]),
        rainChance: Number(rain[i] ?? 0),
        sky: sky[i] ?? '',
        code: null,
      };
    });
    return days.sort((a, b) => a.date.localeCompare(b.date));
  });
}

export interface Warning {
  no: string;
  at: string;
  title: string;
  body: string;
  file: string | null;
}

/** Warnings announced in the last 3 days (the feed keeps old ones). */
export function tmdWarnings() {
  const key = tmdKey();
  if (!key) return Promise.resolve({ data: null, at: null, failed: false, off: true });
  return cached('tmd-warnings', 15 * MIN, async () => {
    const xml = await get(`https://data.tmd.go.th/api/WeatherWarningNews/v1/?${key}`).then((r) => r.text());
    const since = Date.now() - 3 * 24 * 60 * MIN;
    return tags(xml, 'WarningNews')
      .map<Warning>((w) => ({
        no: tag(w, 'IssueNo') ?? '',
        at: (tag(w, 'AnnounceDateTime') ?? '').replace(' ', 'T').slice(0, 16),
        title: tag(w, 'TitleThai') ?? '',
        body: (tag(w, 'DescriptionThai') ?? '').replace(/<[^>]+>/g, ''),
        file: tag(w, 'DocumentFile'),
      }))
      .filter((w) => w.title && Date.parse(`${w.at}:00+07:00`) > since)
      .sort((a, b) => b.at.localeCompare(a.at));
  });
}

/* ─────────────────────────── ThaiWater (Hydro-Informatics Institute), public ─────────────────────────── */

export interface Station {
  id: string;
  name: string;
  district: string;
  lat: number;
  lon: number;
  value: number;
  at: string;
}

interface TwGeo {
  province_code?: string;
  amphoe_name?: { th?: string };
}
interface TwStation {
  id: number;
  tele_station_name?: { th?: string };
  tele_station_lat: number;
  tele_station_long: number;
  min_bank?: number | null;
}

const inBangkok = (g?: TwGeo) => g?.province_code === '10';
const district = (g?: TwGeo) => (g?.amphoe_name?.th ?? '').replace(/^เขต/, '').trim();

/** 24-hour rain at Bangkok's gauges (BMA, HII and others). */
export function rain24h() {
  return cached('thaiwater-rain', 15 * MIN, async () => {
    const res = await get('https://api-v3.thaiwater.net/api/v1/thaiwater30/public/rain_24h', {}, 20_000);
    const body = (await res.json()) as {
      data: { rain_24h: number | null; rainfall_datetime: string; station: TwStation; geocode?: TwGeo }[];
    };
    const day = Date.now() - 6 * 60 * MIN;
    return body.data
      .filter((r) => inBangkok(r.geocode) && r.rain_24h != null && r.station?.tele_station_lat)
      .filter((r) => Date.parse(`${r.rainfall_datetime.replace(' ', 'T')}:00+07:00`) > day)
      .map<Station>((r) => ({
        id: String(r.station.id),
        name: r.station.tele_station_name?.th ?? '',
        district: district(r.geocode),
        lat: r.station.tele_station_lat,
        lon: r.station.tele_station_long,
        value: Number(r.rain_24h),
        at: r.rainfall_datetime,
      }));
  });
}

export interface WaterLevel extends Station {
  /** Metres above mean sea level, and the lower bank. */
  bank: number | null;
  /** How full the channel is, % of the bank (ThaiWater's own figure). */
  percent: number;
  /** Change since the previous reading, metres. */
  change: number | null;
  /** ThaiWater's 1–5: very low, low, normal, high, overflowing. */
  situation: number;
}

export function waterLevels() {
  return cached('thaiwater-level', 15 * MIN, async () => {
    const res = await get('https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_load', {}, 20_000);
    const body = (await res.json()) as {
      waterlevel_data: {
        data: {
          waterlevel_datetime: string;
          waterlevel_msl: string | null;
          waterlevel_msl_previous: string | null;
          storage_percent: string | null;
          situation_level: number | null;
          station: TwStation;
          geocode?: TwGeo;
        }[];
      };
    };
    return body.waterlevel_data.data
      .filter((w) => inBangkok(w.geocode) && w.waterlevel_msl != null && w.storage_percent != null)
      .map<WaterLevel>((w) => {
        const now = Number(w.waterlevel_msl);
        const before = w.waterlevel_msl_previous == null ? null : Number(w.waterlevel_msl_previous);
        return {
          id: String(w.station.id),
          name: w.station.tele_station_name?.th ?? '',
          district: district(w.geocode),
          lat: w.station.tele_station_lat,
          lon: w.station.tele_station_long,
          value: now,
          at: w.waterlevel_datetime,
          bank: w.station.min_bank ?? null,
          percent: Math.max(0, Math.min(120, Number(w.storage_percent))),
          change: before == null ? null : Math.round((now - before) * 100) / 100,
          situation: w.situation_level ?? 3,
        };
      })
      .sort((a, b) => b.percent - a.percent);
  });
}

/* ─────────────────────────── Air4Thai (Pollution Control Department), public ─────────────────────────── */

interface A4tStation {
  stationID: string;
  nameTH: string;
  areaTH: string;
  lat: string;
  long: string;
  AQILast?: { date: string; time: string; PM25?: { value: string } };
}

/**
 * Air4Thai's server sends the wrong intermediate certificate, so a plain fetch fails. We add the right ones
 * (Let's Encrypt YR1 and ISRG Root YR, cross-signed by ISRG Root X1) from `certs/air4thai-chain.pem` on top of
 * Node's usual roots. The certificate is still checked in full: never turn checking off to get round this.
 */
let air4thaiCa: string[] | null = null;

async function air4thaiJson(url: string): Promise<unknown> {
  const [{ readFile }, https, tls, path] = await Promise.all([
    import('node:fs/promises'),
    import('node:https'),
    import('node:tls'),
    import('node:path'),
  ]);
  air4thaiCa ??= [
    ...tls.rootCertificates,
    await readFile(path.join(process.cwd(), 'certs', 'air4thai-chain.pem'), 'utf8'),
  ];
  const ca = air4thaiCa;
  return new Promise((resolve, reject) => {
    const req = https.get(url, { ca, timeout: 12_000, headers: { accept: 'application/json' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`air4thai answered ${res.statusCode}`));
        return;
      }
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => {
        text += c;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(text));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('air4thai timed out')));
    req.on('error', reject);
  });
}

/** PM2.5 at Bangkok's stations. */
export function pmStations() {
  return cached('air4thai', 20 * MIN, async () => {
    const body = (await air4thaiJson('https://air4thai.pcd.go.th/services/getNewAQI_JSON.php')) as {
      stations: A4tStation[];
    };
    return body.stations
      .filter((s) => /กรุงเทพ|กทม/.test(s.areaTH))
      .map<Station | null>((s) => {
        const v = Number(s.AQILast?.PM25?.value);
        if (!Number.isFinite(v) || v < 0) return null;
        const d = s.areaTH.match(/เขต\s*([^\s,]+)/)?.[1] ?? '';
        return {
          id: s.stationID,
          name: s.nameTH,
          district: d,
          lat: Number(s.lat),
          lon: Number(s.long),
          value: v,
          at: `${s.AQILast?.date} ${s.AQILast?.time}`,
        };
      })
      .filter((s): s is Station => s != null);
  });
}

/* ─────────────────────────── RainViewer (personal and educational use) ─────────────────────────── */

/** The newest radar frame as a tile URL for MapLibre. The free tier stops at zoom 7. */
export function radar() {
  return cached('rainviewer', 10 * MIN, async () => {
    const body = (await get('https://api.rainviewer.com/public/weather-maps.json').then((r) => r.json())) as {
      host: string;
      radar: { past: { time: number; path: string }[] };
    };
    const last = body.radar.past.at(-1);
    if (!last) throw new Error('no radar frames');
    return { tiles: `${body.host}${last.path}/256/{z}/{x}/{y}/2/1_1.png`, time: last.time * 1000 };
  });
}
