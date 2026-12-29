'use client';

import { SHOP_CATEGORIES, suggestSubdomain, toAsciiDigits, type SellerType, type ShopCategory } from '@sellora/shared';
import { HumanCheck, Wordmark, buttonClass, chipClass, inputClass } from '@sellora/ui';
import { Check, Mail, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Invites } from '@/components/invites';
import { useLanguage, useT } from '@/lib/i18n';
import { CHOSEN } from '@/lib/shop';
import photo from './seller.webp';
import { ApiError, api, siteUrl, storefrontUrl } from '@/lib/api';

type Step = 'contact' | 'code' | 'type' | 'shop';

const CATEGORY_LABELS: Record<ShopCategory, string> = {
  clothing: 'Clothing',
  gadgets: 'Gadgets',
  beauty: 'Beauty',
  food: 'Food',
  home: 'Home decor',
  other: 'Other',
};

const bigButton = `${buttonClass('primary')} !h-14 !text-[17px]`;
const otherButton = `${buttonClass('secondary')} !h-14 !text-[17px]`;
const title = 'display text-[2.6rem] leading-[1.05] sm:text-[3.1rem] lang-bn:leading-[1.3]';
const hint = 'text-[17px] leading-[1.5] text-muted lang-bn:leading-[1.7]';
const label = 'flex flex-col gap-2 text-[15px] font-medium';
const big = `${inputClass} !h-14 !text-[19px]`;

const STEPS: Step[] = ['contact', 'code', 'type', 'shop'];

export default function SignupPage() {
  const router = useRouter();
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState<Step>('contact');
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const contact = method === 'phone' ? { phone } : { email };
  const [code, setCode] = useState('');
  const [human, setHuman] = useState('');
  const [sellerType, setSellerType] = useState<SellerType>('new');
  const [name, setName] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [subdomainEdited, setSubdomainEdited] = useState(false);
  const [category, setCategory] = useState<ShopCategory>('clothing');
  const [availability, setAvailability] = useState<{ available: boolean; message?: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in? Skip ahead.
  useEffect(() => {
    api<{ shops: unknown[] }>('/auth/me')
      .then((me) => (me.shops.length && !new URLSearchParams(location.search).has('new') ? router.replace('/dashboard') : setStep('type')))
      .catch(() => undefined);
  }, [router]);

  useEffect(() => {
    if (!subdomainEdited) setSubdomain(suggestSubdomain(name));
  }, [name, subdomainEdited]);

  useEffect(() => {
    if (step !== 'shop' || !subdomain) return setAvailability(null);
    // What we know is about the link typed before.
    setAvailability(null);
    let current = true;
    const timer = setTimeout(() => {
      api<{ available: boolean; message?: string }>(`/shops/availability?subdomain=${encodeURIComponent(subdomain)}`)
        .then((a) => current && setAvailability(a))
        .catch(() => undefined);
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [subdomain, step]);

  async function run(fn: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach Sellora AI. Check your connection.');
    } finally {
      setBusy(false);
    }
  }

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api('/auth/otp/request', { method: 'POST', body: JSON.stringify({ ...contact, human, language }) });
      setStep('code');
    }).finally(() => setHuman(''));
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await api<{ shops: unknown[] }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ ...contact, code }),
      });
      if (res.shops.length) router.replace('/dashboard');
      else setStep('type');
    });
  };

  const createShop = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const shop = await api<{ id: string }>('/shops', {
        method: 'POST',
        body: JSON.stringify({ name, subdomain, category, sellerType, language }),
      });
      localStorage.setItem(CHOSEN, shop.id);
      // People who already sell have a product list; the others start with one product.
      router.replace(sellerType === 'existing' ? '/products/import' : '/products/new');
    });
  };

  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-2">
    <main className="mx-auto flex w-full max-w-[520px] flex-col px-6 pb-12 pt-6 sm:px-10">
      <header className="flex h-11 items-center justify-between">
        <a href={siteUrl('/', language)}><Wordmark size={27} /></a>
        <button type="button" onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')} className="h-11 rounded-full px-3 text-[15px] text-muted transition-colors hover:text-ink">
          {language === 'bn' ? 'English' : 'বাংলা'}
        </button>
      </header>

      <div className="flex flex-1 flex-col justify-center py-10">
      <div className="mb-9 flex items-center gap-2" role="img" aria-label={t('Step {n} of {total}', { n: stepIndex + 1, total: STEPS.length })}>
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 rounded-full transition-[width,background-color] duration-500 ease-out ${i === stepIndex ? 'w-8 bg-brand' : i < stepIndex ? 'w-1.5 bg-brand' : 'w-1.5 bg-field-strong'}`} />
        ))}
      </div>

      {error && (
        <p role="alert" className="mb-7 rounded-2xl bg-danger-tint px-5 py-4 text-[15px] font-medium text-danger">
          {t(error)}
        </p>
      )}

      {step === 'contact' && (
        <form onSubmit={sendCode} className="flex animate-in flex-col gap-6">
          <h1 className={title}>{t('Start your online shop')}</h1>
          <p className={hint}>{t('Add one photo. Sellora AI builds the shop, the posts and the order form.')}</p>
          {method === 'phone' ? (
            <label className={label}>
              {t('Mobile number')}
              <input
                className={big}
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </label>
          ) : (
            <label className={label}>
              {t('Email')}
              <input className={big} type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
          )}
          <HumanCheck key={String(busy)} onToken={setHuman} language={language} />
          <div className="flex flex-col gap-3">
            <PrimaryButton busy={busy}>{t('Send code')}</PrimaryButton>
            <button
              type="button"
              disabled={busy}
              className={otherButton}
              onClick={() => {
                setError('');
                setMethod(method === 'phone' ? 'email' : 'phone');
              }}
            >
              {method === 'phone' ? <Mail aria-hidden /> : <Smartphone aria-hidden />}
              {method === 'phone' ? t('Use email instead') : t('Use mobile number instead')}
            </button>
          </div>
          <p className="text-center text-sm text-muted">{t('By continuing you agree to our')} <a href={siteUrl('/terms', language)} target="_blank" rel="noreferrer" className="underline">{t('Terms')}</a> {t('and')} <a href={siteUrl('/privacy', language)} target="_blank" rel="noreferrer" className="underline">{t('Privacy Policy')}</a>{language === 'bn' ? '।' : '.'}</p>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={verify} className="flex animate-in flex-col gap-6">
          <h1 className={title}>{t('Enter the code')}</h1>
          <p className={hint}>{method === 'phone' ? t('We sent a 6-digit code to {phone}.', { phone }) : t('We sent a 6-digit code to {email}. If it is not there in a minute, look in your spam folder.', { email })}</p>
          <label className={label}>
            {t('Code')}
            <input
              className={`${inputClass} !h-18 text-center !text-[2rem] font-semibold tabular-nums tracking-[0.35em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(toAsciiDigits(e.target.value).replace(/\D/g, ''))}
              required
            />
          </label>
          <div className="flex flex-col gap-3">
            <PrimaryButton busy={busy}>{t('Verify')}</PrimaryButton>
            <button type="button" disabled={busy} className={otherButton} onClick={() => setStep('contact')}>
              {method === 'phone' ? t('Use a different number') : t('Use a different email')}
            </button>
          </div>
        </form>
      )}

      {step === 'type' && (
        <div className="flex animate-in flex-col gap-4">
          <Invites onJoined={() => router.replace('/dashboard')} />
          <h1 className={title}>{t('Where is your business today?')}</h1>
          {(
            [
              ['new', "I'm starting something new", "Start with one product. We'll guide you step by step."],
              ['existing', "I'm already selling", 'I have a Facebook Page and products. I want easier orders and courier.'],
            ] as const
          ).map(([value, title, text]) => (
            <button
              key={value}
              type="button"
              onClick={() => setSellerType(value)}
              aria-pressed={sellerType === value}
              className={`flex items-start gap-4 rounded-3xl p-6 text-left transition-[background-color,box-shadow] duration-200 ${sellerType === value ? 'bg-surface shadow-[0_0_0_2px_var(--color-brand)]' : 'bg-field hover:bg-field-strong'}`}
            >
              <span aria-hidden className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${sellerType === value ? 'bg-brand text-on-brand' : 'bg-field-strong'}`}>{sellerType === value && <Check size={14} strokeWidth={3} />}</span>
              <span>
                <span className="block text-[19px] font-semibold tracking-[-0.02em]">{t(title)}</span>
                <span className="mt-1 block text-[15px] leading-6 text-muted">{t(text)}</span>
              </span>
            </button>
          ))}
          <p className="text-[15px] leading-6 text-muted">{t('This only changes your starting setup. Every feature in your plan stays available.')}</p>
          <button className={bigButton} onClick={() => setStep('shop')}>
            {t('Continue')}
          </button>
        </div>
      )}

      {step === 'shop' && (
        <form onSubmit={createShop} className="flex animate-in flex-col gap-6">
          <h1 className={title}>{t('Name your shop')}</h1>
          <label className={label}>
            {t('Shop name')}
            <input
              className={big}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className={label}>
            {t('Shop link')}
            <div className={`${big} flex items-center has-focus-visible:bg-surface has-focus-visible:shadow-[0_0_0_2px_var(--color-brand)]`}>
              <input
                className="min-w-0 flex-1 bg-transparent text-[19px] font-normal outline-none"
                value={subdomain}
                onChange={(e) => {
                  setSubdomainEdited(true);
                  setSubdomain(e.target.value.toLowerCase());
                }}
                required
              />
              <span className="text-[17px] font-normal text-muted">.{storefrontUrl('x').split('://x.')[1]}</span>
            </div>
            {availability && (
              <span className={`text-[15px] font-normal ${availability.available ? 'text-brand' : 'text-danger'}`}>
                {availability.available ? t('This link is available') : availability.message && t(availability.message)}
              </span>
            )}
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[15px] font-medium">{t('What will you sell?')}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SHOP_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={chipClass(category === c)}
                >
                  {t(CATEGORY_LABELS[c])}
                </button>
              ))}
            </div>
          </fieldset>
          <PrimaryButton busy={busy} disabled={availability?.available === false}>
            {t('Create my shop')}
          </PrimaryButton>
        </form>
      )}
      </div>
    </main>
    <Picture />
    </div>
  );
}

function PrimaryButton({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: string }) {
  const t = useT();
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className={bigButton}
    >
      {busy ? t('Please wait…') : children}
    </button>
  );
}

/** Beside the form on wide screens. */
function Picture() {
  const t = useT();
  return (
    <aside aria-hidden className="sticky top-0 hidden h-screen p-4 lg:block">
      <div className="relative flex h-full items-end overflow-hidden rounded-[36px] bg-night text-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
        <img src={photo.src} alt="" className="absolute inset-0 size-full object-cover object-[42%_50%]" />
        <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" />
        <p className="display relative max-w-[14ch] p-12 text-[2.75rem] leading-[1.06] xl:p-14 xl:text-[3.5rem] lang-bn:leading-[1.3]">{t('One photo becomes a shop that takes orders.')}</p>
      </div>
    </aside>
  );
}
