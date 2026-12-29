import { z } from 'zod';

const DEV_ENCRYPTION_KEY = 'dev-encryption-key-change-me';
const DEV_PHONE_SECRET = 'dev-phone-secret-change-me';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().default(4000),
    /** 127.0.0.1 behind a proxy on the same machine, so nobody can go around it. */
    API_HOST: z.string().min(1).default('::'),
    DATABASE_URL: z.string().min(1),
    CONSOLE_URL: z.string().url().default('http://localhost:3000'),
    OTP_SECRET: z.string().min(16),
    SESSION_SECRET: z.string().min(16),
    /** Keys the hashed phone numbers in the shared delivery history. Changing it empties that history. */
    PHONE_HASH_SECRET: z.string().min(16).default(DEV_PHONE_SECRET),
    ADMIN_URL: z.string().url().default('http://localhost:3002'),
    /**
     * How many proxies stand in front of the API (load balancer, Cloudflare). The limits per address read the
     * caller's address through them. Too high, and callers can make up an address.
     */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /** Cloudflare Turnstile before login codes. Empty = no check. */
    TURNSTILE_SECRET_KEY: z.string().default(''),
    /** local = a folder on this machine. s3 = Cloudflare R2 or another S3 storage, needed as soon as there is more than one machine. */
    MEDIA_STORAGE: z.enum(['local', 's3']).default('local'),
    S3_ENDPOINT: z.string().default(''),
    S3_BUCKET: z.string().default(''),
    /** R2 uses auto. */
    S3_REGION: z.string().min(1).default('auto'),
    S3_ACCESS_KEY_ID: z.string().default(''),
    S3_SECRET_ACCESS_KEY: z.string().default(''),
    /** Folder for uploaded images, relative to apps/api. */
    MEDIA_DIR: z.string().min(1).default('.data/media'),
    /** Public address of that folder, or of the bucket. */
    MEDIA_PUBLIC_URL: z.string().url().default('http://localhost:4000/v1/media'),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    /** Runs background jobs inside the API. In production a separate worker does this (dist/worker.js). */
    RUN_JOBS: z.enum(['true', 'false']).default('true'),
    /** Public address of this API, for webhooks. */
    API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
    /** Encrypts courier, Facebook and WhatsApp credentials. Losing it means every seller reconnects. */
    ENCRYPTION_KEY: z.string().min(16).default(DEV_ENCRYPTION_KEY),
    /** console = printed in the API log, nothing is sent. alpha = Alpha SMS (sms.net.bd), needs SMS_API_KEY. */
    SMS_PROVIDER: z.enum(['console', 'alpha']).default('console'),
    SMS_API_KEY: z.string().default(''),
    /** An approved sender name. Empty = the SMS company's own number. */
    SMS_SENDER_ID: z.string().default(''),
    /** console = printed in the API log, nothing is sent. zoho = Zoho Mail, needs a user and password. */
    EMAIL_PROVIDER: z.enum(['console', 'zoho']).default('console'),
    /** smtppro.zoho.com for paid organisations with their own domain. Accounts outside the US centre use .eu, .in and so on. */
    ZOHO_MAIL_HOST: z.string().regex(/^smtp(pro)?\.zoho(cloud)?\.[a-z.]+$/, 'Use a Zoho server, like smtp.zoho.com').default('smtp.zoho.com'),
    /** 587, or 465. Always encrypted. Many hosting companies block 465. */
    ZOHO_MAIL_PORT: z.coerce.number().int().refine((p) => p === 587 || p === 465, 'Use 587 or 465').default(587),
    /** The full address of the mailbox. */
    ZOHO_MAIL_USER: z.string().default(''),
    /** An app password from Zoho's security settings, not the one for signing in. */
    ZOHO_MAIL_PASSWORD: z.string().default(''),
    /** The sender. Zoho only takes the mailbox itself or one of its aliases. Empty = the mailbox. */
    EMAIL_FROM: z.string().default(''),
    /** Where storefronts live: <shop>.<this>. */
    STOREFRONT_ROOT_DOMAIN: z.string().min(1).default('localhost:3001'),
    /** claude = the real AI (needs ANTHROPIC_API_KEY). sample = made-up answers for development. off = AI hidden. */
    AI_PROVIDER: z.enum(['claude', 'sample', 'off']).default('sample'),
    /** local = free, plain backgrounds only. photoroom needs PHOTOROOM_API_KEY. */
    IMAGE_PROVIDER: z.enum(['local', 'photoroom']).default('local'),
    PHOTOROOM_API_KEY: z.string().default(''),
    /** Safety stops, far above normal use: what one shop may cost in 30 days, and everyone together in a day. */
    AI_SHOP_MONTHLY_USD: z.coerce.number().positive().default(25),
    AI_DAILY_USD: z.coerce.number().positive().default(100),
    /**
     * Sellers' own domains. mock = every record looks right. dns = real DNS checks, and the proxy in front
     * makes certificates by asking /v1/public/domains/check. cloudflare = Cloudflare for SaaS. off = hidden.
     */
    DOMAINS_PROVIDER: z.enum(['mock', 'dns', 'cloudflare', 'off']).default('mock'),
    CLOUDFLARE_ZONE_ID: z.string().default(''),
    CLOUDFLARE_API_TOKEN: z.string().default(''),
    /** mock = a pretend payment page. sslcommerz needs the values below. off = nobody can pay, and no plan runs out. */
    PAYMENTS_PROVIDER: z.enum(['mock', 'sslcommerz', 'off']).default('mock'),
    SSLCOMMERZ_STORE_ID: z.string().default(''),
    SSLCOMMERZ_STORE_PASSWORD: z.string().default(''),
    /** false = their sandbox, with test cards. */
    SSLCOMMERZ_LIVE: z.enum(['true', 'false']).default('false'),
    /** Given to the payment company, which insists on an email address. */
    BILLING_EMAIL: z.string().email().default('billing@example.com'),
    /** mock = a pretend Facebook and WhatsApp on this computer. live needs the values below. off = "opens soon". */
    META_PROVIDER: z.enum(['mock', 'live', 'off']).default('mock'),
    META_APP_ID: z.string().default(''),
    META_APP_SECRET: z.string().default('dev-meta-secret'),
    META_GRAPH_VERSION: z.string().regex(/^v\d+\.0$/).default('v27.0'),
    /** From Facebook Login for Business: the WhatsApp Embedded Signup configuration. */
    META_WHATSAPP_CONFIG_ID: z.string().default(''),
    /** Any random text. The same one goes in Meta's webhook settings. */
    META_VERIFY_TOKEN: z.string().default(''),
  })
  .refine((env) => env.MEDIA_STORAGE !== 's3' || (/^https?:\/\//.test(env.S3_ENDPOINT) && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY), { path: ['MEDIA_STORAGE'], message: 's3 needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY' })
  .refine((env) => env.SMS_PROVIDER !== 'alpha' || env.SMS_API_KEY, { path: ['SMS_API_KEY'], message: 'Required with SMS_PROVIDER=alpha' })
  .refine((env) => env.EMAIL_PROVIDER !== 'zoho' || (env.ZOHO_MAIL_USER.includes('@') && env.ZOHO_MAIL_PASSWORD), { path: ['EMAIL_PROVIDER'], message: 'zoho needs ZOHO_MAIL_USER (the full address) and ZOHO_MAIL_PASSWORD' })
  .refine((env) => env.NODE_ENV !== 'production' || env.SMS_PROVIDER !== 'console' || env.EMAIL_PROVIDER !== 'console', { path: ['SMS_PROVIDER'], message: 'Set a real SMS company or EMAIL_PROVIDER=zoho in production, or nobody can sign in' })
  .refine((env) => env.DOMAINS_PROVIDER !== 'cloudflare' || (env.CLOUDFLARE_ZONE_ID && env.CLOUDFLARE_API_TOKEN), { path: ['DOMAINS_PROVIDER'], message: 'cloudflare needs CLOUDFLARE_ZONE_ID and CLOUDFLARE_API_TOKEN' })
  .refine((env) => env.NODE_ENV !== 'production' || env.DOMAINS_PROVIDER !== 'mock', { path: ['DOMAINS_PROVIDER'], message: 'Set dns, cloudflare or off in production' })
  .refine((env) => env.PAYMENTS_PROVIDER !== 'sslcommerz' || (env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD), { path: ['PAYMENTS_PROVIDER'], message: 'sslcommerz needs SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD' })
  .refine((env) => env.NODE_ENV !== 'production' || env.PAYMENTS_PROVIDER !== 'mock', { path: ['PAYMENTS_PROVIDER'], message: 'Set sslcommerz or off in production' })
  .refine((env) => env.META_PROVIDER !== 'live' || (env.META_APP_ID && env.META_APP_SECRET !== 'dev-meta-secret' && env.META_APP_SECRET.length >= 16 && env.META_VERIFY_TOKEN), {
    path: ['META_PROVIDER'],
    message: 'live needs META_APP_ID, META_APP_SECRET and META_VERIFY_TOKEN',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.META_PROVIDER !== 'mock', { path: ['META_PROVIDER'], message: 'Set live or off in production' })
  .refine((env) => env.NODE_ENV !== 'production' || env.AI_PROVIDER !== 'sample', {
    path: ['AI_PROVIDER'],
    message: 'Set claude or off in production',
  })
  .refine((env) => env.IMAGE_PROVIDER !== 'photoroom' || env.PHOTOROOM_API_KEY, { path: ['PHOTOROOM_API_KEY'], message: 'Required with IMAGE_PROVIDER=photoroom' })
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

/** A shop's public address: its own domain once that works. */
export function shopUrl({ subdomain, host }: { subdomain: string; host: string | null }): string {
  if (host) return `https://${host}`;
  const root = config().STOREFRONT_ROOT_DOMAIN;
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(root) ? 'http' : 'https'}://${subdomain}.${root}`;
}

export const SESSION_COOKIE = 'sellora_session';
export const SESSION_DAYS = 30;
/** Only sent to /v1/admin. */
export const ADMIN_COOKIE = 'sellora_admin';
export const ADMIN_SESSION_DAYS = 7;
export const OTP_TTL_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_WINDOW = 3;
export const OTP_WINDOW_MINUTES = 10;
/** With 5 tries per code, this keeps guessing someone's login code hopeless. */
export const LOGIN_CODES_PER_DAY = 12;
/** Limits on codes sent to buyers, because every SMS costs money and reaches someone's phone. */
export const ORDER_CODES_PER_PHONE_DAY = 6;
export const ORDER_CODES_PER_SHOP_DAY = 200;
/** The console promises sellers the first of these. */
export const INCOMPLETE_KEEP_DAYS = 30;
export const CODE_KEEP_DAYS = 2;
