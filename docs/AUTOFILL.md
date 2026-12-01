# ⚡ Autofill engine

## Flow

```mermaid
flowchart LR
    A[Scan] --> B[Extract labels]
    B --> C[Filter]
    C --> D[Rank matches]
    D --> E[Show card]
    E --> F[User clicks]
    F --> G[Fill and verify]
    G --> H[Result / Undo]
```

## 1. Detection

Start at document idle on enabled pages. Scan visible editable `input`, `textarea`, and supported `select` controls. Group by native form or a safe adapter-defined question/container. Observe DOM additions and relevant attribute changes with a debounced MutationObserver; ignore Ditto's own UI. Re-scan on SPA changes and stop on disable/navigation. Do not poll or inspect all keystrokes.

Extract metadata in priority order: `autocomplete`, associated label, `aria-labelledby` / `aria-label`, name, placeholder, nearby question heading. Use `id` only when meaningful; never depend on generated IDs alone. Normalize casing, spacing, punctuation and common label synonyms. Keep raw text for ambiguity and negative rules.

Google Forms needs an adapter for question containers and accessible labels. Start with text questions; only support additional controls after real tests. Skip unsupported cross-origin frames, closed shadow roots, custom widgets and hidden/disabled/read-only controls in V1.

## 2. Matching

Use a deterministic priority ladder:

1. Compatible semantic autocomplete token (e.g. `email`).
2. Exact normalized label or explicit saved alias.
3. Built-in semantic synonyms with compatible control type.
4. Fuzzy candidate ranking (Fuse.js); require a meaningful similarity, type agreement and a clear winner. Never auto-fill from fuzzy similarity alone without calibrated evidence.

Examples:

| Saved field | Match | Do not confuse with |
|---|---|---|
| Full name | Your name, Applicant name | Company name, Mother's name |
| Email | Email address, Contact email | Referral email |
| Phone | Mobile number, Contact number | Emergency contact |
| GitHub URL | GitHub profile, GitHub link | LinkedIn URL |
| College | University name, Institution | Company name |

Reject conflicting labels, unknown required formats, negative context and tied candidates. Prefer precision over filling every field. Do not duplicate one saved value across unrelated fields. Offer custom aliases in settings as the correction path.

## 3. Fill and undo

On click, re-scan the chosen group and verify field IDs are still valid. Recheck visibility, type and emptiness. Never overwrite existing answers. For standard and React-controlled inputs, use the appropriate native value setter and dispatch bubbling `input` / `change` events as needed. Verify actual values after rendering; do not claim success for rejected values. For native selects, require a unique exact option match. Respect maxlength and format; skip rather than truncate or guess.

Snapshot prior values and the exact values written, grouped by batch. Undo only if the field still exists and equals the value Ditto wrote. Do not undo subsequent user edits. No submit, next, apply, payment or navigation actions.

## 4. Tests

- Alias collisions, phone vs emergency contact, name vs company, email vs referral.
- HTML and React fixtures, multiple forms, delayed fields, Google Forms text questions.
- Hidden/password/OTP/payment controls and existing answers untouched.
- Duplicate DOM scans do not create duplicate cards; stale IDs safely skipped.
- Undo restores only unchanged filled values; reported count matches observed values.

## Optional labels and profile alternatives

Requirement hints such as `(optional)`, `[required]` and trailing `optional` are ignored for matching. Purpose qualifiers such as emergency contact remain meaningful.

Portfolio, Personal Website and Website are recognized as the same saved-link category. LinkedIn profile links have their own category. When a field explicitly lists profile-link alternatives separated by `/`, `|` or `or`, Ditto tries the choices from left to right and uses the first compatible saved value. For example, `Portfolio / GitHub / LinkedIn (optional)` prefers a saved portfolio and falls back to GitHub, then LinkedIn. Ambiguous choices and combinations of unrelated data types are skipped.

## Common wording

The local vocabulary covers contact abbreviations (mobile no., cell phone, email ID), profile links, education, city/state/country, postal addresses and short biographies. It strips common request wording such as “Please enter your…” and “What is your…”, while retaining purpose qualifiers. Custom aliases are normalized in the same way, and a recognized saved alias can connect a custom label to a standard category.

These rules use saved values only. They do not infer a country from a city, invent name parts, choose between conflicting saved answers, or treat an emergency contact as the applicant. Combined fields are filled only when their wording describes supported alternatives. New or ambiguous questions still need a saved matching label or alias.
