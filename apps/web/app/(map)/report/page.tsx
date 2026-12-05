import type { Metadata } from 'next';
import { requireUser } from '../../_lib/auth/session';
import { CATEGORY_IDS } from '../../_lib/reports/labels';
import { listMapReports, UUID } from '../../_lib/reports/queries';
import { ReportClient } from './ReportClient';

export const metadata: Metadata = { title: 'แจ้งจุดเสี่ยง · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ focus?: string; kind?: string }> }) {
  const me = await requireUser('/report');
  const { focus, kind } = await searchParams;
  const reports = await listMapReports(me);
  return (
    <ReportClient
      reports={reports}
      focusId={focus && UUID.test(focus) ? focus : null}
      startKind={CATEGORY_IDS.find((c) => c === kind) ?? null}
      from={me.displayName ?? me.username}
    />
  );
}
