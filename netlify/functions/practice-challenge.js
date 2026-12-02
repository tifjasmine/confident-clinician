/* Free 5-Day Practice Challenge (lead magnet for the Clinical Confidence Lab).
   Sign up with first name + email -> private link (?t=<token>). Day 1 opens right away, a new day each morning (Eastern).
   Daily emails come from Tiffany's Outlook through Airtable automations on the "Practice Challenge" table.
   POST { action:"signup", first, email, source }      -> { ok, t } (new) or { ok, existing:true } (link re-sent by email)
   POST { action:"state", t }                          -> { ok, first, open, done, saved }
   POST { action:"save", t, day, text }                -> { ok }
   POST { action:"note", t, item, text, spoken }                -> { ok, note }     short practice-partner note on a typed response
   POST { action:"audio", t, clip }                    -> { ok, audio }    Day 3 client clip (mp3, base64)
   POST { action:"transcribe", t, audio, mime }        -> { ok, text }     Day 3 spoken response
   POST { action:"responses"|"sendcopy", t }          -> all answers / email a copy
   POST { action:"chat", t, history }                  -> { ok, reply }    Day 5 live chat with Jess
   POST { action:"wrap", t, history }                  -> { ok, feedback } Day 5 feedback, saved
   POST { action:"click", t, what:"live"|"waitlist" }  -> { ok }
   Clinical content is a DRAFT for Tiffany's review. Never names the Lab's frameworks. Keys: ANTHROPIC_API_KEY, TESTING_DEEPGRAM, AIRTABLE_LAB_TOKEN. */
const crypto = require("crypto");
const F = require("../lib/founding");

const BASE = process.env.AIRTABLE_LAB_BASE_ID || "appO3gcHI0Qc3e0OC";
const TABLE = process.env.AIRTABLE_CHALLENGE_TABLE_ID || "tblNzpbWq2NdpkZVe";
const MODEL = process.env.LAB_AI_MODEL || "claude-sonnet-5-5";
const FAST = process.env.LAB_VOICE_MODEL || "claude-haiku-5-5";
const DAYS = 5;
const DAY_FIELD = { 1: "Day 1", 2: "Day 2", 3: "Day 3", 4: "Day 4" };
const CLIPS = {
  carmen: { voice: "aura-2-delia-en", text: "It's been a good week. Really. My sister moved out on Sunday, so the house is quiet now. Which is nice, I guess." },
  dev: { voice: "aura-2-arcas-en", text: "Yeah, no, it's whatever. They promoted Jake instead of me. Good for Jake. Seriously." },
  ruth: { voice: "aura-2-vesta-en", text: "My kids keep telling me I should get out more. Join a club or something. I tell them I'm fine. I've got the TV." },
};
const MAX_TURNS = 8;

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, n);
const tok = () => process.env.AIRTABLE_LAB_TOKEN || process.env.AIRTABLE_ACCESS_TOKEN;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const etDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

async function at(path, method = "GET", body) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(`https://api.airtable.com/v0/${BASE}/${path}`, { method, headers: { Authorization: `Bearer ${tok()}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 429) { await sleep(1100 * (i + 1)); continue; }
    if (!res.ok) { const e = new Error(`Airtable ${method} ${res.status}`); e.detail = (await res.text()).slice(0, 300); throw e; }
    return res.json();
  }
  throw new Error("Airtable rate limited");
}
const esc = v => String(v || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
async function findBy(field, value) {
  const r = await at(`${TABLE}?maxRecords=1&filterByFormula=${encodeURIComponent(`{${field}}='${esc(value)}'`)}`);
  return (r.records || [])[0] || null;
}
async function rowFor(t) {
  if (!/^[a-f0-9]{32}$/.test(String(t || ""))) return null;
  return findBy("Token", t);
}
const patch = (id, fields) => at(TABLE, "PATCH", { records: [{ id, fields }], typecast: true });
const isTestRow = row => !!row.fields.Test || F.isTest(String(row.fields.Email || ""));
function openDays(row) {
  if (isTestRow(row)) return DAYS;
  const start = row.fields["Start day"]; if (!start) return 1;
  const n = Math.round((Date.parse(etDate() + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000) + 1;
  return Math.max(1, Math.min(DAYS, n));
}
const linkFor = (origin, t) => `${origin}/challenge?t=${t}`;

/* Re-send someone's private link (they signed up before). Resend, same sender as other site notices. */
async function resendLink(email, first, link) {
  const key = process.env.RESEND_API_KEY; if (!key) return;
  try {
    await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.FORM_NOTIFICATION_FROM || "The Confident Clinician <notifications@theconfidentclinician.me>", to: [email], reply_to: "admin@theconfidentclinician.me",
        subject: "Your 5-Day Practice Challenge link",
        text: `Hi ${first || "there"},\n\nHere's your private link to pick up where you left off:\n${link}\n\nTiffany`,
        html: `<p>Hi ${first || "there"},</p><p>Here's your private link to pick up where you left off:</p><p><a href="${link}">Open my challenge</a></p><p>Tiffany</p>` }) });
  } catch (e) { console.error("Challenge link resend failed", e.message); }
}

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

/* ---- DRAFT clinical content for Tiffany's review ---- */
const VOICE = `You write as a warm, experienced clinical educator talking to a newer therapist. Plain, kind, specific. No jargon, no theory names, no named frameworks, no acronyms, no steps or models. Never grade or score. Never say "AI". Use "you".`;
const NOTE_CTX = {
  "1a": `Client: Nia, 26, first session, looking at the floor: "Honestly? I don't really know why I'm here. My mom kind of made me come."`,
  "1b": `Client: Hank, 58, arms crossed, first session: "My wife thinks I drink too much. I'm here so she'll get off my back."`,
  "1c": `Client: Zoe, 19, fourth session, suddenly tearing up: "I don't even know why I'm crying. This is so stupid."`,
  "1d": `Client: Marisol, 45, second session, half-smiling: "Can I ask... are you even old enough to be a therapist? No offense."`,
  "1e": `Client: Kenji, 37. The therapist just asked about his brother. Long pause, then: "Can we talk about something else?"`,
  "3a": `Client: Carmen, 41, flat, tired voice: "It's been a good week. Really. My sister moved out on Sunday, so the house is quiet now. Which is nice, I guess." What may be underneath: loneliness, loss, maybe numbness.`,
  "3b": `Client: Dev, 30, quick, clipped, with a short laugh: "Yeah, no, it's whatever. They promoted Jake instead of me. Good for Jake. Seriously." What may be underneath: hurt, humiliation, anger he's covering.`,
  "3c": `Client: Ruth, 67, slow and even: "My kids keep telling me I should get out more. Join a club or something. I tell them I'm fine. I've got the TV." What may be underneath: loneliness, maybe grief, pride.`,
  "4a": `Client: Eli, 23, third session about the same decision (job in Denver or stay near family): "Can I just ask you something? What would you do if you were me?"`,
  "4b": `Client: Nadia, 35, mother of two, second session: "Do you have kids? Because honestly, I don't think you can get this unless you do."`,
  "4c": `Client: Victor, 44, sixth session, near the end: "I think I'm going to stop coming. I'm just not sure this is working."`,
};
const NOTE_SPOKEN = "The response was spoken out loud and transcribed, so ignore small transcription slips and filler words.";
const NOTE_SYS = `${VOICE}
A newer therapist wrote (or said) what they would say next to a fictional client. First, judge honestly how it would land with this client right now. Then write a short note back, 2 to 3 sentences, under 60 words, plain text:
- STRONG (fits the moment and would likely help): say specifically why it works, quoting a few of their words. Do not invent a problem or a "next time". You may add one optional idea that starts with "If you want to take it further," only if there is a genuinely useful next step.
- SOLID BUT COULD LAND BETTER: name what works (quote them), then one small, concrete thing to try, offered as an option.
- LIKELY TO BACKFIRE: kindly say how the client might hear it, then offer one alternative line.
If you're shown example responses that the trainee already saw, those are all considered good responses; a response that matches or closely echoes one is STRONG, so affirm it. Never contradict the notes they were already shown.
If the response is off-topic, blank, or a joke, kindly invite them to give it a real try in one sentence. If it is about a real client or person, remind them to keep it fictional.`;

const JESS_SYS = `You are role-playing JESS, a fictional therapy client, in a short typed practice session with a newer therapist (the user). This is a training exercise.
WHO JESS IS: 31, works in marketing, lives with her partner Sam. Third session. Warm but a little self-critical, uses humor to deflect. She opens with: "So... I kind of messed up this week."
WHAT HAPPENED: she snapped at Sam over dishes left in the sink and said something mean ("you never notice anything"). She feels guilty and keeps replaying it.
HIDDEN MAP (never name these layers):
- SURFACE: she frames it as "I'm just a bad partner," minimizes, jokes.
- MIDDLE (opens if the therapist gets curious, slows down, uses her words, instead of reassuring or fixing): her dad fell a month ago and she's been driving to his place three nights a week. She hasn't told Sam how much it's taking out of her. She feels like there's no room for her own needs.
- CORE (opens only if the therapist stays with the middle gently for a turn or two): she's scared she's turning into her mom, who was "always angry, always tired." She gets quiet here ("...yeah. I don't really say that out loud").
HOW SHE MOVES: curiosity, reflections that use her words, one question at a time -> goes one layer deeper, gradually. Quick reassurance ("everyone snaps sometimes"), advice, stacked questions, or interpreting too fast -> polite, a bit guarded, jokes, stays put. Never jump two layers in one reply.
STYLE: 1 to 3 short sentences, natural spoken language, like a real person typing in session. No stage directions, no asterisks, no narration. Stay in character always.
SAFETY: Jess has no thoughts of harming herself or anyone. If asked directly, she answers honestly that she doesn't, and continues.
If the user writes something abusive, wildly off-topic, or about a real person, step out of character in one sentence, kindly redirect to the practice, then continue as Jess.`;

const WRAP_SYS = `${VOICE}
You'll get the transcript of a short typed practice session between a newer therapist ("You") and Jess, a fictional client. Hidden from the trainee: Jess starts at the surface ("I'm a bad partner", jokes), can open up about caring for her dad after his fall and having no room for herself, and at the deepest about fearing she's becoming her mom. She opens up when the therapist is curious, slow, and uses her words; she stays guarded with quick reassurance, advice, or stacked questions.
Write feedback with exactly these three short sections, plain text, each starting with the label on its own line:
What worked
(2 short bullets starting with "- ", each quoting a few of the trainee's actual words and saying what it opened up)
Try next time
(1 short bullet starting with "- ": one specific moment from the transcript and one concrete alternative they could try, offered as an option)
How far Jess opened up
(1 sentence, kind and honest: she stayed near the surface, started to share about her dad, or got to the deepest layer)
Keep it under 130 words total. If the session was very short, say so kindly and base the feedback on what's there.`;

/* Day 3 clips, kept in memory between calls on a warm function */
const clipCache = {};
const DG = () => process.env.TESTING_DEEPGRAM;
async function clipAudio(id) {
  if (clipCache[id]) return clipCache[id];
  const c = CLIPS[id]; if (!c) throw new Error("No clip");
  if (!DG()) throw new Error("No voice key");
  let res;
  for (let n = 0; n < 3; n++) {
    res = await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(c.voice)}&encoding=mp3`, {
      method: "POST", headers: { Authorization: `Token ${DG()}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: c.text }) });
    if (res.ok) break; await sleep(400 * (n + 1));
  }
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  return (clipCache[id] = Buffer.from(await res.arrayBuffer()).toString("base64"));
}
async function stt(b64, mime) {
  const buf = Buffer.from(String(b64 || ""), "base64");
  if (buf.length < 1200) return "";
  const go = type => fetch("https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&punctuate=true", {
    method: "POST", headers: { Authorization: `Token ${DG()}`, "Content-Type": type }, body: buf });
  let res = await go(clip(mime, 60) || "audio/webm");
  if (res.status === 400) res = await go("audio/*");
  if (!res.ok) throw new Error(`STT ${res.status}`);
  const out = await res.json();
  return clip((((out.results || {}).channels || [])[0] || {}).alternatives?.[0]?.transcript, 1200);
}

const cleanHistory = h => (Array.isArray(h) ? h : []).slice(-2 * MAX_TURNS - 2)
  .map(m => ({ who: m && m.who === "you" ? "you" : "client", text: clip(m && m.text, 600) })).filter(m => m.text);
const asTranscript = h => h.map(m => `${m.who === "you" ? "You" : "Jess"}: ${m.text}`).join("\n");

exports.handler = async event => {
  if (event.httpMethod !== "POST") return json(405, { ok: false });
  if ((event.body || "").length > 6000000) return json(413, { ok: false });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { ok: false }); }
  const origin = `${event.headers["x-forwarded-proto"] || "https"}://${event.headers.host}`;
  try {
    if (b.action === "signup") {
      if (clip(b.website, 50)) return json(200, { ok: true }); /* honeypot */
      const email = F.cleanEmail(b.email), first = clip(b.first, 60);
      if (!email || !first) return json(400, { ok: false, message: "Please add your first name and email." });
      const old = await findBy("Email", email);
      if (old) { await resendLink(email, old.fields["First name"] || first, linkFor(origin, old.fields.Token)); return json(200, { ok: true, existing: true }); }
      const t = crypto.randomBytes(16).toString("hex");
      await at(TABLE, "POST", { records: [{ fields: { Email: email, "First name": first, Token: t, Link: linkFor(origin, t), "Start day": etDate(), Source: clip(b.source, 200), Test: F.isTest(email), "Days done": 0 } }], typecast: true });
      return json(200, { ok: true, t });
    }

    const row = await rowFor(b.t);
    if (!row) return json(404, { ok: false, message: "That link didn't work. Please use the link in your email." });
    const f = row.fields, open = openDays(row);

    if (b.action === "state") {
      const saved = {}; for (const d of [1, 2, 3, 4]) if (f[DAY_FIELD[d]]) saved[d] = true;
      if (f["Day 5 feedback"]) saved[5] = true;
      return json(200, { ok: true, first: f["First name"] || "", open, done: f["Days done"] || 0, saved, feedback: f["Day 5 feedback"] || "" });
    }

    const day = Number(b.day);
    if (b.action === "save") {
      if (!DAY_FIELD[day] || day > open) return json(400, { ok: false });
      await patch(row.id, { [DAY_FIELD[day]]: clip(b.text, 8000), "Days done": Math.max(f["Days done"] || 0, day) });
      return json(200, { ok: true });
    }

    if (b.action === "note") {
      const item = String(b.item || ""), ctx = NOTE_CTX[item];
      if (!ctx || Number(item[0]) > open) return json(400, { ok: false });
      const text = clip(b.text, 800); if (text.length < 2) return json(400, { ok: false });
      const shown = (Array.isArray(b.shown) ? b.shown : []).slice(0, 6).map(x => "- " + clip(x, 300)).join("\n");
      const note = await claude(NOTE_SYS, [{ role: "user", content: `${ctx}${b.spoken ? "\n" + NOTE_SPOKEN : ""}${shown ? `\n\nExample responses the trainee already saw (all considered good, each with the tradeoff they were told):\n${shown}` : ""}\n\nThe trainee's response: "${text}"` }], FAST, 300);
      return json(200, { ok: true, note: note || "Thanks for giving it a real try. Notice how your response would land for the client, then keep going." });
    }

    if (b.action === "audio") {
      if (open < 3 || !CLIPS[b.clip]) return json(400, { ok: false });
      return json(200, { ok: true, audio: await clipAudio(b.clip) });
    }

    if (b.action === "transcribe") {
      if (open < 3) return json(400, { ok: false });
      return json(200, { ok: true, text: await stt(b.audio, b.mime) });
    }

    if (b.action === "responses") {
      return json(200, { ok: true, first: f["First name"] || "", days: { 1: f["Day 1"] || "", 2: f["Day 2"] || "", 3: f["Day 3"] || "", 4: f["Day 4"] || "", 5: f["Day 5 chat"] || "" }, feedback: f["Day 5 feedback"] || "" });
    }

    if (b.action === "sendcopy") {
      const key = process.env.RESEND_API_KEY; if (!key) return json(500, { ok: false, message: "Email isn't set up yet. Use Download instead." });
      const parts = [["Day 1 · Write it", f["Day 1"]], ["Day 2 · Read the moment", f["Day 2"]], ["Day 3 · Listen", f["Day 3"]], ["Day 4 · Tough moments", f["Day 4"]], ["Day 5 · Live chat with Jess", f["Day 5 chat"]], ["Day 5 · Your feedback", f["Day 5 feedback"]]].filter(x => x[1]);
      const h = v => String(v).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.FORM_NOTIFICATION_FROM || "The Confident Clinician <notifications@theconfidentclinician.me>", to: [F.cleanEmail(f.Email)], reply_to: "admin@theconfidentclinician.me",
          subject: "Your 5-Day Practice Challenge responses",
          text: `Hi ${f["First name"] || "there"},\n\nHere's everything you wrote during the 5-Day Practice Challenge.\n\n` + parts.map(([t, v]) => `${t}\n${v}`).join("\n\n") + "\n\nTiffany",
          html: `<div style="font-family:Arial,sans-serif;max-width:600px;color:#2A3C2F"><p>Hi ${h(f["First name"] || "there")},</p><p>Here's everything you wrote during the 5-Day Practice Challenge.</p>` + parts.map(([t, v]) => `<h3 style="color:#98452F;margin:24px 0 6px">${h(t)}</h3><p style="white-space:pre-line;margin:0">${h(v)}</p>`).join("") + `<p style="margin-top:24px">Tiffany</p></div>` }) });
      if (!r.ok) throw new Error(`Resend ${r.status}`);
      return json(200, { ok: true });
    }

    if (b.action === "chat") {
      if (open < 5) return json(400, { ok: false });
      const h = cleanHistory(b.history);
      if (h.filter(m => m.who === "you").length > MAX_TURNS) return json(200, { ok: true, done: true });
      const msgs = [{ role: "user", content: "[The session begins. Say Jess's opening line.]" }, { role: "assistant", content: "So... I kind of messed up this week." }];
      for (const m of h.slice(1)) msgs.push({ role: m.who === "you" ? "user" : "assistant", content: m.text });
      if (msgs[msgs.length - 1].role !== "user") return json(400, { ok: false });
      const reply = await claude(JESS_SYS, msgs, MODEL, 400);
      return json(200, { ok: true, reply: reply || "...Sorry, I lost my train of thought. Can you say that again?" });
    }

    if (b.action === "wrap") {
      if (open < 5) return json(400, { ok: false });
      const h = cleanHistory(b.history);
      if (h.filter(m => m.who === "you").length < 1) return json(400, { ok: false, message: "Say at least one thing to Jess first." });
      const feedback = await claude(WRAP_SYS, [{ role: "user", content: asTranscript(h) }], MODEL, 700);
      await patch(row.id, { "Day 5 chat": clip(asTranscript(h), 20000), "Day 5 feedback": clip(feedback, 4000), "Days done": 5 });
      return json(200, { ok: true, feedback });
    }

    if (b.action === "buy") {
      if (!F.decOfferOpen()) return json(200, { ok: false, closed: true, message: "The December offer has ended. Join the waitlist instead!" });
      const r = await F.reserve({ email: F.cleanEmail(f.Email), first: f["First name"] || "", source: F.CHALLENGE_SOURCE, noCap: true });
      if (r.paid) return json(200, { ok: true, paid: true });
      return json(200, { ok: true, pay: F.payPath(r.id) });
    }

    if (b.action === "click") {
      if (b.what === "live") { const note = [clip(b.want, 1200) && `Wants to practice: ${clip(b.want, 1200)}`, clip(b.times, 300) && `Best times: ${clip(b.times, 300)}`].filter(Boolean).join("\n"); await patch(row.id, { "Wants live session": true, "Live session note": note || "(no details)" }); }
      if (b.what === "waitlist") {
        await F.joinWaitlist({ email: F.cleanEmail(f.Email), first: f["First name"] || "", source: "5-Day Practice Challenge" });
        await patch(row.id, { "Joined Lab waitlist": true });
      }
      return json(200, { ok: true });
    }
    return json(400, { ok: false });
  } catch (e) {
    console.error("practice-challenge", b.action, e.message, e.detail || "");
    return json(500, { ok: false, message: "Something went wrong. Please try again." });
  }
};
