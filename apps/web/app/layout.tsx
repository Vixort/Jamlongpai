import type { Metadata } from 'next';
import { Anuphan, IBM_Plex_Mono, IBM_Plex_Sans_Thai_Looped } from 'next/font/google';
import './globals.css';

const heading = Anuphan({ subsets: ['thai', 'latin'], weight: ['500', '600', '700'], variable: '--font-heading' });
const body = IBM_Plex_Sans_Thai_Looped({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
});
// Only numbers use it, so it isn't worth a preload ahead of the Thai fonts.
const num = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500'], variable: '--font-num', preload: false });

export const metadata: Metadata = {
  title: 'จำลองภัย — เรียนรู้ภัยพิบัติผ่านแบบจำลองเมือง',
  description: 'เลือกพื้นที่ ลองจำลองน้ำท่วมและภัยอื่นๆ บนแบบจำลองเมือง 3 มิติ และดูประวัติภัยที่เคยเกิดขึ้นจริง',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${heading.variable} ${body.variable} ${num.variable}`}>
      <body>{children}</body>
    </html>
  );
}
