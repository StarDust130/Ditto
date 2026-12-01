import { test, expect, chromium, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { execFileSync } from 'node:child_process';

declare const chrome: typeof browser;

const fixture = `
<style>form { max-width: 300px } label { display: block; margin: 8px 0 } textarea { display: block }</style>
<form aria-label="Application">
 <label for="person">Your Name</label><input id="person">
 <span id="email-label">Email address</span><input id="entry123" aria-labelledby="email-label" autocomplete="email" type="email">
 <label>Telephone <input id="phone" type="tel"></label>
 <textarea id="answer" name="Short introduction"></textarea>
 <input id="unknown" aria-label="Favorite color">
 <input id="credential" placeholder="One-time verification code" aria-label="Name">
 <input id="existing" aria-label="Name" value="Existing">
 <input id="hidden" hidden aria-label="Name">
 <input id="disabled" disabled aria-label="Name">
 <input id="readonly" readonly aria-label="Name">
 <button>Submit</button>
</form>
<script>
 document.querySelector('form').addEventListener('submit', e => { e.preventDefault(); document.body.dataset.submitted = 'true'; });
 for (const type of ['input','change']) document.querySelector('form').addEventListener(type,e => {
   if (!e.isTrusted) e.target.dataset[type] = String(Number(e.target.dataset[type] || 0) + 1);
 });
</script>`;

const host = '[data-ditto-autofill]';
const seeds = [
  ['Full name', 'Test Person', 'text', []],
  ['Email', 'sample@example.com', 'email', []],
  ['Phone', '+1 555 0101', 'tel', []],
  ['Bio', 'Written for a test.\nSecond line.', 'textarea', ['Short introduction']],
] as const;

async function closedCard(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  async function element(selector: string) {
    const { root } = await cdp.send('DOM.getDocument', { depth: 4, pierce: true });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: host });
    if (!nodeId) return;
    const { node } = await cdp.send('DOM.describeNode', { nodeId, depth: 1, pierce: true });
    const shadow = node.shadowRoots?.[0];
    if (!shadow?.nodeId) return;
    const result = await cdp.send('DOM.querySelector', { nodeId: shadow.nodeId, selector });
    return result.nodeId || undefined;
  }
  return {
    async text() {
      const id = await element('[role=status]');
      if (!id) return '';
      const { outerHTML } = await cdp.send('DOM.getOuterHTML', { nodeId: id });
      return outerHTML.replace(/<[^>]+>/g, '');
    },
    async click(selector: string, clicks = 1) {
      const id = await element(selector);
      if (!id) throw new Error(`Missing card element ${selector}`);
      const { model } = await cdp.send('DOM.getBoxModel', { nodeId: id });
      const [left = 0, top = 0, , , right = 0, bottom = 0] = model.border;
      await page.mouse.click((left + right) / 2, (top + bottom) / 2, { clickCount: clicks });
    },
    async chooseLastForm() {
      const id = await element('select');
      if (!id) throw new Error('Missing form selector');
      await cdp.send('DOM.focus', { nodeId: id });
      await page.keyboard.press('End');
    },
    async dismissWithKeyboard() {
      const id = await element('.close');
      if (!id) throw new Error('Missing dismiss button');
      await cdp.send('DOM.focus', { nodeId: id });
      await page.keyboard.press('Escape');
    },
  };
}

test('forms on new sites show the card automatically and support scoped fill, undo and pause', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ditto-autofill-'));
  const reactDir = join(dir, 'react');
  execFileSync('pnpm', ['exec', 'vite', 'build', 'tests/fixtures/controlled', '--outDir', reactDir], { stdio: 'pipe' });
  const reactHtml = await readFile(join(reactDir, 'index.html'), 'utf8');
  const reactPath = /src="(\/assets\/[^"]+\.js)"/.exec(reactHtml)?.[1];
  if (!reactPath) throw new Error('Missing controlled fixture bundle');
  const reactScript = await readFile(join(reactDir, reactPath), 'utf8');
  const server = createServer((req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'");
    if (req.url === reactPath) {
      res.setHeader('Content-Type', 'application/javascript');
      res.end(reactScript);
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (req.url === '/controlled') { res.end(reactHtml); return; }
    if (req.url === '/blank') { res.end('<!doctype html><body><p>No form</p></body>'); return; }
    res.end(`<!doctype html><body>${fixture}</body>`);
  });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const extension = resolve('.output/chrome-mv3');
  const browserPath = process.env.DITTO_TEST_CHROMIUM_PATH;
  const launch = () => chromium.launchPersistentContext(dir, { headless: true, channel: 'chromium', args: [
    `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
  ], executablePath: browserPath });
  const context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    const options = await context.newPage();
    await options.goto(`chrome-extension://${id}/options.html`);
    await options.evaluate(async fields => {
      for (const [label, value, kind, aliases] of fields) {
        const reply = await chrome.runtime.sendMessage({ type: 'profile:save', field: { label, value, kind, aliases } });
        if (!reply?.ok) throw new Error('Fixture save failed');
      }
    }, seeds);
    // Navigate from a fresh profile with no site-specific configuration or popup interaction.
    const page = await context.newPage();
    await page.goto(origin);
    await expect(page.locator(host)).toBeVisible();
    async function openPopup() {
      const opening = context.waitForEvent('page');
      await options.evaluate(() => { window.open('about:blank'); });
      const popup = await opening;
      await page.bringToFront();
      await popup.goto(`chrome-extension://${id}/popup.html`);
      return popup;
    }
    await page.bringToFront();
    const card = await closedCard(page);
    await expect.poll(card.text).toBe('4 matching fields');
    const requester = await context.newCDPSession(page);
    const worlds: number[] = [];
    requester.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context.id));
    await requester.send('Runtime.enable');
    let contentWorld: number | undefined;
    for (const contextId of worlds) {
      const { result } = await requester.send('Runtime.evaluate', { expression: 'globalThis.chrome?.runtime?.id', contextId });
      if (result.value === id) contentWorld = contextId;
    }
    expect(contentWorld).toBeDefined();
    const { result: privacy } = await requester.send('Runtime.evaluate', {
      contextId: contentWorld, returnByValue: true, awaitPromise: true,
      expression: `Promise.all([
        chrome.runtime.sendMessage({type:'profile:read'}).catch(() => undefined),
        chrome.runtime.sendMessage({type:'autofill:state',href:'https://example.com/'}).catch(() => undefined),
        chrome.runtime.sendMessage({type:'autofill:fill',href:location.href,offerId:crypto.randomUUID(),groupId:'1',fields:[{fieldId:'2',type:'text',label:'Name'}]}).catch(() => undefined),
        Promise.resolve().then(() => chrome.storage.local.get('profile')).catch(() => undefined)
      ]).then(results => results.every(result => !result?.profile && !result?.values && result?.allowed !== true))`,
    });
    expect(privacy.value).toBe(true);
    await requester.detach();
    await expect(page.locator('#person')).toHaveValue('');
    await card.click('.action', 2);
    await expect.poll(card.text).toBe('4 filled');
    await expect(page.locator('#person')).toHaveValue('Test Person');
    await expect(page.locator('#person')).toHaveAttribute('data-input', '1');
    await expect(page.locator('#person')).toHaveAttribute('data-change', '1');
    await expect(page.locator('#answer')).toHaveValue('Written for a test.\nSecond line.');
    await expect(page.locator('#existing')).toHaveValue('Existing');
    await expect(page.locator('#credential')).toHaveValue('');
    await expect(page.locator('body')).not.toHaveAttribute('data-submitted');
    await page.locator('#person').fill('Edited manually');
    await card.click('.undo');
    await expect.poll(card.text).toBe('Undid 3 fields');
    await expect(page.locator('#person')).toHaveValue('Edited manually');
    await expect(page.locator('#answer')).toHaveValue('');

    await page.evaluate(() => {
      document.querySelector<HTMLInputElement>('#phone')!.maxLength = 2;
      document.body.insertAdjacentHTML('beforeend', '<form aria-label="Other"><label>Name <input id="other"></label></form>');
      history.pushState({}, '', '/changed');
    });
    await expect.poll(card.text).toBe('3 matching fields');
    await card.chooseLastForm();
    await card.click('.action');
    await expect.poll(card.text).toBe('1 filled');
    await expect(page.locator('#other')).toHaveValue('Test Person');
    await expect(page.locator('#phone')).toHaveValue('');

    await page.reload();
    await expect.poll(card.text).toBe('4 matching fields');
    await card.dismissWithKeyboard();
    await expect(page.locator(host)).toHaveCount(0);
    const popup = await openPopup();
    const closed = popup.waitForEvent('close');
    await popup.getByRole('button', { name: 'Autofill', exact: true }).click();
    await closed;
    await expect(page.locator('#person')).toHaveValue('Test Person');
    await expect(page.locator(host)).toHaveCount(0);
    const undoPopup = await openPopup();
    await undoPopup.getByRole('button', { name: 'Undo last fill' }).click();
    await expect(undoPopup.getByRole('status')).toHaveText('Fill undone.');
    await expect(page.locator('#person')).toHaveValue('');
    await expect(page.locator(host)).toHaveCount(0);
    await undoPopup.close();

    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<form aria-label="Second form"><label>Name <input id="second"></label></form>');
    });
    const picker = await openPopup();
    await picker.getByRole('button', { name: 'Autofill', exact: true }).click();
    await picker.getByLabel('Choose a form').selectOption({ label: 'Second form · 1' });
    const pickerClosed = picker.waitForEvent('close');
    await picker.getByRole('button', { name: 'Autofill', exact: true }).click();
    await pickerClosed;
    await expect(page.locator('#second')).toHaveValue('Test Person');
    await expect(page.locator('#person')).toHaveValue('');
    await expect(page.locator(host)).toHaveCount(0);

    await page.reload();
    await expect(page.locator(host)).toBeVisible();
    const automatic = options.getByLabel('Show the autofill card automatically');
    await automatic.click();
    await expect(automatic).not.toBeChecked();
    await expect(page.locator(host)).toHaveCount(0);
    await page.reload();
    await expect(page.locator(host)).toHaveCount(0);
    await automatic.click();
    await expect(automatic).toBeChecked();
    await expect(page.locator(host)).toBeVisible();
    await page.goto(origin + '/blank');
    await expect(page.locator(host)).toHaveCount(0);
    async function benchmark(fields: number) {
      return page.evaluate(async ({ fields, host }) => {
        document.body.replaceChildren();
        await new Promise(resolve => setTimeout(resolve, 125));
        const form = document.createElement('form');
        form.innerHTML = '<label>Full Name <input></label>' +
          '<label>Fixture question <input></label>'.repeat(fields - 1);
        return new Promise<number>((resolve, reject) => {
          const start = performance.now();
          const observer = new MutationObserver(() => {
            if (!document.querySelector(host)) return;
            observer.disconnect();
            clearTimeout(timeout);
            resolve(Math.round(performance.now() - start));
          });
          observer.observe(document.documentElement, { childList: true });
          const timeout = setTimeout(() => { observer.disconnect(); reject(new Error('Card was not rendered')); }, 2000);
          document.body.append(form);
        });
      }, { fields, host });
    }
    const normal: number[] = [], large: number[] = [];
    for (let run = 0; run < 3; run++) {
      normal.push(await benchmark(4));
      large.push(await benchmark(400));
    }
    console.log(`Dynamic form to first card including debounce: 4 fields [${normal}] ms; 400 fields [${large}] ms`);
    await page.goto(origin + '/controlled');
    await expect(page.locator(host)).toHaveCount(0);
    await page.getByRole('button', { name: 'Mount or replace input' }).click();
    await expect.poll(card.text).toBe('1 matching field');
    // Replace the target synchronously in the capture phase of the trusted fill click.
    await page.evaluate(selector => {
      document.addEventListener('click', event => {
        if (!(event.target instanceof Element) || !event.target.matches(selector)) return;
        document.querySelector('input')?.replaceWith(document.querySelector('input')!.cloneNode());
      }, { capture: true, once: true });
    }, host);
    await card.click('.action');
    await expect.poll(card.text).toContain('1 skipped');
    await expect(page.getByLabel('Your Name')).toHaveValue('');
    // Remount a React-owned input after replacing the old node with a clone.
    await page.reload();
    await page.getByRole('button', { name: 'Mount or replace input' }).click();
    await expect.poll(card.text).toBe('1 matching field');
    const network: string[] = [];
    page.on('request', request => network.push(request.url()));
    await context.setOffline(true);
    await card.click('.action');
    await expect.poll(card.text).toBe('1 filled');
    await expect(page.getByLabel('React state')).toHaveText('Test Person');
    await card.click('.undo');
    await expect(page.getByLabel('React state')).toBeEmpty();
    expect(network).toEqual([]);
    await context.setOffline(false);
    await page.goto(origin);
    await expect(page.locator(host)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.evaluate(() => { document.body.style.backgroundColor = '#191919'; });
    await expect(page.locator(host)).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator(host)).toBeVisible();
    const box = await page.locator(host).boundingBox();
    expect(box?.width).toBeLessThan(390);
    await options.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(page.locator(host)).toHaveAttribute('data-theme', 'light');
    const google = 'https://docs.google.com/forms/d/e/synthetic/viewform';
    await context.route(google, route => route.fulfill({ contentType: 'text/html', body: `
      <form><div role="list"><div role="listitem">
      <div role="heading">Your Name</div><input id="entry123" aria-label="Your answer">
      <div role="combobox">Unsupported widget</div></div></div></form>` }));
    await page.goto(google);
    await expect.poll(card.text).toBe('1 matching field');
    await expect(page.locator('#entry123')).toHaveValue('');
    await card.click('.action');
    await expect(page.locator('#entry123')).toHaveValue('Test Person');

    const ashby = 'https://jobs.ashbyhq.com/example/fixture/application';
    await context.route(ashby, route => route.fulfill({ contentType: 'text/html', body: `
      <!doctype html><div style="height: 1600px"><h1>Job overview</h1></div>
      <input type="email" aria-label="Alternate email" id="outside">
      <div class="ashby-application-form-container">
        <p><label for="_systemfield_name">Name<span>*</span></label>
        <input id="_systemfield_name" name="_systemfield_name"></p>
        <p><label for="7143993f-fe2d-4dfc-bc5b-f3e0dc3e7fd9">Phone Number<span>*</span></label>
        <input id="7143993f-fe2d-4dfc-bc5b-f3e0dc3e7fd9" type="tel" placeholder="1-415-555-1234..."></p>
        <p><label for="_systemfield_email">Email<span>*</span></label>
        <input id="_systemfield_email" name="_systemfield_email" type="email" placeholder="hello@example.com..."></p>
        <p><label>Resume <input type="file"></label></p>
      </div><div style="height: 1600px"></div>` }));
    await page.goto(ashby);
    await expect(page.locator(host)).toHaveCount(0);
    const name = page.locator('#_systemfield_name');
    await name.scrollIntoViewIfNeeded();
    await expect.poll(card.text).toBe('3 matching fields');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(host)).toHaveCount(0);
    await name.scrollIntoViewIfNeeded();
    await expect.poll(card.text).toBe('3 matching fields');
    await card.click('.action');
    await expect.poll(card.text).toBe('3 filled');
    await expect(name).toHaveValue('Test Person');
    await expect(page.locator('input[type=tel]')).toHaveValue('+1 555 0101');
    await expect(page.locator('#_systemfield_email')).toHaveValue('sample@example.com');
    await expect(page.locator('#outside')).toHaveValue('');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(host)).toHaveCount(0);

    await page.goto(origin + '/label-variants');
    await options.evaluate(async () => {
      const result = await chrome.runtime.sendMessage({ type: 'profile:save', field: {
        label: 'Personal Website', value: 'https://portfolio.example.test', kind: 'url', aliases: [],
      } });
      if (!result?.ok) throw new Error('Could not save portfolio fixture');
    });
    await page.evaluate(() => {
      document.body.innerHTML = `<form>
        <label>Please provide your Full Name (required) <input id="variant-name"></label>
        <label>What is your mobile no. (optional)? <input id="variant-mobile" type="tel"></label>
        <label>Share your Portfolio, GitHub or LinkedIn (optional) <input id="variant-link" type="url"></label>
      </form>`;
      history.pushState({}, '', '/variant-form');
    });
    await expect.poll(card.text).toBe('3 matching fields');
    await card.click('.action');
    await expect(page.locator('#variant-name')).toHaveValue('Test Person');
    await expect(page.locator('#variant-mobile')).toHaveValue('+1 555 0101');
    await expect(page.locator('#variant-link')).toHaveValue('https://portfolio.example.test');

    async function expectCardToExpire() {
      const shown = Date.now();
      await expect(page.locator(host)).toHaveCount(0, { timeout: 6500 });
      expect(Date.now() - shown).toBeGreaterThanOrEqual(4400);
    }
    await page.goto(`${origin}/expiry`);
    await expect.poll(card.text).toBe('4 matching fields');
    await expectCardToExpire();

    await page.reload();
    await expect.poll(card.text).toBe('4 matching fields');
    await card.click('.action');
    await expect.poll(card.text).toBe('4 filled');
    await expectCardToExpire();
    const afterExpiry = await openPopup();
    await afterExpiry.getByRole('button', { name: 'Undo last fill' }).click();
    await expect(afterExpiry.getByRole('status')).toHaveText('Fill undone.');
    await expect(page.locator('#person')).toHaveValue('');
    await expect(page.locator(host)).toHaveCount(0);
    await afterExpiry.close();
  } finally {
    await context.close();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await rm(dir, { recursive: true, force: true });
  }
});
