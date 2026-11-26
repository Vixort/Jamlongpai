import type { Metadata } from 'next';
import { ComingSoon } from '../../../_components/site/ComingSoon';
import { requireUser } from '../../../_lib/auth/session';

export const metadata: Metadata = { title: 'รายงานของฉัน · จำลองภัย' };

export default async function Page() {
  await requireUser('/reports/mine');
  return (
    <ComingSoon
      title="รายงานของฉัน"
      lead="ติดตามจุดเสี่ยงที่คุณแจ้งว่าถึงขั้นไหนแล้ว"
      phase="N1"
      items={['รายการจุดที่แจ้ง พร้อมสถานะ: รอตรวจ ยืนยันแล้ว ส่งต่อหน่วยงาน แก้ไขแล้ว', 'แก้ไขหรือลบรายงานที่ยังไม่ได้ตรวจ']}
    />
  );
}
