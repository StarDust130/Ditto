import { test, expect, chromium } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

test('extension navigation and appearance persist across pages and restart', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'ditto-test-'));
  const extension = resolve('.output/chrome-mv3');
  const launch = () => chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  let context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    const optionsPromise = context.waitForEvent('page');
    await popup.getByRole('button', { name: /my information/i }).click();
    const options = await optionsPromise;
    await expect(options.getByRole('heading', { name: 'My Information' })).toBeVisible();
    await expect(options.getByText('Nothing saved yet')).toBeVisible();
    await expect(popup.getByRole('group', { name: 'Appearance' })).toHaveCount(0);
    await options.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(options.locator('html')).toHaveAttribute('data-theme', 'dark');
    await options.getByRole('button', { name: 'Light', exact: true }).click();
    await expect(options.locator('html')).toHaveAttribute('data-theme', 'light');
    await context.close();
    context = await launch();
    const reopened = await context.newPage();
    await reopened.goto(`chrome-extension://${id}/popup.html`);
    await reopened.emulateMedia({ colorScheme: 'dark' });
    await expect(reopened.locator('body')).toHaveCSS('background-color', 'rgb(23, 24, 25)');
    await reopened.emulateMedia({ colorScheme: 'light' });
    await expect(reopened.locator('body')).toHaveCSS('background-color', 'rgb(247, 247, 245)');
    await reopened.goto(`chrome-extension://${id}/options.html`);
    await expect(reopened.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await reopened.getByRole('button', { name: 'Auto', exact: true }).click();
    await reopened.emulateMedia({ colorScheme: 'dark' });
    await expect(reopened.locator('body')).toHaveCSS('background-color', 'rgb(23, 24, 25)');
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
