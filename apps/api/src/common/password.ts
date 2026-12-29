import { randomBytes, scrypt } from 'node:crypto';
import { safeEqualHex } from './crypto';

const scramble = (password: string, salt: string) =>
  new Promise<string>((done, fail) => scrypt(password, Buffer.from(salt, 'hex'), 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 }, (e, key) => (e ? fail(e) : done(key.toString('hex')))));

/** salt.hash. The password can't be read back from it. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `${salt}.${await scramble(password, salt)}`;
}

/** Without a stored one it takes as long and says no, so the time doesn't tell who exists. */
export async function isPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [salt = '', hash = ''] = (stored ?? `${'00'.repeat(16)}.${'00'.repeat(32)}`).split('.');
  return safeEqualHex(await scramble(password, salt), hash) && !!stored;
}
