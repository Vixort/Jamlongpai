import type { Metadata } from 'next';
import { ComingSoon } from '../../_components/site/ComingSoon';
import { requireUser } from '../../_lib/auth/session';

export const metadata: Metadata = { title: 'แจ้งจุดเสี่ยง · จำลองภัย' };

export default async function Page() {
  await requireUser('/report');
  return (
    <ComingSoon
      title="แจ้งจุดเสี่ยง"
      lead="ปักหมุดจุดเสี่ยงได้ทั่วกรุงเทพฯ บนแผนที่ 2 มิติ เพื่อให้ทีมงานและหน่วยงานนำไปช่วยเหลือ"
      phase="N1"
      items={[
        'แผนที่ 2 มิติทั้งกรุงเทพฯ แตะเพื่อปักหมุด',
        'เลือกประเภท เช่น น้ำท่วมขังซ้ำ ท่ออุดตัน ถนนทรุด แนบรูปได้',
        'ทีมงานและอาสาสมัครจากหน่วยงานตรวจสอบก่อนส่งต่อ',
      ]}
    />
  );
}
