import { ORDER_MESSAGE_TEXT, fillTemplate, formatTaka, type Language } from '@sellora/shared';
import { Check, Globe, Phone as PhoneIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import parcel from '@/app/site/media/parcel.webp';
import worn from '@/app/site/media/worn.webp';
import type { Copy } from '@/lib/site/copy';
import { localDigits } from '@/lib/text';

function Tile({ title, text, className = '', children }: { title: string; text: string; className?: string; children: ReactNode }) {
  return (
    <li className={`relative flex flex-col overflow-hidden rounded-[28px] bg-white sm:rounded-[36px] ${className}`}>
      <div className="p-7 sm:p-10">
        <h3 className="display text-[1.75rem] leading-[1.12] sm:text-[2.25rem] lang-bn:leading-[1.35]">{title}</h3>
        <p className="mt-3 max-w-[44ch] text-[17px] leading-[1.5] tracking-[-0.01em] text-muted lang-bn:leading-[1.7]">{text}</p>
      </div>
      {children}
    </li>
  );
}

/** What happens after the order, each shown with the screen a seller works in. */
export function Tiles({ lang, words: t }: { lang: Language; words: Copy['tiles'] }) {
  const ask = ORDER_MESSAGE_TEXT.ask[lang];
  const sold = [18, 11, 4];
  const till = [184_500_00, -109_200_00, -14_300_00, -5_400_00];
  return (
    <ul className="grid gap-4 sm:gap-5 lg:grid-cols-12">
      <Tile title={t.check.title} text={t.check.text} className="lg:col-span-7">
        <div className="mx-7 mt-auto rounded-t-[26px] bg-paper p-6 sm:mx-10 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="text-[21px] font-semibold tracking-[-0.025em]">{t.check.order}</p>
            <span className="rounded-full bg-danger-tint px-3.5 py-1.5 text-[15px] font-medium text-danger">{t.check.level}</span>
          </div>
          <ul className="mt-5 flex flex-col gap-3 text-[17px] tracking-[-0.01em]">
            {t.check.reasons.map((r) => <li key={r} className="flex items-center gap-3"><span aria-hidden className="size-2 shrink-0 rounded-full bg-danger" />{r}</li>)}
          </ul>
          <div aria-hidden className="mt-7 flex flex-wrap gap-2 text-[15px] font-medium">
            <span className="flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-on-brand"><PhoneIcon size={16} />{t.check.call}</span>
            <span className="flex h-11 items-center rounded-full bg-field-strong px-5">{t.check.advance}</span>
          </div>
        </div>
      </Tile>

      <Tile title={t.confirm.title} text={t.confirm.text} className="lg:col-span-5">
        <div className="mx-7 mt-auto pb-8 sm:mx-10 sm:pb-10">
          <p className="rounded-[24px] rounded-bl-lg bg-paper p-5 text-[17px] leading-[1.5]">{fillTemplate(ask.body, [t.confirm.name, t.confirm.shop, `#${localDigits(1042, lang)}`, t.confirm.item, formatTaka(258_000, lang)])}</p>
          <div className="mt-2 grid gap-2 text-center text-[17px] font-medium">
            <span className="rounded-[18px] bg-brand py-3.5 text-on-brand">{ask.buttons![0]}</span>
            <span className="rounded-[18px] bg-paper py-3.5 text-muted">{ask.buttons![1]}</span>
          </div>
        </div>
      </Tile>

      <Tile title={t.courier.title} text={t.courier.text} className="!bg-[#eeeeef] lg:col-span-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
        <img src={parcel.src} width={parcel.width} height={parcel.height} alt="" loading="lazy" className="-mt-10 aspect-[10/11] w-full object-cover object-[50%_72%] mix-blend-multiply [mask-image:linear-gradient(transparent,#000_22%)]" />
      </Tile>

      <Tile title={t.posts.title} text={t.posts.text} className="lg:col-span-7">
        <div className="mx-7 mt-auto overflow-hidden rounded-t-[26px] bg-paper sm:mx-10 sm:grid sm:grid-cols-[1fr_1.2fr] lg:flex-1 lg:mt-2">
          <div className="p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-11 place-items-center rounded-full bg-ink font-semibold text-white">{t.posts.shop[0]}</span>
              <p className="leading-5"><b className="font-semibold">{t.posts.shop}</b><br /><span className="flex items-center gap-1 text-sm text-muted">{t.posts.when}<Globe aria-hidden size={12} /></span></p>
            </div>
            <p className="mt-5 text-[17px] leading-[1.55] lang-bn:leading-[1.75]">{t.posts.caption}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
          <img src={worn.src} width={worn.width} height={worn.height} alt="" loading="lazy" className="aspect-[4/5] size-full object-cover object-top" />
        </div>
      </Tile>

      <Tile title={t.inbox.title} text={t.inbox.text} className="lg:col-span-7">
        <div className="mx-7 mt-auto flex flex-col gap-3 pb-8 text-[17px] leading-[1.5] sm:mx-10 sm:pb-10">
          <p className="max-w-[80%] self-start rounded-[22px] rounded-bl-md bg-paper px-5 py-3">{t.inbox.ask}</p>
          <p className="max-w-[84%] self-end break-words rounded-[22px] rounded-br-md bg-brand px-5 py-3 text-on-brand">{t.inbox.answer}</p>
        </div>
      </Tile>

      <Tile title={t.report.title} text={t.report.text} className="lg:col-span-5">
        <ul className="mx-7 mt-auto flex flex-col gap-5 pb-8 sm:mx-10 sm:pb-10">
          {t.report.bars.map((name, i) => (
            <li key={name}>
              <span className="flex justify-between gap-4 text-[17px]"><span>{name}</span><span className="tabular-nums text-muted">{localDigits(sold[i]!, lang)} {t.report.orders}</span></span>
              <span aria-hidden className="mt-2 block h-2 rounded-full bg-paper"><span className="block h-full rounded-full bg-brand" style={{ width: `${(sold[i]! / sold[0]!) * 100}%` }} /></span>
            </li>
          ))}
        </ul>
      </Tile>

      <Tile title={t.follow.title} text={t.follow.text} className="lg:col-span-5">
        <ol className="mx-7 mt-auto pb-8 sm:mx-10 sm:pb-10">
          {t.follow.steps.map((name, i) => {
            const done = i < 3;
            return (
              <li key={name} className="relative flex gap-4 pb-6 last:pb-0 lg:pb-9">
                {i < 3 && <span aria-hidden className={`absolute bottom-0 left-[13px] top-7 w-0.5 ${i < 2 ? 'bg-brand' : 'bg-field-strong'}`} />}
                <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full ${done ? 'bg-brand text-on-brand' : 'bg-field-strong'}`}>{done && <Check size={16} strokeWidth={2.6} />}</span>
                <span className="flex min-w-0 flex-1 justify-between gap-x-4 text-[17px] leading-7 max-sm:flex-col sm:items-baseline"><span className={done ? 'font-medium' : 'text-muted'}>{name}</span><span className="text-[15px] text-muted">{t.follow.times[i]}</span></span>
              </li>
            );
          })}
        </ol>
      </Tile>

      <Tile title={t.profit.title} text={t.profit.text} className="lg:col-span-7">
        <dl className="mx-7 mb-7 mt-auto rounded-[26px] bg-paper px-6 pt-4 text-[17px] sm:mx-10 sm:mb-10 sm:px-8">
          {t.profit.rows.map((name, i) => (
            <div key={name} className="flex justify-between gap-4 border-b border-line py-3.5"><dt>{name}</dt><dd className="whitespace-nowrap tabular-nums text-muted">{till[i]! < 0 && '−'}{formatTaka(Math.abs(till[i]!), lang)}</dd></div>
          ))}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-6"><dt className="font-medium">{t.profit.keep}</dt><dd className="display text-[2.5rem] leading-none tabular-nums sm:text-[3.25rem]">{formatTaka(till.reduce((a, b) => a + b, 0), lang)}</dd></div>
        </dl>
      </Tile>
    </ul>
  );
}
