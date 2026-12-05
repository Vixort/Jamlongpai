'use client';

import Link from 'next/link';
import { startTransition, useActionState, useState } from 'react';
import { revealEmail, setPenalty, setRole, type UserState } from '../../_lib/admin/user-actions';
import type { userDetail } from '../../_lib/admin/users';
import {
  CATEGORIES,
  CATEGORY_IDS,
  STATUSES,
  STRIKES_TO_SUSPEND,
  SUSPEND_DAYS,
  thaiDateTime,
} from '../../_lib/reports/labels';
import { ROLES, type Role } from '../../_lib/roles';
import { card, dangerBtn, input, primaryBtn, quietBtn } from '../ui';

type User = NonNullable<Awaited<ReturnType<typeof userDetail>>>;

function Result({ state }: { state: UserState }) {
  if (state.error)
    return (
      <p role="alert" className="font-medium text-[14px] text-alert">
        {state.error}
      </p>
    );
  return state.ok ? (
    <p role="status" className="font-medium text-[14px] text-primary-strong">
      {state.ok}
    </p>
  ) : null;
}

/** One account: role and what they may check, warnings with the reports behind them, and their reports. */
export function UserPanel({ user, suspended, self }: { user: User; suspended: boolean; self: boolean }) {
  const [role, setRoleValue] = useState<Role>(user.role);
  const [roleState, saveRole, savingRole] = useActionState<UserState, FormData>(setRole, {});
  const [penalty, sendPenalty, sending] = useActionState<UserState, FormData>(setPenalty, {});
  const [email, setEmail] = useState<{ email?: string; error?: string }>({});
  const strikes = user.reports.filter((r) => r.status === 'spam');
  const penalise = (what: string) => {
    const fd = new FormData();
    fd.set('id', user.id);
    fd.set('what', what);
    startTransition(() => sendPenalty(fd));
  };

  return (
    <aside aria-label={`บัญชี @${user.username}`} className={`flex flex-col gap-5 p-4.5 text-[14.5px] ${card}`}>
      <div className="flex flex-col gap-1">
        <h2 className="break-all font-bold text-[20px]">@{user.username}</h2>
        <p className="text-ink-2">สมัคร {thaiDateTime(user.createdAt)}</p>
        {email.email ? (
          <p className="break-all">{email.email}</p>
        ) : (
          <button
            type="button"
            onClick={async () => setEmail(await revealEmail(user.id))}
            className="min-h-8 w-fit cursor-pointer font-semibold text-primary underline"
          >
            ดูอีเมล (บันทึกว่าใครดู)
          </button>
        )}
        {email.error && <p className="text-alert">{email.error}</p>}
      </div>

      <form
        className="flex flex-col gap-2.5 border-line border-t pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => saveRole(fd));
        }}
      >
        <input type="hidden" name="id" value={user.id} />
        <label htmlFor="role" className="font-semibold text-[16px]">
          บทบาท
        </label>
        <select
          id="role"
          name="role"
          value={role}
          disabled={self}
          onChange={(e) => setRoleValue(e.target.value as Role)}
          className={input}
        >
          {(Object.keys(ROLES) as Role[]).map((r) => (
            <option key={r} value={r}>
              {ROLES[r].label}
            </option>
          ))}
        </select>
        <p className="text-[13px] text-ink-2">{ROLES[role].can}</p>
        {role === 'moderator' && (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 font-semibold">ประเภทที่ให้ตรวจ</legend>
            {CATEGORY_IDS.map((c) => (
              <label key={c} className="flex min-h-8 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  name="category"
                  value={c}
                  disabled={self}
                  defaultChecked={!user.reviewCategories.length || user.reviewCategories.includes(c)}
                  className="size-4.5 flex-none accent-[var(--color-primary)]"
                />
                {CATEGORIES[c].label}
              </label>
            ))}
          </fieldset>
        )}
        {self ? (
          <p className="text-[13px] text-ink-2">เปลี่ยนบทบาทของตัวเองไม่ได้</p>
        ) : (
          <button type="submit" disabled={savingRole} className={primaryBtn}>
            บันทึกบทบาท
          </button>
        )}
        <Result state={roleState} />
      </form>

      <section aria-labelledby="strikes" className="flex flex-col gap-2.5 border-line border-t pt-4">
        <h3 id="strikes" className="font-semibold text-[16px]">
          คำเตือน {user.strikes}/{STRIKES_TO_SUSPEND}
        </h3>
        {strikes.length ? (
          <ul className="flex flex-col gap-2">
            {strikes.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/reports?id=${r.id}`} className="font-semibold">
                  {CATEGORIES[r.category].label}
                </Link>
                <span className="block text-[13px] text-ink-2">
                  {r.note || 'แจ้งเท็จ'} · @{r.reviewer ?? 'บัญชีที่ลบแล้ว'}
                  {r.reviewedAt && ` · ${thaiDateTime(r.reviewedAt)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">ไม่มีรายงานเท็จ</p>
        )}
        {suspended && user.suspendedUntil && (
          <p className="text-[#9A2B16]">พักการแจ้งถึง {thaiDateTime(user.suspendedUntil)}</p>
        )}
        <div className="flex flex-col gap-2">
          {user.strikes > 0 && (
            <button type="button" disabled={sending} onClick={() => penalise('clear')} className={quietBtn}>
              ล้างคำเตือน
            </button>
          )}
          {suspended ? (
            <button type="button" disabled={sending} onClick={() => penalise('lift')} className={quietBtn}>
              ยกเลิกการพัก
            </button>
          ) : (
            <button type="button" disabled={sending} onClick={() => penalise('suspend')} className={dangerBtn}>
              พักการแจ้ง {SUSPEND_DAYS} วัน
            </button>
          )}
        </div>
        <Result state={penalty} />
      </section>

      <section aria-labelledby="sent" className="flex flex-col gap-2 border-line border-t pt-4">
        <h3 id="sent" className="font-semibold text-[16px]">
          รายงานที่ส่ง
        </h3>
        {user.reports.length ? (
          <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
            {user.reports.map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <Link href={`/admin/reports?id=${r.id}`} className="truncate text-ink">
                  {CATEGORIES[r.category].short} · {r.detail}
                </Link>
                <span className="flex-none text-[13px] text-ink-2">{STATUSES[r.status].label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">ยังไม่เคยแจ้ง</p>
        )}
      </section>

      {user.log.length > 0 && (
        <section aria-labelledby="acc-log" className="flex flex-col gap-2 border-line border-t pt-4">
          <h3 id="acc-log" className="font-semibold text-[16px]">
            สิ่งที่ทำกับบัญชีนี้
          </h3>
          <ul className="flex flex-col gap-1.5 text-[13.5px]">
            {user.log.map((l) => (
              <li key={l.id}>
                <span className="text-ink-2">{thaiDateTime(l.createdAt)}</span> @{l.actor ?? 'บัญชีที่ลบแล้ว'} {l.summary}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
