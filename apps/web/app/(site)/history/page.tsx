import type { Metadata } from 'next';
import { HistoryView } from './HistoryView';

export const metadata: Metadata = {
  title: 'ประวัติเหตุการณ์ · จำลองภัย',
  description: 'ภัยพิบัติและอุบัติภัยที่เคยเกิดขึ้นจริงในไทย พร้อมตัวเลข แหล่งที่มา และสิ่งที่ควรทำถ้าเกิดอีก',
};

export const revalidate = 300;

export default function HistoryPage() {
  return <HistoryView />;
}
