import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { tickPath, ticketPath } from '../lib/brand.ts';

function ticket(size, inverse = false) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 42 40" fill="none"><g transform="rotate(-7 21 20)">' +
    '<path d="' +
    ticketPath +
    '" fill="' +
    (inverse ? '#ffffff' : '#124ccd') +
    '"/>' +
    '<path d="' +
    tickPath +
    '" stroke="' +
    (inverse ? '#124ccd' : '#ffffff') +
    '" stroke-width="3.75" stroke-linecap="round" stroke-linejoin="round"/></g></svg>'
  );
}
const dataUrl = async (path, type) => 'data:' + type + ';base64,' + (await readFile(path)).toString('base64');
const [road, face, hindi] = await Promise.all([
  dataUrl('public/coast-road.webp', 'image/webp'),
  dataUrl(
    'node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2',
    'font/woff2',
  ),
  dataUrl(
    'node_modules/@fontsource-variable/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-wght-normal.woff2',
    'font/woff2',
  ),
]);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.route('**/*', (route) => route.abort());
  await page.setContent(
    '<!doctype html><html lang="en"><meta charset="utf-8"><style>' +
      '@font-face{font-family:Public;src:url("' +
      face +
      '");font-weight:100 900}' +
      '@font-face{font-family:Hindi;src:url("' +
      hindi +
      '");font-weight:100 900}' +
      '*{box-sizing:border-box;margin:0}body{background:#dff1ff;color:#102342;font-family:Public,Hindi,sans-serif}' +
      'img{position:absolute;right:0;bottom:0;width:760px;height:630px;object-fit:cover;object-position:58% 75%;mask-image:linear-gradient(to right,transparent,#000 30%)}' +
      'main{position:relative;height:630px;padding:64px 0 0 70px}header{display:flex;align-items:center;gap:13px;font-size:32px;font-weight:810;letter-spacing:-1.45px}' +
      'h1{font-size:88px;line-height:1.01;font-weight:815;letter-spacing:-5px;margin-top:72px}p{font-size:25px;line-height:1.45;margin-top:28px;color:#344965}' +
      'footer{margin-top:58px;font-size:21px;font-weight:660;color:#124ccd}</style><body>' +
      '<img src="' +
      road +
      '" alt=""><main><header>' +
      ticket(52) +
      'Challan Jaanch</header>' +
      '<h1>Check your<br>eChallan</h1><p>Compare records. Check messages.<br>Follow up on payments.</p>' +
      '<footer>English &nbsp;·&nbsp; <span lang="hi">हिन्दी</span></footer></main></body></html>',
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.images[0].decode();
  });
  await page.screenshot({ path: 'public/og-release.png' });
  for (const [file, size, scale, inverse] of [
    ['favicon', 128, 0.98, false],
    ['apple-touch-icon', 180, 0.78, true],
    ['icon-192', 192, 0.78, true],
    ['icon-512', 512, 0.78, true],
    ['icon-maskable', 512, 0.64, true],
  ]) {
    await page.setViewportSize({ width: 640, height: 640 });
    await page.setContent(
      '<!doctype html><style>body{margin:0;display:grid;place-items:center;width:' +
        size +
        'px;height:' +
        size +
        'px;background:' +
        (inverse ? '#124ccd' : 'transparent') +
        '}</style>' +
        ticket(Math.round(size * scale), inverse),
    );
    await page.screenshot({
      path: 'public/' + file + '.png',
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    });
  }
} finally {
  await browser.close();
}
