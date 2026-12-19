import { resolve } from 'node:path';
import { button, confirmFields, expect, fits, test } from './session';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`check headings, names, keyboard semantics and contrast in ${colorScheme} mode`, async ({ app }) => {
    test.setTimeout(60_000);
    const width = colorScheme === 'light' ? 1280 : 375;
    await app.emulateMedia({ colorScheme });
    await app.setViewportSize({ width, height: 900 });
    await app.addScriptTag({ path: resolve('node_modules/axe-core/axe.min.js') });
    async function inspect(name: string) {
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
    await button(app, /Switch to Hindi/).click();
    await inspect('Hindi export');
  });
}
