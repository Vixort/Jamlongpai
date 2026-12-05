import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleView } from '../../../../_components/news/ArticleView';
import { requireRole } from '../../../../_lib/admin/access';
import { newsForEdit } from '../../../../_lib/admin/news';
import { toNews } from '../../../../_lib/content';
import { UUID } from '../../../../_lib/reports/queries';
import { isEditor } from '../../../../_lib/roles';

export const metadata: Metadata = { title: 'ดูตัวอย่างข่าว · จำลองภัย', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** A saved story as readers would see it, published or not; editors only. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(`/news/preview/${id}`, isEditor);
  const row = UUID.test(id) ? await newsForEdit(id) : null;
  if (!row) notFound();
  return (
    <>
      <p className="flex flex-wrap items-center justify-center gap-x-3 bg-[#FCE9C8] px-4 py-2 text-[#7A4D0B] text-[15px]">
        ตัวอย่างสำหรับทีมเท่านั้น
        <Link href={`/admin/news/${id}`} className="font-semibold text-[#7A4D0B]">
          กลับไปแก้ไข
        </Link>
      </p>
      <ArticleView n={toNews(row)} more={[]} />
    </>
  );
}
