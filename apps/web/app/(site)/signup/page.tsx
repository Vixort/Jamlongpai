import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthCard } from '../../_components/site/Field';
import { getCurrentUser } from '../../_lib/auth/session';
import { safeNext } from '../../_lib/auth/validate';
import { SignupForm } from './SignupForm';

export const metadata: Metadata = { title: 'สมัครสมาชิก · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthCard title="สมัครสมาชิก" lead="สมัครฟรี สมาชิกแจ้งจุดเสี่ยงและติดตามรายงานของตัวเองได้">
      <SignupForm next={next} />
    </AuthCard>
  );
}
