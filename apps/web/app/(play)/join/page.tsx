import type { Metadata } from 'next';
import { Phone } from './Phone';

export const metadata: Metadata = {
  title: 'เข้าห้องเกม น้ำมา!',
  description: 'ใส่รหัสห้องจากจอใหญ่ แต่งตัวละคร แล้วใช้มือถือเป็นจอย',
};

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return <Phone initialCode={/^\d{6}$/.test(code ?? '') ? (code as string) : ''} />;
}
