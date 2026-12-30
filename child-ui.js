/* child-ui.js - Child Learning Screen (Maanya)
   Load after theme.js. Renders into #child-view. */
(function () {
  const T = window.PPDK_THEME;
  const S = (window.PPDK_STATE = window.PPDK_STATE || {});
  const view = document.getElementById("child-view");
  if (!view || !T) return;

  const TEXT = {
    en: { title: "Let's learn", replay: "🔊 Hear again", offline: "No internet. You can keep playing.",
          prompt: "Choose an activity.", inhale: "Breathe in", exhale: "Breathe out", back: "I'm ready",
          good: "Well done!", retry: "Good try. Have another go." },
    bm: { title: "Jom belajar", replay: "🔊 Dengar lagi", offline: "Tiada internet. Boleh terus bermain.",
          prompt: "Pilih satu aktiviti.", inhale: "Tarik nafas", exhale: "Hembus nafas", back: "Saya sedia",
          good: "Syabas!", retry: "Cubaan yang baik. Cuba lagi." },
  };
  const AAC = [
    { id: "break",  icon: "🧘", en: "Break",  bm: "Rehat",  say: { en: "I need a break.", bm: "Saya mahu rehat." } },
    { id: "help",   icon: "✋", en: "Help",   bm: "Tolong", say: { en: "Please help me.", bm: "Tolong saya." } },
    { id: "water",  icon: "💧", en: "Water",  bm: "Air",    say: { en: "I want water.", bm: "Saya mahu air." } },
    { id: "repeat", icon: "🔁", en: "Repeat", bm: "Ulang",  say: { en: "Please say it again.", bm: "Tolong sebut sekali lagi." } },
  ];

  const lang = () => (String(S.lang || "en").toLowerCase() === "bm" ? "bm" : "en");
  const t = (key) => TEXT[lang()][key];
  let prompt = null; // { en, bm } set by the current activity

  const promptText = () => (prompt ? prompt[lang()] || prompt.en : t("prompt"));

  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang() === "bm" ? "ms-MY" : "en-US";
    u.rate = (S.settings && S.settings.audioSpeed) || 1;
    window.speechSynthesis.speak(u);
  }

  // Events that progress-ui.js can listen for and save
  function log(type, data) {
    window.dispatchEvent(new CustomEvent("ppdk:log", {
      detail: Object.assign({ type, time: new Date().toISOString() }, data),
    }));
  }

  const style = document.createElement("style");
  style.textContent = `
    .ppdk-dim { opacity: .35; transition: opacity .6s; }
    .ppdk-hint { outline: 6px solid #7c3aed; outline-offset: 4px; animation: ppdk-fade 1.4s ease-in-out 3; }
    @keyframes ppdk-fade { 50% { outline-color: transparent; } }
    .ppdk-breathe { animation: ppdk-breathe 8s ease-in-out infinite; }
    @keyframes ppdk-breathe { 0%,100% { transform: scale(.6); } 50% { transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { .ppdk-breathe, .ppdk-hint { animation: none; } }
  `;
  document.head.appendChild(style);

  view.innerHTML = `
    <div class="mx-auto max-w-3xl rounded-[2.5rem] border-[10px] border-indigo-950 bg-sky-50 overflow-hidden flex flex-col h-[80vh] min-h-[560px]">
      <header class="flex items-center justify-between gap-3 p-4 bg-white">
        <h1 id="child-title" class="${T.titleText}"></h1>
        <button type="button" id="child-replay" class="${T.btnSky}"></button>
      </header>
      <p id="child-offline" class="px-4 py-2 bg-purple-100 text-purple-950 font-semibold" hidden></p>
      <p id="child-prompt" class="px-4 pt-3 ${T.promptText}"></p>
      <div id="activities-root" class="flex-1 overflow-y-auto p-4"></div>
      <p id="child-feedback" role="status" class="px-4 min-h-[2.5rem] text-xl font-bold text-teal-800 text-center"></p>
      <nav id="child-aac" aria-label="Quick requests" class="grid grid-cols-4 gap-2 p-3 bg-white border-t-2 border-indigo-200">
        ${AAC.map((a) => `
          <button type="button" data-aac="${a.id}" class="min-h-[88px] rounded-2xl bg-indigo-950 text-white text-lg font-bold flex flex-col items-center justify-center active:scale-95">
            <span class="text-3xl" aria-hidden="true">${a.icon}</span><span data-label></span>
          </button>`).join("")}
      </nav>
    </div>
    <div id="calm-overlay" role="dialog" aria-modal="true" aria-label="Calm break" class="fixed inset-0 z-50 bg-indigo-950/95 flex-col items-center justify-center gap-8 hidden">
      <div class="ppdk-breathe h-56 w-56 rounded-full bg-purple-300"></div>
      <p id="calm-text" class="text-3xl font-bold text-white"></p>
      <button type="button" id="calm-close" class="${T.btnLavender}"></button>
    </div>
  `;

  const $ = (id) => document.getElementById(id);
  let calmTimer = null;
  let feedbackTimer = null;

  function openCalm() {
    if (calmTimer) return;
    let inhale = true;
    const step = () => {
      $("calm-text").textContent = t(inhale ? "inhale" : "exhale");
      inhale = !inhale;
    };
    step();
    calmTimer = setInterval(step, 4000); // matches the 8s animation
    $("calm-overlay").classList.replace("hidden", "flex");
    $("calm-close").focus();
    log("calm-break", { action: "start" });
  }

  function closeCalm() {
    if (!calmTimer) return;
    clearInterval(calmTimer);
    calmTimer = null;
    $("calm-overlay").classList.replace("flex", "hidden");
    log("calm-break", { action: "end" });
  }

  function feedback(correct, message) {
    const text = message || t(correct ? "good" : "retry");
    $("child-feedback").textContent = (correct ? "⭐ " : "💡 ") + text;
    speak(text);
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => ($("child-feedback").textContent = ""), 4000);
  }

  function refresh() {
    $("child-title").textContent = t("title");
    $("child-replay").textContent = t("replay");
    $("child-prompt").textContent = promptText();
    $("child-offline").textContent = t("offline");
    $("child-offline").hidden = S.online !== false;
    $("calm-close").textContent = t("back");
    AAC.forEach((a) => {
      view.querySelector(`[data-aac="${a.id}"] [data-label]`).textContent = a[lang()];
    });
    const size = S.settings && S.settings.textSize;
    $("child-prompt").style.fontSize = size === "xl" ? "1.75rem" : size === "lg" ? "1.4rem" : "";
  }

  $("child-replay").addEventListener("click", () => speak(promptText()));
  $("calm-close").addEventListener("click", closeCalm);
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeCalm());

  $("child-aac").addEventListener("click", (e) => {
    const button = e.target.closest("[data-aac]");
    if (!button) return;
    const item = AAC.find((a) => a.id === button.dataset.aac);
    speak(item.say[lang()]);
    log("aac", { request: item.id });
    if (item.id === "break") openCalm();
    if (item.id === "repeat") setTimeout(() => speak(promptText()), 1800);
  });

  window.addEventListener("online", () => { S.online = true; refresh(); });
  window.addEventListener("offline", () => { S.online = false; refresh(); });
  window.addEventListener("ppdk:state", refresh); // fire after changing language or settings

  // Helpers for activities-ui.js
  window.PPDKChild = {
    setPrompt(en, bm) { prompt = { en, bm }; refresh(); speak(promptText()); },
    feedback,
    hint(el) { el.classList.remove("ppdk-hint"); void el.offsetWidth; el.classList.add("ppdk-hint"); },
    dim(el, on = true) { el.classList.toggle("ppdk-dim", on); },
    speak,
    openCalm,
    refresh,
  };

  refresh();
})();
