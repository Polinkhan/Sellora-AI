/** Meta shows this link to people who asked for their data to be deleted. */
export default async function DataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 px-6 py-20">
      <h1 className="text-2xl font-bold tracking-tight">Your Facebook data is deleted</h1>
      <p className="text-slate">Sellora AI deleted the Pages and access you had connected through Facebook. Posts already published stay on your Page, where you can delete them yourself.</p>
      {code && /^[0-9a-f]{16}$/.test(code) && <p className="text-sm text-muted">Confirmation code: {code}</p>}
    </main>
  );
}
