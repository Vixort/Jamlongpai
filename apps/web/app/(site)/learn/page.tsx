import type { Metadata } from 'next';
import { ComingSoon } from '../../_components/site/ComingSoon';

export const metadata: Metadata = { title: 'เรียนรู้ · จำลองภัย' };

export default function Page() {
  return (
    <ComingSoon
      title="บทเรียนสั้นๆ"
      lead="อ่านจบใน 5 นาที เหมาะกับนักเรียน ครู และคนที่อยากเข้าใจภัยใกล้ตัว"
      phase="P5"
      items={[
        'ทำไมกรุงเทพฯ น้ำท่วมง่าย ทั้งที่มีท่อระบายน้ำ',
        'ไฟป่าลามเร็วขึ้นเมื่อขึ้นเนินจริงไหม',
        'อยู่ตึกสูงตอนแผ่นดินไหว ควรทำอะไรก่อน',
        'ปุ่มลองเปิดแบบจำลองที่ตรงกับบทเรียน',
      ]}
    />
  );
}
