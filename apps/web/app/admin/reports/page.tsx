import Link from 'next/link';
import { CategoryIcon, StatusBadge } from '../../_components/reports/bits';
import { requireRole } from '../../_lib/admin/access';
import { CHANNELS } from '../../_lib/admin/channels';
import {
  reviewDetail,
  reviewQueue,
  SORTS,
  type Sort,
  TAB_IDS,
  TABS,
  type Tab,
  tabCounts,
  waited,
} from '../../_lib/admin/queries';
import { signals, TRUST } from '../../_lib/admin/trust';
import {
  CATEGORIES,
  isModerator,
  reviewScope,
  STATUSES,
  thaiDateTime,
  URGENT_CATEGORIES,
} from '../../_lib/reports/labels';
import { photoUrl, UUID } from '../../_lib/reports/queries';
import { DecisionForm } from './DecisionForm';
import { MiniMap } from './MiniMap';

export const dynamic = 'force-dynamic';

const SIGNAL_MARK = { good: '✓', warn: '!', bad: '✕' } as const;
const SIGNAL_TONE = { good: 'text-[#1E5A2E]', warn: 'text-[#7A4D0B]', bad: 'text-[#9A2B16]' } as const;

/**
 * The review desk (A2): the queue on the left, the evidence in the middle, the decision on the right.
 * Nothing goes on the public map until a moderator verifies it here (docs/admin-plan.md).
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; sort?: string; id?: string }>;
}) {
  const me = await requireRole('/admin/reports', isModerator);
  const scope = reviewScope(me);
  const sp = await searchParams;
  const tab: Tab = TAB_IDS.includes(sp.tab as Tab) ? (sp.tab as Tab) : 'pending';
  const sort: Sort = sp.sort && sp.sort in SORTS ? (sp.sort as Sort) : tab === 'closed' ? 'newest' : 'urgent';
  const [queue, counts] = await Promise.all([reviewQueue(tab, sort, scope), tabCounts(scope)]);
  const selectedId = sp.id && UUID.test(sp.id) ? sp.id : queue[0]?.id;
  const r = selectedId ? await reviewDetail(selectedId, scope) : null;
  const qs = (extra: Record<string, string>) => new URLSearchParams({ tab, sort, ...extra }).toString();
  const back = new URLSearchParams({ tab, sort }).toString();
  const verifiedBy = r ? r.reviews.filter((v) => v.decision === 'verified').map((v) => v.reviewer ?? 'ไม่ทราบ') : [];

  return (
    <div className="grid min-h-dvh lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_340px]">
      <section
        aria-label="คิวรายงาน"
        className="flex flex-col gap-3 border-line border-b bg-surface-muted px-4 py-5 lg:border-r lg:border-b-0"
      >
        <h1 className="px-1 font-bold text-[24px]">ตรวจรายงาน</h1>
        {scope && (
          <p className="px-1 text-[13px] text-ink-2">คุณตรวจเฉพาะ {scope.map((c) => CATEGORIES[c].short).join(', ')}</p>
        )}
        <nav aria-label="สถานะ" className="flex flex-wrap gap-1.5">
          {TAB_IDS.map((t) => (
            <Link
              key={t}
              href={`/admin/reports?tab=${t}`}
              aria-current={t === tab ? 'page' : undefined}
              className={`flex min-h-9 items-center rounded-full px-3 text-[13.5px] no-underline ${
                t === tab
                  ? 'bg-ink font-semibold text-white'
                  : 'border border-line bg-white text-ink hover:border-ink-2'
              }`}
            >
              {TABS[t].label} {counts[t]}
            </Link>
          ))}
        </nav>
        <p className="flex flex-wrap items-center gap-x-2 px-1 text-[13px] text-ink-2">
          เรียง:
          {(Object.keys(SORTS) as Sort[]).map((s) => (
            <Link
              key={s}
              href={`/admin/reports?${qs({ sort: s })}`}
              aria-current={s === sort ? 'true' : undefined}
              className={s === sort ? 'font-semibold text-ink no-underline' : 'text-ink-2'}
            >
              {SORTS[s].split(' (')[0]}
            </Link>
          ))}
        </p>
        {queue.length === 0 ? (
          <p className="px-1 py-6 text-ink-2">ไม่มีรายงานในหมวดนี้</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {queue.map((q) => {
              const on = q.id === selectedId;
              const urgent =
                URGENT_CATEGORIES.includes(q.category) && (q.status === 'pending' || q.status === 'needs_info');
              return (
                <li key={q.id}>
                  <Link
                    href={`/admin/reports?${qs({ id: q.id })}`}
                    aria-current={on ? 'true' : undefined}
                    className={`flex gap-3 rounded-[12px] p-2.5 text-ink no-underline ${
                      on ? 'border-2 border-primary bg-white' : 'border-2 border-transparent hover:bg-white'
                    }`}
                  >
                    {q.photo ? (
                      // biome-ignore lint/performance/noImgElement: a private photo behind a session check
                      <img
                        src={photoUrl(q.id, q.photo)}
                        alt=""
                        loading="lazy"
                        className="size-[52px] flex-none rounded-[10px] object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-[52px] flex-none items-center justify-center rounded-[10px]"
                        style={{ background: `${CATEGORIES[q.category].color}1a` }}
                      >
                        <CategoryIcon category={q.category} size={24} />
                      </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="font-semibold text-[14.5px]">{CATEGORIES[q.category].label}</b>
                      <span className="truncate text-[13px] text-ink-2">{q.detail}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {urgent ? (
                          <span className="rounded-full bg-alert-tint px-2 font-semibold text-[#9A2B16] text-[12px]">
                            ด่วน
                          </span>
                        ) : (
                          <span className={`rounded-full px-2 font-semibold text-[12px] ${TRUST[q.level].tone}`}>
                            {TRUST[q.level].label}
                          </span>
                        )}
                        {tab === 'closed' ? (
                          <StatusBadge status={q.status} />
                        ) : (
                          <span className="text-[12.5px] text-ink-2">
                            {q.needsTwoReviews && (q.status === 'pending' || q.status === 'needs_info')
                              ? 'ต้อง 2 คน · '
                              : ''}
                            รอ {waited(q.updatedAt)}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {r ? (
        <>
          <section aria-label="หลักฐาน" className="flex min-w-0 flex-col gap-4 px-4 py-5 md:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <CategoryIcon category={r.category} size={24} />
                  <h2 className="font-bold text-[24px]">{CATEGORIES[r.category].label}</h2>
                  <StatusBadge status={r.status} />
                </div>
                <p className="text-[14px] text-ink-2">
                  พบ {thaiDateTime(r.observedAt)} · แจ้ง {thaiDateTime(r.createdAt)}
                  {r.depthCm != null && ` · น้ำลึกราว ${r.depthCm} ซม.`} · {r.geom.y.toFixed(5)}, {r.geom.x.toFixed(5)}
                </p>
              </div>
              <Link href={`/report?focus=${r.id}`} className="whitespace-nowrap font-semibold text-[14px]">
                เปิดบนแผนที่ ›
              </Link>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {r.photo ? (
                <figure className="flex flex-col gap-1.5">
                  <a href={photoUrl(r.id, r.photo)} target="_blank" rel="noopener">
                    {/* biome-ignore lint/performance/noImgElement: a private photo behind a session check */}
                    <img
                      src={photoUrl(r.id, r.photo)}
                      alt="รูปจากผู้แจ้ง (เปิดรูปเต็ม)"
                      className="h-[220px] w-full rounded-[14px] bg-paper object-cover"
                    />
                  </a>
                  <figcaption className="text-[12.5px] text-ink-2">กดเพื่อดูรูปเต็ม · ลบพิกัดในรูปแล้ว</figcaption>
                </figure>
              ) : (
                <div className="flex h-[220px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line border-dashed text-center text-ink-2">
                  <span className="font-semibold">ผู้แจ้งไม่ได้แนบรูป</span>
                  <span className="text-[13px]">ถ้าไม่แน่ใจ ใช้ “ขอข้อมูลเพิ่ม” ขอรูปได้</span>
                </div>
              )}
              <figure className="flex flex-col gap-1.5">
                <MiniMap lon={r.geom.x} lat={r.geom.y} nearby={r.nearby} />
                <figcaption className="text-[12.5px] text-ink-2">
                  วงกลมทึบ = รายงานที่ยืนยันแล้ว · วงโปร่ง = กำลังตรวจ (ในรัศมี 400 ม.) · แผนที่ © OpenStreetMap, OpenFreeMap
                </figcaption>
              </figure>
            </div>

            <blockquote className="whitespace-pre-line rounded-[14px] border border-line bg-surface px-4 py-3.5 text-[15.5px] text-ink-body leading-relaxed">
              {r.detail}
            </blockquote>

            <section
              aria-labelledby="signals"
              className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4.5 py-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 id="signals" className="font-semibold text-[17px]">
                  สัญญาณความน่าเชื่อถือ
                </h3>
                <span className={`rounded-full px-2.5 py-0.5 font-semibold text-[12.5px] ${TRUST[r.level].tone}`}>
                  {TRUST[r.level].label}
                </span>
              </div>
              <ul className="grid gap-x-5 gap-y-2.5 md:grid-cols-2">
                {signals(r.trust, r.username).map((s) => (
                  <li key={s.title} className="flex gap-2.5 text-[14px] leading-relaxed">
                    <span aria-hidden="true" className={`font-bold ${SIGNAL_TONE[s.kind]}`}>
                      {SIGNAL_MARK[s.kind]}
                    </span>
                    <span>
                      <b className="font-semibold">{s.title}</b> · {s.body}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[12.5px] text-ink-2">ระบบแค่ช่วยจัดลำดับ ผู้ตรวจเป็นคนตัดสิน</p>
            </section>

            {r.samePhoto.length > 0 && (
              <section
                aria-labelledby="same-photo"
                className="flex flex-col gap-1.5 rounded-2xl bg-[#FCE9C8] px-4.5 py-3.5 text-[#7A4D0B] text-[14px]"
              >
                <h3 id="same-photo" className="font-semibold text-[15px]">
                  รูปนี้คล้ายกับรูปในรายงานอื่น
                </h3>
                <p>อาจเป็นรูปเดิมที่เอามาแจ้งซ้ำ เปิดเทียบก่อนตัดสิน</p>
                <ul className="flex flex-wrap gap-x-4">
                  {r.samePhoto.map((s) => (
                    <li key={s.id}>
                      <Link href={`/admin/reports?id=${s.id}`} className="font-semibold text-[#7A4D0B]">
                        {CATEGORIES[s.category].label} ({STATUSES[s.status].label})
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.twins.length > 0 && (r.status === 'pending' || r.status === 'needs_info') && (
              <section
                aria-labelledby="twins"
                className="flex flex-col gap-2 rounded-2xl border border-line bg-surface px-4.5 py-4"
              >
                <h3 id="twins" className="font-semibold text-[17px]">
                  อาจเป็นเรื่องเดียวกัน
                </h3>
                <ul className="flex flex-col">
                  {r.twins.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3 border-[#ECE4D6] border-t py-2 text-[14px]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate">{t.detail}</span>
                        <span className="text-[13px] text-ink-2">
                          ห่าง {t.distanceM} ม. · {STATUSES[t.status].label}
                        </span>
                      </span>
                      <Link href={`/admin/merge/${r.id}?into=${t.id}`} className="flex-none font-semibold">
                        เทียบและรวม
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.forwards.length > 0 && (
              <section aria-labelledby="forwards" className="flex flex-col gap-2">
                <h3 id="forwards" className="font-semibold text-[16px]">
                  ส่งต่อหน่วยงาน
                </h3>
                <ul className="flex flex-col gap-1.5 text-[14px]">
                  {r.forwards.map((f) => (
                    <li key={f.id}>
                      <span className="text-ink-2">{thaiDateTime(f.createdAt)}</span>{' '}
                      <b className="font-semibold">{f.agency}</b> ทาง {CHANNELS[f.channel]}
                      {f.reference && ` · เลขรับเรื่อง ${f.reference}`} · โดย @{f.by ?? 'บัญชีที่ลบแล้ว'}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.reviews.length > 0 && (
              <section aria-labelledby="history" className="flex flex-col gap-2">
                <h3 id="history" className="font-semibold text-[16px]">
                  ประวัติการตรวจ
                </h3>
                <ol className="flex flex-col gap-1.5 text-[14px]">
                  {r.reviews.map((v) => (
                    <li key={v.id} className="flex flex-wrap items-center gap-2">
                      <span className="text-ink-2">{thaiDateTime(v.createdAt)}</span>
                      <b className="font-semibold">@{v.reviewer ?? 'บัญชีที่ลบแล้ว'}</b>
                      <span>
                        {v.decision === 'pending'
                          ? 'เปิดตรวจใหม่'
                          : v.decision === 'verified' &&
                              r.needsTwoReviews &&
                              (r.status === 'pending' || r.status === 'needs_info')
                            ? 'ยืนยันคนแรก (รอผู้ตรวจอีกคน)'
                            : STATUSES[v.decision].label}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </section>

          <aside
            aria-label="ตัดสินรายงาน"
            className="border-line border-t bg-surface px-4 py-5 md:px-5 lg:col-start-2 xl:col-start-auto xl:border-t-0 xl:border-l"
          >
            <DecisionForm
              key={`${r.id}-${r.status}`}
              id={r.id}
              status={r.status}
              mergedInto={r.mergedInto}
              back={back}
              note={r.moderatorNote ?? ''}
              internal={r.internalNote ?? ''}
              needsTwo={r.needsTwoReviews}
              verifiedBy={verifiedBy}
              verifiedByMe={
                r.reviews.some((v) => v.decision === 'verified' && v.reviewerId === me.id) && r.needsTwoReviews
              }
              own={r.userId === me.id}
            />
          </aside>
        </>
      ) : (
        <p className="px-6 py-10 text-ink-2">เลือกรายงานจากคิวทางซ้าย</p>
      )}
    </div>
  );
}
