/* 5-Day Practice Challenge app. Content below is a DRAFT for Tiffany's clinical review.
   Every day uses a different fictional client. No frameworks from the Lab are named here. */
(() => {
  const API = "/.netlify/functions/practice-challenge";
  const LIVE_URL = ""; /* Tiffany's Calendly link for the live practice session (add-on). Empty = "Reply to my email" fallback. */
  const qs = new URLSearchParams(location.search);
  let T = qs.get("t") || "";
  try { if (T) localStorage.setItem("tcc-challenge-t", T); else T = localStorage.getItem("tcc-challenge-t") || ""; } catch {}
  const $ = s => document.querySelector(s);
  const app = $("#app");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const call = async (action, body = {}) => {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action, t: T }, body)) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) throw new Error(j.message || "Something went wrong. Please try again.");
    return j;
  };
  const KEY = () => "tcc-challenge-" + T;
  let local = {};
  try { local = JSON.parse(localStorage.getItem(KEY()) || "{}"); } catch {}
  const keep = () => { try { localStorage.setItem(KEY(), JSON.stringify(local)); } catch {} };
  const S = { first: "", open: 1, saved: {}, view: 1, feedback: "" };

  const DAYS = [
    { n: 1, kind: "Write it", title: "Five clients, five first moves", client: "Nia" },
    { n: 2, kind: "Read the moment", title: "Every option is defensible. Which is best?", client: "Leah" },
    { n: 3, kind: "Listen & say it out loud", title: "What’s under the words", client: "Carmen" },
    { n: 4, kind: "Tough moments", title: "When the client puts you on the spot", client: "Eli" },
    { n: 5, kind: "Live chat", title: "Your turn, in real time", client: "Jess", age: 31 },
  ];

  /* ---------- shared bits ---------- */
  const person = (name, age, ctx, quote) => `<div class="client"><div class="av">${name[0]}</div><div><p class="cn">${name}, ${age}</p><p class="cx">${ctx}</p></div></div>${quote ? `<blockquote class="q">“${quote}”</blockquote>` : ""}`;
  const clientCard = (d, ctx, quote) => person(d.client, d.age, ctx, quote);
  const box = (id, ph) => `<textarea id="${id}" rows="4" placeholder="${ph}"></textarea>`;
  const noteCard = txt => `<div class="note"><p class="lab">Practice partner note</p><p>${esc(txt)}</p></div>`;
  const examples = (title, list) => `<div class="ex"><p class="lab">${title}</p>${list.map(e => `<div class="exi"><p class="say">“${e.say}”</p><p class="why">${e.why}</p></div>`).join("")}<p class="small">Each one opens a different door. There isn’t one right answer.</p></div>`;
  const chips = (name, opts, multi) => `<div class="chips" data-chips="${name}" data-multi="${multi ? 1 : ""}">${opts.map((o, i) => `<button type="button" class="chip" data-i="${i}">${o}</button>`).join("")}</div>`;
  const reveal = (el, html) => { const d = document.createElement("div"); d.className = "rev"; d.innerHTML = html; el.appendChild(d); setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); return d; };
  const btn = (id, label, cls = "") => `<button type="button" class="btn ${cls}" id="${id}">${label}</button>`;
  const picked = name => [...document.querySelectorAll(`[data-chips="${name}"] .chip.on`)].map(b => b.textContent);
  const step = (i, n, label) => `<p class="stepper"><span>${label} ${i + 1} of ${n}</span><i>${Array.from({ length: n }, (_, k) => `<b class="${k < i ? "d" : k === i ? "c" : ""}"></b>`).join("")}</i></p>`;
  let uid = 0; const nid = p => `${p}${++uid}`;
  document.addEventListener("click", e => {
    const c = e.target.closest(".chip"); if (!c || c.disabled) return;
    const wrap = c.parentElement;
    if (!wrap.dataset.multi) wrap.querySelectorAll(".chip").forEach(x => x.classList.remove("on"));
    c.classList.toggle("on");
    wrap.dispatchEvent(new CustomEvent("pick", { bubbles: true }));
  });
  async function withBusy(b, label, fn) {
    const old = b.textContent; b.disabled = true; b.textContent = label;
    try { return await fn(); } catch (err) { alert(err.message); b.disabled = false; b.textContent = old; throw err; }
  }
  const norm = t => String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const copied = (v, list) => (list || []).some(x => { const a = norm(v), b = norm(x); return a.length > 12 && (a === b || (b.includes(a) && a.length > b.length * 0.8) || (a.includes(b) && b.length > a.length * 0.8)); });
  async function getNote(item, text, host, spoken, shown) {
    const ph = reveal(host, `<div class="note wait"><p class="lab">Practice partner note</p><p>Reading your response…</p></div>`);
    try { const j = await call("note", { item, text, spoken: !!spoken, shown: shown || [] }); ph.innerHTML = noteCard(j.note); }
    catch { ph.innerHTML = noteCard("Couldn’t load a note right now, but your response is saved. Keep going!"); }
  }
  async function finishDay(day, text, host) {
    local["d" + day] = text; keep();
    await call("save", { day, text });
    S.saved[day] = true;
    const next = day + 1, opensNow = next <= S.open;
    reveal(host, `<div class="done"><p class="big">Day ${day} done ✓</p><p>${day === 4 ? "Tomorrow is the big one: a live chat with a client who responds to whatever you say." : opensNow ? "The next day is already open." : "Your next day opens tomorrow morning. I’ll email you when it’s ready."}</p>${opensNow ? btn("go-next", `Start Day ${next} →`) : btn("go-home", "Back to my challenge", "ghost")}</div>`);
    const g = $("#go-next"), h = $("#go-home");
    if (g) g.onclick = () => show(next);
    if (h) h.onclick = () => show(day);
    paintNav();
  }
  /* type a response -> note -> examples; resolves with the text */
  function respond(host, item, ask, ex, exTitle, shown) {
    return new Promise(res => {
      const ta = nid("r"), sb = nid("s"), hh = nid("h"), hn = nid("hn");
      reveal(host, `<p class="ask">${ask}</p>${box(ta, "I’d say…")}<p class="hint hide" id="${hn}">That’s word for word one of the options above. Totally fine if it’s your pick! Try saying it the way <i>you</i> would actually say it. Even small changes make it yours. (Or tap Send again to keep it.)</p>${btn(sb, "Send my response")}<div id="${hh}"></div>`);
      let warned = false;
      $("#" + sb).onclick = async e => {
        const v = $("#" + ta).value.trim(); if (v.length < 3) return $("#" + ta).focus();
        if (!warned && copied(v, (shown || []).map(x => x.say))) { warned = true; $("#" + hn).classList.remove("hide"); $("#" + ta).focus(); return; }
        $("#" + hn).classList.add("hide");
        e.target.disabled = true; $("#" + ta).readOnly = true; e.target.textContent = "Sent ✓";
        const h = $("#" + hh); await getNote(item, v, h, false, (shown || []).map(x => `“${x.say}” (${x.why})`));
        if (ex) reveal(h, examples(exTitle || "A few other ways in", ex));
        res({ v, h });
      };
    });
  }
  /* run a list of items one after another, each in its own panel */
  async function sequence(main, items, label, runOne) {
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const panel = document.createElement("div"); panel.className = "panel rev"; main.appendChild(panel);
      panel.innerHTML = step(i, items.length, label);
      setTimeout(() => panel.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      out.push(await runOne(items[i], panel, i));
      if (i < items.length - 1) {
        await new Promise(r => { const nb = nid("n"); reveal(panel, btn(nb, `Next ${label.toLowerCase()} →`)); $("#" + nb).onclick = e => { e.target.remove(); r(); }; });
      }
    }
    return out;
  }

  /* ---------- Day 1: Write it (5 clients) ---------- */
  const D1 = [
    { id: "1a", name: "Nia", age: 26, ctx: "First session. She sits down, looks at the floor, and says:", quote: "Honestly? I don’t really know why I’m here. My mom kind of made me come.",
      ex: [{ say: "So coming here wasn’t really your idea.", why: "Stays right with what she said. She hears that you caught the “my mom made me” part, and nobody pushes." },
           { say: "What do you think your mom is hoping might change?", why: "Gets curious through someone else’s eyes. That can be easier to answer than “why are you here?”" },
           { say: "That’s okay. We don’t have to figure out the why today. What’s it like sitting here right now?", why: "Takes the pressure off and brings her into the room with you." }] },
    { id: "1b", name: "Hank", age: 58, ctx: "First session. Arms crossed, leaning back.", quote: "My wife thinks I drink too much. I’m here so she’ll get off my back.",
      ex: [{ say: "So this was more her idea than yours.", why: "Names it plainly, with no judgment. He doesn’t have to defend himself." },
           { say: "What do you think she’s worried about?", why: "Lets him talk about the drinking through her eyes, which can feel less exposing." },
           { say: "Fair enough. If she did get off your back, what would be different for you?", why: "Joins his goal instead of arguing with it, and finds out what he wants." }] },
    { id: "1c", name: "Zoe", age: 19, ctx: "Fourth session. Mid-sentence, her eyes fill up.", quote: "I don’t even know why I’m crying. This is so stupid.",
      ex: [{ say: "It’s not stupid. Something in you needed to come out.", why: "Takes the shame off the tears with gentle permission." },
           { say: "You don’t have to know why yet. We can just let it be here for a minute.", why: "Slows everything down. No pressure to explain." },
           { say: "What did you notice right before the tears came?", why: "Curious about what set it off. Lovely, maybe a minute later, once she’s settled." }] },
    { id: "1d", name: "Marisol", age: 45, ctx: "Second session. Half-smiling, she tilts her head.", quote: "Can I ask… are you even old enough to be a therapist? No offense.",
      ex: [{ say: "Fair question. I’m newer to the field, and I take that seriously. What would help you feel confident working together?", why: "Honest and non-defensive, and it turns the question into teamwork." },
           { say: "It sounds like it really matters to you that you’re in good hands.", why: "Hears the worry under the question." },
           { say: "None taken. What made you wonder?", why: "Light and curious. It may uncover a past experience with a helper." }] },
    { id: "1e", name: "Kenji", age: 37, ctx: "You just asked about his brother. A long pause. Then:", quote: "Can we talk about something else?",
      ex: [{ say: "Sure. And I noticed it got quiet when I asked about your brother.", why: "Respects the request and gently names what just happened." },
           { say: "Of course. We can come back to him whenever you’re ready.", why: "Gives him full control and leaves the door open." },
           { say: "Can I ask what made you want to switch?", why: "Curious about the step away itself. Some clients welcome it, some won’t, so watch his face." }] },
  ];
  async function day1(main) {
    main.insertAdjacentHTML("beforeend", `<p class="lead">Five clients. One moment each. Type exactly what you’d say next, the way you’d say it in the room. You’ll get a note on each one.</p>`);
    const out = await sequence(main, D1, "Client", async (c, panel) => {
      panel.insertAdjacentHTML("beforeend", person(c.name, c.age, c.ctx, c.quote));
      const r = await respond(panel, c.id, "What do you say?", c.ex, "Three ways other therapists might respond");
      return `${c.name}: “${c.quote}”\nYou: ${r.v}`;
    });
    const host = main.lastElementChild;
    reveal(host, `<p class="ask">Looking back at all five, which one was hardest for you?</p>${chips("c1", D1.map(c => c.name))}${btn("f1", "Finish Day 1", "hide")}`);
    host.addEventListener("pick", () => $("#f1").classList.remove("hide"));
    $("#f1").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(1, out.join("\n\n") + `\n\nHardest: ${picked("c1")[0] || "-"}`, host));
  }

  /* ---------- Day 2: Read the moment (5 judgment calls) ---------- */
  const TAG = { best: "Tiffany’s pick", ok: "Reasonable", risk: "Could backfire" };
  const D2 = [
    { name: "Leah", age: 33, ctx: "Third session. She canceled last week.", quote: "I’m fine. Work’s been crazy, but I’m handling it. Honestly, I don’t even know what we should talk about today.", q: "What would you lean into first?",
      o: [{ t: "Work being crazy. It’s the one concrete thing she gave you.", g: "ok", why: "Fair, and it may lead somewhere. Just know you might be following the safer topic she offered." },
          { t: "The cancellation plus “nothing to talk about.” She may be steering around something.", g: "best", why: "Two signals in a row often point to something she isn’t sure she wants to bring in. Noticing it gently, without accusing, can open it up." },
          { t: "Set an agenda together so the session has some structure.", g: "ok", why: "Structure can help. The risk is skipping past what her “I don’t know” might be telling you." },
          { t: "Take her at her word and focus on what’s going well.", g: "risk", why: "Strengths matter, but taking “I’m fine” at face value can tell her the surface is all you want." }] },
    { name: "Darius", age: 40, ctx: "You reflected: “It sounds like you felt dismissed by your boss.” He shakes his head.", quote: "No. Not dismissed. I just think he’s an idiot.", q: "What’s your best next move?",
      o: [{ t: "Try another feeling word: “Frustrated, maybe?”", g: "ok", why: "Can work, but guessing again quickly can feel like you’re fishing for a feeling he didn’t name." },
          { t: "Gently hold your ground: “Sometimes people seem like idiots when they make us feel small.”", g: "risk", why: "Might be true, but it argues with his correction. Too early, it sounds like you know him better than he does." },
          { t: "Take the correction and get curious: “Okay, not dismissed. Tell me about the idiot part.”", g: "best", why: "Being corrected is good news. He’s telling you his real experience, and taking it without defending your guess builds trust." },
          { t: "Shift to problem-solving about how to deal with the boss.", g: "ok", why: "He may welcome it, but you’d lose the chance to understand what’s really bothering him." }] },
    { name: "Anna", age: 29, ctx: "Talking about her grandmother, she starts crying hard, mid-sentence.", quote: "", q: "What’s your first move?",
      o: [{ t: "Hand her the tissues and wait.", g: "ok", why: "Kind and often fine. Some clients read tissues as “please stop crying,” so watch how she takes it." },
          { t: "Ask, “What are the tears saying?”", g: "ok", why: "A good question, maybe a minute from now. Right away, it can pull her up into her head too fast." },
          { t: "Offer a grounding exercise.", g: "risk", why: "Useful if she’s panicking. With grief, it can cut off something that needs to happen." },
          { t: "Say, “Take your time. I’m right here,” then stay quiet.", g: "best", why: "Short and warm, and it gives her room. Your steadiness is the intervention." }] },
    { name: "Rob", age: 52, ctx: "First session, five minutes in.", quote: "Look, I’ve seen three therapists. None of them helped. What makes you different?", q: "What do you say?",
      o: [{ t: "“Honestly? I don’t know yet. What didn’t work with the others?”", g: "best", why: "Honest and not defensive, and it gets you exactly the information you need." },
          { t: "“That sounds really frustrating. It makes sense you’d be skeptical.”", g: "ok", why: "A good start. Pair it with curiosity so it doesn’t feel like a dodge." },
          { t: "Walk him through your training and approach.", g: "risk", why: "He may want to know, but leading with credentials can sound like a sales pitch." },
          { t: "“I really think I can help you.”", g: "risk", why: "Warm, but it’s a promise you can’t keep yet, and he’s probably heard it before." }] },
    { name: "Mia", age: 24, ctx: "Two minutes left. She grabs her bag and stands up.", quote: "Oh, also, I kind of had a panic attack at work yesterday.", q: "What do you do?",
      o: [{ t: "Extend the session 15 minutes to talk it through.", g: "risk", why: "Comes from care, but it can teach that the big stuff comes at the end, and it’s hard on your next client." },
          { t: "“Let’s start there next week.”", g: "ok", why: "Keeps the boundary, but without a quick check-in it can feel like you brushed it off." },
          { t: "Acknowledge it, check how she’s doing right now, and make it the first thing next time.", g: "best", why: "Takes it seriously, makes sure she’s okay to leave, and keeps the frame. Moments at the door are often a test of whether it’s safe to bring things up." },
          { t: "Ask her to walk you through exactly what happened.", g: "risk", why: "Opens something you don’t have time to hold. Save the full story for when you can give it room." }] },
  ];
  async function day2(main) {
    main.insertAdjacentHTML("beforeend", `<p class="lead">Five real-feeling moments. Every option could come from a good therapist. Pick the one you’d choose, then see how each one tends to land and which one I’d pick.</p>`);
    let match = 0;
    const out = await sequence(main, D2, "Moment", (c, panel) => new Promise(res => {
      panel.insertAdjacentHTML("beforeend", person(c.name, c.age, c.ctx, c.quote) + `<p class="ask">${c.q}</p><div class="opts">${c.o.map((o, i) => `<button type="button" class="opt" data-o="${i}">${o.t}</button>`).join("")}</div>`);
      panel.querySelectorAll(".opt").forEach(b => b.onclick = () => {
        if (panel.dataset.done) return; panel.dataset.done = 1;
        const i = +b.dataset.o, mine = c.o[i];
        if (mine.g === "best") match++;
        panel.querySelectorAll(".opt").forEach((x, k) => { x.disabled = true; x.classList.add(k === i ? "mine" : "seen"); x.insertAdjacentHTML("beforeend", `<span class="tag ${c.o[k].g}">${TAG[c.o[k].g]}</span>`); });
        reveal(panel, `<div class="ex"><p class="lab">How each one tends to land</p>${c.o.map((o, k) => `<div class="exi"><p class="why"><b>${k === i ? "Your pick · " : ""}${TAG[o.g]}.</b> ${o.why}</p></div>`).join("")}</div>`);
        res(`${c.name}: ${c.q}\nYou chose: ${mine.t} (${TAG[mine.g]})`);
      });
    }));
    const host = main.lastElementChild;
    reveal(host, `<div class="call"><p class="lab">Your five</p><p>You matched my pick on <b>${match} of 5</b>. ${match >= 4 ? "Your instincts are strong. The Lab is where they get sharper under pressure." : match >= 2 ? "Solid. The ones that differed are exactly the moments worth practicing." : "Every pick you made was defensible. The gap between “reasonable” and “best” is what practice closes."}</p></div>${btn("f2", "Finish Day 2")}`);
    $("#f2").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(2, out.join("\n\n") + `\n\nMatched Tiffany’s pick: ${match} of 5`, host));
  }

  /* ---------- Day 3: Listen & say it out loud (3 clips) ---------- */
  const D3 = [
    { id: "3a", clip: "carmen", name: "Carmen", age: 41, ctx: "You ask how her week was.", text: "It’s been a good week. Really. My sister moved out on Sunday, so the house is quiet now. Which is nice, I guess.",
      feel: ["Loneliness", "Relief", "Sadness", "Numbness", "Guilt", "Peace"],
      hear: "Her words say good week; her voice sounds flat. The “really” and the “I guess” suggest she’s talking herself into it. Loneliness after her sister left is a real possibility, but you don’t know yet. That’s what your response is for." },
    { id: "3b", clip: "dev", name: "Dev", age: 30, ctx: "You ask how the job search at work turned out.", text: "Yeah, no, it’s whatever. They promoted Jake instead of me. Good for Jake. Seriously.",
      feel: ["Hurt", "Anger", "Embarrassment", "Indifference", "Jealousy", "Relief"],
      hear: "“It’s whatever” plus “seriously” usually means it isn’t whatever. Hurt and embarrassment often hide behind a joke, especially when someone feels passed over in front of others." },
    { id: "3c", clip: "ruth", name: "Ruth", age: 67, ctx: "You ask what her week looked like.", text: "My kids keep telling me I should get out more. Join a club or something. I tell them I’m fine. I’ve got the TV.",
      feel: ["Loneliness", "Grief", "Pride", "Contentment", "Irritation", "Fear"],
      hear: "“I’m fine, I’ve got the TV” can be true. It can also be a proud way of not saying she’s lonely. Her kids’ worry may be pointing at something she isn’t ready to name." },
  ];
  const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  async function recordInto(btnEl, ta, statusEl) {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { statusEl.textContent = "Couldn’t use your microphone. You can type it instead."; return; }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(m => MediaRecorder.isTypeSupported(m)) || "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {}), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      btnEl.classList.remove("on"); btnEl.textContent = "🎙 Record again"; statusEl.textContent = "Turning your words into text…";
      const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
      const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1] || ""); fr.readAsDataURL(blob); });
      try { const j = await call("transcribe", { audio: b64, mime: (rec.mimeType || mime).split(";")[0] }); ta.value = j.text || ""; statusEl.textContent = j.text ? "Here’s what I heard. Fix anything that’s off, then send." : "I didn’t catch that. Try again, a little closer to your phone."; }
      catch { statusEl.textContent = "Couldn’t turn that into text. Try again, or type it."; }
    };
    rec.start(/mp4/.test(rec.mimeType || mime) ? undefined : 250);
    btnEl.classList.add("on"); btnEl.textContent = "■ Stop"; statusEl.textContent = "Listening… say it like you’re in the room.";
    btnEl.onclick = () => { rec.stop(); btnEl.onclick = () => recordInto(btnEl, ta, statusEl); };
  }
  async function day3(main) {
    main.insertAdjacentHTML("beforeend", `<p class="lead">Put your headphones in. Three clients, one line each. Listen for what’s under the words, then <b>say your response out loud</b>, like you would in session. (You can type if you’re somewhere you can’t talk.)</p>`);
    const out = await sequence(main, D3, "Client", (c, panel) => new Promise(res => {
      const pl = nid("p"), st = nid("st"), tx = nid("tx"), tt = nid("tt"), hh = nid("h");
      panel.insertAdjacentHTML("beforeend", person(c.name, c.age, c.ctx) + `<div class="player"><button type="button" class="play" id="${pl}" aria-label="Play ${c.name}">▶</button><div><p class="pl1">${c.name}</p><p class="pl2" id="${st}">Tap to listen</p></div></div>
        <button type="button" class="link" id="${tx}">Can’t listen right now? Read it</button><p class="txt hide" id="${tt}">“${c.text}”</p><div id="${hh}"></div>`);
      let audio, stepped = false;
      const h = $("#" + hh);
      const next = () => {
        if (stepped) return; stepped = true;
        reveal(h, `<p class="ask">What do you hear underneath? Tap all that fit.</p>${chips("f" + c.id, c.feel, true)}${btn("e" + c.id, "See what I hear")}`);
        $("#e" + c.id).onclick = e => {
          const p = picked("f" + c.id); if (!p.length) return; e.target.disabled = true;
          const ta = nid("r"), rb = nid("rec"), rs = nid("rs"), sb = nid("s"), h2 = nid("h");
          reveal(h, `<div class="call"><p class="lab">What I hear</p><p>${c.hear}</p></div>
            <p class="ask">Now respond to ${c.name}. Tap record and say it out loud.</p>
            <div class="recrow">${canRecord ? `<button type="button" class="btn" id="${rb}">🎙 Record</button>` : ""}<p class="small" id="${rs}">${canRecord ? "" : "Recording isn’t available on this browser, so type it below."}</p></div>
            ${box(ta, canRecord ? "Your words will show up here (or type them)…" : "I’d say…")}${btn(sb, "Send my response", "ghost")}<div id="${h2}"></div>`);
          if (canRecord) $("#" + rb).onclick = ev => recordInto(ev.target, $("#" + ta), $("#" + rs));
          $("#" + sb).onclick = async ev => {
            const v = $("#" + ta).value.trim(); if (v.length < 3) return $("#" + ta).focus();
            ev.target.disabled = true; $("#" + ta).readOnly = true; ev.target.textContent = "Sent ✓"; const r = $("#" + rb); if (r) r.disabled = true;
            await getNote(c.id, v, $("#" + h2), true);
            res(`${c.name}: “${c.text}”\nYou heard: ${p.join(", ")}\nYou said: ${v}`);
          };
        };
      };
      $("#" + tx).onclick = () => { $("#" + tt).classList.remove("hide"); next(); };
      $("#" + pl).onclick = async () => {
        const s = $("#" + st);
        if (!audio) {
          s.textContent = "Loading…";
          try { const j = await call("audio", { clip: c.clip }); audio = new Audio("data:audio/mpeg;base64," + j.audio); }
          catch { s.textContent = "Couldn’t load the audio, so here’s what they said."; $("#" + tt).classList.remove("hide"); next(); return; }
          audio.onended = () => { $("#" + pl).classList.remove("on"); s.textContent = "Tap to listen again"; next(); };
        }
        $("#" + pl).classList.add("on"); s.textContent = "Playing…"; audio.currentTime = 0; audio.play().catch(() => { s.textContent = "Tap again to play"; });
      };
    }));
    const host = main.lastElementChild;
    reveal(host, btn("f3", "Finish Day 3"));
    $("#f3").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(3, out.join("\n\n"), host));
  }

  /* ---------- Day 4: Tough moments (3 clients) ---------- */
  const D4 = [
    { id: "4a", name: "Eli", age: 23, ctx: "Third session about the same decision: take a job in Denver, or stay near family. He looks right at you.", quote: "Can I just ask you something? What would you do if you were me?",
      o: [{ say: "I can’t decide for you, but I really want to help you think it through. What’s pulling you each way?", reply: "I’ve made the list like fifty times. I just keep going in circles.", note: "Respectful, and it keeps the choice with Eli. The risk: he’s already done the pros and cons, so this can feel like more of the same." },
          { say: "It sounds like you really want someone to just tell you. What would it be like if someone did?", reply: "…Honestly? A relief. Then if it goes badly, it’s not on me.", note: "Moves from the decision to what’s underneath it, and can open something big. The risk: too early, it can feel like you’re dodging his question." },
          { say: "I’ll be honest: I notice you light up when you talk about Denver. Have you noticed that?", reply: "Do I? …Yeah. Maybe. That kind of scares me.", note: "Shares what you see without making the call. The risk: he may hear it as your vote." }] },
    { id: "4b", name: "Nadia", age: 35, ctx: "Second session. Mom of two, exhausted. She stops mid-story.", quote: "Do you have kids? Because honestly, I don’t think you can get this unless you do.",
      o: [{ say: "I don’t, and I can hear how much it matters that I really get this. Tell me what I’d need to understand.", reply: "…Okay. I guess it’s that I’m tired all the time and nobody even sees it.", note: "Honest, brief, and it turns right back to her. Some clients will still doubt you, and that’s okay to keep talking about." },
          { say: "I’m wondering what it would mean for you if I did, or didn’t, have kids.", reply: "That’s such a therapist answer. Can you just answer the question?", note: "Explores the meaning behind the question. Early on, dodging a direct question can cost trust." },
          { say: "You’re right that I can’t know exactly what it’s like. You’re the expert on your life.", reply: "Then what am I paying you for? (She laughs a little.)", note: "Humble and true, but it can sound like you’re stepping out of your role." }] },
    { id: "4c", name: "Victor", age: 44, ctx: "Sixth session. Ten minutes left.", quote: "I think I’m going to stop coming. I’m just not sure this is working.",
      o: [{ say: "I really appreciate you telling me. Can you help me understand what’s not working?", reply: "I don’t know. We just talk, and I leave feeling the same.", note: "Open and non-defensive. It treats his doubt as useful information instead of a threat." },
          { say: "Of course, that’s your choice. Would it help if I gave you some referrals?", reply: "Oh. Uh, sure, I guess.", note: "Respects his choice, but closes the door before either of you understands what happened." },
          { say: "Sometimes therapy feels hardest right before it starts to help.", reply: "Maybe. Or maybe it’s just not helping.", note: "Hopeful, and sometimes true. It can also sound like you’re arguing to keep him." }] },
  ];
  async function day4(main) {
    main.insertAdjacentHTML("beforeend", `<p class="lead">Three moments where the client puts you on the spot. Pick a response and see where it goes. Then see the other paths, and write it your own way.</p>`);
    const out = await sequence(main, D4, "Moment", (c, panel) => new Promise(res => {
      panel.insertAdjacentHTML("beforeend", person(c.name, c.age, c.ctx, c.quote) + `<p class="ask">Pick what you’d say. Each one leads somewhere different.</p><div class="opts">${c.o.map((o, i) => `<button type="button" class="opt" data-o="${i}">“${o.say}”</button>`).join("")}</div>`);
      const host = document.createElement("div"); panel.appendChild(host);
      let first = null, tip;
      panel.querySelectorAll(".opt").forEach(b => b.onclick = async () => {
        const i = +b.dataset.o, o = c.o[i];
        if (b.classList.contains("seen")) return;
        b.classList.add("seen"); if (first === null) { first = i; b.classList.add("mine"); }
        if (tip) tip.remove();
        reveal(host, `<div class="rx"><p class="lab">${first === i ? "You chose" : "Another path"}</p><p class="say">“${o.say}”</p><div class="eli"><span>${c.name}</span>${o.reply}</div><p class="why">${o.note}</p></div>`);
        const left = c.o.length - panel.querySelectorAll(".opt.seen").length;
        if (left) { tip = reveal(host, `<p class="hint">Tap ${left === 2 ? "the other two" : "the last one"} above to see where ${left === 2 ? "they" : "it"} would have gone.</p>`); return; }
        const r = await respond(host, c.id, `Now say it your way. What would you actually say to ${c.name}?`, null, null, c.o.map(o => ({ say: o.say, why: o.note })));
        res(`${c.name}: “${c.quote}”\nFirst pick: “${c.o[first].say}”\nYour way: ${r.v}`);
      });
    }));
    const host = main.lastElementChild;
    reveal(host, btn("f4", "Finish Day 4"));
    $("#f4").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(4, out.join("\n\n"), host));
  }

  /* ---------- Day 5: Live chat (Jess) ---------- */
  function day5(main, d) {
    let hist = local.chat || [{ who: "client", text: "So… I kind of messed up this week." }];
    const MAX = 8;
    main.innerHTML = `${clientCard(d, "Third session. She drops into the chair, half-laughing. This is a live chat: she responds to exactly what you type.")}
      <div class="goal"><p class="lab">Your goal</p><p>Find out what was really going on underneath this week. Take your time. Jess only opens up when she feels heard.</p></div>
      <div class="chat" id="chat"></div>
      <div class="composer" id="comp"><textarea id="r5" rows="2" placeholder="Type what you’d say to Jess…"></textarea><button type="button" class="btn" id="s5">Send</button></div>
      <div class="chatbar"><span id="turns"></span><button type="button" class="link" id="end5">End session & get feedback</button></div><div id="h5"></div>`;
    const chat = $("#chat");
    const paint = () => {
      chat.innerHTML = hist.map(m => `<div class="b ${m.who}"><span>${m.who === "you" ? "You" : "Jess"}</span>${esc(m.text)}</div>`).join("");
      const n = hist.filter(m => m.who === "you").length;
      $("#turns").textContent = `${n} of ${MAX} replies`;
      $("#end5").style.visibility = n >= 1 ? "visible" : "hidden";
      chat.scrollTop = chat.scrollHeight;
      if (n >= MAX) { $("#comp").classList.add("hide"); }
    };
    paint();
    const send = async () => {
      const v = $("#r5").value.trim(); if (!v) return;
      $("#r5").value = ""; hist.push({ who: "you", text: v }); local.chat = hist; keep(); paint();
      chat.insertAdjacentHTML("beforeend", `<div class="b client typing"><span>Jess</span>…</div>`); chat.scrollTop = chat.scrollHeight;
      $("#s5").disabled = true;
      try { const j = await call("chat", { history: hist }); hist.push({ who: "client", text: j.reply || "…" }); }
      catch (e) { hist.pop(); $("#r5").value = v; alert(e.message); }
      local.chat = hist; keep(); $("#s5").disabled = false; paint();
      if (hist.filter(m => m.who === "you").length >= MAX) wrap();
    };
    $("#s5").onclick = send;
    $("#r5").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(hover:hover)").matches) { e.preventDefault(); send(); } });
    let wrapping = false;
    const wrap = async () => {
      if (wrapping) return; wrapping = true;
      $("#comp").classList.add("hide"); $("#end5").style.visibility = "hidden";
      const host = $("#h5");
      const ph = reveal(host, `<div class="note wait"><p class="lab">Your feedback</p><p>Reading your session…</p></div>`);
      try {
        const j = await call("wrap", { history: hist });
        S.saved[5] = true; S.feedback = j.feedback; paintNav();
        ph.innerHTML = fb(j.feedback) + `<div class="done"><p class="big">You finished all 5 days ✓</p>${btn("see", "See what’s next →")}</div>`;
        $("#see").onclick = () => show(6);
      } catch (e) { ph.innerHTML = `<div class="hint">${esc(e.message)}</div>`; wrapping = false; $("#comp").classList.remove("hide"); }
    };
    $("#end5").onclick = wrap;
  }
  const fb = txt => {
    const parts = String(txt || "").split(/\n(?=What worked|Try next time|How far Jess opened up)/);
    return `<div class="fb"><p class="lab">Your feedback</p>${parts.map(p => { const [h, ...r] = p.trim().split("\n"); return `<h4>${esc(h)}</h4>${r.map(x => x.trim()).filter(Boolean).map(x => x.startsWith("- ") ? `<p class="li">${esc(x.slice(2))}</p>` : `<p>${esc(x)}</p>`).join("")}`; }).join("")}</div>`;
  };


  /* ---------- Finish ---------- */
  const DEC_OFFER_ENDS = Date.parse("2027-01-01T05:00:00Z"); /* Week 1 for $37 through Dec 31 (Eastern) */
  async function finish(main) {
    const dec = Date.now() < DEC_OFFER_ENDS;
    main.innerHTML = `<div class="fin"><p class="kick">5 days. 5 ways to practice.</p><h2>You did it, ${esc(S.first || "friend")}.</h2>
      <p>You wrote, judged, listened, spoke out loud, held tough moments, and talked it through live. That’s what confidence is made of: practice.</p></div>
      <div class="next"><p class="kick">Ready for more?</p><h2>Choose your <em>next step</em></h2>
      <div class="choices">
        <div class="choice c-live"><p class="lab">Option 1 · Practice with me</p><h3>A live practice session with me</h3>
          <p>On Zoom, I become the client, built around the moments you want to practice. You respond in real time, and then I give you honest, specific feedback you can bring straight into your next session.</p>
          ${LIVE_URL ? `<a class="btn light" id="live" href="${LIVE_URL}" target="_blank" rel="noopener">Book my session</a>` : `<button type="button" class="btn light" id="live">I’m interested</button>
          <div class="liveform hide" id="lf"><label>What would you like to practice with me?</label><textarea id="lw" rows="3" placeholder="e.g. clients who shut down, first sessions, when someone cries…"></textarea>
          <label>Best days or times for you <span>(optional)</span></label><input id="lt" placeholder="e.g. weekday evenings, Saturday mornings">
          <button type="button" class="btn light" id="ls">Send my request</button></div>`}
        </div>
        <div class="choice c-lab">${dec ? `<span class="badge">December only</span>` : ""}<p class="lab">Option 2 · Go deeper</p><h3>The Clinical Confidence Lab</h3><p>Everything you did this week, with more depth, more clients, and me teaching you <i>why</i> it works.</p>
          ${dec ? `<p class="price"><b>$37</b> for Week 1</p>` : ""}
          <ul class="perks"><li>Short lessons from me on what’s really happening in the room, and in you</li><li>New clients to practice with, including voice sessions where you talk it through out loud</li><li>Notes on your own words, not generic tips</li><li>A confidence profile that grows with you, so you can see how far you’ve come</li></ul>
          ${dec ? `<button type="button" class="btn" id="buy">Start Week 1 for $37</button><p class="fine">Start today, at your own pace. Weeks 2–4 open January 1 ($167).</p>` : `<button type="button" class="btn" id="wl">Join the waitlist</button><p class="fine">You’ll be the first to know when the Lab opens again.</p>`}
        </div>
      </div></div>
      <div class="resp" id="resp"><p class="lab">Your responses</p><h3>Everything you practiced</h3><p class="small">Loading…</p></div>
      <p class="disc">Clients in this challenge are fictional. This is professional education, not clinical supervision, therapy, or crisis support.</p>`;
    if (LIVE_URL) $("#live").onclick = () => { call("click", { what: "live" }).catch(() => {}); };
    else {
      $("#live").onclick = e => { e.target.classList.add("hide"); $("#lf").classList.remove("hide"); $("#lw").focus(); };
      $("#ls").onclick = e => withBusy(e.target, "Sending…", async () => {
        await call("click", { what: "live", want: $("#lw").value.trim(), times: $("#lt").value.trim() });
        $("#lf").innerHTML = `<p class="sent">Got it! ✓ I’ll email you within a couple of business days with times and details. Keep an eye on your inbox.</p>`;
      });
    }
    const bb = $("#buy");
    if (bb) bb.onclick = e => withBusy(e.target, "Opening checkout…", async () => {
      const j = await call("buy");
      if (j.paid) { e.target.outerHTML = `<p class="sent">You’re already in! <a href="/course/lab">Sign in to the Lab →</a></p>`; return; }
      if (window.gtag) gtag("event", "challenge_lab_checkout");
      location.href = j.pay;
    });
    const wl = $("#wl");
    if (wl) wl.onclick = e => withBusy(e.target, "Adding you…", async () => { await call("click", { what: "waitlist" }); e.target.textContent = "You’re on the list ✓"; });
    const R = $("#resp");
    let j; try { j = await call("responses"); } catch { j = { days: { 1: local.d1, 2: local.d2, 3: local.d3, 4: local.d4 }, feedback: S.feedback }; }
    const secs = [[1, "Day 1 · Write it"], [2, "Day 2 · Read the moment"], [3, "Day 3 · Listen & say it out loud"], [4, "Day 4 · Tough moments"], [5, "Day 5 · Live chat with Jess"]].filter(([n]) => j.days && j.days[n]);
    R.innerHTML = `<p class="lab">Your responses</p><h3>Everything you practiced</h3>
      <div class="rbtns">${btn("dl", "Download PDF", "ghost")}${btn("em", "Email me a copy", "ghost")}</div>
      ${secs.map(([n, t]) => `<details ${n === 1 ? "open" : ""}><summary>${t}</summary><p class="rtext">${esc(j.days[n])}</p></details>`).join("")}
      ${j.feedback ? `<details><summary>Day 5 · Your feedback</summary>${fb(j.feedback)}</details>` : ""}`;
    $("#dl").onclick = () => { R.querySelectorAll("details").forEach(d => d.open = true); document.body.classList.add("printing"); window.print(); setTimeout(() => document.body.classList.remove("printing"), 500); };
    $("#em").onclick = e => withBusy(e.target, "Sending…", async () => { await call("sendcopy"); e.target.textContent = "Sent to your inbox ✓"; });
  }

  /* ---------- nav + routing ---------- */
  const DRAW = { 1: day1, 2: day2, 3: day3, 4: day4, 5: day5 };
  function paintNav() {
    $("#nav").innerHTML = DAYS.map(d => {
      const st = S.saved[d.n] ? "done" : d.n <= S.open ? "open" : "lock";
      return `<button type="button" class="dn ${st} ${S.view === d.n ? "cur" : ""}" data-d="${d.n}" aria-label="Day ${d.n}"><span>${st === "done" ? "✓" : st === "lock" ? "🔒" : d.n}</span><small>Day ${d.n}</small></button>`;
    }).join("");
    document.querySelectorAll(".dn").forEach(b => b.onclick = () => show(+b.dataset.d));
  }
  function show(n) {
    S.view = n; paintNav(); window.scrollTo({ top: 0, behavior: "smooth" });
    const main = $("#day");
    if (n === 6) return finish(main);
    const d = DAYS[n - 1];
    if (n > S.open) {
      main.innerHTML = `<div class="locked"><p class="big">🔒 Day ${n} opens ${n === S.open + 1 ? "tomorrow morning" : "soon"}</p><p>One day at a time, on purpose. I’ll email you when it’s ready.</p>${btn("back", `Go to Day ${S.open}`, "ghost")}</div>`;
      $("#back").onclick = () => show(S.open); return;
    }
    const head = `<p class="kick">Day ${d.n} · ${d.kind}</p><h2>${d.title}</h2>`;
    const wrap = document.createElement("div"); main.innerHTML = head; main.appendChild(wrap);
    if (S.saved[n] && n < 5 && local["d" + n]) {
      wrap.innerHTML = `<div class="done"><p class="big">Day ${n} done ✓</p><p class="small" style="white-space:pre-line">${esc(local["d" + n])}</p>${btn("redo", "Do it again", "ghost")}</div>`;
      $("#redo").onclick = () => { wrap.innerHTML = ""; DRAW[n](wrap, d); };
      return;
    }
    if (n === 5 && S.saved[5]) { wrap.innerHTML = fb(S.feedback) + btn("see", "See what’s next →"); $("#see").onclick = () => show(6); return; }
    DRAW[n](wrap, d);
  }

  async function boot() {
    if (!T) { app.innerHTML = `<div class="locked"><p class="big">Let’s get you set up</p><p>This page needs your private link. Sign up for the free challenge to get one.</p><a class="btn" href="/practice-challenge">Start the challenge</a></div>`; return; }
    try {
      const s = await call("state");
      Object.assign(S, { first: s.first, open: s.open, saved: s.saved || {}, feedback: s.feedback || "" });
    } catch (e) { app.innerHTML = `<div class="locked"><p class="big">That link didn’t work</p><p>${esc(e.message)}</p><a class="btn" href="/practice-challenge">Back to the challenge page</a></div>`; return; }
    $("#hi").textContent = S.first ? `Hi, ${S.first}` : "";
    const firstOpen = [1, 2, 3, 4, 5].find(n => n <= S.open && !S.saved[n]);
    show(S.saved[5] ? 6 : firstOpen || S.open);
  }
  boot();
})();
