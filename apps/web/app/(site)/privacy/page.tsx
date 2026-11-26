import type { Metadata } from 'next';
import { ComingSoon } from '../../_components/site/ComingSoon';

export const metadata: Metadata = { title: 'นโยบายความเป็นส่วนตัว · จำลองภัย' };

export default function Page() {
  return (
    <ComingSoon
      title="นโยบายความเป็นส่วนตัว"
      lead="เราจะเก็บข้อมูลเท่าที่จำเป็นตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล (PDPA) ฉบับร่างจะมาพร้อมระบบบัญชีผู้ใช้"
      phase="S3"
      items={['ข้อมูลที่เก็บเมื่อสมัครสมาชิกและแจ้งจุดเสี่ยง', 'เก็บนานแค่ไหน ใครเห็นได้บ้าง', 'วิธีขอดู แก้ไข หรือลบข้อมูลของคุณ']}
    />
  );
}
