import type { Metadata } from 'next';
import Image from 'next/image';
import { Reveal } from '../../_components/motion/Reveal';
import { Avatar } from '../../_components/site/AccountMenu';
import { signOutDevice } from '../../_lib/auth/actions';
import { listSessions, requireUser } from '../../_lib/auth/session';
import { ChangePasswordForm, DeleteAccountForm, DisplayNameForm } from './AccountForms';
import { SceneQuality } from './SceneQuality';

export const metadata: Metadata = { title: 'บัญชีของฉัน · จำลองภัย' };

const ROLE: Record<string, string> = {
  moderator: 'ผู้ตรวจรายงาน',
  admin: 'ผู้ดูแลระบบ',
  agency: 'หน่วยงาน',
};

const thaiDate = (d: Date) => d.toLocaleDateString('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' });

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 md:p-7">
      <h2 className="font-bold text-[22px]">{title}</h2>
      {children}
    </section>
  );
}

const smallBtn =
  'flex min-h-11 flex-none cursor-pointer items-center rounded-full border border-line px-4 font-semibold text-[15px] text-ink hover:bg-paper';

export default async function Page() {
  const me = await requireUser('/account');
  const devices = await listSessions(me.id);
  const others = devices.filter((d) => d.id !== me.sessionId);

  return (
    <>
      <section className="relative overflow-hidden bg-[#0E1F1D] text-[#F2F6F4]">
        <Image
          src="/home/sim-dindaeng.webp"
          alt=""
          width={1600}
          height={668}
          sizes="45vw"
          className="absolute inset-y-0 right-0 hidden h-full w-[45%] object-cover object-[78%_40%] md:block"
        />
        <div className="relative mx-auto flex max-w-[1920px] items-center gap-4 px-4 py-6 md:gap-6 md:px-8 md:py-9 xl:px-12">
          <Avatar name={me.username} size={72} />
          <div className="flex min-w-0 flex-col gap-1 md:max-w-[48%]">
            <h1 className="font-bold text-[28px] md:text-[36px]">บัญชีของฉัน</h1>
            <p className="break-words text-[#C9D6D1]">
              {me.displayName || me.username} เป็นสมาชิกตั้งแต่ {thaiDate(me.createdAt)}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-4 py-6 md:px-8 md:py-9 xl:px-12">
        <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-8">
          <div className="flex min-w-0 flex-col gap-5 lg:gap-8">
            <Section title="โปรไฟล์">
              <DisplayNameForm name={me.displayName ?? ''} username={me.username} />
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                <dt className="text-ink-2">ชื่อผู้ใช้</dt>
                <dd className="min-w-0 break-words font-semibold">@{me.username}</dd>
                <dt className="text-ink-2">อีเมล</dt>
                <dd className="min-w-0 break-words">{me.email}</dd>
                {ROLE[me.role] && (
                  <>
                    <dt className="text-ink-2">บทบาท</dt>
                    <dd>{ROLE[me.role]}</dd>
                  </>
                )}
              </dl>
            </Section>
            <Section title="ภาพเมืองจำลอง">
              <SceneQuality />
            </Section>
          </div>

          <Section title="ความปลอดภัย">
            <div className="border-line border-b pb-5">
              <ChangePasswordForm />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h3 className="font-semibold text-[16px]">เครื่องที่เข้าสู่ระบบอยู่</h3>
              {others.length > 1 && (
                <form action={signOutDevice}>
                  <input type="hidden" name="id" value="others" />
                  <button
                    type="submit"
                    className="min-h-11 cursor-pointer font-semibold text-[15px] text-primary underline underline-offset-4 hover:text-primary-strong"
                  >
                    ออกจากเครื่องอื่นทั้งหมด ({others.length})
                  </button>
                </form>
              )}
            </div>
            <Reveal as="ul" className="flex flex-col gap-3.5">
              {devices.map((d) => (
                <li key={d.id} className="flex min-h-12 items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{d.userAgent ?? 'อุปกรณ์ไม่ทราบชื่อ'}</p>
                    <p className="text-[15px] text-ink-2">เข้าสู่ระบบเมื่อ {thaiDate(d.createdAt)}</p>
                  </div>
                  {d.id === me.sessionId ? (
                    <span className="flex-none font-semibold text-[15px] text-primary-strong">เครื่องนี้</span>
                  ) : (
                    <form action={signOutDevice} className="flex-none">
                      <input type="hidden" name="id" value={d.id} />
                      <button type="submit" aria-label={`ออกจากระบบ ${d.userAgent ?? 'อุปกรณ์นี้'}`} className={smallBtn}>
                        ออกจากระบบ
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </Reveal>
          </Section>
        </div>

        <section aria-label="ลบบัญชี" className="border-line border-t pt-6">
          <DeleteAccountForm username={me.username} />
        </section>
      </div>
    </>
  );
}
