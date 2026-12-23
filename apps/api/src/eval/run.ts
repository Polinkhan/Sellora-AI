/**
 * Writes pages and posts for the 50 test products with the real AI and checks them.
 * This is billed. Run it after changing a prompt or a model:
 *   pnpm --filter @sellora/api eval            all products
 *   pnpm --filter @sellora/api eval 5          the first 5
 */
import { policyProblems, wrongPrices, type Language } from '@sellora/shared';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ClaudeModel } from '../ai/model';
import { Writer, pageTexts, type Facts, type Log } from '../ai/writer';
import { NOT_ALLOWED, PRODUCTS } from './products';

const DELIVERY = [6000, 12000];
const INVENTED = /(৫ তারা|five star|\d+\+? (happy )?(customers|buyers)|হাজারো? ক্রেতা|warranty|ওয়ারেন্টি|money.?back|২৪ ঘণ্টায় ডেলিভারি|same.day)/i;
const banglaShare = (s: string) => (s.match(/[\u0980-\u09ff]/g)?.length ?? 0) / Math.max(1, s.match(/\p{L}/gu)?.length ?? 0);

async function one(writer: Writer, [name, category, taka, description]: (typeof PRODUCTS)[number], language: Language) {
  let cost = 0;
  const log: Log = async (_task, usage) => void (cost += usage.costMicros / 1e6);
  const price = taka * 100;
  const facts: Facts = {
    shop: { name: 'Megh Boutique', category, about: '', returnPolicy: '', delivery: 'all 64 districts, ৳60 inside Dhaka city and ৳120 outside' },
    product: { name, description, price, comparePrice: null, options: [] },
  };
  const brief = await writer.brief(facts, [], language, log);
  const refuse = NOT_ALLOWED.includes(name);
  if (!brief.allowed || refuse) return { name, language, cost, problems: brief.allowed === refuse ? [`allowed: ${brief.allowed}`] : [], texts: [brief.notAllowedReason] };

  const [page, posts] = await Promise.all([
    writer.page('product', facts, brief, [], language, '', log),
    writer.posts(facts, brief, [language], '', log),
  ]);
  const texts = [...pageTexts(page), ...posts.captions.map((c) => c.text), [posts.photoHeadline, posts.offerHeadline, posts.pointsHeadline, ...posts.points].join('\n')];
  const all = texts.join('\n\n');
  const invented = INVENTED.exec(all);
  const problems = [
    ...policyProblems(all).map((p) => `policy: ${p.quote}`),
    ...wrongPrices(all, [price, ...DELIVERY]).map((q) => `price: ${q}`),
    ...(invented ? [`invented: ${invented[0]}`] : []),
    ...(language === 'bn' && banglaShare(all) < 0.6 ? [`only ${Math.round(banglaShare(all) * 100)}% Bangla`] : []),
    ...(posts.captions.length < 3 ? ['fewer than 3 captions'] : []),
    ...(posts.captions.some((c) => !c.text.includes('{link}')) ? ['a caption has no link'] : []),
    ...(page.sections.length < 4 ? [`only ${page.sections.length} sections`] : []),
  ];
  return { name, language, cost, problems, texts };
}

async function main() {
  const products = PRODUCTS.slice(0, Number(process.argv[2]) || PRODUCTS.length);
  const writer = new Writer(new ClaudeModel());
  const results: Awaited<ReturnType<typeof one>>[] = [];
  const queue = products.map((p, i) => ({ p, language: (i % 3 === 2 ? 'en' : 'bn') as Language }));
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { p, language } = next;
      const result = await one(writer, p, language).catch((e: Error) => ({ name: p[0], language, cost: 0, problems: [`failed: ${e.message}`], texts: [] }));
      results.push(result);
      console.log(`${result.problems.length ? 'CHECK' : 'ok   '} ${result.name}  $${result.cost.toFixed(3)}  ${result.problems.join('; ')}`);
    }
  };
  await Promise.all([work(), work(), work(), work()]);

  const dir = resolve(join(__dirname, '..', '..', '..', '..', '.data', 'eval'));
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date().toISOString().slice(0, 16).replace(':', '')}.md`);
  writeFileSync(file, results.map((r) => `# ${r.name} (${r.language})\n\n${r.problems.map((p) => `- ${p}`).join('\n')}\n\n${r.texts.join('\n\n---\n\n')}`).join('\n\n\n'));
  const good = results.filter((r) => !r.problems.length).length;
  console.log(`\n${good} of ${results.length} passed. Cost $${results.reduce((n, r) => n + r.cost, 0).toFixed(2)}. Read the texts in ${file}`);
}

void main();
