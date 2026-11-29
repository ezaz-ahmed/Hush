'use client';

import type { ConsentRecord } from '@hush/shared';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getConsent } from '../../lib/consent-client';
import { deleteMyData, exportMyData, withdrawConsent } from '../../lib/my-data-client';

type Action = 'export' | 'delete' | 'withdraw';
type Consent = 'checking' | 'none' | ConsentRecord;

const ERRORS: Record<Action, string> = {
  export: "We couldn't download your data. Please try again.",
  delete: "We couldn't delete your data. Please try again.",
  withdraw: "We couldn't withdraw your consent. Please try again.",
};

const button = 'min-h-11 rounded border border-neutral-400 px-3 py-1 text-sm disabled:opacity-50';
const danger = 'min-h-11 rounded bg-red-700 px-3 py-1 text-sm text-white disabled:opacity-50';

// Exported data lives only in the Blob until the browser saves it.
function saveJson(data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `hush-my-data-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  // Revoking synchronously can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function MyData() {
  const [consent, setConsent] = useState<Consent>('checking');
  const [pending, setPending] = useState<Action | null>(null);
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [error, setError] = useState<Action | null>(null);
  const [done, setDone] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const inFlight = useRef(false); // state `pending` can be stale within one tick
  const triggers = useRef<Partial<Record<Action, HTMLButtonElement | null>>>({});
  const confirmBtn = useRef<HTMLButtonElement | null>(null);
  const statusEl = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    void getConsent(c.signal).then((r) => {
      if (c.signal.aborted) return;
      setConsent(r.ok ? r.record : 'none');
    });
    return () => c.abort();
  }, []);

  useEffect(() => {
    if (confirming) confirmBtn.current?.focus();
  }, [confirming]);

  // Return focus to the trigger once it is enabled again after a failure.
  useEffect(() => {
    if (error) triggers.current[error]?.focus();
  }, [error]);

  useEffect(() => {
    if (done) statusEl.current?.focus();
  }, [done]);

  const ask = (a: Action) => {
    setError(null);
    setConfirming(a);
  };
  const cancel = () => {
    const a = confirming;
    setConfirming(null);
    // Focus after the confirm UI unmounts.
    if (a) queueMicrotask(() => triggers.current[a]?.focus());
  };

  const run = async (a: Action) => {
    const signal = controller.current?.signal;
    if (inFlight.current || !signal) return;
    inFlight.current = true;
    setPending(a);
    setError(null);
    setConfirming(null);
    let ok: boolean;
    if (a === 'export') {
      const r = await exportMyData(signal);
      if (r.ok && !signal.aborted) saveJson(r.data);
      ok = r.ok;
    } else {
      ok = (await (a === 'delete' ? deleteMyData(signal) : withdrawConsent(signal))).ok;
    }
    inFlight.current = false;
    if (signal.aborted) return;
    setPending(null);
    if (!ok) setError(a);
    else if (a !== 'export') setDone(true);
  };

  if (done) {
    return (
      <div role="status" tabIndex={-1} ref={statusEl} className="flex flex-col gap-3">
        <p>
          Your data is being deleted. You will need to agree to the privacy notice again to use the
          chat.
        </p>
        <Link href="/" className="inline-flex min-h-11 items-center underline">
          Back to home
        </Link>
      </div>
    );
  }

  const section = (
    a: Action,
    title: string,
    body: ReactNode,
    label: string,
    confirm?: { text: string; yes: string },
    showButton = true,
  ) => (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-medium">{title}</h2>
      {body}
      {showButton && confirming === a && confirm ? (
        <div className="flex flex-col gap-2">
          <p>{confirm.text}</p>
          <div className="flex gap-3">
            <button
              type="button"
              ref={confirmBtn}
              className={danger}
              disabled={pending !== null}
              onClick={() => void run(a)}
            >
              {confirm.yes}
            </button>
            <button type="button" className={button} onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        showButton && (
          <div>
            <button
              type="button"
              ref={(el) => {
                triggers.current[a] = el;
              }}
              className={button}
              disabled={pending !== null}
              onClick={() => (confirm ? ask(a) : void run(a))}
            >
              {a === 'export' && pending === a ? 'Preparing download...' : label}
            </button>
          </div>
        )
      )}
      {error === a && (
        <p role="alert" className="text-red-700">
          {ERRORS[a]}
        </p>
      )}
    </section>
  );

  return (
    <>
      {section(
        'export',
        'Download my conversations',
        <p>Save a JSON copy of your conversations and consent record.</p>,
        'Download my conversations',
      )}
      {section(
        'delete',
        'Delete all my data',
        <p>Remove your conversations and consent record from Hush.</p>,
        'Delete all my data',
        {
          text: 'This permanently deletes your conversations and consent record. It cannot be undone.',
          yes: 'Yes, delete everything',
        },
      )}
      {section(
        'withdraw',
        'Withdraw consent',
        consent === 'checking' ? (
          <p>Checking...</p>
        ) : consent === 'none' ? (
          <p>You have not given consent.</p>
        ) : (
          <p>
            You agreed to privacy notice {consent.noticeVersion} on{' '}
            {new Date(consent.grantedAt).toLocaleDateString()}.
          </p>
        ),
        'Withdraw consent',
        {
          text: 'Withdrawing consent also deletes all your data. It cannot be undone.',
          yes: 'Yes, withdraw and delete',
        },
        typeof consent === 'object',
      )}
    </>
  );
}
