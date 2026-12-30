// Kiri • teacher-only progress, offline status and media checks.
(function () {
  "use strict";
  const state = (window.PPDK_STATE ||= {});
  const store = () => window.PPDK_STORAGE;
  const ms = () => /^(bm|ms|malay)/i.test(state.language || state.lang || state.settings?.language || "en");
  const t = (pair) => pair.split("|")[Number(ms())] || pair.split("|")[0];
  const safe = (x) =>
    String(x ?? "—").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  let root,
    learner = "",
    filter = "all",
    limit = 25,
    media = null;
  const types = {
    complete: "Completed|Selesai",
    retry: "Retry|Cuba lagi",
    timeout: "Timed out|Tamat masa",
    aac: "AAC request|Permintaan AAC",
    calm: "Calm break|Rehat tenang",
    feeling: "Feeling|Perasaan",
  };
  const names = {
    sounds: "Beginning Sounds|Bunyi Awal",
    labels: "Daily Labels|Label Harian",
    count: "Snack Counting|Kira Snek",
    shop: "Snack Shop|Kedai Snek",
    switch: "On & Off|Hidup & Padam",
    patterns: "Pattern Builder|Bina Corak",
    aac: "My Needs|Keperluan Saya",
    sentence: "Build a Sentence|Bina Ayat",
    feelings: "How I Feel|Perasaan Saya",
    turns: "Taking Turns|Bergilir-gilir",
  };
  const emotions = { happy: "Happy|Gembira", sad: "Sad|Sedih", angry: "Angry|Marah", calm: "Calm|Tenang" };
  const lookup = (map, id, fallback) => (Object.hasOwn(map, id) ? t(map[id]) : String(id ?? fallback));
  const paths = {
    done: "M4 12l5 5L20 6",
    percent: "M5 19L19 5M10 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0M20 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
    star: "M12 2l3.1 6.4 7 .9-5 5 1.1 7L12 18l-6.2 3.3 1.1-7-5-5 7-.9Z",
    chat: "M4 18Q2 16 2 11Q2 3 12 3Q22 3 22 11Q22 19 11 19L4 22Z M8 11h.1M12 11h.1M16 11h.1",
    sync: "M20 9a8 8 0 0 0-14-3L3 9M3 4v5h5M4 15a8 8 0 0 0 14 3l3-3m0 5v-5h-5",
    cloud: "M6 18a5 5 0 1 1 1-10a7 7 0 0 1 13 3a4 4 0 0 1-2 7ZM9 13l2 2 4-4",
    export: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    image: "M3 4h18v16H3ZM3 17l6-6 5 5 3-3 4 4M17 8h.1",
  };
  const icon = (k) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
  const filters = {
    all: "All events|Semua",
    complete: "Completed|Selesai",
    retry: "Retries|Cubaan semula",
    timeout: "Timed out|Tamat masa",
    aac: "AAC",
    calm: "Calm & feelings|Rehat & emosi",
    waiting: "Pending|Menunggu",
  };
  function normalize(e) {
    const a = e.answer;
    const kind = e.kind || "unknown";
    let typeLabel = lookup(types, kind, "—"),
      detail = "";
    if (kind === "feeling") {
      const phase = a?.phase ?? e.phase;
      typeLabel =
        phase === "after"
          ? t("Feeling after|Perasaan selepas")
          : phase === "before"
            ? t("Feeling before|Perasaan sebelum")
            : t(types.feeling);
      detail = lookup(emotions, a?.value ?? e.value, "—");
    } else if (kind === "aac")
      detail = a?.message ?? a?.request ?? e.message ?? (typeof a === "string" ? a : "");
    else if (kind === "calm")
      detail = e.seconds != null ? e.seconds + " s" : t("Breathing started|Latihan nafas bermula");
    else if (kind === "complete" && e.activityId === "sentence") detail = a;
    else if (kind === "retry") detail = t("Try|Cubaan") + " " + (e.retries ?? 1);
    const timed = kind === "timeout" || e.status === "timed_out";
    const status = timed
      ? t("Incomplete|Belum selesai")
      : e.passed === true
        ? t("Passed|Lulus")
        : e.passed === false
          ? t("Needs practice|Perlu latihan")
          : kind === "complete"
            ? t("Completed|Selesai")
            : t("Recorded|Direkodkan");
    const stars = Number(e.reward?.stars ?? e.reward?.points) || 0;
    const badges = Number(e.reward?.badges) || 0;
    return {
      id: e.id,
      learnerId: String(e.learnerId ?? "—"),
      activityId: e.activityId,
      kind,
      typeLabel,
      detail,
      status,
      scoreText: e.score == null ? "—" : e.score + "%",
      retries: e.retries ?? 0,
      rewardText: e.reward
        ? "+" +
          stars +
          " ★" +
          (badges ? " · " + badges + " " + t(badges === 1 ? "badge|lencana" : "badges|lencana") : "")
        : "—",
      time: e.timestamp || e.startTime || "",
      synced: e.synced === true,
      raw: e,
    };
  }
  function date(x) {
    if (!Number.isFinite(Date.parse(x))) return "—";
    return new Date(x).toLocaleString(ms() ? "ms-MY" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  const activeId = () => String(state.learnerId ?? state.activeLearnerId ?? "demo");
  function data() {
    const all = (state.attempts || []).filter(Boolean).map(normalize);
    const ids = [
      ...new Set([activeId(), ...Object.keys(state.initialPoints || {}), ...all.map((e) => e.learnerId)]),
    ];
    if (!ids.includes(learner)) learner = activeId();
    const rows = all.filter((e) => e.learnerId === learner).reverse();
    const pending = new Set((state.offlineQueue || []).map((e) => e.id));
    const shown = rows.filter(
      (r) =>
        filter === "all" ||
        filter === r.kind ||
        (filter === "calm" && r.kind === "feeling") ||
        (filter === "waiting" && pending.has(r.id)),
    );
    const terminal = new Map();
    for (const r of rows)
      if (["complete", "timeout"].includes(r.kind)) {
        const key = r.raw.attemptId ?? r.raw.sessionId ?? r.id;
        if (!terminal.has(key)) terminal.set(key, r);
      }
    const completed = [...terminal.values()].filter((r) => r.kind === "complete");
    const scores = completed.map((r) => r.raw.score).filter((n) => Number.isFinite(n));
    const average = scores.length ? Math.round(scores.reduce((n, m) => n + m, 0) / scores.length) + "%" : "—";
    return { ids, rows, pending, shown, completed, average };
  }
  const label = (id) => lookup(names, id, "—");
  const syncText = (r, pending) =>
    pending.has(r.id)
      ? t("Pending|Menunggu")
      : r.synced
        ? t("Synced|Disegerakkan")
        : t("On device|Pada peranti");
  function summary(k, name, x) {
    return `<div class="kp-stat kp-${k}"><i>${icon(k)}</i><div><small>${t(name)}</small><strong>${safe(x)}</strong></div></div>`;
  }
  function row(r, pending) {
    const badge =
      r.kind === "timeout" || r.raw.passed === false ? "warn" : r.raw.passed === true ? "pass" : "plain";
    return `<tr><td>${safe(date(r.time))}</td><td><b>${safe(label(r.activityId))}</b><small>${safe(r.typeLabel)}</small></td>
      <td>${r.detail ? safe(r.detail) : `<span class="kp-pill ${badge}">${safe(r.status)}</span>`}</td>
      <td>${safe(r.scoreText)}</td><td>${safe(r.retries)}</td><td class="kp-reward">${safe(r.rewardText)}</td>
      <td><span class="kp-dot ${pending.has(r.id) ? "wait" : r.synced ? "sent" : ""}"></span>${syncText(r, pending)}</td></tr>`;
  }
  function mediaText() {
    if (!media)
      return t("Check image and audio availability on this page.|Semak imej dan audio pada halaman ini.");
    if (!media.total)
      return t(
        "No image or audio elements found. Inline SVG and speech are separate.|Tiada elemen imej atau audio. SVG sebaris dan suara disemak berasingan.",
      );
    return [
      t("Ready|Sedia") + " " + media.ready,
      t("Unavailable|Tidak tersedia") + " " + media.missing,
      t("Not yet verified|Belum disahkan") + " " + media.waiting,
    ].join(" · ");
  }
  function render() {
    if (!root) return;
    if (state.role !== "teacher") {
      root.replaceChildren();
      root.hidden = true;
      learner = "";
      filter = "all";
      limit = 25;
      return;
    }
    root.hidden = false;
    const S = store();
    if (!S) {
      root.textContent = t("Load storage-helpers.js first.|Muatkan storage-helpers.js dahulu.");
      return;
    }
    const focus = root.contains(document.activeElement) ? document.activeElement.id : "";
    const oldScroll = root.querySelector(".kp-table")?.scrollLeft || 0;
    const { ids, rows, pending, shown, completed, average } = data();
    const online = S.connected(),
      server = !!S.endpoint();
    const queued = rows.filter((e) => pending.has(e.id)).length;
    const status = !online
      ? t("Offline|Luar talian")
      : !server
        ? t("Device storage|Storan peranti")
        : S.busy
          ? t("Syncing…|Menyegerak…")
          : S.lastError
            ? t("Waiting to retry|Menunggu cubaan semula")
            : pending.size
              ? t("Pending sync|Menunggu penyegerakan")
              : t("Up to date|Terkini");
    const detail = !server
      ? t(
          "Local preview. Connect a server to send records.|Pratonton setempat. Sambungkan pelayan untuk menghantar rekod.",
        )
      : S.lastError
        ? t(
            "No acknowledgement. Records kept for retry.|Tiada pengesahan. Rekod disimpan untuk cubaan semula.",
          )
        : pending.size
          ? t("Waiting on this device|Menunggu pada peranti ini") + " · " + pending.size
          : t("No pending events on this device.|Tiada rekod tertunda pada peranti ini.");
    const headers = [
      "Date & time|Tarikh & masa",
      "Activity|Aktiviti",
      "Result or detail|Hasil atau butiran",
      "Score|Skor",
      "Retries|Cubaan semula",
      "Reward|Ganjaran",
      "Storage|Storan",
    ];
    root.lang = ms() ? "ms" : "en";
    root.innerHTML = `<div class="kp">
      <div class="kp-line kp-title"><div><small>${t("Teacher workspace|Ruang guru")}</small><h1>${t("Learner progress|Kemajuan murid")}</h1></div>
      <label>${t("Learner|Murid")} <select id="pp-learner">${ids.map((k) => `<option value="${safe(k)}" ${k === learner ? "selected" : ""}>${safe(k)}</option>`).join("")}</select></label></div>
      <div class="kp-stats">
      ${summary("done", "Completed|Selesai", completed.length)}
      ${summary("percent", "Average score|Purata skor", average)}
      ${summary("star", "Total stars|Jumlah bintang", S.balanceFor(learner))}
      ${summary("chat", "AAC requests|Permintaan AAC", rows.filter((r) => r.kind === "aac").length)}</div>
      ${S.warning ? `<p role="alert" class="kp-warning">${S.warning === "corrupt" ? t("Unreadable saved data. Check the backup.|Data tidak boleh dibaca. Semak sandaran.") : t("Storage unavailable. Keep this page open to retain unsaved events.|Storan tidak tersedia. Jangan tutup halaman ini.")}</p>` : ""}
      <div class="kp-line kp-sync"><i>${icon("cloud")}</i><div role="status"><b>${status}</b><small>${detail}</small></div>
        <button id="pp-sync-btn" ${!server || !online || S.busy || !pending.size ? "disabled" : ""}>${icon("sync")}${t("Sync now|Segerak sekarang")}</button></div>
      <section class="kp-log">
        <div class="kp-line"><h2>${t("Activity log|Log aktiviti")} <small>${shown.length}</small></h2>
          <button id="pp-export" ${shown.length ? "" : "disabled"}>${icon("export")}${t("Export CSV|Eksport CSV")}</button></div>
        <div class="kp-tabs">${Object.entries(filters)
          .map(
            ([k, name]) =>
              `<button id="pp-${k}" data-pp-filter="${k}" aria-pressed="${filter === k}">${t(name)}${k === "waiting" ? " (" + queued + ")" : ""}</button>`,
          )
          .join("")}</div>
        ${
          shown.length
            ? `<div class="kp-table" tabindex="0"><table><thead><tr>${headers.map((h) => "<th scope=col>" + t(h) + "</th>").join("")}</tr></thead>
        <tbody>${shown
          .slice(0, limit)
          .map((r) => row(r, pending))
          .join("")}</tbody></table></div>`
            : `<p class="kp-empty">${t("No matching events for this learner.|Tiada rekod sepadan untuk murid ini.")}</p>`
        }
        ${shown.length > limit ? `<button id="pp-more">${t("Show more|Tunjuk lagi")}</button>` : ""}
      </section>
      </div>`;
    if (focus) root.querySelector("#" + CSS.escape(focus))?.focus({ preventScroll: true });
    const table = root.querySelector(".kp-table");
    if (table) table.scrollLeft = oldScroll;
  }
  function csv() {
    const { shown, pending } = data();
    const cell = (x) =>
      '"' +
      String(x ?? "")
        .replace(/^[\s]*[=+@-]/, (v) => "'" + v)
        .replace(/"/g, '""') +
      '"';
    const lines = [
      [
        "Time",
        "Learner",
        "Activity",
        "Event",
        "Detail",
        "Status",
        "Score",
        "Retries",
        "Stars",
        "Badges",
        "Storage",
        "Attempt ID",
        "Event ID",
      ],
      ...shown.map((r) => [
        r.time,
        r.learnerId,
        label(r.activityId),
        r.typeLabel,
        r.detail,
        r.status,
        r.raw.score,
        r.retries,
        r.raw.reward?.stars,
        r.raw.reward?.badges,
        syncText(r, pending),
        r.raw.attemptId,
        r.id,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", lines.map((l) => l.map(cell).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = Object.assign(document.createElement("a"), { href: url, download: "learner-progress.csv" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  // Read current resource state without autoplay or changing the learner's controls.
  function checkAssets() {
    const nodes = [...document.querySelectorAll("img,audio")];
    const result = { total: nodes.length, ready: 0, missing: 0, waiting: 0 };
    for (const el of nodes) {
      const image = el.tagName === "IMG";
      const source =
        el.currentSrc ||
        el.getAttribute("src")?.trim() ||
        el.getAttribute("srcset") ||
        el.querySelector("source[src]")?.getAttribute("src");
      const failed = !source || (image ? el.complete && !el.naturalWidth : el.error || el.networkState === 3);
      const ready = image ? el.complete && el.naturalWidth > 0 : el.readyState >= 2;
      result[failed ? "missing" : ready ? "ready" : "waiting"]++;
      if (failed && !el.nextElementSibling?.hasAttribute("data-pp-fallback")) {
        const note = document.createElement("span");
        note.setAttribute("data-pp-fallback", "");
        note.textContent = image
          ? el.alt || t("Image unavailable|Imej tidak tersedia")
          : el.getAttribute("aria-label") || t("Audio unavailable|Audio tidak tersedia");
        el.after(note);
        el.addEventListener(image ? "load" : "canplay", () => note.remove(), { once: true });
      }
    }
    media = result;
    const status = root?.querySelector("#pp-asset-status");
    if (status) status.textContent = mediaText();
    return result;
  }
  function click(e) {
    if (state.role !== "teacher") return;
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.ppFilter) {
      filter = b.dataset.ppFilter;
      limit = 25;
      render();
    }
    if (b.id === "pp-more") {
      limit += 25;
      render();
    }
    if (b.id === "pp-export") csv();
    if (b.id === "pp-sync-btn") store().syncOfflineQueue();
    if (b.id === "pp-check-assets-btn") checkAssets();
  }
  function change(e) {
    if (state.role === "teacher" && e.target.id === "pp-learner") {
      learner = e.target.value;
      filter = "all";
      limit = 25;
      render();
    }
  }
  function mount(host = document.querySelector("#progress-view")) {
    if (!host) return false;
    if (root !== host) {
      root?.removeEventListener("click", click);
      root?.removeEventListener("change", change);
      root = host;
      root.addEventListener("click", click);
      root.addEventListener("change", change);
    }
    store()?.loadFromStorage();
    render();
    return true;
  }
  const style = document.createElement("style");
  style.textContent = `
.kp{--ink:#201e54;--muted:#545978;--edge:#e0e5f4;--accent:#5846d6;font:700 16px/1.4 Nunito,system-ui,sans-serif;color:var(--ink);display:grid;gap:19px;grid-template-columns:minmax(0,1fr)}
.kp *{box-sizing:border-box}
.kp :is(h1,h2,p){margin:0}
.kp h1{font-weight:950;font-size:clamp(1.8em,4vw,2.35em);letter-spacing:-.04em;line-height:1.2}
.kp h2{font-size:1.34em;font-weight:900;letter-spacing:-.025em}
.kp small{display:block;font-size:.87em;font-weight:700;color:var(--muted)}
.kp-line,.kp-stat,.kp button,.kp label,.kp i,.kp-tabs{display:flex;align-items:center;gap:12px}
.kp-line{flex-wrap:wrap}
.kp-title,.kp-log .kp-line{justify-content:space-between}
.kp-title small{text-transform:uppercase;letter-spacing:.09em;color:#6349c8;font-size:.76em;font-weight:900}
.kp button,.kp select{font:800 .925em Nunito,system-ui,sans-serif;min-height:44px;padding:9px 15px;cursor:pointer;background:white;border:1px solid #d7dbef;border-radius:13px;color:#383472;gap:8px}
.kp button:hover:enabled,.kp select:hover{border-color:#8276dd;background:#f5f4ff}
.kp button:disabled{opacity:.56;cursor:default}
.kp :focus-visible{outline:3px solid #5642b8;outline-offset:2px}
.kp select{min-width:160px;font-size:1.03em}
.kp-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.kp-stat,.kp-log,.kp-media,.kp-sync{background:white;border:1px solid var(--edge);border-radius:21px;box-shadow:0 4px 10px #27307406}
.kp-stat{padding:19px}
.kp i{justify-content:center;width:48px;height:48px;flex-shrink:0;border-radius:16px;background:#ebe8ff;color:var(--accent)}
.kp i svg{width:25px;height:25px}
.kp-done i{background:#dcf7ef;color:#007b6f}
.kp-star i{background:#fff0cb;color:#a95b00}
.kp-chat i{background:#e1efff;color:#286ac1}
.kp-stat strong{font-size:1.75em;font-weight:950;letter-spacing:-.035em}
.kp-line.kp-sync,.kp-line.kp-media{padding:14px 20px}
.kp-sync{background:#eef2ff;border-color:#d5dafa}
.kp-sync i{background:#fff}
.kp-sync div,.kp-media div{flex:1;min-width:168px}
.kp-log{overflow:hidden;padding:20px 0 0}
.kp-log .kp-line,.kp-tabs{padding:0 22px}
.kp-log h2 small{display:inline-block;margin-left:6px;border-radius:10px;padding:2px 9px;font-size:.68em;background:#eeecff;color:#5247bc}
.kp-tabs{margin:14px 0 17px;flex-wrap:wrap;gap:7px}
.kp-tabs button{background:#f5f6fc;color:#4a4c70;border-color:transparent;padding:7px 14px;border-radius:24px}
.kp-tabs button[aria-pressed=true]{background:var(--accent);color:#fff}
.kp-table{overflow:auto;max-height:540px}
.kp table{border-collapse:separate;border-spacing:0;width:100%;text-align:left;font-size:.93em}
.kp tr:hover{background:#fafaff}
.kp th,.kp td{padding:13px 15px;white-space:nowrap;border-top:1px solid #edf0f8}
.kp th:first-child,.kp td:first-child{padding-left:23px}
.kp th{position:sticky;top:0;background:#f4f6fd;font-size:.91em;color:var(--muted);font-weight:850}
.kp td:first-child{color:var(--muted);font-size:.92em}
.kp-pill{background:#eef1f9;color:#4a5073;border-radius:30px;font-size:.88em;font-weight:850;padding:5px 10px}
.kp-pill.warn,.kp-warning{color:#874700;background:#fff0d5}
.kp-pill.pass{background:#dbf7ed;color:#066454}
.kp-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#9283dc;margin-right:7px}
.kp-dot.wait{background:#efa72e}.kp-dot.sent{background:#10a884}
.kp-warning,.kp-empty{padding:22px}
.kp #pp-more{margin:12px auto}
@media(max-width:930px){.kp-stats{grid-template-columns:1fr 1fr}.kp-title label{flex-wrap:wrap}}
@media(max-width:560px){.kp-stats{gap:9px}.kp-stat{padding:12px;gap:9px}.kp i{height:34px;width:34px;border-radius:11px}.kp i svg{width:20px;height:20px}.kp-stat strong{font-size:1.5em}.kp-stat small{font-size:.78em}.kp-tabs,.kp-log .kp-line{padding:0 12px}.kp .kp-tabs button{font-size:.82em;padding:7px 10px}.kp-title label{justify-content:space-between;width:100%}.kp .kp-title select{max-width:68%}.kp-line.kp-sync,.kp-line.kp-media{padding:14px}}
`;
  document.head.append(style);
  window.PPDK_PROGRESS = { mount, render, normalize, checkAssets };
  window.addEventListener("ppdk:language", (event) => {
    if (typeof event.detail === "string") state.language = event.detail;
    render();
  });
  for (const key of ["ppdk:progress", "ppdk:role", "ppdk:synced"]) window.addEventListener(key, render);
  if (!mount()) document.addEventListener("DOMContentLoaded", () => mount(), { once: true });
})();
