# 🔒 Privacy & security

## Data boundaries

| Data | Where | When shared |
|---|---|---|
| Saved profile / aliases | Extension-local storage | Only matched values inserted into the chosen webpage on user action |
| Field metadata | Transient extension messages | Never sent to Groq |
| Groq key | Separate extension-local setting | Groq Authorization header only |
| Writing text | Transient request / preview | Groq only after explicit AI action |
| Undo snapshots | Content script memory | Never sent externally |

No cloud sync, analytics, telemetry, tracking or hidden background inference. Groq is a third-party processor: see [Groq privacy policy](https://groq.com/privacy-policy/). Do not claim that AI writing is offline or that Groq never retains data. Autofill works offline. A host page can read values once the user fills them, even before submission.

## Permission design

Ask for ordinary HTTP(S) site access only as needed. Explain that automatic form detection requires permission to inspect pages; give an all-sites opt-in for convenience plus per-site controls and revocation. Never inject on browser-internal pages; skip sensitive sites/fields and allow site blocking. `storage`, `scripting` and `activeTab` where needed; separate Groq host permission. Avoid broad unrelated APIs (history, cookies, clipboard read, webRequest).

## Security rules

- Never capture passwords, OTPs, card/bank details, secrets or hidden fields; reject obvious credential labels even if type=text. No background keylogging or automatic collection of typed answers.
- API keys are user-owned; never bundle a maintainer key, share it with website scripts or include it in logs, exports or CI artifacts. Local storage is not a secure vault; keys can be recovered by someone with browser/profile access. Provide remove/rotate key controls.
- Use extension-isolated content scripts, validate message schemas, sender origin, permissions and action scope. Restrict storage access to trusted extension contexts where supported. Do not expose arbitrary network proxy actions or external messaging.
- Render website labels and model outputs as plain text. No remote executable code, eval, unsanitized HTML or model tool execution. Pin dependencies and audit before release.
- No auto-submit, auto-navigation, or automatic overwriting of user input. Require confirmation for imports/resets; never auto-save text typed into arbitrary websites.

## Data control

Users can edit/delete fields, clear all local data, disable writing and block individual sites. Export only profile fields in versioned JSON; plaintext exports contain personal data, so warn users and exclude keys. Validate imports with size/field limits and preview merge or replacement. Deleting locally does not delete values previously sent to a website or Groq.

Reference: [Chrome extension privacy guidance](https://developer.chrome.com/docs/extensions/develop/security-privacy/user-privacy).
