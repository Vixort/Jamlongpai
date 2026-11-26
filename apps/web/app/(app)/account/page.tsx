import type { Metadata } from 'next';
import { logout, signOutDevice } from '../../_lib/auth/actions';
import { listSessions, requireUser } from '../../_lib/auth/session';
import { ChangePasswordForm, DeleteAccountForm } from './AccountForms';

export const metadata: Metadata = { title: 'บัญชีของฉัน · จำลองภัย' };

const ROLE: Record<string, string> = {
  moderator: 'ผู้ตรวจรายงาน',
  admin: 'ผู้ดูแลระบบ',
  agency: 'หน่วยงาน',
};

const thaiDate = (d: Date) => d.toLocaleDateString('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' });

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 md:p-6">
      <h2 className="font-bold text-[20px]">{title}</h2>
      {children}
    </section>
  );
}

const smallBtn =
  'flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 font-semibold text-[15px] text-ink hover:bg-paper';

export default async function Page() {
  const me = await requireUser('/account');
  const devices = await listSessions(me.id);
  const others = devices.filter((d) => d.id !== me.sessionId);

  return (
    <div className="flex w-full max-w-[760px] flex-col gap-5 px-4 py-8 md:px-0 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-bold text-[30px] md:text-[34px]">บัญชีของฉัน</h1>
        <form action={logout}>
          <button type="submit" className={smallBtn}>
            ออกจากระบบ
          </button>
        </form>
      </div>

      <Section title="ข้อมูลบัญชี">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[16px]">
          <dt className="text-ink-2">ชื่อผู้ใช้</dt>
          <dd className="min-w-0 break-words font-semibold">@{me.username}</dd>
          <dt className="text-ink-2">อีเมล</dt>
          <dd className="min-w-0 break-words">{me.email}</dd>
          <dt className="text-ink-2">สมัครเมื่อ</dt>
          <dd>{thaiDate(me.createdAt)}</dd>
          {ROLE[me.role] && (
            <>
              <dt className="text-ink-2">บทบาท</dt>
              <dd>{ROLE[me.role]}</dd>
            </>
          )}
        </dl>
        <p className="text-[14px] text-ink-2">การแก้ชื่อที่แสดงและอีเมลจะตามมาพร้อมระบบยืนยันอีเมล</p>
      </Section>

      <Section title="เครื่องที่เข้าสู่ระบบอยู่">
        <ul className="flex flex-col divide-y divide-line">
          {devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="font-semibold">
                  {d.userAgent ?? 'อุปกรณ์ไม่ทราบชื่อ'}
                  {d.id === me.sessionId && (
                    <span className="ml-2 rounded-full bg-primary-tint px-2 py-0.5 font-medium text-[13px] text-primary-strong">
                      เครื่องนี้
                    </span>
                  )}
                </p>
                <p className="text-[14px] text-ink-2">เข้าสู่ระบบเมื่อ {thaiDate(d.createdAt)}</p>
              </div>
              {d.id !== me.sessionId && (
                <form action={signOutDevice}>
                  <input type="hidden" name="id" value={d.id} />
                  <button type="submit" aria-label={`ออกจากระบบ ${d.userAgent ?? 'อุปกรณ์นี้'}`} className={smallBtn}>
                    ออกจากระบบ
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {others.length > 1 && (
          <form action={signOutDevice}>
            <input type="hidden" name="id" value="others" />
            <button type="submit" className={smallBtn}>
              ออกจากระบบเครื่องอื่นทั้งหมด ({others.length})
            </button>
          </form>
        )}
      </Section>

      <Section title="เปลี่ยนรหัสผ่าน">
        <ChangePasswordForm />
      </Section>

      <Section title="ลบบัญชี">
        <p className="text-ink-body">ลบบัญชีและข้อมูลการเข้าสู่ระบบทั้งหมดของคุณออกจากระบบทันที กู้คืนไม่ได้</p>
        <DeleteAccountForm username={me.username} />
      </Section>
    </div>
  );
}
