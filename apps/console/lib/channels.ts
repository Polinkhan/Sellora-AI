import type { FacebookSettings, OrderStatus, WhatsappSettings } from '@sellora/shared';

export type Channels = {
  /** Off until this server has a Meta app. */
  ready: boolean;
  mock: boolean;
  plan: { facebook: boolean; whatsapp: 'off' | 'notifications' | 'inbox' | 'campaigns'; marketing: boolean };
  signup: { appId: string; version: string; configId: string };
  pages: { id: string; name: string; problem: string | null; settings: FacebookSettings }[];
  whatsapp: {
    id: string;
    name: string;
    phone: string | null;
    problem: string | null;
    settings: WhatsappSettings;
    templates: { name: string; language: 'bn' | 'en'; category: string; status: string; reason: string | null }[];
  } | null;
  ordersLastMonth: number;
  /** US dollars, an estimate. */
  costPerMonth: number | null;
};

export type Message = {
  id: string;
  outbound: boolean;
  automatic: boolean;
  status: 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  type: string;
  body: string;
  file: boolean;
  orderId: string | null;
  error: string | null;
  createdAt: string;
};

export type Conversation = { id: string; kind: string; contact: string; name: string; unread: number; canReply: boolean; lastMessageAt: string; /** Null where nothing answers by itself. */ bot: 'on' | 'paused' | null; needsPerson: boolean };
export type Inbox = { inPlan: boolean; connected: boolean; /** Comments that wait for a person. */ comments: number; conversations: (Conversation & { last: Message | null })[] };
export type Thread = Conversation & { messages: Message[]; orders: { id: string; number: number; status: OrderStatus; total: number; createdAt: string }[] };

export const MESSAGE_STATUS: Record<Message['status'], string> = {
  received: '',
  queued: 'Sending…',
  sending: 'Sending…',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Not sent',
};

type Signup = { code: string; phoneNumberId: string; businessId: string };
type FB = { init: (o: object) => void; login: (done: (r: { authResponse?: { code?: string } | null }) => void, o: object) => void };

/**
 * Meta's own window for connecting a WhatsApp number. Null when the seller closes it.
 * https://developers.facebook.com/docs/whatsapp/embedded-signup
 */
export async function whatsappSignup({ appId, version, configId }: Channels['signup']): Promise<Signup | null> {
  const w = window as Window & { FB?: FB };
  if (!w.FB) {
    await new Promise<void>((done, fail) => {
      const script = document.createElement('script');
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.onload = () => done();
      script.onerror = () => fail(new Error("Facebook's window didn't load. Turn off ad blockers for this page and try again."));
      document.head.append(script);
    });
    w.FB!.init({ appId, version, autoLogAppEvents: true, xfbml: false });
  }
  // The number arrives as a message from the window, the code as the answer to login().
  let number: Omit<Signup, 'code'> | null = null;
  const listen = (e: MessageEvent) => {
    if (!/^https:\/\/([\w-]+\.)*facebook\.com$/.test(e.origin) || typeof e.data !== 'string') return;
    try {
      const { type, event, data } = JSON.parse(e.data) as { type?: string; event?: string; data?: { phone_number_id?: string; waba_id?: string } };
      if (type === 'WA_EMBEDDED_SIGNUP' && event?.startsWith('FINISH') && data?.phone_number_id && data.waba_id) number = { phoneNumberId: data.phone_number_id, businessId: data.waba_id };
    } catch {
      // Facebook sends other messages too.
    }
  };
  window.addEventListener('message', listen);
  try {
    const code = await new Promise<string | undefined>((done) =>
      w.FB!.login((r) => done(r.authResponse?.code), { config_id: configId, response_type: 'code', override_default_response_type: true, extras: { setup: {} } }),
    );
    if (!code) return null;
    for (let i = 0; !number && i < 20; i++) await new Promise((r) => setTimeout(r, 100));
    if (!number) throw new Error("WhatsApp didn't say which number you chose. Go through the steps to the end and try again.");
    return { code, ...(number as Omit<Signup, 'code'>) };
  } finally {
    window.removeEventListener('message', listen);
  }
}
