# 🔒 Privacy & security

## Data boundaries

| Data | Where | When shared |
|---|---|---|
| Saved profile / aliases | Extension-local storage | Only matched values inserted into the chosen webpage on user action |
| Field metadata | Transient extension messages | Never sent to Groq |
| Groq key | Separate extension-local setting | Groq Authorization header only |
| Writing text | Transient request / correction | Groq only after explicit AI action |
| Undo snapshots | Content script memory | Never sent externally |

No cloud sync, analytics, telemetry, tracking or hidden background inference. Groq is a third-party processor: see [Groq privacy policy](https://groq.com/privacy-policy/). Do not claim that AI writing is offline or that Groq never retains data. Autofill works offline. A host page can read values once the user fills them, even before submission.

## Permission design

Ditto requests access to HTTP(S) pages at installation so it can find matching fields automatically. Detection runs in the top-level page and checks whether fields are empty locally. The background worker validates the document and browser access before returning matches or fill values. Pause detection in Preferences or restrict Ditto's site access in the browser.

Writing is off by default. Enabling it in options lets Ditto show a local control beside eligible drafts. Clicking **Fix grammar** is the only time that draft or selection leaves the browser. Ditto does not persist drafts or suggestions.

## Security rules

- Never capture passwords, OTPs, card/bank details, secrets or hidden fields; reject obvious credential labels even if type=text. No background keylogging or automatic collection of typed answers.
- API keys are user-owned; never bundle a maintainer key, share it with website scripts or include it in logs, exports or CI artifacts. Local storage is not a secure vault; keys can be recovered by someone with browser/profile access. Provide remove/rotate key controls.
- Use extension-isolated content scripts, validate message schemas, sender origin, permissions and action scope. Restrict storage access to trusted extension contexts where supported. Do not expose arbitrary network proxy actions or external messaging.
- Render website labels and model outputs as plain text. No remote executable code, eval, unsanitized HTML or model tool execution. Pin dependencies and audit before release.
- Ditto updates a draft only after an explicit grammar check on that draft. It does not submit or navigate. Require confirmation for imports/resets; never auto-save text typed into arbitrary websites.

## Data control

Users can edit or delete saved fields and export their profile as versioned JSON. Backups contain the saved fields in plain text and exclude extension settings and credentials kept separately. Import accepts files up to 10 MiB and 500 fields. It shows a count and asks for confirmation before merging or replacing the saved profile. Deleting locally cannot remove values a website already received.

Reference: [Chrome extension privacy guidance](https://developer.chrome.com/docs/extensions/develop/security-privacy/user-privacy).

## Writing activity

Recent writing outcomes are held in extension session storage. The list is limited to 100 events from the last hour and is filtered when read or updated. It records timestamps, random request identifiers, model names, elapsed times, fixed outcome codes and optional wait times, without draft text, URLs, profile values or credentials. Restarting the browser clears session storage.

The scripting permission restores Ditto’s bundled writing script in existing HTTP(S) tabs when it is missing after extension restart or update. The worker checks the tab connection first. Restricted pages and browser-withheld access are skipped. Reconnection sends no draft to Groq.
