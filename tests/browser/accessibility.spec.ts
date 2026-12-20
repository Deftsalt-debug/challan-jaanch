import { resolve } from 'node:path';
import { button, confirmFields, expect, fits, test } from './session';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`check headings, names, keyboard semantics and contrast in ${colorScheme} mode`, async ({ app }) => {
    test.setTimeout(110_000);
    const width = colorScheme === 'light' ? 1280 : 375;
    await app.emulateMedia({ colorScheme });
    await app.setViewportSize({ width, height: 900 });
    await app.addScriptTag({ path: resolve('node_modules/axe-core/axe.min.js') });
    async function inspect(name: string) {
      await app.locator('main h1').waitFor({ state: 'visible' });
      await fits(app);
      const issues = await app.evaluate(async () => {
        const { axe } = window as Window & typeof globalThis & { axe: typeof import('axe-core') };
        const result = await axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
          },
        });
        return result.violations.map((v) => ({ rule: v.id, nodes: v.nodes.map((n) => n.target) }));
      });
      expect.soft(issues, name).toEqual([]);
    }
    await inspect('home');
    await button(app, /Official links/).click();
    const modal = app.getByRole('dialog');
    await expect(modal).toBeVisible();
    await inspect('official links directory');
    await app.keyboard.press('Escape');
    await button(app, /Check an issue date/).click();
    await modal.locator('#date-issue').fill('2026-01-21');
    await modal.locator('.date-explanation summary').click();
    await inspect('issue date and follow-up');
    await modal.locator('#date-follow-up').fill('2096-02-29');
    await inspect('calendar download enabled');
    await app.keyboard.press('Escape');
    await button(app, /Hide personal details/).click();
    await modal.locator('#mask-file').waitFor({ state: 'attached' });
    await inspect('photo picker');
    const png = await app.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 150;
      canvas.height = 90;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffb600';
      ctx.fillRect(0, 0, 150, 90);
      return canvas.toDataURL().split(',')[1];
    });
    await modal
      .locator('#mask-file')
      .setInputFiles({ name: 'DEMO.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await button(app, /Set box by numbers/).click();
    await inspect('keyboard photo controls');
    await button(app, /Cover area/).click();
    await inspect('masked image');
    await app.keyboard.press('Escape');
    await app.getByText(/Already paid/).click();
    await inspect('payment follow-up');
    await button(app, /How it works/).click();
    await expect(app.getByRole('dialog')).toBeVisible();
    await inspect('guide');
    await app.keyboard.press('Escape');
    await button(app, /Check a message/).click();
    await app.locator('#scam-message').fill('Pay now. Install fake APK at https://challan.invalid/');
    await app.getByRole('checkbox', { name: 'Sent money' }).check();
    await inspect('message check');
    await button(app, /Clear and leave/).click();
    await button(app, /^Back$/).click();
    await button(app, /Check my challan/).click();
    await inspect('files');
    await button(app, /Enter fields myself/).click();
    await app.locator('#fact-recordPlate').waitFor();
    await inspect('manual review');
    await button(app, /Delete this case/).click();
    await app.getByRole('dialog').getByRole('button', { name: 'Delete case' }).click();
    await button(app, /Try the demo/).click();
    await app.getByText(/View sources, plate/).click();
    await inspect('source review');
    await app.getByRole('tab', { name: 'Plate digits' }).click();
    await inspect('character comparison');
    await confirmFields(app);
    await inspect('findings');
    await button(app, /Build the packet/).click();
    await inspect('export');
    await app.getByRole('tab', { name: 'Full details' }).click();
    await app.locator('#packet-approval').check();
    await app.locator('#portal-text').fill('Please review the photo.');
    await button(app, /Copy full brief/).click();
    await inspect('full copy, editable note and clipboard fallback');
    await button(app, /Switch to Hindi/).click();
    await app.setViewportSize({ width: colorScheme === 'dark' ? 320 : 1440, height: 820 });
    await inspect('Hindi export');
    await button(app, /चालान जाँच होम/).click();
    await expect(app.locator('.road')).toBeVisible();
    await inspect('Hindi home');
    await button(app, /सरकारी लिंक/).click();
    await expect(modal).toBeVisible();
    await inspect('Hindi directory');
    await app.keyboard.press('Escape');
    await button(app, /संदेश जाँचें/).click();
    await app.locator('#scam-message').fill('जल्दी भुगतान करें, चालान की ऐप डाउनलोड करें');
    await inspect('Hindi incident');
    await button(app, /भुगतान सहायता/).click();
    await app.locator('#payment-portal').waitFor();
    await inspect('Hindi payment');
  });
}
