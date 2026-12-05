import { notFound } from 'next/navigation';
import { requireRole } from '../../../_lib/admin/access';
import { newsForEdit, newsState } from '../../../_lib/admin/news';
import { UUID } from '../../../_lib/reports/queries';
import { isEditor } from '../../../_lib/roles';
import { NewsEditor } from './NewsEditor';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(`/admin/news/${id}`, isEditor);
  const n = UUID.test(id) ? await newsForEdit(id) : null;
  if (!n) notFound();
  return (
    <NewsEditor
      key={n.id}
      id={n.id}
      base={n.updatedAt.getTime()}
      state={newsState(n)}
      publishedAt={n.publishedAt?.toISOString() ?? null}
      seen={n.publishedAt !== null && n.publishedAt <= new Date()}
      initial={{
        title: n.title,
        slug: n.slug,
        summary: n.summary,
        body: n.body,
        hazard: n.hazard ?? '',
        coverUrl: n.coverUrl ?? '',
        coverCredit: n.coverCredit ?? '',
        sourceName: n.sourceName ?? '',
        sourceUrl: n.sourceUrl ?? '',
      }}
    />
  );
}
