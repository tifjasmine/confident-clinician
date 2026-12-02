/* Paid Practice Packs ($19) and the Supervisor Toolkit ($39).
   POST { action:"checkout", product }          -> { ok, url }  Stripe checkout
   POST { action:"claim", session_id }          -> { ok, t, product, link }  after payment: buyer row + private access link
   POST { action:"state", t }                   -> { ok, first, product, pack, saved }  pack content is only served to buyers
   POST { action:"save", t, text }              -> { ok }
   POST { action:"note"|"audio"|"transcribe"|"chat"|"wrap", t, ... }  same practice engine as the challenge
   Buyer rows: Airtable Lab base "Product Buyers". Clinical content (netlify/lib/packs.js) is a DRAFT for Tiffany's review. */
const crypto = require("crypto");
const F = require("../lib/founding");
const { PRODUCTS, PACKS, SERVER } = require("../lib/packs");

const BASE = process.env.AIRTABLE_LAB_BASE_ID || "appO3gcHI0Qc3e0OC";
const TABLE = process.env.AIRTABLE_BUYERS_TABLE_ID || "tblPGk0O5TTuZIfEQ";
const MODEL = process.env.LAB_AI_MODEL || "claude-sonnet-5-5";
const FAST = process.env.LAB_VOICE_MODEL || "claude-haiku-5-5";
const MAX_TURNS = 8;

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
const esc = v => String(v || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const findBy = async (field, value) => ((await at(`${TABLE}?maxRecords=1&filterByFormula=${encodeURIComponent(`{${field}}='${esc(value)}'`)}`)).records || [])[0] || null;
const keyFor = row => Object.keys(PRODUCTS).find(k => PRODUCTS[k].name === row.fields.Product);
const DATA = "App data (don't edit)";
/* Readable answers for Tiffany in Airtable, plus the app's own data. */
function readable(pack, saved) {
  const out = [];
  if (saved.pre || saved.post) out.push(`CHECK-INS\nConfidence before: ${saved.pre || "-"} / 10\nPrepared for next session: ${saved.post || "-"} / 10`);
  pack.items.forEach((it, i) => { if (saved[it.id]) out.push(`${i + 1} · ${it.kind.toUpperCase()} · ${it.name}, ${it.age}\n${saved[it.id]}`); });
  if (saved.feedback) out.push(`LIVE CHAT FEEDBACK\n${saved.feedback}`);
  return out.join("\n\n────────\n\n");
}
const withAnswers = (pack, saved) => ({ [DATA]: JSON.stringify(saved).slice(0, 90000), Answers: readable(pack, saved).slice(0, 90000) });
const linkFor = (origin, key, t) => PRODUCTS[key].kind === "pack" ? `${origin}/pack?t=${t}` : `${origin}${PRODUCTS[key].file}`;

async function claude(sys, messages, model, maxTokens) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(Object.assign({ model, max_tokens: Math.max(1500, maxTokens || 0), system: [{ type: "text", text: sys, cache_control: { type: "ephemeral" } }], messages },
      /sonnet|opus/.test(model) ? { thinking: { type: "between_tools" }, output_config: { effort: "low" } } : {})),
  });
  if (!res.ok) { const e = new Error(`Anthropic ${res.status}`); e.detail = (await res.text()).slice(0, 300); throw e; }
  const out = await res.json();
  if (out.stop_reason === "refusal") return "";
  return (out.content || []).filter(c => c.type === "text").map(c => c.text).join("").trim();
}

const VOICE = `You write as a warm, experienced clinical educator talking to a newer therapist. Plain, kind, specific. No jargon, no theory names, no named frameworks, no acronyms, no steps or models. Never grade or score. Never say "AI". Use "you".`;
const NOTE_SYS = `${VOICE}
A newer therapist wrote (or said) what they would say next to a fictional client. First, judge honestly how it would land with this client right now. Then write a short note back, 2 to 3 sentences, under 60 words, plain text:
- STRONG (fits the moment and would likely help): say specifically why it works, quoting a few of their words. Do not invent a problem or a "next time". You may add one optional idea that starts with "If you want to take it further," only if there is a genuinely useful next step.
- SOLID BUT COULD LAND BETTER: name what works (quote them), then one small, concrete thing to try, offered as an option.
- LIKELY TO BACKFIRE: kindly say how the client might hear it, then offer one alternative line.
If you're shown example responses that the trainee already saw, those are all considered good responses; a response that matches or closely echoes one is STRONG, so affirm it. Never contradict the notes they were already shown.
If the response is off-topic, blank, or a joke, kindly invite them to give it a real try in one sentence. If it is about a real client or person, remind them to keep it fictional.`;

const clipCache = {};
async function clipAudio(c) {
  const k = c.voice + c.text; if (clipCache[k]) return clipCache[k];
  let res;
  for (let n = 0; n < 3; n++) {
    res = await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(c.voice)}&encoding=mp3`, { method: "POST", headers: { Authorization: `Token ${process.env.TESTING_DEEPGRAM}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: c.text }) });
    if (res.ok) break; await sleep(400 * (n + 1));
  }
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  return (clipCache[k] = Buffer.from(await res.arrayBuffer()).toString("base64"));
}
async function stt(b64, mime) {
  const buf = Buffer.from(String(b64 || ""), "base64"); if (buf.length < 1200) return "";
  const go = type => fetch("https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&punctuate=true", { method: "POST", headers: { Authorization: `Token ${process.env.TESTING_DEEPGRAM}`, "Content-Type": type }, body: buf });
  let res = await go(clip(mime, 60) || "audio/webm"); if (res.status === 400) res = await go("audio/*");
  if (!res.ok) throw new Error(`STT ${res.status}`);
  const out = await res.json();
  return clip((((out.results || {}).channels || [])[0] || {}).alternatives?.[0]?.transcript, 1200);
}
const cleanHistory = h => (Array.isArray(h) ? h : []).slice(-2 * MAX_TURNS - 2).map(m => ({ who: m && m.who === "you" ? "you" : "client", text: clip(m && m.text, 600) })).filter(m => m.text);

const BRAND = { "branding_settings[display_name]": "The Confident Clinician", "branding_settings[background_color]": "#F6F2EB", "branding_settings[button_color]": "#98452F", "branding_settings[border_style]": "rounded", "branding_settings[font_family]": "lato", "branding_settings[icon][type]": "url", "branding_settings[icon][url]": "https://theconfidentclinician.me/apple-touch-icon.png" };

exports.handler = async event => {
  if (event.httpMethod !== "POST") return json(405, { ok: false });
  if ((event.body || "").length > 6000000) return json(413, { ok: false });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { ok: false }); }
  const origin = `${event.headers["x-forwarded-proto"] || "https"}://${event.headers.host}`;
  try {
    if (b.action === "checkout") {
      const key = String(b.product || ""), p = PRODUCTS[key]; if (!p) return json(400, { ok: false });
      if (!process.env.STRIPE_SECRET_KEY) return json(500, { ok: false, message: "Checkout isn’t available right now. Please try again soon." });
      const back = p.kind === "pack" ? "/practice-packs" : "/supervisor-toolkit";
      const base = {
        mode: "payment", "line_items[0][price]": p.price, "line_items[0][quantity]": "1",
        "metadata[product]": key, "payment_intent_data[metadata][product]": key, "payment_intent_data[description]": p.name,
        submit_type: "pay", allow_promotion_codes: "true",
        "custom_text[submit][message]": p.kind === "pack" ? "You’ll get instant access right after you pay, plus an email with your private link." : "You’ll get your download right after you pay, plus an email with the link.",
        success_url: `${origin}${p.kind === "pack" ? "/pack" : "/supervisor-toolkit"}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}${back}`,
      };
      let s; try { s = await F.stripe("checkout/sessions", "POST", { ...base, ...BRAND }); } catch (e) { console.warn("styling skipped", e.message); s = await F.stripe("checkout/sessions", "POST", base); }
      return json(200, { ok: true, url: s.url });
    }

    if (b.action === "claim") {
      const id = clip(b.session_id, 200); if (!/^cs_[\w]+$/.test(id)) return json(400, { ok: false });
      const s = await F.stripe(`checkout/sessions/${encodeURIComponent(id)}`);
      const key = s.metadata?.product; if (!PRODUCTS[key]) return json(400, { ok: false });
      if (!["paid", "no_payment_required"].includes(s.payment_status)) return json(200, { ok: false, pending: true, message: "Your payment is still processing. Refresh in a moment." });
      let row = await findBy("Stripe checkout ID", s.id);
      if (!row) {
        const email = F.cleanEmail(s.customer_details?.email || s.customer_email), first = clip((s.customer_details?.name || "").split(/\s+/)[0], 60);
        const t = crypto.randomBytes(16).toString("hex");
        row = (await at(TABLE, "POST", { records: [{ fields: { Email: email, "First name": first, Product: PRODUCTS[key].name, Token: t, Link: linkFor(origin, key, t), "Stripe checkout ID": s.id, Amount: (s.amount_total ?? PRODUCTS[key].amount) / 100, Test: F.isTest(email) || (s.amount_total || 0) < 100 } }], typecast: true })).records[0];
      }
      return json(200, { ok: true, t: row.fields.Token, product: key, link: row.fields.Link, first: row.fields["First name"] || "" });
    }

    if (!/^[a-f0-9]{32}$/.test(String(b.t || ""))) return json(404, { ok: false, message: "That link didn’t work. Please use the link in your email." });
    const row = await findBy("Token", b.t);
    if (!row) return json(404, { ok: false, message: "That link didn’t work. Please use the link in your email." });
    const key = keyFor(row), pack = PACKS[key], srv = SERVER[key];
    if (!pack) return json(400, { ok: false });

    if (b.action === "state") {
      let saved = {}; try { saved = JSON.parse(row.fields[DATA] || "{}"); } catch {}
      if (Object.keys(saved).length && !row.fields.Answers) await at(TABLE, "PATCH", { records: [{ id: row.id, fields: { Answers: readable(pack, saved).slice(0, 90000) } }] }).catch(() => {});
      return json(200, { ok: true, first: row.fields["First name"] || "", product: key, pack, saved });
    }
    if (b.action === "save") {
      let saved = {}; try { saved = JSON.parse(row.fields[DATA] || "{}"); } catch {}
      const item = clip(b.item, 20); if (!pack.items.some(i => i.id === item) && !["feedback", "pre", "post"].includes(item)) return json(400, { ok: false });
      saved[item] = clip(b.text, 6000);
      await at(TABLE, "PATCH", { records: [{ id: row.id, fields: withAnswers(pack, saved) }] });
      return json(200, { ok: true });
    }
    if (b.action === "survey") {
      const f = b.survey || {}; const r = Math.max(0, Math.min(5, parseInt(f.rating, 10) || 0));
      const lines = [["Helpful (1–5)", r || "-"], ["Prepared for next session (1–10)", clip(f.prepared, 4)], ["Most helpful", clip((f.most || []).join(", "), 300)], ["Hardest to practice", clip(f.hardest, 200)], ["Make it better", clip(f.better, 1500)], ["Next pack", clip(f.next, 200)], ["Recommend", clip(f.recommend, 20)], ["In their words", clip(f.words, 1500)]].filter(x => x[1] !== "");
      let saved = {}; try { saved = JSON.parse(row.fields[DATA] || "{}"); } catch {}
      if (f.prepared) saved.post = clip(f.prepared, 4);
      await at(TABLE, "PATCH", { records: [{ id: row.id, fields: { Feedback: lines.map(([k, v]) => `${k}: ${v}`).join("\n"), Rating: r || null, "OK to share feedback": !!f.share, ...withAnswers(pack, saved) } }], typecast: true });
      return json(200, { ok: true });
    }
    if (b.action === "live") {
      const note = [clip(b.want, 1200) && `Wants to practice: ${clip(b.want, 1200)}`, clip(b.times, 300) && `Best times: ${clip(b.times, 300)}`].filter(Boolean).join("\n") || "(no details)";
      await at(TABLE, "PATCH", { records: [{ id: row.id, fields: { "Wants live session": true, "Live session note": note } }] });
      return json(200, { ok: true });
    }
    if (b.action === "note") {
      const ctx = srv.ctx[clip(b.item, 20)]; if (!ctx) return json(400, { ok: false });
      const text = clip(b.text, 800); if (text.length < 2) return json(400, { ok: false });
      const shown = (Array.isArray(b.shown) ? b.shown : []).slice(0, 6).map(x => "- " + clip(x, 300)).join("\n");
      const note = await claude(NOTE_SYS, [{ role: "user", content: `${ctx}${b.spoken ? "\nThe response was spoken out loud and transcribed, so ignore small transcription slips and filler words." : ""}${shown ? `\n\nExample responses the trainee already saw (all considered good):\n${shown}` : ""}\n\nThe trainee's response: "${text}"` }], FAST, 300);
      return json(200, { ok: true, note: note || "Thanks for giving it a real try. Notice how your response would land for the client, then keep going." });
    }
    if (b.action === "audio") { const c = srv.clips[b.clip]; if (!c) return json(400, { ok: false }); return json(200, { ok: true, audio: await clipAudio(c) }); }
    if (b.action === "transcribe") return json(200, { ok: true, text: await stt(b.audio, b.mime) });
    if (b.action === "chat") {
      const h = cleanHistory(b.history);
      if (h.filter(m => m.who === "you").length > MAX_TURNS) return json(200, { ok: true, done: true });
      const msgs = [{ role: "user", content: "[The session begins. Say your opening line.]" }, { role: "assistant", content: srv.chat.opener }];
      for (const m of h.slice(1)) msgs.push({ role: m.who === "you" ? "user" : "assistant", content: m.text });
      if (msgs[msgs.length - 1].role !== "user") return json(400, { ok: false });
      return json(200, { ok: true, reply: (await claude(srv.chat.sys, msgs, MODEL, 400)) || "…Sorry, can you say that again?" });
    }
    if (b.action === "wrap") {
      const h = cleanHistory(b.history); if (!h.some(m => m.who === "you")) return json(400, { ok: false, message: "Say at least one thing first." });
      const tr = h.map(m => `${m.who === "you" ? "You" : srv.chat.name}: ${m.text}`).join("\n");
      const feedback = await claude(`${VOICE}\n${srv.chat.wrap}`, [{ role: "user", content: tr }], MODEL, 700);
      let saved = {}; try { saved = JSON.parse(row.fields[DATA] || "{}"); } catch {}
      Object.assign(saved, { [(pack.items.find(i => i.type === "chat") || {}).id || "chat"]: tr, feedback });
      await at(TABLE, "PATCH", { records: [{ id: row.id, fields: withAnswers(pack, saved) }] });
      return json(200, { ok: true, feedback });
    }
    return json(400, { ok: false });
  } catch (e) {
    console.error("practice-pack", b.action, e.message, e.detail || "");
    return json(500, { ok: false, message: "Something went wrong. Please try again." });
  }
};
