# ⚡ Ditto — Development Roadmap

> Build small. Test real behaviour. Understand the code. Then move forward.

The single source of truth for V1 phase order, acceptance tests and development progress. Read this with `README.md` and relevant files in `docs/` before implementing. Detailed architecture and release instructions belong in the existing docs, not duplicated here.

## 📍 Current status

- **Current phase:** 08 — Writing UI & Final Release
- **Verified:** 6 / 8
- **Target:** Desktop Chromium, distributed through GitHub Releases
- **Baseline:** Phases 01–06 are verified. Phases 07–08 are ready for maintainer review.

| Phase | Deliverable | Status |
| :---: | --- | --- |
| 01 | Foundation & Design System | ✅ Verified |
| 02 | My Information & Storage | ✅ Verified |
| 03 | Smart Information Engine | ✅ Verified |
| 04 | Form Detection Engine | ✅ Verified |
| 05 | Autofill & Floating UI | ✅ Verified |
| 06 | Autofill Production Hardening | ✅ Verified |
| 07 | Groq AI Integration | ✅ Verified |
| 08 | Writing UI & Final Release | ✅ Verified |

⬜ Pending · ⏳ Next · 🚧 In progress · 🧪 Review/testing · ✅ Verified · 🚫 Blocked

## 🎯 Non-negotiable constraints

- One local profile per device. No accounts, backend, cloud sync, telemetry or analytics.
- React for toolbar/options; vanilla TypeScript and CSS for small injected UI. Shadow DOM for style isolation, not security.
- Compact, accessible UI. Auto/Light/Dark; in-page Auto follows the site when detectable, otherwise system preference. No remote fonts.
- Deterministic autofill. Fill only eligible, empty, confidently matched fields after user action. Never submit, overwrite or guess. Keep profile values out of page UI and send only necessary values at fill time.
- No passwords, OTPs, payment/credential fields, keylogging or hidden-field fills. Build safety into each feature, not just Phase 06.
- Groq is optional, uses the user's own key, and receives only explicitly requested writing text plus editing instructions. Keep keys out of exports, content-script messages and logs.
- No polling or unnecessary site injection. Keep dependencies small; add them only for a concrete need.
- Desktop first. Firefox Android is a follow-up requiring signing and device testing. No claim of universal site support.

## 🧪 Testing contract

**U** = unit (Vitest) · **I** = integration (Vitest or real-browser Playwright as appropriate) · **E** = end-to-end (Playwright) · **M** = maintainer manual check.

Each test below is a required acceptance scenario, initially **not run**. Implement automated tests for deterministic logic and critical workflows; combine related cases into parameterized tests. Manual checks cover visual quality, real-site compatibility and things that cannot reasonably be automated. Do not duplicate every manual test in code. Reuse fixtures and tests in later phases rather than writing the same test twice.

Use synthetic data, local HTML/React fixtures, a separate browser profile and mocked AI responses. Never submit real applications or put real personal information/API keys into test files. For extension E2E tests, use a supported Chromium persistent context with the actual unpacked extension; a mocked extension API is not proof that browser integration works. If the environment cannot run a browser, record the blocker and provide reproducible manual steps. A skipped, mocked-only or unexecuted check is not a verified end-to-end result.

## 🧩 Milestone A — Smart Autofill

### 01 — Foundation & Design System

**Build**

- [x] Reuse WXT scaffold; configure metadata, Tailwind, type checking, lint and Vitest scripts.
- [x] Remove starter branding, logging and unnecessary content-script injection.
- [x] Compact toolbar (~280px), working options navigation, My Information empty state and appearance preferences.
- [x] Minimal CSS tokens, accessible controls and Auto/Light/Dark preferences for extension pages.
- [x] Align existing docs with agreed architecture and this phase order. Do not implement profile CRUD or autofill yet.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 01-01 | M | Build; load actual output in Brave/Chrome | Extension loads; correct name/icon; no load errors. |
| 01-02 | E/M | Click toolbar icon, then My Information | Popup opens; real options page opens; no fake data/actions. |
| 01-03 | I/E | Choose Light/Dark; close and reopen popup/options; reload extension | Explicit choice persists and both pages agree. |
| 01-04 | M/E | Auto mode; change system/browser emulated colour preference | UI updates to appropriate theme without reload. |
| 01-05 | M | Tab through controls, activate with keyboard, zoom UI | Visible focus, readable text, no inaccessible actions or clipped content. |
| 01-06 | M | Visit ordinary site; inspect page, worker console and manifest | No starter injection/logging, unexpected errors, broad host permissions or extension-originated external requests. |

**Manual sign-off:** Load `.output/chrome-mv3/` (or actual generated path), open popup/options, switch themes, inspect manifest and console. No fake autofill button that appears functional.

**Exit gate:** Working extension shell, usable themes and navigation, all applicable checks green. No profile CRUD, detector, autofill or AI.

### 02 — My Information & Storage

**Build**

- [x] Versioned Zod-validated local profile, stable field IDs and storage module.
- [x] Compact searchable list; add/edit/delete standard or arbitrary custom fields, multiline answers and optional aliases.
- [x] Empty, loading, validation and storage-error states. Avoid data loss on failed writes; protect storage access from page contexts where supported.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 02-01 | U/I/E | Add name, email, GitHub and multiline custom answer | Correct values saved and rendered; unique stable IDs. |
| 02-02 | E | Edit a value and aliases; delete one field | Only intended field changes; deleted field stays deleted. |
| 02-03 | U/E | Empty label/value, invalid typed email, duplicate/conflicting aliases | Clear validation or explicit conflict handling; existing data preserved. |
| 02-04 | E | Search using mixed-case label; clear search | Matching rows displayed; full list restored. |
| 02-05 | E/M | Close/reopen options, reload extension, restart browser | Saved values and preferences persist. |
| 02-06 | I | Malformed stored record or unsupported schema version | Safe error/recovery path; no silent destructive reset. |
| 02-07 | I | Simulate failed storage write | Honest error, no false success, prior persisted data preserved. |
| 02-08 | M/I | Inspect logs and storage boundaries | No PII logging; no network sync; storage is extension-local. |

**Manual sign-off:** Save 5–10 synthetic fields, edit/search/delete, restart the browser, verify results. Test a long answer and keyboard operation in both themes.

**Exit gate:** Reliable local CRUD and persistence. No form scanning or AI.

### 03 — Smart Information Engine

**Build**

- [x] Pure TypeScript normalization, canonical field keys and alias lookup.
- [x] Return review-only name-part suggestions. Explicitly saved name parts confirm or override those suggestions. Derive GitHub handles from recognizable profile URLs.
- [x] Prioritize compatible autocomplete tokens, exact labels and explicit aliases. Reject conflicts, ties and incompatible types. Keep fuzzy matching out of this phase.
- [x] Expose typed matching results and reasons without DOM or network dependency.

**Acceptance tests** (fixtures: full name `Chandrashekhar Yadav`, confirmed given name `Chandrashekhar`, family name `Yadav`, personal email, phone and GitHub URL)

| ID | Type | Input / scenario | Expected result |
| --- | --- | --- | --- |
| 03-01 | U | `Name`, `FULL NAME`, `full_name`, `fullName`, `Your Name` | Full name. |
| 03-02 | U | `First Name`, `Given Name`, `fname`; `Surname`, `Family Name` | Confirmed given/family name respectively. |
| 03-03 | U | Single-word or multi-part name; explicit user overrides | No invented surname; uncertain derivation requires review; override wins. |
| 03-04 | U | `Mobile`, `Contact Number`, `Telephone`; `Email ID`, `E-mail` | Compatible phone/email respectively. |
| 03-05 | U | `GitHub profile` vs `GitHub username`; saved custom alias | Correct URL vs username when derivable; alias resolves correct custom field. |
| 03-06 | U | `Father's Name`, `Company Name`, `Emergency Contact Number`, `Referral Email` | Skip unless explicitly saved for that exact distinct purpose. |
| 03-07 | U | Password/OTP/card fields disguised as text; hidden metadata if supplied | Reject; no match even with similar saved alias. |
| 03-08 | U | Conflicting label/autocomplete/type, tied aliases, unrelated question | No auto-fill candidate. |
| 03-09 | U | Missing data, blank labels, case/punctuation variations | No crash or invented data; supported variations resolve. |

**Manual sign-off:** Review fixture results and explain normalization, alias lookup, canonical keys, derivation and ambiguity rules. A passing unit suite is the main gate; no browser UI needed yet.

**Exit gate:** Correct results on curated unambiguous fixtures; zero known incorrect/sensitive matches in the suite. No AI, DOM or network dependency.

### 04 — Form Detection Engine

**Build**

- [x] Permission-aware injection on granted HTTP(S) pages only; no unrelated APIs. Detect eligible text inputs/textarea and safe form groups.
- [x] Extract labels, autocomplete tokens, ARIA references, names and placeholders. Add a tested Google Forms text-question adapter.
- [x] Observe relevant DOM changes with debouncing and cleanup; handle SPA changes without polling.
- [x] Keep element references in the content script. Detection checks emptiness locally and sends only metadata.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 04-01 | E | Basic HTML inputs with associated and wrapping labels | Correct metadata and eligible fields. |
| 04-02 | E | ARIA labels, autocomplete, name/placeholder fallback; generated IDs | Correct meaningful signals; unknown labels not guessed. |
| 04-03 | E | React fixture; inputs mounted later or replaced | New fields detected; stale references invalidated; no duplicates. |
| 04-04 | E | Hidden, disabled, read-only, offscreen-but-scrollable and credential inputs | Hidden/ineligible/sensitive fields excluded; ordinary visible-rendered fields below fold remain detectable. |
| 04-05 | E | Multiple forms and controls without native form wrapper | Distinct safe groups; ambiguous scope not merged silently. |
| 04-06 | E | DOM mutations unrelated to forms, SPA navigation, disable/re-enable | Bounded relevant scans; cleanup and no duplicate observers. |
| 04-07 | E/M | Google Forms text questions on a synthetic form | Question metadata correctly identified; unsupported widgets ignored. |
| 04-08 | E/M | Visit a new origin, an unsupported frame/widget and a page without forms | Card appears automatically on supported top-level forms when browser access is available. No false detection elsewhere. |

**Manual sign-off:** Use local HTML/React fixtures and a test Google Form. Inspect sanitized metadata via test/debug tooling, not raw personal values. Verify that detection alone never changes form inputs or submits anything.

**Exit gate:** Reliable read-only detection and grouping on supported controls, with no unnecessary scanning or UI injection.

### 05 — Autofill & Floating UI

**Build**

- [x] Connect detector, background matcher and scoped fill requests; validate sender, permissions and message schemas now.
- [x] Minimal 220–260px Shadow DOM card with reliable match counts, dismiss/reopen, form selection when ambiguous, website-aware Auto theme and manual override.
- [x] Revalidate eligibility at click time; use native setters/events, verify results after render; report actual counts.
- [x] Safe undo; preserve existing values, skip incompatible input and leave submission to the user.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 05-01 | E | Open form with 4 matching empty fields and 1 unknown | One card shows 4 matches; no values filled until click. |
| 05-02 | E | Click Fill all in HTML and React-controlled fixtures | Correct values and events; values survive rerender; accurate filled count. |
| 05-03 | E/M | Fill supported Google Forms text questions | Correct values displayed and recognized by form; no submission. |
| 05-04 | E | Existing answer, hidden/sensitive field, incompatible maxlength/type | Untouched; honest skip/result count. |
| 05-05 | E | Two matching form groups | User chooses target; unrelated form untouched. |
| 05-06 | E | Remove/replace field or change saved profile after matching | Revalidate or safely skip; no stale/wrong value write. |
| 05-07 | E | Undo; manually edit a filled field before Undo | Restore unchanged Ditto-written fields only; user edit retained. |
| 05-08 | E/M | Zero matches, dismiss card, reopen via popup, navigate | No empty/duplicate card; dismissal respected; reopen works. |
| 05-09 | E/M | Light/dark sites, theme change, manual override, keyboard/Escape, narrow viewport | Legible isolated UI; correct fallback, no broken page styles or obstructed controls. |
| 05-10 | E/M | Work offline; monitor network; send malformed/unauthorized message | Autofill still works; no external calls or unauthorized data access. |

**Manual sign-off:** Save synthetic details, visit HTML/React/Google Forms fixtures, click Fill, inspect results, edit a field, Undo, dismiss/reopen. Repeat in light/dark mode and offline. Never submit real forms.

**Exit gate:** Complete offline autofill journey; zero known wrong/sensitive fills in fixtures, no overwrites or submissions.

### 06 — Autofill Production Hardening

**Build**

- [x] Review browser access, storage restrictions, sender validation and the global pause control.
- [x] Harden races, dynamic pages, lifecycle cleanup and regression suite.
- [x] Validated versioned profile JSON export/import, destructive-action confirmation and privacy warning.
- [x] Measure timing, bundle size and browser behavior on local fixtures. Product sign-off and real-site checks are pending.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 06-01 | E/I | Pause autofill or restrict site access in the browser | No further scanning/filling. Card and observers are cleaned up. |
| 06-02 | I/E | Malformed or out-of-scope fill request; stale tab/frame/origin | Reject; no unrelated profile values returned. |
| 06-03 | E | Rapid double click, route change, replaced inputs, stale response | No duplicate writes/UI; safe cancellation or skip. |
| 06-04 | E | Export and reimport valid profile in fresh test profile | Equivalent data; no secrets; clear merge/replace confirmation. |
| 06-05 | U/E | Invalid/oversized JSON, unsupported version, cancelled import | Reject safely; original data intact. |
| 06-06 | M/E | No-form, normal form and large/dynamic fixtures; baseline vs enabled | Record scan/match duration and bundle sizes; no polling, runaway scans or observable typing lag. |
| 06-07 | M/E | Repeated SPA navigation and disable/enable; inspect lifecycle | No accumulating observers/listeners or duplicated UI. |
| 06-08 | M | Actual production build in Chrome, Brave, Edge as available | Record exact tested browser/version and results; do not claim untested support. |
| 06-09 | E | Run all earlier automated tests | No regressions; sensitive-field suite still passes. |

**Performance:** Use the same fixtures/hardware for comparisons. Initial scan + match target under 200 ms on a typical fixture (existing PRD target, not a guarantee); report measurement method, median and slow cases where useful. Record injected bundle size and verify it excludes React/AI code. No arbitrary coverage or bundle-size quota; investigate regressions and visible lag. Verify no continuous polling.

**Manual sign-off:** Use Ditto on representative forms with synthetic data. Check automatic card display, global pause, browser access controls, backup and restore, and DevTools performance. Review `docs/PRIVACY.md` against real behaviour.

**Exit gate:** Autofill is independently usable, safe within documented scope and ready for desktop test release. Stop here until maintainer approves; no AI until this gate passes.

## ✨ Milestone B — Writing Assistant & Release

### 07 — Groq AI Integration

**Scope update:** The maintainer asked for English spelling and grammar correction that keeps the same tone. Improve writing and Hinglish translation are outside this release. One click on the pencil sparkle requests a grammar check and applies it if the draft is still current.

**Build**

- [x] Optional BYOK settings; store key separately, mask and remove it; exclude it from exports and page messages. Disclose that explicit text is sent to Groq.
- [x] Background fetch for English spelling, grammar and necessary punctuation. Configurable supported chat model; bounded input/output; timeout and cancellation.
- [x] Validate responses and error states; no automatic calls/retries during typing, no factual additions. The Phase 08 UI uses this request layer.
- [x] Curated synthetic English evaluation set and one explicit non-private real API check if key/network available.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 07-01 | I | No key, writing disabled, ordinary typing/autofill | No Groq request; autofill remains usable. |
| 07-02 | I | Explicit editing action with mocked response | Correct endpoint/action; only selected text plus editing instructions; key in authorization header, not body/logs. |
| 07-03 | U/I | Empty/oversized text, malformed response, unavailable model | Clear typed error; original text preserved. |
| 07-04 | I | Mock 401/403, 429, network/5xx and timeout | Useful error; no silent retries; no hung request. |
| 07-05 | I | Cancel in-flight request or receive late response | Cancel/ignore stale result; no accidental apply. |
| 07-06 | I/M | Remove/rotate key; inspect export, messages and logs | Key absent from export/page messages/logs; removed key cannot be used for a new request. |
| 07-07 | M | Synthetic English evaluation: spelling, grammar, tone, names/numbers, instruction-like drafts | Meaning/facts preserved; no invented claims; outputs reviewed by human. |
| 07-08 | M | One real explicit Groq request using non-private text | Record model, outcome and latency; never record key. If not available, mark real integration pending. |
| 07-09 | E | Run autofill regression tests with writing disabled/failed | Autofill unaffected. |

**Manual sign-off:** Add personal test key locally (never share in prompt/repo), try Fix grammar through test harness or extension-owned controls, test invalid key and remove it. Mock tests validate contracts, not real language quality.

**Exit gate:** Tested request lifecycle, safe data boundaries, acceptable human-reviewed editing quality and independent autofill. Real API check required before claiming working live Groq integration.

### 08 — Writing UI & Final Release

**Build**

- [x] Small pencil sparkle in eligible focused text fields and plain contenteditable drafts. Apply corrections in place, with loading, cancellation, errors and stale-text protection. Maintain focus and avoid host form submission.
- [x] Integrate without interfering with autofill; verify accessibility and performance.
- [x] GitHub Actions checks and tag-triggered packaging, with release publication requiring maintainer approval or a deliberate maintainer release action. ZIP, checksum, version and release notes.
- [x] Test candidate ZIP installation and update in place from the prior local build. Update README and limitations.

**Acceptance tests**

| ID | Type | Scenario | Expected result |
| --- | --- | --- | --- |
| 08-01 | E/M | Focus eligible long-form answer, then name/email/password/OTP | Icon only on eligible writing field; no unnecessary requests. |
| 08-02 | E | Click Fix grammar, then edit or cancel while pending | Request cancelled; newer text preserved. |
| 08-03 | E/M | Click once in native input, React textarea and contenteditable fixtures | Correct text/events in place; focus retained; no submission. |
| 08-04 | E | Edit/replace original field while request pending | Stale result cannot overwrite new user text. |
| 08-05 | E/M | Timeout/rate limit/error, dark/light theme, scroll/resize/keyboard | Useful recoverable UI; no clipping, broken focus or lingering icon. |
| 08-06 | E | Fill profile then edit an answer; undo fill after user edits | Features coexist; undo protects later user changes. |
| 08-07 | M/I | Inspect release ZIP and checksum; version matches tag | Manifest at extracted root, correct metadata, no secrets/test data/dev files. |
| 08-08 | M | Fresh browser profile: install ZIP; update in place following README | App loads, profile retained on supported update path; backup/import path works. |
| 08-09 | E/M | Run full regression suite and inspect CI results; release candidate smoke test | All mandatory checks verified; any unsupported environment disclosed; no premature publishing. |

**Manual sign-off:** Install the exact candidate ZIP, run autofill and writing flows, verify error handling and actual update path. Confirm release assets and README match tested capabilities.

**Exit gate:** Verified Chromium V1 candidate, ready for explicit maintainer approval and GitHub Releases. Firefox Android remains follow-up.

## 🔁 Coding-agent workflow

1. Read `README.md`, `ROADMAP.md`, relevant `docs/` and existing code/diff. Surface conflicting requirements; don't silently change scope.
2. Explain a short implementation plan and key trade-offs. Identify applicable acceptance IDs and any missing fixtures.
3. Implement only the current phase, including its safety requirements. Add focused tests alongside code. Prefer simple code; ask before significant dependencies or architecture changes.
4. Execute applicable checks and earlier regression tests. Fix failures or record blockers. Report exact commands, outcomes and unrun tests; never weaken assertions merely to pass.
5. Set status to 🧪 Review/testing when implementation is ready for human review. Update this file with real evidence and limitations. Only mark ✅ after required acceptance checks and maintainer approval.
6. Stop. Do not commit, push, publish or start the next phase automatically.

## ✅ Quality gate for every phase

Run configured equivalents, with Phase 01 establishing missing scripts (reuse `compile` or add a consistent `typecheck` alias):

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
# Once extension E2E tests exist:
pnpm test:e2e
```

- [ ] Applicable automated checks actually executed and passed; earlier tests still pass.
- [ ] Required manual checks passed by maintainer; no mandatory tests left unverified.
- [ ] Review `git diff`: no unrelated changes, secrets, personal fixtures or unnecessary dependencies.
- [ ] Documentation matches actual behaviour and limitations.
- [ ] Maintainer can explain key code paths, decisions and one failure case.
- [ ] Maintainer approves the phase; update status, then commit.

A failed mandatory check blocks phase completion. A genuinely inapplicable check can be marked N/A with a reason (e.g. no E2E suite before it is established). Environment limitations are recorded as pending or blocked, not N/A. If scope must change, agree on the new acceptance criteria explicitly first.

## 📝 Phase history

Keep one concise entry per phase. Record failed and unrun checks, not just successes. Reference relevant acceptance IDs; no need to reproduce full logs or duplicate test tables.

```text
Phase:
Status:
Implemented / key files:
Automated commands and actual outcomes:
Acceptance IDs passed / failed / pending / N/A (reason):
Manual checks and browser/version:
Known limitations / blockers:
What I learned:
Maintainer approval:
Commit SHA (after maintainer commits):
```

**Phase:** 01 — Foundation & Design System

**Status:** ✅ Verified by maintainer approval.

**Implemented / key files:** WXT metadata and storage-only manifest; popup and real options page; shared appearance control and local storage; CSS tokens, Tailwind configuration, lint and test tooling; removed starter content script and branding. See `entrypoints/`, `src/`, `tests/`, and `wxt.config.ts`.

**Automated commands and actual outcomes:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (3 tests), `pnpm build`, and `pnpm test:e2e` (1 test) passed. Playwright used actual unpacked extension with Chrome for Testing 159.0.8154.6 in a headless persistent profile. Initial E2E run failed because the matching browser was missing; after installation it exposed WXT's embedded options default. Setting the options entrypoint to open in a tab fixed navigation and the final run passed. Vitest initially picked up the E2E file; restricting unit test discovery fixed the suite. Initial lint was missing a direct `@eslint/js` dependency; adding it fixed lint.

**Acceptance IDs:** 01-02 partially passed (options navigation via popup page in Chromium; toolbar icon interaction pending); 01-03 partially passed (cross-page persistence and browser-context restart; explicit extension reload pending); 01-04 passed in emulated Chromium; 01-01, 01-05, 01-06 pending maintainer manual checks. Manifest inspection confirms only `storage` permission and no content scripts or host permissions; console and network inspection remain pending. No IDs are waived.

**Manual checks and browser/version:** Pending maintainer testing in Chrome or Brave, including version.

**Known limitations / blockers:** No profile editing, detection, autofill or writing features in this phase. Browser test opens the popup URL rather than clicking the browser toolbar icon. Visual/keyboard/zoom and actual browser reload require manual review.

**What I learned:** Appearance is shared using local storage change events; Auto follows the system through CSS media queries. Failed storage reads/writes show an error; no preference is claimed saved after a failed write.

**Maintainer approval:** Granted on 2026-11-30. The maintainer requested verification despite the manual checks above remaining unreported.

**Commit SHA:** See Git history for the individual Phase 01 commits.


**Phase:** 02 — My Information & Storage

**Status:** ✅ Verified by maintainer approval.

**Implemented / key files:** Versioned Zod profile validation, stable IDs, local storage and serialized worker operations in `src/domain/profile/`, `src/platform/profile.ts` and `entrypoints/background.ts`; add/edit/delete, type selection, aliases, search and error states in `src/components/Information.tsx`. Restricts local storage to trusted contexts where the browser supports it. Warns against storing secrets.

**Automated commands and actual outcomes:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (7 tests), `pnpm build`, and `pnpm test:e2e` (2 tests) passed. E2E used the unpacked extension in Chrome for Testing 159.0.8154.6 with a persistent profile. An initial typecheck failed on unchecked test array indexes; corrected and rerun successfully. An initial lint run flagged effect invocation; corrected and rerun successfully.

**Acceptance IDs:** 02-01, 02-02, 02-03, 02-04 passed automated coverage; 02-05 partially passed (browser-context restart; manual extension reload and browser check pending); 02-06 and 02-07 passed storage integration tests with simulated malformed data and failed write; 02-08 code review confirms no profile logging or sync and best-effort trusted-context access restriction, with browser inspection pending. No IDs are waived.

**Manual checks and browser/version:** Maintainer approved Phase 02 on 2026-11-30. Manual browser/version details were not recorded.

**Known limitations / blockers:** Corrupt or unsupported records are preserved and editing is blocked, with retry available; recovery/export tools are later work. Storage access restriction depends on browser support. No autofill or matching is implemented. Real-browser reload, keyboard, long-answer and both-theme checks remain pending.

**UI review follow-up:** Replaced the lightning brand with the supplied `public/icon/` asset across the UI; refreshed popup/options layout, field action icons and appearance buttons. Popup now always follows system preference; options retain the saved override. This supersedes the original Phase 01 expectation that both pages share the override. Typecheck, lint, 7 unit/integration tests, production build and 2 real-extension E2E tests passed after the redesign. Inspected rendered popup and options screenshots; maintainer visual approval remains pending.

**What I learned:** Worker operations are serialized and reread the latest stored profile before each mutation. Validation rejects duplicate labels/aliases and invalid email values; a failed write does not replace the stored record or close the editor.

**Maintainer approval:** Granted on 2026-11-30. The maintainer requested verification despite manual browser/version details remaining unrecorded.

**Commit SHA:** See Git history for the individual Phase 02 commits.

**Phase:** 03 — Smart Information Engine

**Status:** 🧪 Review/testing.

**Implemented:** `src/domain/matching/` returns a match, a review-only suggestion, or a skip with a reason. `tests/unit/matching.test.ts` covers 03-01 through 03-09. Save a separate Given Name or Family Name field to confirm or override a suggested name part.

**Automated outcomes:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (36 tests, including 29 matching cases), `pnpm build` and `pnpm test:e2e` (2 earlier-phase regression tests) passed. The initial type check caught a lookup map whose key type was too narrow. The corrected map passed the full check run.

**Acceptance:** 03-01 through 03-09 passed in the unit suite. Maintainer fixture review and approval are pending.

**Limits:** Rules cover the documented field vocabulary and favor skipping ambiguous inputs. Name suggestions require explicit confirmation through an existing saved field. The matcher has no browser UI or integration with page forms in this phase.

**Phase 04 — Form Detection Engine:** 🧪 Review/testing. The detector reads labels and control metadata for eligible top-level inputs and textareas. Fixtures cover HTML labels, ARIA and autocomplete, generated IDs, controlled React input mounting, stale targets, scoped forms, hidden and sensitive fields, and a locally routed Google Forms simulation. Live Google Forms, unsupported frames and every visibility variant still need manual coverage.

**Phase 05 — Autofill & Floating UI:** 🧪 Review/testing. The Chromium suite exercises counts, HTML and React fills, event dispatch, scoped group selection, protected fields, stale replacements, double click, edited-value undo, Escape, reopen from the popup, SPA navigation, Auto theme and explicit override at narrow width. Offline fill and undo passed on the React fixture with no page network requests. The synthetic Google Forms fixture filled its text question. The native consent prompt and live-site compatibility still need manual review.

**Phase 06 — Autofill Production Hardening:** 🧪 Review/testing. Chromium coverage passed for pause/resume, blocking, permission revocation, inaccessible profile storage from the page script, out-of-origin and forged fill requests, and the backup round trip with a fresh profile. The backup test confirmed that unrelated settings and secrets were excluded and that invalid, oversized, unsupported and cancelled imports preserved data. Browser consent was seeded in a disposable test profile so Chromium's permission enforcement could run against the unmodified production build. Edge, the native browser permission prompt and longer real-site performance checks remain untested.

**Phases 01–06 regression:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (36 tests), `pnpm build` and `pnpm test:e2e` (4 tests) passed. The full suite ran on headless Chrome for Testing 159.0.8154.6. The autofill journey also passed on headless Brave Browser 158.1.100.58. The injected bundle is about 14 kB uncompressed and 6 kB gzip, with no React or AI code. On local dynamic fixtures, insertion to first card took roughly 83–86 ms for four fields and 104–122 ms for 400 fields across three repetitions per browser. This includes the 75 ms debounce, permission checks, matching and card insertion. The blank fixture showed no card. These samples do not benchmark typing latency or worst-case profile sizes.

**Automatic detection follow-up:** Removed Ditto's per-site setup and permission prompts. The browser now loads the content script automatically on supported HTTP(S) pages using manifest access. Preferences has one global pause control. **Fill all** remains the action that inserts saved values. A fresh Chromium profile passed automatic display on two origins with no seeded grants, plus fill, undo, pause and the earlier regressions. The existing phase review statuses still apply.

**Toolbar and card follow-up:** The toolbar now fills the active page directly and closes on success. If several forms match, the user chooses one in the toolbar. The on-page card stays hidden after a toolbar fill, and the toolbar offers Undo when applicable. The revised Chromium test verifies closing, no reopened card, undo and explicit form selection.

**Application and viewport follow-up:** Ashby groups its application inputs in a container without a native form. Ditto now scopes matches to that container on Ashby's job site and recognizes explicit ARIA form scopes. The browser fixture verifies name, telephone and email in a single fill and keeps the floating card hidden until a matching field scrolls into view. The toolbar restores the Ditto logo and a larger action layout while keeping direct fill.


**Phase 07 — Groq AI Integration:** 🧪 Review/testing. The writing worker scopes requests to the top-level document, sends only the explicit draft and copyediting instructions, validates structured responses, and cancels when the UI disconnects or after 15 seconds. When trusted storage is unavailable, writing stays off. Key changes and removal are separate from profile backup.

**Phase 07 acceptance evidence:** 07-01 through 07-06 and 07-09 have automated coverage for feature off, header-only credentials, size bounds, invalid output, API errors, timeout, cancellation, credential storage, removal and regression. The live GPT-OSS 20B check used the local environment key and four synthetic drafts (452–784 ms in the recorded run). Human inspection confirmed grammar and spelling corrections, preserved names, numbers and line breaks, and unchanged correct English. The model treated a draft containing instruction-like text as prose. In one multiline draft it corrected subject–verb agreement while leaving the informal lowercase salutation and sign-off. This is a small spot check, not a guarantee of tone or fact preservation. 07-07 and 07-08 await maintainer sign-off.

**Phase 08 — Writing UI & Final Release:** 🧪 Review/testing. The pencil sparkle appears inside the active field as soon as it contains text. One click corrects the selection or draft in place while keeping focus. Escape cancels the request. Validation keeps stale drafts and incompatible corrections from replacing text. Supported fields include native text inputs, textareas and plain contenteditable drafts. Embedded frames, canvas editors and drafts containing attachments or complex formatting remain outside this release.

**Initial Phase 08 acceptance evidence:** Chromium browser coverage for 08-01 through 08-06 includes native and React inputs, explicit action, preview, Escape, checked Apply, selection filtering, rate limit feedback, scroll visibility, narrow viewport, dark appearance, stale drafts and autofill coexistence. The v1.0.0 ZIP passed manifest, contents, version and checksum checks (08-07). Chrome for Testing 159.0.8154.6 installed the exact ZIP in a fresh profile and successfully applied a live Groq correction (1.9 s to preview). Replacing the previous local 0.0.0 build in the same folder retained saved information (08-08). GitHub-hosted Actions, Edge, manual browser review and publication remain pending (08-09). See [release notes](RELEASE_NOTES.md) and [manual setup](../README.md#fix-grammar).

**Phases 07–08 checks:** Frozen-lockfile install, `pnpm typecheck`, `pnpm lint`, `pnpm test` (46 tests), `pnpm build`, `pnpm test:e2e` (5 Chromium tests), `pnpm zip`, package verification and `git diff --check` passed. The autofill and writing journeys also passed on Brave 158.1.100.58. Chromium testing caught a focus transition that discarded a sparkle click and a preview positioning race. Both were fixed before the final browser runs. The candidate ZIP is about 198 kB and the injected writing script is about 17 kB uncompressed.

**One-click follow-up:** On 2026-12-01, typecheck, lint, unit tests (46), build and full Chromium E2E (5) passed after switching to direct correction. The writing test also passed in Brave 158.1.100.58. It covers one click on a native textarea, an ordinary text input and a chat-style contenteditable field; React event handling; undo inside the editor; selection; cancellation by edit/Escape; and no form submission. The rebuilt candidate ZIP passed checksum verification. A real ProseMirror editor loaded with that exact ZIP confirmed that the correction reached its document state and retained focus. ChatGPT returned HTTP 403 to the test browser, so an on-site check remains pending.

**Composer and toolbar follow-up:** Added a DeepSeek-scoped path for its focused chat textarea, including when the visible draft is rendered separately. Ditto now picks the nearest visible field surface in Auto mode. Success briefly animates the checkmark, with reduced motion support. The toolbar's Grammar icon switch hides or shows the button across tabs. The keyboard shortcut stays available when grammar checking is enabled. The Chromium fixture runs an isolated DeepSeek-style composer at the matching origin and verifies in-place correction, focus, parent-surface theme selection and toolbar toggling. Typecheck, lint, 46 unit tests, 5 Chromium browser tests and the Brave writing test passed. The rebuilt ZIP passed checksum verification and a ProseMirror smoke test. A live DeepSeek visit returned HTTP 403 to the test browser. Maintainer testing on the live site is pending.

**Icon visibility follow-up:** The toolbar switch now changes only the icon preference. The Chromium writing test hides the icon, corrects a draft with Alt+Shift+G and verifies the button stays hidden. Typecheck, lint, build and ZIP checksum verification passed.

**Spelling and tone follow-up:** GPT-OSS 20B now checks spelling independently, makes the smallest grammar edits and removes optional style edits. The live synthetic evaluation matched 10 of 10 expected results, including standalone and context-dependent typos, grammar mixed with misspellings, casual contractions, regional spelling, emphasis, and unchanged names, links and line breaks. An earlier request returned a transient network error. No automatic retry was added.

**Autofill card design follow-up:** The page card now uses the existing Ditto logo, a compact single row, and a neutral action. The logo is decoded from the bundled asset and rendered locally. Visual checks covered light, dark, multiple forms, and the filled/Undo state under a restrictive image policy. Typecheck, lint, 46 unit tests, five Chromium browser tests, and ZIP checksum verification passed.

**Reload and dismissal follow-up:** Reproduced an extension context error in the writing script after reloading Ditto while a page was open. The script now cleans up when the connection disappears. The autofill card dismisses after five seconds, with a fresh five seconds for the result. Undo remains available from the toolbar. Typecheck, lint, 46 unit tests and all five Chromium browser tests passed, including the reload and dismissal regressions.

**Shortcut reliability and activity follow-up:** Alt+Shift+G now resolves the focused editor at press time and does not wait for an IntersectionObserver result. Held-key repeats and in-flight duplicate presses are ignored. After 429, the worker respects Retry-After (60 seconds when missing) for its current lifetime. The options page shows up to 100 recent events from the last hour in session storage, without drafts, URLs or credentials. In-page error messages are suppressed. Typecheck, lint, 47 unit tests and all five Chromium browser tests passed, including repeated presses, cooldown, cancellation, and successful hidden-icon correction. Hosted/browser-intercepted shortcuts, embedded frames and unsupported editors remain limitations.

**Activity detail follow-up:** New checks use a random request identifier so the sent event and final outcome share one row across tabs. The options UI adds success/failure counts, filters, and expandable model, elapsed-time and cooldown details. Earlier uncorrelated events are preserved until they expire. The model error label now describes both request rejection and unavailable models, matching the existing 400/404 handling. A browser regression caught request ID generation on ordinary HTTP origins; the identifier now uses getRandomValues, and the HTTP writing journey passes. Typecheck, lint, 48 unit tests, the four earlier browser regressions and the updated writing journey passed. The details/filter UI was checked in both themes. ZIP and checksum verification passed.

**Matching follow-up:** Added optional/required label normalization and portfolio/LinkedIn URL vocabulary. Explicit profile-link alternatives try compatible saved values from left to right, preserving type, sensitive-field and ambiguity checks. Unit tests cover optional phone labels, aliases, fallback ordering, invalid links and unsafe mixed questions. Browser coverage exercises Full Name (required), Mobile (optional), and Portfolio / GitHub / LinkedIn (optional) through a real fill. Typecheck, lint, 59 unit tests, all five Chromium browser tests and ZIP checksum verification passed.

**Broader vocabulary follow-up:** Added contact abbreviations, education/address/bio/resume categories, standard address autocomplete tokens, common question prefixes and canonical lookup through saved aliases. Synonym-table keys use the same normalization as incoming labels. Profile-link alternatives accept commas and shared request wording. The matcher still rejects conflicts and does not infer absent information. Typecheck, lint, 74 unit tests, the autofill/writing/backup/profile browser scenarios and ZIP checksum verification passed. The foundation browser scenario timed out once in the full run and passed on an isolated rerun in 1.5 seconds. Maintainer real-site testing remains pending.

**Repeated writing follow-up:** Checks reacquire writing readiness when the initial status is unavailable. Icon visibility no longer cancels the request. Ordinary styled prose spans are accepted without allowing attachments or nested editor widgets. A 20-second page deadline cleans up a lost response. A new real-extension regression checks three consecutive corrections each in an input, textarea and styled contenteditable draft, plus recovery after a simulated network failure, with no page reload. It passed on Chromium and Brave. Earlier browser validation was interrupted because the build was regenerated during the run; the suite was rerun against a fixed build. Typecheck, lint, 74 unit tests, all six Chromium browser scenarios and ZIP checksum verification passed.

**Existing-tab follow-up:** Added a writing-script connection check on worker startup, tab activation and completed page loads. Missing scripts are restored in supported top-frame HTTP(S) tabs using the scripting permission and existing host grants. Existing healthy scripts are left running. Returning to a visible page refreshes Writing readiness. Browser tests stop the MV3 worker and reload the unpacked extension through Chrome's developer reload API with Developer mode enabled, then correct the same old page without navigating or losing its draft. Typecheck, lint, 74 unit tests and all six Chromium browser tests passed. The two writing lifecycle tests also passed in Brave, and the rebuilt ZIP passed checksum verification.

**v1.0.1 candidate:** Patch version and release notes cover the matching, writing activity, repeated correction and existing-tab changes. Frozen-lockfile install, `pnpm typecheck`, `pnpm lint`, `pnpm test` (74 passed), `pnpm build`, `pnpm test:e2e` (6 Chromium scenarios passed), `pnpm zip`, `git diff --check` and release package verification passed on 2026-12-01. The local `ditto-v1.0.1-chromium.zip` matches the production build, has manifest version 1.0.1 at its root, and passed SHA-256 verification. The candidate remains in review; tagged GitHub Actions, installation from the hosted asset, Edge and maintainer manual approval are pending.

**Maintainer approval for Phases 07–08:** Pending. The workflow builds tagged artifacts with read-only repository access. Publishing is a separate maintainer action.

---

**Correctness → security → performance → simplicity → visual polish.**
