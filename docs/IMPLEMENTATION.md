# 🚀 Implementation & release

## Build order

The phase order and acceptance gates in [ROADMAP.md](ROADMAP.md) take precedence over this high-level milestone overview.

| Milestone | Deliverable / exit condition |
|---|---|
| 1. Foundation | WXT project, settings CRUD, typed storage, validation; data survives restart. |
| 2. Core autofill | Scan + match standard forms; negative tests pass. |
| 3. Page UI | Card, scoped fill, result, undo, permissions, dismiss. |
| 4. Compatibility | React-controlled and Google Forms text inputs; dynamic pages; no regressions. |
| 5. Writing | Groq BYOK, three actions, preview/apply, timeout/errors; English/Hinglish evaluation. |
| 6. Release | Import/export, privacy controls, docs, CI, manual browser checks, release ZIP. |

Do not build mobile before desktop autofill works. Do not add infrastructure to solve hypothetical scaling problems.

## Development

If creating a fresh project (skip if already scaffolded):

```bash
pnpm dlx wxt@latest init ditto --template react
cd ditto
pnpm install
pnpm add lucide-react fuse.js zod
pnpm add -D tailwindcss @tailwindcss/vite vitest @playwright/test
```

Configure Tailwind's Vite plugin through WXT's Vite config, Vitest, and Playwright. Add scripts for `typecheck`, `test`, `test:e2e` and `zip`; verify existing WXT scripts first. Commit lockfile and pin supported Node/pnpm versions. Use `pnpm dev` for local development.

## Test strategy

- **Unit:** normalization, exact/fuzzy/negative matches, schema validation, imports, message contracts, AI request/response/error handling.
- **E2E:** Playwright persistent Chromium context with unpacked extension; local HTML/React fixture pages; profile CRUD, detection, fill, undo, permission toggling, stale values, writing preview with mocked API.
- **Manual:** Chrome/Brave/Edge release build, real Google Forms text questions, selected application forms without submission, one real Groq request with non-private sample text, offline behavior, responsive and keyboard UI.
- **Security:** verify no requests during ordinary typing/autofill; no key/profile in page messages beyond needed fill values; no credential fields filled; export excludes key.

## GitHub Releases (primary distribution)

```bash
pnpm build
pnpm zip
```

Use the WXT-generated Chromium ZIP from `.output/`. Inspect it: `manifest.json` must be at the extracted extension root and no secrets or development files included. Name release asset `ditto-vX.Y.Z-chromium.zip`. Include changelog, supported browser versions, install/update instructions and SHA-256 checksum. The root README describes the manual installation process. No Chrome Web Store registration needed; users must enable Developer mode once and load unpacked. Updates are manual.

### CI plan

On pull requests: frozen-lockfile install → typecheck → unit tests → build → extension E2E. On version tags `v*`: run checks, verify manifest version matches tag, package, checksum, publish ZIP and notes through GitHub Actions with scoped `contents: write` on the release job only. Never expose secrets to fork PRs. No production Groq key needed in CI; mock requests. Publish only after manual compatibility checklist passes. Keep previous release assets for rollback.

## Android / Firefox — follow-up release

Use same WXT source and generate Firefox build:

```bash
pnpm exec wxt zip -b firefox
```

Add stable extension ID and Android-compatible manifest settings. Test real Firefox Android and adapt touch UI, permissions, background behavior. Submit for Mozilla signing as **unlisted/self-distributed**; publish signed `.xpi` to GitHub Releases, not unsigned ZIP. Follow Mozilla's current install-from-file steps. Signing/review and extra user setup are required; this is not as frictionless as store installation. Do not claim support until tested. Chrome Android cannot install this ordinary Chromium extension.

## Release checklist

- [ ] All critical acceptance tests pass, no known wrong/sensitive-field fills.
- [ ] Permission prompts, privacy disclosures and Groq opt-in are clear.
- [ ] No secrets, private fixture data or debug logs in artifacts.
- [ ] Install and update from actual GitHub release ZIP tested.
- [ ] README lists verified browser support, limitations and manual updates.
- [ ] Version, checksum, changelog and rollback asset available.

References: [WXT packaging](https://wxt.dev/guide/essentials/publishing) · [Firefox self-distribution](https://extensionworkshop.com/documentation/publish/self-distribution/) · [Firefox install guide](https://extensionworkshop.com/documentation/publish/install-self-distributed/).
