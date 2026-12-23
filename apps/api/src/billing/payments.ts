import { Injectable } from '@nestjs/common';
import { OutsideError, callOutside } from '../common/outside';
import { config } from '../config';

export type PaymentCheck =
  /** `amount` is paisa. `risky` means the payment company wants a person to look at it. */
  | { state: 'paid'; amount: number; method: string; reference: string; risky: boolean }
  | { state: 'failed' }
  | { state: 'waiting' };
export type PaymentStart = { id: string; amount: number; title: string; customer: { name: string; phone: string } };

/** A payment company. We only ever believe what it answers to check(), never what a browser or a webhook says. */
export abstract class PayProvider {
  /** Where the seller goes to pay. */
  abstract start(payment: PaymentStart): Promise<string>;
  abstract check(id: string): Promise<PaymentCheck>;
}

const apiUrl = (path: string) => `${config().API_PUBLIC_URL}/v1/billing/${path}`;

type Transaction = { status?: string; val_id?: string; tran_id?: string; amount?: string; currency_type?: string; currency_amount?: string; card_type?: string; card_issuer?: string; bank_tran_id?: string; risk_level?: string };

/** https://developer.sslcommerz.com/doc/v4/ : bKash, Nagad, Rocket and cards. */
@Injectable()
export class SslCommerz extends PayProvider {
  private readonly env = config();
  private readonly base = this.env.SSLCOMMERZ_LIVE === 'true' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
  private readonly login = { store_id: this.env.SSLCOMMERZ_STORE_ID, store_passwd: this.env.SSLCOMMERZ_STORE_PASSWORD };

  async start({ id, amount, title, customer }: PaymentStart) {
    const back = apiUrl(`return/${id}`);
    const res = await callOutside<{ status?: string; failedreason?: string; GatewayPageURL?: string }>('SSLCommerz', `${this.base}/gwprocess/v4/api.php`, {
      form: {
        ...this.login,
        tran_id: id,
        total_amount: (amount / 100).toFixed(2),
        currency: 'BDT',
        success_url: back,
        fail_url: back,
        cancel_url: back,
        ipn_url: apiUrl('ipn'),
        product_name: title,
        product_category: 'software',
        product_profile: 'non-physical-goods',
        shipping_method: 'NO',
        num_of_item: '1',
        cus_name: customer.name,
        cus_phone: customer.phone,
        // Required, but sellers sign in with a phone. Receipts are in the console.
        cus_email: this.env.BILLING_EMAIL,
        cus_add1: 'Bangladesh',
        cus_city: 'Dhaka',
        cus_country: 'Bangladesh',
      },
    });
    if (res.status !== 'SUCCESS' || !res.GatewayPageURL) throw new OutsideError('refused', res.failedreason || 'SSLCommerz did not start the payment.');
    return res.GatewayPageURL;
  }

  async check(id: string): Promise<PaymentCheck> {
    const ask = <T>(path: string, query: Record<string, string>) => callOutside<T>('SSLCommerz', `${this.base}/validator/api/${path}?${new URLSearchParams({ ...query, ...this.login, format: 'json' })}`);
    const found = await ask<{ APIConnect?: string; element?: Transaction[] }>('merchantTransIDvalidationAPI.php', { tran_id: id });
    if (found.APIConnect !== 'DONE') throw new OutsideError(found.APIConnect === 'FAILED' || found.APIConnect === 'INACTIVE' ? 'auth' : 'unsure', `SSLCommerz answered ${found.APIConnect}.`);
    // A buyer can try several times under one id. One good try is enough.
    const tries = found.element ?? [];
    const good = tries.find((t) => t.status === 'VALID' || t.status === 'VALIDATED');
    if (!good?.val_id) return tries.length && tries.every((t) => t.status === 'FAILED' || t.status === 'CANCELLED' || t.status === 'EXPIRED') ? { state: 'failed' } : { state: 'waiting' };
    const t = await ask<Transaction>('validationserverAPI.php', { val_id: good.val_id });
    if ((t.status !== 'VALID' && t.status !== 'VALIDATED') || t.tran_id !== id) return { state: 'waiting' };
    const taka = t.currency_type === 'BDT' ? (t.currency_amount ?? t.amount) : t.amount;
    return { state: 'paid', amount: Math.round(Number(taka) * 100), method: (t.card_issuer || t.card_type || '').slice(0, 60), reference: t.bank_tran_id || good.val_id, risky: t.risk_level === '1' };
  }
}

/** A pretend payment page on this computer, for development and tests. */
@Injectable()
export class MockPay extends PayProvider {
  readonly answers = new Map<string, PaymentCheck>();
  async start({ id }: PaymentStart) {
    this.answers.set(id, { state: 'waiting' });
    return apiUrl(`test-page/${id}`);
  }
  async check(id: string): Promise<PaymentCheck> {
    return this.answers.get(id) ?? { state: 'waiting' };
  }
}
