import type { Metadata } from 'next';
import Link from 'next/link';
import { Chat } from './chat';
import { ConsentGate } from './consent-gate';

export const metadata: Metadata = { title: 'Chat · Hush' };

export default function ChatPage() {
  return (
    <main className="flex min-h-dvh flex-col">
      <h1 className="sr-only">Hush chat</h1>
      <nav className="p-2 text-right text-sm">
        <Link href="/my-data" className="inline-flex min-h-11 items-center underline">
          My data
        </Link>
      </nav>
      <ConsentGate>
        <Chat />
      </ConsentGate>
    </main>
  );
}
