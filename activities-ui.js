// PPDK Learn & Grow | Arevin — Activities and rewards
// Load after theme.js and PPDK_STATE. No network, framework or build step required.
(function () {
  "use strict";
  // Report 1, figures 3 and 5. The browser demo and Node integration share
  // the same answer keys. Production callers supply the assignment and rule.
  const moneyTargets = [
    [30, 40, 50],
    [70, 80, 90],
    [120, 150, 170],
  ];
  const stepKeys = ["lamp", "lamp", "lamp", "fan", "lamp", "fan"];
  const wordKeys = ["ball", "cat", "apple", "car", "strawberry", "bread"];
  const objectKeys = ["door", "cup", "soap", "book"];
  const patternKeys = ["circle", "square", "triangle"];
  const socialKeys = ["greet", "wait", "share"];
  function evaluateAttempt({ activityId: id, round, difficulty: level, answer, retries }, rule = {}) {
    if (
      !Number.isInteger(level) ||
      level < 1 ||
      level > 3 ||
      ![round, retries].every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      throw new Error("Invalid difficulty, round or retry count");
    let correctItems = 1,
      valid = false;
    switch (id) {
      case "sounds":
        valid = answer === wordKeys[round % 6];
        break;
      case "labels":
        valid = answer === objectKeys[round % 4];
        break;
      case "patterns":
        valid = answer === patternKeys[(round + (level === 3 ? 2 : level === 2 ? 1 : 0)) % 3];
        break;
      case "count":
        valid = answer === [3, 5, 8][level - 1] + (round % 3);
        break;
      case "shop":
        valid =
          Array.isArray(answer) &&
          answer.every((n) => [10, 20, 50].includes(n) || (level === 3 && n === 100)) &&
          answer.reduce((a, b) => a + b, 0) === moneyTargets[level - 1][round % 3];
        break;
      case "turns":
        correctItems = 3;
        valid =
          Array.isArray(answer) && answer.length === 3 && socialKeys.every((key, i) => answer[i] === key);
        break;
      case "switch":
        correctItems = 2 * level;
        valid =
          Array.isArray(answer) &&
          answer.length === correctItems &&
          answer.every(
            (entry, i) =>
              Array.isArray(entry) &&
              entry[0] === stepKeys[i] &&
              entry[1] === [true, false, true, true, false, false][i],
          );
        break;
      case "aac":
        valid = ["break", "help", "water", "repeat"].includes(answer);
        correctItems = 0;
        break;
      case "feelings":
        valid =
          Array.isArray(answer) &&
          answer.length === 2 &&
          answer.every((a) => ["happy", "sad", "angry", "calm"].includes(a));
        correctItems = 0;
        break;
      case "sentence":
        valid =
          typeof answer === "string" &&
          /^(?:(?:I want to|I can|I like to) (?:paint|clap|read)|Saya (?:mahu|boleh|suka) (?:melukis|bertepuk tangan|membaca))\.$/.test(
            answer,
          );
        correctItems = 0;
        break;
    }
    if (!valid) throw new Error("Invalid or incomplete activity result");
    // The report specifies minScore but leaves scoring and its default open.
    // Only confirmed answers enter the denominator. Open responses are ungraded.
    if (!correctItems) return { score: null, passed: null, minScore: null };
    const score = Math.floor((100 * correctItems) / (correctItems + retries));
    const minScore = Math.round(value(rule.minScore ?? 50, 50, 0, 100));
    return { score, minScore, passed: score >= minScore };
  }
  function calculateReward(assessment, rule, balance) {
    if (
      rule.enabled === false ||
      assessment.passed === false ||
      (assessment.passed === null && rule.participation === false)
    )
      return null;
    const points = Math.round(value(rule.points ?? rule.starsPerActivity ?? 1, 1, 0, 10));
    if (!points) return null;
    const every = Math.round(value(rule.badgeEvery, 5, 1, 100));
    const total = balance + points;
    const badges = Math.floor(total / every) - Math.floor(balance / every);
    return {
      points,
      stars: points,
      total,
      badges,
      badgeName: badges ? String(rule.badgeName || "Learning Star") : null,
    };
  }
  function value(n, fallback, min, max) {
    return Number.isFinite(+n) ? Math.min(max, Math.max(min, +n)) : fallback;
  }
  if (typeof window === "undefined") {
    if (typeof module !== "undefined") module.exports = { evaluateAttempt, calculateReward };
    return;
  }
  const T = window.PPDK_THEME || {};
  const state = (window.PPDK_STATE ||= {});
  state.settings ||= {};
  state.attempts ||= [];
  state.offlineQueue ||= [];
  state.points = Math.max(0, Math.floor(Number(state.points) || 0));

  // Every catalogue entry maps a permanent ID to a renderer. Array order is visual only.
  const domains = [
    "Literacy|Literasi",
    "Numeracy|Numerasi",
    "Cognitive|Kognitif",
    "Communication|Komunikasi",
    "Social skills|Kemahiran sosial",
  ];
  const catalog = [
    ["sounds", 0, "Beginning Sounds|Bunyi Awal", soundMatch],
    ["count", 1, "Snack Counting|Kira Snek", count],
    ["switch", 2, "On & Off|Hidup & Padam", switches],
    ["aac", 3, "My Needs|Keperluan Saya", aac],
    ["feelings", 4, "How I Feel|Perasaan Saya", feelings],
    ["labels", 0, "Daily Labels|Label Harian", labels],
    ["shop", 1, "Snack Shop|Kedai Snek", shop],
    ["patterns", 2, "Pattern Builder|Bina Corak", patterns],
    ["sentence", 3, "Build a Sentence|Bina Ayat", sentence],
    ["turns", 4, "Taking Turns|Bergilir-gilir", turns],
  ].map(([id, domain, title, draw]) => ({ id, domain, title, draw }));
  const byId = (id) => catalog.find((a) => a.id === id);
  if (!state.activities?.length)
    state.activities = catalog.map(({ id, domain, title }) => ({
      id,
      domain: domains[domain].split("|")[0],
      title: title.split("|")[0],
    }));

  const language = () =>
    /^(ms|bm|malay)/i.test(state.language || state.lang || state.settings.language || "en");
  const tr = (pair) => pair.split("|")[Number(language())] || pair.split("|")[0];
  const owner = () => state.learnerId ?? state.activeLearnerId ?? "demo";
  function assigned(a) {
    const ids = state.assignedActivities ?? state.settings.assignedActivities;
    return (
      (!ids || ids.includes(a.id)) && !state.activities.some((x) => x.id === a.id && x.enabled === false)
    );
  }
  function difficulty(id) {
    const d = state.settings.difficulty ?? state.difficulty;
    const v = typeof d === "object" && d ? d[id] : d;
    return { easy: 1, medium: 2, hard: 3 }[v] || Math.round(value(v, 1, 1, 3));
  }
  const rules = () => state.rewardRules || state.settings.rewardRules || {};
  const goal = () => Math.round(value(rules().badgeEvery, 5, 1, 100));
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent("ppdk:" + name, { detail }));
  const uid = () => window.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2);
  let root,
    run,
    filter = -1,
    pulseTimer,
    speech,
    audio,
    promptText,
    replayText,
    paint;

  // Figure 4. A session has one terminal outcome. User input refreshes
  // the deadline, while speech, re-renders and breathing timers do not.
  const idleLimit = 15 * 60 * 1000;
  let idleTimer;
  function touchAttempt() {
    if (!run || run.finished) return true;
    if (run.learner !== owner() || state.role === "teacher" || !assigned(run)) {
      home();
      return false;
    }
    if (Date.now() - run.lastInput >= idleLimit) {
      expire();
      return false;
    }
    run.lastInput = Date.now();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(expire, idleLimit);
    return true;
  }
  function expire() {
    if (!run || run.finished) return;
    if (run.learner !== owner() || state.role === "teacher" || !assigned(run)) {
      home();
      return;
    }
    const left = idleLimit - (Date.now() - run.lastInput);
    if (left > 0) {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(expire, left);
      return;
    }
    stopVoice();
    run.finished = true;
    run.result = {
      expired: true,
      stars: 0,
      badges: 0,
      message: "Ready to start again?|Sedia untuk mula semula?",
    };
    record("timeout", null, null, null, { status: "timed_out", score: null, passed: null, incomplete: true });
    render();
  }
  function record(kind, answer, correct = null, reward = null, details = {}) {
    const event = {
      id: uid(),
      sessionId: run.session,
      attemptId: run.session,
      learnerId: run.learner,
      assignmentId: run.assignmentId,
      activityId: run.id,
      round: run.round,
      startTime: run.startTime,
      endTime: run.finished ? new Date().toISOString() : null,
      timestamp: new Date().toISOString(),
      language: language() ? "ms" : "en",
      difficulty: run.level,
      kind,
      answer,
      correct,
      retries: run.retries,
      elapsedMs: Math.round(performance.now() - run.start),
      status: run.finished ? "completed" : "in_progress",
      reward,
      ...details,
    };
    state.attempts.push(event);
    if (state.online === false || !navigator.onLine) state.offlineQueue.push(event);
    emit("attempt", event);
  }
  function complete(answer, message = "Well done!|Syabas!", speakResult = true) {
    if (!run || run.finished || !touchAttempt()) return;
    const rule = rules();
    const assessment = evaluateAttempt(
      { activityId: run.id, round: run.round, difficulty: run.level, answer, retries: run.retries },
      rule,
    );
    const reward = calculateReward(assessment, rule, state.points);
    clearTimeout(idleTimer);
    run.finished = true;
    if (assessment.passed === false) {
      message = "Good effort!|Bagus, teruskan usaha!";
      speakResult = true;
    }
    const { stars = 0, badges = 0 } = reward || {};
    run.result = { answer, message, stars, badges, ...assessment };
    if (reward) state.points = reward.total;
    record("complete", answer, assessment.passed, reward, assessment);
    if (reward)
      emit("reward", { learnerId: run.learner, activityId: run.id, attemptId: run.session, ...reward });
    render();
    tone(assessment.passed === false ? 540 : 720);
    if (speakResult) say(tr(message));
  }
  function retry(answer, hint, target) {
    run.retries++;
    record("retry", answer, false);
    target?.classList.add("av-tried");
    feedback(tr(hint));
    tone(355);
    say(tr(hint));
    if (run.retries >= 2) root.querySelector("[data-guide]")?.classList.add("av-guide");
  }

  // Web Speech is optional. All spoken content is also shown as text.
  function stopVoice() {
    if (speech) {
      speech = null;
      window.speechSynthesis?.cancel();
    }
  }
  function say(text, requested = false) {
    if ((state.settings.muted && !requested) || !text) return;

    stopVoice();
    const unavailable = () => {
      const el = root.querySelector(".av-voice");
      if (el) el.textContent = tr("Voice unavailable. |Suara tidak tersedia. ") + text;
    };
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return unavailable();
    const u = (speech = new SpeechSynthesisUtterance(text));
    u.lang = language() ? "ms-MY" : "en-GB";
    u.rate = value(state.settings.audioSpeed, 1, 0.5, 1.5);
    u.onerror = () => {
      if (speech === u) unavailable();
    };
    try {
      speechSynthesis.speak(u);
    } catch {
      unavailable();
    }
  }
  function tone(hz) {
    if (state.settings.muted || !(window.AudioContext || window.webkitAudioContext)) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      audio ||= new Context({ latencyHint: "interactive" });
      if (audio.state === "suspended") audio.resume().catch(() => {});
      const wave = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      wave.frequency.value = hz;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      wave.connect(gain).connect(audio.destination);
      wave.start(now);
      wave.stop(now + 0.2);
    } catch {
      /* visual feedback is always available */
    }
  }

  // Original scalable artwork. Paths are constants, never supplied by a learner.
  const svg = (body, box = "0 0 120 100", cls = "") =>
    `<svg aria-hidden="true" class="${cls}" viewBox="${box}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const group = (x, y, s, body, r = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const box = (x, y, w, h, r, c) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const line = (d, c = "#322b60", w = 3) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fill = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const sparkle = (x, y, s, c = "#fff") =>
    group(x, y, s, fill("M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10", c));
  const star =
    fill(
      "M50 6Q54 6 57 13L68 34L91 37Q102 39 94 48L77 65L81 89Q82 99 71 94L50 83L28 94Q18 99 19 89L23 65L6 48Q-1 39 9 37L32 34L43 13Q46 6 50 6",
      "#ffb124",
    ) +
    fill(
      "M50 6Q54 6 57 13L67 34L91 37Q99 38 94 44L73 60L77 85L50 72L22 86L27 60L6 43Q3 37 10 37L33 34L43 13Q46 6 50 6",
      "#ffda4d",
    ) +
    line("M39 36L46 21", "#fff6b0", 5);
  const face =
    dot(-12, 0, 3.3, "#30264e") +
    dot(12, 0, 3.3, "#30264e") +
    line("M-5 5 Q0 12 5 5") +
    dot(-20, 6, 4.5, "#ff9486") +
    dot(20, 6, 4.5, "#ff9486");
  const cloud = fill("M0 32Q-2 17 18 17C20 -9 61 -10 63 16Q88 12 89 32Z", "#fff");
  function landscape() {
    const tree =
      box(-3, -23, 6, 25, 3, "#7267b6") +
      fill("M-14 -18 Q-20 -24 -6 -58 Q0 -72 6 -58 Q20 -24 14 -18Q0 -10 -14 -18", "#7567d9");
    const fox =
      fill("M-33 17 Q-46 -32 -34 -35L-12 -20Q0 -24 12 -20L34 -35Q46 -32 33 17Z", "#ec692b") +
      fill("M-31 -12L-34 -26L-22 -17M31 -12L34 -26L22 -17", "#ffbec0") +
      fill("M-42 9Q-35 -22 0 -22Q35 -22 42 9Q35 31 0 31Q-35 31 -42 9", "#ff993d") +
      fill("M-42 9Q-25 -2 0 15Q25 -2 42 9Q35 31 0 31Q-35 31 -42 9", "#fff9eb") +
      group(0, 4, 1.2, face) +
      dot(0, 10, 3, "#36294f");
    const balloon =
      line("M-40 75L-24 118M40 75L24 118", "#585397", 3) +
      fill("M0 -51C-78 -51 -89 24 -40 77L40 77C89 24 78 -51 0 -51", "#6352db") +
      fill("M0 -51C-57 -51 -59 30 -25 77H25C59 30 57 -51 0 -51", "#aa95ff") +
      fill("M0 -51Q-33 -44 -12 77H12Q33 -44 0 -51", "#fff2f7") +
      line("M-61 36Q-47 56 -34 37Q-14 59 0 38Q14 59 34 37Q47 56 61 36", "#ffe68a", 3) +
      [-34, 0, 34].map((x) => dot(x, 38, 4, "#ffca44")).join("") +
      group(0, 107, 0.79, fox) +
      box(-31, 118, 62, 31, 8, "#d76b37") +
      box(-35, 114, 70, 10, 4, "#ffbb56") +
      line("M-17 128V142M0 128V142M17 128V142", "#f3953a", 6) +
      [-19, 19].map((x) => dot(x, 116, 6, "#fff1d5")).join("");
    return svg(
      group(43, 75, 1.04, cloud) +
        group(174, 23, 0.75, cloud) +
        group(427, 45, 1.1, cloud) +
        fill("M0 185Q185 66 328 154Q451 82 560 102V190H0", "#c3bafb") +
        fill("M54 190Q246 88 407 169Q474 133 560 126V190Z", "#958dec") +
        group(470, 167, 1.1, tree) +
        group(500, 173, 0.72, tree) +
        group(162, 178, 0.62, tree) +
        fill("M225 190Q424 144 560 166V190Z", "#6b62cb") +
        group(332, 48, 0.89, balloon, 6) +
        group(382, 119, 1.85, cloud) +
        group(86, 154, 1.35, cloud) +
        sparkle(132, 38, 1.2, "#ffbc32") +
        sparkle(170, 87, 0.7) +
        sparkle(52, 128, 0.85) +
        sparkle(431, 102, 1, "#ffbd36") +
        sparkle(485, 24, 0.8) +
        group(213, 68, 0.41, star, -13) +
        group(398, 21, 0.29, star, 14) +
        line("M176 129q7 -3 12 3q1 -7 9 -9M80 58q7 -3 11 3q2 -7 9 -8", "#8072df", 3),
      "0 0 540 190",
      "av-scene",
    );
  }
  const cookie =
    dot(0, 3, 29, "#ba5937") +
    dot(0, 0, 29, "#ef933d") +
    dot(-2, -3, 26, "#ffc05f") +
    [
      [-11, -14, 5],
      [9, -12, 4],
      [-16, 4, 3],
      [3, 4, 5],
      [18, 2, 3],
      [-5, 17, 3],
    ]
      .map(([x, y, r]) => dot(x, y, r, "#804032"))
      .join("");
  const bulb = (on = true) =>
    (on ? line("M60 3v5M27 15l5 5M13 45h9M93 15l-5 5M107 45h-9M25 73l7 -6M95 73l-7 -6", "#ffa723", 5) : "") +
    box(50, 78, 20, 18, 8, "#4e4592") +
    fill("M46 77Q45 68 37 61C16 35 40 14 60 14C86 14 102 42 83 61Q75 68 74 77Z", on ? "#ffb424" : "#92a6c2") +
    dot(59, 42, 27, on ? "#ffdf53" : "#c5d3e9") +
    line("M40 39Q42 29 51 26", "#fff9ce", 5) +
    group(60, 48, 0.84, face) +
    box(45, 74, 30, 8, 4, "#8b84cd") +
    box(46, 83, 28, 7, 4, "#6961b3");
  const bubble = (c, flip = false) =>
    box(0, 0, 66, 48, 18, c) +
    fill(flip ? "M43 46L60 58L57 39" : "M22 46L6 58L10 38", c) +
    [17, 33, 49].map((x) => dot(x, 24, 4.4, "#fff")).join("");
  const block = (c, l) =>
    box(0, 4, 44, 44, 9, "#423580") +
    box(0, 0, 44, 44, 9, c) +
    `<text x="22" y="33" fill="white" font-family="Nunito, sans-serif" font-size="31" font-weight="950" text-anchor="middle">${l}</text>`;
  const shopFront =
    box(15, 22, 90, 68, 7, "#f5af56") +
    box(22, 38, 76, 37, 3, "#614a92") +
    box(24, 49, 5, 20, 2, "#ffdfa8") +
    group(47, 61, 0.42, cookie) +
    group(76, 60, 0.47, cookie) +
    box(11, 70, 98, 9, 4, "#fff5da") +
    box(17, 80, 86, 10, 4, "#ff9066") +
    Array.from({ length: 6 }, (_, i) =>
      fill(`M${18 + 14 * i} 10h14L${6 + 18 * (i + 1)} 34q-9 19 -18 0Z`, i % 2 ? "#fff9ed" : "#ff6675"),
    ).join("");
  const art = {
    sounds:
      group(34, 7, 1, block("#8555e9", "A"), -6) +
      group(8, 47, 1, block("#427fea", "B"), -5) +
      group(66, 39, 1, block("#fc775f", "C"), 8),
    count:
      group(33, 54, 0.88, cookie, -20) + group(78, 58, 0.93, cookie, 23) + group(52, 33, 0.98, cookie, 10),
    switch: bulb(),
    aac: group(5, 22, 1.09, bubble("#665bea"), -10) + group(52, 32, 1, bubble("#179fb0", true), 7),
    feelings:
      dot(60, 53, 40, "#f59b28") +
      dot(60, 49, 40, "#ffda4b") +
      line("M33 35Q39 22 52 21", "#fff6aa", 6) +
      group(60, 48, 1.42, face) +
      fill("M48 54Q59 59 72 54Q70 69 60 69Q50 69 48 54", "#542d40") +
      line("M55 64Q60 61 65 64", "#ff8081", 4),
    labels:
      box(22, 6, 61, 86, 4, "#6343ae") +
      box(28, 12, 49, 80, 2, "#c8b4ff") +
      fill("M28 12L69 19V86L28 92Z", "#8c6ae6") +
      box(34, 24, 29, 29, 3, "#b19aff") +
      dot(60, 60, 5, "#ffcf4e") +
      fill("M95 71Q68 53 78 47Q89 47 95 71Q92 35 102 38Q111 43 95 71Q106 49 115 56Q116 66 95 71", "#139f87") +
      fill("M81 68H110L105 91H86Z", "#ff9160") +
      box(79, 67, 33, 7, 3, "#ffb45a"),
    shop: shopFront + dot(98, 78, 18, "#e49020") + dot(98, 76, 15, "#ffda43") + group(86, 63, 0.26, star),
    patterns:
      group(25, 20, 1, box(0, 3, 37, 37, 8, "#2268b5") + box(0, 0, 37, 37, 8, "#4397ec"), -15) +
      fill("M67 50L89 10Q91 6 94 10L113 50Q115 55 110 55H70Q64 55 67 50", "#ff9874") +
      dot(33, 72, 20, "#6a4adc") +
      dot(33, 69, 20, "#9277fe") +
      box(58, 62, 46, 29, 7, "#07aa93"),
    sentence:
      box(10, 14, 83, 63, 13, "#4ea4e9") +
      fill("M22 74L19 91L44 72", "#4ea4e9") +
      box(10, 10, 83, 62, 13, "#fff") +
      line("M24 28H75M24 42H61M24 56H48", "#6695e4", 6) +
      group(
        99,
        15,
        1,
        box(0, 0, 20, 68, 4, "#ffbb31") +
          box(0, 0, 20, 14, 4, "#fa6e7e") +
          box(0, 13, 20, 6, 1, "#60499c") +
          fill("M0 67H20L10 84Z", "#f5bc92") +
          fill("M5 76H15L10 84Z", "#423470"),
        36,
      ),
    turns:
      group(
        0,
        0,
        1,
        fill("M5 85Q6 55 32 55Q58 55 59 85Z", "#7960de") +
          dot(32, 38, 20, "#774439") +
          dot(32, 43, 17, "#faa96a") +
          group(32, 43, 0.54, face) +
          fill("M14 39Q19 15 38 21L51 35Q35 35 24 29Z", "#774439"),
      ) +
      fill("M61 85Q62 55 88 55Q114 55 115 85Z", "#169eac") +
      dot(88, 39, 22, "#413050") +
      dot(88, 43, 17, "#ffd197") +
      group(88, 43, 0.54, face) +
      fill("M70 39Q76 11 101 25L107 42Q90 40 83 30Z", "#413050") +
      fill("M60 29C31 12 54 0 60 12C67 0 88 12 60 29", "#f35675"),
  };
  // Extra pictograms from Twemoji 14.0.2, © Twitter and contributors, CC BY 4.0.
  // https://github.com/twitter/twemoji | https://creativecommons.org/licenses/by/4.0/
  // SVG wrappers removed. Paths are embedded so they still work offline.
  const paths = {
    all: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    book: "M12 6Q7 3 2 5v14q5 -2 10 1q5 -3 10 -1V5q-5 -2 -10 1v14",
    math: "M7 3v7M3.5 6.5h7M14 7h7M4 15l6 6M4 21l6 -6M15 16h6M15 20h6",
    shape: "M5 10L10 2l5 8zM2 14h8v8H2z M22 17a4 4 0 1 1 -8 0a4 4 0 1 1 8 0",
    chat: "M5 18Q2 17 2 11Q2 3 12 3Q22 3 22 11Q22 19 11 19L5 22Z M8 11h.1M12 11h.1M16 11h.1",
    heart: "M12 21L4 13C-3 6 7 -1 12 7C17 -1 27 6 20 13Z",
    audio: "M3 9h4l5 -5v16l-5 -5H3z M16 8q4 4 0 8M19 5q7 7 0 14",
    mute: "M3 9h4l5 -5v16l-5 -5H3zM16 9l6 6M16 15l6 -6",
    back: "M20 12H4M11 5l-7 7 7 7",
    next: "M4 12h16m-7 -7l7 7 -7 7",
    check: "M4 12l5 5L20 6",
    reset: "M3 11a9 9 0 1 1 3 8M3 4v7h7",
    medal: "M8 14L6 22l6 -3 6 3 -2 -8M19 9a7 7 0 1 1 -14 0a7 7 0 1 1 14 0",
  };
  const icon = (key) => svg(line(paths[key], "currentColor", 2.1), "0 0 24 24", "av-icon");
  function picture(key) {
    if (pictures[key]) return svg(pictures[key], "0 0 36 36", "av-pic");
    if (key === "star") return svg(star, "0 0 100 100", "av-pic");
    return svg(art[key] || key, "0 0 120 100", "av-pic");
  }
  const button = (action, content, cls = "", attrs = "") =>
    `<button type="button" data-act="${action}" class="${cls}" ${attrs}>${content}</button>`;
  const primary = (action, text) => button(action, tr(text), "av-primary " + T.btnPrimary);
  const back = () => button("home", icon("back") + tr("Activities|Aktiviti"), "av-back");
  const listen = () => button("listen", icon("audio") + tr("Listen|Dengar"), "av-listen " + T.btnLavender);
  // The lifetime count stays visible when the next five-star cycle starts.
  function progress() {
    const count = Math.floor(state.points / goal());
    const filled = state.points % goal();
    const left = goal() - filled;
    const label = tr(count === 1 ? "badge|lencana" : "badges|lencana");
    const next = language()
      ? `${left} bintang lagi untuk lencana seterusnya`
      : `${left} more ${left === 1 ? "star" : "stars"} to the next badge`;
    return `<div class="av-meter" role="status">
      <strong class="av-count">${medal(count)} ${count} ${label}</strong>
      <div class="av-track"><span>${next}</span>
      <progress aria-label="${next}" max="${goal()}" value="${filled}"></progress></div>
      <b>${filled} / ${goal()}</b></div>`;
  }
  function medal(count) {
    const ribbon = ["#7962dc", "#1680bf", "#d84882", "#138678"][count % 4];
    return svg(
      fill("M36 44L19 98L42 90L53 99L65 56M60 51L76 99L89 88L109 96L83 48", ribbon) +
        dot(60, 41, 40, count ? "#f3a422" : "#b3bcd4") +
        dot(60, 41, 32, count ? "#fff1ae" : "#edeffa") +
        (count ? group(31, 12, 0.58, star) : dot(60, 41, 17, "#ccd3e7")),
    );
  }
  function toolbar() {
    const muted = !!state.settings.muted;
    const logo = svg(
      box(0, 0, 44, 44, 14, "#5746dc") +
        fill("M7 13Q12 11 21 16V33Q14 28 7 30Z", "#fff") +
        fill("M23 16Q30 11 37 13V30Q31 28 23 33Z", "#dfdeff") +
        sparkle(22, 10, 0.58, "#ffdc5c"),
      "0 0 44 44",
      "av-logo",
    );
    return `<div class="av-bar">${run ? back() : `<div class="av-name">${logo}<span>Learn &amp; Grow</span></div>`}
      <div class="av-langs">${["EN", "BM"].map((l, i) => button("lang:" + i, l, "", `aria-pressed="${+language() === i}"`)).join("")}</div>
      ${button("sound", icon(muted ? "mute" : "audio"), "av-sound", `aria-label="${tr("Sound|Bunyi")}" aria-pressed="${!muted}"`)}
      ${button("badges", picture("star") + state.points + "<span>" + tr(state.points === 1 ? "star|bintang" : "stars|bintang") + "</span>", "av-stars", `aria-label="${tr("My rewards|Ganjaran saya")}, ${state.points}"`)}
    </div>`;
  }
  function homeView() {
    promptText = tr("Choose an activity to start learning.|Pilih satu aktiviti untuk mula belajar.");
    const cards = catalog.filter((a) => assigned(a) && (filter < 0 || filter === a.domain));
    const labels = ["All activities|Semua aktiviti", ...domains];
    const types = ["all", "book", "math", "shape", "chat", "heart"];
    return `<div class="av-hero ${T.softBlueCard}">${landscape()}
      <div><h1 class="${T.titleText}">${tr("Today’s activities|Aktiviti hari ini")}</h1>
      <p class="${T.promptText}">${promptText}</p>${listen()}</div></div>
      <div class="av-filters" role="group" aria-label="${tr("Learning areas|Bidang pembelajaran")}">
      ${labels.map((l, i) => button("filter:" + (i - 1), icon(types[i]) + tr(l), "av-d" + (i - 1), `aria-pressed="${filter === i - 1}"`)).join("")}</div>
      <div class="av-grid">${cards
        .map((a) => {
          const done = state.attempts.some(
            (e) => e.learnerId === owner() && e.activityId === a.id && e.kind === "complete" && e.passed !== false,
          );
          const scene = svg(
            dot(60, 50, 43, "#ffffff55") +
              sparkle(12, 28, 0.82) +
              sparkle(103, 75, 0.9) +
              dot(101, 13, 3, "#ffffffcc") +
              dot(16, 80, 2.6, "#fff") +
              art[a.id],
          );
          return button(
            "open:" + a.id,
            `<span class="av-art">${scene}${done ? `<i aria-label="${tr("Completed|Selesai")}">${icon("check")}</i>` : ""}</span>
          <span class="av-caption">${tr(a.title)}</span>`,
            "av-tile av-d" + a.domain + " " + T.card,
          );
        })
        .join("")}</div>
      ${cards.length ? "" : `<p role="status">${tr("No activities assigned here yet.|Belum ada aktiviti di sini.")}</p>`}
      ${rules().enabled === false ? "" : progress()}`;
  }
  function rewardView() {
    const total = Math.floor(state.points / goal());
    return `<div class="av-award">${medal(total)}</div><h2>${state.points} ${tr("stars|bintang")}</h2>${progress()}`;
  }
  function resultView() {
    const { message, stars, badges, score, minScore, passed, expired } = run.result;
    const stats = expired
      ? tr(
          "This activity ended after 15 minutes without a response.|Aktiviti ini tamat selepas 15 minit tanpa interaksi.",
        )
      : score == null
        ? ""
        : tr("Score|Skor") + " " + score + "% · " + tr("Target|Sasaran") + " " + minScore + "%";
    const restart = expired || passed === false;
    promptText = tr(message);
    return `<div class="av-stage av-success ${T.card}">${stars ? (badges ? rewardView() : `<div class="av-award">${picture("star")}</div>`) : `<div class="av-award">${picture(expired?"🍃":passed===false?"👏":"feelings")}</div>`}
      <h1>${promptText}</h1>
      ${stats ? `<p class="av-score">${stats}</p>` : ""}
      ${passed === false ? `<p>${tr("Let’s practise the same task again.|Mari cuba tugasan yang sama lagi.")}</p>` : ""}
      ${stars ? `<p>+${stars} ${tr(stars === 1 ? "star|bintang" : "stars|bintang")} ${badges ? " · " + tr("New badge!|Lencana baharu!") : ""}</p>` : ""}
      ${stars && !badges ? progress() : ""}
      <div class="av-row">${button("again", icon("reset") + tr(restart ? "Try again|Cuba lagi" : "Play again|Main lagi"), "av-soft")}${primary("home", "Choose another|Pilih lagi")}</div></div>`;
  }
  function task(q, body, action, sub = "") {
    promptText = tr(q);
    playAction = action;
    return `<section class="av-stage av-d${run.domain} ${T.card}">
      <div class="av-row av-heading"><span class="${T.sectionLabel}">${tr(domains[run.domain])} · ${tr(run.title)}</span>${listen()}</div>
      <h1>${promptText}</h1>${sub ? "<p>" + tr(sub) + "</p>" : ""}
      <div class="av-body">${body}${needsConfirm() ? button("confirm", icon("check") + tr("Confirm|Sahkan"), "av-primary av-confirm", run.pending ? "" : "disabled") : ""}</div><div role="status" class="av-feedback"></div></section>`;
  }
  // A card tap previews one choice. Only confirmation calls the activity's
  // answer handler. Replacing a choice costs no attempts and awards no stars.
  function needsConfirm() {
    return (
      ["sounds", "labels", "patterns", "turns", "switch", "aac"].includes(run.id) ||
      (run.id === "feelings" && run.step !== 1)
    );
  }
  function markChoice() {
    const tiles = root.querySelectorAll(".av-body .av-choice");
    if (!Array.from(tiles).some((el) => el.dataset.act === run.pending)) run.pending = null;
    for (const el of tiles) {
      const selected = el.dataset.act === run.pending;
      if (!el.hasAttribute("role")) el.setAttribute("aria-pressed", String(selected));
      el.classList.toggle("av-selected", selected);
    }
    root.querySelector(".av-confirm").disabled = !run.pending;
  }
  function previewChoice(b, cmd, id) {
    run.pending = b.dataset.act;
    tone(515);
    if (cmd === "switch" || run.id === "aac") render();
    else markChoice();
    const label = run.id === "aac" ? replayText : root.querySelector(".av-selected").textContent.trim();
    feedback(tr("Selected · |Pilihan · ") + label);
    say(label);
  }
  function confirmChoice() {
    if (!run?.pending || run.finished) return;
    const tile = root.querySelector(".av-selected");
    if (!tile || tile.dataset.act !== run.pending) return;
    const [cmd, id] = run.pending.split(":");
    run.pending = null;
    if (cmd === "switch") {
      // Discard the temporary device state before committing or giving a hint.
      render();
    } else markChoice();
    playAction(cmd, id, cmd === "switch" ? root.querySelector('[data-act="switch:' + id + '"]') : tile);
    if (tile.isConnected && !run.finished) tile.focus({ preventScroll: true });
  }
  function feedback(s) {
    const el = root.querySelector(".av-feedback");
    if (el) el.textContent = s;
  }
  const tile = (i, img, label, extra = "") =>
    button("pick:" + i, (img ? picture(img) : "") + tr(label), "av-choice", extra);
  const row = (content) => '<div class="av-row">' + content + "</div>";
  const rotate = (list, n) => list.map((_, i) => list[(i + n) % list.length]);
  function quiz(q, list, right, hint, next, top = "", sub = "") {
    const options = rotate(list, (run.round + run.step + 1) % list.length);
    return task(
      q,
      top +
        row(
          options.map(([id, img, label]) => tile(id, img, label, id === right ? "data-guide" : "")).join(""),
        ),
      (cmd, id, el) => {
        if (cmd !== "pick") return;
        if (id !== right) {
          const firstHints = {
            sounds: "Listen for the first sound.|Dengar bunyi pertama.",
            labels: "Listen to the name. Look for its first letter.|Dengar namanya. Cari huruf pertamanya.",
            patterns: "Look for the shapes that repeat.|Cari bentuk yang berulang.",
          };
          return retry(id, !run.retries && firstHints[run.id] ? firstHints[run.id] : hint, el);
        }
        if (next) next(id);
        else complete(id);
      },
      sub,
    );
  }

  // Literacy: speech uses model words rather than an isolated letter name alone.
  const words = [
    ["ball", "⚽", "Ball|Bola"],
    ["cat", "🐱", "Cat|Kucing"],
    ["apple", "🍎", "Apple|Epal"],
    ["car", "🚗", "Car|Kereta"],
    ["strawberry", "🍓", "Strawberry|Strawberi"],
    ["bread", "🍞", "Bread|Roti"],
  ];
  function soundMatch() {
    const target = words[run.round % words.length];
    const letter = tr(target[2])[0];
    const alternatives = rotate(words, run.round + 1).filter((w) => tr(w[2])[0] !== letter);
    const list = [target, ...alternatives.slice(0, run.level)];
    const example = {
      B: "baby|buku",
      C: "cup",
      K: "kaki",
      A: "ant",
      E: "ekor",
      S: "sun|susu",
      R: "rice|roda",
    }[letter];
    const prompt = language()
      ? "Mana satu bermula seperti " + tr(example) + "?"
      : "Which starts like " + tr(example) + "?";
    return quiz(
      prompt,
      list,
      target[0],
      tr(target[2]) + " · " + letter,
      null,
      `<div class="av-token">${letter}${letter.toLowerCase()}</div>`,
    );
  }
  const objects = [
    ["door", "labels", "Door|Pintu"],
    ["cup", "🥤", "Cup|Cawan"],
    ["soap", "🧼", "Soap|Sabun"],
    ["book", "📚", "Books|Buku"],
  ];
  function labels() {
    const target = objects[run.round % objects.length];
    const opts = rotate(objects, run.round).slice(0, run.level + 1);
    const q = tr("Find the label for this picture.|Cari label untuk gambar ini.");
    replayText = q + " " + tr(target[2]);
    return quiz(
      q,
      opts.map(([id, , name]) => [id, null, name]),
      target[0],
      target[2],
      null,
      `<div class="av-object" role="img" aria-label="${tr(target[2])}">${picture(target[1])}</div>`,
    );
  }

  // Numeracy: quantities and all currency calculations are integers.
  function count() {
    const n = [3, 5, 8][run.level - 1] + (run.round % 3);
    const tray = Array.from(
      { length: n },
      (_, i) => `<span>${i < run.items.length ? picture(group(60, 50, 1.5, cookie)) : i + 1}</span>`,
    ).join("");
    const q = language() ? `Letak ${n} biskut di atas dulang.` : `Put ${n} cookies on the tray.`;
    return task(
      q,
      `<div class="av-tray" style="--slots:${Math.min(n, 5)}">${tray}</div><strong>${run.items.length} / ${n}</strong>` +
        row(
          button(
            "undo",
            icon("back") + tr("Take one off|Ambil satu"),
            "av-soft",
            run.items.length ? "" : "disabled",
          ) +
            button(
              "add",
              picture(group(60, 50, 1.5, cookie)) + tr("Add one|Tambah satu"),
              "av-primary",
              run.items.length === n ? "disabled" : "",
            ) +
            button("check", icon("check") + tr("Confirm|Sahkan"), "av-primary"),
        ),
      (cmd) => {
        if (cmd === "check")
          return run.items.length === n
            ? complete(n)
            : retry(run.items.length, tr("Add this many more|Tambah lagi") + " · " + (n - run.items.length));
        if (cmd === "add" && run.items.length < n) run.items.push(1);
        if (cmd === "undo") run.items.pop();
        render();
        tone(280 + run.items.length * 35);
        feedback(String(run.items.length));
        say(String(run.items.length));
      },
    );
  }
  function shop() {
    const price = moneyTargets[run.level - 1][run.round % 3];
    const options = [10, 20, 50, 100].slice(0, run.level === 3 ? 4 : 3);
    const money = (n) => (n >= 100 ? "RM " + (n / 100).toFixed(2) : n + " sen");
    const total = run.items.reduce((a, b) => a + b, 0);
    const coins = options
      .map((n) =>
        button("pay:" + n, money(n), n === 100 ? "av-note" : "av-coin", total === price ? "disabled" : ""),
      )
      .join("");
    return task(
      tr("Pay for your snack · |Bayar snek · ") + money(price),
      `<div class="av-cost">${picture(["🍞", "🍎", "🍌"][run.round % 3])}<strong>${tr("Total|Jumlah")} · ${money(total)}</strong></div>
       <p>${run.items.map(money).join(" + ") || tr("Choose your money.|Pilih wang kamu.")}</p>` +
        row(coins) +
        row(
          button("undo", icon("back") + tr("Undo|Undur"), "av-soft", total ? "" : "disabled") +
            primary("check", "Confirm payment|Sahkan bayaran"),
        ),
      (cmd, id) => {
        if (cmd === "check")
          return total === price
            ? complete([...run.items])
            : retry(total, tr("Still needed|Masih perlu") + " · " + money(price - total));
        if (cmd === "pay") {
          if (total + Number(id) > price) {
            const hint =
              tr("Try a smaller coin. You need |Cuba syiling lebih kecil. Kamu perlu ") +
              money(price - total);
            tone(420);
            feedback(hint);
            say(money(Number(id)) + ". " + hint);
            return;
          }
          run.items.push(Number(id));
        } else if (cmd === "undo") run.items.pop();
        render();
        tone(420);
        say(cmd === "pay" ? money(Number(id)) : tr("Undo|Undur"));
        feedback(money(run.items.reduce((a, b) => a + b, 0)));
      },
    );
  }

  // Cognitive: demonstrate cause/effect first, then combine light and fan switches.
  function switches() {
    const steps = [
      ["lamp", true],
      ["lamp", false],
    ];
    if (run.level > 1) steps.push(["lamp", true], ["fan", true]);
    if (run.level > 2) steps.push(["lamp", false], ["fan", false]);
    const [device, on] = steps[run.step];
    const prompts = {
      lamp: ["Turn off the light.|Padamkan lampu.", "Turn on the light.|Hidupkan lampu."],
      fan: ["Turn off the fan.|Matikan kipas.", "Turn on the fan.|Hidupkan kipas."],
    };
    const devices = run.step < 2 ? ["lamp"] : ["lamp", "fan"];
    const shown = (d) => (run.pending === "switch:" + d ? !run[d] : run[d]);
    const fan =
      box(55, 40, 10, 51, 3, "#6658b3") +
      box(36, 87, 48, 9, 4, "#8e87d0") +
      '<g class="' +
      (shown("fan") ? "av-spin" : "") +
      '">' +
      [0, 120, 240]
        .map((deg) =>
          group(60, 41, 1, fill("M0 0C-46 -25 0 -60 0 0", shown("fan") ? "#2fb7c7" : "#a3b3c7"), deg),
        )
        .join("") +
      "</g>" +
      dot(60, 41, 8, "#514497");
    return task(
      prompts[device][+on],
      row(
        devices
          .map((d) =>
            button(
              "switch:" + d,
              picture(d === "lamp" ? bulb(shown("lamp")) : fan) +
                tr(d === "lamp" ? "Light|Lampu" : "Fan|Kipas") +
                " · " +
                tr(shown(d) ? "On|Hidup" : "Off|Mati"),
              "av-choice",
              `role="switch" aria-checked="${shown(d)}" ${d === device ? "data-guide" : ""}`,
            ),
          )
          .join(""),
      ),
      (cmd, id, el) => {
        if (id !== device) return retry(id, prompts[device][+on], el);
        run[device] = on;
        run.step++;
        const msg =
          device === "lamp"
            ? on
              ? "Light on|Lampu menyala"
              : "Light off|Lampu terpadam"
            : on
              ? "Fan on|Kipas hidup"
              : "Fan off|Kipas mati";

        if (run.step === steps.length) return complete(steps, msg);
        render();
        tone(on ? 620 : 320);
        feedback(tr(msg));
        say(tr(msg));
      },
      tr("Step |Langkah ") + (run.step + 1) + " / " + steps.length,
    );
  }
  function patterns() {
    const shapes = [
      ["circle", dot(60, 50, 42, "#1684df"), "Blue circle|Bulatan biru"],
      ["square", box(20, 10, 80, 80, 10, "#ee665d"), "Red square|Segi empat merah"],
      ["triangle", fill("M60 6L110 92H10Z", "#108774"), "Green triangle|Segi tiga hijau"],
    ];
    const order = rotate(shapes, run.round);
    const seq = [
      [0, 1, 0, 1, 0],
      [0, 0, 1, 0, 0, 1],
      [0, 1, 2, 0, 1, 2],
    ][run.level - 1].map((i) => order[i]);
    const last = seq.pop();
    const strip = `<div class="av-pattern" role="img" aria-label="${seq.map((a) => tr(a[2])).join(", ")}">${seq.map((a) => picture(a[1])).join("")}?</div>`;
    return quiz(
      "What comes next?|Apa seterusnya?",
      order.slice(0, run.level === 1 ? 2 : 3),
      last[0],
      tr("Try |Cuba ") + tr(last[2]),
      null,
      strip,
    );
  }

  // Communication: every request is valid, including repeated requests.
  const requests = [
    ["break", "🍃", "Break|Rehat", "I need a break.|Saya perlu berehat."],
    ["help", "🙋", "Help|Tolong", "Please help me.|Tolong saya."],
    ["water", "💧", "Water|Air", "I would like water.|Saya mahu air."],
    ["repeat", "🔁", "Repeat|Ulang", "Please say that again.|Tolong ulang sekali lagi."],
  ];
  function aac() {
    const choice = requests.find((r) => "pick:" + r[0] === run.pending);
    if (choice) replayText = tr(choice[3]);
    return task(
      "What do you need?|Apa yang kamu perlukan?",
      '<div class="av-aac">' + requests.map(([id, img, label]) => tile(id, img, label)).join("") + "</div>",
      (cmd, id) => {
        const msg = tr(requests.find((r) => r[0] === id)[3]);
        record("aac", { request: id, message: msg });
        complete(id, "Thank you for telling me.|Terima kasih kerana memberitahu saya.", false);
      },
    );
  }
  function sentence() {
    const starters = ["I want to|Saya mahu", "I can|Saya boleh", "I like to|Saya suka"];
    const verbs = [
      ["🎨", "paint|melukis"],
      ["👏", "clap|bertepuk tangan"],
      ["📚", "read|membaca"],
    ];
    const first = starters[run.starter],
      verb = verbs[run.verb];
    const phrase = first ? tr(first) + " " + (verb ? tr(verb[1]) + "." : "…") : "";
    if (verb) replayText = phrase;
    let content = first ? '<p class="av-phrase">' + phrase + "</p>" : "";
    if (!first)
      content += row(
        starters
          .slice(0, run.level === 1 ? 2 : 3)
          .map((s, i) => tile(i, null, s))
          .join(""),
      );
    else if (!verb) content += row(verbs.map(([img, s], i) => tile(i, img, s)).join(""));
    else {
      if (run.verb === 0) content += drawing();
      content += row(primary("read", "Say it|Sebut") + primary("done", "Confirm sentence|Sahkan ayat"));
    }
    if (first) content += button("redo", icon("reset") + tr("Start over|Mula semula"), "av-soft");
    return task(
      !first
        ? "Choose a beginning.|Pilih permulaan."
        : !verb
          ? "Choose an action.|Pilih perbuatan."
          : "My sentence|Ayat saya",
      content,
      (cmd, id) => {
        if (cmd === "done") return complete(phrase);
        if (cmd === "read") return say(phrase);
        if (cmd === "clear") {
          paint.getContext("2d").clearRect(0, 0, paint.width, paint.height);
          return;
        }
        if (cmd === "colour") {
          run.ink = +id;
          root.querySelectorAll(".av-colour").forEach((b, i) => {
            b.setAttribute("aria-pressed", String(i === run.ink));
            b.innerHTML = i === run.ink ? icon("check") : "";
          });
          return;
        }
        if (cmd === "redo") {
          run.starter = run.verb = undefined;
          paint = null;
        } else if (!first) run.starter = +id;
        else run.verb = +id;
        render();
        if (run.verb !== undefined) say(replayText);
        else if (run.starter !== undefined) say(tr(starters[run.starter]));
      },
    );
  }
  const inks = ["#5443dc", "#077cb6", "#008372", "#c4386c"];
  function drawing() {
    return `<div class="av-draw">${row(
      ["Purple|Ungu", "Blue|Biru", "Green|Hijau", "Pink|Merah jambu"]
        .map((l, i) =>
          button(
            "colour:" + i,
            run.ink === i ? icon("check") : "",
            "av-colour",
            `style="background:${inks[i]}" aria-label="${tr(l)}" aria-pressed="${i === run.ink}"`,
          ),
        )
        .join("") + button("clear", tr("Clear|Padam"), "av-soft"),
    )}<div class="av-paper"></div></div>`;
  }
  function attachPaint() {
    const paper = root.querySelector(".av-paper");
    if (!paper) return;
    if (!paint) {
      paint = document.createElement("canvas");
      paint.width = 900;
      paint.height = 210;
      const ctx = paint.getContext("2d");
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      const point = (e) => {
        const r = paint.getBoundingClientRect();
        return [
          ((e.clientX - r.left) * paint.width) / r.width,
          ((e.clientY - r.top) * paint.height) / r.height,
        ];
      };
      paint.onpointerdown = (e) => {
        if (!e.isPrimary) return;
        paint.setPointerCapture(e.pointerId);
        ctx.strokeStyle = inks[run.ink];
        ctx.beginPath();
        ctx.moveTo(...point(e));
        ctx.lineTo(...point(e));
        ctx.stroke();
      };
      paint.onpointermove = (e) => {
        if (!paint.hasPointerCapture(e.pointerId)) return;
        ctx.lineTo(...point(e));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(...point(e));
      };
    }
    paper.append(paint);
  }

  // Social skills: feelings are self-reports, never graded as right or wrong.
  function updatePulse() {
    if (!run || run.finished || run.id !== "feelings" || run.step !== 1 || run.pulseStart == null) return;
    clearTimeout(pulseTimer);
    const elapsed = Math.max(0, Date.now() - run.pulseStart);
    const phase = Math.floor(elapsed / 3000);
    if (phase >= 4) {
      run.step = 2;
      run.pulseStart = null;
      stopVoice();
      render();
      return;
    }
    const text = tr(phase % 2 ? "Breathe out|Hembus nafas" : "Breathe in|Tarik nafas");
    root.querySelector(".av-breath").textContent = text + " · " + (Math.floor(phase / 2) + 1) + " / 2";
    root.querySelector(".av-orb").classList.toggle("av-expand", phase % 2 === 0);
    root.querySelector('[data-act="breathe"]').disabled = true;
    if (run.previousCue !== text) {
      say(text);
      run.previousCue = text;
    }
    pulseTimer = setTimeout(updatePulse, 3000 - (elapsed % 3000));
  }
  function feelings() {
    const choices = [
      ["happy", "feelings", "Happy|Gembira"],
      ["sad", "😢", "Sad|Sedih"],
      ["angry", "😠", "Angry|Marah"],
      ["calm", "😌", "Calm|Tenang"],
    ];
    if (run.step === 1) {
      return task(
        "Take a calm moment.|Mari bertenang.",
        '<div class="av-orb">' +
          picture("🍃") +
          '</div><strong class="av-breath" role="status"></strong>' +
          row(
            primary("breathe", "Start breathing|Mula bernafas") +
              button("after", tr("I’m ready|Saya sedia"), "av-soft"),
          ),
        (cmd) => {
          if (cmd === "after") {
            run.step++;
            render();
            return;
          }
          if (cmd !== "breathe" || pulseTimer) return;
          record("calm", "start");
          run.pulseStart = Date.now();
          updatePulse();
        },
      );
    }
    return task(
      run.step === 0
        ? "How do you feel?|Apa perasaan kamu?"
        : "How do you feel now?|Apa perasaan kamu sekarang?",
      row(choices.map(([id, img, l]) => tile(id, img, l)).join("")),
      (cmd, id) => {
        record("feeling", { phase: run.step ? "after" : "before", value: id });
        if (run.step)
          return complete([run.before, id], "Thank you for sharing!|Terima kasih kerana berkongsi!");
        run.before = id;
        run.step++;
        render();
      },
    );
  }
  function turns() {
    const scenes = [
      [
        "Your teacher arrives. What can you say?|Guru kamu tiba. Apa yang boleh kamu ucapkan?",
        "👩",
        [
          ["greet", "👋", "Good morning!|Selamat pagi!"],
          ["bye", "✋", "Goodbye!|Selamat tinggal!"],
        ],
        "Greet your teacher.|Sapa guru kamu.",
      ],
      [
        "Your friend is using the tablet.|Kawan kamu sedang menggunakan tablet.",
        "🧒",
        [
          ["wait", "😌", "I can wait.|Saya boleh tunggu."],
          ["take", "✋", "Take it now.|Ambil sekarang."],
        ],
        "Wait for your turn.|Tunggu giliran kamu.",
      ],
      [
        "Your turn is over. What comes next?|Giliran kamu tamat. Apa seterusnya?",
        "turns",
        [
          ["share", "🤝", "Your turn!|Giliran kamu!"],
          ["keep", "🙋", "Keep playing.|Terus bermain."],
        ],
        "Share the tablet.|Kongsi tablet.",
      ],
    ];
    const [q, img, list, hint] = scenes[run.step];
    return quiz(
      q,
      list,
      list[0][0],
      hint,
      (id) => {
        run.items.push(id);
        tone(660);
        if (++run.step === scenes.length)
          return complete([...run.items], "Great teamwork!|Bagus, kamu bekerjasama!", false);
        render();
        feedback(tr(list[0][2]));
      },
      '<div class="av-object">' + picture(img) + "</div>",
      run.step + 1 + " / 3",
    );
  }

  // Public integration surface. Only this mount is changed; the shell owns role changes.
  let playAction;
  function open(id, round = 0) {
    const a = byId(id);
    if (!root || !a || !assigned(a) || state.role === "teacher") return false;
    stopVoice();
    paint = null;
    run = {
      ...a,
      session: uid(),
      learner: owner(),
      level: difficulty(id),
      start: performance.now(),
      startTime: new Date().toISOString(),
      lastInput: Date.now(),
      assignmentId: state.assignmentIds?.[id] ?? state.assignmentId ?? null,
      step: 0,
      round,
      items: [],
      lamp: false,
      fan: false,
      ink: 0,
      retries: 0,
      finished: false,
    };
    touchAttempt();
    render();
    return true;
  }
  function home() {
    stopVoice();
    clearTimeout(idleTimer);
    run = paint = null;
    render();
  }
  function render() {
    if (!root) return;
    clearTimeout(pulseTimer);
    pulseTimer = null;
    if (run && (run.learner !== owner() || !assigned(run) || state.role === "teacher")) {
      stopVoice();
      clearTimeout(idleTimer);
      run = paint = null;
    }
    if (state.role === "teacher") {
      stopVoice();
      root.replaceChildren();
      return;
    }
    const previous = root.querySelector(":focus")?.dataset.act;
    replayText = "";
    playAction = null;
    root.lang = language() ? "ms" : "en";
    const scale = { sm: 0.94, md: 0.98, lg: 1, xl: 1.15, "2xl": 1.28 }[state.settings.textSize] || 1;
    root.style.fontSize = scale + "rem";
    const view = !run ? homeView() : run.finished ? resultView() : run.draw();
    root.innerHTML =
      toolbar() +
      view +
      `<div class="av-voice" role="status"></div>
      <dialog aria-label="${tr("My rewards|Ganjaran saya")}">${rewardView()}${primary("close", "Close|Tutup")}</dialog>`;
    if (run && !run.finished && needsConfirm()) markChoice();
    attachPaint();
    updatePulse();
    const heading = root.querySelector("h1");
    heading.tabIndex = -1;
    if (previous) {
      const saved = Array.from(root.querySelectorAll("button:enabled")).find(
        (b) => b.dataset.act === previous,
      );
      (saved || heading).focus({ preventScroll: true });
      if (
        !saved &&
        (root.getBoundingClientRect().top < -20 || root.getBoundingClientRect().top > innerHeight * 0.45)
      ) {
        root.scrollIntoView({ block: "start" });
      }
    }
  }
  function handle(e) {
    const b = e.target.closest("button[data-act]");
    if (!b || !root.contains(b) || b.disabled) return;
    if (!touchAttempt()) return;
    const [cmd, arg] = b.dataset.act.split(":");
    if (state.role === "teacher" || (run && (run.learner !== owner() || !assigned(run)))) return home();
    if (run && !run.finished && needsConfirm() && (cmd === "pick" || cmd === "switch"))
      return previewChoice(b, cmd, arg);
    if (
      ["open", "filter", "again", "colour", "pick", "redo", "clear", "after", "breathe", "badges"].includes(
        cmd,
      )
    )
      tone(510);
    switch (cmd) {
      case "confirm":
        return confirmChoice();
      case "home":
        return home();
      case "open":
        return open(arg);
      case "again":
        return open(run.id, run.result.expired || run.result.passed === false ? run.round : run.round + 1);
      case "filter":
        filter = Number(arg);
        return render();
      case "sound":
        state.settings.muted = !state.settings.muted;
        stopVoice();
        render();
        if (!state.settings.muted) tone(540);
        return;
      case "lang":
        stopVoice();
        state.language = arg === "1" ? "bm" : "en";
        render();
        emit("language", state.language);
        return;
      case "listen":
        return say(replayText || promptText, true);

      case "badges":
        return root.querySelector("dialog").showModal();
      case "close":
        return root.querySelector("dialog").close();
      default:
        if (run && !run.finished) playAction?.(cmd, arg, b);
    }
  }
  function mount(
    host = document.querySelector("#activities-root") || document.querySelector("#activity-view"),
  ) {
    if (!host) return false;
    root?.remove();
    root = document.createElement("div");
    root.className = "av-app";
    root.addEventListener("click", handle);
    root.addEventListener("keydown", touchAttempt);
    root.addEventListener("pointerdown", touchAttempt);
    root.addEventListener("pointermove", (e) => {
      if (e.buttons && e.target === paint) touchAttempt();
    });
    host.append(root);
    render();
    return true;
  }

  // Scoped styles also work in a file:// preview with no Tailwind CDN.
  const styles = document.createElement("style");
  styles.textContent = /* CSS */ `
.av-app{--ink:#201e54;--violet:#5646d9;color:var(--ink);font:700 1rem/1.38 Nunito,ui-rounded,system-ui,sans-serif;scroll-margin-top:5rem;isolation:isolate}
.av-app *{box-sizing:border-box}
.av-app :is(h1,h2,p){padding:0;margin:0;line-height:1.3}
.av-app h1{font-size:2.35em;font-weight:950;letter-spacing:-.035em;color:var(--ink);outline:none}
.av-app p{font-size:1.14em;font-weight:650;color:#424478}
.av-app button{font:800 1em/1.24 Nunito,system-ui,sans-serif;letter-spacing:0;cursor:pointer;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;gap:.5em;padding:.7em 1.15em;color:var(--ink);border:1px solid #dbe0f7;background:#fff;border-radius:17px;min-height:52px;transition:transform .16s,box-shadow .16s,background .16s;box-shadow:0 2px 4px #35397608}
.av-app button:hover:enabled{transform:translateY(-2px);box-shadow:0 5px 10px #44359218;border-color:#958bff}
.av-app button:active:enabled{transform:scale(.97)}
.av-app button:focus-visible{outline:4px solid #4434c4;outline-offset:3px}
.av-app button:disabled{opacity:.48;cursor:default}
.av-app svg{display:inline-block;vertical-align:middle;flex-shrink:0}
.av-app .av-icon{width:1.32em;height:1.32em}
.av-app .av-pic{width:4.7em;height:4.7em}
.av-bar,.av-name,.av-filters,.av-row,.av-meter,.av-cost,.av-pattern,.av-langs{display:flex;align-items:center;gap:12px}
.av-name{font-size:1.52em;font-weight:950;letter-spacing:-.035em;margin-right:auto;gap:11px}
.av-logo{width:45px;height:45px}
.av-bar{padding:0 2px;margin-bottom:22px}
.av-langs{background:#fff;border:1px solid #dee3f8;padding:4px;gap:1px;border-radius:18px}
.av-langs button{min-height:42px;border:none;padding:0 .92em;border-radius:13px;box-shadow:none;font-size:.94em}
.av-app [aria-pressed=true]:is(.av-langs button,.av-filters button),.av-app button.av-primary{background:var(--violet);border-color:var(--violet);color:white}
.av-bar .av-stars{background:#fff6d7;border-color:#ffe292;color:#754410;font-size:1.12em;gap:.29em;font-weight:900;padding:.45em .95em}
.av-stars .av-pic{width:1.62em;height:1.62em;margin-right:.12em}
.av-bar .av-sound{padding:0;width:52px;color:#5545ce}
.av-sound .av-icon{width:24px;height:24px}
.av-bar .av-back{margin-right:auto}
.av-app .av-hero{min-height:186px;position:relative;overflow:hidden;border-radius:28px;border:1px solid #d1d9ff;background:linear-gradient(108deg,#e1e6ff 7%,#e5e2ff 40%,#c2e6ff 92%);padding:24px 3.4%;display:flex;align-items:center}
.av-scene{position:absolute;height:100%;bottom:0;right:0;pointer-events:none}
.av-hero div{position:relative;max-width:54%}
.av-hero p{margin:4px 0 16px}
.av-app .av-listen{min-height:48px;background:#fff;color:#4433ba;border:1px solid #d4d0ff;padding:.6em 1.25em;border-radius:16px;box-shadow:0 3px 0 #554abd16}
.av-app .av-filters{gap:10px;margin:23px 0 21px;flex-wrap:wrap}
.av-app .av-filters button{border-radius:40px;min-height:48px;padding:.72em 1.14em;color:#39406a;font-size:.99em}
.av-d0{--wash:#e8e1fe;--accent:#7448d1}
.av-d1{--wash:#ffedcf;--accent:#b35b0e}
.av-d2{--wash:#d1f4ee;--accent:#087b72}
.av-d3{--wash:#d8ecff;--accent:#2265c3}
.av-d4{--wash:#ffe0ed;--accent:#c03467}
.av-filters .av-icon{color:var(--accent)}
.av-filters [aria-pressed=true] .av-icon{color:white}
.av-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px}
.av-app .av-tile{overflow:hidden;flex-direction:column;gap:0;padding:0;justify-content:flex-start;border:1px solid #dfe4f6;box-shadow:0 4px 0 #e4e8f7,0 6px 14px #1f1e5807;border-radius:23px;min-width:0}
.av-app .av-tile:hover:enabled{transform:translateY(-4px);border-color:var(--accent);box-shadow:0 6px 0 var(--wash)}
.av-art{position:relative;width:100%;background:var(--wash);height:clamp(114px,14.7vh,148px);display:grid;place-items:center;overflow:hidden}
.av-art::after,.av-art::before{content:"";position:absolute;top:-51%;left:-23%;height:97%;width:60%;border-radius:50%;background:#ffffff45}
.av-art::after{top:62%;left:71%;width:52%;height:82%}
.av-art>svg{position:absolute;height:79%;max-width:90%;filter:drop-shadow(0 5px 2px #4c376216)}
.av-art i{position:absolute;right:9px;top:9px;display:grid;place-items:center;background:#077668;color:white;border-radius:100%;width:28px;height:28px}
.av-caption{font-weight:900;font-size:1.115em;letter-spacing:-.025em;display:grid;place-items:center;flex:1;padding:12px 5px;min-height:58px}
.av-meter{max-width:480px;margin:26px auto 0;color:#524c88;justify-content:center}
.av-meter b,.av-meter span{white-space:nowrap}
.av-meter progress{min-width:30px;flex:1;height:11px;border:none;border-radius:22px;overflow:hidden;background:#e1e3f6;accent-color:#7563e8}
.av-meter progress::-webkit-progress-bar{background:#e1e3f6}
.av-meter progress::-webkit-progress-value{background:#7563e8;border-radius:22px}
.av-app dialog{color:var(--ink);background:white;border:1px solid #cfd2ef;text-align:center;padding:34px;border-radius:28px;width:min(90%,500px)}
.av-app dialog::backdrop{background:#17164080}
.av-app dialog button,.av-app .av-success .av-row{margin-top:30px}
.av-app .av-stage{padding:clamp(16px,3vw,34px);border-radius:30px;text-align:center;background:linear-gradient(160deg,var(--wash,#e6e6ff),#fff 65%);border:1px solid #dbe0f7;box-shadow:0 7px 20px #30227608;min-height:440px}
.av-stage h1{margin:24px 0 10px;font-size:2.08em}
.av-app .av-row{flex-wrap:wrap;justify-content:center;gap:16px}
.av-app .av-heading{justify-content:space-between;color:var(--accent);text-align:left}
.av-app .av-heading span{font-size:1.04em;font-weight:900;letter-spacing:0;text-transform:none}
.av-body{margin:24px auto 0;display:grid;gap:21px;justify-items:center;font-size:1.14em}
.av-body>.av-row{width:100%}
.av-body strong,.av-phrase{font-size:1.5em;font-weight:900}
.av-app .av-soft,.av-app .av-primary{min-height:68px;font-size:1.08em;padding:12px 20px}
.av-app .av-soft{background:#efedff;color:#4133a0;border-color:#d3cbff}
.av-app .av-primary .av-pic{width:2.1em;height:2.1em}
.av-app .av-choice{min-width:160px;max-width:100%;min-height:92px;width:22%;flex-direction:column;font-size:1.17em;font-weight:900;border:2px solid #d8dcf2;padding:22px 8px;box-shadow:0 4px #dee1f4;border-radius:23px}
.av-app .av-tried{background:#f4f4ff;border-style:dashed}
.av-app .av-guide{border-color:#138679;box-shadow:0 0 0 4px #a3e5d8}
.av-feedback,.av-voice{color:#08675e;font-size:1.26em;font-weight:850;margin-top:22px;text-align:center;min-height:1.4em}
.av-voice:empty{display:none}
.av-app .av-award svg{width:128px;height:128px}
.av-app .av-token,.av-app .av-phrase{font-weight:900;font-size:1.6em;background:#fff;border-radius:24px;padding:9px 32px;color:#493caa}
.av-object .av-pic{width:7em;height:7em}
.av-tray{display:grid;grid-template-columns:repeat(var(--slots),1fr);gap:7px;background:#ffdfad;border:5px solid #ffcc75;padding:12px;border-radius:24px}
.av-tray span{background:#fff7e7;border-radius:50%;width:clamp(35px,10vw,76px);aspect-ratio:1;color:#884119;display:grid;place-items:center}
.av-tray .av-pic{height:100%;width:100%}
.av-app .av-coin{border:5px double #c99237;background:#ffe8a1;color:#6d3903;border-radius:100%;width:5em;height:5em;padding:0}
.av-app .av-note{border:5px double #5898c7;background:#c8eeff;color:#1f477c}
.av-app .av-pattern{background:white;border-radius:22px;padding:12px;font-size:1.35em;max-width:100%;gap:5px}
.av-pattern .av-pic{width:clamp(31px,10vw,64px);height:auto}
.av-aac{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;width:min(100%,590px)}
.av-aac .av-choice{width:100%;flex-direction:row;background:#242469;color:white;min-width:0;flex-wrap:wrap}
.av-aac .av-choice .av-pic{width:2.1em;height:2.1em}
.av-aac .av-choice[aria-pressed=true]{background:#006963;outline:4px solid #38bea9}
.av-draw{width:min(100%,660px)}
.av-draw .av-colour{width:54px;height:54px;border-radius:50%;color:white}
.av-colour[aria-pressed=true]{outline:3px solid #171640;outline-offset:3px}
.av-draw canvas{display:block;background:white;width:100%;border-radius:18px;touch-action:none;border:2px solid #b3afea;margin-top:14px}
.av-spin{transform-origin:60px 41px;animation:av-rotate 2.6s linear infinite}
@keyframes av-rotate{to{transform:rotate(360deg)}}
.av-orb{display:grid;place-items:center;background:#c7f5f1;border-radius:100%;height:130px;width:130px;margin:34px;transition:transform 3s ease-in-out,background 3s}
.av-expand{transform:scale(1.46);background:#ddd6ff}
@media(max-width:1020px){
.av-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.av-hero .av-scene{right:-6%;height:auto;width:60%}
.av-app .av-filters{gap:8px}
.av-app .av-filters button{padding:.65em .85em}
}
@media(max-width:720px){
.av-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.av-bar{gap:6px;margin-bottom:14px}.av-name span,.av-stars span{display:none}
.av-app .av-bar button{padding:7px 10px;font-size:.9em}
.av-app .av-hero{padding:18px;min-height:158px}.av-hero div{max-width:65%}
.av-hero .av-scene{width:74%;right:-12%}
.av-app h1{font-size:1.6em}.av-hero p{font-size:1em}
.av-app .av-filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin:14px 0}
.av-app .av-filters button{font-size:.89em;padding:6px;gap:5px;overflow-wrap:anywhere}
.av-app .av-caption{font-size:1em}
.av-app .av-choice{width:46%;min-width:0;font-size:1em;overflow-wrap:anywhere}
.av-app .av-aac .av-choice{width:100%}
.av-app .av-row,.av-app .av-meter{gap:9px}
.av-app .av-meter{font-size:.88em}
.av-app .av-body{font-size:1em}
.av-app .av-heading span{max-width:49%}
.av-app .av-coin{width:4.25em;height:4.25em}
.av-app .av-phrase{font-size:1.25em}
}
@media(max-width:410px){.av-bar{flex-wrap:wrap}.av-app .av-bar .av-back{font-size:.8em;padding:5px}.av-back svg{display:none}.av-logo{width:38px}.av-hero .av-scene{width:82%;right:-15%}.av-tray{gap:4px;padding:7px}.av-app .av-meter{font-size:.8em}.av-app .av-choice .av-pic{max-width:100%}}
.av-app .av-selected.av-choice,.av-app .av-selected.av-choice:hover:enabled{position:relative;outline:4px solid #5544d8;outline-offset:2px;border-color:white;background:#eeebff;color:#271d69;box-shadow:0 6px 12px #4633b734}
.av-selected:after{content:"✓";position:absolute;right:-7px;top:-8px;width:29px;height:29px;display:grid;place-items:center;font-size:18px;font-weight:950;color:white;background:#5544d8;border-radius:100%;border:2px solid white}
.av-app .av-score{display:inline-block;padding:9px 18px;margin:4px auto 16px;border-radius:22px;background:#edf0ff;color:#4837a7;font-weight:850}
.av-app .av-confirm{min-width:min(230px,100%);margin-top:6px}
.av-app .av-confirm:disabled{background:#e4e7f4;color:#596283;border-color:#c9cfe6;opacity:1}
.av-app .av-meter{width:fit-content;max-width:100%;background:white;border:1px solid #dbdef6;padding:10px 19px;border-radius:20px;gap:16px;margin:24px auto 0;box-shadow:0 3px 7px #30247708}
.av-app .av-count{display:flex;align-items:center;gap:4px;white-space:nowrap;color:#32266b}
.av-count svg{width:40px;height:38px}
.av-app .av-track{display:grid;gap:6px;text-align:left;font-size:.94em;flex:1;min-width:0}
.av-app .av-track span{white-space:normal}
.av-app .av-track progress{display:block;width:100%;height:10px}
.av-app .av-meter b{color:#4535bc}
.av-app dialog .av-meter{flex-wrap:wrap;gap:8px}
.av-app dialog .av-count{width:100%;justify-content:center}
@media(max-width:600px){.av-app .av-meter{flex-wrap:wrap;gap:8px;padding:8px 12px}.av-app .av-count{width:100%;justify-content:center}.av-app .av-track{min-width:65%}.av-app dialog{padding:18px}}
@media(prefers-reduced-motion:reduce){.av-app *{transition:none!important;animation:none!important}}
`;
  document.head.append(styles);
  const pictures = {
    "🍎": '<path fill="#DD2E44" d="M24 7c-3 0-3 1-6 1s-3-1-6-1c-4 0-9 2-9 9 0 11 6 20 10 20 3 0 3-1 5-1s2 1 5 1c4 0 10-9 10-20 0-7.001-5-9-9-9z"/><path fill="#77B255" d="M19 7s3-4 8-4c4 0 6 2 6 2s-4 3-7 3-7-1-7-1z"/><path fill="#662113" d="M18 10c-.552 0-1-.448-1-1 0-3.441 1.2-6.615 3.293-8.707.391-.391 1.023-.391 1.414 0s.391 1.024 0 1.414C19.986 3.427 19 6.085 19 9c0 .552-.448 1-1 1z"/>',
    "⚽": '<circle fill="#F5F8FA" cx="18" cy="18" r="18"/><path d="M18 11c-.552 0-1-.448-1-1V3c0-.552.448-1 1-1s1 .448 1 1v7c0 .552-.448 1-1 1zm-6.583 4.5c-.1 0-.202-.015-.302-.047l-8.041-2.542c-.527-.167-.819-.728-.652-1.255.166-.527.73-.818 1.255-.652l8.042 2.542c.527.167.819.729.652 1.255-.136.426-.53.699-.954.699zm13.625-.291c-.434 0-.833-.285-.96-.722-.154-.531.151-1.085.682-1.239l6.75-1.958c.531-.153 1.085.153 1.238.682.154.531-.151 1.085-.682 1.239l-6.75 1.958c-.092.027-.186.04-.278.04zm2.001 14.958c-.306 0-.606-.14-.803-.403l-5.459-7.333c-.33-.442-.238-1.069.205-1.399.442-.331 1.069-.238 1.399.205l5.459 7.333c.33.442.238 1.069-.205 1.399-.179.134-.389.198-.596.198zm-18.294-.083c-.197 0-.395-.058-.57-.179-.454-.316-.565-.938-.25-1.392l5.125-7.375c.315-.454.938-.566 1.392-.251.454.315.565.939.25 1.392l-5.125 7.375c-.194.281-.506.43-.822.43zM3.5 27.062c-.44 0-.844-.293-.965-.738L.347 18.262c-.145-.533.17-1.082.704-1.227.535-.141 1.083.171 1.227.704l2.188 8.062c.145.533-.17 1.082-.704 1.226-.088.025-.176.035-.262.035zM22 34h-9c-.552 0-1-.447-1-1s.448-1 1-1h9c.553 0 1 .447 1 1s-.447 1-1 1zm10.126-6.875c-.079 0-.16-.009-.24-.029-.536-.132-.864-.674-.731-1.21l2.125-8.625c.133-.536.679-.862 1.21-.732.536.132.864.674.731 1.211l-2.125 8.625c-.113.455-.521.76-.97.76zM30.312 7.688c-.17 0-.342-.043-.5-.134L22.25 3.179c-.478-.277-.642-.888-.364-1.367.275-.478.886-.643 1.366-.365l7.562 4.375c.478.277.642.888.364 1.367-.185.32-.521.499-.866.499zm-24.811 0c-.312 0-.618-.145-.813-.417-.322-.45-.22-1.074.229-1.396l6.188-4.438c.449-.322 1.074-.219 1.396.229.322.449.219 1.074-.229 1.396L6.083 7.5c-.177.126-.38.188-.582.188z" fill="#CCD6DD"/><path d="M25.493 13.516l-7.208-5.083c-.348-.245-.814-.243-1.161.006l-7.167 5.167c-.343.248-.494.684-.375 1.091l2.5 8.583c.124.426.515.72.96.72H22c.43 0 .81-.274.948-.681l2.917-8.667c.141-.419-.011-.881-.372-1.136zM1.292 19.542c.058 0 .117-.005.175-.016.294-.052.55-.233.697-.494l3.375-6c.051-.091.087-.188.108-.291L6.98 6.2c.06-.294-.016-.6-.206-.832C6.584 5.135 6.3 5 6 5h-.428C2.145 8.277 0 12.884 0 18c0 .266.028.525.04.788l.602.514c.182.156.413.24.65.24zm9.325-16.547c.106.219.313.373.553.412l6.375 1.042c.04.006.081.01.121.01.04 0 .081-.003.122-.01l6.084-1c.2-.033.38-.146.495-.314.116-.168.158-.375.118-.575l-.292-1.443C22.26.407 20.18 0 18 0c-2.425 0-4.734.486-6.845 1.356l-.521.95c-.117.213-.123.47-.017.689zm20.517 2.724l-1.504-.095c-.228-.013-.455.076-.609.249-.152.173-.218.402-.175.63l1.167 6.198c.017.086.048.148.093.224 1.492 2.504 3.152 5.301 3.381 5.782.024.084.062.079.114.151.14.195.372.142.612.142h.007c.198 0 .323.094 1.768-.753.001-.083.012-.164.012-.247 0-4.753-1.856-9.064-4.866-12.281zM14.541 33.376c.011-.199-.058-.395-.191-.544l-4.5-5c-.06-.066-.131-.122-.211-.163-5.885-3.069-5.994-3.105-6.066-3.13-.078-.025-.161-.039-.242-.039-.537 0-.695.065-1.185 2.024 2.236 4.149 6.053 7.316 10.644 8.703l1.5-1.333c.149-.132.239-.319.251-.518zm17.833-8.567c-.189-.08-.405-.078-.592.005l-6.083 2.667c-.106.046-.2.116-.274.205l-4.25 5.083c-.129.154-.19.352-.172.552.02.2.117.384.272.51.683.559 1.261 1.03 1.767 1.44 4.437-1.294 8.154-4.248 10.454-8.146l-.712-1.889c-.072-.193-.221-.347-.41-.427z" fill="#31373D"/>',
    "🐱": '<path fill="#FFCC4D" d="M32.348 13.999s3.445-8.812 1.651-11.998c-.604-1.073-8 1.998-10.723 5.442 0 0-2.586-.86-5.276-.86s-5.276.86-5.276.86C10.001 3.999 2.605.928 2.001 2.001.207 5.187 3.652 13.999 3.652 13.999c-.897 1.722-1.233 4.345-1.555 7.16-.354 3.086.35 5.546.658 6.089.35.617 2.123 2.605 4.484 4.306 3.587 2.583 8.967 3.445 10.761 3.445s7.174-.861 10.761-3.445c2.361-1.701 4.134-3.689 4.484-4.306.308-.543 1.012-3.003.659-6.089-.324-2.814-.659-5.438-1.556-7.16z"/><path fill="#F18F26" d="M2.359 2.971c.2-.599 5.348 2.173 6.518 5.404 0 0-3.808 2.624-4.528 4.624 0 0-2.99-7.028-1.99-10.028z"/><path fill="#FFCC4D" d="M5.98 7.261c0-1.414 5.457 2.733 4.457 3.733s-1.255.72-2.255 1.72S5.98 8.261 5.98 7.261z"/><path fill="#F18F26" d="M33.641 2.971c-.2-.599-5.348 2.173-6.518 5.404 0 0 3.808 2.624 4.528 4.624 0 0 2.99-7.028 1.99-10.028z"/><path fill="#FFCC4D" d="M30.02 7.261c0-1.414-5.457 2.733-4.457 3.733s1.255.72 2.255 1.72 2.202-4.453 2.202-5.453z"/><path fill="#292F33" d="M14.001 20.001c0 1.105-.896 1.999-2 1.999s-2-.894-2-1.999c0-1.104.896-1.999 2-1.999s2 .896 2 1.999zm11.998 0c0 1.105-.896 1.999-2 1.999-1.105 0-2-.894-2-1.999 0-1.104.895-1.999 2-1.999s2 .896 2 1.999z"/><path fill="#FEE7B8" d="M2.201 30.458c-.148 0-.294-.065-.393-.19-.171-.217-.134-.531.083-.702.162-.127 4.02-3.12 10.648-2.605.275.021.481.261.46.536-.021.275-.257.501-.537.46-6.233-.474-9.915 2.366-9.951 2.395-.093.07-.202.106-.31.106zm8.868-4.663c-.049 0-.1-.007-.149-.022-4.79-1.497-8.737-.347-8.777-.336-.265.081-.543-.07-.623-.335-.079-.265.071-.543.335-.622.173-.052 4.286-1.247 9.362.338.264.083.411.363.328.627-.066.213-.263.35-.476.35zm22.73 4.663c.148 0 .294-.065.393-.19.171-.217.134-.531-.083-.702-.162-.127-4.02-3.12-10.648-2.605-.275.021-.481.261-.46.536.022.275.257.501.537.46 6.233-.474 9.915 2.366 9.951 2.395.093.07.202.106.31.106zm-8.868-4.663c.049 0 .1-.007.149-.022 4.79-1.497 8.737-.347 8.777-.336.265.081.543-.07.623-.335.079-.265-.071-.543-.335-.622-.173-.052-4.286-1.247-9.362.338-.264.083-.411.363-.328.627.066.213.263.35.476.35z"/><path fill="#67757F" d="M24.736 30.898c-.097-.258-.384-.392-.643-.294-.552.206-1.076.311-1.559.311-1.152 0-1.561-.306-2.033-.659-.451-.338-.956-.715-1.99-.803v-2.339c0-.276-.224-.5-.5-.5s-.5.224-.5.5v2.373c-.81.115-1.346.439-1.816.743-.568.367-1.059.685-2.083.685-.482 0-1.006-.104-1.558-.311-.258-.095-.547.035-.643.294-.097.259.035.547.293.644.664.247 1.306.373 1.907.373 1.319 0 2.014-.449 2.627-.845.524-.339.98-.631 1.848-.635.992.008 1.358.278 1.815.621.538.403 1.147.859 2.633.859.601 0 1.244-.126 1.908-.373.259-.097.391-.385.294-.644z"/><path fill="#E75A70" d="M19.4 24.807h-2.8c-.64 0-1.163.523-1.163 1.163 0 .639.523 1.163 1.163 1.163h.237v.345c0 .639.523 1.163 1.163 1.163s1.163-.523 1.163-1.163v-.345h.237c.639 0 1.163-.523 1.163-1.163s-.524-1.163-1.163-1.163z"/><path fill="#F18F26" d="M18.022 17.154c-.276 0-.5-.224-.5-.5V8.37c0-.276.224-.5.5-.5s.5.224.5.5v8.284c0 .277-.223.5-.5.5zM21 15.572c-.276 0-.5-.224-.5-.5 0-2.882 1.232-5.21 1.285-5.308.13-.244.435-.334.677-.204.243.13.334.433.204.677-.012.021-1.166 2.213-1.166 4.835 0 .276-.224.5-.5.5zm-6 0c-.276 0-.5-.224-.5-.5 0-2.623-1.155-4.814-1.167-4.835-.13-.244-.038-.546.205-.677.242-.131.545-.039.676.204.053.098 1.285 2.426 1.285 5.308.001.276-.223.5-.499.5z"/>',
    "🍌": '<path fill="#FFE8B6" d="M28 2c2.684-1.342 5 4 3 13-1.106 4.977-5 9-9 12s-11-1-7-5 8-7 10-13c1.304-3.912 1-6 3-7z"/><path fill="#FFD983" d="M31 8c0 3-1 9-4 13s-7 5-4 1 5-7 6-11 2-7 2-3z"/><path fill="#FFCC4D" d="M22 20c-.296.592 1.167-3.833-3-6-1.984-1.032-10 1-4 1 3 0 4 2 2 4-.291.292-.489.603-.622.912-.417.346-.873.709-1.378 1.088-2.263 1.697-5.84 4.227-10 7-3 2-4 3-4 4 0 3 9 3 14 1s10-7 10-7l4-4c-3-4-7-2-7-2z"/><path fill="#FFE8B6" d="M22 20s1.792-4.729-3-7c-4.042-1.916-8-1-11 1s-2 4-3 5 1 2 3 0 8.316-4.895 11-4c3 1 2 2.999 3 5z"/><path fill="#A6D388" d="M26 35h-4c-2 0-3 1-4 1s-2-2 0-2 4 0 5-1 5 2 3 2z"/><circle fill="#3E721D" cx="18" cy="35" r="1"/><path fill="#FFCC4D" d="M32.208 28S28 35 26 35h-4c-2 0 0-1 1-2s5 0 5-6c0-3 4.208 1 4.208 1z"/><path fill="#FFE8B6" d="M26 19c3 0 8 3 7 9s-5 7-7 7h-2c-2 0-1-1 0-2s4 0 4-6c0-3-4-7-6-7 0 0 2-1 4-1z"/><path fill="#FFD983" d="M17 21c3 0 5 1 3 3-1.581 1.581-6 5-10 6s-8 1-5-1 9.764-8 12-8z"/><path fill="#C1694F" d="M2 31c1 0 1 0 1 .667C3 32.333 3 33 2 33s-1-1.333-1-1.333S1 31 2 31z"/>',
    "🚗": '<path fill="#DD2E44" d="M13 32h20s3 0 3-4c0-2 0-6-1-7s-8-7-11-7h-6c-3 0-10 7-10 7l-4 1s-3 1-3 3v3s-1 .338-1 1.957C0 32 2 32 2 32h11z"/><path fill="#BBDDF5" d="M20 16h-2c-2 0-8 6-8 6s4.997-.263 10-.519V16zm10 3c-1-1-5-3-7-3h-1v5.379c4.011-.204 7.582-.379 8-.379 1 0 1-1 0-2z"/><circle fill="#292F33" cx="10" cy="31" r="4"/><circle fill="#CCD6DD" cx="10" cy="31" r="2"/><circle fill="#292F33" cx="27" cy="31" r="4"/><circle fill="#CCD6DD" cx="27" cy="31" r="2"/>',
    "🍓": '<path fill="#BE1931" d="M22.614 34.845c3.462-1.154 6.117-3.034 6.12-9.373C28.736 21.461 33 17 32.999 12.921 32.998 9 28.384 2.537 17.899 3.635 7.122 4.764 3 8 2.999 15.073c0 4.927 5.304 8.381 8.127 13.518C13 32 18.551 38.187 22.614 34.845z"/><path fill="#77B255" d="M26.252 3.572c-1.278-1.044-3.28-1.55-5.35-1.677.273-.037.542-.076.82-.094.973-.063 3.614-1.232 1.4-1.087-.969.063-1.901.259-2.837.423.237-.154.479-.306.74-.442C21 0 17 0 14.981 1.688 14.469 1.576 14 1 11 1c-2 0-4.685.926-3 1 .917.041 2 0 1.858.365C9.203 2.425 6 3 6 4c0 .353 2.76-.173 3 0-1.722.644-3 2-3 3 0 .423 2.211-.825 3-1-1 1-1.4 1.701-1.342 2.427.038.475 2.388-.09 2.632-.169.822-.27 3.71-1.258 4.6-2.724.117.285 2.963 1.341 4.11 1.466.529.058 2.62.274 2.141-.711C21 6 20 5 19.695 4.025c.446-.019 8.305.975 6.557-.453z"/><path fill="#F4ABBA" d="M9.339 17.306c-.136-1.46-2.54-3.252-2.331-1 .136 1.46 2.54 3.252 2.331 1zm7.458.553c-.069-.622-.282-1.191-.687-1.671-.466-.55-1.075-.362-1.234.316-.187.799.082 1.752.606 2.372l.041.048c-.213-.525-.427-1.05-.642-1.574l.006.047c.071.64.397 1.73 1.136 1.906.754.182.826-.988.774-1.444zm5.752-4.841c.476-.955.17-3.962-.831-1.954-.476.954-.171 3.962.831 1.954zm7.211-1.457c-.03-.357-.073-.78-.391-1.01-1.189-.858-2.381 2.359-1.385 3.08.02.012.036.025.055.039l-.331-.919c0 .018.001.035.003.052.049.564.376 1.377 1.084.948.667-.406 1.028-1.444.965-2.19zm-1.345 8.567c1.016-1.569-.545-3.451-1.78-1.542-1.016 1.568.546 3.45 1.78 1.542zm-5.748 2.894c.173-1.938-2.309-2.752-2.51-.496-.173 1.938 2.309 2.752 2.51.496zm-9.896-1.212l-.049.004 1.362.715c-.006-.004-.011-.011-.018-.017-.306-.28-1.353-1.083-1.788-.592-.44.497.498 1.421.804 1.703.342.314.928.763 1.429.73 1.437-.093-.783-2.605-1.74-2.543zm13.227 5.907c.969-1.066.725-4.05-.798-2.376-.969 1.066-.724 4.05.798 2.376zM12.599 13.753c.093-.005.187-.012.28-.019.703-.046 1.004-1.454 1.042-1.952.044-.571-.043-1.456-.785-1.407l-.281.019c-.702.047-1.004 1.454-1.042 1.952-.044.571.044 1.457.786 1.407zm7.846 15.257c.395.764.252 1.623-.32 1.919s-1.357-.081-1.753-.844c-.395-.764-.252-1.623.32-1.919.573-.296 1.357.081 1.753.844z"/>',
    "🍞": '<path fill="#D99E82" d="M36 13.5c0-4.558-4.435-8.267-10-8.479V5H10v.021C4.435 5.233 0 8.942 0 13.5c0 1.861.747 3.576 2 4.976V31c0 2.209 1.791 4 4 4h24c2.209 0 4-1.791 4-4V18.476c1.253-1.4 2-3.115 2-4.976z"/><path fill="#CC927A" d="M19 18.476h15v1.5H19z"/><path fill="#FFE8B6" d="M21 13.5c0-3.461-3.538-6.291-8-6.489C12.835 7.004 10.668 7 10.5 7 5.806 7 2 9.91 2 13.5c0 1.595.754 3.053 2 4.184V30c0 1.657 1.343 3 3 3h9c1.657 0 3-1.343 3-3V17.679c1.244-1.131 2-2.586 2-4.179z"/>',
    "🥤": '<path fill="#8899A6" d="M26.864 8H18v28c6 0 10-1 11.393-7.015.774-3.342 1.663-12.335 1.663-17.841C31.056 9.279 29.623 8 26.864 8zM8.892 8H18v28c-6 0-10-1-11.515-7.015-.838-3.327-1.724-12.335-1.724-17.841C4.761 9.279 6.132 8 8.892 8z"/><path fill="#CCD6DD" d="M31.052 10.5c0 2.071-3.13 3.75-13.057 3.75-9.926 0-13.057-1.679-13.057-3.75 0-2.072 3.131-3.75 13.057-3.75 9.927 0 13.057 1.678 13.057 3.75z"/><path fill="#CCD6DD" d="M18.025 12.997L6.516 12c0 7 1.104 14.382 1.681 16.572C8.859 31.081 11 30.981 18 30.998V31v-.002c7-.018 9.166.083 9.827-2.426C28.405 26.382 29.52 19 29.52 12l-11.495.997z"/><path fill="#55ACEE" d="M18 21v13c7 0 9-1 9.857-5.428.241-1.243.807-4.075 1.174-7.572H18zM7.019 21c.366 3.497.915 6.327 1.149 7.572C9 33 11 34 18 34V21H7.019z"/><path fill="#3B88C3" d="M18 30.16c-4.556 0-8.249.895-8.249 2 0 .009.005.018.006.028C11.154 33.598 13.578 34 18 34c4.413 0 6.836-.4 8.241-1.803.001-.012.008-.024.008-.037 0-1.105-3.693-2-8.249-2z"/><ellipse fill="#88C9F9" cx="17.995" cy="21" rx="11.016" ry="2"/><path fill="#E1E8ED" d="M33.958.936l-6.824 1.697c-.751.187-1.565.577-2.44 1.239-1.643 1.243-1.978 2.93-2.246 3.861L18.34 22h3.122L25.33 8.564c.264-.916.526-1.702 1.129-2.249.534-.484 1.417-.769 2.244-.983l5.977-1.483c.801-.199 1.293-1.016 1.095-1.817-.199-.802-1.016-1.295-1.817-1.096z"/><path fill="#88C9F9" d="M18.34 22l-2.671 9.277c-.228.793.234 1.628 1.026 1.857.793.228 1.628-.234 1.856-1.026L21.462 22H18.34z"/><path fill="#744EAA" d="M18.641 22.677l-.588.322-.273.947 2.066 3.669.776-2.696-1.261-2.241z"/><path fill="#DD2E44" d="M27.906 2.441l-1.128 3.647c.531-.347 1.242-.58 1.927-.757l.434-.108 1.035-3.346-2.268.564z"/><path fill="#744EAA" d="M17.045 26.499l-.777 2.697 1.962 3.485c.144-.162.258-.353.322-.574l.558-1.939-2.065-3.669z"/><path fill="#DD2E44" d="M20.048 16.068l-.777 2.698 1.381 2.452.472.105.626-.323.364-1.262zM34.495.907c-.175-.021-.356-.016-.537.029l-1.696.422-1.036 3.347 2.267-.563L34.495.907zM20.791 13.488l2.066 3.668.776-2.696-2.065-3.669zm3.862-9.579c-.798.617-1.285 1.338-1.601 2.022l1.32 5.968.96-3.335c.066-.23.133-.452.204-.664l-.883-3.991z"/><path fill="#55ACEE" d="M18.663 20.881L18.053 23c1.094-.001 2.15-.031 3.147-.086l.585-2.032c-.938.483-2.894.181-3.122-.001z"/><path fill="#FFF" d="M29.615 11.309c-.242-.649-.954-.975-1.584-.724-3.606 1.416-7.044 1.909-10.036 1.937v2.492c3.333-.034 7.089-.577 10.913-2.08.633-.248.95-.976.707-1.625zm-23.24 0c.242-.649.954-.975 1.584-.724 3.606 1.416 7.044 1.909 10.036 1.937v2.492c-3.333-.034-7.089-.577-10.913-2.08-.632-.248-.95-.976-.707-1.625z"/>',
    "🧼": '<circle fill="#CCD6DD" cx="28.5" cy="26.5" r="3.5"/><circle fill="#F5F8FA" cx="29.5" cy="25.5" r="2.5"/><circle fill="#CCD6DD" cx="26" cy="30" r="3"/><circle fill="#F5F8FA" cx="26.5" cy="29.5" r="2.5"/><path fill="#EA596E" d="M32.469 8.188s1.156 2.375.531 6.844-2.428 7.734-7.384 12.737c-8.411 8.493-14.321 9.461-19.461 4.271-1.883-1.901-2.627-3.883-2.936-5.977S2.991 21.306 3 21c.034-1.234 1.188-4.667 1.188-4.667l28.281-8.145z"/><path fill="#F4ABBA" d="M10.261 8.358C13.468 5.076 17.79 1.834 21.281 1c3.582-.856 6.319.766 8.484 2.881 1.87 1.827 3.482 4.751 3.141 7.775-.438 3.889-3.512 8.087-7.167 11.827-3.095 3.167-7.228 6.373-10.614 7.267-3.723.982-6.652-.602-8.891-2.79-1.933-1.889-3.565-4.781-3.141-7.929.515-3.813 3.608-8.031 7.168-11.673z"/><path fill="#FFCCD6" d="M11.626 8.375c3.179-3.24 6.801-6.001 10.03-6.531 2.428-.399 4.675.785 6.111 2.193 1.363 1.337 2.642 3.525 2.389 5.807-.368 3.319-3.118 7.05-6.418 10.414-2.682 2.734-6.094 5.501-8.926 6.336-3.049.9-5.481-.297-7.215-1.998-1.618-1.587-2.826-3.994-2.191-6.815.678-3.01 3.345-6.475 6.22-9.406z"/><circle fill="#CCD6DD" cx="9" cy="10" r="3"/><circle fill="#F5F8FA" cx="9.5" cy="9.5" r="2.5"/><circle fill="#CCD6DD" cx="5.5" cy="8.5" r="2.5"/><circle fill="#CCD6DD" cx="12" cy="6" r="3"/><circle fill="#CCD6DD" cx="9" cy="3" r="2"/><circle fill="#CCD6DD" cx="3.5" cy="4.5" r="1.5"/><circle fill="#CCD6DD" cx="18" cy="4" r="2"/><circle fill="#CCD6DD" cx="5" cy="15" r="2"/><circle fill="#CCD6DD" cx="32.5" cy="25.5" r="2.5"/><circle fill="#CCD6DD" cx="33" cy="19" r="2"/><circle fill="#F5F8FA" cx="6" cy="8" r="2"/><circle fill="#F5F8FA" cx="5.5" cy="14.5" r="1.5"/><circle fill="#F5F8FA" cx="12.5" cy="5.5" r="2.5"/><circle fill="#F5F8FA" cx="9.5" cy="2.5" r="1.5"/><circle fill="#F5F8FA" cx="4" cy="4" r="1"/><circle fill="#F5F8FA" cx="18.5" cy="3.5" r="1.5"/><circle fill="#F5F8FA" cx="33" cy="25" r="2"/><circle fill="#F5F8FA" cx="33.5" cy="18.5" r="1.5"/>',
    "🙋": '<path fill="#FA743E" d="M27 27H10v9h21v-5c0-2.209-1.791-4-4-4z"/><path fill="#FFDC5D" d="M15 22v6c0 1.657 1.343 3 3 3s3-1.343 3-3v-6h-6z"/><path fill="#DD551F" d="M26 32h1v4h-1z"/><path fill="#FFAC33" d="M21.906 1.262c-2.02-.654-6.772-.475-7.96 1.069-3.089.059-6.713 2.851-7.188 6.535-.47 3.645.578 5.338.951 8.079.422 3.106 2.168 4.099 3.564 4.515C13.281 24.114 15.415 24 19 24c7 0 10.334-4.684 10.629-12.639.178-4.812-2.645-8.456-7.723-10.099z"/><path fill="#FFDC5D" d="M25.909 11.701c-.677-.938-1.545-1.693-3.446-1.96.713.327 1.396 1.455 1.485 2.079.089.624.178 1.129-.386.505-2.26-2.499-4.722-1.515-7.162-3.041-1.704-1.066-2.223-2.246-2.223-2.246s-.208 1.574-2.792 3.178c-.749.465-1.643 1.5-2.139 3.03C8.889 14.345 9 15.325 9 17c0 4.889 4.029 9 9 9s9-4.147 9-9c0-3.041-.319-4.229-1.091-5.299z"/><path fill="#C1694F" d="M22 22h-8s1 2 4 2 4-2 4-2zm-3-2.5h-2c-.276 0-.5-.224-.5-.5s.224-.5.5-.5h2c.276 0 .5.224.5.5s-.224.5-.5.5z"/><path fill="#662113" d="M14 16c-.552 0-1-.448-1-1v-1c0-.552.448-1 1-1s1 .448 1 1v1c0 .552-.448 1-1 1zm8 0c-.552 0-1-.448-1-1v-1c0-.552.448-1 1-1s1 .448 1 1v1c0 .552-.448 1-1 1z"/><path fill="#FFDC5D" d="M12.421 2.935c-.591-.389-1.387-.224-1.776.367L10 4.284V2c0-1.105-.896-2-2-2H4C2.896 0 2 .896 2 2v8s0 1 1 1h6l1-1V8.957l2.789-4.246c.389-.592.225-1.387-.368-1.776z"/><path fill="#EF9645" d="M4 0h1v5H4zm3 0h1v5H7z"/><path fill="#FA743E" d="M9 27h3l-2 9c-8 0-8-9-8-9V10h8L9 27z"/>',
    "💧": '<path fill="#5DADEC" d="M28.344 17.768L18.148 1.09 8.7 17.654c-2.2 3.51-2.392 8.074-.081 11.854 3.285 5.373 10.363 7.098 15.811 3.857 5.446-3.24 7.199-10.22 3.914-15.597z"/>',
    "🔁": '<path fill="#3B88C3" d="M36 32c0 2.209-1.791 4-4 4H4c-2.209 0-4-1.791-4-4V4c0-2.209 1.791-4 4-4h28c2.209 0 4 1.791 4 4v28z"/><path fill="#FFF" d="M30.2 10L23 4v4h-8C9.477 8 5 12.477 5 18c0 1.414.297 2.758.827 3.978l3.3-2.75C9.044 18.831 9 18.421 9 18c0-3.314 2.686-6 6-6h8v4l7.2-6zm-.026 4.023l-3.301 2.75c.083.396.127.806.127 1.227 0 3.313-2.687 6-6 6h-8v-4l-7.2 6 7.2 6v-4h8c5.522 0 10-4.478 10-10 0-1.414-.297-2.758-.826-3.977z"/>',
    "🍃": '<path fill="#A6D388" d="M6.401 28.55c5.006 5.006 16.502 11.969 29.533-.07-7.366-1.417-8.662-10.789-13.669-15.794-5.006-5.007-11.991-6.139-16.998-1.133-5.006 5.006-3.873 11.99 1.134 16.997z"/><path fill="#77B255" d="M24.684 29.81c6.128 1.634 10.658-.738 11.076-1.156 0 0-3.786 1.751-10.359-1.476.952-1.212 3.854-2.909 3.854-2.909-.553-.346-4.078-.225-6.485 1.429-1.158-.733-2.384-1.617-3.673-2.675l.84-.871c3.25-3.384 6.944-2.584 6.944-2.584-.638-.613-5.599-3.441-9.583.7l-.613.638c-.426-.399-.856-.812-1.294-1.25l-1.85-1.85 1.064-1.065c3.321-3.32 8.226-3.451 8.226-3.451-.626-.627-6.863-2.649-10.924 1.412l-.736.735-8.292-8.294c-.626-.627-1.692-.575-2.317.05-.626.626-.677 1.691-.051 2.317l8.293 8.293-.059.059C4.684 21.924 6.37 28.496 6.997 29.123c0 0 .468-5.242 3.789-8.562l.387-.388 3.501 3.502c.057.057.113.106.17.163-2.425 4.797 1.229 10.34 1.958 10.784 0 0-1.465-4.723.48-8.635 1.526 1.195 3.02 2.095 4.457 2.755.083 2.993 2.707 5.7 3.344 5.931 0 0-.911-3.003-.534-4.487l.135-.376z"/><path d="M22.083 10c-.396 0-.771-.238-.928-.628-.205-.512.042-1.092.553-1.299.166-.068 4.016-1.698 4.416-6.163.05-.549.524-.951 1.085-.907.551.049.956.535.907 1.085-.512 5.711-5.451 7.755-5.661 7.839-.122.05-.248.073-.372.073zm5 4c-.414 0-.801-.259-.944-.671-.181-.52.092-1.088.61-1.271.188-.068 4.525-1.711 5.38-8.188.072-.547.561-.935 1.122-.86.548.072.933.574.86 1.122-1.021 7.75-6.468 9.733-6.699 9.813-.109.037-.22.055-.329.055zm3.001 6c-.353 0-.694-.188-.877-.519-.266-.483-.089-1.091.394-1.357.027-.015 2.751-1.536 3.601-3.518.218-.508.808-.742 1.312-.525.508.217.743.805.525 1.313-1.123 2.62-4.339 4.408-4.475 4.483-.153.083-.317.123-.48.123z" fill="#5DADEC"/>',
    "🎨": '<path fill="#D99E82" d="M18 3.143c-9.941 0-18 6.908-18 15.428 0 1.066.126 2.107.367 3.112C2.146 24.744 3.377 22.812 9 20c5.727-2.864 0 4-2 8-.615 1.23-.282 2.271.56 3.124C10.506 32.928 14.104 34 18 34c9.941 0 18-6.907 18-15.429 0-8.52-8.059-15.428-18-15.428zm2.849 24.447c-.395 1.346-2.46 1.924-4.613 1.291-2.153-.632-3.578-2.234-3.183-3.581.395-1.346 2.46-1.924 4.613-1.29 2.153.631 3.578 2.233 3.183 3.58z"/><circle fill="#5C913B" cx="10" cy="11" r="3"/><circle fill="#269" cx="20" cy="9" r="3"/><circle fill="#DD2E44" cx="29" cy="15" r="3"/><circle fill="#FFCC4D" cx="28" cy="24" r="3"/>',
    "👏": '<path fill="#EF9645" d="M32.302 24.347c-.695-1.01-.307-2.47-.48-4.082-.178-2.63-1.308-5.178-3.5-7.216l-7.466-6.942s-1.471-1.369-2.841.103c-1.368 1.471.104 2.84.104 2.84l3.154 2.934 2.734 2.542s-.685.736-3.711-2.078l-10.22-9.506s-1.473-1.368-2.842.104c-1.368 1.471.103 2.84.103 2.84l9.664 8.989c-.021-.02-.731.692-.744.68L5.917 5.938s-1.472-1.369-2.841.103c-1.369 1.472.103 2.84.103 2.84L13.52 18.5c.012.012-.654.764-.634.783l-8.92-8.298s-1.472-1.369-2.841.103c-1.369 1.472.103 2.841.103 2.841l9.484 8.82c.087.081-.5.908-.391 1.009l-6.834-6.356s-1.472-1.369-2.841.104c-1.369 1.472.103 2.841.103 2.841L11.896 30.71c1.861 1.731 3.772 2.607 6.076 2.928.469.065 1.069.065 1.315.096.777.098 1.459.374 2.372.934 1.175.72 2.938 1.02 3.951-.063l3.454-3.695 3.189-3.412c1.012-1.082.831-2.016.049-3.151z"/><path d="M1.956 35.026c-.256 0-.512-.098-.707-.293-.391-.391-.391-1.023 0-1.414L4.8 29.77c.391-.391 1.023-.391 1.414 0s.391 1.023 0 1.414l-3.551 3.55c-.195.195-.451.292-.707.292zm6.746.922c-.109 0-.221-.018-.331-.056-.521-.182-.796-.752-.613-1.274l.971-2.773c.182-.521.753-.795 1.274-.614.521.183.796.753.613 1.274l-.971 2.773c-.144.412-.53.67-.943.67zm-7.667-7.667c-.412 0-.798-.257-.943-.667-.184-.521.089-1.092.61-1.276l2.495-.881c.523-.18 1.092.091 1.276.61.184.521-.089 1.092-.61 1.276l-2.495.881c-.111.039-.223.057-.333.057zm29.46-21.767c-.256 0-.512-.098-.707-.293-.391-.391-.391-1.024 0-1.415l3.552-3.55c.391-.39 1.023-.39 1.414 0s.391 1.024 0 1.415l-3.552 3.55c-.195.196-.451.293-.707.293zm-4.164-1.697c-.109 0-.221-.019-.33-.057-.521-.182-.796-.752-.614-1.274l.97-2.773c.183-.521.752-.796 1.274-.614.521.182.796.752.614 1.274l-.97 2.773c-.144.413-.531.671-.944.671zm6.143 5.774c-.412 0-.798-.257-.943-.667-.184-.521.09-1.092.61-1.276l2.494-.881c.522-.185 1.092.09 1.276.61.184.521-.09 1.092-.61 1.276l-2.494.881c-.111.039-.223.057-.333.057z" fill="#FA743E"/><path fill="#FFDB5E" d="M35.39 23.822c-.661-1.032-.224-2.479-.342-4.096-.09-2.634-1.133-5.219-3.255-7.33l-7.228-7.189s-1.424-1.417-2.843.008c-1.417 1.424.008 2.842.008 2.842l3.054 3.039 2.646 2.632s-.71.712-3.639-2.202c-2.931-2.915-9.894-9.845-9.894-9.845s-1.425-1.417-2.843.008c-1.418 1.424.007 2.841.007 2.841l9.356 9.31c-.02-.02-.754.667-.767.654L9.64 4.534s-1.425-1.418-2.843.007c-1.417 1.425.007 2.842.007 2.842l10.011 9.962c.012.012-.68.741-.66.761L7.52 9.513s-1.425-1.417-2.843.008.007 2.843.007 2.843l9.181 9.135c.084.083-.53.891-.425.996l-6.616-6.583s-1.425-1.417-2.843.008.007 2.843.007 2.843l10.79 10.732c1.802 1.793 3.682 2.732 5.974 3.131.467.081 1.067.101 1.311.14.773.124 1.445.423 2.34 1.014 1.15.759 2.902 1.118 3.951.07l3.577-3.576 3.302-3.302c1.049-1.05.9-1.99.157-3.15z"/>',
    "😌": '<path fill="#FFCC4D" d="M36 18c0 9.941-8.059 18-18 18S0 27.941 0 18 8.059 0 18 0s18 8.059 18 18"/><path fill="#664500" d="M28.312 15.612c-.175-.142-.426-.147-.61-.014-.012.009-1.261.902-3.702.902-2.44 0-3.69-.893-3.7-.9-.183-.137-.435-.133-.611.009-.178.142-.238.386-.146.594.06.135 1.5 3.297 4.457 3.297 2.958 0 4.397-3.162 4.457-3.297.092-.207.032-.449-.145-.591zm-12.61-.014c-.012.009-1.26.902-3.702.902-2.441 0-3.69-.893-3.7-.9-.183-.137-.434-.133-.611.009-.178.142-.238.386-.146.594.06.135 1.5 3.297 4.457 3.297 2.958 0 4.397-3.162 4.457-3.297.092-.207.032-.449-.145-.591-.176-.143-.428-.147-.61-.014zM29.001 13c-.305 0-.604-.138-.801-.4-2.592-3.456-6.961-2.628-7.004-2.62-.547.108-1.068-.243-1.177-.784-.108-.541.243-1.068.784-1.177.231-.047 5.657-1.072 8.996 3.38.332.442.242 1.069-.2 1.4-.179.136-.389.201-.598.201zM6.999 13c-.208 0-.419-.065-.599-.2-.442-.331-.531-.958-.2-1.4 3.339-4.454 8.766-3.426 8.996-3.38.542.108.893.635.784 1.177-.108.54-.634.891-1.174.785-.186-.035-4.436-.808-7.006 2.618-.196.262-.497.4-.801.4zm16.255 10.577c-.188-.111-.432-.086-.597.06-.01.008-1.013.863-4.657.863-3.641 0-4.646-.854-4.646-.854-.159-.16-.404-.19-.6-.082-.195.111-.293.339-.238.557.01.044 1.144 4.379 5.484 4.379s5.474-4.335 5.485-4.379c.053-.213-.044-.431-.231-.544z"/>',
    "😢": '<path fill="#FFCC4D" d="M36 18c0 9.941-8.059 18-18 18-9.94 0-18-8.059-18-18C0 8.06 8.06 0 18 0c9.941 0 18 8.06 18 18"/><ellipse fill="#664500" cx="11.5" cy="17" rx="2.5" ry="3.5"/><ellipse fill="#664500" cx="24.5" cy="17" rx="2.5" ry="3.5"/><path fill="#664500" d="M5.999 13.5c-.208 0-.419-.065-.599-.2-.442-.331-.531-.958-.2-1.4 3.262-4.35 7.616-4.4 7.8-4.4.552 0 1 .448 1 1 0 .551-.445.998-.996 1-.155.002-3.568.086-6.204 3.6-.196.262-.497.4-.801.4zm24.002 0c-.305 0-.604-.138-.801-.4-2.641-3.521-6.061-3.599-6.206-3.6-.55-.006-.994-.456-.991-1.005.003-.551.447-.995.997-.995.184 0 4.537.05 7.8 4.4.332.442.242 1.069-.2 1.4-.18.135-.39.2-.599.2zm-6.516 14.879C23.474 28.335 22.34 24 18 24s-5.474 4.335-5.485 4.379c-.053.213.044.431.232.544.188.112.433.086.596-.06C13.352 28.855 14.356 28 18 28c3.59 0 4.617.83 4.656.863.095.09.219.137.344.137.084 0 .169-.021.246-.064.196-.112.294-.339.239-.557z"/><path fill="#5DADEC" d="M16 31c0 2.762-2.238 5-5 5s-5-2.238-5-5 4-10 5-10 5 7.238 5 10z"/>',
    "😠": '<path fill="#FFCC4D" d="M36 18c0 9.941-8.059 18-18 18-9.94 0-18-8.059-18-18C0 8.06 8.06 0 18 0c9.941 0 18 8.06 18 18"/><path fill="#664500" d="M25.485 29.879C25.44 29.7 24.317 25.5 18 25.5c-6.318 0-7.44 4.2-7.485 4.379-.055.217.043.442.237.554.195.109.439.079.6-.077.019-.019 1.954-1.856 6.648-1.856s6.63 1.837 6.648 1.855c.096.095.224.145.352.145.084 0 .169-.021.246-.064.196-.112.294-.339.239-.557zm-9.778-12.586C12.452 14.038 7.221 14 7 14c-.552 0-.999.447-.999.998-.001.552.446 1 .998 1.002.029 0 1.925.022 3.983.737-.593.64-.982 1.634-.982 2.763 0 1.934 1.119 3.5 2.5 3.5s2.5-1.566 2.5-3.5c0-.174-.019-.34-.037-.507.013 0 .025.007.037.007.256 0 .512-.098.707-.293.391-.391.391-1.023 0-1.414zM29 14c-.221 0-5.451.038-8.707 3.293-.391.391-.391 1.023 0 1.414.195.195.451.293.707.293.013 0 .024-.007.036-.007-.016.167-.036.333-.036.507 0 1.934 1.119 3.5 2.5 3.5s2.5-1.566 2.5-3.5c0-1.129-.389-2.123-.982-2.763 2.058-.715 3.954-.737 3.984-.737.551-.002.998-.45.997-1.002-.001-.551-.447-.998-.999-.998z"/>',
    "👋": '<path fill="#EF9645" d="M4.861 9.147c.94-.657 2.357-.531 3.201.166l-.968-1.407c-.779-1.111-.5-2.313.612-3.093 1.112-.777 4.263 1.312 4.263 1.312-.786-1.122-.639-2.544.483-3.331 1.122-.784 2.67-.513 3.456.611l10.42 14.72L25 31l-11.083-4.042L4.25 12.625c-.793-1.129-.519-2.686.611-3.478z"/><path fill="#FFDC5D" d="M2.695 17.336s-1.132-1.65.519-2.781c1.649-1.131 2.78.518 2.78.518l5.251 7.658c.181-.302.379-.6.6-.894L4.557 11.21s-1.131-1.649.519-2.78c1.649-1.131 2.78.518 2.78.518l6.855 9.997c.255-.208.516-.417.785-.622L7.549 6.732s-1.131-1.649.519-2.78c1.649-1.131 2.78.518 2.78.518l7.947 11.589c.292-.179.581-.334.871-.498L12.238 4.729s-1.131-1.649.518-2.78c1.649-1.131 2.78.518 2.78.518l7.854 11.454 1.194 1.742c-4.948 3.394-5.419 9.779-2.592 13.902.565.825 1.39.26 1.39.26-3.393-4.949-2.357-10.51 2.592-13.903L24.515 8.62s-.545-1.924 1.378-2.47c1.924-.545 2.47 1.379 2.47 1.379l1.685 5.004c.668 1.984 1.379 3.961 2.32 5.831 2.657 5.28 1.07 11.842-3.94 15.279-5.465 3.747-12.936 2.354-16.684-3.11L2.695 17.336z"/><g fill="#5DADEC"><path d="M12 32.042C8 32.042 3.958 28 3.958 24c0-.553-.405-1-.958-1s-1.042.447-1.042 1C1.958 30 6 34.042 12 34.042c.553 0 1-.489 1-1.042s-.447-.958-1-.958z"/><path d="M7 34c-3 0-5-2-5-5 0-.553-.447-1-1-1s-1 .447-1 1c0 4 3 7 7 7 .553 0 1-.447 1-1s-.447-1-1-1zM24 2c-.552 0-1 .448-1 1s.448 1 1 1c4 0 8 3.589 8 8 0 .552.448 1 1 1s1-.448 1-1c0-5.514-4-10-10-10z"/><path d="M29 .042c-.552 0-1 .406-1 .958s.448 1.042 1 1.042c3 0 4.958 2.225 4.958 4.958 0 .552.489 1 1.042 1s.958-.448.958-1C35.958 3.163 33 .042 29 .042z"/></g>',
    "✋": '<path fill="#EF9645" d="M20.5 2.965c-1.381 0-2.5 1.119-2.5 2.5v.005L15.5.465c-1.381 0-2.5 1.119-2.5 2.5V4.25l-2.5-1.535c-1.381 0-2.5 1.119-2.5 2.5V8.75L7 18h13.542L20.5 2.965z"/><path fill="#FFDC5D" d="M31.375 16.219c-1.381-.611-3.354.208-4.75 2.188-.917 1.3-1.187 3.151-2.391 3.344-.46.073-1.234-.313-1.234-1.397V4.5s0-2-2-2-2 2-2 2v11.633c0-.029-1-.064-1-.082V2s0-2-2-2-2 2-2 2v14.053c0 .017-1 .041-1 .069V4.25s0-2-2-2-2 2-2 2v12.638c0 .118-1 .251-1 .398V8.75s0-2-2-2-2 2-2 2V24c0 6.627 5.373 12 12 12 4.775 0 8.06-2.598 9.896-5.292 1.557-2.285 2.009-4.658 2.104-5.375 0 0 .123-1.479 1.156-2.865 1.469-1.969 2.5-3.156 3.125-3.866.317-.358.625-1.706-.906-2.383z"/><path fill="#EF9645" d="M23.439 21.471c-.297-.266-.372-.552-.417-.808-1.892.259-4.457.789-6.427 2.715-2.556 2.499-2.992 5.2-2.971 7.007.017 1.457.812 2.147 1.045-.012.292-2.706 2.254-8.063 8.784-8.58.028-.002.387-.024.591-.035 0 0-.352-.06-.605-.287z"/>',
    "🤝": '<path fill="#EF9645" d="M16.428 30.331a2.31 2.31 0 0 0 3.217-.568.798.798 0 0 0-.197-1.114l-1.85-1.949 4.222 2.955a1.497 1.497 0 0 0 2.089-.369 1.5 1.5 0 0 0-.369-2.089l-3.596-3.305 5.375 3.763a1.497 1.497 0 0 0 2.089-.369 1.5 1.5 0 0 0-.369-2.089l-4.766-4.073 5.864 4.105a1.497 1.497 0 0 0 2.089-.369 1.5 1.5 0 0 0-.369-2.089L4.733 11.194l-3.467 5.521c-.389.6-.283 1.413.276 1.891l7.786 6.671c.355.304.724.591 1.107.859l5.993 4.195z"/><path fill="#FFDC5D" d="M29.802 21.752 18.5 13.601l-.059-.08.053-.08.053-.053.854.469c.958.62 3.147 1.536 4.806 1.536 1.135 0 1.815-.425 2.018-1.257a1.409 1.409 0 0 0-1.152-1.622 6.788 6.788 0 0 1-2.801-1.091l-.555-.373c-.624-.421-1.331-.898-1.853-1.206-.65-.394-1.357-.585-2.163-.585-1.196 0-2.411.422-3.585.83l-1.266.436a5.18 5.18 0 0 1-1.696.271c-1.544 0-3.055-.586-4.516-1.152l-.147-.058a1.389 1.389 0 0 0-1.674.56L1.35 15.669a1.357 1.357 0 0 0 .257 1.761l7.785 6.672c.352.301.722.588 1.1.852l6.165 4.316a2 2 0 0 0 2.786-.491.803.803 0 0 0-.196-1.115l-1.833-1.283a.424.424 0 0 1-.082-.618.422.422 0 0 1 .567-.075l3.979 2.785a1.4 1.4 0 0 0 1.606-2.294l-3.724-2.606a.424.424 0 0 1-.082-.618.423.423 0 0 1 .567-.075l5.132 3.593a1.4 1.4 0 0 0 1.606-2.294l-4.868-3.407a.42.42 0 0 1-.081-.618.377.377 0 0 1 .506-.066l5.656 3.959a1.4 1.4 0 0 0 1.606-2.295z"/><path d="M16.536 27.929c-.07.267-.207.498-.389.681l-1.004.996a1.494 1.494 0 0 1-1.437.396 1.5 1.5 0 0 1-.683-2.512l1.004-.996a1.494 1.494 0 0 1 1.437-.396 1.502 1.502 0 0 1 1.072 1.831zM5.992 23.008l1.503-1.497a1.5 1.5 0 0 0-.444-2.429 1.495 1.495 0 0 0-1.674.31l-1.503 1.497a1.5 1.5 0 0 0 .445 2.429 1.496 1.496 0 0 0 1.673-.31zm5.204.052a1.5 1.5 0 1 0-2.122-2.118L6.072 23.94a1.5 1.5 0 1 0 2.122 2.118l3.002-2.998zm2.25 3a1.5 1.5 0 0 0-.945-2.555 1.489 1.489 0 0 0-1.173.44L9.323 25.94a1.5 1.5 0 0 0 .945 2.556c.455.036.874-.141 1.173-.44l2.005-1.996zm16.555-4.137.627-.542-6.913-10.85-12.27 1.985a1.507 1.507 0 0 0-1.235 1.737c.658 2.695 6.003.693 8.355-.601l11.436 8.271z" fill="#EF9645"/><path d="M16.536 26.929c-.07.267-.207.498-.389.681l-1.004.996a1.494 1.494 0 0 1-1.437.396 1.5 1.5 0 0 1-.683-2.512l1.004-.996a1.494 1.494 0 0 1 1.437-.396 1.502 1.502 0 0 1 1.072 1.831zM5.992 22.008l1.503-1.497a1.5 1.5 0 0 0-.444-2.429 1.497 1.497 0 0 0-1.674.31l-1.503 1.497a1.5 1.5 0 0 0 .445 2.429 1.496 1.496 0 0 0 1.673-.31zm5.204.052a1.5 1.5 0 1 0-2.122-2.118L6.072 22.94a1.5 1.5 0 1 0 2.122 2.118l3.002-2.998zm2.25 3a1.5 1.5 0 0 0-.945-2.555 1.489 1.489 0 0 0-1.173.44L9.323 24.94a1.5 1.5 0 0 0 .945 2.556c.455.036.874-.141 1.173-.44l2.005-1.996zm21.557-7.456a1.45 1.45 0 0 0 .269-1.885l-.003-.005-3.467-6.521a1.488 1.488 0 0 0-1.794-.6c-1.992.771-4.174 1.657-6.292.937l-1.098-.377c-1.948-.675-4.066-1.466-6-.294-.695.409-1.738 1.133-2.411 1.58a6.873 6.873 0 0 1-2.762 1.076 1.502 1.502 0 0 0-1.235 1.737c.613 2.512 5.3.908 7.838-.369a.968.968 0 0 1 1.002.081l11.584 8.416 4.369-3.776z" fill="#FFCC4D"/>',
    "🧒": '<path fill="#FFAC33" d="M17.119 5.604c-7.604 0-11.421 4.937-12.313 8.588-.653 2.673.337 5.794.639 9.208.267 3.03 2.033 5.574 3.843 6.089 2.603 3.284 5.37 3.143 10.017 3.143 9.073 0 12.472-6.782 12.472-14.579-.001-5.96-4.203-12.449-14.658-12.449z"/><path fill="#FFDC5D" d="M28.259 18.69c-.878-1.216-2.002-2.194-4.466-2.541.924.423 1.809 1.886 1.925 2.695.116.809.231 1.463-.5.655-2.931-3.239-6.122-1.964-9.284-3.942-2.209-1.382-2.882-2.911-2.882-2.911s-.269 2.04-3.619 4.12c-.971.603-2.129 1.945-2.772 3.927-.463 1.424-.411 2.307-.297 3.31C7.546 30.393 11.887 34 18 34c6.107 0 10.442-2.887 11.628-9.573.022-.288.045-.576.045-.869 0-2.501-.413-3.482-1.414-4.868z"/><path fill="#C1694F" d="M22.707 26.293c-.387-.387-.93-.192-1.404-.01-.474.183-1.553.717-3.303.717s-2.829-.534-3.303-.717c-.474-.183-1.017-.377-1.404.01-.391.391-.391 1.023 0 1.414C13.425 27.84 15.229 29 18 29s4.575-1.16 4.707-1.293c.391-.391.391-1.023 0-1.414zM19 25h-2c-.552 0-1-.447-1-1s.448-1 1-1h2c.553 0 1 .447 1 1s-.447 1-1 1z"/><path fill="#662113" d="M14 23c-.552 0-1-.447-1-1v-1c0-.552.448-1 1-1s1 .448 1 1v1c0 .553-.448 1-1 1zm8 0c-.553 0-1-.447-1-1v-1c0-.552.447-1 1-1s1 .448 1 1v1c0 .553-.447 1-1 1z"/>',
    "👩": '<path fill="#FFAC33" d="M18 3c6 0 16 3 16 16s0 16-3 16-7-3-13-3-9.915 3-13 3c-3.343 0-3-12-3-16C2 6 12 3 18 3z"/><path fill="#FFDC5D" d="M6 18.562c0-8.526 5.373-15.438 12-15.438s12 6.912 12 15.438S24.627 34 18 34 6 27.088 6 18.562z"/><path fill="#DF1F32" d="M18 30c-2.347 0-3.575-1.16-3.707-1.293-.391-.391-.391-1.023 0-1.414.387-.387 1.013-.39 1.404-.01.051.047.806.717 2.303.717 1.519 0 2.273-.69 2.305-.719.398-.373 1.027-.362 1.408.029.379.393.38 1.011-.006 1.397C21.575 28.84 20.347 30 18 30z"/><path fill="#C1694F" d="M19 25h-2c-.552 0-1-.447-1-1s.448-1 1-1h2c.553 0 1 .447 1 1s-.447 1-1 1z"/><path fill="#FFAC33" d="M3.064 24c-.03-.325-.064-.647-.064-1 0-5 3 .562 3-3 0-3.563 2-4 4-6l3-3s5 3 9 3 8 2 8 6 3-2 3 3c0 .355-.033.673-.058 1h1.049C34 22.523 34 20.868 34 19 34 6 24 1 18 1S2 6 2 19c0 1.158-.028 2.986.012 5h1.052z"/><path d="M13 22c-.552 0-1-.447-1-1v-2c0-.552.448-1 1-1s1 .448 1 1v2c0 .553-.448 1-1 1zm10 0c-.553 0-1-.447-1-1v-2c0-.552.447-1 1-1s1 .448 1 1v2c0 .553-.447 1-1 1z" fill="#662113"/>',
    "📚": '<path fill="#553788" d="M15 31c0 2.209-.791 4-3 4H5c-4 0-4-14 0-14h7c2.209 0 3 1.791 3 4v6z"/><path fill="#9266CC" d="M34 33h-1V23h1c.553 0 1-.447 1-1s-.447-1-1-1H10c-4 0-4 14 0 14h24c.553 0 1-.447 1-1s-.447-1-1-1z"/><path fill="#CCD6DD" d="M34.172 33H11c-2 0-2-10 0-10h23.172c1.104 0 1.104 10 0 10z"/><path fill="#99AAB5" d="M11.5 25h23.35c-.135-1.175-.36-2-.678-2H11c-1.651 0-1.938 6.808-.863 9.188C9.745 29.229 10.199 25 11.5 25z"/><path fill="#269" d="M12 8c0 2.209-1.791 4-4 4H4C0 12 0 1 4 1h4c2.209 0 4 1.791 4 4v3z"/><path fill="#55ACEE" d="M31 10h-1V3h1c.553 0 1-.447 1-1s-.447-1-1-1H7C3 1 3 12 7 12h24c.553 0 1-.447 1-1s-.447-1-1-1z"/><path fill="#CCD6DD" d="M31.172 10H8c-2 0-2-7 0-7h23.172c1.104 0 1.104 7 0 7z"/><path fill="#99AAB5" d="M8 5h23.925c-.114-1.125-.364-2-.753-2H8C6.807 3 6.331 5.489 6.562 7.5 6.718 6.142 7.193 5 8 5z"/><path fill="#F4900C" d="M20 17c0 2.209-1.791 4-4 4H6c-4 0-4-9 0-9h10c2.209 0 4 1.791 4 4v1z"/><path fill="#FFAC33" d="M35 19h-1v-5h1c.553 0 1-.447 1-1s-.447-1-1-1H15c-4 0-4 9 0 9h20c.553 0 1-.447 1-1s-.447-1-1-1z"/><path fill="#CCD6DD" d="M35.172 19H16c-2 0-2-5 0-5h19.172c1.104 0 1.104 5 0 5z"/><path fill="#99AAB5" d="M16 16h19.984c-.065-1.062-.334-2-.812-2H16c-1.274 0-1.733 2.027-1.383 3.5.198-.839.657-1.5 1.383-1.5z"/>',
  };

  window.PPDKActivities = {
    mount,
    open: (id) => open(id),
    home,
    refresh: render,
    replay: () => {
      if (state.role !== "teacher" && touchAttempt()) say(replayText || promptText, true);
    },
    list: () =>
      catalog.map(({ id, domain, title }) => ({ id, domain: tr(domains[domain]), title: tr(title) })),
  };
  if (!mount()) document.addEventListener("DOMContentLoaded", () => mount(), { once: true });
})();
