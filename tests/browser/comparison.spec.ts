import { resolve } from 'node:path';
import { button, confirmFields, demoPacket, download, expect, fits, test } from './session';

async function readPdf(bytes: Buffer) {
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: Uint8Array.from(bytes),
    standardFontDataUrl: resolve('node_modules/pdfjs-dist/standard_fonts') + '/',
  });
  try {
    const pdf = await task.promise;
    expect(pdf.numPages).toBe(1);
    const page = await pdf.getPage(1);
    const text = (await page.getTextContent()).items
      .flatMap((item) => ('str' in item ? [item.str] : []))
      .join(' ');
    const images = (await page.getOperatorList()).fnArray.filter(
      (code) => code === OPS.paintImageXObject,
    ).length;
    expect(await page.getAnnotations()).toEqual([]);
    expect(await pdf.getAttachments()).toBeFalsy();
    return { text, images };
  } finally {
    await task.destroy();
  }
}

test('actual PDFs and manifests use the approved mode and language', async ({ app }) => {
  await demoPacket(app);
  const approve = app.locator('#packet-approval');
  const pdf = button(app, /Download evidence PDF/);
  const manifest = button(app, /Download manifest/);
  await expect(manifest).toBeDisabled();
  await expect(pdf).toBeDisabled();
  await approve.check();
  const masked = await readPdf(await download(app, /Download evidence PDF/));
  expect(masked.text).toContain('Evidence summary');
  expect(masked.text).toContain('F-REG-01');
  expect(masked.text).not.toMatch(/ZZ00CJ|DEMO-MH/);
  const json = (await download(app, /Download manifest/)).toString();
  expect(json).not.toMatch(/ZZ00CJ|DEMO-MH/);
  const data = JSON.parse(json);
  expect(data).toMatchObject({
    mode: 'redacted_share',
    synthetic: true,
    privacy: { originalUploadsIncluded: false, upstreamTransmission: 'none' },
  });
  expect(data.claims).toHaveLength(2);
  await button(app, /Copy masked brief/).click();
  await expect(app.locator('textarea[readonly]')).toHaveValue(/F-REG-01|ZZ••••/);
  await app.getByRole('tab', { name: 'Masked IDs' }).press('ArrowRight');
  await expect(approve).not.toBeChecked();
  await expect(app.locator('textarea[readonly]')).toHaveCount(0);
  await expect(pdf).toBeDisabled();
  await approve.check();
  const full = await readPdf(await download(app, /Download evidence PDF/));
  expect(full.text).toContain('ZZ00CJ0007');
  expect(full.text).toContain('DEMO-MH-260812-1001');
  await button(app, /Switch to Hindi/).click();
  await expect(approve).not.toBeChecked();
  await approve.check();
  const hindi = await readPdf(await download(app, /PDF डाउनलोड/));
  expect(hindi.images).toBeGreaterThan(8);
  const hindiData = JSON.parse((await download(app, /manifest.json/)).toString());
  expect(hindiData).toMatchObject({ language: 'hi', mode: 'redacted_share' });
  expect(hindiData.claims[0].neutralStatementHindi).toMatch(/\p{Script=Devanagari}/u);
});

test('Back, edit and Forward cannot restore stale export approval', async ({ app }) => {
  await demoPacket(app);
  await app.locator('#packet-approval').check();
  await app.goBack();
  await app.goBack();
  const edited = app.locator('#fact-recordPlate');
  await edited.fill('ZZ00CJ0999');
  await expect(edited).toHaveValue('ZZ00CJ0999');
  await expect(edited).toBeFocused();
  await app.goForward();
  await app.goForward();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('Check each value');
  await expect(button(app, /Download manifest|Run the comparison/)).toHaveCount(0);
  await expect(app.locator('#fact-recordPlate')).toHaveValue('ZZ00CJ0999');
  await expect(app.locator('#fact-recordPlate')).toBeVisible();
  await button(app, /Next unchecked field/).click();
  await expect(app.locator('#fact-recordPlate')).toBeFocused();
  await button(app, /Challan Jaanch home/).click();
  await app.goBack();
  await expect(button(app, /Try the demo/)).toBeVisible();
  await expect(app.locator('#fact-recordPlate')).toHaveCount(0);
});

test('the plate view never infers agreement or rewrites a source from an edit', async ({ app }) => {
  await app.setViewportSize({ width: 375, height: 812 });
  await button(app, /Try the demo/).click();
  await app.getByText(/View sources, plate/).click();
  await app.getByRole('tab', { name: 'Plate digits' }).click();
  const details = app.locator('aside[aria-live]');
  await expect(details).toContainText('Position 10');
  await expect(details.locator('dd')).toHaveText(['1', '7', '1']);
  await app.locator('#fact-recordPlate').fill('ZZ00CJ0008');
  await expect(details.locator('dd')).toHaveText(['8', '7', '1']);
  await app.locator('#fact-photoPlate').fill('ZZ00CJ000');
  await expect(details).toContainText('A character is missing');
  await fits(app);
  await app.getByRole('tab', { name: 'Sources' }).click();
  await button(app, /Source 1.*Challan record/).click();
  const dialog = app.getByRole('dialog');
  await expect(dialog).toContainText('ZZ00CJ0001');
  await app.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await app.locator('#fact-photoPlate').fill('ZZ00CJ0007');
  await confirmFields(app);
  await expect(app.getByRole('heading', { level: 1 })).toContainText('disagree');
  await expect(button(app, /Build the packet/)).toHaveCount(0);
});

test('ambiguous evidence cannot be exported and a separate duplicate case can', async ({ app }) => {
  await button(app, /image is too unclear/).click();
  await confirmFields(app);
  await expect(app.getByText('Unable to assess', { exact: true })).toBeVisible();
  await expect(button(app, /Build the packet/)).toHaveCount(0);
  await button(app, /Challan Jaanch home/).click();
  await button(app, /One capture appears twice/).click();
  await confirmFields(app, 6);
  await button(app, /Build the packet/).click();
  await app.locator('#packet-approval').check();
  const data = JSON.parse((await download(app, /Download manifest/)).toString());
  expect(data.claims).toHaveLength(1);
  expect(data.claims[0].findingRule).toBe('EXACT_DUPLICATE_EVENT');
  expect(data.claims[0].evidenceAnchorIds).toHaveLength(6);
});

test('different capture IDs explain why a repeat is unconfirmed and an edit can resolve it', async ({
  app,
}) => {
  await button(app, /One capture appears twice/).click();
  const field = app.locator('#fact-captureB');
  const original = await app.locator('#fact-captureA').inputValue();
  await field.fill('SAMPLE-OTHER-823');
  await confirmFields(app, 6);
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('The capture IDs differ.');
  await expect(app.locator('.result-status')).toContainText('Repeated capture not established');
  await expect(button(app, /Build the packet/)).toHaveCount(0);
  await button(app, /Switch to Hindi/).click();
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('दोनों कैप्चर आईडी अलग हैं।');
  await expect(app.locator('.result-status')).toContainText('एक ही कैप्चर की पुष्टि नहीं हुई');
  await button(app, /भरे हुए विवरण जाँचें/).click();
  await expect(field).toHaveValue('SAMPLE-OTHER-823');
  await field.fill(original);
  await button(app, /Switch to English/).click();
  await expect(app.locator('article.fact .confirmed')).toHaveCount(5);
  await confirmFields(app, 1);
  await expect(app.locator('.result-status')).toContainText('Matching capture details');
  await expect(app.locator('.routes')).toContainText('Describe what the records show');
  await button(app, /Build the packet/).click();
  await button(app, /Switch to Hindi/).click();
  await expect(app.locator('.routes')).toContainText('रिकॉर्ड में जो दिखता है');
  await expect(app.locator('.routes')).not.toContainText('मिला अंतर');
  await expect(app.locator('#packet-approval')).not.toBeChecked();
});

test('an explicit source link focuses its field without taking focus back from a later edit', async ({
  app,
}) => {
  await app.setViewportSize({ width: 390, height: 810 });
  await button(app, /Try the demo/).click();
  await confirmFields(app);
  const sources = app.locator('.source-links').first();
  await sources.locator('summary').click();
  await sources.getByRole('button', { name: 'Plate visible in photograph' }).click();
  const photo = app.locator('#fact-photoPlate');
  await expect(photo).toBeFocused();
  await expect(photo).toBeInViewport({ ratio: 1 });
  const record = app.locator('#fact-recordPlate');
  await record.fill('ZZ00CJ0073');
  await expect(record).toBeFocused();
  await expect(record).toHaveValue('ZZ00CJ0073');
  await expect(app.locator('.compare-bar')).toContainText('4/5');
  await app.goBack();
  await expect(button(app, /Build the packet/)).toHaveCount(0);
  await expect(app.locator('#fact-recordPlate')).toHaveValue('ZZ00CJ0073');
});
