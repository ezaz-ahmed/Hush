# Spec: Accessibility and mobile responsiveness

## Objective

The web app (#32 to #36) has four pages: home, `/chat` (consent gate, chat, citations, refusal and emergency states), `/privacy` and `/my-data`. They were built with some accessibility in place (labels, `role="alert"` on errors and emergencies, focus management on `/my-data`), but there was no pass over keyboard use, screen-reader announcements during streaming, or small screens. Patients use this on phones, and some use a keyboard or a screen reader. This ticket fixes the gaps found in the code below. It does not add features.

**Acceptance criteria (from issue #37):**

- [ ] Keyboard navigation and focus states
- [ ] ARIA live region for streaming messages
- [ ] Works on small screens

**What exists today (checked in the code):**

| Piece                                        | State                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Focus styles (`globals.css`)                 | Only `@import 'tailwindcss'`. No `focus-visible` styles anywhere in `src/`. Tailwind 4 preflight keeps browser defaults (Firefox `outline: auto`), so focus is visible but inconsistent, and faint on the dark Send / "I agree" buttons and the red emergency call link.                                                                                                                                                                   |
| Message list (`ChatView` in `chat/chat.tsx`) | `<div role="log" aria-live="polite">` wraps every message. Tokens are appended to the streaming message inside it, so screen readers can announce each chunk. The streaming message has `aria-busy`, which screen readers honour inconsistently. `chat.test.tsx` pins `role="log"` and `aria-live="polite"`.                                                                                                                               |
| Emergency (`EmergencyNotice`)                | `role="alert"` inside the polite log (#35, decided: a possible double announcement accepted over a missed one).                                                                                                                                                                                                                                                                                                                            |
| Input in flight                              | `<textarea disabled={inFlight}>`. Pressing Enter sends and disables the textarea, so focus falls to `<body>` for the whole stream; a `useEffect` refocuses it when the turn ends. `chat-dom.test.tsx` asserts `box().disabled === true` in flight.                                                                                                                                                                                         |
| Source panel                                 | Not a dialog: an inline `<section>` "Sources" list per answer; citation superscripts are `#src-…` anchor links. No Escape handling is needed.                                                                                                                                                                                                                                                                                              |
| `/my-data`                                   | Confirm step is inline (not a dialog). Focus moves to the confirm button, back to the trigger on cancel or failure, and to the `role="status"` block when done. Already good.                                                                                                                                                                                                                                                              |
| Tap targets                                  | Send, "I agree", `/my-data` buttons are `px-3 py-1 text-sm` (about 28px tall). Retry, "Not now", "My data", "View source" are bare text links. Emergency call link is `px-4 py-2 text-lg` (about 44px).                                                                                                                                                                                                                                    |
| Small screens                                | Layouts are single-column `max-w-2xl` with `p-4` / `p-6`, so they mostly fit. Risks: long unbroken strings (URLs, user text) in messages can overflow; `min-h-screen` (`100vh`) is taller than the visible area on mobile browsers, pushing the input below the fold; the textarea is `text-sm` (14px), which makes iOS Safari zoom on focus. Next adds `<meta name="viewport" content="width=device-width, initial-scale=1">` by default. |
| Web test tooling                             | Vitest; `*.test.tsx` with `renderToStaticMarkup`, `*-dom.test.tsx` with jsdom + Testing Library + user-event. jsdom does no layout, so widths, overflow and target sizes cannot be unit tested. No Playwright (planned in #56).                                                                                                                                                                                                            |

## Decisions

### 1. Keyboard navigation and focus states

- **One global focus style** in `globals.css`: `:focus-visible { outline: 2px solid var(--color-neutral-900); outline-offset: 2px }`. The offset puts the ring on the white page background, so it stays visible next to dark and red fills without a second colour. One rule covers every link, button and the textarea, present and future, instead of per-element classes. Mouse clicks do not show it (`:focus-visible`), keyboard focus always does. Never `outline: none` without a replacement.
- **Focus stays on the input while a reply streams.** The textarea becomes `readOnly` + `aria-disabled` in flight instead of `disabled`, so focus is not dropped to `<body>`. Send stays `disabled` in flight as today. A second Enter during streaming is already a no-op (`chatReducer` ignores `submit` while in flight). Typing is blocked by `readOnly`, so the behaviour for sighted users is unchanged.
- **Tab order is DOM order**, which is already logical on every page (nav "My data" → consent screen or messages → textarea → Send). No `tabIndex > 0`. No skip link: the chat page has one nav link before the content.
- **No Escape handling.** There is no dialog or popover in the app (the source panel and the `/my-data` confirm are inline). If a dialog is added later, it owns its Escape and focus trap.
- **Enter / Shift+Enter** in the textarea stay as built in #32 (Enter sends, Shift+Enter is a newline, IME composition is respected). A visible hint under the label ("Enter to send, Shift+Enter for a new line") is added so the behaviour is discoverable, and the textarea references it with `aria-describedby`.

### 2. ARIA live region for streaming messages

- **The message list stops being live.** Remove `role="log"` (it implies `aria-live="polite"`) and `aria-live` from the list; it becomes a plain container (a `<section aria-label="Conversation">` so it is a landmark screen-reader users can jump to). Tokens no longer trigger announcements.
- **One visually hidden polite region** (`<div role="status" aria-live="polite" aria-atomic="true" className="sr-only">`), always mounted in `ChatView`, holds the text to announce:
  - while `pending`/`streaming`: "Hush is answering" (once per turn, so the user knows something is happening);
  - on `done` with `answer`: the final answer text with the `[S#]` markers removed (the string parts from `splitCitations` joined), followed by "N sources" when there are citations;
  - on `done` with `refusal` / `no_answer`: "Hush can't answer this. " + the server text (same label as the visible notice);
  - on `error`: the visible error text;
  - on `done` with `emergency`: **nothing** (see below).
    The region's text is derived from the last assistant message in `state`, so it changes only when that message changes state, not on every token.
- **Emergency stays assertive.** `EmergencyNotice` keeps `role="alert"`. With the list no longer live, the alert is the only announcement for that turn, which also removes the double announcement #35 accepted. The polite region is left empty for emergencies so the alert is not repeated.
- The visible message rendering (`CitedText`, `Sources`, notices, Retry) is unchanged.

### 3. Works on small screens

Target: **320 CSS px wide** (WCAG 1.4.10 reflow), checked also at 375px and 768px, in portrait.

- No horizontal scroll on any page at 320px: message bubbles, notices, source excerpts and URLs get `break-words` (`overflow-wrap: anywhere` where needed) and `min-w-0`; user bubbles get `max-w-full`.
- Chat and consent containers use `min-h-dvh` instead of `min-h-screen`, so the input is not pushed under the mobile browser toolbar.
- The textarea uses at least 16px text on small screens (`text-base sm:text-sm`) so iOS does not zoom on focus. Pinch-zoom stays enabled: no `maximum-scale` or `user-scalable=no` in the viewport.
- **Tap targets at least 44×44 px** (WCAG 2.5.5) for buttons and standalone links: Send, Retry, "I agree", "Not now", "My data" nav links (chat and home), "View source", the three `/my-data` action and confirm buttons, Cancel, "Back to home", the emergency call link. Implemented with `min-h-11` (plus `inline-flex items-center` and padding for links). **Inline links inside a sentence** (citation superscripts, the "privacy notice" link in the consent text) are exempt, as WCAG 2.5.8 allows for inline targets.
- Shared button class strings in `my-data.tsx` (`button`, `danger`) are updated in place; no new shared component.

**Out of scope:** Playwright or any automated browser/visual test (#56); axe or other new dependencies; dark mode; landscape-specific layouts; auto-scrolling the conversation to the newest message; a skip link; localisation and RTL; reduced-motion work (the app has no animation); colour-contrast changes beyond the focus ring (current text colours, e.g. `neutral-500` on white at 4.7:1, already pass AA); any API change; rewording the privacy notice (would force a `PRIVACY_NOTICE_VERSION` bump).

## Risk

Not a high-risk area under CLAUDE.md: no change to redaction, consent enforcement, audit, retention, guardrails or prompts. **Safety-adjacent:** the emergency notice's announcement changes (the polite log no longer wraps it, so `role="alert"` alone announces it), and its call link gets a focus style. The tests below pin that the emergency still renders `role="alert"`, the `tel:` link stays reachable, and the polite region does not swallow or duplicate it. The PR description notes this.

## Design

### Files

| File                                                                    | Change                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/globals.css` (+ small test)                           | Global `:focus-visible` outline rule.                                                                                                                                                                                |
| `apps/web/src/app/chat/chat.tsx` + `chat.test.tsx`, `chat-dom.test.tsx` | Non-live conversation section; sr-only polite status region with a small pure `announcement(state)` helper; textarea `readOnly`/`aria-disabled` in flight; Enter hint; tap-target and wrapping classes; `min-h-dvh`. |
| `apps/web/src/app/chat/consent-gate.tsx` + test                         | Tap-target classes on "I agree" / "Not now"; `min-h-dvh`.                                                                                                                                                            |
| `apps/web/src/app/chat/page.tsx`, `apps/web/src/app/page.tsx`           | Tap-target classes on the "My data" links.                                                                                                                                                                           |
| `apps/web/src/app/my-data/my-data.tsx` + `my-data-dom.test.tsx`         | `min-h-11` on the shared button classes and "Back to home".                                                                                                                                                          |
| `docs/a11y-checklist.md` (new)                                          | The manual checklist below, with the date and browser it was last run on. Referenced from the PR.                                                                                                                    |

No new dependency, env var, migration or API change. `notice-body.tsx` is not touched.

### Code style

```tsx
// Pure, so it is unit tested without a DOM. Empty for emergencies: role="alert" announces those.
export function announcement(state: ChatState): string {
  const m = state.messages.findLast((x) => x.role === 'assistant');
  if (!m) return '';
  if (m.state === 'pending' || m.state === 'streaming') return 'Hush is answering';
  if (m.state === 'error') return m.content;
  // ...done kinds as in Decisions §2
}
```

## Commands

```bash
pnpm --filter @hush/web exec vitest run src/app/chat/chat.test.tsx
pnpm --filter @hush/web exec vitest run src/app/chat/chat-dom.test.tsx
pnpm --filter @hush/web dev          # manual checklist at http://localhost:3000
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy

Tests first. Unit tests cover behaviour jsdom can see (ARIA, focus, classes); layout is covered by a manual checklist because jsdom does no layout.

**Unit (Vitest):**

- **`chat.test.tsx` (`renderToStaticMarkup`):**
  - The message container has no `role="log"` and no `aria-live`; it is labelled "Conversation". (Replaces the current `role="log"` / `aria-live="polite"` assertion: a deliberate behaviour change, called out in the PR.)
  - Exactly one `role="status"` `aria-live="polite"` `aria-atomic="true"` element, `sr-only`.
  - `announcement()` cases: no messages → `''`; pending and streaming → "Hush is answering" (same string at different token counts); `answer` → text without `[S1]`-style markers plus "2 sources"; `refusal` and `no_answer` → "Hush can't answer this. " + text; `error` → error text; `emergency` → `''`.
  - Emergency still renders `role="alert"` and the `tel:` link (regression).
  - In flight, the textarea has `readonly` and `aria-disabled="true"` and no `disabled`; Send is `disabled`.
  - Send, Retry and the emergency link carry `min-h-11`; the textarea has `aria-describedby` pointing at the Enter hint.
- **`chat-dom.test.tsx` (jsdom):**
  - After Enter sends, `document.activeElement` is the textarea while tokens stream and after `done` (replaces the `box().disabled === true` assertion).
  - Typing during streaming does not change the value; a second Enter does not call `fetch` again.
  - The status region reads "Hush is answering" after the first token, keeps that text after more tokens, and then the final answer text after `done`.
  - A `done(emergency)` stream leaves the status region empty and shows `role="alert"`.
- **`consent-gate.test.tsx`, `my-data-dom.test.tsx`:** "I agree", "Not now" and the `/my-data` buttons carry `min-h-11`. Existing focus-management tests keep passing.
- **`globals.css` test** (reads the file, like `next-config.test.ts`): contains a `:focus-visible` rule with an `outline` and no bare `outline: none`.

**Manual checklist (`docs/a11y-checklist.md`), run in Chrome DevTools device mode and with a screen reader (VoiceOver or NVDA):**

1. Keyboard only, every page: every interactive element is reachable with Tab in a logical order, shows a visible focus ring, and activates with Enter/Space. No keyboard trap.
2. Chat: send with Enter; focus stays in the textarea during and after the reply; Shift+Enter adds a newline.
3. Screen reader: a streamed answer is announced once, when complete (not token by token), preceded by "Hush is answering"; a refusal is announced with its label; an emergency is announced immediately, once.
4. At 320px, 375px and 768px wide, on home, consent screen, chat (with a long answer, a long URL in user text, Sources, a refusal, an emergency and an error), `/privacy`, `/my-data` (including the confirm step and done state): no horizontal scroll, no clipped text, input visible without scrolling on an empty chat.
5. Tap targets: buttons and standalone links measure at least 44px high in DevTools.
6. iOS Safari (or simulator) if available: focusing the textarea does not zoom; pinch-zoom works.

## Boundaries

- Always: tests first; keep `role="alert"` and the `tel:` link on emergencies; keep one polite region and keep it out of the token path; read the Next 16 docs in `apps/web/node_modules/next/dist/docs/` before touching Next APIs (e.g. `viewport`).
- Ask first: adding any dependency (axe, Playwright); changing chat behaviour beyond the in-flight textarea change; touching `notice-body.tsx`; adding a dialog.
- Never: `outline: none` without a replacement; disable pinch-zoom; announce every token; announce the emergency through the polite region as well as the alert; put message content anywhere other than the DOM (no logging).

## Success criteria

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- Every unit case in the testing strategy has a test.
- The manual checklist is run once, recorded in `docs/a11y-checklist.md` with date and browsers, and all items pass.
- No new dependency, env var, migration or API change.
- PR notes: the `role="log"` removal and the `disabled` → `readOnly` change (both replace existing assertions), and that the emergency announcement path changed (safety-adjacent).

## Open questions

None. All five decided by the user:

1. **Announcement: the full answer.** The live region reads the final answer text with `[S#]` markers removed, followed by "N sources". Not just "Hush replied".
2. **Textarea in flight: `readOnly` + `aria-disabled`, not `disabled`.** Accepted, to keep focus in place. The existing `disabled` assertion is replaced.
3. **Tap targets: 44px (`min-h-11`).** Links inside a sentence are exempt.
4. **No Playwright in this ticket.** Manual checklist now; automated viewport and axe checks belong to #56.
5. **Checklist committed as `docs/a11y-checklist.md`.**
