'use client';

import { type InputHTMLAttributes, useId, useState } from 'react';
import { NavIcon } from './nav';

/**
 * A labelled text field with a hint and an error under it, both read out with the field.
 * Password fields get a show/hide button.
 */
export function Field({
  label,
  hint,
  error,
  type = 'text',
  ...input
}: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [show, setShow] = useState(false);
  const pw = type === 'password';
  const described = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-[15px] text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={pw && show ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className={`min-h-12 w-full rounded-[12px] border bg-white px-3.5 text-[17px] text-ink outline-none focus-visible:border-primary ${
            pw ? 'pr-12' : ''
          } ${error ? 'border-alert' : 'border-line'}`}
          {...input}
        />
        {pw && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            aria-pressed={show}
            className="absolute top-0.5 right-0.5 flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-ink-2 hover:bg-paper"
          >
            <NavIcon>
              {show ? (
                <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.6 9.6 0 0 1 12 5c5 0 8.5 4.5 9.5 7a12.6 12.6 0 0 1-2.9 4M6.2 6.6C4.3 7.9 3 9.8 2.5 12c1 2.5 4.5 7 9.5 7a9.8 9.8 0 0 0 4.3-1" />
              ) : (
                <path d="M2.5 12c1-2.5 4.5-7 9.5-7s8.5 4.5 9.5 7c-1 2.5-4.5 7-9.5 7s-8.5-4.5-9.5-7ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
              )}
            </NavIcon>
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-[14px] text-ink-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="font-medium text-[14px] text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-[12px] bg-alert-tint px-4 py-3 font-medium text-[15px] text-alert">
      {children}
    </p>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-primary px-5 font-semibold text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? 'กำลังดำเนินการ…' : children}
    </button>
  );
}

/** The card the sign-in and sign-up forms sit in. */
export function AuthCard({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-6 px-4 py-10 md:py-16">
      <div className="flex flex-col gap-2">
        <h1 className="font-bold text-[30px]">{title}</h1>
        <p className="text-ink-body">{lead}</p>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-5 md:p-6">{children}</div>
    </div>
  );
}
