import type { Metadata } from 'next';
import { requireUser } from '../../_lib/auth/session';
import { Host } from './Host';

export const metadata: Metadata = {
  title: 'ซิ่งกู้ภัย! — เกมทีมขับเรือกู้ภัย',
  description: 'ทีมละ 2 คน คนขับซิ่งเรือกู้ภัย คนโยนห่วงช่วยคุณยายบนหลังคา แข่งกันถึงศูนย์อพยพ เล่นบนจอใหญ่ ใช้มือถือเป็นจอย',
};

/** Only a signed-in member can open a room; players joining with the code need no account. */
export default async function RallyPage() {
  await requireUser('/rally');
  return <Host />;
}
