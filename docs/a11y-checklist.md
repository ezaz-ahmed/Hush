# Accessibility checklist (#37)

Manual checks for what jsdom cannot see (layout, real focus rings, screen readers). Run with `pnpm --filter @hush/web dev` at http://localhost:3000, in Chrome DevTools device mode and with a screen reader (VoiceOver or NVDA).

**Last run:** Not yet run
**Date:** Not yet run
**Browsers / devices:** Not yet run
**Screen reader:** Not yet run

Mark each item Pass or Fail when run. Pages: home, `/chat` (consent screen and chat), `/privacy`, `/my-data`.

## 1. Keyboard and focus

Result: Not yet run

- [ ] Every interactive element on every page is reachable with Tab, in a logical order.
- [ ] Every focused element shows a visible focus ring (including Send, "I agree" and the emergency call link).
- [ ] Enter or Space activates buttons and links.
- [ ] No keyboard trap.
- [ ] Chat: Enter sends, Shift+Enter adds a newline, and focus stays in the textarea during and after the reply.

## 2. Screen reader live region

Result: Not yet run

- [ ] A streamed answer is announced once, when complete (not token by token), after "Hush is answering".
- [ ] The announced answer has no `[S#]` markers and ends with "N sources" when cited.
- [ ] A refusal or no-answer is announced with the "Hush can't answer this." label.
- [ ] An error is announced.
- [ ] An emergency is announced immediately and once (the `role="alert"` only, not the polite region).

## 3. Small screens: 320px, 375px, 768px (portrait)

Result: Not yet run

Check home, consent screen, chat (long answer, long URL in user text, Sources, refusal, emergency, error), `/privacy`, and `/my-data` (confirm step and done state).

- [ ] 320px: no horizontal scroll, no clipped text.
- [ ] 375px: no horizontal scroll, no clipped text.
- [ ] 768px: no horizontal scroll, no clipped text.
- [ ] Empty chat: input is visible without scrolling.

## 4. Tap targets

Result: Not yet run

Measure in DevTools; each must be at least 44px high. Inline links inside a sentence are exempt.

- [ ] Send, Retry, "I agree", "Not now".
- [ ] "My data" links (home and chat), "View source", "Back to home".
- [ ] `/my-data` action buttons, confirm buttons and Cancel.
- [ ] Emergency call link.

## 5. iOS zoom

Result: Not yet run

iOS Safari or simulator, if available.

- [ ] Focusing the textarea does not zoom the page.
- [ ] Pinch-zoom still works.
