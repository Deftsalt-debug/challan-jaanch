import { button, expect, fits, test } from './session';

test('a dropped help download leaves an edited case and its checked readings in place', async ({ app }) => {
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  const first = app.locator('#fact-recordPlate');
  await first.fill('ZZ01AA0055');
  const row = app.locator('article.fact').filter({ has: first });
  await row.getByRole('button', { name: 'Yes, clear' }).click();
  await row.getByRole('button', { name: 'Confirm this value' }).click();
  let interrupted = 0;
  await app.route(/\.js(?:\?.*)?$/, (route) => {
    interrupted += 1;
    return route.abort('internetdisconnected');
  });
  const trigger = button(app, /How it works/);
  await trigger.click();
  const reload = app.getByRole('dialog');
  await expect(reload.getByText(/couldn’t load/)).toBeVisible();
  await reload.getByRole('button', { name: 'Try again' }).click();
  await expect(reload.getByText(/browser may need a page reload/)).toBeVisible();
  await reload.getByRole('button', { name: 'Keep working' }).click();
  await expect(reload).toHaveCount(0);
  await expect(first).toHaveValue('ZZ01AA0055');
  await expect(row.getByRole('button', { name: 'Undo confirmation' })).toBeVisible();
  await expect(app.locator('.compare-bar')).toContainText('1/5');
  expect(interrupted).toBeGreaterThan(0);
});

test('known loss of connectivity keeps optional downloads retryable in both languages', async ({ app }) => {
  const connectivity = (online: boolean) =>
    app.evaluate((value) => {
      Object.defineProperty(navigator, 'onLine', { value, configurable: true });
      window.dispatchEvent(new Event(value ? 'online' : 'offline'));
    }, online);
  await connectivity(false);
  await button(app, /Payment help/)
    .first()
    .click();
  await expect(app.locator('main h1')).toHaveText('This tool couldn’t load');
  await button(app, /Switch to Hindi/).click();
  await expect(app.locator('main h1')).toContainText('लोड नहीं हो सकी');
  await connectivity(true);
  await button(app, /फिर कोशिश करें/).click();
  await expect(app.locator('#payment-portal')).toBeVisible();
  await expect(app.locator('main')).toBeFocused();
  await connectivity(false);
  await button(app, /Switch to English/).click();
  await button(app, /How it works/).click();
  const dialog = app.getByRole('dialog');
  await expect(dialog.getByText(/couldn’t load/)).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await connectivity(true);
  await button(app, /How it works/).click();
  await expect(dialog.getByRole('button', { name: 'Listen' })).toBeVisible();
});

test('text enlarged to 150% and 200% keeps the step list and demo registrations within the viewport', async ({
  app,
}) => {
  await button(app, /Try the demo/).click();
  await expect(app.locator('#fact-recordPlate')).toHaveValue('ZZ00CJ0001');
  for (const size of ['150%', '200%']) {
    await app.evaluate((value) => {
      document.documentElement.style.fontSize = value;
    }, size);
    for (const width of [320, 375, 913, 1105]) {
      await app.setViewportSize({ width, height: 800 });
      for (const language of ['en', 'hi']) {
        if ((await app.locator('html').getAttribute('lang'))?.startsWith(language) !== true)
          await button(app, /Switch to English|Switch to Hindi/).click();
        await expect(app.locator('html')).toHaveAttribute('lang', new RegExp('^' + language));
        await fits(app);
        const overflow = await app
          .locator('.case-progress, .entry input.mono')
          .evaluateAll((nodes) => nodes.map((n) => n.scrollWidth - n.clientWidth).filter((n) => n > 2));
        expect(overflow).toEqual([]);
        await expect(app.locator('.case-progress li')).toHaveCount(4);
      }
    }
  }
});

test('a slow help tool can be dismissed without a late dialog stealing the draft', async ({ app }) => {
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  const first = app.locator('#fact-recordPlate');
  await first.fill('ZZ01AA0055');
  let permit: () => void = () => {};
  const wait = new Promise<void>((resolve) => {
    permit = resolve;
  });
  const pending = /\.js(?:\?.*)?$/;
  await app.route(pending, async (route) => {
    await wait;
    await route.continue();
  });
  const help = button(app, /How it works/);
  const dialog = app.getByRole('dialog');
  try {
    await help.press('Enter');
    await expect(dialog.getByRole('heading')).toHaveText('Opening tool…');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await app.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(help).toBeFocused();
    await first.fill('ZZ01AA0056');
  } finally {
    permit();
  }
  await app.unroute(pending);
  await button(app, /Payment help/)
    .first()
    .click();
  await expect(app.locator('#payment-portal')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await app.goBack();
  await expect(first).toHaveValue('ZZ01AA0056');
  await help.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Listen' })).toBeVisible();
});
