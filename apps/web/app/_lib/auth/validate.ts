/** Field rules shared by the forms (hints) and the server (the real check). */

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export function cleanUsername(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase();
}

export function cleanEmail(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase();
}

export function usernameError(u: string): string | null {
  if (!u) return 'กรอกชื่อผู้ใช้';
  if (!USERNAME_RE.test(u)) return 'ชื่อผู้ใช้ต้องยาว 3–24 ตัว ใช้ได้เฉพาะ a–z, 0–9 และ _';
  return null;
}

export function emailError(e: string): string | null {
  if (!e) return 'กรอกอีเมล';
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'รูปแบบอีเมลไม่ถูกต้อง';
  return null;
}

export function passwordError(p: string, username?: string): string | null {
  if (p.length < PASSWORD_MIN) return `รหัสผ่านต้องยาวอย่างน้อย ${PASSWORD_MIN} ตัว`;
  if (p.length > PASSWORD_MAX) return `รหัสผ่านยาวได้ไม่เกิน ${PASSWORD_MAX} ตัว`;
  if (username && p.toLowerCase().includes(username)) return 'รหัสผ่านต้องไม่มีชื่อผู้ใช้อยู่ในนั้น';
  return null;
}

export const DISPLAY_NAME_MAX = 40;

/** Any script is fine; control and invisible characters are not, and runs of spaces become one. */
export function cleanDisplayName(v: unknown): string {
  return String(v ?? '')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Only a path on this site, so `?next=` can't send someone to another website after signing in. */
export function safeNext(v: unknown, fallback = '/menu'): string {
  const s = String(v ?? '');
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s : fallback;
}
