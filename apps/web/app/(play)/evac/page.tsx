import type { Metadata } from 'next';
import { requireUser } from '../../_lib/auth/session';
import { Host } from './Host';

export const metadata: Metadata = {
  title: 'ศูนย์อพยพป่วน! — เกมทีมหลายผู้เล่น',
  description: 'สองทีมแข่งจัดถุงยังชีพให้ผู้อพยพ เล่นบนจอใหญ่ ใช้มือถือเป็นจอย',
};

/** Only a signed-in member can open a room; players joining with the code need no account. */
export default async function EvacPage() {
  await requireUser('/evac');
  return <Host />;
}
