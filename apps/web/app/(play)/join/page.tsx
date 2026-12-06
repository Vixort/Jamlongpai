import type { Metadata } from 'next';
import { JoinFlow } from './JoinFlow';

export const metadata: Metadata = {
  title: 'เข้าห้องเกม',
  description: 'ใส่รหัสห้อง 6 หลักจากจอใหญ่ แล้วใช้มือถือเป็นจอยของเกมในห้องนั้น',
};

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return <JoinFlow initialCode={/^\d{6}$/.test(code ?? '') ? (code as string) : ''} />;
}
