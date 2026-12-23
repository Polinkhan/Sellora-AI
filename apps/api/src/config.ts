import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  CONSOLE_URL: z.string().url().default('http://localhost:3000'),
  OTP_SECRET: z.string().min(16),
  SESSION_SECRET: z.string().min(16),
  /** Folder for uploaded images, relative to apps/api. */
  MEDIA_DIR: z.string().min(1).default('.data/media'),
  /** Public address of that folder. */
  MEDIA_PUBLIC_URL: z.string().url().default('http://localhost:4000/v1/media'),
  SMS_PROVIDER: z.enum(['console']).default('console'),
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
