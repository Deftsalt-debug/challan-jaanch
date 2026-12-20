import { button, demoPacket, expect, fits, test } from './session';

test('skip link, movement preference, missing audio and official directory remain usable with a keyboard', async ({
  app,
}) => {
  await app.setViewportSize({ width: 360, height: 760 });
  await app.emulateMedia({ reducedMotion: 'no-preference' });
  const skip = app.getByRole('link', { name: 'Skip to main content' });
  // WebKit's default Tab order on macOS can exclude links.
  await skip.focus();
  await expect(skip).toBeInViewport();
  await skip.press('Enter');
  const main = app.locator('main');
  await expect(main).toBeFocused();
  await expect(main).toHaveCSS('animation-name', 'stage-in');
  await app.emulateMedia({ reducedMotion: 'reduce' });
  await expect(main).toHaveCSS('animation-name', 'none');
  await app.evaluate(() =>
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined }),
  );
  const help = button(app, /How it works/);
  await help.press('Enter');
  const dialog = app.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Listen' }).press('Enter');
  await expect(dialog.getByText(/Audio is unavailable/)).toBeVisible();
  await app.keyboard.press('Escape');
  await expect(help).toBeFocused();
  const services = button(app, /Official links/);
  await services.press('Enter');
  const links = dialog.getByRole('link');
  await expect(links).toHaveCount(7);
  const hosts = new Set([
    'echallan.parivahan.gov.in',
    'vcourts.gov.in',
    'nalsa.gov.in',
    'sancharsaathi.gov.in',
    'www.cybercrime.gov.in',
  ]);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
    const url = new URL((await link.getAttribute('href'))!);
    expect(url.protocol).toBe('https:');
    expect(url.search + url.hash + url.username + url.password).toBe('');
    expect(hosts.has(url.hostname)).toBe(true);
    await expect(link).toContainText(url.hostname);
  }
  await app.keyboard.press('Escape');
  await expect(services).toBeFocused();
  await fits(app);
});

test('small and large artwork respects system and explicit preferences when storage is blocked', async ({
  app,
}) => {
  await app.setViewportSize({ width: 375, height: 800 });
  await app.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await app.emulateMedia({ colorScheme: 'dark' });
  await app.reload();
  await app.waitForFunction(() => !!history.state?.challan);
  const art = app.locator('picture.road-art img');
  async function expectArt(pattern: RegExp) {
    await expect
      .poll(() =>
        art.evaluate((img: HTMLImageElement) =>
          img.complete && img.naturalWidth > 0 ? new URL(img.currentSrc).pathname : '',
        ),
      )
      .toMatch(pattern);
  }
  await expectArt(/^\/coast-night-small\.(?:avif|webp)$/);
  await app.getByRole('radio', { name: 'Light' }).click();
  await expect(app.locator('html')).toHaveAttribute('data-theme', 'light');
  await expectArt(/^\/coast-road-small\.(?:avif|webp)$/);
  await button(app, /Switch to Hindi/).click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await button(app, /Switch to English/).click();
  await app.setViewportSize({ width: 1600, height: 950 });
  await app.getByRole('radio', { name: 'Dark' }).click();
  await expectArt(/^\/coast-night\.(?:avif|webp)$/);
  await app.emulateMedia({ colorScheme: 'light' });
  await expectArt(/^\/coast-night\.(?:avif|webp)$/);
  await app.getByRole('radio', { name: 'Auto' }).click();
  await expectArt(/^\/coast-road\.(?:avif|webp)$/);
  await expect(app.locator('html')).not.toHaveAttribute('data-theme');
  await fits(app);
});

test('deep manual edits clear on reload and fresh screens start at the top', async ({ app }) => {
  await app.setViewportSize({ width: 360, height: 760 });
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  await app.locator('#fact-recordPlate').fill('ZZ00CJ0101');
  const last = button(app, /Unclear or missing/).last();
  await last.click();
  expect(await app.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await app.reload();
  await app.waitForFunction(() => history.state?.challan?.stage === 'home');
  await app.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await expect(button(app, /Check my challan/)).toBeInViewport({ ratio: 1 });
  await expect(button(app, /Resume case/)).toHaveCount(0);
  expect(await app.evaluate(() => [window.scrollY, history.scrollRestoration])).toEqual([0, 'manual']);
  await app.goBack();
  await expect(button(app, /Check my challan/)).toBeVisible();
  await expect.poll(() => app.evaluate(() => window.scrollY)).toBe(0);
  await expect(app.locator('#fact-recordPlate')).toHaveCount(0);
});

test('a sample explicitly replaces a draft only after approval', async ({ app }) => {
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  await app.locator('#fact-recordPlate').fill('ZZ00CJ0101');
  await button(app, /Challan Jaanch home/).click();
  await button(app, /Try the demo/).click();
  const dialog = app.getByRole('dialog');
  await expect(dialog.getByRole('heading')).toContainText('open the sample');
  await dialog.getByRole('button', { name: 'Keep working' }).click();
  await button(app, /Resume case/).click();
  await expect(app.locator('#fact-recordPlate')).toHaveValue('ZZ00CJ0101');
  await button(app, /Back to Records/).click();
  await button(app, /Use sample records/).click();
  await dialog.getByRole('button', { name: 'Clear and open sample' }).click();
  await expect(app.locator('#fact-recordPlate')).toHaveValue('ZZ00CJ0001');
  await app.goBack();
  await expect(button(app, /Resume case/)).toHaveCount(0);
  await expect(app.locator('#fact-recordPlate')).toHaveCount(0);
});

test('small Hindi clipboard fallback is selected, fully in view, then discarded on revocation', async ({
  app,
}) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await demoPacket(app);
  await button(app, /Switch to Hindi/).click();
  await app.locator('#packet-approval').check();
  await button(app, /छिपे नंबर वाला सार कॉपी/).click();
  const box = app.locator('textarea[readonly]');
  await expect(box).toBeFocused();
  await expect(box).toBeInViewport({ ratio: 0.99 });
  expect(
    await box.evaluate(
      (el: HTMLTextAreaElement) =>
        el.selectionStart === 0 && el.selectionEnd === el.value.length && el.clientWidth > 240,
    ),
  ).toBe(true);
  await fits(app);
  await app.locator('#packet-approval').uncheck();
  await expect(box).toHaveCount(0);
});

test('moving to payment help forgets a report, even on Back', async ({ app }) => {
  await button(app, /Check a message/).click();
  await expect(app.locator('#scam-privacy')).toContainText('clears when you leave');
  const field = app.locator('#scam-message');
  await field.fill('PRIVATE EXAMPLE. Sent money');
  await app.getByRole('checkbox', { name: 'Sent money' }).check();
  await expect(app.locator('a[href="tel:1930"]')).toBeVisible();
  await button(app, /Payment help/).click();
  await app.locator('#payment-portal').waitFor();
  await app.goBack();
  await expect(field).toHaveValue('');
  await expect(app.getByRole('checkbox', { name: 'Sent money' })).not.toBeChecked();
  await expect(app.locator('a[href="tel:1930"]')).toHaveCount(0);
});

test('narrow records screen lets users reach and return from file selection with a keyboard', async ({
  app,
}) => {
  await app.setViewportSize({ width: 375, height: 690 });
  await button(app, /Check my challan/).click();
  await button(app, /Add files/).press('Enter');
  const heading = app.getByRole('heading', { name: /Reference files/ });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  const picker = app.locator('input[type=file]').first();
  await picker.setInputFiles({ name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  const fileError = app.getByRole('alert').filter({ hasText: /Choose a non-empty JPG/ });
  await expect(fileError).toBeFocused();
  await expect(fileError).toBeInViewport({ ratio: 1 });
  await expect(button(app, /Review with these files/)).toHaveCount(0);
  await picker.setInputFiles({
    name: 'example.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n%%EOF'),
  });
  await expect(fileError).toHaveCount(0);
  await button(app, /Review with these files/).press('Enter');
  await expect(app.locator('#fact-recordPlate')).toHaveValue('');
  await app.getByText(/View sources, plate/).click();
  await expect(app.getByRole('tabpanel', { name: 'Sources' })).toContainText('example.pdf');
  await app.getByRole('tab', { name: 'Sources' }).press('ArrowRight');
  await expect(app.getByRole('tabpanel', { name: 'Plate digits' })).toBeVisible();
  await app.getByRole('tab', { name: 'Plate digits' }).press('End');
  await expect(app.getByRole('tabpanel', { name: 'Dates' })).toBeVisible();
});

test('phone risk feedback updates at the point of entry without asserting an exposure', async ({ app }) => {
  await app.setViewportSize({ width: 390, height: 820 });
  await button(app, /Check a message/).click();
  const message = app.locator('#scam-message');
  const feedback = app.locator('.assist-snapshot');
  await expect(feedback).toHaveCount(0);
  await message.fill('Install this traffic fine APK. Pay immediately.');
  await expect(feedback).toHaveAttribute('data-level', 'danger');
  await expect(feedback).toBeInViewport({ ratio: 1 });
  await expect(feedback).toHaveText('High risk · See next steps');
  await feedback.click();
  await expect(app.locator('#message-result')).toBeFocused();
  await expect(app.locator('input[type=checkbox]:checked')).toHaveCount(0);
  await message.fill('Never share your screen with anyone.');
  await expect(feedback).not.toHaveAttribute('data-level', 'danger');
  await message.fill('Scan the QR code to pay.');
  await expect(feedback).not.toHaveAttribute('data-level', 'unverified');
  await button(app, /Switch to Hindi/).click();
  await expect(feedback).toContainText('अगले क़दम देखें');
  await expect(message).toHaveValue('Scan the QR code to pay.');
  await fits(app);
  await message.clear();
  await expect(feedback).toHaveCount(0);
});

test('blur never moves the phone comparison bar on top of a clarity button mid-click', async ({ app }) => {
  await app.setViewportSize({ width: 320, height: 640 });
  await button(app, /Check my challan/).click();
  await button(app, /Enter fields myself/).click();
  const field = app.locator('#fact-rcPlate');
  const row = app.locator('article.fact').filter({ has: field });
  const clarity = row.getByRole('button', { name: 'Yes, clear' });
  await field.fill('ZZ01AA0055');
  await clarity.evaluate((el) => {
    const top = document.querySelector('.compare-bar')!.getBoundingClientRect().height;
    window.scrollBy(0, el.getBoundingClientRect().bottom - innerHeight + top + 1);
  });
  const bar = app.locator('.compare-bar');
  await expect(bar).toBeInViewport({ ratio: 0.99 });
  const before = await bar.boundingBox();
  await clarity.click();
  await expect(clarity).toHaveAttribute('aria-pressed', 'true');
  await expect(row.getByRole('button', { name: 'Confirm this value' })).toBeEnabled();
  const after = await bar.boundingBox();
  expect(Math.abs(before!.y - after!.y)).toBeLessThan(2);
});

test('guide speech uses only the visible advice and cancels on stop and close in each language', async ({
  app,
}) => {
  await app.evaluate(() => {
    const state = { calls: [] as { lang: string; text: string }[], cancelled: 0 };
    // A silent fake keeps the test out of the OS audio and remote voice services.
    class Utterance {
      text: string;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperties(window, {
      SpeechSynthesisUtterance: { value: Utterance, configurable: true },
      speechSynthesis: {
        configurable: true,
        value: {
          speak: (message: SpeechSynthesisUtterance) =>
            state.calls.push({ lang: message.lang, text: message.text }),
          cancel: () => {
            state.cancelled += 1;
          },
        },
      },
      speechLog: { value: state },
    });
  });
  const log = () =>
    app.evaluate(
      () =>
        (
          window as Window &
            typeof globalThis & { speechLog: { calls: { lang: string; text: string }[]; cancelled: number } }
        ).speechLog,
    );
  await button(app, /Check a message/).click();
  await app.locator('#scam-message').fill('FICTIONAL-DO-NOT-READ-OUT');
  const dialog = app.getByRole('dialog');
  const expected: { lang: string; text: string }[] = [];
  for (const [lang, help, listen, stop] of [
    ['en-IN', /How it works/, /Listen/, /^Stop$/],
    ['hi-IN', /यह कैसे काम करता है/, /सुनें/, /रोकें/],
  ] as const) {
    if (lang === 'hi-IN') await button(app, /Switch to Hindi/).click();
    await button(app, help).click();
    const text = await dialog.locator('.body-copy').first().innerText();
    expect(text).not.toContain('FICTIONAL-DO-NOT-READ-OUT');
    await dialog.getByRole('button', { name: listen }).click();
    await dialog.getByRole('button', { name: stop }).click();
    await dialog.getByRole('button', { name: listen }).click();
    expected.push({ lang, text }, { lang, text });
    await app.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect.poll(log).toEqual({ calls: expected, cancelled: expected.length });
  }
});
