import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { button, expect, download, fits, test } from './session';

const buffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const image = { name: 'fictional-owner-001.png', mimeType: 'image/png', buffer };
const vehicle = { ...image, name: 'fictional-vehicle-002.png' };
const first = (app: Page) => app.locator('input[type="file"]').first();
const readFiles = (app: Page) => button(app, /Extract observable fields/);
async function selectBoth(app: Page) {
  await button(app, /Check my challan/).click();
  await first(app).setInputFiles(image);
  await app.locator('input[type="file"]').nth(1).setInputFiles(vehicle);
  await app.getByText('Read the files with AI', { exact: false }).first().click();
}
const extraction = {
  challanNumber: 'DEMO-2026-0192837',
  issueDate: '2026-04-20',
  recordPlate: 'ZZ00CJ0001',
  photoPlate: 'ZZ00CJ0007',
  rcPlate: 'ZZ00CJ0001',
  photoFamily: 'Two-wheeler',
  rcFamily: 'Passenger car',
  occurredAt: null,
  location: null,
  offence: null,
  amount: null,
  notes: [],
};

test('keyless Worker refuses uploads and the UI never posts selected files', async ({ app }) => {
  const capabilities = await app.request.get('/api/analyze');
  expect(capabilities.status()).toBe(200);
  expect(await capabilities.json()).toEqual({ configured: false });
  expect(capabilities.headers()['cache-control']).toContain('no-store');
  const refusal = await app.request.post('/api/analyze', { data: { consent: false } });
  expect(refusal.status()).toBe(503);
  expect(await refusal.json()).toMatchObject({ upstreamAttempted: false });
  const methods: string[] = [];
  app.on('request', (request) => {
    if (request.url().endsWith('/api/analyze')) methods.push(request.method());
  });
  await selectBoth(app);
  const consent = app.getByRole('checkbox');
  await expect(readFiles(app)).toBeDisabled();
  await consent.check();
  await first(app).setInputFiles({ ...image, name: 'new.png' });
  await expect(consent).not.toBeChecked();
  await consent.check();
  await readFiles(app).click();
  await expect(app.getByText(/No selected files left this browser/)).toBeVisible();
  expect(methods).toEqual(['GET']);
  await expect(app.locator('#fact-recordPlate')).toHaveValue('');
  await app.goBack();
  await expect(app.getByText('Which records do you have?')).toBeVisible();
  await expect(app.locator('#ai-consent-note input')).not.toBeChecked();
});

test('only consented generic document names go to a stub and every extracted value needs review', async ({
  app,
}) => {
  const posts: string[] = [];
  await app.route('**/api/analyze', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { configured: true } });
    posts.push(route.request().postData() || '');
    return route.fulfill({ json: { extraction } });
  });
  await selectBoth(app);
  await app.getByRole('checkbox').check();
  await readFiles(app).click();
  await expect(app.locator('#fact-recordPlate')).toHaveValue(extraction.recordPlate);
  expect(posts).toHaveLength(1);
  expect(posts[0]).not.toContain('fictional-');
  expect(JSON.parse(posts[0])).toMatchObject({
    consent: true,
    documents: [{ name: 'challan.png' }, { name: 'vehicle.png' }],
  });
  await expect(button(app, /Confirm this value/).first()).toBeDisabled();
  for (const row of await app.locator('article').all()) {
    await row.getByRole('button', { name: 'Yes, clear' }).click();
    await row.getByRole('button', { name: 'Confirm this value' }).click();
  }
  await button(app, /Run the comparison/).click();
  await button(app, /Build the packet/).click();
  const approval = app.locator('#packet-approval');
  await approval.check();
  const masked = (await download(app, /Download manifest/)).toString();
  expect(masked).not.toMatch(/fictional-|ZZ00CJ/);
  expect(JSON.parse(masked).files[0]).toMatchObject({
    sha256: null,
    integrity: 'omitted_for_privacy',
    path: 'challan.png',
  });
  await app.getByRole('tab', { name: 'Full details' }).click();
  await expect(approval).not.toBeChecked();
  await approval.check();
  const full = JSON.parse((await download(app, /Download manifest/)).toString());
  expect(full.files[0]).toMatchObject({
    path: image.name,
    included: false,
    sha256: createHash('sha256').update(buffer).digest('hex'),
  });
  expect(full.privacy.upstreamTransmission).toContain('selected_files_sent_to_OpenAI');
  expect(await app.evaluate(() => JSON.stringify([history.state, localStorage, sessionStorage]))).not.toMatch(
    /fictional-|ZZ00CJ/,
  );
});

test('manual files stay local and changing the comparison never repurposes the second record', async ({
  app,
}) => {
  const reads: string[] = [];
  app.on('request', (r) => {
    if (r.url().includes('/api/analyze')) reads.push(r.method());
  });
  await selectBoth(app);
  await app.getByRole('checkbox').check();
  await app.getByRole('radio', { name: /Two challans/ }).click();
  await button(app, /Keep working/).click();
  await expect(app.getByText(/fictional-vehicle-002/)).toBeVisible();
  await app.getByRole('radio', { name: /Two challans/ }).click();
  await button(app, /Replace details/).click();
  await expect(app.getByText(/fictional-vehicle-002/)).toHaveCount(0);
  await expect(app.getByRole('checkbox')).toBeDisabled();
  await expect(readFiles(app)).toBeDisabled();
  await button(app, /Enter fields myself/).click();
  await app.locator('#fact-challanA').fill('NOTICE-TEST-17');
  await app.goBack();
  await button(app, /Remove.*First challan/).click();
  await app.keyboard.press('Escape');
  await button(app, /Enter fields myself/).click();
  await expect(app.locator('#fact-challanA')).toHaveValue('NOTICE-TEST-17');
  await button(app, /Delete this case/).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete case' }).click();
  await app.goBack();
  await expect(button(app, /Resume case/)).toHaveCount(0);
  await expect(button(app, /Try the demo/)).toBeVisible();
  expect(reads).toEqual([]);
});

test('cancel during capacity check prevents any upload or late navigation', async ({ app }) => {
  let resolve!: () => void;
  const resume = new Promise<void>((done) => {
    resolve = done;
  });
  let posts = 0;
  await app.route('**/api/analyze', async (route) => {
    if (route.request().method() === 'POST') posts++;
    await resume;
    await route.fulfill({ json: { configured: true } });
  });
  await selectBoth(app);
  await app.getByRole('checkbox').check();
  const waiting = app.waitForRequest('**/api/analyze');
  await readFiles(app).click();
  const request = await waiting;
  expect(request.method()).toBe('GET');
  const abandoned = app.waitForEvent('requestfailed', (other) => other === request);
  await app.goBack();
  resolve();
  await abandoned;
  await expect(button(app, /Enter fields myself/)).toBeVisible();
  await button(app, /Enter fields myself/).click();
  await expect(app.getByText(/No files were sent/)).toBeVisible();
  expect(posts).toBe(0);
});

test('invalid file bytes stop before networking and valid PDF previews stay inert', async ({ app }) => {
  const reads: string[] = [];
  app.on('request', (r) => {
    if (r.url().includes('/api/analyze')) reads.push(r.method());
  });
  await selectBoth(app);
  await first(app).setInputFiles({ ...image, buffer: Buffer.from('text') });
  await app.getByRole('checkbox').check();
  await readFiles(app).click();
  await expect(app.getByRole('alert').filter({ hasText: /could not be read/ })).toBeVisible();
  await first(app).setInputFiles({
    name: 'local-demo.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n%%EOF'),
  });
  await button(app, /Enter fields myself/).click();
  await app.getByText(/View sources, plate/).click();
  await expect(app.getByText('PDF selected').first()).toBeVisible();
  await expect(app.locator('object,embed,iframe')).toHaveCount(0);
  const preview = app.getByRole('img', { name: 'Selected file preview' }).first();
  await expect(preview).toHaveAttribute('src', /^blob:/);
  expect(
    await preview.evaluate(async (el) => {
      await (el as HTMLImageElement).decode();
      return (el as HTMLImageElement).naturalWidth;
    }),
  ).toBe(1);
  await app.setViewportSize({ width: 320, height: 640 });
  await fits(app);
  expect(reads).toEqual([]);
});
