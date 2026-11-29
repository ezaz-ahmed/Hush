import Link from 'next/link';
import { status } from '../lib/status';

export default async function HomePage() {
  const { ok, service } = await status();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2">
      <h1 className="text-2xl font-semibold">Hush</h1>
      <p className="text-sm text-neutral-500">
        {service}: {ok ? 'ok' : 'down'}
      </p>
      <Link href="/my-data" className="inline-flex min-h-11 items-center text-sm underline">
        My data
      </Link>
    </main>
  );
}
