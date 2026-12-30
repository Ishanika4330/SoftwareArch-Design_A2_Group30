// Member 5 • Kiri • local event history and acknowledged delivery.
// Load after PPDK_STATE. A POST is sent only to the configured endpoint.
(function () {
  "use strict";
  const s = (window.PPDK_STATE ||= {});
  const STORAGE_KEY = window.PPDK_STORAGE_KEY || "ppdk_learn_grow_v1";
  const active = () => String(s.learnerId ?? s.activeLearnerId ?? "demo");
  const endpoint = () => window.PPDK_SYNC_ENDPOINT || document.documentElement.dataset.attempts || "";
  const connected = () => navigator.onLine !== false && s.online !== false;
  const keyOf = (e) => String(e.learnerId ?? "unassigned");
  const number = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const id = () => window.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2);
  const valid = (e) => e && typeof e === "object" && !Array.isArray(e);
  const list = (a) => (Array.isArray(a) ? a.filter(valid) : []);
  const notify = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  const bases = new Map();
  let inFlight = null,
    loaded = false,
    warning = "",
    lastError = "",
    protectOriginal = false;
  const initial = active();
  const initialPoints = number(s.points);
  const baseFor = (learner) => bases.get(learner) ?? number(s.initialPoints?.[learner]);
  function normalize(e) {
    if (!e.id) e.id = id();
    if (e.learnerId == null) e.learnerId = active();
    return e;
  }
  function unique(events) {
    const map = new Map();
    for (const raw of events) {
      const e = normalize(raw);
      if (!map.has(e.id)) map.set(e.id, e);
    }
    return Array.from(map.values());
  }
  // Credit only one reward per attempt, even if a terminal event is replayed.
  function earned(learner) {
    const credited = new Set();
    let sum = 0;
    for (const e of s.attempts) {
      if (keyOf(e) !== learner || e.kind !== "complete" || e.passed === false || !e.reward) continue;
      const key = e.attemptId ?? e.sessionId ?? e.id;
      if (credited.has(key)) continue;
      credited.add(key);
      sum += number(e.reward.points ?? e.reward.stars);
    }
    return sum;
  }
  function balanceFor(learner = active()) {
    return baseFor(String(learner)) + earned(String(learner));
  }
  function reconcile() {
    s.attempts = unique([...list(s.attempts), ...list(s.offlineQueue)]);
    const ids = new Set(list(s.offlineQueue).map((e) => e.id));
    s.offlineQueue = s.attempts.filter((e) => !e.synced && (ids.has(e.id) || !!endpoint()));
    s.points = balanceFor();
  }
  function saveToStorage() {
    reconcile();
    if (protectOriginal) return false;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 2,
          attempts: s.attempts,
          pendingIds: s.offlineQueue.map((e) => e.id),
          bases: Object.fromEntries(bases),
          savedAt: new Date().toISOString(),
        }),
      );
      warning = "";
      return true;
    } catch {
      warning = "memory";
      return false;
    }
  }
  function loadFromStorage() {
    if (loaded) {
      s.points = balanceFor();
      return !warning;
    }
    loaded = true;
    let saved = null,
      raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        saved = JSON.parse(raw);
        if (!valid(saved) || !Array.isArray(saved.attempts)) throw Error();
      }
    } catch {
      if (raw) {
        // Preserve unreadable data before trying to write a new snapshot.
        try {
          localStorage.setItem(STORAGE_KEY + ".backup." + Date.now(), raw);
        } catch {
          protectOriginal = true;
        }
        warning = "corrupt";
      } else warning = "memory";
      saved = null;
    }
    if (saved?.bases) for (const [k, v] of Object.entries(saved.bases)) bases.set(k, number(v));
    const archived = list(saved?.attempts);
    const pending = new Set(saved?.pendingIds instanceof Array ? saved.pendingIds : []);
    // Legacy locally 'synced' flags never meant a server had acknowledged the ID.
    if (saved && saved.version !== 2)
      for (const e of [...archived, ...list(saved.offlineQueue)]) delete e.synced;
    s.attempts = unique([
      ...archived,
      ...list(s.attempts),
      ...list(saved?.offlineQueue),
      ...list(s.offlineQueue),
    ]);
    s.offlineQueue = unique([
      ...list(saved?.offlineQueue),
      ...list(s.offlineQueue),
      ...s.attempts.filter((e) => pending.has(e.id)),
    ]);
    if (!bases.has(initial)) {
      // Never attribute a legacy shared balance to one person in a multi-learner log.
      const onlyOne = s.attempts.every((e) => keyOf(e) === initial);
      const legacy = onlyOne && Number.isSafeInteger(saved?.points) ? saved.points : null;
      bases.set(
        initial,
        legacy === null
          ? number(s.initialPoints?.[initial] ?? initialPoints)
          : Math.max(0, legacy - earned(initial)),
      );
    }
    for (const [learner, n] of Object.entries(s.initialPoints || {}))
      if (!bases.has(learner)) bases.set(learner, number(n));
    reconcile();
    if (!warning) saveToStorage();
    return !warning;
  }
  function changed() {
    notify("ppdk:progress", { pending: s.offlineQueue.length, warning, lastError });
  }
  function receive(event) {
    if (!valid(event.detail)) return;
    const e = normalize(event.detail);
    // A producer may already have pushed the very same event.
    if (!s.attempts.some((a) => a.id === e.id)) s.attempts.push(e);
    if (!connected() || endpoint()) s.offlineQueue.push(e);
    saveToStorage();
    changed();
    if (connected() && endpoint()) syncOfflineQueue();
  }
  async function sendOne(e) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e),
        signal: controller.signal,
      });
      if (!response.ok) throw Error("http");
      const ack = await response.json();
      if (ack?.id !== e.id) throw Error("ack");
    } finally {
      clearTimeout(timer);
    }
  }
  function syncOfflineQueue() {
    if (inFlight) return inFlight;
    reconcile();
    if (!endpoint() || !connected() || !s.offlineQueue.length) {
      changed();
      return Promise.resolve({
        syncedCount: 0,
        pending: s.offlineQueue.length,
        reason: !endpoint() ? "local" : !connected() ? "offline" : "empty",
      });
    }
    // Keep one ordered sender. Failure leaves this event and all later events intact.
    lastError = "";
    inFlight = Promise.resolve()
      .then(async () => {
        let syncedCount = 0;
        while (connected() && endpoint() && s.offlineQueue.length) {
          const e = s.offlineQueue[0];
          try {
            await sendOne(e);
          } catch (err) {
            lastError = err.message === "ack" ? "ack" : "send";
            break;
          }
          e.synced = true;
          e.syncedAt = new Date().toISOString();
          s.offlineQueue = s.offlineQueue.filter((q) => q.id !== e.id);
          saveToStorage();
          syncedCount++;
        }
        return { syncedCount, pending: s.offlineQueue.length, reason: lastError || "ok" };
      })
      .finally(() => {
        inFlight = null;
        changed();
      });
    inFlight.then((result) => notify("ppdk:synced", result));
    changed();
    return inFlight;
  }
  // A duplicate is safe to remove by ID. No age-based expiry of unsent data.
  function cleanupStorage() {
    const before = s.offlineQueue.length;
    saveToStorage();
    changed();
    return { removedQueue: before - s.offlineQueue.length, remainingQueue: s.offlineQueue.length };
  }
  function selectLearner(learner) {
    s.learnerId = learner;
    s.points = balanceFor(learner);
    changed();
    return s.points;
  }
  function network(online) {
    s.online = online && navigator.onLine !== false;
    changed();
    if (s.online) syncOfflineQueue();
  }
  window.PPDK_STORAGE = {
    STORAGE_KEY,
    saveToStorage,
    loadFromStorage,
    syncOfflineQueue,
    cleanupStorage,
    balanceFor,
    selectLearner,
    connected,
    endpoint,
    setOnline: network,
    get busy() {
      return !!inFlight;
    },
    get warning() {
      return warning;
    },
    get lastError() {
      return lastError;
    },
  };
  s.online = s.online !== false && navigator.onLine !== false;
  loadFromStorage();
  window.addEventListener("ppdk:attempt", receive);
  window.addEventListener("ppdk:learner", (e) => selectLearner(e.detail?.learnerId ?? e.detail ?? active()));
  window.addEventListener("offline", () => network(false));
  window.addEventListener("online", () => network(true));
  setInterval(() => {
    if (s.offlineQueue.length && connected() && endpoint() && !inFlight) syncOfflineQueue();
  }, 12000);
  if (endpoint() && connected() && s.offlineQueue.length) syncOfflineQueue();
})();
