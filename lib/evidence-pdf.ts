import { jsPDF } from 'jspdf';
import { pick, t } from './i18n.ts';
import type { Packet } from './packet.ts';

const ink = '#102342';
const accent = '#124ccd';
const subtle = '#465a76';
const margin = 17;
const column = 210 - 2 * margin;

// The built-in PDF fonts do not shape Devanagari. Let the browser shape each
// Unicode line using the local font. Latin lines stay native selectable text.
function unicodeLines(text: string, size: number, bold: boolean, colour: string, width: number) {
  const scale = 9; // pixels per printed millimetre
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(size * 0.6 * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas available');
  const px = (size * 25.4 * scale) / 72;
  ctx.font = `${bold ? 700 : 400} ${px}px "Public Sans Variable", "Noto Sans Devanagari Variable", sans-serif`;
  const lines: string[] = [];
  let current = '';
  for (const part of text.split(/(\s+)/u)) {
    if (ctx.measureText(current + part).width > canvas.width - 4) {
      if (current.trim()) lines.push(current.trim());
      current = '';
    }
    if (ctx.measureText(part).width <= canvas.width - 4) {
      current += part;
      continue;
    }
    // Extended grapheme clusters keep vowel marks attached to their base.
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(part)) {
      if (ctx.measureText(current + segment).width > canvas.width - 4) {
        if (current) lines.push(current);
        current = '';
      }
      current += segment;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.map((line) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = colour;
    ctx.fillText(line, 1, px * 1.19);
    return canvas.toDataURL('image/png');
  });
}

export async function makePdf(packet: Packet): Promise<Blob> {
  const { language } = packet;
  const masked = packet.packetMode === 'redacted';
  if (typeof document !== 'undefined') await document.fonts.ready;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  pdf.setProperties({
    title: t(language, 'Challan Jaanch | Evidence summary', 'चालान जाँच | साक्ष्य सारांश'),
    author: 'Challan Jaanch',
  });
  pdf.setLanguage(language);
  let y = 0;
  function header() {
    pdf.setFillColor(accent);
    pdf.rect(margin, 12, 5, 2, 'F');
    pdf.setFillColor('#ffbf26');
    pdf.rect(margin + 6, 12, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(accent);
    pdf.text('CHALLAN JAANCH', margin + 11, 14.4);
    pdf.setFont('courier', 'normal').setFontSize(9).setTextColor(subtle);
    pdf.text(packet.caseId, 210 - margin, 14.4, { align: 'right' });
    y = 22;
  }
  function room(height: number) {
    if (y + height > 276) {
      pdf.addPage();
      header();
    }
  }
  function block(value: string, width: number, size: number, bold: boolean, colour: string) {
    const lineHeight = size * 0.6;
    const font = () =>
      pdf
        .setFont('helvetica', bold ? 'bold' : 'normal')
        .setFontSize(size)
        .setTextColor(colour);
    font();
    // Helvetica has no rupee glyph. The ISO currency code keeps the complete
    // camera details and amount selectable when the source is in Latin script.
    const printable = value.replaceAll('₹', 'INR ');
    const unicode = /[^\u0020-\u007e\u00a0-\u00ff\u2022\u2010-\u2014\u2018-\u201d]/u.test(printable);
    const lines: string[] = unicode
      ? unicodeLines(printable, size, bold, colour, width)
      : pdf.splitTextToSize(printable, width - 1);
    return {
      height: lines.length * lineHeight,
      draw(x: number) {
        font();
        lines.forEach((line, index) => {
          const top = y + index * lineHeight;
          if (unicode) pdf.addImage(line, 'PNG', x, top, width, lineHeight, undefined, 'FAST');
          else pdf.text(line, x, top + size * 0.412);
        });
      },
    };
  }
  function text(value: string, size = 10.5, bold = false, colour = ink) {
    const content = block(value, column, size, bold, colour);
    room(content.height);
    content.draw(margin);
    y += content.height;
  }
  function row(label: string, value: string) {
    const left = block(label, 64, 10, false, subtle);
    const right = block(value, column - 68, 11, true, ink);
    const height = Math.max(left.height, right.height) + 2;
    room(height);
    left.draw(margin);
    right.draw(margin + 68);
    y += height;
  }
  function divider() {
    room(15);
    y += 3;
    pdf
      .setDrawColor('#bdcfe5')
      .setLineWidth(0.25)
      .line(margin, y, 210 - margin, y);
    y += 4;
  }
  header();
  text(t(language, 'Evidence summary', 'साक्ष्य सारांश'), 20, true);
  text(
    packet.synthetic
      ? t(language, 'Fictional example. Do not submit.', 'काल्पनिक उदाहरण। जमा न करें।')
      : t(
          language,
          'Prepared by the citizen · Independent of the issuing authority',
          'नागरिक द्वारा तैयार · जारी करने वाले विभाग से स्वतंत्र',
        ),
    11,
    true,
    accent,
  );
  text(
    masked
      ? t(
          language,
          'Masked identifiers · Case dates withheld · Check before sharing',
          'पहचान नंबर और मामले की तारीख़ें छिपाई गई हैं। साझा करने से पहले जाँचें।',
        )
      : t(language, 'Private · Full identifiers included', 'निजी · पूरे पहचान नंबर शामिल हैं'),
    10,
    true,
    subtle,
  );
  divider();
  if (masked || !packet.duplicate) {
    row(
      packet.duplicate ? t(language, 'Challans', 'दोनों चालान') : t(language, 'Challan', 'चालान'),
      packet.number,
    );
  }
  if (masked && packet.plate) row(t(language, 'Registration', 'पंजीकरण'), packet.plate);
  if (!masked) {
    row(
      packet.duplicate
        ? t(language, 'First notice issue date', 'पहला चालान जारी होने की तारीख़')
        : t(language, 'Issue date', 'जारी तारीख़'),
      packet.issue,
    );
    for (const { label, value } of packet.sourceFacts) row(label, value);
  }
  divider();
  for (const claim of packet.claims) {
    const title = block(claim.title, column - 32, 13.5, true, accent);
    const statement = block(pick(language, claim.statement), column, 11.5, false, ink);
    const limits = claim.limits.map((limit) => block(pick(language, limit), column, 10, false, subtle));
    const content = [title, statement, ...limits];
    room(content.reduce((height, item) => height + item.height, 0));
    pdf.setFont('courier', 'bold').setFontSize(9).setTextColor(subtle);
    pdf.text(claim.id, 210 - margin, y + 5, { align: 'right' });
    for (const item of content) {
      item.draw(margin);
      y += item.height;
    }
    y += 5;
  }
  room(packet.hasEstimate ? 58 : 35);
  divider();
  if (packet.hasEstimate) {
    text(`${t(language, 'Rule 167 estimate', 'नियम 167 का अनुमान')}    ${packet.estimate}`, 11.5, true);
    if (packet.duplicate) {
      text(t(language, 'This estimate covers the first notice only.', 'अनुमान सिर्फ़ पहले चालान के लिए है।'), 9.5);
    }
    text(
      t(
        language,
        'This illustration adds 45 days to the issue date. The actual deadline may differ.',
        'यह अनुमान जारी तारीख़ में 45 दिन जोड़कर निकाला गया है। असली समय-सीमा अलग हो सकती है।',
      ),
      9.5,
      false,
      subtle,
    );
    text('CMVR Rule 167 · G.S.R. 48(E) · Gazette of India, 21 January 2026', 9, false, subtle);
    y += 2;
  }
  text(
    t(
      language,
      'Check each notice and confirm the deadline and state procedure with the issuing authority.',
      'हर चालान जाँचें। समय-सीमा और राज्य की प्रक्रिया जारी करने वाले विभाग से पुष्ट करें।',
    ),
    9.5,
    false,
    subtle,
  );
  y += 3;
  text(
    t(
      language,
      'No original files attached. No filing or payment made. This summary provides no legal opinion.',
      'मूल फ़ाइलें शामिल नहीं हैं। कोई शिकायत दर्ज या भुगतान नहीं किया गया। यह क़ानूनी राय नहीं है।',
    ),
    9.5,
    true,
  );
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont('courier', 'normal').setFontSize(8).setTextColor(subtle);
    pdf.text(packet.generatedAt, margin, 285);
    pdf.text(`${page} / ${pages}`, 210 - margin, 285, { align: 'right' });
  }
  return pdf.output('blob');
}
