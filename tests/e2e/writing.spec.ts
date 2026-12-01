import { test, expect, chromium, type Page } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

declare const chrome: typeof browser;

const host = '[data-ditto-writing]';
const draft = 'i recieved 12 mesages.';
const corrected = 'I received 12 messages.';

async function controls(page: Page, target = host) {
  const cdp = await page.context().newCDPSession(page);
  async function find(selector: string) {
    const { root } = await cdp.send('DOM.getDocument', { depth: 4, pierce: true });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: target });
    if (!nodeId) return 0;
    const { node } = await cdp.send('DOM.describeNode', { nodeId, depth: 1, pierce: true });
    const shadow = node.shadowRoots?.[0]?.nodeId;
    if (!shadow) return 0;
    return (await cdp.send('DOM.querySelector', { nodeId: shadow, selector })).nodeId;
  }
  return {
    async status() {
      const nodeId = await find('[role=status]');
      return nodeId ? (await cdp.send('DOM.getOuterHTML', { nodeId })).outerHTML.replace(/<[^>]*>/g, '') : '';
    },
    async click(selector: string) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const nodeId = await find(selector);
      const { model } = await cdp.send('DOM.getBoxModel', { nodeId });
      const [x = 0, y = 0, , , right = 0, bottom = 0] = model.border;
      await page.mouse.click((x + right) / 2, (y + bottom) / 2);
    },
  };
}

test('one click corrects native and contenteditable fields, with stale draft protection', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ditto-writing-'));
  const react = join(dir, 'react');
  execFileSync('pnpm', ['exec', 'vite', 'build', 'tests/fixtures/controlled', '--outDir', react], { stdio: 'pipe' });
  const source = await readFile(join(react, 'index.html'), 'utf8');
  const reactPath = /src="(\/assets\/[^"]+\.js)"/.exec(source)?.[1];
  if (!reactPath) throw new Error('Missing React fixture script');
  const reactScript = await readFile(join(react, reactPath), 'utf8');
  const extension = resolve(process.env.DITTO_TEST_EXTENSION ?? '.output/chrome-mv3');
  const context = await chromium.launchPersistentContext(join(dir, 'profile'), {
    headless: true, channel: 'chromium', viewport: { width: 390, height: 540 },
    executablePath: process.env.DITTO_TEST_CHROMIUM_PATH,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await worker.evaluate(corrected => {
      const state = { count: 0, aborted: 0, mode: 'success', text: '', rotated: false };
      Object.assign(globalThis, { mockGroq: state });
      globalThis.fetch = async (_url, options) => {
        state.count++;
        state.rotated = new Headers(options?.headers).get('Authorization') === 'Bearer gsk_synthetic_rotated';
        state.text = JSON.parse(String(options?.body)).messages[1].content;
        if (state.mode === 'limit') return new Response(null, { status: 429, headers: { 'retry-after': '1' } });
        if (state.mode === 'pending') {
          return new Promise((_resolve, reject) => options?.signal?.addEventListener('abort', () => {
            state.aborted++;
            reject(options.signal?.reason);
          }, { once: true }));
        }
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ text: corrected }) } }] });
      };
    }, corrected);
    type Mock = { mockGroq: { count: number; aborted: number; mode: string; text: string; rotated: boolean } };
    const stats = () => worker.evaluate(() => (globalThis as unknown as Mock).mockGroq);
    const mode = (value: string) => worker.evaluate(value => { (globalThis as unknown as Mock).mockGroq.mode = value; }, value);
    await context.route('http://writing.test/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === reactPath) return route.fulfill({ contentType: 'text/javascript', body: reactScript });
      const html = `<!doctype html><form>
        <label>Full Name <input autocomplete="name"></label>
        <label>Email <input type=email></label>
        <label>Password <input type=password></label>
        <label>OTP <input placeholder="Verification code"></label>
        <label>Message <textarea rows=4></textarea></label>
        <input id="plain" aria-label="Draft">
        <div id="prompt-textarea" class="ProseMirror" contenteditable="true" role="textbox" aria-label="Chat composer"><p><br></p></div>
        <button>Submit</button>
      </form>
      <style>label {display:block;margin: 8px} textarea {display:block;width: 100%}
        #prompt-textarea { min-height: 64px; border: 1px solid; padding: 8px; margin: 8px 0; }
        #prompt-textarea p { margin: 0; }
        @media (prefers-color-scheme: dark) { textarea { background: #242424; color: #fff; } }</style>
      <script>document.querySelector('form').onsubmit = e => { e.preventDefault(); document.body.dataset.submitted = 'yes'; };
      document.querySelector('#prompt-textarea').addEventListener('input', e => { document.body.dataset.editorInput = e.target.innerText; });
      </script>`;
      return route.fulfill({ contentType: 'text/html', body: path === '/react' ? source : html });
    });
    await context.route('https://chat.deepseek.com/', route => route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>
        .composer { position: relative; width: min(350px, 92vw); height: 84px; background: #303438; color: white; border-radius: 15px; }
        textarea { position: absolute; inset: 0; width: 100%; height: 100%; box-sizing: border-box; opacity: 0; }
        .draft { padding: 10px 12px; }
        </style><div class="composer"><div class="draft"></div>
        <textarea id="chat-input" name="search" aria-label="Message DeepSeek" role="combobox" autocomplete="off"></textarea></div>
        <script>document.querySelector('textarea').addEventListener('input', e => {
          document.querySelector('.draft').textContent = e.target.value;
        });</script>`,
    }));
    const page = await context.newPage();
    await page.goto('http://writing.test/');
    const message = page.getByRole('textbox', { name: 'Message' });
    await message.fill(draft);
    await expect(page.locator(host)).toHaveCount(0);

    const options = await context.newPage();
    await options.goto(new URL('options.html', worker.url()).href);
    const settings = options.getByRole('region', { name: 'Writing', exact: true });
    const key = settings.getByLabel('Groq API key');
    await key.fill('gsk_synthetic_test');
    await settings.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(settings.getByRole('status')).toHaveText('Writing settings saved.');
    await expect(key).toHaveValue('');
    await expect(key).toHaveAttribute('type', 'password');
    await options.evaluate(async () => {
      for (const [label, value, kind] of [['Name', 'Test Person', 'text'], ['Email', 'test@example.com', 'email']]) {
        const result = await chrome.runtime.sendMessage({ type: 'profile:save', field: { label, value, kind, aliases: [] } });
        if (!result?.ok) throw new Error('Could not save fixture profile');
      }
    });

    await page.bringToFront();
    const autofillHost = '[data-ditto-autofill]';
    const autofill = await controls(page, autofillHost);
    await expect.poll(autofill.status).toContain('2 matching fields');
    await autofill.click('.action');
    await expect(page.getByLabel('Full Name')).toHaveValue('Test Person');
    await expect(page.getByLabel('Email')).toHaveValue('test@example.com');
    for (const label of ['Full Name', 'Email', 'Password', 'OTP']) {
      await page.getByLabel(label).focus();
      await expect(page.locator(host)).toHaveCount(0);
    }
    await message.fill(`Keep this. ${draft}`);
    await expect(page.locator(host)).toBeVisible();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator(host)).toHaveAttribute('data-theme', 'dark');
    await page.evaluate(() => {
      document.documentElement.style.minHeight = '1800px';
      window.scrollTo(0, 1000);
    });
    await expect(page.locator(host)).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(host)).toBeVisible();
    await expect.poll(async () => (await stats()).count).toBe(0);
    const panel = await controls(page);
    await message.evaluate((node, start) => (node as HTMLTextAreaElement).setSelectionRange(start, (node as HTMLTextAreaElement).value.length), 'Keep this. '.length);
    await panel.click('.trigger');
    await expect(message).toHaveValue(`Keep this. ${corrected}`);
    expect((await stats()).text).toBe(draft);
    await expect.poll(() => options.evaluate(async () => {
      const rows = await chrome.runtime.sendMessage({ type: 'writing:activity' });
      return rows.some((row: { code: string }) => row.code === 'corrected');
    })).toBe(true);
    const activity = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'writing:activity' }));
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({ code: 'corrected', sent: true, model: 'openai/gpt-oss-20b' });
    expect(activity[0].durationMs).toBeGreaterThanOrEqual(0);
    expect(JSON.stringify(activity)).not.toContain(draft);
    expect(JSON.stringify(activity)).not.toContain('gsk_');
    await expect(message).toBeFocused();
    await expect(page.locator('body')).not.toHaveAttribute('data-submitted', 'yes');

    const plain = page.getByRole('textbox', { name: 'Draft', exact: true });
    await plain.fill(draft);
    await expect(page.locator(host)).toBeVisible();
    await panel.click('.trigger');
    await expect(plain).toHaveValue(corrected);

    const editor = page.getByRole('textbox', { name: 'Chat composer' });
    await editor.focus();
    await page.keyboard.insertText(draft);
    await expect(page.locator(host)).toBeVisible();
    const fieldBox = (await editor.boundingBox())!;
    const iconBox = (await page.locator(host).boundingBox())!;
    expect(iconBox.x).toBeGreaterThan(fieldBox.x + fieldBox.width / 2);
    expect(iconBox.x + iconBox.width).toBeLessThanOrEqual(fieldBox.x + fieldBox.width);
    expect(iconBox.y).toBeGreaterThanOrEqual(fieldBox.y);
    await panel.click('.trigger');
    await expect(editor).toHaveText(corrected);
    await expect(editor).toBeFocused();
    await expect(page.locator('body')).toHaveAttribute('data-editor-input', corrected);
    await expect(page.locator('body')).not.toHaveAttribute('data-submitted', 'yes');
    await page.keyboard.press('Control+z');
    await expect(editor).toHaveText(draft);

    await mode('limit');
    await message.fill(draft);
    await expect(page.locator(host)).toBeVisible();
    await page.keyboard.press('Alt+Shift+G');
    await expect.poll(() => options.evaluate(async () => {
      const rows = await chrome.runtime.sendMessage({ type: 'writing:activity' });
      return rows.some((row: { code: string }) => row.code === 'limit');
    })).toBe(true);
    expect((await stats()).count).toBe(4);
    await page.keyboard.press('Alt+Shift+G');
    await expect.poll(() => options.evaluate(async () =>
      (await chrome.runtime.sendMessage({ type: 'writing:activity' })).filter((row: { code: string }) => row.code === 'limit').length
    )).toBe(2);
    expect((await stats()).count).toBe(4);
    await page.waitForTimeout(1100);
    await expect(message).toHaveValue(draft);
    await page.keyboard.press('Escape');

    await page.getByLabel('Full Name').fill('Edited Person');
    await autofill.click('.undo');
    await expect(page.getByLabel('Full Name')).toHaveValue('Edited Person');
    await expect(page.getByLabel('Email')).toHaveValue('');
    await expect(message).toHaveValue(draft);
    await message.focus();
    await expect(page.locator(host)).toBeVisible();

    await mode('pending');
    await page.keyboard.press('Alt+Shift+G');
    await expect.poll(async () => (await stats()).count).toBe(5);
    await page.keyboard.down('Alt');
    await page.keyboard.down('Shift');
    await page.keyboard.down('g');
    await page.keyboard.down('g');
    await page.keyboard.up('g');
    await page.keyboard.up('Shift');
    await page.keyboard.up('Alt');
    expect((await stats()).count).toBe(5);
    await message.fill('A newer draft.');
    await expect.poll(async () => (await stats()).aborted).toBe(1);
    await expect(message).toHaveValue('A newer draft.');
    await page.keyboard.press('Alt+Shift+G');
    await expect.poll(async () => (await stats()).count).toBe(6);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await stats()).aborted).toBe(2);
    await expect(message).toHaveValue('A newer draft.');

    await mode('success');
    await page.goto('http://writing.test/react');
    const reactField = page.getByLabel('Writing sample');
    await reactField.fill(draft);
    await expect(page.locator(host)).toBeVisible();
    await page.keyboard.press('Alt+Shift+G');
    await expect(page.getByLabel('React draft')).toHaveText(corrected);
    await expect(reactField).toBeFocused();

    await settings.getByLabel('Enable grammar check').uncheck();
    await settings.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator(host)).toHaveCount(0);
    await reactField.fill(draft);
    await page.keyboard.press('Alt+Shift+G');
    expect((await stats()).count).toBe(7);

    await key.fill('gsk_synthetic_rotated');
    await settings.getByLabel('Enable grammar check').check();
    await settings.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(key).toHaveValue('');
    expect(JSON.stringify(await options.evaluate(() => chrome.runtime.sendMessage({ type: 'writing:settings' }))))
      .not.toContain('gsk_');
    await page.bringToFront();
    await reactField.focus();
    await expect(page.locator(host)).toBeVisible();
    await page.keyboard.press('Alt+Shift+G');
    await expect.poll(async () => (await stats()).rotated).toBe(true);
    const popup = await context.newPage();
    await popup.goto(new URL('popup.html', worker.url()).href);
    const toggle = popup.getByRole('switch', { name: 'Grammar icon' });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(settings.getByLabel('Enable grammar check')).toBeChecked();
    await expect(page.locator(host)).toBeHidden();

    const deepSeek = await context.newPage();
    await deepSeek.goto('https://chat.deepseek.com/');
    const composer = deepSeek.getByRole('combobox', { name: 'Message DeepSeek' });
    await composer.focus();
    await deepSeek.keyboard.insertText(draft);
    await expect(deepSeek.locator(host)).toBeAttached();
    await expect(deepSeek.locator(host)).toBeHidden();
    await deepSeek.keyboard.press('Alt+Shift+G');
    await expect(deepSeek.locator('.draft')).toHaveText(corrected);
    await expect(deepSeek.locator(host)).toBeHidden();
    await composer.fill(draft);
    await toggle.click();
    await expect(toggle).toBeChecked();
    await deepSeek.bringToFront();
    await composer.focus();
    const deepSeekIcon = deepSeek.locator(host);
    await expect(deepSeekIcon).toBeVisible();
    await expect(deepSeekIcon).toHaveAttribute('data-theme', 'dark');
    await expect(deepSeekIcon).toHaveCSS('--field-surface', 'rgb(48, 52, 56)');
    const deepSeekPanel = await controls(deepSeek);
    await deepSeekPanel.click('.trigger');
    await expect(deepSeek.locator('.draft')).toHaveText(corrected);
    await expect(composer).toBeFocused();
    await settings.getByRole('button', { name: 'Remove key' }).click();
    await expect(deepSeekIcon).toHaveCount(0);
    await expect(settings.getByRole('status')).toHaveText('API key removed.');
    await expect(page.locator(host)).toHaveCount(0);

    await key.fill('gsk_synthetic_reload');
    await settings.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(settings.getByRole('status')).toHaveText('Writing settings saved.');
    await deepSeek.bringToFront();
    await composer.fill(draft);
    await expect(deepSeekIcon).toBeVisible();
    const runtimeExceptions: string[] = [];
    const cdp = await context.newCDPSession(deepSeek);
    cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
      if (exceptionDetails.url?.endsWith('/content-scripts/writing.js')) runtimeExceptions.push(exceptionDetails.text);
    });
    await cdp.send('Runtime.enable');
    const restarted = context.waitForEvent('serviceworker').catch(() => undefined);
    const extensions = await context.newPage();
    await extensions.goto('chrome://extensions/');
    await extensions.evaluate(async id => {
      const api = (chrome as unknown as { developerPrivate: { reload: (id: string) => Promise<void>; updateProfileConfiguration: (config: { inDeveloperMode: boolean }) => Promise<void> } }).developerPrivate;
      await api.updateProfileConfiguration({ inDeveloperMode: true });
      await api.reload(id);
    }, new URL(worker.url()).hostname);
    await deepSeek.evaluate(() => {
      history.pushState({}, '', '/changed');
      dispatchEvent(new PageTransitionEvent('pageshow'));
    });
    await composer.fill('New draft after reload.');
    const reopenedOptions = await context.newPage();
    await reopenedOptions.goto(new URL('options.html', worker.url()).href);
    const nextWorker = await restarted;
    if (!nextWorker) throw new Error('Worker did not restart');
    await nextWorker.evaluate(() => {
      globalThis.fetch = async () => Response.json({ choices: [{
        finish_reason: 'stop', message: { content: '{"text":"A corrected draft after reload."}' },
      }] });
    });
    await deepSeek.bringToFront();
    await composer.focus();
    await expect(deepSeekIcon).toBeVisible();
    await expect(composer).toHaveValue('New draft after reload.');
    await deepSeek.keyboard.press('Alt+Shift+G');
    await expect(composer).toHaveValue('A corrected draft after reload.');
    expect(runtimeExceptions).toEqual([]);
  } finally {
    await context.close();
    await rm(dir, { recursive: true, force: true });
  }
});
