import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { config } from '../config';

const ALGORITHM = 'aes-256-gcm';
const masterKey = () => createHash('sha256').update(config().ENCRYPTION_KEY).digest();

function seal(key: Buffer, data: Buffer, owner: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(owner));
  return Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
}

function open(key: Buffer, sealed: Buffer, owner: string): Buffer {
  const decipher = createDecipheriv(ALGORITHM, key, sealed.subarray(0, 12));
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(sealed.subarray(-16));
  return Buffer.concat([decipher.update(sealed.subarray(12, -16)), decipher.final()]);
}

/**
 * Encrypts credentials for the database. Every record has its own key, stored next to it and
 * itself encrypted with ENCRYPTION_KEY, so that key can later move to a cloud key service
 * without touching the data. `owner` (the shop) must match when reading: a value copied to
 * another shop's row can't be opened.
 */
export function encryptJson(value: unknown, owner: string): string {
  const key = randomBytes(32);
  return ['v1', seal(masterKey(), key, owner), seal(key, Buffer.from(JSON.stringify(value)), owner)]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64url')))
    .join('.');
}

export function decryptJson<T>(text: string, owner: string): T {
  const [version, key, data] = text.split('.');
  if (version !== 'v1' || !key || !data) throw new Error('Unknown credential format');
  const dataKey = open(masterKey(), Buffer.from(key, 'base64url'), owner);
  return JSON.parse(open(dataKey, Buffer.from(data, 'base64url'), owner).toString()) as T;
}
