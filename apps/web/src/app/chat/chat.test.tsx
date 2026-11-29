import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChatView, announcement, type ChatViewProps } from './chat';
import { initialChatState, type ChatState } from './chat-state';

const noop = () => {};

function render(state: Partial<ChatState> = {}, props: Partial<ChatViewProps> = {}) {
  return renderToStaticMarkup(
    <ChatView
      state={{ ...initialChatState, ...state }}
      input=""
      onInputChange={noop}
      onSubmit={noop}
      onRetry={noop}
      {...props}
    />,
  );
}

const user = { id: 'u1', role: 'user' as const, content: 'hello there' };

describe('ChatView', () => {
  it('renders a labelled textarea, a submit button and a non-live conversation section', () => {
    const html = render();

    expect(html).toMatch(/<label[^>]*for="chat-input"[^>]*>/);
    expect(html).toMatch(/<textarea[^>]*id="chat-input"/);
    expect(html).toContain('maxLength="2000"');
    expect(html).toMatch(/<button[^>]*type="submit"/);
    // #37 (deliberate): replaces the old role="log" + aria-live="polite" assertion.
    // The list is no longer live; the single sr-only status region announces instead.
    expect(html).not.toContain('role="log"');
    expect(html).toMatch(/<section[^>]*aria-label="Conversation"/);
    expect(html.match(/aria-live=/g)).toHaveLength(1);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toMatch(
      /<div(?=[^>]*role="status")(?=[^>]*aria-live="polite")(?=[^>]*aria-atomic="true")(?=[^>]*class="sr-only")/,
    );
  });

  it('marks a streaming assistant message busy', () => {
    const html = render({
      status: 'streaming',
      messages: [user, { id: 'a1', role: 'assistant', content: 'partial', state: 'streaming' }],
    });

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('partial');
  });

  it('shows a thinking indicator while pending', () => {
    const html = render({
      status: 'sending',
      messages: [user, { id: 'a1', role: 'assistant', content: '', state: 'pending' }],
    });

    expect(html).toContain('Thinking...');
  });

  it('shows the content of a done message, not busy', () => {
    const html = render({
      messages: [user, { id: 'a1', role: 'assistant', content: 'the answer', state: 'done' }],
    });

    expect(html).toContain('hello there');
    expect(html).toContain('the answer');
    expect(html).not.toContain('aria-busy="true"');
  });

  it('shows the error copy and an enabled Retry button', () => {
    const html = render({
      status: 'error',
      messages: [user, { id: 'a1', role: 'assistant', content: 'Oops failed', state: 'error' }],
    });

    expect(html).toContain('Oops failed');
    expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Retry<\/button>/);
  });

  it('disables Send and Retry while rate limited', () => {
    const html = render(
      {
        status: 'error',
        retryAfter: 12,
        messages: [
          user,
          { id: 'a1', role: 'assistant', content: 'Try again in 12 seconds.', state: 'error' },
        ],
      },
      { input: 'next question' },
    );

    expect(html).toContain('Try again in 12 seconds.');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Retry<\/button>/);
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*disabled=""|<button[^>]*disabled=""[^>]*type="submit"/,
    );
  });

  // T3: replaces the old `textarea disabled` assertion; readOnly + aria-disabled keeps focus in the box.
  it('makes the input read-only, not disabled, while sending', () => {
    const html = render({ status: 'sending' });
    const textarea = html.match(/<textarea[^>]*>/)?.[0] ?? '';

    expect(textarea).toContain('readOnly=""');
    expect(textarea).toContain('aria-disabled="true"');
    expect(textarea).not.toContain('disabled=""');
  });

  it('links the Enter hint to the input with aria-describedby', () => {
    const html = render({});

    expect(html).toMatch(/<textarea[^>]*aria-describedby="chat-hint"/);
    expect(html).toMatch(/id="chat-hint"[^>]*>Enter to send, Shift\+Enter for a new line</);
  });

  it('disables Send when the input is blank', () => {
    expect(render({}, { input: '   ' })).toMatch(
      /<button[^>]*disabled=""[^>]*type="submit"|<button[^>]*type="submit"[^>]*disabled=""/,
    );
    expect(render({}, { input: 'hi' })).not.toContain('disabled=""');
  });

  describe('non-answer kinds', () => {
    const cite = [
      {
        id: 'c1',
        chunkId: 'k1',
        documentId: 'd1',
        source: 's',
        title: 'T',
        excerpt: 'e',
        url: null,
      },
    ];
    const done = (kind: 'answer' | 'no_answer' | 'refusal' | 'emergency') =>
      render({
        messages: [
          user,
          {
            id: 'a1',
            role: 'assistant',
            content: 'server text [S1]',
            state: 'done',
            kind,
            citations: cite,
          },
        ],
      });

    it.each(['no_answer', 'refusal'] as const)(
      '%s shows the label and server text, no Sources, Retry, error class or alert',
      (kind) => {
        const html = done(kind);
        expect(html).toContain('Hush can&#x27;t answer this');
        expect(html).toContain('server text [S1]');
        expect(html).not.toContain('Sources');
        expect(html).not.toContain('Retry');
        expect(html).not.toContain('text-red-600');
        expect(html).not.toContain('role="alert"');
      },
    );

    it('emergency shows an alert, heading, server text and a tel link, no Sources', () => {
      const html = done('emergency');
      expect(html).toContain('role="alert"');
      expect(html).toContain('Medical emergency');
      expect(html).toContain('self-stretch');
      expect(html).not.toContain('self-start');
      expect(html).toContain('server text [S1]');
      expect(html).toMatch(/<a[^>]*href="tel:999"[^>]*>Call 999<\/a>/);
      expect(html).not.toContain('Sources');
      expect(html).not.toContain('can&#x27;t answer');
    });

    it('answer shows none of the refusal or emergency markers', () => {
      const html = done('answer');
      expect(html).not.toContain('role="alert"');
      expect(html).not.toContain('Medical emergency');
      expect(html).not.toContain('can&#x27;t answer');
      expect(html).not.toContain('tel:');
      expect(html).not.toContain('self-stretch');
    });
  });
});

describe('announcement', () => {
  const mk = (id: string) => ({
    id,
    chunkId: `c-${id}`,
    documentId: `d-${id}`,
    source: 'clinic',
    title: id,
    excerpt: 'e',
    url: null,
  });
  const cite = [mk('S1'), mk('S2')];
  const withLast = (m: Partial<Extract<ChatState['messages'][number], { role: 'assistant' }>>) =>
    ({
      ...initialChatState,
      messages: [user, { id: 'a1', role: 'assistant', content: '', state: 'done', ...m }],
    }) as ChatState;

  it('is empty with no messages or only a user message', () => {
    expect(announcement(initialChatState)).toBe('');
    expect(announcement({ ...initialChatState, messages: [user] })).toBe('');
  });

  it('says Hush is answering for pending and streaming, whatever the token count', () => {
    expect(announcement(withLast({ state: 'pending' }))).toBe('Hush is answering');
    expect(announcement(withLast({ state: 'streaming', content: 'a' }))).toBe('Hush is answering');
    expect(announcement(withLast({ state: 'streaming', content: 'a lot more text' }))).toBe(
      'Hush is answering',
    );
  });

  it('reads the answer without [S#] markers plus the source count', () => {
    const state = withLast({
      kind: 'answer',
      content: 'Take it daily [S1] with food [S1, S2].',
      citations: cite,
    });
    expect(announcement(state)).toBe('Take it daily with food. 2 sources');
  });

  it('uses the singular for one source and omits the count for none', () => {
    expect(
      announcement(withLast({ kind: 'answer', content: 'Yes [S1]', citations: [cite[0]!] })),
    ).toBe('Yes. 1 source');
    expect(
      announcement(withLast({ kind: 'answer', content: 'Yes! [S1]', citations: [cite[0]!] })),
    ).toBe('Yes! 1 source');
    expect(announcement(withLast({ kind: 'answer', content: '[S1][S2]', citations: cite }))).toBe(
      '2 sources',
    );
    expect(announcement(withLast({ kind: 'answer', content: 'Yes', citations: [] }))).toBe('Yes');
  });

  it.each(['refusal', 'no_answer'] as const)('prefixes the label for %s', (kind) => {
    expect(announcement(withLast({ kind, content: 'Not that.' }))).toBe(
      "Hush can't answer this. Not that.",
    );
  });

  it('reads the error text', () => {
    expect(announcement(withLast({ state: 'error', content: 'Something went wrong.' }))).toBe(
      'Something went wrong.',
    );
  });

  it('is empty for emergencies so the role="alert" is not repeated', () => {
    expect(announcement(withLast({ kind: 'emergency', content: 'Call now' }))).toBe('');
  });

  it('renders emergencies with the alert and tel link and an empty status region', () => {
    const html = renderToStaticMarkup(
      <ChatView
        state={withLast({ kind: 'emergency', content: 'Call now' })}
        input=""
        onInputChange={noop}
        onSubmit={noop}
        onRetry={noop}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="tel:999"');
    expect(html).toMatch(/role="status"[^>]*><\/div>/);
  });
});

// T4: jsdom has no layout, so these pin the classes; real sizes are in docs/a11y-checklist.md.
describe('ChatView small screens and tap targets', () => {
  const cite = [
    {
      id: 'c1',
      chunkId: 'k1',
      documentId: 'd1',
      source: 's',
      title: 'T',
      excerpt: 'e',
      url: 'https://example.com/a',
    },
  ];
  const assistant = (kind: 'answer' | 'emergency') =>
    render({
      messages: [
        user,
        {
          id: 'a1',
          role: 'assistant',
          content: 'text [S1]',
          state: 'done',
          kind,
          citations: cite,
        },
      ],
    });
  const tag = (html: string, re: RegExp) => html.match(re)?.[0] ?? '';

  it('fills the page main with flex-1 and no screen height', () => {
    const html = render();
    expect(html).toContain('flex-1');
    expect(html).not.toContain('min-h-dvh');
    expect(html).not.toContain('min-h-screen');
  });

  it('uses 16px text on small screens in the textarea', () => {
    expect(tag(render(), /<textarea[^>]*>/)).toContain('text-base sm:text-sm');
  });

  it('gives Send a 44px tap target', () => {
    expect(tag(render(), /<button[^>]*type="submit"[^>]*>/)).toContain('min-h-11');
  });

  it('gives Retry a 44px tap target', () => {
    const html = render({
      status: 'error',
      messages: [user, { id: 'a1', role: 'assistant', content: 'Oops', state: 'error' }],
    });
    const retry = tag(html, /<button[^>]*>Retry<\/button>/);
    expect(retry).toContain('min-h-11');
    expect(retry).toContain('min-w-11');
  });

  it('gives the emergency tel link a 44px tap target', () => {
    expect(tag(assistant('emergency'), /<a[^>]*href="tel:999"[^>]*>/)).toContain('min-h-11');
  });

  it('gives View source a 44px tap target', () => {
    expect(tag(assistant('answer'), /<a[^>]*href="https:\/\/example.com\/a"[^>]*>/)).toContain(
      'min-h-11',
    );
  });

  it('wraps long words and URLs instead of scrolling sideways', () => {
    const html = assistant('answer');
    expect(html).toMatch(/<p[^>]*class="[^"]*wrap-anywhere[^"]*"[^>]*>text/);
    expect(html).toMatch(/<p[^>]*class="[^"]*wrap-anywhere[^"]*"[^>]*>e<\/p>/);
    expect(html).toMatch(/<span[^>]*class="[^"]*wrap-anywhere[^"]*"[^>]*>/);
    expect(html).toMatch(/<(p|div)[^>]*class="[^"]*max-w-full[^"]*"/);
    expect(html).toMatch(/<p[^>]*class="[^"]*wrap-anywhere[^"]*"[^>]*>hello there<\/p>/);
  });
});
