/**
 * warranty.js — warranty page of the downloaded invoice PDF.
 *
 * Only the services on the order are printed, each with its own
 * Covered / Not covered lists. Edit the wording in WARRANTY_TERMS below.
 * Keep the text to plain Latin characters: the PDF font has no ₹ or emoji.
 */

const WARRANTY_CONTACT = { phone: '+91 86396 05147', whatsappUrl: 'https://wa.me/918639605147' };

// `match` is tested against both CRM names ("Screen Replacement") and the ids
// the website booking form sends ("screen", "back", "logic-board").
const WARRANTY_TERMS = [
  {
    title: 'Screen Replacement',
    match: /\b(screen|display|lcd|touch|front glass)\b(?!\s*(protector|guard))/i,
    covered: [
      'Display malfunction not caused by damage',
      'Touch problems not caused by damage',
      'Manufacturing defects in the replaced screen',
    ],
    notCovered: [
      'Cracks, drops or other physical damage',
      'Lines, blank display or discolouration caused by damage or pressure',
      'If the old screen is not handed over, warranty is limited to 3 months at most',
    ],
  },
  {
    title: 'Battery Replacement',
    match: /\bbattery\b/i,
    covered: [
      'Faulty replacement battery, such as not charging or failing early',
      'Faults caused by our fitting',
    ],
    notCovered: [
      'Swelling or failure caused by damage or water',
      'Normal battery ageing over time',
    ],
  },
  {
    title: 'Camera Replacement',
    match: /\bcamera\b/i,
    covered: [
      'Failure of the camera or lens part we fitted',
      'Faults caused by our fitting',
    ],
    notCovered: [
      'Broken or scratched lens',
      'Moisture inside the camera',
      'Failure of another camera we did not replace',
    ],
  },
  {
    title: 'Water Damage Service',
    match: /\b(water|liquid)\b/i,
    covered: [
      'Only the part we replaced or the work we did, as stated in your quote',
    ],
    notCovered: [
      'New contact with water or any liquid',
      'Other parts failing later because of the original water damage',
    ],
  },
  {
    title: 'Speaker / Mic Service',
    match: /\b(speaker|mic|microphone|earpiece)\b/i,
    covered: [
      'Failure of the speaker or mic we fitted',
      'The same sound fault returning because of our part or work',
    ],
    notCovered: [
      'Water damage or blockage by dirt',
      'Network or software problems',
    ],
  },
  {
    title: 'Charging Port Service',
    match: /^charging$|\bcharging (port|jack|connector)\b/i,
    covered: [
      'Failure of the charging port we fitted',
      'Port becoming loose because of our work',
    ],
    notCovered: [
      'Broken pins or damage from forcing a cable',
      'Water damage',
      'Faults caused by a faulty charger or cable',
    ],
  },
  {
    title: 'Back Panel / Back Glass Replacement',
    match: /^back$|\bback (panel|glass|cover)\b/i,
    covered: [
      'Panel coming loose because of our fitting',
      'Fitting defects',
    ],
    notCovered: [
      'New cracks, scratches or dents',
      'Bent or damaged frame',
    ],
  },
  {
    title: 'Motherboard Service',
    match: /\b(mother ?board|logic[ -]board|board)\b/i,
    covered: [
      'The same fault returning in the section or part we worked on',
    ],
    notCovered: [
      'A different fault on the board',
      'Water damage or drops',
      'Data loss',
    ],
  },
];

// Anything not listed above (typed-in services, software, keyboard…).
const WARRANTY_DEFAULT = {
  covered: ['The same fault returning because of the part we fitted or our work'],
  notCovered: ['New damage, water damage or a fault unrelated to this service'],
};

const WARRANTY_NEVER_COVERED = [
  'Physical or liquid damage after service',
  'Phone opened or tampered with by anyone else',
  'Rooted or jailbroken phones',
  'Data loss, or software problems unrelated to our service',
  'Phone sold or given to another person',
  'Not handing over the replaced old part may void the warranty',
];

// Order services → [{ title, covered, notCovered }], one entry per service type.
function getWarrantySections(services) {
  const sections = [];
  const add = (section) => {
    if (!sections.some(s => s.title.toLowerCase() === section.title.toLowerCase())) sections.push(section);
  };
  (Array.isArray(services) ? services : []).forEach(raw => {
    const name = String(raw ?? '').trim();
    if (!name) return;
    const hits = WARRANTY_TERMS.filter(t => t.match.test(name));
    if (hits.length) hits.forEach(add);
    else add({ title: name.charAt(0).toUpperCase() + name.slice(1), ...WARRANTY_DEFAULT });
  });
  return sections;
}

// "3 months" / "1 year" for the order, or '' when no period is recorded.
function warrantyPeriodLabel(order) {
  const months = Number(order.warranty_months);
  if (!(months > 0)) return '';
  return months === 12 ? '1 year' : `${months} month${months === 1 ? '' : 's'}`;
}

// Page 1 wording. Kept here so it always agrees with the warranty page.
function warrantySummary(order, services) {
  const period = warrantyPeriodLabel(order);
  return {
    footer: period ? `Warranty: ${period} from the invoice date` : 'Warranty period as confirmed with your quote',
    pointer: getWarrantySections(services).length
      ? 'See page 2 for warranty details: what is covered, what is not covered and how to claim.'
      : 'For warranty terms, visit turbofix.in/terms',
  };
}

// Adds the warranty page to a jsPDF (mm, A4 portrait) document. Runs on to a
// further page only when an order has too many services to fit on one.
function addWarrantyPage(doc, order, services) {
  const sections = getWarrantySections(services);
  if (!sections.length) return;

  const W = 210, MAR = 18, BOTTOM = 280, PAD = 5, LINE = 4.2;
  const FULL = W - MAR * 2;
  const GREEN = [22, 128, 61], RED = [185, 28, 28], TEXT = [51, 65, 85], DARK = [20, 30, 50];
  let Y = 0;

  const font = (style, size, color) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const newPage = () => {
    doc.addPage();
    doc.setFillColor(10, 14, 40);
    doc.rect(0, 0, W, 24, 'F');
    font('bold', 15, [255, 255, 255]);
    doc.text('Warranty Details', MAR, 15);
    font('normal', 9, [180, 190, 210]);
    doc.text(`Invoice #${order.order_id}`, W - MAR, 15, { align: 'right' });
    Y = 32;
  };
  const ensure = (height) => { if (Y + height > BOTTOM) newPage(); };

  const wrap = (items, width) => {
    font('normal', 8.5, TEXT);
    return items.map(item => doc.splitTextToSize(item, width - 4));
  };
  const listHeight = (wrapped) => wrapped.reduce((h, lines) => h + lines.length * LINE + 0.8, 0);
  const drawList = (wrapped, x, y) => {
    font('normal', 8.5, TEXT);
    wrapped.forEach(lines => {
      doc.text('•', x, y);
      doc.text(lines, x + 4, y);
      y += lines.length * LINE + 0.8;
    });
  };

  newPage();

  const period = warrantyPeriodLabel(order);
  font('bold', 10, DARK);
  doc.text(
    period
      ? `Warranty period: ${period} from the invoice date`
      : 'Warranty period: as confirmed with your quote, from the invoice date',
    MAR, Y);
  Y += 7;

  // One box per service: Covered on the left, Not covered on the right.
  const colW = (FULL - PAD * 3) / 2;
  const rightX = MAR + PAD * 2 + colW;
  sections.forEach(s => {
    const titleLines = (font('bold', 10.5, DARK), doc.splitTextToSize(s.title, FULL - PAD * 2));
    const yes = wrap(s.covered, colW);
    const no  = wrap(s.notCovered, colW);
    const titleH = titleLines.length * 5;
    const boxH = 6.5 + titleH + 6 + Math.max(listHeight(yes), listHeight(no));
    ensure(boxH);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(MAR, Y, FULL, boxH, 2.5, 2.5, 'FD');
    font('bold', 10.5, DARK);
    doc.text(titleLines, MAR + PAD, Y + 6.5);
    const headY = Y + 7.5 + titleH;
    font('bold', 8.5, GREEN);
    doc.text('COVERED', MAR + PAD, headY);
    font('bold', 8.5, RED);
    doc.text('NOT COVERED', rightX, headY);
    drawList(yes, MAR + PAD, headY + 5);
    drawList(no, rightX, headY + 5);
    Y += boxH + 4;
  });

  // Never covered
  const never = wrap(WARRANTY_NEVER_COVERED, FULL - PAD * 2);
  const neverH = 13 + listHeight(never);
  ensure(neverH);
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(MAR, Y, FULL, neverH, 2.5, 2.5, 'FD');
  font('bold', 9.5, RED);
  doc.text('NEVER COVERED', MAR + PAD, Y + 6.5);
  drawList(never, MAR + PAD, Y + 12);
  Y += neverH + 4;

  // Claims
  const claims = wrap([
    `Send your order number (${order.order_id}) and a video or photo of the problem.`,
    'Claims are usually resolved within 48 to 72 hours.',
    'Within 7 days of service, we support you at your location. After 7 days, you may need to visit our service centre and a Rs. 499 service charge may apply.',
  ], FULL - PAD * 2);
  const claimsH = 17 + listHeight(claims);
  ensure(claimsH);
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(MAR, Y, FULL, claimsH, 2.5, 2.5, 'FD');
  font('bold', 9.5, GREEN);
  doc.text('CLAIMS', MAR + PAD, Y + 6.5);
  font('bold', 10, DARK);
  doc.textWithLink(`WhatsApp or call ${WARRANTY_CONTACT.phone} to raise a warranty repair`,
    MAR + PAD, Y + 13, { url: WARRANTY_CONTACT.whatsappUrl });
  drawList(claims, MAR + PAD, Y + 19);
}

if (typeof module !== 'undefined') module.exports = { getWarrantySections, warrantySummary, addWarrantyPage };
