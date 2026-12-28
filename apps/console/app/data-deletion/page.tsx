/** Meta shows this link to people who asked for their data to be deleted, so it is in both languages. */
export default async function DataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-10 px-6 py-20">
      {TEXTS.map(({ lang, title, text }) => (
        <section key={lang} lang={lang} className="flex flex-col gap-4">
          <h1 className="display text-[2rem] leading-[1.15] lang-bn:leading-[1.35]">{title}</h1>
          <p className="text-slate">{text}</p>
        </section>
      ))}
      {code && /^[0-9a-f]{16}$/.test(code) && <p className="text-sm text-muted">Confirmation code / নিশ্চিতকরণ কোড: {code}</p>}
    </main>
  );
}

const TEXTS = [
  { lang: 'bn', title: 'আপনার ফেসবুকের তথ্য মুছে ফেলা হয়েছে', text: 'ফেসবুক দিয়ে যেসব পেজ ও অনুমতি যুক্ত করেছিলেন, Sellora AI সেগুলো মুছে ফেলেছে। আগে প্রকাশ করা পোস্ট আপনার পেজে থাকবে, সেখান থেকে নিজেই মুছতে পারবেন।' },
  { lang: 'en', title: 'Your Facebook data is deleted', text: 'Sellora AI deleted the Pages and access you had connected through Facebook. Posts already published stay on your Page, where you can delete them yourself.' },
];
