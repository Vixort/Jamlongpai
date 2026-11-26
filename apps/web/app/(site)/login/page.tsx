import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthCard } from '../../_components/site/Field';
import { getCurrentUser } from '../../_lib/auth/session';
import { safeNext } from '../../_lib/auth/validate';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthCard title="เข้าสู่ระบบ" lead="เข้าสู่ระบบเพื่อแจ้งจุดเสี่ยงและติดตามรายงานของคุณ การจำลองและอ่านข่าวใช้ได้โดยไม่ต้องเข้าสู่ระบบ">
      <LoginForm next={next} />
    </AuthCard>
  );
}
