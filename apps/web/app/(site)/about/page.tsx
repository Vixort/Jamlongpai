import type { Metadata } from 'next';
import { ComingSoon } from '../../_components/site/ComingSoon';

export const metadata: Metadata = { title: 'เกี่ยวกับโครงการ · จำลองภัย' };

export default function Page() {
  return (
    <ComingSoon
      title="เกี่ยวกับโครงการจำลองภัย"
      lead="เว็บไซต์เพื่อการศึกษาที่ให้ทุกคนลองจำลองภัยพิบัติบนเมืองจริง และเข้าใจว่าทำไมผลถึงออกมาแบบนั้น"
      phase="P7"
      items={['ที่มาและเป้าหมายของโครงการ', 'วิธีที่แบบจำลองคำนวณน้ำท่วม และข้อจำกัด', 'แหล่งข้อมูลและสัญญาอนุญาต', 'ช่องทางติดต่อทีม']}
    />
  );
}
