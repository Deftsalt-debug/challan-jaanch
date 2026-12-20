import { jsPDF } from 'jspdf';
import { button, confirmFields, download, expect, fits, test } from './session';

function twoPagePdf() {
  const doc = new jsPDF({ unit: 'pt', format: [250, 400] });
  doc.setFillColor('#0000ff').rect(0, 0, 250, 400, 'F');
  doc.text('SAMPLE PLATE ZZ00CJ0001', 10, 25);
  doc.link(0, 0, 250, 400, { url: 'https://challan.invalid/private-query' });
  doc.addPage();
  doc.setFillColor('#ff0000').rect(0, 0, 250, 400, 'F');
  return Buffer.from(doc.output('arraybuffer'));
}

test('a two-page PDF stays inert and renders on demand, including page changes and zoom', async ({ app }) => {
  await app.setViewportSize({ width: 375, height: 740 });
  const requests: string[] = [];
  app.on('request', (request) => requests.push(request.method() + ' ' + request.url()));
  await button(app, /Check my challan/).click();
  await app.locator('input[type=file]').first().setInputFiles({
    name: 'fictional-hidden-name.pdf',
    mimeType: 'application/pdf',
    buffer: twoPagePdf(),
  });
  await button(app, /Enter fields myself/).click();
  await app.getByText(/View sources, plate/).click();
  const trigger = button(app, /Source 1.*Challan record/);
  await expect(trigger).toBeVisible();
  expect(requests.join('|')).not.toMatch(/pdf\.worker|\.pdf\b/);
  await trigger.press('Enter');
  const dialog = app.getByRole('dialog');
  const color = () =>
    dialog
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        Array.from(canvas.getContext('2d')!.getImageData(100, 200, 1, 1).data),
      );
  await expect(dialog.locator('canvas')).toBeVisible({ timeout: 15000 });
  expect(await color()).toEqual([0, 0, 255, 255]);
  await expect(dialog.locator('a, object, embed, iframe')).toHaveCount(0);
  await expect(button(app, /Previous page/)).toBeDisabled();
  await button(app, /Enlarge page/).click();
  expect(await app.locator('.pdf-reader').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await button(app, /Next page/).click();
  await expect(dialog.getByText('Page 2 / 2')).toBeVisible();
  await expect(button(app, /Next page/)).toBeDisabled();
  await expect(dialog.locator('canvas')).toBeVisible();
  expect(await color()).toEqual([255, 0, 0, 255]);
  await button(app, /Previous page/).click();
  await expect(dialog.locator('canvas')).toBeVisible();
  expect(await color()).toEqual([0, 0, 255, 255]);
  await fits(app);
  await app.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(requests.join('|')).not.toMatch(
    /POST |analyze|private-query|fictional-hidden-name|challan\.invalid/,
  );
});

test('damaged PDF and image previews explain the limitation and preserve manual entry', async ({ app }) => {
  await button(app, /Check my challan/).click();
  const files = app.locator('input[type=file]');
  await files.nth(0).setInputFiles({
    name: 'broken.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n%%EOF'),
  });
  await files.nth(1).setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('89504e470d0a1a0a', 'hex'),
  });
  await expect(app.getByRole('img', { name: 'Image preview unavailable' })).toBeVisible();
  await button(app, /Enter fields myself/).click();
  await app.getByText(/View sources, plate/).click();
  await button(app, /Source 1.*Challan record/).click();
  await expect(app.getByRole('dialog').getByRole('alert')).toContainText(/Preview unavailable/);
  await button(app, /Close original/).click();
  await button(app, /Source 2.*Vehicle record/).click();
  await expect(app.getByRole('dialog')).toContainText('Cannot display this image');
  await app.keyboard.press('Escape');
  await app.locator('#fact-photoPlate').fill('ZZ00CJ0007');
  await expect(app.locator('#fact-photoPlate')).toHaveValue('ZZ00CJ0007');
});

test('calendar needs an explicit follow-up, has no case references and never changes reviewed dates', async ({
  app,
}) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await button(app, /Try the demo/).click();
  await confirmFields(app);
  const trigger = button(app, /Choose a follow-up/);
  await trigger.press('Enter');
  const dialog = app.getByRole('dialog');
  const issue = dialog.locator('#date-issue');
  await expect(issue).toHaveValue('2026-08-12');
  const estimate = dialog.locator('time');
  const save = button(app, /Download calendar file/);
  await expect(save).toBeDisabled();
  await issue.fill('2026-01-20');
  await expect(estimate).toHaveCount(0);
  await issue.fill('2026-01-21');
  await expect(estimate).toHaveAttribute('datetime', '2026-03-07');
  await expect(dialog.locator('#date-case-note')).toBeVisible();
  await dialog.locator('#date-follow-up').fill('2020-01-02');
  await expect(save).toBeDisabled();
  await dialog.locator('#date-follow-up').fill('2096-02-29');
  const calendar = (await download(app, /Download calendar file/)).toString();
  expect(calendar).toContain('DTSTART;VALUE=DATE:20960229\r\nDTEND;VALUE=DATE:20960301\r\n');
  expect(calendar).not.toMatch(/20260812|20260121|ZZ00CJ|DEMO-MH|CJ-DEMO|VALARM|ATTENDEE|mailto:|https?:/i);
  await fits(app);
  await app.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(app.locator('.date-result time')).toHaveAttribute('datetime', '2026-09-26');
});

test('the photo tool exports only covered pixels at original size with keyboard controls', async ({
  app,
}) => {
  await app.setViewportSize({ width: 360, height: 720 });
  const trigger = button(app, /Hide personal details/);
  await trigger.press('Enter');
  const requests: string[] = [];
  app.on('request', (req) => {
    if (req.method() !== 'GET' || req.url().includes('/api/')) requests.push(req.url());
  });
  const buffer = Buffer.from(
    await app.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 80;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#f5b749';
      context.fillRect(0, 0, 120, 80);
      return canvas.toDataURL('image/png').split(',')[1];
    }),
    'base64',
  );
  await app
    .locator('#mask-file')
    .setInputFiles({ name: 'SAMPLE-PERSON-TEST.png', mimeType: 'image/png', buffer });
  const save = button(app, /Download PNG/);
  await expect(save).toBeDisabled();
  async function coverMiddle() {
    await button(app, /Set box by numbers/).press('Enter');
    for (const [name, value] of Object.entries({
      'Left (%)': 25,
      'Top (%)': 25,
      'Width (%)': 50,
      'Height (%)': 50,
    })) {
      await app.getByLabel(name, { exact: true }).fill(String(value));
    }
    await button(app, /Cover area/).press('Enter');
  }
  await coverMiddle();
  await expect(save).toBeEnabled();
  await button(app, /Undo/).press('Enter');
  await expect(save).toBeDisabled();
  await coverMiddle();
  await fits(app);
  const output = await download(app, /Download PNG/);
  expect(output.includes(Buffer.from('SAMPLE-PERSON-TEST'))).toBe(false);
  const result = await app.evaluate(async (encoded) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + encoded;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const bytes = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let wrong = 0;
    for (let y = 0; y < canvas.height; y++)
      for (let x = 0; x < canvas.width; x++) {
        const p = 4 * (x + y * canvas.width);
        const target = x >= 30 && x < 90 && y >= 20 && y < 60 ? [0, 0, 0, 255] : [245, 183, 73, 255];
        if (target.some((value, offset) => value !== bytes[p + offset])) wrong++;
      }
    return [canvas.width, canvas.height, wrong];
  }, output.toString('base64'));
  expect(result).toEqual([120, 80, 0]);
  expect(requests).toEqual([]);
  await app.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('a selected PDF page becomes a separate pixel-only PNG and the full original stays selected until replacement', async ({
  app,
}) => {
  await app.setViewportSize({ width: 320, height: 680 });
  const activity: string[] = [];
  app.on('request', (req) => {
    if (req.method() !== 'GET' || /\/api\/|private-query|fictional-page|challan\.invalid/.test(req.url()))
      activity.push(req.url());
  });
  await button(app, /Check my challan/).click();
  const file = { name: 'fictional-page.pdf', mimeType: 'application/pdf', buffer: twoPagePdf() };
  await app.locator('input[type=file]').first().setInputFiles(file);
  await button(app, /Hide details on a copy/).click();
  const modal = app.getByRole('dialog');
  await modal.getByRole('button', { name: /Challan.*fictional-page/ }).click();
  await expect(modal.getByText(/Choose one page/)).toBeVisible();
  await expect(modal.locator('canvas')).toBeVisible({ timeout: 15000 });
  await expect(modal.locator('a, object, embed, iframe')).toHaveCount(0);
  await button(app, /Next page/).click();
  await button(app, /Hide details on page 2/).click();
  await expect(modal.getByText(/Only page 2/)).toBeVisible();
  const replace = button(app, /Use only masked page 2 for Challan/);
  await expect(replace).toBeDisabled();
  await expect(button(app, /Download PNG/)).toBeDisabled();
  await button(app, /Set box by numbers/).click();
  await button(app, /Cover area/).click();
  await fits(app);
  await expect(replace).toBeEnabled();
  const png = await download(app, /Download PNG/);
  expect(png.toString('ascii')).not.toMatch(/ZZ00CJ0001|private-query|fictional-page|%PDF/);
  const observed = await app.evaluate(async (encoded) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + encoded;
    await image.decode();
    const c = document.createElement('canvas');
    c.width = image.naturalWidth;
    c.height = image.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const at = (x: number, y: number) => Array.from(ctx.getImageData(c.width * x, c.height * y, 1, 1).data);
    return [c.width, c.height, at(0.25, 0.2), at(0.5, 0.75)];
  }, png.toString('base64'));
  expect(observed).toEqual([1000, 1600, [0, 0, 0, 255], [255, 0, 0, 255]]);
  const row = app.locator('.file-row').first();
  await expect(row).toContainText(file.name);
  await replace.click();
  await expect(row).toContainText('masked-challan.png');
  await expect(row).not.toContainText(file.name);
  await expect(modal).toHaveCount(0);
  expect(activity).toEqual([]);
});

test('damaged documents in the masking tool leave a usable path back to the picker', async ({ app }) => {
  await button(app, /Hide personal details/).click();
  const dialog = app.getByRole('dialog');
  await dialog.locator('#mask-file').setInputFiles({
    name: 'fictional.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n%%EOF'),
  });
  await expect(dialog.getByRole('alert')).toContainText(/Preview unavailable/);
  await expect(button(app, /Download PNG/)).toHaveCount(0);
  await button(app, /Choose another file/).click();
  await expect(button(app, /Choose image or PDF/)).toBeFocused();
  await dialog
    .locator('#mask-file')
    .setInputFiles({ name: 'not-a-pdf.pdf', mimeType: 'application/pdf', buffer: Buffer.from('plain text') });
  await expect(dialog.getByRole('alert')).toContainText('Choose a JPG, PNG or PDF');
  await expect(button(app, /Download PNG/)).toHaveCount(0);
});
