/* "What's Your Stuck Spot?" quiz. Result content is a DRAFT for Tiffany's review.
   Types are about where confidence gets stuck; they intentionally don't mirror the Lab's frameworks. */
(() => {
  const API = "/.netlify/functions/stuck-spot-quiz";
  const OFFER_ENDS = Date.parse("2027-01-01T05:00:00Z"); /* Lab Week 1 for $37 through Dec 31 (Eastern) */
  const $ = s => document.querySelector(s);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const T = ["over", "peace", "perfect", "second"];
  const Q = [
    ["A client goes quiet for a long moment. What’s happening in your head?",
      { over: "I’m already planning what to say next.", peace: "I want to ease the tension before it gets awkward.", perfect: "I’m wondering if my last question was the wrong one.", second: "I’m not sure if I’m allowed to just wait, or if I should be doing something." }],
    ["After a hard session, you usually…",
      { over: "Run through the whole session, trying to make sense of it.", peace: "Worry the client left upset with you.", perfect: "Replay the one thing you wish you’d said differently.", second: "Wonder if a more experienced therapist would have handled it better." }],
    ["A client says, “No, that’s not it at all.” You…",
      { over: "Quickly search for a better way to say it.", peace: "Apologize and smooth it over.", perfect: "Feel a flash of “I got it wrong.”", second: "Doubt your read, even if you were partly right." }],
    ["In supervision, you’re most likely to…",
      { over: "Bring a long list of thoughts and theories.", peace: "Talk about the cases that are going well.", perfect: "Bring a case only after you’ve figured out what went wrong.", second: "Ask what you “should” have done." }],
    ["Your biggest worry in session is…",
      { over: "Losing track of where the session is going.", peace: "Making a client uncomfortable or upset.", perfect: "Saying the wrong thing.", second: "Being found out as not knowing enough." }],
    ["A client brings up something you’ve never worked with before. You…",
      { over: "Start mentally flipping through every model you know.", peace: "Focus on keeping them comfortable.", perfect: "Stay up that night researching it.", second: "Wonder if they deserve someone more experienced." }],
    ["A client asks you a personal question. You…",
      { over: "Analyze why they might be asking before you answer.", peace: "Answer so they feel comfortable, even if you’d rather not.", perfect: "Freeze, worried there’s a “right” way to handle it.", second: "Wonder what your supervisor would want you to say." }],
    ["Your progress notes are usually…",
      { over: "Detailed. Sometimes more than they need to be.", peace: "Gentle, so nothing sounds critical of the client.", perfect: "Rewritten more than once.", second: "Double-checked against templates or examples." }],
    ["A client tells you, “This really helped.” You…",
      { over: "Think about what worked so you can do it again.", peace: "Feel relief that they’re happy.", perfect: "Think about the parts that could’ve been better.", second: "Assume they’re just being nice." }],
    ["What would help you most right now?",
      { over: "Getting out of my head and being more present.", peace: "Feeling okay with tension and hard conversations.", perfect: "Letting go of getting it “perfect.”", second: "Trusting what I already know." }],
  ];
  const R = {
    over: { name: "The Overthinker", line: "Your mind is your superpower. In session, it can also be the thing that pulls you out of the room.",
      looks: ["Planning your next question while the client is still talking", "Losing the thread because you’re tracking ten things at once", "Feeling mentally wiped after sessions"],
      strength: "You notice patterns other people miss. When you’re present, that curiosity makes clients feel deeply understood.",
      tips: ["When you catch yourself planning, come back to the last few words your client said.", "Let one question go unasked each session. See what happens in the space.", "After session, write down one thing you noticed about the client, not about yourself."] },
    peace: { name: "The Peacekeeper", line: "You’re warm and deeply attuned. But keeping things comfortable can keep sessions on the surface.",
      looks: ["Rushing to fill silences or reassure", "Smoothing things over when a client pushes back", "Holding back an observation because it might upset them"],
      strength: "Clients feel safe with you fast. That safety is exactly what lets you go deeper, once you trust it.",
      tips: ["Let one silence go a few beats longer than feels comfortable.", "When a client pushes back, get curious instead of smoothing it over: “Tell me more about that.”", "Notice when your reassurance is calming them, and when it’s calming you."] },
    perfect: { name: "The Perfectionist", line: "You care so much about getting it right that “right” can get in the way of being real.",
      looks: ["Searching for the perfect response while the moment passes", "Replaying sessions late into the night", "Feeling like one misstep undoes everything"],
      strength: "Your high standards mean you take this work seriously, and clients can feel that care.",
      tips: ["Aim for “present and good enough” over perfect.", "Remember that a missed moment can be revisited: “I’ve been thinking about what you said last week.”", "Give yourself one replay. Write it down once, then close the notebook."] },
    second: { name: "The Second-Guesser", line: "You know more than you trust. The knowledge is there. The confidence to use it is what’s catching up.",
      looks: ["Waiting for permission before trusting your read", "Comparing yourself to more experienced therapists", "Brushing off compliments and good sessions"],
      strength: "Your humility makes you a careful, open-minded clinician. You just need proof that your instincts are good.",
      tips: ["Before supervision, write down your own answer first, then compare.", "Keep a running “what went well” list after sessions.", "Try saying your observation out loud, gently: “I’m wondering if…”"] },
  };
  const S = store.get("tcc-quiz") || { i: 0, a: [] };
  const save = () => store.set("tcc-quiz", S);
  const stage = $("#stage");
  const src = (() => { const p = new URLSearchParams(location.search); return ["utm_source", "utm_medium", "utm_campaign", "src"].map(k => p.get(k) ? `${k}=${p.get(k)}` : "").filter(Boolean).join("&") || document.referrer || "direct"; })();
  const top = () => window.scrollTo({ top: stage.offsetTop - 10, behavior: "smooth" });

  /* fixed shuffled order per question so "A" isn't always the same type */
  const order = Q.map((_, i) => T.map((t, k) => T[(k + i) % 4]));

  function ask() {
    $("#intro").classList.add("hide");
    const i = S.i, [q, opts] = Q[i];
    stage.innerHTML = `<div class="bar"><i style="width:${(i / Q.length) * 100}%"></i></div><p class="kick qn">Question ${i + 1} of ${Q.length}</p><h2 class="qq">${q}</h2>
      <div class="opts">${order[i].map(t => `<button type="button" class="opt ${S.a[i] === t ? "on" : ""}" data-t="${t}">${opts[t]}</button>`).join("")}</div>
      ${i ? `<button type="button" class="link back" id="bk">← Back</button>` : ""}`;
    stage.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      S.a[i] = b.dataset.t; b.classList.add("on");
      setTimeout(() => { S.i = i + 1; save(); S.i < Q.length ? ask() : gate(); }, 180);
    });
    const bk = $("#bk"); if (bk) bk.onclick = () => { S.i = i - 1; save(); ask(); };
    top();
  }
  function score() {
    const c = { over: 0, peace: 0, perfect: 0, second: 0 }; S.a.forEach(t => c[t]++);
    const max = Math.max(...Object.values(c));
    const tied = T.filter(t => c[t] === max);
    return { type: tied.includes(S.a[Q.length - 1]) ? S.a[Q.length - 1] : tied[0], c };
  }
  function gate() {
    const { type, c } = score();
    stage.innerHTML = `<div class="bar"><i style="width:100%"></i></div>
      <div class="gate" style="margin-top:18px"><p class="lab" style="color:var(--peach)">Your result is ready</p><h2>Where should I send <em>your stuck spot</em>?</h2>
      <p style="margin-top:8px;opacity:.9">You’ll see it right away, and I’ll email you a copy with your tips.</p>
      <form id="gf"><input name="first" autocomplete="given-name" placeholder="First name" required><input name="email" type="email" autocomplete="email" placeholder="Email" required>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn" type="submit">Get my results →</button><p class="msg" role="status"></p>
      <p class="fine">I’ll also send you occasional tips for newer therapists. Unsubscribe anytime.</p></form></div>
      <button type="button" class="link back" id="bk">← Back</button>`;
    $("#bk").onclick = () => { S.i = Q.length - 1; save(); ask(); };
    $("#gf").onsubmit = async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector("button"), m = f.querySelector(".msg");
      b.disabled = true; b.textContent = "Getting your result…"; m.textContent = "";
      try {
        const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", first: f.first.value, email: f.email.value, website: f.website.value, source: src,
          result: R[type].name, scores: T.map(t => `${R[t].name.replace("The ", "")} ${c[t]}`).join(", "), answers: S.a.map((t, i) => `${i + 1}. ${Q[i][1][t]}`).join("\n") }) });
        const j = await r.json(); if (!j.ok) throw new Error(j.message || "Something went wrong. Please try again.");
        Object.assign(S, { first: f.first.value.trim(), email: f.email.value.trim(), type, done: true }); save();
        if (window.gtag) gtag("event", "quiz_complete", { result: R[type].name });
        result();
      } catch (err) { m.textContent = err.message; b.disabled = false; b.textContent = "Get my results →"; }
    };
    top();
  }
  function result() {
    $("#intro").classList.add("hide");
    const r = R[S.type], dec = Date.now() < OFFER_ENDS;
    stage.innerHTML = `<div class="res"><p class="kick">${esc(S.first ? S.first + ", your" : "Your")} stuck spot</p><h2>${r.name.replace(/^The /, "The <em>")}</em></h2><p class="tagl">${r.line}</p>
      <div class="blk"><p class="lab">What it can look like in session</p><ul>${r.looks.map(x => `<li>${x}</li>`).join("")}</ul></div>
      <div class="blk str"><p class="lab">Your hidden strength</p><p>${r.strength}</p></div>
      <div class="blk"><p class="lab">Try this week</p><ol>${r.tips.map(x => `<li>${x}</li>`).join("")}</ol></div></div>
      <div class="choice c-lab labcard">${dec ? `<span class="badge">December only</span>` : ""}<p class="lab">Your next step</p><h3>Practice your way out of it in the Clinical Confidence Lab</h3>
        <p>Tips help. Practice changes things. In the Lab, you work through the exact moments where ${r.name.toLowerCase().replace("the ", "")}s get stuck, with fictional clients who respond to what you say.</p>
        ${dec ? `<p class="price"><b>$37</b> for Week 1</p>` : ""}
        <ul class="perks"><li>Mini lessons from me on the skills, mindset, and moments that build real clinical confidence</li><li>A variety of ways to practice: writing, listening, choosing your next move, and live voice sessions</li><li>Real, personalized feedback on your responses</li><li>Your own confidence profile, so you can watch your growth week by week</li></ul>
        ${dec ? `<button type="button" class="btn" id="buy">Start Week 1 for $37</button><p class="fine">Start today, at your own pace. Weeks 2–4 open January 1 ($167).</p>` : `<button type="button" class="btn" id="wl">Join the waitlist</button><p class="fine">You’ll be the first to know when the Lab opens again.</p>`}
        <p class="msg small" id="om"></p></div>
      <p class="others">Curious about the others? <button type="button" class="link" id="redo">Retake the quiz</button></p>`;
    const needEmail = () => {
      if (S.email) return false;
      if (!$("#oe")) { $("#om").insertAdjacentHTML("beforebegin", `<input id="oe" type="email" autocomplete="email" placeholder="Your email" style="width:100%;margin-top:12px;border:1.5px solid var(--line);border-radius:14px;padding:13px 14px;font:400 16px Jost,sans-serif">`); $("#om").textContent = "Add your email, then tap the button again."; $("#oe").focus(); return true; }
      const v = $("#oe").value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) { $("#om").textContent = "Please add a valid email."; return true; }
      S.email = v; save(); return false;
    };
    const post = async (action) => {
      const r2 = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, first: S.first || "", email: S.email || "" }) });
      const j = await r2.json(); if (!j.ok) throw new Error(j.message || "Something went wrong. Please try again."); return j;
    };
    const busy = async (b, label, fn) => { const o = b.textContent; b.disabled = true; b.textContent = label; try { await fn(); } catch (e) { $("#om").textContent = e.message; b.disabled = false; b.textContent = o; } };
    const bb = $("#buy"); if (bb) bb.onclick = () => !needEmail() && busy(bb, "Opening checkout…", async () => {
      const j = await post("buy");
      if (j.paid) { bb.outerHTML = `<p class="sent">You’re already in! <a href="/course/lab">Sign in to the Lab →</a></p>`; return; }
      if (window.gtag) gtag("event", "quiz_lab_checkout"); location.href = j.pay;
    });
    const wl = $("#wl"); if (wl) wl.onclick = () => !needEmail() && busy(wl, "Adding you…", async () => { await post("waitlist"); wl.textContent = "You’re on the list ✓"; });
    $("#redo").onclick = () => { Object.assign(S, { i: 0, a: [], done: false }); save(); ask(); };
    top();
  }

  $("#start").onclick = () => { if (S.i >= Q.length && !S.done) gate(); else { if (S.done) Object.assign(S, { i: 0, a: [], done: false }); ask(); } };
  const rq = new URLSearchParams(location.search).get("r");
  if (rq && R[rq]) { S.type = rq; S.done = true; save(); result(); }
  else if (S.done && S.type) result();
  else if (S.i > 0 && S.i < Q.length) { $("#start").textContent = "Pick up where you left off →"; }
})();
