import { button, demoPacket, expect, fits, test } from './session';

test('both actions fit 320 px, help restores focus and preferences survive a failed write', async ({
  app,
}) => {
  await app.evaluate(() => {
    localStorage.setItem('challan-jaanch:language', 'en');
    localStorage.setItem('challan-jaanch:theme', 'light');
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  for (const width of [320, 375, 810, 1440]) {
    await app.setViewportSize({ width, height: width === 320 ? 640 : 860 });
    await expect(button(app, /Check my challan/)).toBeInViewport({ ratio: 1 });
    await expect(button(app, /Check a message/)).toBeInViewport({ ratio: 1 });
    await fits(app);
  }
  await app.setViewportSize({ width: 320, height: 640 });
  const help = button(app, /How it works/);
  await help.press('Enter');
  const dialog = app.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Listen' })).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(help).toBeFocused();
  await expect(app.locator('.stage-transition')).toHaveCSS('animation-name', 'none');
  await app.getByRole('radio', { name: 'Dark' }).click();
  await expect(app.locator('html')).toHaveAttribute('data-theme', 'dark');
  await button(app, /Switch to Hindi/).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await button(app, /मेरा चालान जाँचें/).click();
  await expect(app.getByRole('heading', { level: 1 })).toContainText('रिकॉर्ड');
  await fits(app);
  await button(app, /Switch to English/).click();
  await app.getByRole('radio', { name: /photo shows/ }).press('ArrowRight');
  await expect(app.getByRole('radio', { name: /Two challans/ })).toHaveAttribute('aria-checked', 'true');
});

test('suspicious text remains inert, does not persist and can be cleared after a reported loss', async ({
  app,
}) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await button(app, /Check a message/).click();
  const destinations: string[] = [];
  app.on('request', (request) => {
    if (request.method() === 'POST' || new URL(request.url()).pathname.includes('/api/'))
      destinations.push(request.method());
  });
  const message = app.locator('#scam-message');
  await message.fill('Pay now. Install a fake APK: https://challan.invalid/private-guid?case=test-001');
  await expect(app.getByText('High risk', { exact: true })).toBeVisible();
  await expect(app.locator('code').filter({ hasText: 'challan.invalid' })).toHaveText('challan.invalid');
  await expect(app.locator('a[href*="challan.invalid"]')).toHaveCount(0);
  await button(app, /View warning signs/).click();
  await expect(app.locator('#message-result')).toBeFocused();
  await app.getByRole('checkbox', { name: 'Sent money' }).check();
  await expect(app.getByRole('link', { name: 'Call 1930 now' })).toHaveAttribute('href', 'tel:1930');
  await button(app, /Copy report-ready/).click();
  const report = app.locator('textarea[readonly]');
  await expect(report).toHaveValue(/challan\[\.\]invalid/);
  await expect(report).not.toHaveValue(/private-guid|test-001/);
  await fits(app);
  await button(app, /Clear this check/).click();
  await expect(message).toHaveValue('');
  await expect(report).toHaveCount(0);
  await expect(app.locator('a[href="tel:1930"]')).toHaveCount(0);
  expect(
    await app.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state])),
  ).not.toContain('private-guid');
  expect(destinations).toEqual([]);
});

test('payment follow-up offers a local checklist, resets stale copy and links to the selected provider', async ({
  app,
}) => {
  await app.getByText(/Already paid/).click();
  await app.getByLabel('Where did you pay?').selectOption('court');
  const issue = app.getByLabel('What do you see now?');
  await issue.selectOption('receipt');
  await expect(app.getByRole('link', { name: /Open Virtual Courts/ })).toHaveAttribute(
    'href',
    'https://vcourts.gov.in/virtualcourt/',
  );
  await button(app, /Copy follow-up/).click();
  const field = app.getByLabel('Payment follow-up checklist');
  await expect(field).toHaveValue(/Reprint/);
  await issue.selectOption('twice');
  await expect(field).toHaveCount(0);
  await app.setViewportSize({ width: 320, height: 640 });
  await fits(app);
});

test('the checker returns to the correct screen without restoring packet approval', async ({ app }) => {
  await app.setViewportSize({ width: 375, height: 812 });
  await demoPacket(app);
  const checkbox = app.locator('#packet-approval');
  await button(app, /Jump to download/).click();
  await expect(checkbox).toBeFocused();
  await expect(checkbox).toBeInViewport({ ratio: 1 });
  await checkbox.check();
  await button(app, /Scam check/).click();
  await app.locator('#scam-message').fill('SAMPLE');
  await button(app, /Clear and leave/).click();
  await expect(checkbox).not.toBeChecked();
  await expect(button(app, /Download manifest/)).toBeDisabled();
  await app.goForward();
  await expect(app.locator('#scam-message')).toHaveValue('');
  await app.reload();
  await expect(button(app, /Check my challan/)).toBeVisible();
  await app.goBack();
  await expect(button(app, /Download manifest/)).toHaveCount(0);
});

test('the built Worker serves the manifest, real icons, licences and document protection headers', async ({
  app,
}) => {
  const html = await app.request.get('/');
  expect(html.headers()['x-content-type-options']).toBe('nosniff');
  expect(html.headers()['x-frame-options']).toBe('DENY');
  const href = await app.locator('link[rel="manifest"]').first().getAttribute('href');
  expect(href).toBe('/manifest.webmanifest');
  const response = await app.request.get(href!);
  expect(response.status()).toBe(200);
  const manifest = await response.json();
  expect(manifest.short_name).toBe('Challan Jaanch');
  const icon = await app.request.get(manifest.icons[0].src);
  expect(icon.headers()['content-type']).toContain('image/png');
  const licences = await app.request.get('/font-licenses.txt');
  expect(await licences.text()).toMatch(/SIL OPEN FONT LICENSE/i);
});

test('a missing address has an accessible Hindi recovery path with no restored case', async ({ app }) => {
  await button(app, /Switch to Hindi/).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'hi-IN');
  const response = await app.goto('/missing-example');
  expect(response?.status()).toBe(404);
  await expect(app.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await expect(app.getByRole('heading', { name: /इस पते पर कोई केस नहीं/ })).toBeVisible();
  await app.getByRole('link', { name: /चालान जाँच पर लौटें/ }).click();
  await expect(app.locator('.road')).toBeVisible();
  await expect(app.locator('.draft-banner')).toHaveCount(0);
  await fits(app);
});
