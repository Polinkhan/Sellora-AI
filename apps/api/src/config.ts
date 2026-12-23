import { z } from 'zod';

const DEV_ENCRYPTION_KEY = 'dev-encryption-key-change-me';
const DEV_PHONE_SECRET = 'dev-phone-secret-change-me';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().min(1),
    CONSOLE_URL: z.string().url().default('http://localhost:3000'),
    OTP_SECRET: z.string().min(16),
    SESSION_SECRET: z.string().min(16),
    /** Keys the hashed phone numbers in the shared delivery history. Changing it empties that history. */
    PHONE_HASH_SECRET: z.string().min(16).default(DEV_PHONE_SECRET),
    /** Folder for uploaded images, relative to apps/api. */
    MEDIA_DIR: z.string().min(1).default('.data/media'),
    /** Public address of that folder. */
    MEDIA_PUBLIC_URL: z.string().url().default('http://localhost:4000/v1/media'),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    /** Runs background jobs inside the API. In production a separate worker does this (dist/worker.js). */
    RUN_JOBS: z.enum(['true', 'false']).default('true'),
    /** Public address of this API, for webhooks. */
    API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
    /** Encrypts courier, Facebook and WhatsApp credentials. Losing it means every seller reconnects. */
    ENCRYPTION_KEY: z.string().min(16).default(DEV_ENCRYPTION_KEY),
    SMS_PROVIDER: z.enum(['console']).default('console'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.PHONE_HASH_SECRET !== DEV_PHONE_SECRET, {
    path: ['PHONE_HASH_SECRET'],
    message: 'Required in production',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.ENCRYPTION_KEY !== DEV_ENCRYPTION_KEY, {
    path: ['ENCRYPTION_KEY'],
    message: 'Required in production',
  });

export type AppConfig = z.infer<typeof envSchema>;

let cached: AppConfig | undefined;

/** Reads and validates environment variables once. Fails fast with a clear message. */
export function config(): AppConfig {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${problems}`);
  }
  cached = parsed.data;
  return cached;
}

export const SESSION_COOKIE = 'sellora_session';
export const SESSION_DAYS = 30;
export const OTP_TTL_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_WINDOW = 3;
export const OTP_WINDOW_MINUTES = 10;
/** Limits on codes sent to buyers, because every SMS costs money and reaches someone's phone. */
export const ORDER_CODES_PER_PHONE_DAY = 6;
export const ORDER_CODES_PER_SHOP_DAY = 200;
/** The console promises sellers the first of these. */
export const INCOMPLETE_KEEP_DAYS = 30;
export const SMS_CODE_KEEP_DAYS = 2;
