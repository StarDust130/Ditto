<p align="center">
  <img src="public/icon/128.png" width="80" height="80" alt="Ditto logo">
</p>

<h1 align="center">Ditto</h1>

<p align="center"><strong>Fill forms faster. Keep your words yours.</strong></p>

<p align="center">
  A lightweight browser extension for saved details, spelling, and grammar.<br>
  Local profile. No account. One click when you need it.
</p>

<p align="center">
  <a href="#install">📦 Install</a> &nbsp;·&nbsp;
  <a href="#how-it-works">✨ How it works</a> &nbsp;·&nbsp;
  <a href="#run-locally">🛠 Run locally</a> &nbsp;·&nbsp;
  <a href="docs/ROADMAP.md">🗺 Roadmap</a>
</p>

> **v1.0.1 release candidate** · Tested in Chromium and Brave; Edge needs manual verification

| 🪄 Autofill | ✍️ Writing | 🔒 Local profile |
| :--- | :--- | :--- |
| Save your details once. Fill matching empty fields in one click. | Correct English spelling and grammar with your own Groq key. | Keep your information on your device. Autofill works offline. |

<a id="install"></a>
## 📦 Install in your browser

1. Open [GitHub Releases](https://github.com/StarDust130/ditto/releases) and download the **`ditto-vX.Y.Z-chromium.zip`** file under **Assets**.
2. Extract it into a folder you will keep.
3. Open your browser's extensions page from the table below.
4. Turn on **Developer mode** → **Load unpacked** → select the extracted folder containing `manifest.json`.
5. Pin Ditto and allow website access. Writing reconnects when you return to an already-open tab.

| Browser | Extensions page |
| :--- | :--- |
| Chrome | `chrome://extensions` |
| Brave | `brave://extensions` |
| Edge | `edge://extensions` |

**Ready to use.** Open Ditto → **My Information** → add your details.

**Can't find a ZIP under Assets?** A packaged release is still pending. Follow [Run locally](#run-locally) to build your own copy. GitHub's **Source code** archives need to be built before loading.

<a id="how-it-works"></a>
## ✨ How it works

**1. Save once.** Add your name, email, phone, links, and reusable answers in **My Information**.

**2. Fill in one click.** When matching fields enter view, a small Ditto card appears. Click **Fill all**, or use **Autofill** in the toolbar. Existing answers stay in place. The card closes after five seconds, and **Undo last fill** stays available in the toolbar.

<a id="fix-grammar"></a>
**3. Fix your draft.** Open **My Information → Writing**, save your own [Groq API key](https://console.groq.com/keys), and enable grammar checking. Type in a text box, then click the pencil sparkle or press **Alt+Shift+G**. The correction appears in place.

> `nah im gonna chek it tomorow lol` → `nah I'm gonna check it tomorrow lol`

Open **My Information → Writing activity** to see recent outcomes and API requests. Activity keeps up to 100 events from the last hour in the current browser session, without draft text or credentials.

Select a passage to check just that part. Each check accepts up to 4,000 characters. Hide the pencil with the toolbar's **Grammar icon** switch and keep using the shortcut.

## 🔒 Your data

Your saved profile stays in extension-local storage. A grammar check sends the selected text or current draft and editing instructions to Groq after you request it. Each person uses their own API key.

Use **Profile backup** in options to export or restore your details. Backups exclude the key. Local storage and backup files are unencrypted. [Privacy details](docs/PRIVACY.md)

<details>
<summary><strong>Browser support and limitations</strong></summary>

Native text fields, textareas, and ordinary `contenteditable` drafts are supported. Complex formatting, editor attachments, embedded frames, Google Docs, and mobile browsers are outside current support.

Automated checks have passed in Chromium and Brave. Edge and final manual approval are pending. AI can miss errors or change wording, so review corrections before sending. [Testing status](docs/ROADMAP.md)

</details>

## 🔄 Update Ditto

Export a profile backup, replace the files in the same extension folder with the new build, then click **Reload** on your browser's extensions page. Writing reconnects to supported open tabs. Refresh a page if its autofill card needs to restart. Remove obsolete build files during the update. The tested update path retains your saved profile.

<a id="run-locally"></a>
## 🛠 Run locally

Install **Node.js 26** and **pnpm 12.22.0**, then run these commands.

```bash
git clone https://github.com/StarDust130/ditto.git
cd ditto
pnpm install --frozen-lockfile
pnpm build
```

In your browser's extensions page, turn on **Developer mode**, click **Load unpacked**, and select **`.output/chrome-mv3/`** from this project.

For live development, run `pnpm dev` and load `.output/chrome-mv3-dev/`. Set up writing through Ditto's settings.

<details>
<summary><strong>🧪 Run the checks</strong></summary>

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

To explicitly test Groq with synthetic drafts, add `GROQ_API_KEY` to your local `.env`, then run `node --env-file=.env scripts/check-groq.ts`. The script also accepts `GROQ_API_KEY_1`. The extension build excludes this key.

</details>

## 🚀 Publish a GitHub release

The repository includes a workflow for checks and tagged release artifacts. To distribute a reviewed build, follow these steps as the repository maintainer.

1. Set the version in `package.json` and update [release notes](docs/RELEASE_NOTES.md). Commit and push the reviewed changes.
2. Create and push a matching tag, such as `v1.0.1` for version `1.0.1`.
3. Open **Actions → Checks and release candidate**. Wait for the tagged run to pass, then download its **ditto-v1.0.1-chromium** artifact.
4. Extract that artifact. It contains the installable ZIP, its SHA-256 checksum, and release notes.
5. Test the extracted ZIP. Open **Releases → Draft a new release**, choose the same tag, add the notes, and attach the installable ZIP and checksum.
6. Save a draft while reviewing. Once approved, click **Publish release**. Other people can then follow [Install](#install).

Use the actual version in place of `v1.0.1`. For the current review candidate, mark the release as a **pre-release**. The workflow packages artifacts, and the maintainer publishes the release. [GitHub release instructions](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)

<details>
<summary><strong>📦 Package locally or verify a download</strong></summary>

```bash
pnpm zip
python3 scripts/package-release.py
```

The ZIP and checksum appear in `.output/release/`. The packaging script checks that the build version matches the tag, the manifest is at the ZIP root, and development files and recognizable Groq keys are excluded.

For v1.0.1, place both downloaded files in the same folder and verify the checksum on a system with `sha256sum`.

```bash
sha256sum -c ditto-v1.0.1-chromium.zip.sha256
```

The browser loads the extracted folder containing `manifest.json`. [Full release guide](docs/IMPLEMENTATION.md)

</details>

---

<p align="center">
  <a href="docs/README.md">📚 Documentation</a> &nbsp;·&nbsp;
  <a href="docs/ROADMAP.md">🗺 Progress</a> &nbsp;·&nbsp;
  <a href="https://github.com/StarDust130/ditto/issues">💬 Report an issue</a>
</p>
