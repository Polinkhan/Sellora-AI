/**
 * A call to another company's service that didn't work.
 * - refused: they answered no. Nothing happened there.
 * - auth: they don't accept the credentials any more.
 * - unsure: no clear answer, so it may or may not have happened.
 */
export class OutsideError extends Error {
  constructor(
    readonly kind: 'refused' | 'auth' | 'unsure',
    message: string,
    readonly body?: unknown,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Options = {
  method?: string;
  headers?: Record<string, string>;
  json?: unknown;
  form?: Record<string, string> | FormData;
  timeoutMs?: number;
};

/** Calls an outside JSON API. Anything but a 2xx answer throws an OutsideError. */
export async function callOutside<T>(name: string, url: string, { method, headers, json, form, timeoutMs = 20_000 }: Options = {}): Promise<T> {
  let res: Response;
  let text: string;
  try {
    res = await fetch(url, {
      method: method ?? (json || form ? 'POST' : 'GET'),
      headers: { Accept: 'application/json', ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json ? JSON.stringify(json) : form instanceof FormData ? form : form && new URLSearchParams(form),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
    text = await res.text();
  } catch {
    throw new OutsideError('unsure', `${name} didn't answer.`);
  }
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    // An error page instead of data. Behind a 2xx we can't tell what happened.
    throw new OutsideError(res.status >= 400 && res.status < 500 ? 'refused' : 'unsure', `${name} sent an answer we can't read.`, text.slice(0, 500), res.status);
  }
  if (res.ok) return body as T;
  const kind = res.status === 401 || res.status === 403 ? 'auth' : res.status === 408 || res.status >= 500 ? 'unsure' : 'refused';
  throw new OutsideError(kind, readMessage(body) ?? `${name} refused this (${res.status}).`, body, res.status);
}

/** Digs the first readable sentence out of the usual error shapes. */
export function readMessage(body: unknown): string | null {
  if (typeof body === 'string') return body.trim().slice(0, 300) || null;
  if (Array.isArray(body)) return body.map(readMessage).find(Boolean) ?? null;
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  for (const key of ['errors', 'error', 'message', 'msg', 'validation_errors']) {
    const value = record[key];
    const found = typeof value === 'object' && value && !Array.isArray(value) ? (readMessage(value) ?? Object.values(value).map(readMessage).find(Boolean)) : readMessage(value);
    if (found) return found;
  }
  return null;
}
