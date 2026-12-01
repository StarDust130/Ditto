<p align="center">
  <img src="public/icon/128.png" width="72" height="72" alt="Ditto logo">
</p>

<h1 align="center">Ditto</h1>

<p align="center">Your details, ready to fill. Your words, a little clearer.</p>

<p align="center">
  <a href="https://github.com/StarDust130/ditto/releases">Download</a> ·
  <a href="#install">Install</a> ·
  <a href="docs/ROADMAP.md">Roadmap</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

A lightweight browser extension that fills repetitive forms and fixes English spelling and grammar. Your profile stays on your device. Grammar checks use your own Groq API key.

**v1.0.0 release candidate** · Desktop Chromium · Maintainer review in progress

## Install

Download the `ditto-vX.Y.Z-chromium.zip` asset from [GitHub Releases](https://github.com/StarDust130/ditto/releases) when a release is published.

1. Extract the ZIP into a folder you will keep.
2. Open your browser's extensions page.
   - Chrome — `chrome://extensions`
   - Brave — `brave://extensions`
   - Edge — `edge://extensions`
3. Turn on **Developer mode**, click **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Pin Ditto, allow website access, and open **My Information** to save your details.
5. Refresh any webpages that were already open.

Anyone can install the packaged extension this way. For grammar correction, each person adds their own Groq key in **My Information → Writing**.

If there is no release asset yet, [build from source](#development) and load `.output/chrome-mv3/` using the same steps.

## Use Ditto

**Fill a form.** Save your details once, then visit a page with matching fields. Click **Fill all** on the floating card or **Autofill** in the toolbar. Ditto fills matching empty fields. The card closes after five seconds. **Undo last fill** remains available in the toolbar.

**Fix your draft.** Enable Writing with a key from [Groq Console](https://console.groq.com/keys). Type in a text box and click the pencil sparkle, or press **Alt+Shift+G**. Ditto corrects spelling and grammar in place while asking the model to preserve your wording and tone. Select a passage first to check only that part. Checks accept up to 4,000 characters.

**Hide the pencil.** Turn **Grammar icon** off in the toolbar. The keyboard shortcut still works.

**Keep a backup.** Export or import your profile from **Profile backup** in options. Backups exclude your API key.

## Privacy and support

Autofill works offline. A grammar check sends only the draft or selected text and editing instructions to Groq after you request it. Your saved profile stays in extension-local storage. Local storage and profile backups are unencrypted.

Native text fields, textareas, and ordinary `contenteditable` drafts are supported. Complex formatting, attached editor widgets, embedded frames, Google Docs, and mobile browsers have limited or unsupported behavior. AI corrections can miss errors or change wording. Review the result before sending.

Automated checks have run in Chromium and Brave. Manual checks in Edge and final release approval are pending. See [privacy](docs/PRIVACY.md) and the [roadmap](docs/ROADMAP.md) for details.

## Update

Export a profile backup first. Extract the new version over the same extension folder, removing obsolete build files, then click **Reload** on the browser's extensions page. Refresh open webpages. Keeping the same folder preserves the extension's local profile on the tested update path.

To verify a download on a system with `sha256sum`, keep the ZIP and its matching `.sha256` file together and run `sha256sum -c <checksum-file>`.

## Development

Use Node.js 26 and the pnpm version pinned in `package.json`.

```bash
git clone https://github.com/StarDust130/ditto.git
cd ditto
pnpm install --frozen-lockfile
pnpm build
```

Load `.output/chrome-mv3/` as an unpacked extension. Use `pnpm dev` for development.

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

For an explicit live Groq check with synthetic drafts, run `node --env-file=.env scripts/check-groq.ts`. It reads `GROQ_API_KEY` or `GROQ_API_KEY_1` at runtime. Set up your local extension key through Writing settings.

## Package for GitHub

```bash
pnpm zip
python3 scripts/package-release.py
```

The verified ZIP and checksum appear in `.output/release/`. After reviewing the candidate, create a GitHub Release with a tag matching `package.json` (for example, `v1.0.0`), use [the release notes](docs/RELEASE_NOTES.md), and attach both files. Visitors can then download and install Ditto from the **Install** section above.

The tag workflow also builds these files as Actions artifacts. Release publication is a deliberate maintainer action. See the [release guide](docs/IMPLEMENTATION.md).
