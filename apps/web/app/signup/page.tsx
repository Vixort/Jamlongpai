import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '../_components/site/AuthShell';
import { getCurrentUser } from '../_lib/auth/session';
import { safeNext } from '../_lib/auth/validate';
import { photos } from '../_lib/photos';
import { SignupForm } from './SignupForm';

export const metadata: Metadata = { title: 'สมัครสมาชิก · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <AuthShell
      photo={photos.floodSandbag}
      kicker="สมัครฟรี"
      headline="ช่วยกันบอกว่าตรงไหนเสี่ยง เพื่อนบ้านจะได้เตรียมตัวทัน"
      strip={[photos.floodShelter, photos.quakeUsar, photos.wildfire]}
      title="สมัครสมาชิก"
      lead="สมัครฟรี สมาชิกแจ้งจุดเสี่ยงและติดตามรายงานของตัวเองได้"
    >
      <SignupForm next={next} />
    </AuthShell>
  );
}
