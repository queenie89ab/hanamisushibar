// Öppettider och regler. Används av både webbplatsen (vid bygget) och servern.
const settings = {
  name: "Hanami Sushi Bar",
  company: "Hanami Family Sushi AB",   // juridiskt företag – visas i köpvillkor och sidfot
  orgnr: "559471-3587",
  phone: "0431-472999",
  address: "Östergatan 53, 262 31 Ängelholm",
  siteHost: "hanamisushibar.se",
  email: "kontakt@hanamisushibar.se",
  swish: "1231874809",                 // Swish-nummer (företag) som gästen betalar till (manuell Swish i kassan)
  // Onlinebetalning via Stripe (Q89 Pay): kort, Apple Pay och Google Pay direkt i beställningen.
  // Kräver STRIPE_SECRET_KEY + STRIPE_ACCOUNT på Vercel (annars svarar /api/pay 503). Aktiverad 2026-10-12.
  payOnline: true,
  // Manuell Swish till numret ovan (gästen swishar själv, köket bockar "Betald"). false = dold medan Swish Handel
  // ordnas – då betalar alla med kort online. Visas ändå automatiskt om onlinebetalningen är avstängd (payOnline false),
  // så att det alltid finns ett sätt att betala.
  paySwish: false,
  // Swish Handel med API (nummer SWISH_PAYEE på Vercel): gästen betalar i Swish-appen, ordern skickas till köket först
  // när Swish bekräftat. Visas bara när SWISH_CERT/SWISH_KEY/SWISH_PAYEE finns på Vercel. Ingen plattformsavgift.
  // Avstängd 2026-12-16 på begäran – gästerna betalar med kort online. true = Swish visas igen.
  swishApi: false,
  // Rapporten (köksvyn, CSV, e-post) räknar från och med den här dagen – allt före var test.
  reportFrom: "2026-10-13",
  instagram: "hanamisushi99999",
  timezone: "Europe/Stockholm",
  // veckodag (0 = söndag) -> [öppnar, stänger] i hela timmar, null = stängt
  hours: { 0: null, 1: [11, 20], 2: [11, 20], 3: [11, 20], 4: [11, 20], 5: [11, 20], 6: [12, 20] },
  // Semester: stängt from–to (båda dagarna med). Under semestern går det inte att beställa online, bokningar
  // de dagarna nekas med texten nedan, skrivaren vilar, och en rad om semestern visas överst på sidorna
  // (från 3 veckor före). Ta bort eller ändra datumen när nästa semester är bestämd.
  semester: { from: "2026-12-29", to: "2027-01-16", text: "Vi har semesterstängt 29 december – 16 januari. Välkommen åter måndag 18 januari!" },
  // enstaka stängda dagar, t.ex. helgdagar: ["2026-12-24", "2026-12-25"] (semesterdagarna läggs till automatiskt nedan)
  closedDates: [],
  // enstaka EXTRA öppna dagar (t.ex. en söndag) -> [öppnar, stänger]. Går före hours och closedDates.
  openDates: { "2026-11-29": [11, 20] },
  lunch: { days: [1, 2, 3, 4, 5], from: 11, to: 14 },
  happyHour: { from: 16, to: 17 },
  pickupLeadMinutes: 30,   // tidigaste hämtning från nu
  pickupDaysAhead: 3,      // hur många dagar framåt man kan beställa
  bookingDaysAhead: 60,
  maxBookingGuests: 8,
  tableCount: 16,          // antal bord (för QR-koder i köksvyn)
  // Allergener som kan förekomma i köket – visas vid önskemål och i meddelandet till köket
  allergens: ["fisk", "skaldjur (räka, krabba)", "blötdjur", "ägg", "mjölk", "soja", "vete/gluten", "sesam", "senap", "sulfit"],
  // Tecken per rad på kvittoskrivaren, font A. Epson TM-m30III med 58 mm papper: 32 (uppmätt på kvitto, 384 punkter);
  // 80 mm papper: 48.
  // Skrivaren måste också vara inställd på 58 mm (pappersbreddsinställningen + distansen i pappersfacket).
  // Kan tillfälligt styras med miljövariabeln RECEIPT_WIDTH på Vercel utan kodändring.
  receiptWidth: Number(process.env.RECEIPT_WIDTH) || 32
};

// Semesterdagarna räknas som stängda dagar överallt (bokning, upphämtningstider, skrivaren, köksvyn).
if (settings.semester && settings.semester.from && settings.semester.to) {
  const d = new Date(settings.semester.from + "T12:00:00Z"), end = new Date(settings.semester.to + "T12:00:00Z");
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    if (!settings.closedDates.includes(iso)) settings.closedDates.push(iso);
  }
}

/** true om datumet (YYYY-MM-DD) ligger i semestern. */
export function inSemester(date) {
  const s = settings.semester;
  return !!(s && s.from && s.to && date >= s.from && date <= s.to);
}

export default settings;
