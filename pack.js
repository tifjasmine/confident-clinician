/* Practice Pack app (paid). Content comes from the server after purchase. */
(() => {
  const API = "/.netlify/functions/practice-pack";
  const OFFER_ENDS = Date.parse("2027-01-01T05:00:00Z");
  const $ = s => document.querySelector(s);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const qs = new URLSearchParams(location.search);
  let T = qs.get("t") || "";
  const call = async (action, body = {}) => {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ action, t: T }, body)) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (!j.ok) throw new Error(j.message || "Something went wrong. Please try again.");
    return j;
  };
  const S = { pack: null, saved: {}, first: "" };
  const app = $("#app");

  /* ---------- shared bits (same feel as the challenge) ---------- */
  const person = (name, age, ctx, quote) => `<div class="client"><div class="av">${name[0]}</div><div><p class="cn">${name}, ${age}</p><p class="cx">${ctx}</p></div></div>${quote ? `<blockquote class="q">“${quote}”</blockquote>` : ""}`;
  const box = (id, ph) => `<textarea id="${id}" rows="4" placeholder="${ph}"></textarea>`;
  const noteCard = txt => `<div class="note"><p class="lab">Practice partner note</p><p>${esc(txt)}</p></div>`;
  const examples = (title, list) => `<div class="ex"><p class="lab">${title}</p>${list.map(e => `<div class="exi"><p class="say">“${e.say}”</p><p class="why">${e.why}</p></div>`).join("")}<p class="small">Each one opens a different door. There isn’t one right answer.</p></div>`;
  const chips = (name, opts) => `<div class="chips" data-chips="${name}" data-multi="1">${opts.map((o, i) => `<button type="button" class="chip" data-i="${i}">${o}</button>`).join("")}</div>`;
  const reveal = (el, html) => { const d = document.createElement("div"); d.className = "rev"; d.innerHTML = html; el.appendChild(d); setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); return d; };
  const btn = (id, label, cls = "") => `<button type="button" class="btn ${cls}" id="${id}">${label}</button>`;
  const picked = name => [...document.querySelectorAll(`[data-chips="${name}"] .chip.on`)].map(b => b.textContent);
  let uid = 0; const nid = p => `${p}${++uid}`;
  document.addEventListener("click", e => { const c = e.target.closest(".chip"); if (!c || c.disabled) return; c.classList.toggle("on"); });
  const norm = t => String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const copied = (v, list) => (list || []).some(x => { const a = norm(v), b = norm(x); return a.length > 12 && (a === b || (b.includes(a) && a.length > b.length * 0.8) || (a.includes(b) && b.length > a.length * 0.8)); });
  async function getNote(item, text, host, spoken, shown) {
    const ph = reveal(host, `<div class="note wait"><p class="lab">Practice partner note</p><p>Reading your response…</p></div>`);
    try { const j = await call("note", { item, text, spoken: !!spoken, shown: shown || [] }); ph.innerHTML = noteCard(j.note); return j.note; }
    catch { ph.innerHTML = noteCard("Couldn’t load a note right now, but your response is saved. Keep going!"); return ""; }
  }
  function respond(host, item, ask, ex, exTitle, shown) {
    return new Promise(res => {
      const ta = nid("r"), sb = nid("s"), hh = nid("h"), hn = nid("hn");
      reveal(host, `<p class="ask">${ask}</p>${box(ta, "I’d say…")}<p class="hint hide" id="${hn}">That’s word for word one of the options above. Totally fine if it’s your pick! Try saying it the way <i>you</i> would actually say it. (Or tap Send again to keep it.)</p>${btn(sb, "Send my response")}<div id="${hh}"></div>`);
      let warned = false;
      $("#" + sb).onclick = async e => {
        const v = $("#" + ta).value.trim(); if (v.length < 3) return $("#" + ta).focus();
        if (!warned && copied(v, (shown || []).map(x => x.say))) { warned = true; $("#" + hn).classList.remove("hide"); return; }
        e.target.disabled = true; $("#" + ta).readOnly = true; e.target.textContent = "Sent ✓";
        const h = $("#" + hh); const note = await getNote(item, v, h, false, (shown || []).map(x => `“${x.say}” (${x.why})`));
        if (ex) reveal(h, examples(exTitle || "A few other ways in", ex));
        res({ v, h, note });
      };
    });
  }
  const saveItem = (item, text) => { S.saved[item] = text; return call("save", { item, text }).catch(() => {}); };
  const TAG = { best: "Tiffany’s pick", ok: "Reasonable", risk: "Could backfire" };

  /* ---------- item renderers ---------- */
  const R = {
    async write(it, panel) {
      panel.insertAdjacentHTML("beforeend", person(it.name, it.age, it.ctx, it.quote));
      const r = await respond(panel, it.id, it.ask || "What do you say?", it.ex, "Three ways other therapists might respond");
      return `${it.name}: “${it.quote}”\nYou said: ${r.v}${r.note ? `\nPractice partner note: ${r.note}` : ""}`;
    },
    choose(it, panel) {
      return new Promise(res => {
        panel.insertAdjacentHTML("beforeend", person(it.name, it.age, it.ctx, it.quote) + `<p class="ask">${it.q}</p><div class="opts">${it.o.map((o, i) => `<button type="button" class="opt" data-o="${i}">${o.t}</button>`).join("")}</div>`);
        panel.querySelectorAll(".opt").forEach(b => b.onclick = () => {
          if (panel.dataset.done) return; panel.dataset.done = 1;
          const i = +b.dataset.o, mine = it.o[i];
          panel.querySelectorAll(".opt").forEach((x, k) => { x.disabled = true; x.classList.add(k === i ? "mine" : "seen"); x.insertAdjacentHTML("beforeend", `<span class="tag ${it.o[k].g}">${TAG[it.o[k].g]}</span>`); });
          reveal(panel, `<div class="ex"><p class="lab">How each one tends to land</p>${it.o.map((o, k) => `<div class="exi"><p class="why"><b>${k === i ? "Your pick · " : ""}${TAG[o.g]}.</b> ${o.why}</p></div>`).join("")}</div>`);
          res(`${it.name}: “${it.quote}”\n${it.q}\nYou chose: ${mine.t} (${TAG[mine.g]})\nWhy: ${mine.why}${mine.g === "best" ? "" : `\nTiffany’s pick: ${(it.o.find(o => o.g === "best") || {}).t || ""}`}`);
        });
      });
    },
    listen(it, panel) {
      return new Promise(res => {
        const pl = nid("p"), st = nid("st"), tx = nid("tx"), tt = nid("tt"), hh = nid("h");
        panel.insertAdjacentHTML("beforeend", person(it.name, it.age, it.ctx) + `<div class="player"><button type="button" class="play" id="${pl}" aria-label="Play ${it.name}">▶</button><div><p class="pl1">${it.name}</p><p class="pl2" id="${st}">Tap to listen</p></div></div>
          <button type="button" class="link" id="${tx}">Can’t listen right now? Read it</button><p class="txt hide" id="${tt}">“${it.text}”</p><div id="${hh}"></div>`);
        let audio, stepped = false; const h = $("#" + hh);
        const next = () => {
          if (stepped) return; stepped = true;
          const ch = nid("f"), eb = nid("e");
          reveal(h, `<p class="ask">What do you hear underneath? Tap all that fit.</p>${chips(ch, it.feel)}${btn(eb, "See what I hear")}`);
          $("#" + eb).onclick = e => {
            const p = picked(ch); if (!p.length) return; e.target.disabled = true;
            const ta = nid("r"), rb = nid("rec"), rs = nid("rs"), sb = nid("s"), h2 = nid("h");
            const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
            reveal(h, `<div class="call"><p class="lab">What I hear</p><p>${it.hear}</p></div><p class="ask">Now respond to ${it.name}. Tap record and say it out loud.</p>
              <div class="recrow">${canRecord ? `<button type="button" class="btn" id="${rb}">🎙 Record</button>` : ""}<p class="small" id="${rs}">${canRecord ? "" : "Recording isn’t available on this browser, so type it below."}</p></div>
              ${box(ta, "Your words will show up here (or type them)…")}${btn(sb, "Send my response", "ghost")}<div id="${h2}"></div>`);
            if (canRecord) $("#" + rb).onclick = ev => recordInto(ev.target, $("#" + ta), $("#" + rs));
            $("#" + sb).onclick = async ev => {
              const v = $("#" + ta).value.trim(); if (v.length < 3) return $("#" + ta).focus();
              ev.target.disabled = true; $("#" + ta).readOnly = true; ev.target.textContent = "Sent ✓";
              const note = await getNote(it.id, v, $("#" + h2), true);
              res(`${it.name}: “${it.text}”\nYou heard: ${p.join(", ")}\nWhat I hear: ${it.hear}\nYou said (out loud): ${v}${note ? `\nPractice partner note: ${note}` : ""}`);
            };
          };
        };
        $("#" + tx).onclick = () => { $("#" + tt).classList.remove("hide"); next(); };
        $("#" + pl).onclick = async () => {
          const s = $("#" + st);
          if (!audio) {
            s.textContent = "Loading…";
            try { const j = await call("audio", { clip: it.clip }); audio = new Audio("data:audio/mpeg;base64," + j.audio); }
            catch { s.textContent = "Couldn’t load the audio, so here’s what she said."; $("#" + tt).classList.remove("hide"); next(); return; }
            audio.onended = () => { $("#" + pl).classList.remove("on"); s.textContent = "Tap to listen again"; next(); };
          }
          $("#" + pl).classList.add("on"); s.textContent = "Playing…"; audio.currentTime = 0; audio.play().catch(() => { s.textContent = "Tap again to play"; });
        };
      });
    },
    tough(it, panel) {
      return new Promise(res => {
        panel.insertAdjacentHTML("beforeend", person(it.name, it.age, it.ctx, it.quote) + `<p class="ask">Pick what you’d say. Each one leads somewhere different.</p><div class="opts">${it.o.map((o, i) => `<button type="button" class="opt" data-o="${i}">“${o.say}”</button>`).join("")}</div>`);
        const host = document.createElement("div"); panel.appendChild(host);
        let first = null, tip;
        panel.querySelectorAll(".opt").forEach(b => b.onclick = async () => {
          const i = +b.dataset.o, o = it.o[i]; if (b.classList.contains("seen")) return;
          b.classList.add("seen"); if (first === null) { first = i; b.classList.add("mine"); }
          if (tip) tip.remove();
          reveal(host, `<div class="rx"><p class="lab">${first === i ? "You chose" : "Another path"}</p><p class="say">“${o.say}”</p><div class="eli"><span>${it.name}</span>${o.reply}</div><p class="why">${o.note}</p></div>`);
          const left = it.o.length - panel.querySelectorAll(".opt.seen").length;
          if (left) { tip = reveal(host, `<p class="hint">Tap ${left === 2 ? "the other two" : "the last one"} above to see where ${left === 2 ? "they" : "it"} would have gone.</p>`); return; }
          const r = await respond(host, it.id, `Now say it your way. What would you actually say to ${it.name}?`, null, null, it.o.map(x => ({ say: x.say, why: x.note })));
          res(`${it.name}: “${it.quote}”\nFirst pick: “${it.o[first].say}”\n${it.name} replied: “${it.o[first].reply}”\nYour way: ${r.v}${r.note ? `\nPractice partner note: ${r.note}` : ""}`);
        });
      });
    },
    chat(it, panel) {
      return new Promise(res => {
        const MAX = 8; let hist = [{ who: "client", text: it.opener }];
        const ch = nid("chat"), cp = nid("comp"), ta = nid("r"), sb = nid("s"), tn = nid("tn"), en = nid("end"), hh = nid("h");
        panel.insertAdjacentHTML("beforeend", person(it.name, it.age, it.ctx + " This is a live chat: she responds to exactly what you type.") + `<div class="goal"><p class="lab">Your goal</p><p>${it.goal}</p></div>
          <div class="chat" id="${ch}"></div><div class="composer" id="${cp}"><textarea id="${ta}" rows="2" placeholder="Type what you’d say to ${it.name}…"></textarea><button type="button" class="btn" id="${sb}">Send</button></div>
          <div class="chatbar"><span id="${tn}"></span><button type="button" class="link" id="${en}">End session & get feedback</button></div><div id="${hh}"></div>`);
        const chat = $("#" + ch);
        const paint = () => { chat.innerHTML = hist.map(m => `<div class="b ${m.who}"><span>${m.who === "you" ? "You" : it.name}</span>${esc(m.text)}</div>`).join(""); const n = hist.filter(m => m.who === "you").length; $("#" + tn).textContent = `${n} of ${MAX} replies`; $("#" + en).style.visibility = n ? "visible" : "hidden"; chat.scrollTop = chat.scrollHeight; if (n >= MAX) $("#" + cp).classList.add("hide"); };
        paint();
        let wrapping = false;
        const wrap = async () => {
          if (wrapping) return; wrapping = true; $("#" + cp).classList.add("hide"); $("#" + en).style.visibility = "hidden";
          const ph = reveal($("#" + hh), `<div class="note wait"><p class="lab">Your feedback</p><p>Reading your session…</p></div>`);
          try { const j = await call("wrap", { history: hist }); ph.innerHTML = fb(j.feedback); S.saved.feedback = j.feedback; S.saved[it.id] = hist.map(m => `${m.who === "you" ? "You" : it.name}: ${m.text}`).join("\n"); res(hist.map(m => `${m.who === "you" ? "You" : it.name}: ${m.text}`).join("\n")); }
          catch (e) { ph.innerHTML = `<div class="hint">${esc(e.message)}</div>`; wrapping = false; $("#" + cp).classList.remove("hide"); }
        };
        const send = async () => {
          const v = $("#" + ta).value.trim(); if (!v) return; $("#" + ta).value = ""; hist.push({ who: "you", text: v }); paint();
          chat.insertAdjacentHTML("beforeend", `<div class="b client typing"><span>${it.name}</span>…</div>`); chat.scrollTop = chat.scrollHeight; $("#" + sb).disabled = true;
          try { const j = await call("chat", { history: hist }); hist.push({ who: "client", text: j.reply || "…" }); } catch (e) { hist.pop(); $("#" + ta).value = v; alert(e.message); }
          $("#" + sb).disabled = false; paint(); if (hist.filter(m => m.who === "you").length >= MAX) wrap();
        };
        $("#" + sb).onclick = send; $("#" + en).onclick = wrap;
        $("#" + ta).addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(hover:hover)").matches) { e.preventDefault(); send(); } });
      });
    },
  };
  const fb = txt => { const parts = String(txt || "").split(/\n(?=What worked|Try next time|How far)/); return `<div class="fb"><p class="lab">Your feedback</p>${parts.map(p => { const [h, ...r] = p.trim().split("\n"); return `<h4>${esc(h)}</h4>${r.map(x => x.trim()).filter(Boolean).map(x => x.startsWith("- ") ? `<p class="li">${esc(x.slice(2))}</p>` : `<p>${esc(x)}</p>`).join("")}`; }).join("")}</div>`; };
  async function recordInto(btnEl, ta, statusEl) {
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { statusEl.textContent = "Couldn’t use your microphone. You can type it instead."; return; }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(m => MediaRecorder.isTypeSupported(m)) || "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {}), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach(t => t.stop()); btnEl.classList.remove("on"); btnEl.textContent = "🎙 Record again"; statusEl.textContent = "Turning your words into text…";
      const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
      const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1] || ""); fr.readAsDataURL(blob); });
      try { const j = await call("transcribe", { audio: b64, mime: (rec.mimeType || mime).split(";")[0] }); ta.value = j.text || ""; statusEl.textContent = j.text ? "Here’s what I heard. Fix anything that’s off, then send." : "I didn’t catch that. Try again, a little closer to your phone."; }
      catch { statusEl.textContent = "Couldn’t turn that into text. Try again, or type it."; }
    };
    rec.start(/mp4/.test(rec.mimeType || mime) ? undefined : 250);
    btnEl.classList.add("on"); btnEl.textContent = "■ Stop"; statusEl.textContent = "Listening… say it like you’re in the room.";
    btnEl.onclick = () => { rec.stop(); btnEl.onclick = () => recordInto(btnEl, ta, statusEl); };
  }

  /* ---------- screens ---------- */
  function tabs(cur) {
    $("#tabs").innerHTML = [["lesson", "Lesson"], ["practice", "Practice"], ["toolkit", "Toolkit"], ["answers", "My answers"]].map(([k, l]) => `<button type="button" class="tb ${cur === k ? "on" : ""}" data-v="${k}">${l}</button>`).join("");
    document.querySelectorAll(".tb").forEach(b => b.onclick = () => ({ lesson, practice, toolkit, answers })[b.dataset.v]());
  }
  async function practice() {
    tabs("practice"); window.scrollTo({ top: 0 });
    const P = S.pack, main = $("#day");
    main.innerHTML = `<p class="kick">Practice Pack · ${P.items.length} clients</p><h2>${P.title}</h2><p class="lead">${P.intro}</p>`;
    const doneAll = P.items.every(i => S.saved[i.id]);
    if (doneAll) { main.insertAdjacentHTML("beforeend", `<div class="done"><p class="big">You’ve finished this pack ✓</p><p>Your answers are saved. Want another round? Practice makes it stick.</p>${btn("ans", "See & save my answers")} ${btn("again", "Practice again", "ghost")}</div>`); $("#again").onclick = () => run(main); $("#ans").onclick = answers; return; }
    run(main);
  }
  async function run(main) {
    const P = S.pack;
    main.innerHTML = `<p class="kick">Practice Pack · ${P.items.length} clients</p><h2>${P.title}</h2><p class="lead">${P.intro}</p>`;
    for (let i = 0; i < P.items.length; i++) {
      const it = P.items[i];
      const panel = document.createElement("div"); panel.className = "panel rev"; main.appendChild(panel);
      panel.innerHTML = `<p class="stepper"><span>${it.kind} · Client ${i + 1} of ${P.items.length}</span><i>${P.items.map((_, k) => `<b class="${k < i ? "d" : k === i ? "c" : ""}"></b>`).join("")}</i></p>`;
      if (i) setTimeout(() => panel.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      const text = await R[it.type](it, panel);
      if (it.type !== "chat") saveItem(it.id, text);
      if (i < P.items.length - 1) await new Promise(r => { const nb = nid("n"); reveal(panel, btn(nb, "Next client →")); $("#" + nb).onclick = e => { e.target.remove(); r(); }; });
    }
    await new Promise(r => { const box = document.createElement("div"); box.className = "rev"; main.appendChild(box); setTimeout(() => box.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      confCheck(box, "post", n => { const pre = +S.saved.pre || 0, d = n - pre; box.innerHTML = `<div class="conf done1"><p class="lab">Before → ready for your next session</p><div class="prepost"><div><span>Before</span><b>${pre || "–"}</b></div><i>→</i><div><span>Now</span><b>${n}</b></div></div><p>${!pre ? "Nice work finishing the pack." : d > 0 ? `That’s <b>+${d}</b>. Practice works.` : d === 0 ? "Same as when you started, and that’s okay. Confidence grows with reps." : "Sometimes practice shows us what we want to work on. That’s useful too."}</p></div>`; r(); }); });
    const dec = Date.now() < OFFER_ENDS;
    reveal(main, `<div class="done"><p class="big">Pack complete ✓</p><p>Five first sessions, five different ways in. Save your answers, then grab your toolkit for your next real one.</p>${btn("ans2", "See & save my answers →")} ${btn("kit2", "Open your toolkit", "ghost")}</div>
      <div class="choice c-lab labcard" style="margin-top:22px">${dec ? `<span class="badge">December only</span>` : ""}<p class="lab">Want more practice like this?</p><h3>The Clinical Confidence Lab</h3>
      ${dec ? `<p class="price"><b>$37</b> for Week 1</p>` : ""}
      <ul class="perks"><li>Mini lessons from me on the skills, mindset, and moments that build real clinical confidence</li><li>A variety of ways to practice: writing, listening, choosing your next move, and live voice sessions</li><li>Real, personalized feedback on your responses</li><li>Your own confidence profile, so you can watch your growth week by week</li></ul>
      <a class="btn" href="/clinical-confidence-lab">See the Lab</a></div>`);
    $("#kit2").onclick = toolkit; $("#ans2").onclick = answers;
  }
  function confCheck(host, which, onDone) {
    const id = nid("cc");
    host.insertAdjacentHTML("beforeend", `<div class="conf" id="${id}"><p class="lab">${which === "pre" ? "Before you start" : "Now that you’re done"}</p><h3>${which === "pre" ? "How confident do you feel in first sessions right now?" : "How prepared do you feel to walk into your next first session?"}</h3>
      <div class="scale">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-n="${i + 1}">${i + 1}</button>`).join("")}</div><p class="scl"><span>Not at all</span><span>${which === "pre" ? "Very" : "Ready"}</span></p></div>`);
    document.querySelectorAll(`#${id} .scale button`).forEach(b => b.onclick = () => {
      document.querySelectorAll(`#${id} .scale button`).forEach(x => x.classList.toggle("on", x === b));
      saveItem(which, b.dataset.n); setTimeout(() => onDone && onDone(+b.dataset.n), 250);
    });
  }
  function lesson() {
    tabs("lesson"); window.scrollTo({ top: 0 });
    const L = S.pack.lesson;
    $("#day").innerHTML = `<div id="pre"></div><p class="kick">Mini lesson · from Tiffany</p><h2>${L.title}</h2><p class="lead big1">${L.lead}</p>
      <div class="jobs">${L.jobs.map((j, i) => `<div class="job"><p class="jn">Job ${i + 1}</p><h3>${j.h}</h3><p>${j.p}</p><p class="lab" style="margin-top:12px">Try this</p><ul>${j.try.map(t => `<li>${t}</li>`).join("")}</ul></div>`).join("")}</div>
      ${L.roadmap ? `<div class="road"><p class="lab">Putting it together</p><h3>A simple first-session roadmap</h3><div class="rm">${L.roadmap.map(r => `<div><b>${r.t}</b><span>${r.h}</span><small>${r.p}</small></div>`).join("")}</div><p class="small">Minutes for a 50-minute session. Your First Session Guide (in the Toolkit tab) walks through each phase with options.</p></div>` : ""}
      <div class="traps"><p class="lab" style="color:var(--peach)">Watch for these</p><h3>Five common first-session traps</h3>${L.traps.map((t, i) => `<div class="trap"><b>${i + 1}</b><div><p class="th">${t.h}</p><p>${t.p}</p></div></div>`).join("")}</div>
      <div class="enough"><p class="lab">What “good enough” looks like</p><p>${L.enough}</p></div>
      <div class="call"><p class="lab">Before you practice</p><p>${L.before}</p></div>
      ${btn("go", "Start practicing →")}`;
    $("#go").onclick = practice;
    if (!S.saved.pre) confCheck($("#pre"), "pre", n => { $("#pre").innerHTML = `<div class="conf done1"><p class="lab">Got it</p><p>You’re at a <b>${n} out of 10</b>. We’ll check again at the end.</p></div>`; });
  }
  function toolkit() {
    tabs("toolkit"); window.scrollTo({ top: 0 });
    const P = S.pack;
    $("#day").innerHTML = `<div class="kithead"><p class="kick">Your intervention toolkit</p><h2>${P.title} <em>toolkit</em></h2><p class="lead">Ready-to-use language for your next real first session. Read them out loud a few times, then make them sound like you.</p></div>
      ${P.downloads ? `<div class="dls">${P.downloads.map(d => `<a class="dl" href="${d.url}" target="_blank" rel="noopener"><span class="dli">↓</span><span><b>${d.h}</b><small>${d.d}</small></span></a>`).join("")}</div>` : ""}
      <div class="kitlist">${P.toolkit.map((k, i) => `<div class="tool"><div class="toolh"><span class="tn">${String(i + 1).padStart(2, "0")}</span><h3>${k.h}</h3></div>
        ${k.when ? `<p class="when"><b>Use it:</b> ${k.when}</p>` : ""}
        ${k.say ? `<p class="lab">Try saying</p><div class="say2">${k.say.replace(/^“|”$/g, "")}</div>` : ""}
        ${k.list ? `<p class="lab">Try saying</p><ul class="tl">${k.list.map(x => `<li>${x}</li>`).join("")}</ul>` : ""}
        ${k.fill ? `<p class="lab">Fill it in together</p><div class="fill">${k.fill.map(x => `<p>${x.replace(/_{3,}/g, '<span class="blank"></span>')}</p>`).join("")}</div>` : ""}
        ${k.note ? `<p class="tip">💡 ${k.note}</p>` : ""}</div>`).join("")}</div>
      ${btn("pr", "Print or save as PDF", "ghost")}`;
    $("#pr").onclick = () => { document.body.dataset.print = "kit"; window.print(); };
  }
  function answers() {
    tabs("answers"); window.scrollTo({ top: 0 });
    const P = S.pack, done = P.items.filter(i => S.saved[i.id]);
    const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    $("#day").innerHTML = `<div class="anshead"><p class="kick">My answers · ${esc(P.title)}</p><h2>${esc(S.first ? S.first + "’s" : "My")} practice</h2><p class="small">${today} · The Confident Clinician Practice Pack</p></div>
      ${S.saved.pre || S.saved.post ? `<div class="ans"><p class="lab">Your check-ins</p><p class="rtext"><b>Confidence before:</b> ${esc(S.saved.pre || "–")} / 10   <b>Prepared for next session:</b> ${esc(S.saved.post || "–")} / 10</p></div>` : ""}
      ${done.length ? `<div class="rbtns noprint">${btn("pdf", "Save as PDF")}</div>` : `<div class="hint">Your answers will show up here as you practice. ${btn("gp", "Start practicing", "ghost")}</div>`}
      ${P.items.map((it, i) => S.saved[it.id] ? `<div class="ans"><p class="lab">${i + 1} · ${it.kind} · ${it.name}, ${it.age}</p><p class="rtext">${esc(S.saved[it.id]).split("\n").map(l => l.replace(/^([A-Z][^:]{1,40}):/, "<b>$1:</b>")).join("\n")}</p>${it.type === "chat" && S.saved.feedback ? fb(S.saved.feedback) : ""}</div>` : "").join("")}
      <p class="disc">Fictional clients. Professional education, not supervision, therapy, or crisis support.</p>`;
    const pdf = $("#pdf"); if (pdf) pdf.onclick = () => { document.body.dataset.print = "answers"; window.print(); };
    const gp = $("#gp"); if (gp) gp.onclick = practice;
  }

  async function boot() {
    const sid = qs.get("session_id");
    if (sid) {
      app.innerHTML = `<main id="day"><div class="locked"><p class="big">Unlocking your pack…</p><p>One moment.</p></div></main>`;
      for (let n = 0; n < 6; n++) {
        try { const j = await call("claim", { session_id: sid }); T = j.t; history.replaceState(null, "", "/pack?t=" + T); if (window.gtag) gtag("event", "pack_purchase", { product: j.product }); break; }
        catch (e) { if (n === 5) { app.innerHTML = `<main id="day"><div class="locked"><p class="big">Almost there</p><p>${esc(e.message)} If this keeps happening, email admin@theconfidentclinician.me.</p></div></main>`; return; } await new Promise(r => setTimeout(r, 2000)); }
      }
      app.innerHTML = `<main id="day"></main>`;
    }
    if (!T) { app.innerHTML = `<main id="day"><div class="locked"><p class="big">Use your private link</p><p>Open the link in your email to get back into your pack.</p><a class="btn" href="/practice-packs">See Practice Packs</a></div></main>`; return; }
    try { const s = await call("state"); Object.assign(S, { pack: s.pack, saved: s.saved || {}, first: s.first }); }
    catch (e) { app.innerHTML = `<main id="day"><div class="locked"><p class="big">That link didn’t work</p><p>${esc(e.message)}</p></div></main>`; return; }
    $("#hi").textContent = S.first ? `Hi, ${S.first}` : "";
    const any = S.pack.items.some(i => S.saved[i.id]);
    any ? practice() : lesson();
  }
  boot();
})();
