'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Field, FormError, SubmitButton } from '../../_components/site/Field';
import { type FormState, signup } from '../../_lib/auth/actions';
import { PASSWORD_MIN } from '../../_lib/auth/validate';

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signup, {});
  const f = state.fields ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormError>{state.error}</FormError>
      <Field
        label="ชื่อผู้ใช้"
        name="username"
        hint="3–24 ตัว ใช้ a–z, 0–9 และ _ ชื่อนี้คนอื่นจะเห็นแทนชื่อจริง"
        error={f.username}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        minLength={3}
        maxLength={24}
        required
        defaultValue={v.username}
        key={`u-${v.username ?? ''}`}
      />
      <Field
        label="อีเมล"
        name="email"
        type="email"
        hint="ใช้เข้าสู่ระบบ ไม่แสดงให้คนอื่นเห็น"
        error={f.email}
        autoComplete="email"
        required
        defaultValue={v.email}
        key={`e-${v.email ?? ''}`}
      />
      <Field
        label="รหัสผ่าน"
        name="password"
        type="password"
        hint={`อย่างน้อย ${PASSWORD_MIN} ตัว ประโยคยาวๆ ที่จำง่ายปลอดภัยกว่าคำสั้นที่ซับซ้อน`}
        error={f.password}
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        required
      />
      <div className="flex flex-col gap-1.5">
        <label className="flex cursor-pointer items-start gap-3 text-[15px] text-ink-body">
          <input
            type="checkbox"
            name="terms"
            required
            aria-invalid={f.terms ? true : undefined}
            aria-describedby={f.terms ? 'terms-err' : undefined}
            className="mt-1 size-5 flex-none accent-[var(--jlp-primary)]"
          />
          <span>
            ฉันอ่านและยอมรับ{' '}
            <Link href="/privacy" target="_blank" className="font-semibold">
              นโยบายความเป็นส่วนตัว
            </Link>{' '}
            และ{' '}
            <Link href="/terms" target="_blank" className="font-semibold">
              ข้อตกลงการใช้งาน
            </Link>
          </span>
        </label>
        {f.terms && (
          <p id="terms-err" className="font-medium text-[14px] text-alert">
            {f.terms}
          </p>
        )}
      </div>
      <SubmitButton pending={pending}>สมัครสมาชิก</SubmitButton>
      <p className="text-center text-[15px] text-ink-body">
        มีบัญชีแล้ว?{' '}
        <Link href={`/login${next !== '/menu' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold">
          เข้าสู่ระบบ
        </Link>
      </p>
    </form>
  );
}
