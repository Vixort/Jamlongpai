import type { Metadata } from 'next';
import { Host } from './Host';

export const metadata: Metadata = {
  title: 'น้ำมา! — เกมหลายผู้เล่น',
  description: 'วิ่งหนีคลื่น ป่วนเพื่อน ช่วยคนแก่ขึ้นรถกู้ภัย เล่นบนจอใหญ่ ใช้มือถือเป็นจอย',
};

export default function FloodPage() {
  return <Host />;
}
