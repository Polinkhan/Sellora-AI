import { Injectable, Logger } from '@nestjs/common';
import type { Language } from '@sellora/shared';
import { createHmac, randomUUID } from 'node:crypto';
import { OutsideError, callOutside } from '../common/outside';
import { config } from '../config';

export type FacebookPage = { id: string; name: string; token: string; picture: string | null };
export type Template = { name: string; language: Language; category: 'utility' | 'marketing'; body: string; examples: string[]; buttons?: string[] };
export type TemplateState = { externalId: string; name: string; language: string; status: 'pending' | 'approved' | 'rejected' | 'paused'; reason: string | null };
export type TemplateSend = { name: string; language: Language; values: string[]; payloads?: string[] };

/** A refusal from Meta. `code` is Meta's own number. */
export class MetaError extends OutsideError {
  constructor(
    kind: OutsideError['kind'],
    message: string,
    readonly code: number | null,
    /** Too many calls: the same call works later. */
    readonly busy: boolean,
  ) {
    super(kind, message);
  }
}

/** Everything we ask Meta to do. The mock keeps it all on this computer. */
export abstract class MetaApi {
  abstract readonly mock: boolean;
  /** `replies` asks for the extra permissions that automatic answers need. */
  abstract loginUrl(state: string, replies: boolean): string;
  abstract finishLogin(code: string): Promise<{ userId: string; pages: FacebookPage[] }>;
  /** Throws an `auth` error when the Page can't be used any more. */
  abstract checkPage(pageId: string, token: string): Promise<void>;
  abstract leavePage(pageId: string, token: string): Promise<void>;
  /** From now on Meta tells us about comments and Messenger messages. */
  abstract followPage(pageId: string, token: string): Promise<void>;
  abstract answerComment(commentId: string, token: string, text: string): Promise<void>;
  /** Writes to someone who commented. Meta allows it once per comment. */
  abstract answerPrivately(pageId: string, token: string, commentId: string, text: string): Promise<{ id: string; personId: string }>;
  /** Returns the message's id. */
  abstract sendMessenger(pageId: string, token: string, personId: string, text: string): Promise<string>;
  /** Empty when Meta doesn't tell us. */
  abstract personName(personId: string, token: string): Promise<string>;
  /** A photo or voice message from Messenger. */
  abstract attachment(url: string): Promise<{ type: string; data: Buffer }>;
  abstract publish(pageId: string, token: string, post: { message: string; photos: Buffer[]; link: string }): Promise<{ id: string; url: string }>;
  /** Looks for a post that may have been published although no answer came. */
  abstract findPost(pageId: string, token: string, text: string): Promise<{ id: string; url: string } | null>;

  abstract whatsappToken(code: string): Promise<string>;
  abstract openNumber(phoneId: string, businessId: string, token: string, pin: string): Promise<{ phone: string; name: string }>;
  abstract checkNumber(phoneId: string, token: string): Promise<void>;
  abstract leaveNumber(businessId: string, token: string): Promise<void>;
  abstract createTemplate(businessId: string, token: string, template: Template): Promise<TemplateState>;
  abstract templates(businessId: string, token: string): Promise<TemplateState[]>;
  /** Returns the message's id. */
  abstract sendTemplate(phoneId: string, token: string, to: string, template: TemplateSend): Promise<string>;
  abstract sendText(phoneId: string, token: string, to: string, text: string): Promise<string>;
  abstract markRead(phoneId: string, token: string, messageId: string): Promise<void>;
  abstract media(mediaId: string, token: string): Promise<{ type: string; data: Buffer }>;
}

const SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts'];
const REPLY_SCOPES = ['pages_manage_metadata', 'pages_read_user_content', 'pages_manage_engagement', 'pages_messaging'];
/** Marks our own messages when Meta reports them back. */
export const OURS = 'sellora';
const META_FILES = /(^|\.)(fbsbx\.com|facebook\.com|fbcdn\.net|whatsapp\.net)$/;
/** 190 = token no longer valid, 10 and 200-299 = permission taken away. */
const isAuth = (code: number) => code === 190 || code === 10 || code === 102 || (code >= 200 && code <= 299);
const BUSY = new Set([4, 17, 32, 613, 80007, 130429, 131048, 131056]);

type GraphError = { error?: { message?: string; code?: number; error_user_msg?: string } };
type GraphTemplate = { id: string; name?: string; language?: string; status?: string; rejected_reason?: string };

const templateState = (t: GraphTemplate): TemplateState => {
  const status = (t.status ?? 'PENDING').toUpperCase();
  return {
    externalId: t.id,
    name: t.name ?? '',
    language: t.language ?? '',
    status: status === 'APPROVED' ? 'approved' : status === 'REJECTED' ? 'rejected' : status === 'PAUSED' || status === 'DISABLED' ? 'paused' : 'pending',
    reason: t.rejected_reason && t.rejected_reason !== 'NONE' ? t.rejected_reason : null,
  };
};

/** https://developers.facebook.com/docs/graph-api */
@Injectable()
export class LiveMeta extends MetaApi {
  readonly mock = false;
  private readonly env = config();
  private readonly redirect = `${this.env.CONSOLE_URL}/connect/facebook`;

  private async call<T>(path: string, token: string, { method, query = {}, json, form }: { method?: string; query?: Record<string, string>; json?: unknown; form?: FormData } = {}): Promise<T> {
    const url = new URL(`https://graph.facebook.com/${this.env.META_GRAPH_VERSION}/${path}`);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    // Proves the call comes from our server, so a stolen token is useless elsewhere.
    if (token) url.searchParams.set('appsecret_proof', createHmac('sha256', this.env.META_APP_SECRET).update(token).digest('hex'));
    try {
      return await callOutside<T>('Meta', url.toString(), { method, json, form, headers: token ? { Authorization: `Bearer ${token}` } : {}, timeoutMs: 40_000 });
    } catch (e) {
      const error = e instanceof OutsideError ? (e.body as GraphError | undefined)?.error : undefined;
      if (!(e instanceof OutsideError) || !error) throw e;
      const code = error.code ?? null;
      const busy = code !== null && BUSY.has(code);
      throw new MetaError(code !== null && isAuth(code) ? 'auth' : busy ? 'refused' : e.kind, error.error_user_msg ?? error.message ?? 'Meta refused this.', code, busy);
    }
  }

  loginUrl(state: string, replies: boolean) {
    const url = new URL(`https://www.facebook.com/${this.env.META_GRAPH_VERSION}/dialog/oauth`);
    url.search = new URLSearchParams({ client_id: this.env.META_APP_ID, redirect_uri: this.redirect, state, scope: [...SCOPES, ...(replies ? REPLY_SCOPES : [])].join(','), response_type: 'code' }).toString();
    return url.toString();
  }

  private exchange(query: Record<string, string>) {
    return this.call<{ access_token: string }>('oauth/access_token', '', { query: { client_id: this.env.META_APP_ID, client_secret: this.env.META_APP_SECRET, ...query } });
  }

  async finishLogin(code: string) {
    const short = await this.exchange({ code, redirect_uri: this.redirect });
    // Page tokens made from a long-lived user token don't expire.
    const { access_token: token } = await this.exchange({ grant_type: 'fb_exchange_token', fb_exchange_token: short.access_token });
    const [me, list] = await Promise.all([
      this.call<{ id: string }>('me', token, { query: { fields: 'id' } }),
      this.call<{ data: { id: string; name: string; access_token?: string; picture?: { data?: { url?: string } } }[] }>('me/accounts', token, { query: { fields: 'id,name,access_token,picture{url}', limit: '100' } }),
    ]);
    return { userId: me.id, pages: list.data.flatMap((p) => (p.access_token ? [{ id: p.id, name: p.name, token: p.access_token, picture: p.picture?.data?.url ?? null }] : [])) };
  }

  async checkPage(pageId: string, token: string) {
    await this.call(pageId, token, { query: { fields: 'id' } });
  }

  async leavePage(pageId: string, token: string) {
    await this.call(`${pageId}/subscribed_apps`, token, { method: 'DELETE' });
  }

  async followPage(pageId: string, token: string) {
    await this.call(`${pageId}/subscribed_apps`, token, { method: 'POST', query: { subscribed_fields: 'feed,messages,messaging_postbacks,message_echoes' } });
  }

  async answerComment(commentId: string, token: string, message: string) {
    await this.call(`${commentId}/comments`, token, { json: { message } });
  }

  private async message(pageId: string, token: string, body: object) {
    return this.call<{ message_id: string; recipient_id?: string }>(`${pageId}/messages`, token, { json: body });
  }

  async answerPrivately(pageId: string, token: string, commentId: string, text: string) {
    const sent = await this.message(pageId, token, { recipient: { comment_id: commentId }, message: { text, metadata: OURS } });
    return { id: sent.message_id, personId: sent.recipient_id ?? '' };
  }

  async sendMessenger(pageId: string, token: string, personId: string, text: string) {
    return (await this.message(pageId, token, { recipient: { id: personId }, messaging_type: 'RESPONSE', message: { text, metadata: OURS } })).message_id;
  }

  async personName(personId: string, token: string) {
    const p = await this.call<{ first_name?: string; last_name?: string }>(personId, token, { query: { fields: 'first_name,last_name' } }).catch(() => null);
    return [p?.first_name, p?.last_name].filter(Boolean).join(' ');
  }

  /** The address comes from a signed event, and still only Meta's own servers are asked. */
  async attachment(url: string) {
    return this.download(url, {});
  }

  private async download(url: string, headers: Record<string, string>) {
    const address = new URL(url);
    if (address.protocol !== 'https:' || !META_FILES.test(address.hostname)) throw new MetaError('refused', 'Unexpected file address.', null, false);
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000), redirect: 'error' }).catch(() => null);
    if (!res?.ok) throw new MetaError('refused', 'This file is no longer available.', null, false);
    return { type: res.headers.get('content-type') ?? '', data: Buffer.from(await res.arrayBuffer()) };
  }

  async publish(pageId: string, token: string, { message, photos, link }: { message: string; photos: Buffer[]; link: string }) {
    const ids: string[] = [];
    for (const photo of photos) {
      const form = new FormData();
      form.append('source', new Blob([new Uint8Array(photo)], { type: 'image/jpeg' }), 'photo.jpg');
      form.append('published', 'false');
      ids.push((await this.call<{ id: string }>(`${pageId}/photos`, token, { form })).id);
    }
    const { id } = await this.call<{ id: string }>(`${pageId}/feed`, token, {
      json: { message, ...(ids.length ? { attached_media: ids.map((media_fbid) => ({ media_fbid })) } : { link }) },
    });
    const url = await this.call<{ permalink_url?: string }>(id, token, { query: { fields: 'permalink_url' } }).catch(() => ({ permalink_url: undefined }));
    return { id, url: url.permalink_url ?? `https://www.facebook.com/${id}` };
  }

  async findPost(pageId: string, token: string, text: string) {
    const { data } = await this.call<{ data: { id: string; message?: string; permalink_url?: string }[] }>(`${pageId}/feed`, token, { query: { fields: 'id,message,permalink_url', limit: '10' } });
    const post = data.find((p) => p.message?.includes(text));
    return post ? { id: post.id, url: post.permalink_url ?? `https://www.facebook.com/${post.id}` } : null;
  }

  async whatsappToken(code: string) {
    return (await this.exchange({ code })).access_token;
  }

  async openNumber(phoneId: string, businessId: string, token: string, pin: string) {
    const { data } = await this.call<{ data: { id: string; display_phone_number: string; verified_name?: string; status?: string }[] }>(`${businessId}/phone_numbers`, token, { query: { fields: 'id,display_phone_number,verified_name,status' } });
    const number = data.find((n) => n.id === phoneId);
    if (!number) throw new MetaError('refused', "This number isn't in the WhatsApp Business account you chose.", null, false);
    if (number.status !== 'CONNECTED') await this.call(`${phoneId}/register`, token, { json: { messaging_product: 'whatsapp', pin } });
    await this.call(`${businessId}/subscribed_apps`, token, { method: 'POST' });
    return { phone: number.display_phone_number, name: number.verified_name ?? '' };
  }

  async checkNumber(phoneId: string, token: string) {
    await this.call(phoneId, token, { query: { fields: 'id' } });
  }

  async leaveNumber(businessId: string, token: string) {
    await this.call(`${businessId}/subscribed_apps`, token, { method: 'DELETE' });
  }

  async createTemplate(businessId: string, token: string, t: Template) {
    const made = await this.call<GraphTemplate>(`${businessId}/message_templates`, token, {
      json: {
        name: t.name,
        language: t.language,
        category: t.category.toUpperCase(),
        components: [
          { type: 'BODY', text: t.body, ...(t.examples.length ? { example: { body_text: [t.examples] } } : {}) },
          ...(t.buttons?.length ? [{ type: 'BUTTONS', buttons: t.buttons.map((text) => ({ type: 'QUICK_REPLY', text })) }] : []),
        ],
      },
    });
    return templateState({ ...made, name: t.name, language: t.language });
  }

  async templates(businessId: string, token: string) {
    const { data } = await this.call<{ data: GraphTemplate[] }>(`${businessId}/message_templates`, token, { query: { fields: 'id,name,language,status,rejected_reason', limit: '200' } });
    return data.map(templateState);
  }

  private async send(phoneId: string, token: string, to: string, message: object) {
    const res = await this.call<{ messages: { id: string }[] }>(`${phoneId}/messages`, token, {
      json: { messaging_product: 'whatsapp', recipient_type: 'individual', to: whatsappTo(to), ...message },
    });
    return res.messages[0]!.id;
  }

  sendTemplate(phoneId: string, token: string, to: string, t: TemplateSend) {
    const components = [
      ...(t.values.length ? [{ type: 'body', parameters: t.values.map((text) => ({ type: 'text', text })) }] : []),
      ...(t.payloads ?? []).map((payload, index) => ({ type: 'button', sub_type: 'quick_reply', index: String(index), parameters: [{ type: 'payload', payload }] })),
    ];
    return this.send(phoneId, token, to, { type: 'template', template: { name: t.name, language: { code: t.language }, components } });
  }

  sendText(phoneId: string, token: string, to: string, body: string) {
    return this.send(phoneId, token, to, { type: 'text', text: { body, preview_url: true } });
  }

  async markRead(phoneId: string, token: string, messageId: string) {
    await this.call(`${phoneId}/messages`, token, { json: { messaging_product: 'whatsapp', status: 'read', message_id: messageId } });
  }

  async media(mediaId: string, token: string) {
    const { url, mime_type } = await this.call<{ url: string; mime_type: string }>(mediaId, token);
    return { ...(await this.download(url, { Authorization: `Bearer ${token}` })), type: mime_type };
  }
}

/** Numbers are kept as 01XXXXXXXXX. One from abroad is kept as WhatsApp gave it, with its country code. */
export const whatsappTo = (contact: string) => (/^01\d{9}$/.test(contact) ? `88${contact}` : contact);

/** Behaves like Meta without leaving this computer. For development and tests. */
@Injectable()
export class MockMeta extends MetaApi {
  readonly mock = true;
  private readonly logger = new Logger('Mock Meta');
  readonly posts: { pageId: string; message: string; photos: number }[] = [];
  readonly sent: { to: string; text?: string; template?: TemplateSend }[] = [];
  readonly templatesMade: Template[] = [];
  readonly followed: string[] = [];
  readonly answers: { commentId: string; text: string; inPrivate?: boolean }[] = [];
  /** Tests: the next call throws this. */
  failWith: Error | null = null;

  private step() {
    const error = this.failWith;
    this.failWith = null;
    if (error) throw error;
  }

  loginUrl(state: string) {
    return `${config().CONSOLE_URL}/connect/facebook?${new URLSearchParams({ code: 'mock', state })}`;
  }
  async finishLogin(code: string) {
    this.step();
    return { userId: `user-${code}`, pages: [{ id: `page-${code}`, name: 'My Test Page', token: 'token-1', picture: null }, { id: `page-${code}-2`, name: 'My Second Page', token: 'token-2', picture: null }] };
  }
  async checkPage() {
    this.step();
  }
  async leavePage() {}
  async followPage(pageId: string) {
    this.step();
    this.followed.push(pageId);
  }
  async answerComment(commentId: string, _token: string, text: string) {
    this.step();
    this.answers.push({ commentId, text });
    this.logger.log(`Under comment ${commentId}: ${text}`);
  }
  async answerPrivately(_page: string, _token: string, commentId: string, text: string) {
    this.step();
    this.answers.push({ commentId, text, inPrivate: true });
    this.logger.log(`In private for comment ${commentId}: ${text}`);
    return { id: `m_${randomUUID()}`, personId: `person-${commentId}` };
  }
  async sendMessenger(_page: string, _token: string, to: string, text: string) {
    this.step();
    this.sent.push({ to, text });
    this.logger.log(`Messenger to ${to}: ${text}`);
    return `m_${randomUUID()}`;
  }
  async personName() {
    return 'Test Person';
  }
  async attachment() {
    return this.media();
  }
  async publish(pageId: string, _token: string, { message, photos }: { message: string; photos: Buffer[] }) {
    this.step();
    this.posts.push({ pageId, message, photos: photos.length });
    const id = `${pageId}_${this.posts.length}`;
    this.logger.log(`Published to ${pageId}: ${message.slice(0, 60)}`);
    return { id, url: `https://www.facebook.com/${id}` };
  }
  async findPost(pageId: string, _token: string, text: string) {
    const at = this.posts.findIndex((p) => p.pageId === pageId && p.message.includes(text));
    return at < 0 ? null : { id: `${pageId}_${at + 1}`, url: `https://www.facebook.com/${pageId}_${at + 1}` };
  }
  async whatsappToken() {
    this.step();
    return 'wa-token';
  }
  async openNumber() {
    return { phone: '+880 1700-000000', name: 'Test number' };
  }
  async checkNumber() {
    this.step();
  }
  async leaveNumber() {}
  async createTemplate(_b: string, _t: string, template: Template): Promise<TemplateState> {
    this.templatesMade.push(template);
    return { externalId: randomUUID(), name: template.name, language: template.language, status: 'approved', reason: null };
  }
  async templates(): Promise<TemplateState[]> {
    return [];
  }
  async sendTemplate(_p: string, _t: string, to: string, template: TemplateSend) {
    this.step();
    this.sent.push({ to, template });
    this.logger.log(`WhatsApp to ${to}: ${template.name}`);
    return `wamid.${randomUUID()}`;
  }
  async sendText(_p: string, _t: string, to: string, text: string) {
    this.step();
    this.sent.push({ to, text });
    this.logger.log(`WhatsApp to ${to}: ${text}`);
    return `wamid.${randomUUID()}`;
  }
  async markRead() {}
  async media() {
    return { type: 'image/png', data: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
  }
}
