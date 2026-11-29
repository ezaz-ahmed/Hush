import type { Metadata } from 'next';
import { MyData } from './my-data';

export const metadata: Metadata = { title: 'My data · Hush' };

export default function MyDataPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6 text-sm">
      <h1 className="text-2xl font-semibold">My data</h1>
      <MyData />
    </main>
  );
}
