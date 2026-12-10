/** E-post till restaurangen och sms till gästen. Fel loggas men stoppar aldrig en beställning. */

const SMS = {
  orderReceived: (no, when) => APP.NAME + ': Tack! Vi har tagit emot din beställning ' + no + ', hämtas ' + when + '. Du får ett mejl när maten är klar.',
  orderReady: no => APP.NAME + ': Din beställning ' + no + ' är klar att hämtas på ' + APP.STREET + '. Välkommen!',
  bookingReceived: (no, guests, when) => APP.NAME + ': Vi har fått din bokningsförfrågan ' + no + ', ' + guests + ' pers ' + when + '. Vi bekräftar med sms inom kort.',
  bookingConfirmed: (no, guests, when) => APP.NAME + ': Ditt bord är bokat! ' + guests + ' pers ' + when + '. Boknr ' + no + '. ' + APP.STREET + ', Ängelholm. Välkommen!',
  bookingDeclined: when => APP.NAME + ': Tyvärr är det fullbokat ' + when + '. Ring oss på ' + APP.PHONE + ' så hittar vi en annan tid.'
};

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function notifyRestaurant_(o) {
  const to = prop_('NOTIFY_EMAIL');
  if (!to) return;
  const site = prop_('SITE_URL');
  const rows = (o.rows || []).map(r =>
    '<tr><td style="padding:6px 14px 6px 0;color:#6b7280;white-space:nowrap;vertical-align:top">' + esc_(r[0]) +
    '</td><td style="padding:6px 0">' + esc_(r[1]) + '</td></tr>').join('');
  const items = o.items ? '<table style="border-collapse:collapse;width:100%;margin-top:18px;font-size:15px">' +
    o.items.map(i => '<tr><td style="padding:8px 0;border-top:1px solid #e5e7eb"><b>' + i.qty + ' ×</b> ' + esc_(i.name) +
      (i.note ? '<div style="color:#B45309;font-size:13px;margin-top:2px">↳ ' + esc_(i.note) + '</div>' : '') +
      (i.note ? '<div style="color:#b45309;font-size:13px;margin-top:2px">↳ ' + esc_(i.note) + '</div>' : '') +
      '</td><td style="padding:8px 0;border-top:1px solid #e5e7eb;text-align:right;white-space:nowrap">' + (i.qty * i.price) + ' kr</td></tr>').join('') +
    '<tr><td style="padding:12px 0;border-top:2px solid #161B26;font-size:18px"><b>Summa</b></td>' +
    '<td style="padding:12px 0;border-top:2px solid #161B26;text-align:right;font-size:18px"><b>' + o.total + ' kr</b></td></tr></table>' : '';
  const html =
    '<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#161B26">' +
    '<div style="background:#1873BC;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0">' +
    '<div style="font-size:13px;opacity:.85">' + esc_(APP.NAME) + '</div><div style="font-size:22px;font-weight:600">' + esc_(o.title) + '</div></div>' +
    '<div style="border:1px solid #e5e7eb;border-top:0;padding:18px 22px;border-radius:0 0 12px 12px">' +
    '<table style="border-collapse:collapse;font-size:15px">' + rows + '</table>' + items +
    (o.footer ? '<p style="margin-top:18px;font-size:13px;color:#6b7280">' + esc_(o.footer) + '</p>' : '') +
    '<p style="margin-top:18px">' +
    (site ? '<a href="' + site + '/kok" style="display:inline-block;background:#161B26;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:600;margin-right:8px">Köksvyn</a>' : '') +
    '<a href="' + SpreadsheetApp.getActive().getUrl() + '" style="color:#1873BC">Öppna arket</a></p></div></div>';
  const text = [o.title].concat((o.rows || []).map(r => r[0] + ': ' + r[1]),
    (o.items || []).map(i => i.qty + ' × ' + i.name), o.total != null ? ['Summa: ' + o.total + ' kr'] : []).join('\n');
  try {
    MailApp.sendEmail({ to: to, subject: o.subject, htmlBody: html, body: text, name: APP.NAME + ' webb' });
  } catch (err) { log_('WARN', 'E-post misslyckades', err.message); }
}

/* ---------------- bekräftelse till gästen ---------------- */

/** Gemensamt skal för gästmejl. All stil inbäddad – e-postklienter stöder inte extern CSS. */
function guestMail_(o) {
  const site = prop_('SITE_URL');
  return '<div style="background:#FCF9F8;padding:24px 0;font-family:-apple-system,Segoe UI,Roboto,sans-serif">' +
    '<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #F0D9E1;border-radius:4px;overflow:hidden">' +
      '<div style="padding:22px 26px;border-bottom:1px solid #F0D9E1;text-align:center">' +
        '<div style="font:italic 400 26px/1 Georgia,serif;color:#9A7732">' + esc_(APP.NAME) + '</div>' +
        '<div style="font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#1873BC;margin-top:8px">' + esc_(o.eyebrow) + '</div>' +
      '</div>' +
      '<div style="padding:26px">' + o.body + '</div>' +
      '<div style="padding:18px 26px;border-top:1px solid #F0D9E1;color:#7A8794;font-size:13px;text-align:center">' +
        esc_(APP.STREET) + ' · Ängelholm<br>' +
        '<a href="tel:' + esc_(APP.PHONE) + '" style="color:#1873BC;text-decoration:none">' + esc_(APP.PHONE) + '</a>' +
        (site ? ' · <a href="' + site + '" style="color:#1873BC;text-decoration:none">' + site.replace(/^https?:\/\//, '') + '</a>' : '') +
      '</div>' +
    '</div></div>';
}

function sendGuestMail_(to, subject, html, text, attachments) {
  if (!to) return false;
  try {
    const m = { to: to, subject: subject, htmlBody: html, body: text, name: APP.NAME, replyTo: prop_('NOTIFY_EMAIL') || undefined };
    if (attachments && attachments.length) m.attachments = attachments;
    MailApp.sendEmail(m);
    return true;
  } catch (err) { log_('WARN', 'Bekräftelse till gäst misslyckades', err.message); return false; }
}

/** Säljaren på kvittot (bokföringslagen/mervärdesskattelagen: namn, org.nr, adress, datum, varor, moms). */
const SELLER = { COMPANY: 'Hanami Family Sushi AB', ORGNR: '559471-3587', ADDRESS: 'Östergatan 53, 262 31 Ängelholm',
  EMAIL: 'kontakt@hanamisushibar.se', WEB: 'hanamisushibar.se' };
/** Momsregistreringsnummer: SE + org.nr + 01. Kan ändras med skriptegenskapen VAT_NR. */
function sellerVat_() { return prop_('VAT_NR') || 'SE' + SELLER.ORGNR.replace(/\D/g, '') + '01'; }

/** "1 603,77" – alltid två decimaler (kvitto/faktura) */
function krInv_(n) { return (Math.round(Number(n) * 100) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

/**
 * Kvitto/orderspecifikation som A4-dokument (blir PDF-bilaga). Uppfyller kraven för förenklad faktura
 * (mervärdesskattelagen 17 kap.): datum, nummer, säljarens namn, adress och momsreg.nr, varor, moms per skattesats, totalt.
 * Med köparens namn/adress blir den även en fullständig faktura.
 *   d = { title, no, date, payment, paid, items:[{name, qty, price}], tip, total, refunded, buyer:{name, orgnr, address} }
 */
function invoiceDoc_(d) {
  const vatPct = Number(prop_('STRIPE_VAT_PCT', 6)) || 6, tip = Number(d.tip) || 0, goods = Number(d.total) - tip;
  const vat = Math.round(goods * vatPct / (100 + vatPct) * 100) / 100, net = Math.round((goods - vat) * 100) / 100;
  const b = d.buyer || {}, cell = 'padding:7px 8px;border-bottom:1px solid #E6E1D6';
  const line = i => '<tr><td style="' + cell + '">' + esc_(i.name) + '</td><td style="' + cell + ';text-align:right">' + esc_(i.qty) +
    '</td><td style="' + cell + ';text-align:right">' + krInv_(i.price) + '</td><td style="' + cell + ';text-align:right">' + vatPct + ' %</td>' +
    '<td style="' + cell + ';text-align:right">' + krInv_(Number(i.qty) * Number(i.price)) + '</td></tr>';
  const sum = (k, v, strong) => '<tr><td style="padding:4px 0;color:#555">' + k + '</td><td style="padding:4px 0;text-align:right;' + (strong ? 'font-weight:700;font-size:16px' : '') + '">' + v + '</td></tr>';
  const meta = (k, v) => '<tr><td style="padding:2px 14px 2px 0;color:#777">' + k + '</td><td style="padding:2px 0">' + v + '</td></tr>';
  return '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,Helvetica,sans-serif;color:#1B2A3A;font-size:12px;margin:28px 34px">' +
    '<table style="width:100%;border-collapse:collapse"><tr>' +
      '<td style="vertical-align:top"><div style="font-size:22px;font-weight:700;color:#0F3D6E">' + esc_(APP.NAME) + '</div>' +
        '<div style="color:#555;margin-top:2px">' + esc_(SELLER.COMPANY) + '<br>' + esc_(SELLER.ADDRESS) + '</div></td>' +
      '<td style="vertical-align:top;text-align:right"><div style="font-size:26px;font-weight:700;letter-spacing:.04em">' + esc_(d.title.toUpperCase()) + '</div>' +
        '<table style="margin-left:auto;margin-top:6px;border-collapse:collapse">' +
          meta(d.paid ? 'Kvittonummer' : 'Ordernummer', '<b>' + esc_(d.no) + '</b>') + meta('Datum', esc_(d.date)) +
          meta('Betalning', esc_(d.payment) + (d.paid ? ' – betald' : '')) + '</table></td></tr></table>' +
    (b.name || b.orgnr || b.address ? '<div style="margin-top:20px;padding:10px 12px;background:#F7F4EE;border-radius:4px"><div style="color:#777;font-size:10px;letter-spacing:.12em;text-transform:uppercase">Köpare</div>' +
      '<div style="margin-top:3px"><b>' + esc_(b.name || '') + '</b>' + (b.orgnr ? '<br>Org.nr ' + esc_(b.orgnr) : '') + (b.address ? '<br>' + esc_(b.address) : '') + '</div></div>' : '') +
    '<table style="width:100%;border-collapse:collapse;margin-top:22px">' +
      '<tr style="background:#0F3D6E;color:#fff"><th style="padding:7px 8px;text-align:left">Beskrivning</th><th style="padding:7px 8px;text-align:right">Antal</th>' +
      '<th style="padding:7px 8px;text-align:right">À-pris</th><th style="padding:7px 8px;text-align:right">Moms</th><th style="padding:7px 8px;text-align:right">Belopp</th></tr>' +
      (d.items || []).map(line).join('') +
      (tip ? '<tr><td style="' + cell + '">Dricks</td><td style="' + cell + ';text-align:right">1</td><td style="' + cell + ';text-align:right">' + krInv_(tip) + '</td><td style="' + cell + ';text-align:right">0 %</td><td style="' + cell + ';text-align:right">' + krInv_(tip) + '</td></tr>' : '') +
    '</table>' +
    '<table style="width:46%;margin-left:auto;margin-top:12px;border-collapse:collapse">' +
      sum('Summa exkl. moms', krInv_(net + tip) + ' kr') + sum('Moms ' + vatPct + ' % (underlag ' + krInv_(net) + ' kr)', krInv_(vat) + ' kr') +
      (tip ? sum('Dricks, momsfri', krInv_(tip) + ' kr') : '') +
      '<tr><td colspan="2" style="border-top:2px solid #1B2A3A;padding:0"></td></tr>' +
      sum(d.paid ? 'Totalt betalt (SEK)' : 'Att betala (SEK)', krInv_(d.total) + ' kr', true) +
      (d.refunded ? sum('Återbetalt', '−' + krInv_(d.refunded) + ' kr') : '') +
    '</table>' +
    (d.paid ? '' : '<p style="margin-top:14px;color:#777">Betalningen görs i restaurangen – kvittot från kassan är det giltiga kvittot.</p>') +
    '<div style="margin-top:34px;padding-top:10px;border-top:1px solid #E6E1D6;color:#666;font-size:10.5px;line-height:1.6">' +
      '<b>' + esc_(SELLER.COMPANY) + '</b> · Org.nr ' + SELLER.ORGNR + ' · Momsreg.nr ' + sellerVat_() + ' · Godkänd för F-skatt<br>' +
      esc_(SELLER.ADDRESS) + ' · Tel ' + esc_(APP.PHONE) + ' · ' + esc_(SELLER.EMAIL) + ' · ' + esc_(SELLER.WEB) +
    '</div></body></html>';
}

/** Dokumentet som PDF-bilaga, t.ex. "Kvitto-H1234.pdf". */
function invoicePdf_(d) {
  return Utilities.newBlob(invoiceDoc_(d), 'text/html', d.no + '.html').getAs('application/pdf').setName(d.title + '-' + d.no + '.pdf');
}

/** "1 234,50" – svensk formatering med två decimaler när det behövs */
function krKv_(n) { const v = Math.round(Number(n) * 100) / 100; return (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

/** Kvittodelen för betalda onlinebeställningar: moms 6 % ingår i maten, dricks är momsfri. */
function receiptHtml_(o) {
  const vatPct = Number(prop_('STRIPE_VAT_PCT', 6)) || 6, tip = Number(o.tip) || 0, goods = Number(o.total) - tip;
  const vat = Math.round(goods * vatPct / (100 + vatPct) * 100) / 100, ex = Math.round((goods - vat) * 100) / 100;
  const r = (k, v, strong) => '<tr><td style="padding:3px 0;color:#4C5B6B">' + k + '</td><td style="padding:3px 0;text-align:right;color:#1B2A3A">' + (strong ? '<b>' + v + '</b>' : v) + '</td></tr>';
  return '<div style="margin-top:20px;border:1px solid #E5D6B8;border-radius:3px;padding:14px 16px;font-size:14px">' +
    '<div style="font:600 11px/1 sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#9A7732;margin-bottom:10px">Kvitto</div>' +
    '<table style="width:100%;border-collapse:collapse">' +
      r('Säljare', esc_(SELLER.COMPANY)) + r('Org.nr', SELLER.ORGNR) + r('Momsreg.nr', sellerVat_()) + r('Adress', esc_(SELLER.ADDRESS)) +
      r('Kvittonummer', esc_(o.no)) + r('Datum', now_('yyyy-MM-dd HH:mm')) +
      r('Betalning', o.payment === 'online-swish' ? 'Swish (betald)' : 'Kort online (betald)') +
      r('Varor exkl. moms', krKv_(ex) + ' kr') + r('Moms ' + vatPct + ' %', krKv_(vat) + ' kr') +
      (tip ? r('Dricks (ingen moms)', krKv_(tip) + ' kr') : '') +
      r('Totalt betalt', krKv_(o.total) + ' kr', true) +
    '</table></div>';
}

/** Bekräftelse – och kvitto när beställningen är betald online – efter en beställning. */
function mailOrderConfirmation_(o) {
  const isTable = o.kind === 'table', paid = isPaidOnline_(o);
  const rows = o.items.map(i =>
    '<tr><td style="padding:10px 0;border-top:1px solid #EFE7E9">' +
      '<b style="color:#1B2A3A">' + i.qty + ' × ' + esc_(i.name) + '</b>' +
      (i.note ? '<div style="color:#4C5B6B;font-size:13px;margin-top:3px">↳ ' + esc_(i.note) + '</div>' : '') +
    '</td><td style="padding:10px 0;border-top:1px solid #EFE7E9;text-align:right;white-space:nowrap;color:#9A7732">' +
      (i.qty * i.price) + ' kr</td></tr>').join('');
  const body =
    '<p style="margin:0 0 6px;color:#4C5B6B">Tack ' + esc_(o.name || '') + '! Vi har tagit emot din beställning.</p>' +
    '<div style="font:400 30px/1.2 Georgia,serif;color:#0F3D6E;margin:14px 0 4px">' + esc_(o.no) + '</div>' +
    '<div style="font-size:15px;color:#1B2A3A;margin-bottom:18px">' +
      (isTable ? 'Bord ' + esc_(o.table) + ' – maten kommer till bordet.' : 'Hämtas ' + esc_(o.when) + ' på ' + esc_(APP.STREET) + '.') + '</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:15px">' + rows +
      (o.tip ? '<tr><td style="padding:10px 0;border-top:1px solid #EFE7E9;color:#4C5B6B">Dricks</td>' +
        '<td style="padding:10px 0;border-top:1px solid #EFE7E9;text-align:right;color:#9A7732">' + o.tip + ' kr</td></tr>' : '') +
      '<tr><td style="padding:12px 0;border-top:2px solid #1B2A3A;font-size:17px"><b>Summa</b></td>' +
      '<td style="padding:12px 0;border-top:2px solid #1B2A3A;text-align:right;font-size:17px"><b>' + o.total + ' kr</b></td></tr></table>' +
    (o.message ? '<div style="margin-top:16px;background:#FBEEF2;border-radius:3px;padding:12px 14px;font-size:14px;color:#1B2A3A"><b>Meddelande till köket:</b><br>' + esc_(o.message) + '</div>' : '') +
    '<p style="margin:18px 0 0;color:#4C5B6B;font-size:14px">' +
      (paid ? '<b style="color:#1F6B42">Betald online</b> med ' + (o.payment === 'online-swish' ? 'Swish' : 'kort') + '. Spara mejlet – det är ditt kvitto.'
            : 'Betalning: ' + (o.payment === 'kort' ? 'kort i kassan' : 'Swish') + (isTable ? ' när ni går' : ' vid hämtning') + '.') + '</p>' +
    (paid ? receiptHtml_(o) : '') +
    '<p style="margin:10px 0 0;color:#7A8794;font-size:13px">Behöver du ändra eller avboka? Ring oss på ' + esc_(APP.PHONE) + ' så löser vi det.</p>';
  const text = [APP.NAME, 'Bestallning ' + o.no,
    isTable ? 'Bord ' + o.table : 'Hamtas ' + o.when].concat(
    o.items.map(i => i.qty + ' x ' + i.name + (i.note ? ' (' + i.note + ')' : '')),
    ['Summa: ' + o.total + ' kr'],
    paid ? ['', 'KVITTO', SELLER.COMPANY + ', org.nr ' + SELLER.ORGNR, SELLER.ADDRESS, 'Kvittonummer ' + o.no + ', ' + now_('yyyy-MM-dd HH:mm'),
      'Betalning: ' + (o.payment === 'online-swish' ? 'Swish' : 'kort online') + ' (betald)',
      'Moms ' + (Number(prop_('STRIPE_VAT_PCT', 6)) || 6) + ' % ingar: ' + krKv_((Number(o.total) - (Number(o.tip) || 0)) * (Number(prop_('STRIPE_VAT_PCT', 6)) || 6) / (100 + (Number(prop_('STRIPE_VAT_PCT', 6)) || 6))) + ' kr'] : [APP.STREET + ', Angelholm'],
    [APP.PHONE]).join('\n');
  let pdf = null;
  if (paid) try { pdf = invoicePdf_({ title: 'Kvitto', no: o.no, date: now_('yyyy-MM-dd HH:mm'), paid: true,
    payment: o.payment === 'online-swish' ? 'Swish online' : 'Kort online', items: o.items, tip: o.tip, total: o.total }); }
    catch (e) { log_('WARN', 'Kvitto-PDF', e.message); }
  return sendGuestMail_(o.email,
    APP.NAME + ': ' + (paid ? 'kvitto och bekräftelse ' : 'bekräftelse ') + o.no + (isTable ? '' : ' – hämtas ' + o.when),
    guestMail_({ eyebrow: (isTable ? 'Beställning till bordet' : 'Beställning för hämtning') + (paid ? ' · kvitto' : ''), body: body }), text, pdf ? [pdf] : null);
}

/** En beställning ur arket – eller ur arkivet (Städning flyttar order äldre än 30 dagar). */
function orderByNo_(no) {
  const hit = rows_(sheet_(SHEET.ORDERS)).filter(r => r['Ordernr'] === no)[0];
  if (hit) return hit;
  const id = prop_('ARCHIVE_ID');
  if (!id) return null;
  try { const a = SpreadsheetApp.openById(id).getSheetByName(SHEET.ORDERS); return a ? rows_(a).filter(r => r['Ordernr'] === no)[0] || null : null; }
  catch (e) { log_('WARN', 'Kvitto', 'Arkivet: ' + e.message); return null; }
}

const krNum_ = v => Number(String(v == null ? '' : v).replace(/[^\d,.-]/g, '').replace(',', '.')) || 0;

/**
 * Köksvyn → 🧾 Kvitto: mejlar kvitto (kopia) för en beställning till valfri adress, t.ex. när gästen ber om det i efterhand.
 * Betald (online eller markerad Betald) → "Kvitto". Annars "Orderspecifikation" – kassakvittot gäller då.
 * buyer = valfri köpare/företag som skrivs på kvittot.
 */
function mailReceiptCopy_(no, to, buyer) {
  buyer = typeof buyer === 'object' && buyer ? buyer : { name: String(buyer || '') };
  if (!/^H\d+$/.test(no)) throw new ApiError(400, 'Ogiltigt ordernummer.');
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(to)) throw new ApiError(400, 'Ange en giltig e-postadress.');
  const r = orderByNo_(no);
  if (!r) throw new ApiError(404, 'Hittar inte ' + no + '.');
  const items = safeJson_(r['Rader (data)']) || [];
  const payment = String(r['Betalning'] || ''), online = /^Online/.test(payment) || /^pi_/.test(r['Stripe'] || '');
  const paid = online || !!r['Betald'];
  const total = krNum_(r['Summa']), tip = krNum_(r['Dricks']), refunded = krNum_(r['Återbetald']);
  const vatPct = Number(prop_('STRIPE_VAT_PCT', 6)) || 6, goods = total - tip;
  const vat = Math.round(goods * vatPct / (100 + vatPct) * 100) / 100, ex = Math.round((goods - vat) * 100) / 100;
  const date = String(r['Mottagen'] || '').slice(0, 16), title = paid ? 'Kvitto' : 'Orderspecifikation';
  const tr = (k, v, strong) => '<tr><td style="padding:4px 0;color:#4C5B6B">' + k + '</td><td style="padding:4px 0;text-align:right;color:#1B2A3A">' + (strong ? '<b>' + v + '</b>' : v) + '</td></tr>';
  const lines = items.map(i => '<tr><td style="padding:8px 0;border-top:1px solid #EFE7E9">' + esc_(i.qty) + ' × ' + esc_(i.name) + '</td>' +
    '<td style="padding:8px 0;border-top:1px solid #EFE7E9;text-align:right;white-space:nowrap">' + krKv_(Number(i.qty) * Number(i.price)) + ' kr</td></tr>').join('');
  const body =
    '<div style="font:400 28px/1.2 Georgia,serif;color:#0F3D6E;margin:4px 0 2px">' + title + ' ' + esc_(no) + '</div>' +
    '<p style="margin:0 0 16px;color:#4C5B6B">' + (paid ? 'Tack för ditt köp hos ' + esc_(APP.NAME) + '!' : 'Specifikation av din beställning hos ' + esc_(APP.NAME) + '.') + '</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
      tr('Säljare', esc_(SELLER.COMPANY)) + tr('Org.nr', SELLER.ORGNR) + tr('Adress', esc_(SELLER.ADDRESS)) +
      tr('Momsreg.nr', sellerVat_()) +
      (buyer.name ? tr('Köpare', esc_(buyer.name) + (buyer.orgnr ? ', org.nr ' + esc_(buyer.orgnr) : '')) : '') +
      tr(paid ? 'Kvittonummer' : 'Ordernummer', esc_(no)) + tr('Datum', esc_(date)) + tr('Betalning', esc_(payment) + (paid ? ' (betald)' : '')) +
    '</table>' +
    '<table style="width:100%;border-collapse:collapse;font-size:15px;margin-top:14px">' + lines +
      (tip ? '<tr><td style="padding:8px 0;border-top:1px solid #EFE7E9">Dricks</td><td style="padding:8px 0;border-top:1px solid #EFE7E9;text-align:right">' + krKv_(tip) + ' kr</td></tr>' : '') +
      '<tr><td style="padding:10px 0;border-top:2px solid #1B2A3A"><b>Totalt</b></td><td style="padding:10px 0;border-top:2px solid #1B2A3A;text-align:right"><b>' + krKv_(total) + ' kr</b></td></tr>' +
    '</table>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:6px">' +
      tr('Varor exkl. moms', krKv_(ex) + ' kr') + tr('Moms ' + vatPct + ' %', krKv_(vat) + ' kr') +
      (tip ? tr('Dricks (ingen moms)', krKv_(tip) + ' kr') : '') +
      (refunded ? tr('Återbetalt', '−' + krKv_(refunded) + ' kr') : '') +
    '</table>' +
    (paid ? '' : '<p style="margin:16px 0 0;color:#7A8794;font-size:13px">Betalningen görs i restaurangen – kvittot från kassan är det giltiga kvittot.</p>') +
    '<p style="margin:16px 0 0;color:#4C5B6B;font-size:13px">' + (paid ? 'Kvittot' : 'Orderspecifikationen') + ' finns som PDF i bilagan.</p>' +
    '<p style="margin:16px 0 0;color:#7A8794;font-size:13px">Frågor? Ring oss på ' + esc_(APP.PHONE) + '.</p>';
  const text = [APP.NAME + ' – ' + title + ' ' + no, SELLER.COMPANY + ', org.nr ' + SELLER.ORGNR + ', momsreg.nr ' + sellerVat_(), SELLER.ADDRESS, buyer.name ? 'Köpare: ' + buyer.name + (buyer.orgnr ? ', org.nr ' + buyer.orgnr : '') : '',
    'Datum: ' + date, 'Betalning: ' + payment + (paid ? ' (betald)' : '')].concat(
    items.map(i => i.qty + ' x ' + i.name + '  ' + krKv_(Number(i.qty) * Number(i.price)) + ' kr'),
    [tip ? 'Dricks: ' + krKv_(tip) + ' kr' : '', 'Totalt: ' + krKv_(total) + ' kr', 'Varav moms ' + vatPct + ' %: ' + krKv_(vat) + ' kr',
     refunded ? 'Aterbetalt: ' + krKv_(refunded) + ' kr' : '', APP.PHONE]).filter(Boolean).join('\n');
  const html = guestMail_({ eyebrow: title, body: body });
  const pdf = invoicePdf_({ title: title, no: no, date: date, payment: payment, paid: paid, items: items, tip: tip, total: total, refunded: refunded, buyer: buyer });
  try { MailApp.sendEmail({ to: to, subject: APP.NAME + ': ' + title.toLowerCase() + ' ' + no + ' (' + date.slice(0, 10) + ')', htmlBody: html, body: text, name: APP.NAME,
    replyTo: prop_('NOTIFY_EMAIL') || undefined, attachments: [pdf] }); }
  catch (e) { throw new ApiError(502, 'Mejlet kunde inte skickas: ' + e.message); }
  log_('INFO', 'Kvitto', title + ' ' + no + ' skickat till ' + to);
  return { ok: true, no: no, to: to, title: title, total: total };
}

/** Kvittensmejl efter en bordsbokning (förfrågan – bordet är inte bekräftat än). */
function mailBookingConfirmation_(o) {
  const body =
    '<p style="margin:0 0 6px;color:#4C5B6B">Tack ' + esc_(o.name) + '! Vi har tagit emot din bokningsförfrågan.</p>' +
    '<div style="font:400 30px/1.2 Georgia,serif;color:#0F3D6E;margin:14px 0 4px">' + esc_(o.no) + '</div>' +
    '<table style="font-size:15px;color:#1B2A3A;margin-top:10px">' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">När</td><td>' + esc_(o.when) + '</td></tr>' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Sällskap</td><td>' + esc_(o.guests) + ' personer</td></tr>' +
      (o.message ? '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Meddelande</td><td>' + esc_(o.message) + '</td></tr>' : '') +
    '</table>' +
    '<div style="margin-top:18px;background:#FBEEF2;border-radius:3px;padding:12px 14px;font-size:14px;color:#1B2A3A">' +
      'Bordet är bokat först när du fått vår bekräftelse. Vi hör av oss så snart vi kan.</div>' +
    '<p style="margin:14px 0 0;color:#7A8794;font-size:13px">Behöver du ändra eller avboka? Ring oss på ' + esc_(APP.PHONE) + '.</p>';
  const text = [APP.NAME, 'Bokningsforfragan ' + o.no, o.when, o.guests + ' personer',
    'Bordet ar bokat forst nar du fatt var bekraftelse.', APP.STREET + ', Angelholm', APP.PHONE].join('\n');
  return sendGuestMail_(o.email, APP.NAME + ': bokningsförfrågan ' + o.no + ' – ' + o.when,
    guestMail_({ eyebrow: 'Bordsbokning', body: body }), text);
}

/** Mejl när köket tryckt Klar: maten väntar på att hämtas. */
function mailOrderReady_(o) {
  if (!o.email) return false;
  const body =
    '<p style="margin:0 0 6px;color:#4C5B6B">Hej ' + esc_(o.name || '') + '!</p>' +
    '<div style="font:400 26px/1.25 Georgia,serif;color:#1F6B42;margin:10px 0 6px">Din mat är klar att hämta ✓</div>' +
    '<div style="font:400 30px/1.2 Georgia,serif;color:#0F3D6E;margin:12px 0 4px">' + esc_(o.no) + '</div>' +
    '<p style="margin:8px 0 0;color:#1B2A3A">Välkommen till <b>' + esc_(APP.STREET) + ', Ängelholm</b>. Säg ditt ordernummer i kassan.</p>' +
    '<p style="margin:16px 0 0;color:#7A8794;font-size:13px">Frågor? Ring oss på ' + esc_(APP.PHONE) + '.</p>';
  const text = [APP.NAME, 'Din mat ar klar att hamta! Order ' + o.no, APP.STREET + ', Angelholm', APP.PHONE].join('\n');
  return sendGuestMail_(o.email, APP.NAME + ': din mat är klar att hämta – ' + o.no, guestMail_({ eyebrow: 'Klar att hämta', body: body }), text);
}

/** Mejl när restaurangen bekräftat bokningen (köksvyn eller Status i arket). */
function mailBookingConfirmed_(o) {
  if (!o.email) return false;
  const body =
    '<p style="margin:0 0 6px;color:#4C5B6B">Hej ' + esc_(o.name || '') + '!</p>' +
    '<div style="font:400 26px/1.25 Georgia,serif;color:#1F6B42;margin:10px 0 6px">Ditt bord är bokat ✓</div>' +
    '<p style="margin:0 0 4px;color:#1B2A3A">Vi har bekräftat din bokning och ser fram emot att träffa dig.</p>' +
    '<table style="font-size:15px;color:#1B2A3A;margin-top:14px">' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Bokning</td><td><b>' + esc_(o.no) + '</b></td></tr>' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">När</td><td><b>' + esc_(o.when) + '</b></td></tr>' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Sällskap</td><td>' + esc_(o.guests) + ' personer</td></tr>' +
      '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Adress</td><td>' + esc_(APP.STREET) + ', Ängelholm</td></tr>' +
      (o.message ? '<tr><td style="padding:4px 16px 4px 0;color:#7A8794">Ditt meddelande</td><td>' + esc_(o.message) + '</td></tr>' : '') +
    '</table>' +
    '<p style="margin:18px 0 0;color:#7A8794;font-size:13px">Blir ni sena eller behöver ändra eller avboka? Ring oss på ' + esc_(APP.PHONE) + '.</p>';
  const text = [APP.NAME, 'Ditt bord ar bokat! Bokning ' + o.no, o.when, o.guests + ' personer', APP.STREET + ', Angelholm',
    'Andra eller avboka: ' + APP.PHONE].join('\n');
  return sendGuestMail_(o.email, APP.NAME + ': ditt bord är bokat – ' + o.when, guestMail_({ eyebrow: 'Bokning bekräftad', body: body }), text);
}

/** Mejl när restaurangen inte kan ta emot bokningen. */
function mailBookingDeclined_(o) {
  if (!o.email) return false;
  const body =
    '<p style="margin:0 0 6px;color:#4C5B6B">Hej ' + esc_(o.name || '') + '!</p>' +
    '<p style="margin:10px 0;color:#1B2A3A">Tyvärr har vi inget bord ledigt <b>' + esc_(o.when) + '</b> (bokning ' + esc_(o.no) + ').</p>' +
    '<p style="margin:0;color:#1B2A3A">Ring oss på <a href="tel:' + esc_(APP.PHONE) + '" style="color:#1873BC">' + esc_(APP.PHONE) + '</a> så hittar vi en annan tid. Välkommen åter!</p>';
  const text = [APP.NAME, 'Tyvarr inget bord ledigt ' + o.when + ' (bokning ' + o.no + ').', 'Ring ' + APP.PHONE + ' sa hittar vi en annan tid.'].join('\n');
  return sendGuestMail_(o.email, APP.NAME + ': din bokning ' + o.when, guestMail_({ eyebrow: 'Bordsbokning', body: body }), text);
}

/** 46elks. Returnerar true om skickat. */
/**
 * Sms till gästen. Två sätt (Skriptegenskaper):
 *   1. Egen Android-telefon med appen "SMS Gateway for Android" (sms-gate.app) – sms:en går ut via telefonens
 *      abonnemang (fria sms = ingen kostnad per sms). Avsändare blir telefonens nummer.
 *        SMSGATE_USER, SMSGATE_PASSWORD  – visas i appen under "Cloud server"
 *        SMSGATE_URL                     – valfritt, standard https://api.sms-gate.app/3rdparty/v1/message
 *   2. 46elks (betalt per sms, avsändarnamn "Hanami"): ELKS_USER, ELKS_PASSWORD, SMS_FROM
 * Är båda inställda används telefonen först och 46elks som reserv om telefonen inte svarar.
 */
function sms_(to, message) {
  // Restaurangen använder bara e-post till gästerna (beslut 2026-11-05). Sms skickas bara om SMS_ENABLED = on.
  if (prop_('SMS_ENABLED') !== 'on') return false;
  if (!to) return false;
  if (prop_('SMSGATE_USER') && prop_('SMSGATE_PASSWORD') && smsGate_(to, message)) return true;
  return smsElks_(to, message);
}

function smsGate_(to, message) {
  try {
    const res = UrlFetchApp.fetch(prop_('SMSGATE_URL', 'https://api.sms-gate.app/3rdparty/v1/message'), {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify({ message: message, phoneNumbers: [String(to)] }),
      headers: { Authorization: 'Basic ' + Utilities.base64Encode(prop_('SMSGATE_USER') + ':' + prop_('SMSGATE_PASSWORD')) },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 300) { log_('WARN', 'Sms via telefonen misslyckades', res.getResponseCode() + ' ' + res.getContentText().slice(0, 200)); return false; }
    return true;
  } catch (err) { log_('WARN', 'Sms via telefonen fel', err.message); return false; }
}

function smsElks_(to, message) {
  const user = prop_('ELKS_USER'), pass = prop_('ELKS_PASSWORD');
  if (!user || !pass) return false;
  try {
    const res = UrlFetchApp.fetch('https://api.46elks.com/a1/sms', {
      method: 'post',
      payload: { from: prop_('SMS_FROM', 'Hanami'), to: String(to), message: message },
      headers: { Authorization: 'Basic ' + Utilities.base64Encode(user + ':' + pass) },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 300) { log_('WARN', 'Sms misslyckades', res.getResponseCode() + ' ' + res.getContentText()); return false; }
    return true;
  } catch (err) { log_('WARN', 'Sms fel', err.message); return false; }
}
