import type { BillingCycle, Plan, ReportReason, SwitchKey } from '@sellora/shared';
import { useCallback, useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const res = await fetch(`${API}/v1${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (res.status === 204) return undefined as T;
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, answer.fields?.[0]?.message ?? answer.message ?? 'Something went wrong. Try again.');
  return answer as T;
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not reach the API.');

/** Loads /admin<path>, again whenever it changes or reload() is called. */
export function useAdmin<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let current = true;
    api<T>(`/admin${path}`).then(
      (d) => current && (setData(d), setError('')),
      (e) => current && setError(errorMessage(e)),
    );
    return () => {
      current = false;
    };
  }, [path, turn]);
  return { data, setData, error, reload: useCallback(() => setTurn((n) => n + 1), []) };
}

export type SubStatus = 'trial' | 'active' | 'grace' | 'expired';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'review' | 'refunded';
export type Payment = { id: string; number: number; status: PaymentStatus; title: string; amount: number; method: string | null; reference: string | null; problem: string | null; paidAt: string | null; createdAt: string };
export type Overview = {
  plans: ({ plan: Plan } & Record<SubStatus, number>)[];
  newShops: number;
  revenue: { month: number; payments: number; lastMonth: number };
  orders: number;
  aiCost: number;
  todo: { reports: number; review: number; suspended: number };
  failedToday: { ai: number; posts: number; messages: number };
  off: { key: SwitchKey; note: string }[];
};
export type ShopRow = { id: string; name: string; subdomain: string; url: string; owner: string | null; suspended: boolean; plan: Plan; status: SubStatus; covered: boolean; periodEnd: string; products: number; orders: number; createdAt: string };
export type Report = { id: string; reason: ReportReason; text: string; phone: string; answer: string | null; closedAt: string | null; createdAt: string; shopId: string };
export type ShopDetail = {
  id: string;
  name: string;
  subdomain: string;
  url: string;
  suspended: boolean;
  deleteAt: string | null;
  createdAt: string;
  domain: { host: string; status: string } | null;
  subscription: { plan: Plan; status: SubStatus; cycle: BillingCycle; periodEnd: string; nextPlan: Plan | null };
  parent: { id: string; name: string } | null;
  children: { id: string; name: string }[];
  members: { role: string; name: string | null; phone: string | null; email: string | null }[];
  channels: { kind: string; name: string; problem: string | null }[];
  counts: { products: number; orders: number; posts: number; orders30: number };
  credits: number;
  ai: { cost: number; calls: number };
  payments: Payment[];
  ledger: { delta: number; reason: string; createdAt: string }[];
  reports: Report[];
  log: { id: string; action: string; who: string; note: string; createdAt: string }[];
};

export const dollars = (n: number) => `$${n.toFixed(2)}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
export const STATUS_NAMES: Record<SubStatus, string> = { trial: 'Trial', active: 'Active', grace: 'Payment due', expired: 'Paused' };
export const words = (key: string) => key.replace(/^admin\./, '').replace(/[._]/g, ' ');
