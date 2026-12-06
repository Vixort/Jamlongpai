import type { Metadata } from 'next';
import { JoinFlow } from './JoinFlow';

export const metadata: Metadata = {
  title: 'เข้าห้องเกม',
  description: 'ใส่รหัสห้อง 6 หลักจากจอใหญ่ แล้วใช้มือถือเป็นจอยของเกมในห้องนั้น',
};

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string; go?: string }> }) {
  const { code, go } = await searchParams;
  const ok = /^\d{6}$/.test(code ?? '');
  // `go=1` comes from the QR code on the big screen: skip the "found the room" step and go straight in.
  return <JoinFlow initialCode={ok ? (code as string) : ''} straightIn={ok && go === '1'} />;
}
