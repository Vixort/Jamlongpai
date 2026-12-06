'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Said where a stamp would have been earned: stamps are kept only for people with an account. */
export function SignInForStamps({ className = '', link = 'underline' }: { className?: string; link?: string }) {
  const next = encodeURIComponent(usePathname());
  return (
    <p className={className}>
      เข้าสู่ระบบเพื่อเก็บแสตมป์{' '}
      <Link
        href={`/login?next=${next}`}
        className={`inline-flex min-h-11 items-center font-semibold text-inherit ${link}`}
      >
        เข้าสู่ระบบ
      </Link>{' '}
      หรือ{' '}
      <Link
        href={`/signup?next=${next}`}
        className={`inline-flex min-h-11 items-center font-semibold text-inherit ${link}`}
      >
        สมัครสมาชิก
      </Link>
    </p>
  );
}
