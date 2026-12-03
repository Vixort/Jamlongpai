'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { ReportFields } from '../../../../_components/reports/ReportFields';
import { FormError } from '../../../../_components/site/Field';
import { type ReportFormState, updateReport } from '../../../../_lib/reports/actions';

export function EditReportForm({
  id,
  defaults,
  photoUrl,
}: {
  id: string;
  defaults: { category: string; detail: string; depth: string; observedAt: string };
  photoUrl: string | null;
}) {
  const [state, action, pending] = useActionState<ReportFormState, FormData>(updateReport, {});
  const [photo, setPhoto] = useState<File | null>(null);
  // Once saved, the new photo is the report's photo: drop the local copy.
  useEffect(() => {
    if (state.ok) setPhoto(null);
  }, [state]);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set('id', id);
        if (photo) fd.set('photo', photo);
        // Sent by hand (not `<form action>`) so React doesn't clear the fields when the server says no.
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <FormError>{state.error}</FormError>
      {state.ok && (
        <p
          role="status"
          className="rounded-[12px] bg-primary-tint px-4 py-3 font-medium text-[15px] text-primary-strong"
        >
          {state.ok}
        </p>
      )}
      <ReportFields
        defaults={defaults}
        errors={state.fields}
        photo={photo}
        onPhoto={setPhoto}
        existingPhotoUrl={photoUrl}
      />
      <button
        type="submit"
        disabled={pending}
        className="flex min-h-12 w-fit cursor-pointer items-center rounded-full bg-primary px-6 font-semibold text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? 'กำลังบันทึก…' : 'บันทึก'}
      </button>
    </form>
  );
}
