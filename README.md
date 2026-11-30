<div align="center">

# ⚡ Ditto

**Type once. Never type it again.**

A lightweight, local-first browser extension for effortless autofill and better writing.

![Version](https://img.shields.io/badge/version-v1%20planned-7c3aed)
![Platform](https://img.shields.io/badge/platform-browser-475569)
![Privacy](https://img.shields.io/badge/profile%20storage-local-059669)

[Features](#-features) · [Installation](#-installation) · [Development](#-development) · [Docs](#-documentation)

</div>

> **Status:** Autofill and profile backups are ready for Phase 06 review. Writing assistance is planned.

## ✨ Features

- **Smart autofill** — detects forms and fills matching saved answers in one click.
- **Your information, your rules** — save any field, including GitHub, education and reusable answers.
- **Better writing (planned)** — fix grammar, improve English or turn Hinglish into natural English using Groq.
- **Local-first** — no account, backend, cloud sync or tracking. Autofill works offline.
- **You stay in control** — pause detection, undo fills and submit forms yourself.

## 🪄 How it works

1. Add your details once in Ditto settings.
2. Visit a web page with matching fields. When a matching field scrolls into view, Ditto shows a small card, usually at the top right. Allow website access when installing or reloading the extension.
3. Click **Fill all** on the card or **Autofill** in the toolbar. If prompted, choose which form to fill. Ditto fills empty fields with confident matches.
4. Choose **Undo** to clear unchanged values from the last fill. Pause the automatic card in Preferences.

## 📦 Installation

Once a release is available, open this repository's **Releases** page and download the Chromium ZIP (not the source-code ZIP).

1. Extract the ZIP into a permanent folder.
2. Open `chrome://extensions`, `brave://extensions` or `edge://extensions`.
3. Enable **Developer mode** and select **Load unpacked**.
4. Select the folder containing `manifest.json`. Pin Ditto and add your details.

Autofill works entirely offline. Use **Profile backup** in options to export or restore a JSON backup.

**Updates:** export your profile as a backup, extract the new build over the same folder (remove obsolete build files), then click Reload. Do not remove the extension unnecessarily.

**Mobile:** Firefox Android is a later release target. It requires a Mozilla-signed XPI and additional installation steps. Chrome Android is not a V1 target.

## 🛠 Development

Stack: WXT · React · TypeScript · Tailwind CSS · Lucide · Zod · Fuse.js · Vitest · Playwright · pnpm.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Quality checks (build before running the extension E2E suite):

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
pnpm zip
```

## 🔒 Privacy

Saved information stays in extension-local storage. Clicking an AI action sends only the selected field text to Groq, along with instructions. No profile or page dump is sent. Never use Ditto for passwords, OTPs or payment information. Local browser storage is not an encrypted vault. See [privacy and security](docs/PRIVACY.md).

## 📚 Documentation

| Document | Purpose |
|---|---|
| [PRD](docs/PRD.md) | Product scope and acceptance criteria |
| [Architecture](docs/ARCHITECTURE.md) | Modules, data and technical decisions |
| [Autofill](docs/AUTOFILL.md) | Detection, matching, filling and undo |
| [Writing assistant](docs/WRITING_ASSISTANT.md) | Groq integration and prompts |
| [UI / UX](docs/UI_UX.md) | Interface and interaction design |
| [Privacy](docs/PRIVACY.md) | Permissions, data and security |
| [Implementation](docs/IMPLEMENTATION.md) | Build, test and GitHub release plan |

---
<div align="center">

Less typing. More doing. ⚡

</div>
