import type { Metadata } from 'next';
import { requireUser } from '../../_lib/auth/session';
import { Host } from './Host';

export const metadata: Metadata = {
  title: 'น้ำมา! — เกมหลายผู้เล่น',
  description: 'วิ่งหนีคลื่น ป่วนเพื่อน ช่วยคนแก่ขึ้นรถกู้ภัย เล่นบนจอใหญ่ ใช้มือถือเป็นจอย',
};

/** Only a signed-in member can open a room; players joining with the code need no account. */
export default async function FloodPage() {
  await requireUser('/flood');
  return <Host />;
}
