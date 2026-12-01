# Writing assistant

Ditto has one writing action: **Fix grammar**. It checks spelling independently of grammar, including when the draft is a single word. It asks for minimal fixes and preserves slang, intentional emphasis, regional spelling, and casual casing and punctuation when they are part of the tone. It does not translate or generate answers.

Enable Writing in options with your own Groq key. Type in a native text box, textarea or ordinary contenteditable draft. Select a passage if desired, then click the pencil sparkle (or press **Alt+Shift+G**) to correct it in place. Escape cancels a pending request. Name, contact, search, credential and payment fields are excluded where identifiable. Edits that would replace complex formatting, attachments or embedded widgets are skipped. Canvas editors and frames are outside current support.

## Integration

The service worker sends a POST to `https://api.groq.com/openai/v1/chat/completions` with bearer authentication. It sends only the selected text or focused draft, up to 4,000 characters, and fixed copyediting instructions. The default model is GPT-OSS 20B. GPT-OSS 120B is available in settings. Both support [Groq structured output](https://console.groq.com/docs/structured-outputs). The worker validates the output and aborts on cancellation or after 15 seconds. Typing never starts a request, and requests are never retried automatically.

The API key is stored apart from the profile, never returned to page scripts, and excluded from backups. The options page shows only whether a key exists. Replace or remove it there. A usage limit error displays the wait time when Groq supplies it. Connection, model, authorization and malformed responses preserve the draft. Before replacing text, Ditto checks that the field is still focused and the original draft still matches. Chromium’s native text insertion sends an input event to the editor and preserves its undo history.

## Live evaluation

Run `node --env-file=.env scripts/check-groq.ts` to explicitly check a set of synthetic drafts. It prints exact matches and timings for synthetic drafts and exits with an error if any result differs. Review for grammar, tone, names, numbers, unchanged correct English and instruction-like content. The extension build does not load the key from the development environment.

## Shortcut reliability and activity

Alt+Shift+G resolves the currently focused field at the time of the press. Held-key repeats and presses during an active check are ignored. After a Groq 429 response, the worker blocks additional API requests until Retry-After has elapsed, using 60 seconds when that header is absent. This cooldown lasts for the current worker lifetime.

The options page shows recent outcomes in Writing activity, including sent requests, corrections, skipped fields, cancellations and failures. Page error popups are suppressed. Activity contains no drafts or site addresses and is limited to 100 events from the last hour of the current browser session. A shortcut intercepted before reaching the page cannot be recorded.

Activity groups new requests and outcomes by a random request identifier. Expand a row for the model, elapsed time, API request state and cooldown. Earlier events without identifiers stay separate until expiry.

Repeated checks resolve readiness again when necessary. Icon visibility does not cancel a running check. Ordinary styled text spans are supported, while attachments and nested widgets remain protected. Each in-page request has a 20-second cleanup deadline in addition to the API timeout, so a lost worker response cannot leave the shortcut locked.

When an old tab becomes active, the worker checks for its writing script and restores it if needed. Startup also checks existing tabs. Returning to a visible tab refreshes Writing settings, and ordinary MV3 worker restarts retain the page script. These lifecycle checks require scripting plus the existing browser-granted host access.
