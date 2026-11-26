'use client';

import { useActionState } from 'react';
import { Field, FormError } from '../../_components/site/Field';
import { changePassword, deleteAccount, type FormState } from '../../_lib/auth/actions';
import { PASSWORD_MIN } from '../../_lib/auth/validate';

const btn =
  'flex min-h-12 w-fit cursor-pointer items-center justify-center rounded-full px-5 font-semibold disabled:cursor-wait disabled:opacity-70';

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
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
        hint={`อย่างน้อย ${PASSWORD_MIN} ตัว เครื่องอื่นที่เข้าสู่ระบบอยู่จะถูกออกจากระบบ`}
        error={f.password}
        minLength={PASSWORD_MIN}
        required
      />
      <button type="submit" disabled={pending} className={`${btn} bg-primary text-white hover:bg-primary-strong`}>
        {pending ? 'กำลังเปลี่ยน…' : 'เปลี่ยนรหัสผ่าน'}
      </button>
    </form>
  );
}

export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  const f = state.fields ?? {};
  return (
    <details className="group" open={Boolean(state.fields || state.error)}>
      <summary
        className={`${btn} list-none border border-alert text-alert hover:bg-alert-tint [&::-webkit-details-marker]:hidden`}
      >
        ลบบัญชีของฉัน
      </summary>
      <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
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
