import type { Metadata } from 'next';
import { ComingSoon } from '../../_components/site/ComingSoon';

export const metadata: Metadata = { title: 'ข้อตกลงการใช้งาน · จำลองภัย' };

export default function Page() {
  return (
    <ComingSoon
      title="ข้อตกลงการใช้งาน"
      lead="เงื่อนไขการใช้เว็บไซต์และการแจ้งจุดเสี่ยง ฉบับร่างจะมาพร้อมระบบบัญชีผู้ใช้"
      phase="S3"
      items={[
        'ผลจำลองเป็นค่าประมาณเพื่อการศึกษา ไม่ใช่ระบบเตือนภัย',
        'สิ่งที่ห้ามแจ้ง เช่น ข้อมูลเท็จหรือข้อมูลส่วนตัวของผู้อื่น',
        'การนำข้อมูลจุดเสี่ยงไปใช้โดยหน่วยงาน',
      ]}
    />
  );
}
