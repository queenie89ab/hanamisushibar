/**
 * Webbapp: all trafik kommer från Vercel som POST med { secret, action, payload }.
 * Svar: { ok: true, ...data } eller { ok: false, status, error }.
 */

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function doPost(e) {
  let req = {};
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    checkSecret_(req.secret);
    const handler = ACTIONS[req.action];
    if (!handler) throw new ApiError(400, 'Okänd action: ' + req.action);
    return json_(Object.assign({ ok: true }, handler(req.payload || {})));
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) log_('ERROR', 'API ' + (req.action || '?'), (err.stack || err.message));
    return json_({ ok: false, status: status, error: err.message });
  }
}

function doGet() {
  return json_({ ok: true, service: APP.NAME, time: now_() });
}

const ACTIONS = {
  health:        () => ({ sheet: SpreadsheetApp.getActive().getName(), time: now_(), sms: !!prop_('ELKS_USER'), email: !!prop_('NOTIFY_EMAIL'),
                          rows: { orders: Math.max(0, sheet_(SHEET.ORDERS).getLastRow() - 1), bookings: Math.max(0, sheet_(SHEET.BOOKINGS).getLastRow() - 1), log: Math.max(0, sheet_(SHEET.LOG).getLastRow() - 1) },
                          cleanup: cleanupEnabled_() ? 'on' : 'dry-run', ordering: ordering_().open ? 'open' : 'closed' }),
  menu:          () => ({ menu: menuForWeb_() }),
  availability:  () => ({ items: availability_(), leadMinutes: lead_(), ordering: ordering_() }),
  order:         p => withLock_(() => createOrder_(p)),
  booking:       p => withLock_(() => createBooking_(p)),
  adminOrders:   p => ({ orders: listOrders_(p.date), sheetUrl: SpreadsheetApp.getActive().getUrl() }),
  adminBookings: p => ({ bookings: listBookings_(p.from), sheetUrl: SpreadsheetApp.getActive().getUrl() }),
  adminStatus:   p => withLock_(() => setStatus_(p.kind, p.no, p.status)),
  adminMenu:     () => ({ menu: menuForKitchen_() }),
  adminSoldOut:  p => withLock_(() => setSoldOut_(p.id, !!p.soldOut)),
  adminLead:     p => withLock_(() => setLead_(p.minutes)),
  applyMenuPatches: p => withLock_(() => applyMenuPatches_(p.patches)),
  adminPaid:     p => withLock_(() => setPaid_(p.no, !!p.paid)),
  adminReceipt:  p => mailReceiptCopy_(String(p.no || ''), String(p.email || '').trim(), { name: String(p.buyer || '').trim().slice(0, 120),
                   orgnr: String(p.buyerOrgnr || '').trim().slice(0, 20), address: String(p.buyerAddress || '').trim().slice(0, 200) }),
  adminSettings: () => ({ leadMinutes: lead_(), ordering: ordering_() }),
  adminOrdering: p => withLock_(() => setOrdering_(!!p.open, p.message)),
  // onlinebetalning via Stripe (Pay.js) – anropas bara av Vercel
  payPending:    p => withLock_(() => payPending_(p)),
  paySession:    p => paySession_(p),
  payConfirm:    p => withLock_(() => payConfirm_(p)),
  payFail:       p => payFail_(p),
  payStatus:     p => payStatus_(p),
  // återbetalning (Refund.js) – pengarna flyttas av Vercel/Stripe, här antecknas resultatet
  refundInfo:    p => orderForRefund_(p.no),
  refunded:      p => withLock_(() => setRefunded_(p)),
  // omsättningsrapport (Report.js) – köksvyn → Rapport
  reportOrders:  p => reportOrders_(p.from, p.to),
  // skrivarbryggan (print-bridge/)
  printQueue:    () => ({ jobs: printQueue_() }),
  printJob:      p => ({ job: printJob_(p.no) }),
  printDone:     p => ({ no: markPrinted_(p.no, true) }),
  printAgain:    p => ({ no: markPrinted_(p.no, false) })
};

function checkSecret_(given) {
  const real = prop_('API_SECRET');
  if (!real) throw new ApiError(500, 'API_SECRET saknas. Kör setup().');
  // jämför hash för konstant tid
  const h = s => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s || '')));
  if (h(given) !== h(real)) throw new ApiError(401, 'Obehörig.');
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new ApiError(503, 'Många beställningar just nu. Försök igen om en stund.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function now_(fmt) { return Utilities.formatDate(new Date(), APP.TZ, fmt || 'yyyy-MM-dd HH:mm'); }

/** Skriver en rad i fliken Logg. Loggen hålls under 3000 rader: blir den större kapas den till 1000 i ETT anrop
 *  (den nattliga städningen tar annars bort gamla rader). Får aldrig stoppa det som anropade. */
function log_(level, event, details) {
  const line = [now_('yyyy-MM-dd HH:mm:ss'), level, event, String(details || '').slice(0, 5000)];
  console.log(line.join(' · '));
  try {
    const sh = sheet_(SHEET.LOG), last = sh.getLastRow();
    if (last > 3000) sh.deleteRows(2, last - 1000);
    sh.appendRow(line);
  } catch (e) { console.error('log_: ' + e.message); }
}
