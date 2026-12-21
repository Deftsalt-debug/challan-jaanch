import { button, expect, fits, test } from './session';

test('the review list jumps without changing evidence and immediately reflects a revised fact', async ({
  app,
}) => {
  await app.setViewportSize({ width: 375, height: 812 });
  await button(app, /Try the demo/).click();
  await button(app, /Confirm this value/)
    .first()
    .click();
  const menu = button(app, /Review checklist/);
  await expect(menu).toContainText('1/5');
  await menu.click();
  const dialog = app.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('li')).toHaveCount(5);
  await expect(dialog).not.toContainText('ZZ00CJ');
  await expect(dialog.getByText('To check', { exact: true })).toHaveCount(4);
  await fits(app);
  await app.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await dialog.locator('li button').first().click();
  const plate = app.locator('#fact-recordPlate');
  await expect(plate).toBeFocused();
  await expect(menu).toContainText('1/5');
  await plate.fill('ZZ00CJ0007');
  await expect(menu).toContainText('0/5');
  await menu.click();
  await expect(dialog.getByText('To check', { exact: true })).toHaveCount(5);
  await expect(dialog).not.toContainText('ZZ00CJ0007');
  await dialog.locator('li button').last().click();
  await expect(app.locator('article.fact').last().locator('select, input').first()).toBeFocused();
  await expect(plate).toHaveValue('ZZ00CJ0007');
});

test('the Hindi checklist works at large type with keyboard navigation', async ({ app }) => {
  await app.setViewportSize({ width: 320, height: 720 });
  await button(app, /Try the demo/).click();
  await button(app, /Switch to Hindi/).click();
  await app.evaluate(() => {
    document.documentElement.style.fontSize = '150%';
  });
  const trigger = button(app, /जाँच सूची/);
  await trigger.focus();
  await app.keyboard.press('Enter');
  const dialog = app.getByRole('dialog');
  await expect(dialog.getByText('जाँच बाकी है')).toHaveCount(5);
  await fits(app);
  await app.keyboard.press('End');
  await expect(dialog.locator('li button').last()).toBeFocused();
  await app.keyboard.press('Home');
  await expect(dialog.locator('li button').first()).toBeFocused();
  await app.keyboard.press('ArrowUp');
  await expect(dialog.locator('.icon-button')).toBeFocused();
  await app.keyboard.press('ArrowDown');
  await expect(dialog.locator('li button').first()).toBeFocused();
  await app.keyboard.press('Enter');
  await expect(app.locator('#fact-recordPlate')).toBeFocused();
  await expect(trigger).toContainText('0/5');
  await fits(app);
});

test('a checklist jump opens the first issue date for editing before confirmation', async ({ app }) => {
  await app.setViewportSize({ width: 375, height: 680 });
  await button(app, /Check my challan/).click();
  await app.getByRole('radio', { name: /Two challans/ }).click();
  await button(app, /Enter fields myself/).click();
  const toggle = app.locator('.notice-box summary');
  await toggle.click();
  const date = app.locator('#notice-date');
  await date.fill('2026-03-08');
  await toggle.click();
  const menu = button(app, /Review checklist/);
  await menu.click();
  await app
    .getByRole('dialog')
    .getByRole('button', { name: /First notice issue date/ })
    .click();
  await expect(date).toBeFocused();
  await expect(date).toHaveValue('2026-03-08');
  await expect(menu).toContainText('0/');
  await fits(app);
});

test('choosing notice details edits the populated field and Next still leads to confirmation', async ({
  app,
}) => {
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  await app.locator('.notice-box summary').click();
  const date = app.locator('#notice-date');
  const number = app.locator('#notice-number');
  const choose = async () => {
    await button(app, /Review checklist/).click();
    await app
      .getByRole('dialog')
      .getByRole('button', { name: /Notice details/ })
      .click();
  };
  await date.fill('2026-03-08');
  await choose();
  await expect(date).toBeFocused();
  await number.fill('FICTIONAL-00342015');
  await choose();
  await expect(number).toBeFocused();
  await date.fill('2099-01-01');
  await choose();
  await expect(date).toBeFocused();
  await date.fill('2026-03-08');
  for (const fact of await app.locator('article.fact').all()) {
    await fact.getByRole('button', { name: 'Unclear or missing' }).click();
    await fact.getByRole('button', { name: 'Confirm as unclear' }).click();
  }
  await button(app, /Next unchecked field/).click();
  await expect(button(app, /Confirm notice details/)).toBeFocused();
  await button(app, /Confirm notice details/).click();
  await expect(button(app, /Run the comparison/)).toBeVisible();
  await choose();
  await expect(number).toBeFocused();
});
