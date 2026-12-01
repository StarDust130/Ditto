import { chromium, test, expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
declare const chrome: typeof browser;

test('repeated checks recover without reload across text fields and styled chat drafts', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'ditto-repeat-'));
  const extension = resolve('.output/chrome-mv3');
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, executablePath: process.env.DITTO_TEST_CHROMIUM_PATH,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await worker.evaluate(() => {
      Object.assign(globalThis, { repeatCount: 0, failNext: false });
      globalThis.fetch = async (_url, options) => {
        const state = globalThis as unknown as { repeatCount: number; failNext: boolean };
        state.repeatCount++;
        if (state.failNext) { state.failNext = false; throw new TypeError('Synthetic offline'); }
        const source = JSON.parse(String(options?.body)).messages[1].content as string;
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
          text: source.replaceAll('recieved', 'received'),
        }) } }] });
      };
    });
    const options = await context.newPage();
    await options.goto(new URL('options.html', worker.url()).href);
    await options.evaluate(() => chrome.runtime.sendMessage({
      type: 'writing:save', key: 'gsk_synthetic_repeat', settings: { enabled: true, model: 'openai/gpt-oss-20b' },
    }));
    await context.route('http://repeat.test/**', route => route.fulfill({
      contentType: 'text/html', body: `<!doctype html>
      <label>Message<input></label><label>Answer<textarea></textarea></label>
      <div role="textbox" aria-label="Chat" contenteditable="true"><p><span style="color: rgb(50,50,50)">draft</span></p></div>
      <style>[contenteditable] {min-height:80px;white-space:pre-wrap}</style>`,
    }));
    const page = await context.newPage();
    await page.goto('http://repeat.test/');
    const count = () => worker.evaluate(() => (globalThis as unknown as { repeatCount: number }).repeatCount);
    let expected = 0;
    for (const label of ['Message', 'Answer', 'Chat']) {
      const field = page.getByRole('textbox', { name: label, exact: true });
      for (let run = 0; run < 3; run++) {
        await field.fill(`I recieved ${run} messages.`);
        // Chat editors decorate their drafts between checks.
        if (label === 'Chat') await field.evaluate(node => {
          const span = document.createElement('span');
          span.style.color = 'rgb(50,50,50)';
          span.textContent = node.textContent;
          node.replaceChildren(span);
        });
        await page.keyboard.press('Alt+Shift+G');
        expected++;
        await expect.poll(count).toBe(expected);
        if (label === 'Chat') await expect(field).toHaveText(`I received ${run} messages.`);
        else await expect(field).toHaveValue(`I received ${run} messages.`);
        await expect(field).toBeFocused();
      }
    }
    const field = page.getByRole('textbox', { name: 'Answer', exact: true });
    await field.fill('I recieved a message.');
    await worker.evaluate(() => { (globalThis as unknown as { failNext: boolean }).failNext = true; });
    await page.keyboard.press('Alt+Shift+G');
    expected++;
    await expect.poll(count).toBe(expected);
    await expect.poll(() => options.evaluate(async () =>
      (await chrome.runtime.sendMessage({ type: 'writing:activity' })).some((row: { code: string }) => row.code === 'network')
    )).toBe(true);
    await page.keyboard.press('Alt+Shift+G');
    expected++;
    await expect(field).toHaveValue('I received a message.');
    expect(await count()).toBe(expected);

    // Stop the MV3 worker as the browser does during inactivity.
    const cdp = await context.newCDPSession(page);
    let versionId: string | undefined;
    cdp.on('ServiceWorker.workerVersionUpdated', ({ versions }) => {
      const version = versions.find(version => version.scriptURL === worker.url());
      if (version) versionId = version.versionId;
    });
    await cdp.send('ServiceWorker.enable');
    await expect.poll(() => versionId).toBeDefined();

    await cdp.send('ServiceWorker.stopWorker', { versionId: versionId! });

    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'writing:settings' }));
    const nextWorker = context.serviceWorkers().find(item => item.url() === worker.url())!;
    await nextWorker.evaluate(() => {
      globalThis.fetch = async (_url, options) => {
        const text = JSON.parse(String(options?.body)).messages[1].content as string;
        return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
          text: text.replaceAll('recieved', 'received'),
        }) } }] });
      };
    });
    await page.bringToFront();
    await field.fill('I recieved another message after inactivity.');
    await page.keyboard.press('Alt+Shift+G');
    await expect(field).toHaveValue('I received another message after inactivity.');
    await expect(field).toBeFocused();
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
