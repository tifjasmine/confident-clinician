/* "What's Your Stuck Spot?" quiz (free lead magnet -> Clinical Confidence Lab).
   POST { action:"submit", first, email, result, scores, answers, source } -> { ok }   saves to Airtable "Quiz Results"; Outlook automation emails the result
   POST { action:"buy", first, email }                                      -> { ok, pay } Week 1 $37 checkout (December offer), or { ok, paid }
   POST { action:"waitlist", first, email }                                 -> { ok }
   Result content is a DRAFT for Tiffany's review. Keys: AIRTABLE_LAB_TOKEN. */
const F = require("../lib/founding");

const BASE = process.env.AIRTABLE_LAB_BASE_ID || "appO3gcHI0Qc3e0OC";
const TABLE = process.env.AIRTABLE_QUIZ_TABLE_ID || "tbly41cfS0cafz4YW";
const RESULTS = ["The Overthinker", "The Peacekeeper", "The Perfectionist", "The Second-Guesser"];

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function at(path, method = "GET", body) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(`https://api.airtable.com/v0/${BASE}/${path}`, { method, headers: { Authorization: `Bearer ${process.env.AIRTABLE_LAB_TOKEN || process.env.AIRTABLE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 429) { await sleep(1100 * (i + 1)); continue; }
    if (!res.ok) { const e = new Error(`Airtable ${method} ${res.status}`); e.detail = (await res.text()).slice(0, 300); throw e; }
    return res.json();
  }
  throw new Error("Airtable rate limited");
}

exports.handler = async event => {
  if (event.httpMethod !== "POST") return json(405, { ok: false });
  if ((event.body || "").length > 8000) return json(413, { ok: false });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { ok: false }); }
  if (clip(b.website, 50)) return json(200, { ok: true }); /* honeypot */
  const email = F.cleanEmail(b.email), first = clip(b.first, 60);
  if (!email) return json(400, { ok: false, message: "Please add your email." });
  try {
    if (b.action === "submit") {
      if (!first) return json(400, { ok: false, message: "Please add your first name." });
      const result = RESULTS.includes(b.result) ? b.result : null;
      if (!result) return json(400, { ok: false });
      await at(TABLE, "POST", { records: [{ fields: { Email: email, "First name": first, Result: result, Scores: clip(b.scores, 200), Answers: clip(b.answers, 4000), Source: clip(b.source, 200), Test: F.isTest(email) } }], typecast: true });
      return json(200, { ok: true });
    }
    if (b.action === "buy") {
      if (!F.decOfferOpen()) return json(200, { ok: false, closed: true, message: "The December offer has ended. Join the waitlist instead!" });
      const r = await F.reserve({ email, first, source: F.QUIZ_SOURCE, noCap: true });
      try {
        const f = encodeURIComponent(`LOWER({Email})='${email.replace(/'/g, "\\'")}'`);
        const rows = (await at(`${TABLE}?pageSize=5&filterByFormula=${f}`)).records || [];
        if (rows.length) await at(TABLE, "PATCH", { records: rows.map(x => ({ id: x.id, fields: { "Clicked Lab offer": true } })) });
      } catch (e) { console.warn("quiz click flag", e.message); }
      if (r.paid) return json(200, { ok: true, paid: true });
      return json(200, { ok: true, pay: F.payPath(r.id) });
    }
    if (b.action === "waitlist") {
      await F.joinWaitlist({ email, first, source: F.QUIZ_SOURCE });
      return json(200, { ok: true });
    }
    return json(400, { ok: false });
  } catch (e) {
    console.error("stuck-spot-quiz", b.action, e.message, e.detail || "");
    return json(500, { ok: false, message: "Something went wrong. Please try again." });
  }
};
