import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Runs before every test file. The e2e tests delete rows, so they must only ever
// touch a database whose name ends in "_test".
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const url = process.env.DATABASE_URL ?? '';
const dbName = url.split('/').pop()?.split('?')[0] ?? '';
if (!dbName.endsWith('_test')) {
  throw new Error(
    `Refusing to run tests against database "${dbName}". Set TEST_DATABASE_URL to a database ending in _test.`,
  );
}

process.env.NODE_ENV = 'test';
// Whatever .env says, tests never send a real message.
process.env.SMS_PROVIDER = 'console';
process.env.EMAIL_PROVIDER = 'console';
process.env.MEDIA_DIR = join(tmpdir(), 'sellora-test-media');
process.env.OTP_SECRET ??= 'test-otp-secret-0123456789';
process.env.SESSION_SECRET ??= 'test-session-secret-0123456789';
