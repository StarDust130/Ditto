# 🏗 Architecture

## Principle

One modular extension. No backend, database server, authentication, queues or external AI framework. Keep the core engine pure TypeScript; use the browser for storage, messaging and page access.

## Stack

| Layer | Choice |
|---|---|
| Extension / build | WXT + Manifest V3 (Chromium) + Vite |
| UI | React, TypeScript, Tailwind CSS, Lucide |
| Persistence | WXT storage / browser.storage.local |
| Matching | Deterministic rules + Fuse.js candidate ranking |
| Validation | Zod |
| AI | Groq REST API via background fetch |
| Testing | Vitest + Playwright; real browser checks |
| Tooling / distribution | pnpm, GitHub Actions, GitHub Releases |

Use the project's existing WXT scaffold. Pin dependency versions with the lockfile. React local state is enough for V1.

## Components

```mermaid
flowchart TD
    DOM[Website DOM] <--> CS[Content script]
    CS <--> UI[Isolated page UI]
    CS <--> BG[Background messaging]
    Popup[Toolbar popup] <--> BG
    Options[Settings] <--> BG
    BG <--> Store[(Local storage)]
    BG <--> Match[Matching engine]
    BG --> AI[Groq API]
```

- **Content script:** Detect controls, identify form groups, mount isolated UI, fill and undo, track DOM changes. Read text values only when required for a requested action.
- **Background:** Validate messages, check origin/permission, manage storage, match metadata and run Groq requests. No persistent in-memory state required; service workers can suspend.
- **Settings:** Profile CRUD, aliases, import/export, site controls, Groq key/model, writing toggle.
- **Toolbar:** Current site state, quick enable/disable, open settings, reopen card.
- **Matching engine:** No DOM or network dependencies. Unit-test in isolation.

## Directory layout

```text
entrypoints/
  background.ts
  content/              # content.ts / index.ts as scaffold requires
  popup/
  options/
src/
  domain/profile/       # schema, normalization, migration
  domain/matching/      # rules and ranking
  features/autofill/   # detection, adapters, fill, undo
  features/writing/    # request, prompts, preview state
  platform/            # storage, messages, permissions
  components/          # UI primitives
  styles/
tests/
  unit/
  e2e/
  fixtures/
docs/
wxt.config.ts
```

## Data model (illustrative)

```ts
type FieldKind = 'text' | 'email' | 'tel' | 'url' | 'textarea' | 'number' | 'date';
type SavedField = {
  id: string;
  label: string;
  aliases: string[];
  value: string;
  kind: FieldKind;
  updatedAt: string;
};
type Settings = {
  enabled: boolean;
  blockedOrigins: string[];
  writingEnabled: boolean;
  groqModel?: string;
};
type Profile = { schemaVersion: 1; fields: SavedField[]; settings: Settings };
```

Keep Groq credentials in a separate local storage key, excluded from exports and all page messages. Use runtime validation and versioned migration. Restrict access to storage from content scripts where browser APIs allow it; use validated messaging instead. Storage is not encrypted by default.

## Runtime contract

- `MATCH_FIELDS`: send transient field IDs, group IDs and metadata; return IDs, confidence and labels only.
- `FILL_REQUEST`: revalidate candidates and sender; return relevant values only for requested fields.
- `REVISE_TEXT`: send action, explicit text, request ID; return revised text or typed error.
- `PROFILE_CHANGED`: invalidate stale candidates; rescan relevant pages.
- `GET_SITE_STATUS`: return enablement and access state.

Use discriminated message schemas and request IDs. Ignore stale responses; no arbitrary URL proxy or external messaging. Recheck DOM eligibility before applying. Keep undo and element references in the content script, discard on navigation.

## Platform choices

Automatic in-page detection requires host access. Offer a one-time all-sites opt-in for ordinary HTTP(S) pages or site-by-site permission; use optional host permissions and register/inject scripts only where granted. Offer toolbar-triggered fill with `activeTab` where feasible. Groq host access is separate, enabled for writing. Use WXT browser abstraction and test Firefox-specific manifest/background behavior rather than assuming identical MV3 support.

Refs: [WXT](https://wxt.dev/) · [Chrome permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) · [Groq API](https://console.groq.com/docs/api-reference)
