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
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }),
    );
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
  const remaining = button(page, /Confirm this value|Confirm as unclear/);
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
  if (await page.getByRole('tab', { name: /^(Masked IDs|छिपे नंबर)$/, selected: true }).count()) {
    expect(file.suggestedFilename()).toMatch(
      /^challan-jaanch-redacted-(evidence-summary\.pdf|manifest\.json)$/,
    );
  }
  return readFile(await file.path());
}

export async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => null));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  const clipped = await page.evaluate(() =>
    Array.from(document.querySelectorAll('dialog[open], input[type="date"], input[type="time"]'))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        if (el instanceof HTMLDialogElement) return el.scrollWidth - el.clientWidth > 1;
        const parent = el.parentElement!;
        const right =
          parent.getBoundingClientRect().right - parseFloat(getComputedStyle(parent).paddingRight);
        return rect.right > Math.min(innerWidth, right) + 1;
      })
      .map((el) => el.id || el.tagName),
  );
  expect(clipped).toEqual([]);
}
