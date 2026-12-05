'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { LetterHead } from '../../../../_components/reports/letter';
import { ReportFields, showFirstError } from '../../../../_components/reports/ReportFields';
import { FormError } from '../../../../_components/site/Field';
import { type ReportFormState, updateReport } from '../../../../_lib/reports/actions';
import { CATEGORIES, type Category } from '../../../../_lib/reports/labels';

export function EditReportForm({
  id,
  defaults,
  photoUrl,
  asked,
  sent,
  from,
}: {
  id: string;
  defaults: { category: Category; detail: string; depth: string; observedAt: string };
  photoUrl: string | null;
  /** The team asked for more: saving sends the letter back to them. */
  asked: boolean;
  sent: string;
  from: string;
}) {
  const [state, action, pending] = useActionState<ReportFormState, FormData>(updateReport, {});
  const [category, setCategory] = useState(defaults.category);
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    // Once saved, the new photo is the report's photo: drop the local copy.
    if (state.ok) setPhoto(null);
    else showFirstError(form.current);
  }, [state]);

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set('id', id);
        if (photo) fd.set('photo', photo);
        // Sent by hand (not `<form action>`) so React doesn't clear the fields when the server says no.
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-7"
    >
      <LetterHead category={category} title={CATEGORIES[category].label}>
        <p className="text-[15px] text-ink-2">ส่งเมื่อ {sent}</p>
      </LetterHead>
      <FormError>{state.error}</FormError>
      <ReportFields
        category={category}
        onCategory={setCategory}
        defaults={defaults}
        errors={state.fields}
        photo={photo}
        onPhoto={setPhoto}
        existingPhotoUrl={photoUrl}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-hand font-medium text-[19px]">จาก {from}</p>
        <button
          type="submit"
          disabled={pending}
          className="flex min-h-[50px] cursor-pointer items-center rounded-full bg-primary px-7 font-semibold text-[17px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? 'กำลังบันทึก…' : asked ? 'ส่งกลับให้ทีมตรวจ' : 'บันทึก'}
        </button>
      </div>
      {state.ok && (
        <p role="status" className="rounded-md bg-primary-tint px-4 py-3 font-medium text-primary-strong">
          {state.ok}
        </p>
      )}
    </form>
  );
}
