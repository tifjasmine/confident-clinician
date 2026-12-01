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
    { n: 1, kind: "Write it", title: "The first five minutes", client: "Nia", age: 26, mins: 8 },
    { n: 2, kind: "Read the conversation", title: "The moment that slipped by", client: "Owen", age: 34, mins: 10 },
    { n: 3, kind: "Listen", title: "What's under the words", client: "Carmen", age: 41, mins: 8 },
    { n: 4, kind: "Choose your move", title: "“What would you do?”", client: "Eli", age: 23, mins: 8 },
    { n: 5, kind: "Live chat", title: "Your turn, in real time", client: "Jess", age: 31, mins: 12 },
  ];

  /* ---------- shared bits ---------- */
  const clientCard = (d, ctx, quote) => `<div class="client"><div class="av">${d.client[0]}</div><div><p class="cn">${d.client}, ${d.age}</p><p class="cx">${ctx}</p></div></div>${quote ? `<blockquote class="q">“${quote}”</blockquote>` : ""}`;
  const box = (id, ph) => `<textarea id="${id}" rows="4" placeholder="${ph}"></textarea>`;
  const noteCard = txt => `<div class="note"><p class="lab">Practice partner note</p><p>${esc(txt)}</p></div>`;
  const examples = (title, list) => `<div class="ex"><p class="lab">${title}</p>${list.map(e => `<div class="exi"><p class="say">“${e.say}”</p><p class="why">${e.why}</p></div>`).join("")}<p class="small">Each one opens a different door. There isn’t one right answer.</p></div>`;
  const chips = (name, opts, multi) => `<div class="chips" data-chips="${name}" data-multi="${multi ? 1 : ""}">${opts.map((o, i) => `<button type="button" class="chip" data-i="${i}">${o}</button>`).join("")}</div>`;
  const reveal = (el, html) => { const d = document.createElement("div"); d.className = "rev"; d.innerHTML = html; el.appendChild(d); setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); return d; };
  const btn = (id, label, cls = "") => `<button type="button" class="btn ${cls}" id="${id}">${label}</button>`;
  const picked = name => [...document.querySelectorAll(`[data-chips="${name}"] .chip.on`)].map(b => b.textContent);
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
  async function getNote(day, text, host) {
    const ph = reveal(host, `<div class="note wait"><p class="lab">Practice partner note</p><p>Reading your response…</p></div>`);
    try { const j = await call("note", { day, text }); ph.innerHTML = noteCard(j.note); }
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

  /* ---------- Day 1: Write it (Nia) ---------- */
  function day1(main, d) {
    main.innerHTML = `${clientCard(d, "First session. She sits down, looks at the floor, and says:", "Honestly? I don’t really know why I’m here. My mom kind of made me come.")}
      <p class="ask">What would you say next? Type it the way you’d actually say it. One or two sentences. Don’t overthink it.</p>
      ${box("r1", "I’d say…")}${btn("s1", "Send my response")}<div id="h1"></div>`;
    $("#s1").onclick = async e => {
      const v = $("#r1").value.trim(); if (v.length < 3) return $("#r1").focus();
      e.target.disabled = true; $("#r1").readOnly = true; e.target.textContent = "Sent ✓";
      const host = $("#h1");
      await getNote(1, v, host);
      reveal(host, examples("Three ways other therapists might respond", [
        { say: "So coming here wasn’t really your idea.", why: "Stays right with what she said. She hears that you caught the “my mom made me” part, and nobody pushes." },
        { say: "What do you think your mom is hoping might change?", why: "Gets curious through someone else’s eyes. That can be easier to answer than “why are you here?”" },
        { say: "That’s okay. We don’t have to figure out the why today. What’s it like sitting here right now?", why: "Takes the pressure off and brings her into the room with you." },
      ]) + `<p class="ask">Which one is closest to how you naturally respond?</p>${chips("c1", ["The first one", "The second one", "The third one", "Mine was different"])}${btn("f1", "Finish Day 1", "hide")}`);
      host.addEventListener("pick", () => $("#f1").classList.remove("hide"));
      $("#f1").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(1, `Response: ${v}\nClosest to: ${picked("c1")[0] || "-"}`, host));
    };
  }

  /* ---------- Day 2: Read the conversation (Owen) ---------- */
  const OWEN = [
    ["t", "So how was your week?"],
    ["c", "Fine. Busy. Work stuff."],
    ["t", "What kind of work stuff? Is it the same project? Are you still staying late?", "Three questions in one breath is a lot to answer. Good eye. But keep looking: there’s a bigger moment later."],
    ["c", "Yeah. Same thing. It’s fine.", "“It’s fine,” twice now. Worth noticing! But there’s an even bigger moment coming."],
    ["t", "Have you thought more about talking to your manager?"],
    ["c", "Not really. I mean… my dad always said complaining is for people who can’t handle it.", "", true],
    ["t", "Okay. So what might make it easier to bring it up with your manager?", "Close! This is where the session moved on. Look at what Owen said right before it."],
    ["c", "I don’t know. Maybe."],
  ];
  function day2(main, d) {
    main.innerHTML = `${clientCard(d, "Fourth session. Here’s a few minutes of a session with Owen.")}
      <p class="ask">Read it through, then <b>tap the line where the session could have gone deeper.</b></p>
      <div class="convo">${OWEN.map((l, i) => `<button type="button" class="ln ${l[0]}" data-l="${i}"><span class="who">${l[0] === "t" ? "Therapist" : "Owen"}</span>${l[1]}</button>`).join("")}</div><div id="h2"></div>`;
    const host = $("#h2"); let tries = 0, found = false, hint;
    main.querySelectorAll(".ln").forEach(b => b.onclick = () => {
      if (found) return;
      const l = OWEN[b.dataset.l];
      if (l[3]) {
        found = true; b.classList.add("hit"); if (hint) hint.remove();
        reveal(host, `<div class="call"><p class="lab">There it is</p><p>Owen handed over something important about where his “it’s fine” comes from, and the session moved right past it to problem-solving. Nothing wrong with the problem-solving. It just came before Owen felt heard.</p></div>
          <p class="ask">You’re the therapist now. What would you say right after Owen’s line about his dad?</p>${box("r2", "I’d say…")}${btn("s2", "Send my response")}<div id="h2b"></div>`);
        $("#s2").onclick = async e => {
          const v = $("#r2").value.trim(); if (v.length < 3) return $("#r2").focus();
          e.target.disabled = true; $("#r2").readOnly = true; e.target.textContent = "Sent ✓";
          const h2 = $("#h2b"); await getNote(2, v, h2);
          reveal(h2, examples("A few other ways in", [
            { say: "Your dad’s voice sounds pretty loud around this.", why: "Names what’s happening without analyzing it. Owen can take it or leave it." },
            { say: "Complaining is for people who can’t handle it… what’s it like carrying that into work?", why: "Uses his exact words and gets curious about how they land for him now." },
            { say: "Hold on, I don’t want to skip past that. Say more about your dad?", why: "Simply slows things down so the moment doesn’t get lost." },
          ]) + btn("f2", "Finish Day 2"));
          $("#f2").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(2, `Tries to find the moment: ${tries + 1}\nResponse: ${v}`, h2));
        };
      } else {
        tries++; b.classList.add("miss");
        if (hint) hint.remove();
        hint = reveal(host, `<div class="hint">${l[2] || "Not quite. Look for a moment where Owen gives you more than the question asked for."}${tries >= 3 ? ` <button type="button" class="link" id="show2">Show me</button>` : ""}</div>`);
        const sh = $("#show2"); if (sh) sh.onclick = () => main.querySelector('[data-l="5"]').click();
      }
    });
  }

  /* ---------- Day 3: Listen (Carmen) ---------- */
  const EAR = [
    ["“It’s been a good week”", "She leads with good news. Sometimes that’s true. Sometimes it’s the answer people think we want."],
    ["“Really.”", "When someone adds “really,” they may be convincing themselves a little, too."],
    ["“My sister moved out”", "A big change, said quickly and in the middle of a sentence."],
    ["“The house is quiet now”", "Quiet can mean peaceful, or lonely. You don’t know yet, and that’s worth being curious about."],
    ["“Nice, I guess”", "The “I guess” softens it. That’s often where the real feeling is hiding."],
    ["Her tone", "Her voice doesn’t match her words. When tone and words don’t line up, the tone usually tells you more."],
  ];
  function day3(main, d) {
    main.innerHTML = `${clientCard(d, "You ask how her week was. Put your headphones in and listen to how she answers.")}
      <div class="player"><button type="button" class="play" id="play" aria-label="Play Carmen">▶</button><div><p class="pl1">Carmen</p><p class="pl2" id="pst">Tap to listen · about 10 seconds</p></div></div>
      <button type="button" class="link" id="tx">Show what she said</button><p class="txt hide" id="txt">“It’s been a good week. Really. My sister moved out on Sunday, so the house is quiet now. Which is nice, I guess.”</p>
      <div id="h3"></div>`;
    let audio, listened = false;
    $("#tx").onclick = () => { $("#txt").classList.toggle("hide"); step2(); };
    $("#play").onclick = async () => {
      const st = $("#pst");
      if (!audio) {
        st.textContent = "Loading her voice…";
        try { const j = await call("audio"); audio = new Audio("data:audio/mpeg;base64," + j.audio); }
        catch { st.textContent = "Couldn’t load the audio, so here’s what she said."; $("#txt").classList.remove("hide"); step2(); return; }
        audio.onended = () => { $("#play").classList.remove("on"); st.textContent = "Tap to listen again"; if (!listened) { listened = true; step2(); } };
      }
      $("#play").classList.add("on"); st.textContent = "Playing…"; audio.currentTime = 0; audio.play().catch(() => { st.textContent = "Tap again to play"; });
    };
    function step2() {
      if ($("#ear")) return;
      const host = $("#h3");
      reveal(host, `<p class="ask" id="ear">What caught your ear? Tap everything you noticed.</p>${chips("c3", EAR.map(e => e[0]), true)}${btn("e3", "See what each one might mean")}<div id="h3b"></div>`);
      $("#e3").onclick = e => {
        const p = picked("c3"); if (!p.length) return;
        e.target.disabled = true;
        const h = $("#h3b");
        reveal(h, `<div class="ex"><p class="lab">What you noticed</p>${EAR.filter(x => p.includes(x[0])).map(x => `<div class="exi"><p class="say">${x[0]}</p><p class="why">${x[1]}</p></div>`).join("")}${p.length < EAR.length ? `<p class="small">Everything on that list was worth noticing. There’s no wrong pick.</p>` : `<p class="small">You caught all of it. Nice ears.</p>`}</div>
          <p class="ask">Now respond to Carmen. What would you say?</p>${box("r3", "I’d say…")}${btn("s3", "Send my response")}<div id="h3c"></div>`);
        $("#s3").onclick = async ev => {
          const v = $("#r3").value.trim(); if (v.length < 3) return $("#r3").focus();
          ev.target.disabled = true; $("#r3").readOnly = true; ev.target.textContent = "Sent ✓";
          const hc = $("#h3c"); await getNote(3, v, hc);
          reveal(hc, examples("A few other ways in", [
            { say: "You said ‘nice, I guess.’ I’m curious about the ‘I guess’ part.", why: "Picks up the softest words, where the feeling may be." },
            { say: "A quiet house after your sister leaves… what’s that been like?", why: "Gets curious about the change without deciding how she feels about it." },
            { say: "Your words say good week, but your voice sounds a little tired. Am I reading that right?", why: "Gently names the mismatch and lets her correct you." },
          ]) + btn("f3", "Finish Day 3"));
          $("#f3").onclick = x => withBusy(x.target, "Saving…", () => finishDay(3, `Noticed: ${p.join(", ")}\nResponse: ${v}`, hc));
        };
      };
    };
  }

  /* ---------- Day 4: Choose your move (Eli) ---------- */
  const ELI = [
    { say: "I can’t decide for you, but I really want to help you think it through. What’s pulling you each way?", reply: "I’ve made the list like fifty times. I just keep going in circles.", note: "Respectful, and it keeps the choice with Eli. The risk: he’s already done the pros and cons, so this can feel like more of the same." },
    { say: "It sounds like you really want someone to just tell you. What would it be like if someone did?", reply: "…Honestly? A relief. Then if it goes badly, it’s not on me.", note: "Moves from the decision to what’s underneath it, and can open something big. The risk: too early, it can feel like you’re dodging his question." },
    { say: "I’ll be honest: I notice you light up when you talk about Denver. Have you noticed that?", reply: "Do I? …Yeah. Maybe. That kind of scares me.", note: "Shares what you see without making the call. The risk: he may hear it as your vote." },
  ];
  function day4(main, d) {
    main.innerHTML = `${clientCard(d, "Third session about the same decision: take a job in Denver, or stay near family. He looks right at you.", "Can I just ask you something? What would you do if you were me?")}
      <p class="ask">Pick what you’d say. None of these are wrong. Each one leads somewhere different.</p>
      <div class="opts">${ELI.map((o, i) => `<button type="button" class="opt" data-o="${i}">“${o.say}”</button>`).join("")}</div><div id="h4"></div>`;
    const host = $("#h4"); let first = null;
    main.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      const i = +b.dataset.o, o = ELI[i];
      if (b.classList.contains("seen")) return;
      b.classList.add("seen"); if (first === null) { first = i; b.classList.add("mine"); }
      reveal(host, `<div class="rx"><p class="lab">${first === i ? "You chose" : "Another option"}</p><p class="say">“${o.say}”</p><div class="eli"><span>Eli</span>${o.reply}</div><p class="why">${o.note}</p></div>`);
      const left = ELI.length - main.querySelectorAll(".opt.seen").length;
      const tip = $("#tip4"); if (tip) tip.remove();
      if (left) reveal(host, `<p class="hint" id="tip4">Tap ${left === 2 ? "the other two" : "the last one"} above to see where ${left === 2 ? "they" : "it"} would have gone.</p>`);
      if (!left) {
        reveal(host, `<p class="ask">Be honest: which one would you most likely say in the moment?</p>${chips("c4", ["The first", "The second", "The third", "None of them"])}<textarea id="r4" rows="2" placeholder="Why? (optional)"></textarea>${btn("f4", "Finish Day 4")}`);
        $("#f4").onclick = ev => withBusy(ev.target, "Saving…", () => finishDay(4, `First pick: option ${first + 1}\nWould really say: ${picked("c4")[0] || "-"}\nWhy: ${$("#r4").value.trim() || "-"}`, host));
      }
    });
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
  function finish(main) {
    main.innerHTML = `<div class="fin"><p class="kick">5 days. 5 clients.</p><h2>You did it, ${esc(S.first || "friend")}.</h2>
      <p>You wrote, read, listened, chose, and talked it through live. That’s what confidence is made of: reps.</p>
      <ul class="recap">${DAYS.map(d => `<li><b>Day ${d.n}</b> ${d.kind} with ${d.client}</li>`).join("")}</ul></div>
      ${S.feedback ? `<details class="fbd"><summary>Your Day 5 feedback</summary>${fb(S.feedback)}</details>` : ""}
      <div class="offer o1"><p class="lab">Want real feedback from me?</p><h3>A live practice session with Tiffany</h3>
        <p>We meet on Zoom. I play the client, you practice in real time, and then I give you honest, specific feedback you can use in your next session.</p>
        <a class="btn light" id="live" href="${LIVE_URL || "mailto:admin@theconfidentclinician.me?subject=Live%20practice%20session"}" target="_blank" rel="noopener">${LIVE_URL ? "Book my session" : "Ask about a session"}</a></div>
      <div class="offer o2"><p class="lab">Keep practicing</p><h3>The Clinical Confidence Lab</h3>
        <p>Four weeks of short lessons from me and practice like this, with more clients, voice sessions, and a confidence profile you keep. Join the waitlist to hear first when it opens.</p>
        <button type="button" class="btn" id="wl">Join the waitlist</button></div>
      <p class="disc">Clients in this challenge are fictional. This is professional education, not clinical supervision, therapy, or crisis support.</p>`;
    $("#live").onclick = () => { call("click", { what: "live" }).catch(() => {}); };
    $("#wl").onclick = e => withBusy(e.target, "Adding you…", async () => { await call("click", { what: "waitlist" }); e.target.textContent = "You’re on the list ✓"; });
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
    const head = `<p class="kick">Day ${d.n} · ${d.kind} · about ${d.mins} min</p><h2>${d.title}</h2>`;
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
