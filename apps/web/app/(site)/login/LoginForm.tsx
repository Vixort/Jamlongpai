'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Field, FormError, SubmitButton } from '../../_components/site/Field';
import { type FormState, login } from '../../_lib/auth/actions';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormError>{state.error}</FormError>
      <Field
        label="ชื่อผู้ใช้หรืออีเมล"
        name="identifier"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state.values?.identifier}
        key={`id-${state.values?.identifier ?? ''}`}
      />
      <Field label="รหัสผ่าน" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton pending={pending}>เข้าสู่ระบบ</SubmitButton>
      <p className="text-center text-[15px] text-ink-body">
        ยังไม่มีบัญชี?{' '}
        <Link href={`/signup${next !== '/menu' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold">
          สมัครสมาชิก
        </Link>
      </p>
    </form>
  );
}
