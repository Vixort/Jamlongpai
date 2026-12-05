'use client';

import Link from 'next/link';
import { startTransition, useActionState } from 'react';
import type { Agency } from '../../_lib/admin/forward';
import { type ForwardState, saveAgency } from '../../_lib/admin/forward-actions';
import { CATEGORIES, CATEGORY_IDS } from '../../_lib/reports/labels';
import { card, input, primaryBtn } from '../ui';

/** Adds an agency, or changes the chosen one (admins only). */
export function AgencyForm({ agency }: { agency: Agency | null }) {
  const [state, action, pending] = useActionState<ForwardState, FormData>(saveAgency, {});
  return (
    <form
      className={`flex flex-col gap-4 p-4.5 text-[14.5px] ${card}`}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold text-[17px]">{agency ? 'แก้ไขหน่วยงาน' : 'เพิ่มหน่วยงาน'}</h2>
        {agency && (
          <Link href="/admin/forward?tab=agencies" className="font-semibold">
            เพิ่มใหม่
          </Link>
        )}
      </div>
      <input type="hidden" name="id" value={agency?.id ?? ''} />
      {(
        [
          ['name', 'ชื่อ', agency?.name, 100],
          ['contact', 'ช่องทางติดต่อ', agency?.contact, 200],
        ] as const
      ).map(([name, label, value, max]) => (
        <div key={name} className="flex flex-col gap-1.5">
          <label htmlFor={`ag-${name}`} className="font-semibold">
            {label}
          </label>
          <input
            id={`ag-${name}`}
            name={name}
            defaultValue={value}
            maxLength={max}
            aria-invalid={state.fields?.[name] ? true : undefined}
            className={input}
          />
          {state.fields?.[name] && <p className="font-medium text-alert">{state.fields[name]}</p>}
        </div>
      ))}
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-semibold">รับเรื่องประเภท</legend>
        {CATEGORY_IDS.map((c) => (
          <label key={c} className="flex min-h-8 cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              name="category"
              value={c}
              defaultChecked={agency?.categories.includes(c)}
              className="size-4.5 flex-none accent-[var(--color-primary)]"
            />
            {CATEGORIES[c].label}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-8 cursor-pointer items-center gap-2.5 border-line border-t pt-3">
        <input
          type="checkbox"
          name="active"
          defaultChecked={agency?.active ?? true}
          className="size-4.5 flex-none accent-[var(--color-primary)]"
        />
        ยังส่งเรื่องให้หน่วยงานนี้
      </label>
      {state.error && (
        <p role="alert" className="font-medium text-alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={primaryBtn}>
        บันทึก
      </button>
    </form>
  );
}
