import { test as base, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export { expect };
export const test = base.extend<{ app: Page }>({
  app: async ({ page, baseURL }, run) => {
    const violations: string[] = [];
    page.on('pageerror', (error) => violations.push(error.message));
    await page.route('**/*', (route) => {
      const request = new URL(route.request().url());
      if (request.origin === baseURL) return route.continue();
      violations.push(request.origin);
      return route.abort();
    });
    // Exercise the fallback path without touching a system clipboard.
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.goto('/');
    await page.waitForFunction(() => Boolean(window.history.state?.challan));
    await run(page);
    expect(violations).toEqual([]);
  },
});

export function button(page: Page, name: RegExp) {
  return page.getByRole('button', { name });
}

export async function confirmFields(page: Page, count = 5) {
  const remaining = button(page, /Confirm this value/);
  for (let i = 0; i < count; i++) await remaining.first().click();
  await button(page, /Run the comparison/).click();
}

export async function demoPacket(page: Page) {
  await button(page, /Try the demo/).click();
  await confirmFields(page);
  await button(page, /Build the packet/).click();
  await expect(page.locator('#packet-approval')).not.toBeChecked();
}

export async function download(page: Page, name: RegExp) {
  const pending = page.waitForEvent('download');
  await button(page, name).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile(await file.path());
}

export async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => null));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
}
