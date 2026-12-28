/** Also what buyers see when a shop is paused or closed. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink">এই পেজটি এখন খোলা নেই</h1>
      <p className="mt-3 text-slate">লিংকটি আবার দেখুন, অথবা বিক্রেতার সাথে কথা বলুন।</p>
      <p lang="en" className="mt-6 text-sm text-slate">This page isn’t open right now. Check the link, or ask the seller.</p>
    </main>
  );
}
