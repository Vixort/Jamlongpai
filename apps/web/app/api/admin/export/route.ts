import { getDb } from '@jamlongpai/db';
import { audit } from '../../../_lib/admin/audit';
import { CHANNELS } from '../../../_lib/admin/channels';
import { FORWARD_TAB_IDS, FORWARD_TABS, type ForwardTab, forwardList } from '../../../_lib/admin/forward';
import { getCurrentUser } from '../../../_lib/auth/session';
import { CATEGORIES, isModerator, reviewScope, STATUSES } from '../../../_lib/reports/labels';

// Quoted, and never starting like a formula, so a spreadsheet shows a citizen's text as text.
const cell = (v: string | number | null) => {
  const s = String(v ?? '');
  return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};

/** The checked reports of one /admin/forward tab as CSV or GeoJSON, without anything about the reporters. */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me || !isModerator(me.role)) return new Response('Not found', { status: 404 });
  const q = new URL(req.url).searchParams;
  const tab: ForwardTab = FORWARD_TAB_IDS.includes(q.get('tab') as ForwardTab)
    ? (q.get('tab') as ForwardTab)
    : 'waiting';
  const geo = q.get('format') === 'geojson';
  const rows = (await forwardList(tab, reviewScope(me), 5000)).map((r) => ({
    id: r.id,
    category: CATEGORIES[r.category].label,
    status: STATUSES[r.status].label,
    detail: r.detail,
    depth_cm: r.depthCm,
    observed_at: r.observedAt.toISOString(),
    confirmed_by: r.confirmCount,
    lat: r.geom.y,
    lon: r.geom.x,
    agency: r.forward?.agency ?? null,
    channel: r.forward ? CHANNELS[r.forward.channel] : null,
    reference: r.forward?.reference ?? null,
    forwarded_at: r.forward?.createdAt.toISOString() ?? null,
  }));
  await audit(getDb(), {
    actorId: me.id,
    action: 'report.exported',
    targetType: 'report',
    summary: `ดาวน์โหลด ${rows.length} รายงาน (${FORWARD_TABS[tab].label}) เป็น ${geo ? 'GeoJSON' : 'CSV'}`,
  });

  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  const head = (ext: string, type: string) => ({
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="jamlongpai-${tab}-${day}.${ext}"`,
    'Cache-Control': 'no-store',
  });
  if (geo)
    return new Response(
      JSON.stringify({
        type: 'FeatureCollection',
        features: rows.map(({ lat, lon, ...properties }) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lon, lat] },
          properties,
        })),
      }),
      { headers: head('geojson', 'application/geo+json; charset=utf-8') },
    );
  const cols = [
    'id',
    'category',
    'status',
    'detail',
    'depth_cm',
    'observed_at',
    'confirmed_by',
    'lat',
    'lon',
    'agency',
    'channel',
    'reference',
    'forwarded_at',
  ] as const;
  const lines = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))];
  // The byte order mark makes Excel read the Thai text as UTF-8.
  return new Response(`﻿${lines.join('\r\n')}\r\n`, { headers: head('csv', 'text/csv; charset=utf-8') });
}
