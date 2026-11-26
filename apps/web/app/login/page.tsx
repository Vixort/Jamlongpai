import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '../_components/site/AuthShell';
import { getCurrentUser } from '../_lib/auth/session';
import { safeNext } from '../_lib/auth/validate';
import { photos } from '../_lib/photos';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthShell
      photo={photos.skyline}
      kicker="ยินดีต้อนรับกลับมา"
      headline="ซ้อมรับมือภัยในเมืองของเรา ก่อนเจอเหตุการณ์จริง"
      strip={[photos.floodStreet, photos.quakeRescue, photos.haze]}
      title="เข้าสู่ระบบ"
      lead="เข้าสู่ระบบเพื่อแจ้งจุดเสี่ยงและติดตามรายงานของคุณ การจำลองและอ่านข่าวใช้ได้โดยไม่ต้องเข้าสู่ระบบ"
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
