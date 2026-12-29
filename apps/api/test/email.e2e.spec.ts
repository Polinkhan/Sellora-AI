import { existsSync } from 'node:fs';
import * as nodemailer from 'nodemailer';
import { AuthService } from '../src/auth/auth.service';
import { NoticesService } from '../src/codes/notices.service';
import { OutsideError } from '../src/common/outside';
import * as env from '../src/config';
import { ZohoEmailProvider } from '../src/email/email';
import { codeMail, noticeMail } from '../src/email/templates';
import { startApp } from './harness';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const EMAIL = 'nadia@example.com';
const PHONE = '01712345678';

describe('Signing in by email', () => {
  let h: Awaited<ReturnType<typeof startApp>>;
  const codeIn = (text = '') => /(\d{6})/.exec(text)?.[1] ?? '';
  const mailed = () => codeIn(h.email.sent.at(-1)?.text);
  const texted = () => codeIn(h.sms.sent.at(-1)?.text);
  const post = (path: string, body: object, cookie = '') => h.http().post(`/v1/auth/${path}`).set('Cookie', cookie).send(body);
  const signIn = async (email = EMAIL) => {
    await post('otp/request', { email }).expect(200);
    const res = await post('otp/verify', { email, code: mailed() }).expect(200);
    return { cookie: res.headers['set-cookie']![0]!.split(';')[0]!, body: res.body };
  };

  beforeAll(async () => {
    h = await startApp();
  });
  beforeEach(() => h.reset());
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await h.reset();
    await h.app.close();
  });

  it('signs up with an email, opens a shop and comes back to the same account', async () => {
    await post('otp/request', { email: ' Nadia@Example.com ' }).expect(200);
    expect(h.email.sent).toHaveLength(1);
    expect(h.email.sent[0]!.to).toBe(EMAIL);
    expect(h.sms.sent).toHaveLength(0);
    await post('otp/verify', { email: EMAIL, code: '000000' }).expect(401);
    const first = await post('otp/verify', { email: 'NADIA@example.com', code: mailed() }).expect(200);
    expect(first.body).toMatchObject({ isNewUser: true, user: { email: EMAIL, phone: null } });
    await post('otp/verify', { email: EMAIL, code: mailed() }).expect(401);

    const cookie = first.headers['set-cookie']![0]!.split(';')[0]!;
    await h.http().post('/v1/shops').set('Cookie', cookie).send({ name: 'Rupkotha', subdomain: 'rupkotha', category: 'clothing', sellerType: 'new' }).expect(201);
    const again = await signIn();
    expect(again.body).toMatchObject({ isNewUser: false, shops: [{ subdomain: 'rupkotha' }] });
  });

  it('wants exactly one phone or email', async () => {
    for (const body of [{}, { email: 'nadia' }, { email: EMAIL, phone: PHONE }, { email: '' }]) await post('otp/request', body).expect(400);
    await post('otp/verify', { code: '123456' }).expect(400);
    expect(h.email.sent.length + h.sms.sent.length).toBe(0);
  });

  it('keeps codes for one address away from another, and stops after 5 tries', async () => {
    await post('otp/request', { email: EMAIL }).expect(200);
    const code = mailed();
    await post('otp/request', { email: 'rival@example.com' }).expect(200);
    await post('otp/verify', { email: 'rival@example.com', code: code === mailed() ? '000000' : code }).expect(401);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await post('otp/verify', { email: EMAIL, code: wrong }).expect(401);
    await post('otp/verify', { email: EMAIL, code }).expect(401);
  });

  it('limits codes to 3 per email in 10 minutes', async () => {
    const auth = h.app.get(AuthService);
    for (let i = 0; i < 3; i++) await auth.requestOtp({ email: EMAIL });
    await expect(auth.requestOtp({ email: EMAIL })).rejects.toMatchObject({ status: 429 });
    await auth.requestOtp({ email: 'other@example.com' });
  });

  it('adds an email to a phone account, so both open the same shops', async () => {
    const seller = await h.newSeller(PHONE, 'rupkotha');
    await post('contact/request', { email: EMAIL }).expect(401);
    await post('contact/request', { email: EMAIL }, seller.cookie).expect(200);
    const code = mailed();
    // This code can't sign anyone in.
    await post('otp/verify', { email: EMAIL, code }).expect(401);
    const added = await post('contact/verify', { email: EMAIL, code }, seller.cookie).expect(200);
    expect(added.body).toMatchObject({ phone: PHONE, email: EMAIL });
    expect((await signIn()).body).toMatchObject({ isNewUser: false, shops: [{ subdomain: 'rupkotha' }] });
    // Neither can be swapped for another.
    await post('contact/request', { email: 'other@example.com' }, seller.cookie).expect(409);
    await post('contact/request', { phone: '01799999999' }, seller.cookie).expect(409);
  });

  it("doesn't add with a sign-in code, or an email that belongs to someone else", async () => {
    await signIn();
    const cookie = await h.signIn(PHONE);
    await post('otp/request', { email: EMAIL }).expect(200);
    await post('contact/verify', { email: EMAIL, code: mailed() }, cookie).expect(401);
    await post('contact/request', { email: EMAIL }, cookie).expect(200);
    const res = await post('contact/verify', { email: EMAIL, code: mailed() }, cookie).expect(409);
    expect(res.body.error).toBe('contact_taken');
    expect(await h.prisma.user.count({ where: { email: EMAIL, phone: null } })).toBe(1);
  });

  it("shows no one's invitations without a phone, and theirs after adding it", async () => {
    const seller = await h.newSeller('01711111111', 'rupkotha');
    await h.setPlan(seller, 'growth');
    await h.as(seller, 'post', '/staff/invites').send({ phone: PHONE, role: 'manager' }).expect(201);
    const invite = await h.prisma.shopInvite.findFirstOrThrow();
    const { cookie } = await signIn();
    const mine = () => h.http().get('/v1/invites').set('Cookie', cookie).expect(200);
    expect((await mine()).body).toEqual([]);
    await h.http().post(`/v1/invites/${invite.id}/accept`).set('Cookie', cookie).expect(404);
    await post('contact/request', { phone: PHONE }, cookie).expect(200);
    await post('contact/verify', { phone: PHONE, code: texted() }, cookie).expect(200);
    expect((await mine()).body).toHaveLength(1);
  });

  it('sends notices by email to people without a phone', async () => {
    const { cookie } = await signIn();
    const shop = await h.http().post('/v1/shops').set('Cookie', cookie).send({ name: 'rupkotha', subdomain: 'rupkotha', category: 'clothing', sellerType: 'new' }).expect(201);
    await h.http().post(`/v1/shops/${shop.body.id}/close`).set('Cookie', cookie).send({ name: 'rupkotha' }).expect(200);
    expect(h.email.sent.at(-1)).toMatchObject({ to: EMAIL, subject: 'rupkotha is closed', text: expect.stringContaining('will be deleted on') });
    expect(h.sms.sent).toHaveLength(0);
  });

  it('refuses in production a code that could not arrive', async () => {
    const real = env.config();
    const spy = jest.spyOn(env, 'config').mockReturnValue({ ...real, NODE_ENV: 'production', EMAIL_PROVIDER: 'zoho' });
    const refused = await post('otp/request', { phone: PHONE }).expect(503);
    expect(refused.body.error).toBe('method_off');
    expect(h.sms.sent).toHaveLength(0);
    const notices = h.app.get(NoticesService);
    expect(notices.canReach({ phone: PHONE, email: null })).toBe(false);
    await notices.send({ phone: PHONE, email: EMAIL }, { sms: 'Hello', mail: { language: 'en', title: 'Hello', body: 'News', action: 'Open', link: 'https://x.example' } });
    expect(h.email.sent.at(-1)?.to).toBe(EMAIL);
    spy.mockReturnValue({ ...real, NODE_ENV: 'production', SMS_PROVIDER: 'alpha' });
    await post('otp/request', { email: EMAIL }).expect(503);
  });

  it('starts in production with SMS or email, but not without both', () => {
    const base = { DATABASE_URL: 'x', OTP_SECRET: 'x'.repeat(20), SESSION_SECRET: 'x'.repeat(20), PHONE_HASH_SECRET: 'x'.repeat(20), ENCRYPTION_KEY: 'x'.repeat(20), NODE_ENV: 'production', DOMAINS_PROVIDER: 'off', PAYMENTS_PROVIDER: 'off', META_PROVIDER: 'off', AI_PROVIDER: 'off' };
    const zoho = { EMAIL_PROVIDER: 'zoho', ZOHO_MAIL_USER: 'hello@example.com', ZOHO_MAIL_PASSWORD: 'secret' };
    const start = (extra: object) => {
      const before = process.env;
      process.env = { ...base, ...extra } as unknown as NodeJS.ProcessEnv;
      try {
        let answer: env.AppConfig;
        jest.isolateModules(() => (answer = (require('../src/config') as typeof env).config()));
        return answer!;
      } finally {
        process.env = before;
      }
    };
    expect(() => start({})).toThrow('nobody can sign in');
    expect(() => start({ EMAIL_PROVIDER: 'zoho' })).toThrow('ZOHO_MAIL_USER');
    expect(() => start({ ...zoho, ZOHO_MAIL_HOST: 'smtp.example.com' })).toThrow('ZOHO_MAIL_HOST');
    expect(start(zoho)).toMatchObject({ ZOHO_MAIL_HOST: 'smtp.zoho.com', ZOHO_MAIL_PORT: 587 });
    expect(start({ SMS_PROVIDER: 'alpha', SMS_API_KEY: 'k' }).EMAIL_PROVIDER).toBe('console');
  });

  it('hands messages to Zoho Mail over an encrypted connection', async () => {
    const real = env.config();
    const sendMail = jest.fn().mockResolvedValue({});
    const create = (nodemailer.createTransport as unknown as jest.Mock).mockReturnValue({ sendMail });
    const spy = jest.spyOn(env, 'config').mockReturnValue({ ...real, EMAIL_PROVIDER: 'zoho', ZOHO_MAIL_USER: 'hello@example.com', ZOHO_MAIL_PASSWORD: 'secret' });
    const mail = { subject: 'Hello', text: 'Plain', html: '<p>Nice</p>' };
    const zoho = new ZohoEmailProvider();
    await zoho.send(EMAIL, mail);
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ host: 'smtp.zoho.com', port: 587, secure: false, requireTLS: true, auth: { user: 'hello@example.com', pass: 'secret' } }));
    expect(sendMail).toHaveBeenCalledWith({ from: { name: 'Sellora AI', address: 'hello@example.com' }, to: EMAIL, ...mail, attachments: [expect.objectContaining({ cid: 'mark@sellora' })] });
    // The logo is really there.
    expect(existsSync(sendMail.mock.calls[0][0].attachments[0].path)).toBe(true);
    sendMail.mockRejectedValueOnce(new Error('535 Authentication Failed'));
    await expect(zoho.send(EMAIL, mail)).rejects.toBeInstanceOf(OutsideError);
    spy.mockReturnValue({ ...real, ZOHO_MAIL_PORT: 465, ZOHO_MAIL_USER: 'a@b.co', EMAIL_FROM: 'Shop <c@b.co>' });
    await new ZohoEmailProvider().send(EMAIL, mail);
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ port: 465, secure: true }));
    expect(sendMail).toHaveBeenLastCalledWith(expect.objectContaining({ from: 'Shop <c@b.co>' }));
  });

  it('writes the code email in the language of the page', async () => {
    await post('otp/request', { email: EMAIL, language: 'bn' }).expect(200);
    const sent = h.email.sent.at(-1)!;
    const code = codeIn(sent.text);
    expect(sent.subject).toBe(`${code} আপনার Sellora AI কোড`);
    expect(sent.html).toContain('<html lang="bn">');
    // In one piece, so it can be copied.
    expect(sent.html).toContain(`>${code}<`);
    await post('otp/verify', { email: EMAIL, code }).expect(200);
    await post('otp/request', { email: EMAIL, language: 'xx' }).expect(400);
  });

  it("shows a seller's text as text, never as HTML", () => {
    const { html, text } = noticeMail({ language: 'en', title: '<img src=x> & "Co"', body: '<script>alert(1)</script>', action: 'Open', link: 'https://x.example/?a=1&b="' });
    expect(html).not.toMatch(/<script|<img src=x|b="[^>]*"/);
    expect(html).toContain('&#60;img src=x&#62; &#38; &#34;Co&#34;');
    expect(text).toContain('Open: https://x.example');
    for (const purpose of ['login', 'contact'] as const) for (const language of ['en', 'bn'] as const) expect(codeMail('012345', purpose, language).html).toContain('>012345<');
  });

  it('says so when the email could not be sent', async () => {
    jest.spyOn(h.email, 'send').mockRejectedValueOnce(new OutsideError('unsure', 'no'));
    expect((await post('otp/request', { email: EMAIL }).expect(503)).body.error).toBe('email_failed');
  });
});
