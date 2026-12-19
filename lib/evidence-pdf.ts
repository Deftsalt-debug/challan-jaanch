import { jsPDF } from 'jspdf';
import { pick, t } from './i18n';
import type { Packet } from './packet';

const ink = '#192c32';
const accent = '#146456';
const subtle = '#495c60';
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
  if (typeof document !== 'undefined') await document.fonts.ready;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  pdf.setProperties({ title: 'Challan Jaanch | Evidence summary', author: 'Challan Jaanch' });
  pdf.setLanguage(language);
  let y = 0;
  function header() {
    pdf.setFillColor(accent);
    pdf.rect(margin, 12, 8, 2, 'F');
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
  function text(value: string, size = 10.5, bold = false, colour = ink, indent = 0) {
    const lineHeight = size * 0.6;
    const width = column - indent;
    pdf
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(colour);
    const unicode = /[^\u0020-\u007e\u00a0-\u00ff\u2022\u2010-\u2014\u2018-\u201d]/u.test(value);
    const lines: string[] = unicode
      ? unicodeLines(value, size, bold, colour, width)
      : pdf.splitTextToSize(value, width - 1);
    for (const line of lines) {
      room(lineHeight);
      if (unicode) pdf.addImage(line, 'PNG', margin + indent, y, width, lineHeight, undefined, 'FAST');
      else {
        pdf
          .setFont('helvetica', bold ? 'bold' : 'normal')
          .setFontSize(size)
          .setTextColor(colour);
        pdf.text(line, margin + indent, y + size * 0.412);
      }
      y += lineHeight;
    }
  }
  function divider() {
    room(15);
    y += 3;
    pdf
      .setDrawColor('#b8c7c2')
      .setLineWidth(0.25)
      .line(margin, y, 210 - margin, y);
    y += 4;
  }
  header();
  text(t(language, 'Evidence summary', 'साक्ष्य सारांश'), 20, true);
  text(
    packet.synthetic
      ? t(language, 'Synthetic example · No real case', 'नकली उदाहरण · असली मामला नहीं')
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
    packet.packetMode === 'redacted'
      ? t(
          language,
          'Masked identifiers. Check before sharing.',
          'पहचान नंबर छिपाए गए हैं। साझा करने से पहले जाँचें।',
        )
      : t(language, 'Private · Full identifiers included', 'निजी · पूरे पहचान नंबर शामिल हैं'),
    10,
    true,
    '#95441d',
  );
  divider();
  text(`${t(language, 'Challan', 'चालान')}    ${packet.number}`, 11, true);
  if (packet.plate) text(`${t(language, 'Registration', 'पंजीकरण')}    ${packet.plate}`);
  text(`${t(language, 'Issue date', 'जारी तारीख़')}    ${packet.issue}`);
  divider();
  for (const [index, claim] of packet.claims.entries()) {
    room(39);
    text(`0${index + 1}    ${claim.title}`, 12.5, true, accent);
    text(pick(language, claim.statement), 11, false, ink, 8);
    text(`${claim.id}   /   ${claim.anchors.join(' + ')}`, 9, true, subtle, 8);
    for (const limit of claim.limits) text(pick(language, limit), 9.5, false, subtle, 8);
    y += 4;
  }
  room(53);
  divider();
  text(`${t(language, 'Rule 167 estimate', 'नियम 167 का अनुमान')}    ${packet.estimate}`, 11.5, true);
  if (packet.duplicate)
    text(
      t(
        language,
        'First notice only. Check each notice separately.',
        'सिर्फ़ पहला चालान। हर चालान अलग से जाँचें।',
      ),
      9.5,
    );
  text(
    t(
      language,
      'The 45-day illustration uses the issue date. Confirm the deadline and state procedure with the issuing authority.',
      '45 दिन का अनुमान जारी तारीख़ से है। सही समय-सीमा और राज्य की प्रक्रिया जारी करने वाले विभाग से जाँचें।',
    ),
    9.5,
    false,
    subtle,
  );
  text('CMVR Rule 167 · G.S.R. 48(E) · Gazette of India, 21 January 2026', 9, false, subtle);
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
