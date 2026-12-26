'use client';

import { SHOP_CATEGORIES, suggestSubdomain, toAsciiDigits, type SellerType, type ShopCategory } from '@sellora/shared';
import { HumanCheck } from '@sellora/ui';
import { Check, MessageCircle, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Invites } from '@/components/invites';
import { formatTaka, useLanguage, useT } from '@/lib/i18n';
import { CHOSEN } from '@/lib/shop';
import sample from './sample.webp';
import { ApiError, api, siteUrl, storefrontUrl } from '@/lib/api';

type Step = 'phone' | 'code' | 'type' | 'shop';

const CATEGORY_LABELS: Record<ShopCategory, string> = {
  clothing: 'Clothing',
  gadgets: 'Gadgets',
  beauty: 'Beauty',
  food: 'Food',
  home: 'Home decor',
  other: 'Other',
};

const bigButton = 'h-14 rounded-xl bg-brand text-[17px] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_8px_20px_-8px_rgb(6_37_29/0.5)] transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50';

const STEPS: Step[] = ['phone', 'code', 'type', 'shop'];

export default function SignupPage() {
  const router = useRouter();
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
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
      await api('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone, human }) });
      setStep('code');
    }).finally(() => setHuman(''));
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await api<{ shops: unknown[] }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, code }),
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
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
    <main className="mx-auto flex w-full max-w-[460px] flex-col px-5 pb-10 pt-6 lg:pt-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-[9px] bg-brand">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2z" /></svg>
          </span>
          <span className="text-xl font-semibold tracking-tight">Sellora AI</span>
        </div>
        <button type="button" onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')} className="ml-auto mr-4 h-11 px-2 text-sm font-semibold text-brand hover:underline">
          {language === 'bn' ? 'English' : 'বাংলা'}
        </button>
        <span className="text-sm font-medium text-muted">{t('Step {n} of {total}', { n: stepIndex + 1, total: STEPS.length })}</span>
      </header>

      <div className="mt-5 flex gap-1.5" aria-hidden>
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= stepIndex ? 'bg-brand' : 'bg-line'}`} />
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">
          {t(error)}
        </p>
      )}

      {step === 'phone' && (
        <form onSubmit={sendCode} className="mt-10 flex animate-in flex-col gap-6">
          <h1 className="text-[36px] font-semibold leading-[1.1] tracking-[-0.03em]">{t('Start your online shop')}</h1>
          <p className="text-slate">{t('Add one photo. Sellora AI builds the shop, the posts and the order form.')}</p>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            {t('Mobile number')}
            <input
              className="field h-14 px-4 text-lg font-normal"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </label>
          <HumanCheck key={String(busy)} onToken={setHuman} language={language} />
          <PrimaryButton busy={busy}>{t('Send code')}</PrimaryButton>
          <p className="text-center text-xs text-muted">{t('By continuing you agree to our')} <a href={siteUrl('/terms', language)} target="_blank" rel="noreferrer" className="underline">{t('Terms')}</a> {t('and')} <a href={siteUrl('/privacy', language)} target="_blank" rel="noreferrer" className="underline">{t('Privacy Policy')}</a>{language === 'bn' ? '।' : '.'}</p>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={verify} className="mt-10 flex animate-in flex-col gap-6">
          <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em]">{t('Enter the code')}</h1>
          <p className="text-slate">{t('We sent a 6-digit code to {phone}.', { phone })}</p>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            {t('Code')}
            <input
              className="field h-16 px-4 text-center text-3xl font-semibold tracking-[0.4em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(toAsciiDigits(e.target.value).replace(/\D/g, ''))}
              required
            />
          </label>
          <button type="button" className="self-start text-sm font-semibold text-brand" onClick={() => setStep('phone')}>
            {t('Use a different number')}
          </button>
          <PrimaryButton busy={busy}>{t('Verify')}</PrimaryButton>
        </form>
      )}

      {step === 'type' && (
        <div className="mt-10 flex animate-in flex-col gap-4">
          <Invites onJoined={() => router.replace('/dashboard')} />
          <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em]">{t('Where is your business today?')}</h1>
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
              className={`flex items-start gap-4 rounded-2xl bg-white p-5 text-left transition-shadow ${sellerType === value ? 'shadow-[0_0_0_2px_var(--color-brand)]' : 'shadow-[0_0_0_1px_var(--color-line)] hover:shadow-[0_0_0_1px_var(--color-muted)]'}`}
            >
              <span aria-hidden className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${sellerType === value ? 'bg-brand text-white' : 'bg-paper'}`}>{sellerType === value && <Check size={14} strokeWidth={3} />}</span>
              <span>
                <span className="block text-lg font-semibold tracking-tight">{t(title)}</span>
                <span className="mt-1 block text-[15px] text-slate">{t(text)}</span>
              </span>
            </button>
          ))}
          <p className="text-sm text-muted">{t('This only changes your starting setup. Every feature in your plan stays available.')}</p>
          <button className={bigButton} onClick={() => setStep('shop')}>
            {t('Continue')}
          </button>
        </div>
      )}

      {step === 'shop' && (
        <form onSubmit={createShop} className="mt-10 flex animate-in flex-col gap-6">
          <h1 className="text-[32px] font-semibold leading-[1.15] tracking-[-0.025em]">{t('Name your shop')}</h1>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            {t('Shop name')}
            <input
              className="field h-14 px-4 text-lg font-normal"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            {t('Shop link')}
            <div className="field flex h-14 items-center px-4">
              <input
                className="min-w-0 flex-1 text-lg font-normal outline-none"
                value={subdomain}
                onChange={(e) => {
                  setSubdomainEdited(true);
                  setSubdomain(e.target.value.toLowerCase());
                }}
                required
              />
              <span className="text-base font-normal text-muted">.{storefrontUrl('x').split('://x.')[1]}</span>
            </div>
            {availability && (
              <span className={`text-sm font-medium ${availability.available ? 'text-brand' : 'text-danger'}`}>
                {availability.available ? t('This link is available') : availability.message && t(availability.message)}
              </span>
            )}
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">{t('What will you sell?')}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SHOP_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={`h-11 rounded-full px-4 text-sm font-semibold transition-colors ${category === c ? 'bg-brand text-white' : 'bg-white shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-brand-tint'}`}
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

/** What a photo turns into, beside the form on wide screens: the shop page, the order, the parcel. */
function Picture() {
  const t = useT();
  const slip = 'absolute flex w-[270px] items-center gap-3.5 rounded-2xl bg-white p-4 text-ink shadow-[0_24px_48px_-16px_rgb(0_0_0/0.55)]';
  return (
    <aside aria-hidden className="sticky top-0 hidden h-screen flex-col overflow-hidden bg-deep p-12 text-white lg:flex xl:p-16">
      <p className="max-w-md text-[34px] font-semibold leading-[1.12] tracking-[-0.03em] xl:text-[42px]">{t('One photo becomes a shop that takes orders.')}</p>
      <div className="relative mx-auto mt-auto h-[min(560px,64vh)] w-full max-w-[480px]">
        <div className="absolute inset-x-[12%] top-0 bottom-[-90px] overflow-hidden rounded-[28px] bg-white text-ink shadow-[0_40px_80px_-24px_rgb(0_0_0/0.6)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- one small picture */}
          <img src={sample.src} alt="" className="aspect-square w-full object-cover" />
          <div className="p-6">
            <p className="text-xl font-semibold tracking-tight">{t('Red Jamdani saree')}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-brand">{formatTaka(245000)}</p>
            <p className="mt-5 rounded-xl bg-brand py-3.5 text-center font-semibold text-white">{t('Order now')}</p>
          </div>
        </div>
        <div className={`${slip} -right-4 top-[7%]`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-brand"><MessageCircle size={20} /></span>
          <span className="text-sm leading-5"><span className="block font-semibold">{t('New order from Sylhet')}</span><span className="text-muted">{t('Pays when it arrives')}</span></span>
        </div>
        <div className={`${slip} -left-4 top-[43%]`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-brand"><Truck size={20} /></span>
          <span className="text-sm leading-5"><span className="block font-semibold">{t('Courier booked')}</span><span className="text-muted">{t('Collects {amount} for you', { amount: formatTaka(257000) })}</span></span>
        </div>
      </div>
    </aside>
  );
}
