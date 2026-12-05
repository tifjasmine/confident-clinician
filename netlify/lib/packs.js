/* Paid Practice Packs + Supervisor Toolkit. All clinical content is a DRAFT for Tiffany's review.
   Pack content is served only to buyers (via practice-pack state), so it isn't in a public file.
   Every item uses a different fictional client. No Lab frameworks are named. */

const PRODUCTS = {
  "first-sessions": {
    kind: "pack",
    name: "Practice Pack: First Sessions",
    short: "First Sessions",
    price: process.env.PACK_FIRST_SESSIONS_PRICE_ID || "price_1Ui8veASlf43jszV2XMn2o4t",
    amount: 1900,
  },
  "supervisor-toolkit": {
    kind: "toolkit",
    name: "Supervisor Toolkit",
    short: "The Supervisor’s Practice Toolkit",
    price: process.env.SUPERVISOR_TOOLKIT_PRICE_ID || "price_1Ui8vgASlf43jszVnE1hgWHV",
    amount: 3900,
    file: "/downloads/supervisor-practice-toolkit-7f3k9q.pdf",
  },
};

const FIRST_SESSIONS = {
  title: "First Sessions",
  intro: "The first session sets the tone for everything after it. Start with the mini lesson, practice with five clients, then keep the intervention toolkit for your next real first session.",
  downloads: [
    { h: "The First Session Guide", d: "11 pages: a session roadmap, question bank, curveballs, confidentiality & HIPAA in plain language, and an annotated sample progress note.", url: "/downloads/first-session-guide-7285fa40.pdf" },
    { h: "First Session Cheat Sheet", d: "One printable page: the three jobs, a 50-minute map, opening and closing lines.", url: "/downloads/first-session-cheat-sheet-7285fa40.pdf" },
    { h: "New Client Intake Template", d: "A thorough, client-friendly intake you can customize for your practice.", url: "/downloads/new-client-intake-template-7285fa40.pdf" },
  ],
  lesson: {
    title: "The first session, <em>simplified</em>",
    lead: "A first session isn’t an intake form with feelings. It’s the first time this person decides whether it’s safe to come back. That takes pressure off you: you don’t have to fix anything today. You have three jobs.",
    jobs: [
      { h: "Help them feel safe with you", p: "Warmth comes before questions. Most clients walk in nervous, unsure what to say, or half-convinced this won’t help.", try: ["Name the nerves gently: “A lot of people feel a little awkward the first time.”", "Let them know they can share as much or as little as feels okay.", "Slow your pace. Calm is contagious."] },
      { h: "Set the frame", p: "A clear frame calms anxious clients. People relax when they know how this works, what stays private, and what happens next.", try: ["Explain how today will go in two or three sentences, not a lecture.", "Cover confidentiality and its limits in plain words.", "Mention time: how long sessions are and how you’ll end."] },
      { h: "Understand why now", p: "You don’t need their whole history today. You need to understand what brought them in now, and what they hope will be different.", try: ["“What made you reach out now, rather than six months ago?”", "“If this really helped, what would be different?”", "Listen for the reason under the reason."] },
    ],
    traps: [
      { h: "Interview mode", p: "Firing off intake questions to finish the paperwork. The client answers, but doesn’t feel known." },
      { h: "Over-explaining", p: "A long speech about your approach. Two or three plain sentences is plenty." },
      { h: "Promising outcomes", p: "“I can definitely help you.” Warm, but it’s a promise you can’t keep yet." },
      { h: "Fixing too fast", p: "Advice in the first 20 minutes, before you understand the problem or the person." },
      { h: "Running out of time", p: "Skipping the ending. Save five minutes to reflect back what you heard and say what happens next." },
    ],
    roadmap: [
      { t: "0–5", h: "Welcome & frame", p: "Warm hello, how today will go, confidentiality, time." },
      { t: "5–30", h: "Their story", p: "Why now, what’s hard, what they’ve tried, a little context, safety." },
      { t: "30–42", h: "Collaborate", p: "What they hope will change, strengths, how you’ll work together." },
      { t: "42–50", h: "Close", p: "Reflect back, next steps, “What was it like to talk today?”" },
    ],
    enough: "Good enough looks like this: they leave feeling heard, knowing what happens next, and with one small reason to come back.",
    before: "As you practice, notice your first instinct with each client. Then ask yourself: which of the three jobs does it serve?",
  },
  items: [
    { id: "fs1", type: "write", kind: "Write it", name: "Rina", age: 32, ctx: "Two minutes in. She sets her bag down and looks at you, waiting.", quote: "So… how does this work? Do I just start talking?",
      ask: "What do you say?",
      ex: [{ say: "There’s no wrong way to start. Maybe tell me a little about what made you reach out now?", why: "Gives permission and a gentle place to begin." },
           { say: "Good question. Today is mostly about getting to know you, and you getting a feel for me. Can I tell you a little about how I usually work?", why: "Sets the frame first, which helps an anxious client feel oriented." },
           { say: "Whatever feels easiest. Some people start with what’s been hard lately, some start with the basics.", why: "Offers choices without pressure." }] },
    { id: "fs2", type: "choose", kind: "Read the moment", name: "Theo", age: 27, ctx: "You’re going over the paperwork together. He stops you.", quote: "Wait. Does any of this go to my job? Like, can my boss find out I’m here?",
      q: "What’s your best response?",
      o: [{ t: "Reassure him: “Everything you say here stays between us.”", g: "risk", why: "Comforting, but not fully accurate. Confidentiality has limits, and promising more than you can keep can cost trust later." },
          { t: "Hand him the written policy so he can read it himself.", g: "ok", why: "Accurate, but reading alone can feel cold when he’s anxious. Pair it with plain words." },
          { t: "Explain confidentiality and its limits in plain words, then ask what’s behind the worry.", g: "best", why: "Answers his real question honestly, and the worry itself may tell you something important about him." },
          { t: "Ask “What makes you worried about that?” before answering.", g: "ok", why: "Curiosity is good, but answer the factual question first so he isn’t left sitting in the anxiety." }] },
    { id: "fs3", type: "listen", kind: "Listen & say it out loud", name: "Gloria", age: 61, ctx: "You ask what brings her in today.", clip: "gloria",
      text: "I’ve never done anything like this before. My daughter set it up. Honestly, I’m not sure I believe in therapy.",
      feel: ["Skepticism", "Nervousness", "Embarrassment", "Obligation", "Curiosity", "Hope"],
      hear: "Under the skepticism there may be nervousness, or a little embarrassment about needing help at all. And she came anyway, which says something. Respecting her doubt usually works better than arguing with it." },
    { id: "fs4", type: "tough", kind: "Tough moment", name: "Jamal", age: 40, ctx: "Forty minutes into your first session. He leans forward.", quote: "Okay, so what’s the plan? How long until I actually feel better?",
      o: [{ say: "Honest answer: it depends, and I don’t want to guess. What I can do is tell you what I’m noticing so far, and we can build a plan together.", reply: "Okay. That’s fair. What are you noticing?", note: "Honest and collaborative, and it invites him in. You’ll want to have a few real observations ready." },
          { say: "Most people start to feel some change within a few months.", reply: "A few months? I was hoping for, like, a few weeks.", note: "Concrete, which some clients need. The risk: a number can turn into a promise he holds you to." },
          { say: "It sounds like you’re really ready for things to change. What would “better” look like for you?", reply: "Honestly? Sleeping through the night. Not snapping at my kids.", note: "Turns it toward his goals, which is great for a first session. The risk: if you never answer his question, he may feel dodged." }] },
    { id: "fs5", type: "chat", kind: "Live chat", name: "Sasha", age: 22, ctx: "First session. She sits on the edge of the couch, holding her phone.", opener: "Um. Hi. So, I’ve never really done this before.",
      goal: "Help her feel safe enough to share what actually brought her in. Build connection first. You’ll get feedback at the end." },
  ],
  toolkit: [
    { h: "A warm opening that sets the frame", when: "The first minute, before any questions.", say: "“Before we dive in, I’ll tell you a little about how today usually goes. Mostly, I’ll be getting to know you and what brought you here. You can share as much or as little as feels okay, and you can ask me anything along the way. Does that sound alright?”" },
    { h: "Confidentiality in plain words", when: "Early in the first session, and anytime a client asks “who will know?”", say: "“What you say here stays between us, with a few important exceptions. If I’m worried about your safety or someone else’s, or if a court orders it, I may have to share information. If that ever happens, I’ll talk with you about it first whenever I can. What questions do you have about that?”", note: "Swap in the exact limits that apply in your state and setting." },
    { h: "“Why now?” questions", when: "After they’ve settled in. Pick one or two, not all four.", list: ["What made you reach out now, rather than six months ago?", "If therapy really helped, what would be different in your day-to-day?", "What have you already tried? What helped, even a little?", "Is there anything you want me to know that’s hard to say out loud?"] },
    { h: "A collaborative goal snapshot", when: "The last third of the session, once you understand what brought them in.", fill: ["By ____, I’d like to notice ____.", "One small sign that things are moving would be ____."], note: "Keep it in their words. Revisit it in session four or five." },
    { h: "When they ask “How long will this take?”", when: "Whenever it comes up. It usually means they’re hopeful and a little impatient.", say: "“It’s different for everyone, and I don’t want to guess before I know you better. Here’s what I can tell you: we’ll check in regularly about whether this is helping, and if it isn’t, we’ll change the plan together.”" },
    { h: "When they ask “What’s wrong with me?”", when: "Early, when they want a label before you know them.", say: "“Nothing about you sounds ‘wrong’ to me. Something’s clearly been hard, and I want to understand it with you before we name anything.”", note: "Avoid diagnosing in the first session. If your setting requires a diagnosis, explain it as a working starting point." },
    { h: "When they arrive late", when: "Ten or more minutes late. Warmth first, no lecture.", say: "“I’m really glad you made it. We have about 30 minutes, so let’s focus on what feels most important today.”", note: "Prioritize safety and why now. Save policies for the end or next session." },
    { h: "When safety comes up", when: "Any sign of thoughts of self-harm or suicide, on the intake or in the room.", say: "“Thank you for telling me. I’d like to understand more. Have you had thoughts of ending your life?”", note: "Ask directly and calmly. Follow your setting’s risk assessment protocol and make a safety plan before they leave." },
    { h: "When their last therapist didn’t help", when: "When they bring up a bad past experience.", say: "“I’m really glad you told me. What didn’t work for you? I’d like to do it differently.”", note: "This is gold. It tells you exactly what to avoid." },
    { h: "Closing the first session", when: "The last five minutes. Protect this time.", list: ["“Let me share what I heard today, and you tell me what I got right or wrong.”", "“What was it like to talk about this today?”", "“Is there anything you wish I’d asked?”", "“Here’s what I’m thinking for next time…”"] },
  ],
};

/* Server-only: AI contexts for each item, the audio clip, and the live-chat client. */
const SERVER = {
  "first-sessions": {
    ctx: {
      fs1: `Client: Rina, 32, first session, two minutes in: "So... how does this work? Do I just start talking?"`,
      fs3: `Client: Gloria, 61, first session, said: "I've never done anything like this before. My daughter set it up. Honestly, I'm not sure I believe in therapy." What may be underneath: nervousness, embarrassment, skepticism; she came anyway.`,
      fs4: `Client: Jamal, 40, forty minutes into a first session: "Okay, so what's the plan? How long until I actually feel better?"`,
    },
    clips: { gloria: { voice: "aura-2-thalia-en", text: "I've never done anything like this before. My daughter set it up. Honestly, I'm not sure I believe in therapy." } },
    chat: {
      opener: "Um. Hi. So, I've never really done this before.",
      sys: `You are role-playing SASHA, a fictional therapy client, in a short typed practice session with a newer therapist (the user). This is a training exercise focused on FIRST SESSIONS.
WHO SASHA IS: 22, college senior, first time in therapy. Polite, a little awkward, deflects with "it's not a big deal." She came because her roommate pushed her to.
HIDDEN MAP (never name these layers):
- SURFACE: "My roommate thought I should come. It's probably not a big deal." Short answers, checks if she's doing it right.
- MIDDLE (opens if the therapist makes her feel welcome, explains what to expect, is curious and unhurried, uses her words): she went through a breakup two months ago, hasn't been sleeping, and dropped a class. She's embarrassed it's "hitting this hard."
- CORE (only after the therapist stays gently with the middle for a turn or two): she worries she ruins every relationship and is "too much" for people. She gets quiet here ("...I don't usually say that").
HOW SHE MOVES: warmth, a clear sense of what therapy is, curiosity, one question at a time -> she relaxes and goes one layer deeper. Rapid-fire intake questions, jumping to advice or diagnosis, or reassurance like "everyone goes through breakups" -> she gets polite and brief, and stays put. Never jump two layers in one reply. If the therapist explains confidentiality or how sessions work, she visibly relaxes ("okay, that helps").
STYLE: 1 to 3 short sentences, natural speech. No stage directions or asterisks. Stay in character.
SAFETY: Sasha has no thoughts of harming herself or anyone. If asked directly, she answers honestly that she doesn't, and continues.
If the user writes something abusive, off-topic, or about a real person, step out of character in one sentence, kindly redirect, then continue as Sasha.`,
      wrap: `You'll get the transcript of a short typed FIRST-SESSION practice between a newer therapist ("You") and Sasha, a fictional client. Hidden from the trainee: Sasha starts guarded ("not a big deal"), can open up about a breakup, not sleeping, and dropping a class, and at the deepest about fearing she's "too much" for people. She opens up when the therapist is warm, explains what to expect, is curious and unhurried, and uses her words; she stays brief with rapid-fire intake questions, advice, or quick reassurance.
Write feedback with exactly these three short sections, plain text, each label on its own line:
What worked
(2 short bullets starting with "- ", each quoting a few of the trainee's actual words and saying what it opened up)
Try next time
(1 short bullet starting with "- ": one specific moment and one concrete alternative, offered as an option)
How far Sasha opened up
(1 kind, honest sentence: stayed near the surface, started to share about the breakup, or got to the deepest layer)
Under 130 words. If the session was very short, say so kindly.`,
      name: "Sasha",
    },
  },
};

const PACKS = { "first-sessions": FIRST_SESSIONS };
module.exports = { PRODUCTS, PACKS, SERVER };
