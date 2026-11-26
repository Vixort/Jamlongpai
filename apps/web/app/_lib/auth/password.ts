import 'server-only';
import { hashPassword, verifyPassword } from '@jamlongpai/db/password';

export { hashPassword, needsRehash, verifyPassword } from '@jamlongpai/db/password';

// A real hash to check against when the account doesn't exist, so a wrong username takes as long as
// a wrong password and response times don't reveal which accounts exist.
let dummy: Promise<string> | undefined;
export async function burnTime(password: string): Promise<void> {
  dummy ??= hashPassword('not-a-real-password');
  await verifyPassword(password, await dummy);
}
