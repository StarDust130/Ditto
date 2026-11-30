import { test, expect, chromium } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

test('manage and persist saved information', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'ditto-profile-'));
  const extension = resolve('.output/chrome-mv3');
  const launch = () => chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  let context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/options.html`);
    await expect(page.getByText('Nothing saved yet')).toBeVisible();
    async function add(label: string, value: string, kind = 'text') {
      await page.getByRole('button', { name: 'Add field' }).click();
      await page.getByLabel('Label', { exact: true }).fill(label);
      await page.getByLabel('Type', { exact: true }).selectOption(kind);
      await page.getByLabel('Value', { exact: true }).fill(value);
      await page.getByRole('button', { name: 'Save field' }).click();
      await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Add field' }).click();
    await page.getByRole('button', { name: 'Save field' }).click();
    await expect(page.getByRole('alert')).toContainText('Label');
    await page.getByLabel('Label', { exact: true }).fill('Invalid email');
    await page.getByLabel('Type', { exact: true }).selectOption('email');
    await page.getByLabel('Value', { exact: true }).fill('bad');
    await page.getByRole('button', { name: 'Save field' }).click();
    await expect(page.getByRole('alert')).toContainText('valid email');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await add('Name', 'Test Person');
    await add('Email', 'test@example.com', 'email');
    await page.getByRole('button', { name: 'Add field' }).click();
    await page.getByLabel('Label', { exact: true }).fill('Other');
    await page.getByLabel('Value', { exact: true }).fill('Value');
    await page.getByLabel(/Aliases/).fill('NAME');
    await page.getByRole('button', { name: 'Save field' }).click();
    await expect(page.getByRole('alert')).toContainText('must be unique');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await add('GitHub', 'https://example.com', 'url');
    await add('Answer', 'First line\nSecond line', 'textarea');
    await page.getByRole('button', { name: 'Edit Name' }).click();
    await page.getByLabel('Value', { exact: true }).fill('Another Person');
    await page.getByLabel(/Aliases/).fill('Your name');
    await page.getByRole('button', { name: 'Save field' }).click();
    await expect(page.getByText('Another Person')).toBeVisible();
    await page.getByRole('button', { name: 'Delete GitHub' }).click();
    await page.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(page.getByRole('heading', { name: 'GitHub' })).toHaveCount(0);
    await page.getByLabel('Search by label').fill('eMaIL');
    await expect(page.getByRole('heading', { name: 'Name', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Email', exact: true })).toBeVisible();
    await page.getByLabel('Search by label').clear();
    await context.close();
    context = await launch();
    const reopened = await context.newPage();
    await reopened.goto(`chrome-extension://${id}/options.html`);
    await expect(reopened.getByText('Another Person')).toBeVisible();
    await expect(reopened.getByText('First line Second line')).toBeVisible();
    await expect(reopened.getByRole('heading', { name: 'GitHub' })).toHaveCount(0);
  } finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
});
