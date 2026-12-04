const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type ShopSummary = {
  id: string;
  name: string;
  subdomain: string;
  category: string;
  role: string;
  plan: string | null;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  credits: number;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

/** Calls the Sellora API with the session cookie and turns error bodies into readable messages. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/v1${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fields = Array.isArray(body.fields) ? body.fields : [];
    const message = fields[0]?.message ?? body.message ?? 'Something went wrong. Try again.';
    throw new ApiError(res.status, typeof message === 'string' ? message : 'Something went wrong.', fields);
  }
  return body as T;
}

export function storefrontUrl(subdomain: string): string {
  const root = process.env.NEXT_PUBLIC_STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';
  const protocol = process.env.NEXT_PUBLIC_STOREFRONT_PROTOCOL ?? 'http';
  return `${protocol}://${subdomain}.${root}`;
}
