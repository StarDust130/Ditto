# Writing assistant

Ditto has one writing action: **Fix grammar**. It checks spelling independently of grammar, including when the draft is a single word. It asks for minimal fixes and preserves slang, intentional emphasis, regional spelling, and casual casing and punctuation when they are part of the tone. It does not translate or generate answers.

Enable Writing in options with your own Groq key. Type in a native text box, textarea or ordinary contenteditable draft. Select a passage if desired, then click the pencil sparkle (or press **Alt+Shift+G**) to correct it in place. Escape cancels a pending request. Name, contact, search, credential and payment fields are excluded where identifiable. Edits that would replace complex formatting, attachments or embedded widgets are skipped. Canvas editors and frames are outside current support.

## Integration

The service worker sends a POST to `https://api.groq.com/openai/v1/chat/completions` with bearer authentication. It sends only the selected text or focused draft, up to 4,000 characters, and fixed copyediting instructions. The default model is GPT-OSS 20B. GPT-OSS 120B is available in settings. Both support [Groq structured output](https://console.groq.com/docs/structured-outputs). The worker validates the output and aborts on cancellation or after 15 seconds. Typing never starts a request, and requests are never retried automatically.

The API key is stored apart from the profile, never returned to page scripts, and excluded from backups. The options page shows only whether a key exists. Replace or remove it there. A usage limit error displays the wait time when Groq supplies it. Connection, model, authorization and malformed responses preserve the draft. Before replacing text, Ditto checks that the field is still focused and the original draft still matches. Chromium’s native text insertion sends an input event to the editor and preserves its undo history.

## Live evaluation

Run `node --env-file=.env scripts/check-groq.ts` to explicitly check a set of synthetic drafts. It prints exact matches and timings for synthetic drafts and exits with an error if any result differs. Review for grammar, tone, names, numbers, unchanged correct English and instruction-like content. The extension build does not load the key from the development environment.
