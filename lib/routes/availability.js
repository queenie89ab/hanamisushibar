// GET /api/availability – aktuella priser, "slut idag", köksvyns förberedelsetid och om Swish Handel är på. Cachas 60 s i Vercels CDN.
import { gas } from "../gas.js";
import { wrap, send, nowLocal } from "../util.js";
import settings, { inSemester } from "../../data/settings.js";
import { swishConfigured } from "../swish.js";

export default wrap(async (req, res) => {
  const r = await gas("availability", {}, { timeout: 12000 });
  // Semester: beställningen är stängd på webben oavsett köksvyns brytare
  const ordering = inSemester(nowLocal().date) ? { open: false, message: settings.semester.text } : (r.ordering || { open: true });
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
  send(res, 200, { ok: true, items: r.items, leadMinutes: r.leadMinutes || 0, ordering,
    swishApi: !!settings.swishApi && swishConfigured() });
});
