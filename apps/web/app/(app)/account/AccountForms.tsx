'use client';

import { useActionState, useEffect } from 'react';
import { Field, FormError } from '../../_components/site/Field';
import { refreshMe } from '../../_components/site/useMe';
import { changeDisplayName, changePassword, deleteAccount, type FormState } from '../../_lib/auth/actions';
import { DISPLAY_NAME_MAX, PASSWORD_MIN } from '../../_lib/auth/validate';

const btn =
  'flex min-h-12 w-fit cursor-pointer items-center justify-center rounded-full px-5 font-semibold disabled:cursor-wait disabled:opacity-70';

const outline =
  'flex min-h-11 flex-none items-center rounded-full border px-5 font-semibold text-[15px] group-open:hidden';

export function DisplayNameForm({ name, username }: { name: string; username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeDisplayName, {});
  // The header shows the name too.
  useEffect(() => {
    if (state.ok) refreshMe();
  }, [state]);
  return (
    <form action={action} className="flex flex-col gap-2" noValidate>
      <div className="flex items-end gap-2.5">
        <div className="min-w-0 flex-1">
          <Field
            label="ชื่อที่แสดง"
            name="displayName"
            autoComplete="nickname"
            placeholder={username}
            defaultValue={state.values?.displayName ?? name}
            maxLength={DISPLAY_NAME_MAX}
          />
        </div>
        <button type="submit" disabled={pending} className={`${btn} bg-primary text-white hover:bg-primary-strong`}>
          บันทึก
        </button>
      </div>
      <FormError>{state.fields?.displayName}</FormError>
      <p role="status" className="font-medium text-[14px] text-primary-strong">
        {state.ok}
      </p>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  const f = state.fields ?? {};
  return (
    <details className="group" open={Boolean(state.fields || state.error || state.ok)}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col">
          <span className="font-semibold">รหัสผ่าน</span>
          <span className="text-[15px] text-ink-2">เมื่อเปลี่ยนแล้ว เครื่องอื่นจะถูกออกจากระบบ</span>
        </span>
        <span className={`${outline} border-line group-hover:bg-paper`}>เปลี่ยนรหัสผ่าน</span>
      </summary>
      <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
        <FormError>{state.error}</FormError>
        {state.ok && (
          <p
            role="status"
            className="rounded-[12px] bg-primary-tint px-4 py-3 font-medium text-[15px] text-primary-strong"
          >
            {state.ok}
          </p>
        )}
        <Field
          label="รหัสผ่านปัจจุบัน"
          name="current"
          type="password"
          autoComplete="current-password"
          error={f.current}
          required
        />
        <Field
          label="รหัสผ่านใหม่"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={`อย่างน้อย ${PASSWORD_MIN} ตัว`}
          error={f.password}
          minLength={PASSWORD_MIN}
          required
        />
        <button type="submit" disabled={pending} className={`${btn} bg-primary text-white hover:bg-primary-strong`}>
          {pending ? 'กำลังเปลี่ยน…' : 'เปลี่ยนรหัสผ่าน'}
        </button>
      </form>
    </details>
  );
}

export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  const f = state.fields ?? {};
  return (
    <details className="group" open={Boolean(state.fields || state.error)}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col">
          <span className="font-semibold text-[17px]">ลบบัญชี</span>
          <span className="text-ink-2">บัญชี รายงาน และรูปที่แนบจะถูกลบทันที กู้คืนไม่ได้</span>
        </span>
        <span className={`${outline} border-alert text-alert group-hover:bg-alert-tint`}>ลบบัญชีของฉัน</span>
      </summary>
      <form action={action} className="mt-4 flex max-w-[520px] flex-col gap-4" noValidate>
        <FormError>{state.error}</FormError>
        <Field
          label={`พิมพ์ชื่อผู้ใช้ ${username} เพื่อยืนยัน`}
          name="confirm"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          error={f.confirm}
          required
        />
        <Field
          label="รหัสผ่าน"
          name="password"
          type="password"
          autoComplete="current-password"
          error={f.password}
          required
        />
        <button type="submit" disabled={pending} className={`${btn} bg-alert text-white hover:opacity-90`}>
          {pending ? 'กำลังลบ…' : 'ลบบัญชีถาวร'}
        </button>
      </form>
    </details>
  );
}
