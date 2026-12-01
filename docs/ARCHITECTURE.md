# 🏗 Architecture

## Principle

One modular extension. No backend, database server, authentication, queues or external AI framework. Keep the core engine pure TypeScript; use the browser for storage, messaging and page access.

## Stack

| Layer | Choice |
|---|---|
| Extension / build | WXT + Manifest V3 (Chromium) + Vite |
| UI | React, TypeScript, Tailwind CSS, Lucide |
| Persistence | WXT storage / browser.storage.local |
| Matching | Deterministic rules with exact aliases and canonical labels |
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

- **Content script:** Detect controls, identify form groups, mount isolated UI, fill and undo, and track DOM changes. Check emptiness locally and retain undo data only for Ditto's last batch.
- **Background:** Validate messages, check origin and permission, manage storage and match metadata. Keep short-lived fill offers in the worker. A worker restart expires existing offers, and reopening the card requests a fresh one.
- **Settings:** Profile editing, aliases, import/export and a global autofill pause. Writing settings support opt-in, model selection and a masked credential.
- **Toolbar:** Fill or undo on the active page, choose among matching forms, and open settings. Preferences can pause detection globally.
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
  features/writing/    # request, prompts, editor integration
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
- `REVISE_TEXT`: open a dedicated port and send only explicit text; return revised text or a typed error. Disconnecting cancels the request.
- `PROFILE_CHANGED`: invalidate stale candidates; rescan relevant pages.
- `GET_SITE_STATUS`: return enablement and access state.

Use discriminated message schemas and request IDs. Ignore stale responses; no arbitrary URL proxy or external messaging. Recheck DOM eligibility before applying. Keep undo and element references in the content script, discard on navigation.

## Platform choices

The manifest declares HTTP(S) host access and a top-frame content script so detection can start automatically when the browser allows it. The worker checks the global pause setting, host access and current document before returning matches or fill values. A fill offer is scoped to a document, URL, selected group and profile revision. The worker uses the existing HTTPS host access to call the fixed Groq API endpoint.

Refs: [WXT](https://wxt.dev/) · [Chrome permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) · [Groq API](https://console.groq.com/docs/api-reference)
