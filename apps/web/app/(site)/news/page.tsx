import type { Metadata } from 'next';
import { NewsCard, NewsLead } from '../../_components/news/NewsBlocks';
import { listNews } from '../../_lib/content';

export const metadata: Metadata = {
  title: 'ข่าวสาร · จำลองภัย',
  description: 'ข่าวและประกาศจากทีมจำลองภัย อ่านได้ทันทีโดยไม่ต้องสมัคร',
};

export const revalidate = 300;

export default async function NewsPage() {
  const [lead, ...rest] = await listNews();
  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-4 py-10 md:px-8 md:py-14 xl:px-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-balance font-bold text-[30px] md:text-[38px]">ข่าวสาร</h1>
        <p className="max-w-[40em] text-ink-body">ข่าวและประกาศจากทีมจำลองภัย ทุกเรื่องระบุแหล่งที่มา และรูปทุกรูปมีเครดิต</p>
      </div>
      {lead ? (
        <>
          <NewsLead n={lead} />
          {rest.length > 0 && (
            <section aria-labelledby="more-h" className="flex flex-col gap-4">
              <h2 id="more-h" className="font-bold text-[22px]">
                ข่าวก่อนหน้า
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((n) => (
                  <li key={n.slug}>
                    <NewsCard n={n} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <p className="rounded-2xl border border-line bg-surface p-6 text-ink-body">
          ยังไม่มีข่าวในตอนนี้ หรือระบบดึงข่าวไม่ได้ชั่วคราว ลองกลับมาใหม่อีกครั้ง
        </p>
      )}
    </div>
  );
}
