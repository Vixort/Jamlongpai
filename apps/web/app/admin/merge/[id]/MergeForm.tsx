'use client';

import { useActionState } from 'react';
import { type DecideState, mergeReport } from '../../../_lib/admin/actions';
import { primaryBtn } from '../../ui';

export function MergeForm({ id, into }: { id: string; into: string }) {
  const [state, action, pending] = useActionState<DecideState, FormData>(mergeReport, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="into" value={into} />
      <button type="submit" disabled={pending} className={primaryBtn}>
        รวมรายงาน
      </button>
      {state.error && (
        <p role="alert" className="font-medium text-[14px] text-alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
