import { test, expect, chromium } from '@playwright/test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

declare const chrome: typeof browser;

test('profile backup round trips and rejects invalid inputs without changing saved data', async () => {
  const source = await mkdtemp(join(tmpdir(), 'ditto-backup-source-'));
  const target = await mkdtemp(join(tmpdir(), 'ditto-backup-target-'));
  const extension = resolve('.output/chrome-mv3');
  const launch = (directory: string) => chromium.launchPersistentContext(directory, { channel: 'chromium', args: [
    `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
  ] });
  let context = await launch(source);
  const field = { label: 'Bio', kind: 'textarea', value: 'Synthetic\nExample', aliases: ['Intro'] };
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const url = new URL('options.html', worker.url()).href;
    let page = await context.newPage();
    await page.goto(url);
    await page.evaluate(async field => {
      await chrome.runtime.sendMessage({ type: 'profile:save', field });
      await chrome.runtime.sendMessage({
        type: 'writing:save', key: 'gsk_synthetic_backup', settings: { enabled: true, model: 'openai/gpt-oss-20b' },
      });
      await chrome.storage.local.set({ unrelatedSecret: 'must not export', appearance: 'dark' });
    }, field);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON' }).click();
    const download = await downloadPromise;
    const bytes = await readFile(await download.path());
    const exported = JSON.parse(bytes.toString());
    expect(exported).toEqual({ schemaVersion: 1, fields: [
      { ...field, id: expect.any(String), updatedAt: expect.any(String) },
    ] });

    await context.close();
    context = await launch(target);
    page = await context.newPage();
    await page.goto(url);
    await expect(page.getByText('Nothing saved yet')).toBeVisible();
    const input = page.getByLabel('Open a JSON backup');
    const select = (buffer: Buffer) => input.setInputFiles({ name: 'ditto-profile.json', mimeType: 'application/json', buffer });
    await select(bytes);
    await page.getByRole('button', { name: 'Cancel import' }).click();
    await expect(page.getByText('Nothing saved yet')).toBeVisible();
    await select(bytes);
    await page.getByRole('button', { name: 'Confirm merge' }).click();
    await expect(page.getByText('Backup imported.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bio' })).toBeVisible();
    for (const bad of [Buffer.from('{'), Buffer.from('{"schemaVersion":42,"fields":[]}'), Buffer.alloc(10 * 1024 * 1024 + 1)]) {
      await select(bad);
      await expect(page.locator('[aria-labelledby="backup-title"] [role="alert"]')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Bio' })).toBeVisible();
    }
    await select(Buffer.from('{"schemaVersion":1,"fields":[]}'));
    await page.getByRole('radio', { name: /replace all/i }).check();
    await page.getByRole('button', { name: 'Confirm replacement' }).click();
    await expect(page.getByText('Nothing saved yet')).toBeVisible();
  } finally {
    await context.close();
    await rm(source, { recursive: true, force: true });
    await rm(target, { recursive: true, force: true });
  }
});
