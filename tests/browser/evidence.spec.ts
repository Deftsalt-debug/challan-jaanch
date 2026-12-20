import { type Page } from '@playwright/test';
import { button, demoPacket, download, expect, fits, test } from './session';

const values = {
  recordPlate: 'ZZ01AA0055',
  photoPlate: 'ZZ01AC0055',
  rcPlate: 'ZZ01AA0055',
  photoFamily: 'Two-wheeler',
  rcFamily: 'Passenger car',
};
async function accept(app: Page, key: string, value: string | null) {
  const field = app.locator('#fact-' + key);
  if (key.endsWith('Family') && value) await field.selectOption(value);
  else if (value) await field.fill(value);
  const row = app.locator('article.fact').filter({ has: field });
  await row.getByRole('button', { name: value === null ? 'Unclear or missing' : 'Yes, clear' }).click();
  await row
    .getByRole('button', { name: value === null ? 'Confirm as unclear' : 'Confirm this value' })
    .click();
}
async function reviewFive(app: Page, photo: string | null = values.photoPlate) {
  for (const [key, value] of Object.entries({ ...values, photoPlate: photo })) await accept(app, key, value);
  await button(app, /Run the comparison/).click();
}
async function files(app: Page) {
  await button(app, /Check my challan/).click();
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  for (const i of [0, 1]) {
    await app
      .locator('input[type=file]')
      .nth(i)
      .setInputFiles({ name: 'sensitive-name-' + i + '.png', mimeType: 'image/png', buffer });
  }
  await app.getByText(/Read the files with AI/).click();
}

test('missing and fragmentary real photo readings produce a useful refusal without invented facts', async ({
  app,
}) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  const field = app.locator('#fact-photoPlate');
  const row = app.locator('article.fact').filter({ has: field });
  await field.fill('7');
  await row.getByRole('button', { name: 'Yes, clear' }).click();
  await expect(row.locator('.field-error')).toBeVisible();
  await expect(row.getByRole('button', { name: 'Confirm this value' })).toBeDisabled();
  await field.fill('Q'.repeat(16384));
  await expect(row.locator('.field-error')).toBeVisible();
  await expect(app.locator('.plate-list mark')).toHaveCount(0);
  await field.clear();
  await reviewFive(app, null);
  await expect(app.getByText('Unable to assess', { exact: true })).toBeVisible();
  await expect(button(app, /Build the packet/)).toHaveCount(0);
  await expect(app.locator('.routes')).toBeVisible();
  await fits(app);
  await button(app, /Edit confirmed facts/).click();
  await expect(field).toHaveValue('');
  await expect(row.getByRole('button', { name: 'Unclear or missing' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await accept(app, 'photoPlate', values.photoPlate);
  await button(app, /Run the comparison/).click();
  await expect(button(app, /Build the packet/)).toBeVisible();
});

test('masked preview, copy, manifest and short editable note stay in sync, including colliding partial IDs', async ({
  app,
}) => {
  await app.setViewportSize({ width: 375, height: 780 });
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  await app.locator('.notice-box summary').click();
  await app.locator('#notice-date').fill('2026-03-08');
  await app.locator('#notice-number').fill('FICTIONAL-00342015');
  await button(app, /Confirm notice details/).click();
  await reviewFive(app);
  await button(app, /Build the packet/).click();
  const approval = app.locator('#packet-approval');
  const note = app.locator('#portal-text');
  const preview = app.locator('.packet-preview');
  await expect(note).toHaveCount(0);
  await expect(preview).toContainText('position 6');
  await expect(preview).not.toContainText(/ZZ01|FICTIONAL-|Mar 2026/);
  await approval.check();
  await expect(note).toHaveValue(/position 6/);
  await expect(note).not.toHaveValue(/ZZ01|FICTIONAL-|2026/);
  const redacted = (await download(app, /Download manifest/)).toString();
  expect(redacted).not.toMatch(/ZZ01|FICTIONAL-|2026-03-08|CJ-LOCAL|sourceFacts/);
  expect(JSON.parse(redacted).privacy.upstreamTransmission).toBe('none');
  await note.fill('Private draft A');
  await button(app, /Copy grievance note/).click();
  await expect(app.getByLabel('Grievance note to copy')).toHaveValue('Private draft A');
  await note.fill('B'.repeat(512));
  expect((await note.inputValue()).length).toBe(500);
  await expect(app.locator('#note-count')).toContainText('500/500');
  await expect(app.locator('textarea[readonly]')).toHaveCount(0);
  await button(app, /Restore draft/).click();
  await expect(note).toHaveValue(/position 6/);
  await app.getByRole('tab', { name: 'Full details' }).click();
  await expect(approval).not.toBeChecked();
  await expect(note).toHaveCount(0);
  await expect(preview).toContainText(values.photoPlate);
  await approval.check();
  await expect(note).toHaveValue(/FICTIONAL-00342015/);
  const full = JSON.parse((await download(app, /Download manifest/)).toString());
  expect(full.issueDate).toBe('2026-03-08');
  expect(full.sourceFacts).toHaveLength(5);
  expect(full.entryMethod).toBe('manual');
  await note.fill('Private draft B');
  await approval.uncheck();
  await expect(note).toHaveCount(0);
  await approval.check();
  await expect(note).not.toHaveValue(/Private draft/);
  await button(app, /Switch to Hindi/).click();
  await expect(approval).not.toBeChecked();
  await expect(app.getByRole('tab', { name: 'छिपे नंबर' })).toHaveAttribute('aria-selected', 'true');
  await approval.check();
  await expect(note).toHaveValue(/\p{Script=Devanagari}/u);
  await fits(app);
  expect(await app.evaluate(() => JSON.stringify([history.state, localStorage, sessionStorage]))).not.toMatch(
    /ZZ01|FICTIONAL|Private draft/,
  );
});

test('manual duplicate comparison checks all event fields and cites both originals in a complete packet', async ({
  app,
}) => {
  await app.setViewportSize({ width: 390, height: 844 });
  await button(app, /Check my challan/).click();
  await app.getByRole('radio', { name: /Two challans/ }).click();
  await button(app, /Enter fields myself/).click();
  await accept(app, 'challanA', 'SAMPLE-0100023');
  await accept(app, 'challanB', 'SAMPLE-0100033');
  await accept(app, 'captureA', 'CAPTURE-92-A');
  await accept(app, 'captureB', 'CAPTURE-92-A');
  for (const letter of ['A', 'B']) {
    const key = 'event' + letter;
    const base = '#fact-' + key;
    await app.locator(base + '-time').fill('20:03:00');
    await app.locator(base + '-camera').fill('LOC-175');
    await app.locator(base + '-amount').fill(letter === 'A' ? '1,250' : '1250.00');
    const row = app.locator('article.fact').filter({ has: app.locator(base) });
    await row.getByRole('button', { name: 'Yes, clear' }).click();
    await expect(row.getByRole('button', { name: 'Confirm this value' })).toBeDisabled();
    await accept(app, key, '2026-06-14');
  }
  await button(app, /Run the comparison/).click();
  await expect(app.locator('.result-status')).toContainText('Matching capture details');
  await button(app, /Build the packet/).click();
  await app.locator('#packet-approval').check();
  const hidden = (await download(app, /Download manifest/)).toString();
  expect(hidden).not.toMatch(/2026-06-14|20:03:00|LOC-175|CAPTURE-92|SAMPLE-0100/);
  await app.getByRole('tab', { name: 'Full details' }).click();
  await app.locator('#packet-approval').check();
  const full = (await download(app, /Download manifest/)).toString();
  for (const value of [
    '2026-06-14',
    '20:03:00',
    'LOC-175',
    'CAPTURE-92-A',
    'SAMPLE-0100023',
    'SAMPLE-0100033',
  ]) {
    expect(full).toContain(value);
  }
  await button(app, /Edit facts/).click();
  await app.locator('#fact-eventB-time').fill('20:04:00');
  await accept(app, 'eventB', '2026-06-14');
  await button(app, /Run the comparison/).click();
  await expect(button(app, /Build the packet/)).toHaveCount(0);
  await expect(app.locator('.result-page')).toContainText(/times|precision/i);
  await fits(app);
});

test('cancel after dispatch preserves the upload warning through manual completion, export and delete', async ({
  app,
}) => {
  let release!: () => void;
  const resume = new Promise<void>((resolve) => {
    release = resolve;
  });
  const methods: string[] = [];
  await app.route('**/api/analyze', async (route) => {
    const method = route.request().method();
    methods.push(method);
    if (method === 'GET') return route.fulfill({ json: { configured: true } });
    await resume;
    await route.fulfill({ json: { extraction: { ...values, issueDate: null, challanNumber: null } } });
  });
  await files(app);
  await app.getByRole('checkbox').check();
  const pending = app.waitForRequest((req) => req.method() === 'POST' && req.url().endsWith('/api/analyze'));
  await button(app, /Extract observable fields/).click();
  const request = await pending;
  expect(request.postData()).not.toContain('sensitive-name-');
  const stopped = app.waitForEvent('requestfailed', (req) => req === request);
  try {
    await button(app, /Cancel reading/).click();
    await expect(app.getByText(/Files may have reached OpenAI/)).toBeVisible();
  } finally {
    release();
  }
  await stopped;
  await button(app, /Enter fields myself/).click();
  await expect(app.getByText(/Files may have reached OpenAI/)).toBeVisible();
  await expect(app.locator('#fact-recordPlate')).toHaveValue('');
  await reviewFive(app);
  await button(app, /Build the packet/).click();
  await expect(app.getByText(/Files may have reached OpenAI/)).toBeVisible();
  await app.locator('#packet-approval').check();
  const manifest = JSON.parse((await download(app, /Download manifest/)).toString());
  expect(manifest.entryMethod).toBe('manual');
  expect(manifest.privacy.upstreamTransmission).toContain('completion_unconfirmed');
  expect(methods).toEqual(['GET', 'GET', 'POST']);
  await button(app, /Delete this case/).click();
  await app.getByRole('dialog').getByRole('button', { name: 'Delete case' }).click();
  await expect(button(app, /Resume case/)).toHaveCount(0);
  await app.goBack();
  await expect(button(app, /Check my challan/)).toBeVisible();
  await expect(app.getByText(/Files may have reached OpenAI/)).toHaveCount(0);
});

test('a second availability check declining the request never posts and allows manual entry', async ({
  app,
}) => {
  const methods: string[] = [];
  await app.route('**/api/analyze', (route) => {
    methods.push(route.request().method());
    return route.fulfill({ json: { configured: methods.length === 1 } });
  });
  await files(app);
  await app.getByRole('checkbox').check();
  await button(app, /Extract observable fields/).click();
  await expect(app.getByText(/No selected files left this browser/)).toBeVisible();
  expect(methods).toEqual(['GET', 'GET']);
  await expect(app.locator('#fact-photoPlate')).toHaveValue('');
});

test('clipboard success is per approved copy, and late completion cannot reinstate approval', async ({
  app,
}) => {
  await app.evaluate(() => {
    const state = window as typeof window & { copied: string[]; release: () => void };
    state.copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (value: string) => {
          state.copied.push(value);
          return new Promise<void>((resolve) => {
            state.release = resolve;
          });
        },
      },
      configurable: true,
    });
  });
  await demoPacket(app);
  await app.locator('#packet-approval').check();
  await button(app, /Copy masked brief/).click();
  await app.getByRole('tab', { name: 'Full details' }).click();
  const recorded = await app.evaluate(() => {
    const state = window as typeof window & { copied: string[]; release: () => void };
    state.release();
    return state.copied;
  });
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).not.toMatch(/ZZ00CJ|DEMO-MH/);
  await expect(app.getByText('Copied', { exact: true })).toHaveCount(0);
  await expect(app.locator('#packet-approval')).not.toBeChecked();
  await app.locator('#packet-approval').check();
  await button(app, /Copy full brief/).click();
  await app.evaluate(() => (window as typeof window & { release: () => void }).release());
  await expect(app.getByText('Copied', { exact: true })).toBeVisible();
  expect(await app.evaluate(() => (window as typeof window & { copied: string[] }).copied[1])).toContain(
    'ZZ00CJ0007',
  );
});

test('two-notice controls identify the original, keep invalid pasted values separate and explain corrections in both languages', async ({
  app,
}) => {
  await app.setViewportSize({ width: 375, height: 800 });
  await button(app, /Check my challan/).click();
  await app.getByRole('radio', { name: /Two challans/ }).click();
  await button(app, /Enter fields myself/).click();
  const firstTime = app.locator('#fact-eventA-time');
  const secondTime = app.locator('#fact-eventB-time');
  await expect(firstTime).toHaveAccessibleDescription(/first notice.*incident/);
  await expect(secondTime).toHaveAccessibleDescription(/second notice.*four details/);
  const row = app.locator('article.fact').filter({ has: firstTime });
  const camera = app.locator('#fact-eventA-camera');
  const amount = app.locator('#fact-eventA-amount');
  const confirm = row.getByRole('button', { name: 'Confirm this value' });
  await expect(confirm).toHaveAccessibleDescription(/Capture details · first notice/);
  await app.locator('#fact-eventA').fill('2026-06-14');
  await firstTime.fill('18:07:04');
  await camera.fill('CAM-71');
  await amount.fill('500 · 400');
  await expect(camera).toHaveValue('CAM-71');
  await expect(amount).toHaveValue('500 · 400');
  await row.getByRole('button', { name: 'Yes, clear' }).click();
  await expect(amount).toHaveAccessibleDescription(/middle dot/);
  await expect(confirm).toBeDisabled();
  await button(app, /Switch to Hindi/).click();
  await expect(amount).toHaveAccessibleDescription(/पहला चालान.*बिंदु/);
  await expect(secondTime).toHaveAccessibleDescription(/दूसरा चालान/);
  await amount.fill('500');
  await expect(camera).toHaveValue('CAM-71');
  await button(app, /Switch to English/).click();
  await row.getByRole('button', { name: 'Yes, clear' }).click();
  await expect(confirm).toBeEnabled();
  await expect(amount).not.toHaveAccessibleDescription(/middle dot/);
  await fits(app);
});

test('manual records can reach a masked download without another screen request after disconnection', async ({
  app,
}) => {
  await button(app, /Check my challan/).click();
  await expect(button(app, /Enter fields myself/)).toBeVisible();
  const gap = await app
    .locator('.primary-pane .actions')
    .first()
    .evaluate((node) => parseFloat(getComputedStyle(node).marginTop));
  expect(gap).toBeGreaterThanOrEqual(16);
  const unexpected: string[] = [];
  await app.route(/^https?:/, (route) => {
    if (['script', 'xhr', 'fetch'].includes(route.request().resourceType()))
      unexpected.push(route.request().resourceType());
    return route.abort('internetdisconnected');
  });
  await app.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
  await button(app, /Enter fields myself/).click();
  await reviewFive(app);
  await button(app, /Build the packet/).click();
  await app.locator('#packet-approval').check();
  const manifest = JSON.parse((await download(app, /Download manifest/)).toString());
  expect(manifest).toMatchObject({
    synthetic: false,
    mode: 'redacted_share',
    privacy: { upstreamTransmission: 'none' },
  });
  expect(manifest.claims).toHaveLength(2);
  expect(unexpected).toEqual([]);
  await button(app, /Download evidence PDF/).click();
  await expect(app.getByText(/Could not create this file/)).toBeVisible();
  await button(app, /Copy masked brief/).click();
  await expect(app.locator('textarea[readonly]')).toHaveValue(/F-REG-01/);
  await expect(app.locator('#packet-approval')).toBeChecked();
});
