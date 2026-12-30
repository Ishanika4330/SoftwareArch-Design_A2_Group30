/**
 * PPDK Learn & Grow — Teacher Dashboard Module (teacher-ui.js)
 * Packages: frontend/teacher (TeacherDashboardUI), learners (LearnerService)
 * Mounts into: #teacher-view
 * Uses: window.PPDK_THEME (theme.js) and window.PPDK_STATE
 */
(function () {
  const container = document.getElementById("teacher-view");
  if (!container) return;

  const T = window.PPDK_THEME || {};

  // Ensure shared global state keys exist without overwriting other modules' data
  window.PPDK_STATE = window.PPDK_STATE || {};
  const state = window.PPDK_STATE;

  state.settings = state.settings || { textSize: "lg", audioSpeed: 1 };
  state.role = state.role || "teacher";

  // Default 10 PPDK learning modules (2 per domain: literacy, numeracy, cognitive, communication, social)
  const DEFAULT_ACTIVITIES = [
    { id: "lit-1", title: "Letter Sound Match", domain: "Literacy", assigned: true, tier: "Tier 1" },
    { id: "lit-2", title: "Picture Word Builder", domain: "Literacy", assigned: true, tier: "Tier 1" },
    { id: "num-1", title: "Count the Stars", domain: "Numeracy", assigned: true, tier: "Tier 1" },
    { id: "num-2", title: "Number Order Train", domain: "Numeracy", assigned: false, tier: "Tier 2" },
    { id: "cog-1", title: "On / Off Lantern", domain: "Cognitive", assigned: true, tier: "Tier 1" },
    { id: "cog-2", title: "Shape & Color Sort", domain: "Cognitive", assigned: true, tier: "Tier 2" },
    { id: "com-1", title: "AAC Quick Check-In", domain: "Communication", assigned: true, tier: "Tier 1" },
    { id: "com-2", title: "Greeting Choices", domain: "Communication", assigned: false, tier: "Tier 1" },
    { id: "soc-1", title: "Taking Turns Story", domain: "Social", assigned: true, tier: "Tier 1" },
    { id: "soc-2", title: "Emotion Faces", domain: "Social", assigned: false, tier: "Tier 2" },
  ];

  if (!Array.isArray(state.activities) || state.activities.length === 0) {
    state.activities = DEFAULT_ACTIVITIES.map((a) => ({ ...a }));
  }

  // Default learners (age is calculated from dateOfBirth, never stored — per Assignment 1)
  if (!Array.isArray(state.learners) || state.learners.length === 0) {
    state.learners = [
      {
        learnerID: "L-101",
        fullName: "Aisyah Rahman",
        dateOfBirth: "2018-04-12",
        picturePIN: "🌟🐱",
        textSize: state.settings.textSize || "lg",
        audioSpeed: state.settings.audioSpeed || 1,
        difficultyTier: "Tier 1",
        assignedIds: ["lit-1", "lit-2", "num-1", "cog-1", "com-1", "soc-1"],
      },
      {
        learnerID: "L-102",
        fullName: "Daniel Tan",
        dateOfBirth: "2017-09-25",
        picturePIN: "🚀🐶",
        textSize: "xl",
        audioSpeed: 0.85,
        difficultyTier: "Tier 2",
        assignedIds: ["lit-1", "num-1", "num-2", "cog-2", "com-1", "soc-2"],
      },
      {
        learnerID: "L-103",
        fullName: "Harith Zulkifli",
        dateOfBirth: "2019-01-08",
        picturePIN: "🌈🐢",
        textSize: "md",
        audioSpeed: 1,
        difficultyTier: "Tier 1",
        assignedIds: ["cog-1", "com-1", "soc-1"],
      },
    ];
  }

  // Default reward rules (matches RewardRule class in Assignment 1 Figure 3)
  if (!Array.isArray(state.rewardRules) || state.rewardRules.length === 0) {
    state.rewardRules = [
      { ruleID: "R-1", minScore: 80, points: 5, badgeName: "Gold Star Explorer", active: true },
      { ruleID: "R-2", minScore: 50, points: 3, badgeName: "Keep Going Buddy", active: true },
      { ruleID: "R-3", minScore: 100, points: 10, badgeName: "Super Achiever", active: true },
    ];
  }

  let selectedLearnerId = state.learners[0].learnerID;
  let statusBanner = "Changes sync to the shared PPDK state immediately.";

  function calcAge(dob) {
    if (!dob) return "—";
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return "—";
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return `${age} yrs`;
  }

  function getSelectedLearner() {
    return state.learners.find((l) => l.learnerID === selectedLearnerId) || state.learners[0];
  }

  function getDomainBadgeClass(domain) {
    switch (domain) {
      case "Literacy":
        return "inline-flex px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-xs font-semibold";
      case "Numeracy":
        return "inline-flex px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-semibold";
      case "Cognitive":
        return "inline-flex px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-xs font-semibold";
      case "Communication":
        return "inline-flex px-3 py-1 rounded-full bg-teal-100 text-teal-900 text-xs font-semibold";
      default:
        return "inline-flex px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold";
    }
  }

  function syncGlobalSettings(learner) {
    state.settings.textSize = learner.textSize;
    state.settings.audioSpeed = Number(learner.audioSpeed);
    state.activeLearnerId = learner.learnerID;
    state.activities.forEach((act) => {
      act.assigned = learner.assignedIds.includes(act.id);
    });
  }

  function announce(msg) {
    statusBanner = msg;
    const el = document.getElementById("teacher-status-banner");
    if (el) el.textContent = msg;
  }

  function render() {
    const learner = getSelectedLearner();
    syncGlobalSettings(learner);

    const activeRulesCount = state.rewardRules.filter((r) => r.active).length;

    container.innerHTML = `
      <div class="space-y-8">
        <!-- Dashboard Header -->
        <header class="${T.card} flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div class="space-y-1.5">
            <p class="${T.sectionLabel}">Teacher Dashboard · Learners &amp; Rules</p>
            <h1 class="${T.titleText}">Manage Learners, Access &amp; Rewards</h1>
            <p class="${T.bodyText}">
              Select a learner to update accessibility settings, assigned activities, difficulty tier, and reward rules.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="${T.badgeCalm}">${state.learners.length} Learners</span>
            <span class="${T.badgeReward}">${learner.assignedIds.length} Assigned</span>
            <span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-100 text-purple-900 text-sm font-semibold">${activeRulesCount} Active Rules</span>
          </div>
        </header>

        <p id="teacher-status-banner" class="${T.statusText} px-2">${statusBanner}</p>

        <!-- 1. Learner Profile Cards -->
        <section class="space-y-3">
          <div class="flex items-baseline justify-between flex-wrap gap-2">
            <h2 class="text-xl font-bold text-indigo-950">1. Learner Profile Cards</h2>
            <span class="text-sm font-medium text-sky-700">Tap a profile to configure</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${state.learners
              .map((l) => {
                const isActive = l.learnerID === learner.learnerID;
                return `
                  <button
                    type="button"
                    data-learner-id="${l.learnerID}"
                    class="learner-card text-left ${isActive ? T.softBlueCard + " ring-2 ring-indigo-500" : T.card} flex flex-col justify-between gap-3 transition active:scale-[0.99]"
                  >
                    <div class="flex items-start justify-between gap-2 w-full">
                      <div>
                        <p class="${T.sectionLabel}">${l.learnerID}</p>
                        <h3 class="${T.cardTitle}">${l.fullName}</h3>
                      </div>
                      <span class="text-2xl" title="Picture PIN">${l.picturePIN}</span>
                    </div>
                    <div class="text-sm text-slate-600 space-y-1">
                      <p>Age: <strong class="text-slate-800">${calcAge(l.dateOfBirth)}</strong> (from DOB)</p>
                      <p>Text: <strong class="text-slate-800">${l.textSize.toUpperCase()}</strong> · Audio: <strong class="text-slate-800">${l.audioSpeed}x</strong></p>
                    </div>
                    <div class="flex flex-wrap gap-2 pt-1">
                      <span class="${T.badgeCalm}">${l.difficultyTier}</span>
                      <span class="${T.badgeReward}">${l.assignedIds.length} activities</span>
                    </div>
                  </button>
                `;
              })
              .join("")}
          </div>

          <!-- Quick Add Learner Form -->
          <form id="add-learner-form" class="${T.card} grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold uppercase tracking-wider text-purple-700 mb-1" for="new-learner-name">Full Name</label>
              <input id="new-learner-name" type="text" placeholder="e.g., Mei Ling" required
                class="w-full min-h-[52px] px-4 rounded-2xl border border-indigo-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-purple-700 mb-1" for="new-learner-dob">Date of Birth</label>
              <input id="new-learner-dob" type="date" required
                class="w-full min-h-[52px] px-4 rounded-2xl border border-indigo-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
            </div>
            <button type="submit" class="${T.btnPrimary} w-full">+ Add Learner</button>
          </form>
        </section>

        <!-- 2. Accessibility Settings & Difficulty Tier -->
        <section class="${T.softPurpleCard} space-y-5">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p class="${T.sectionLabel}">2. Accessibility &amp; Tier</p>
              <h2 class="${T.cardTitle}">Settings for ${learner.fullName}</h2>
            </div>
            <button id="test-voice-btn" type="button" class="${T.btnLavender}">🔊 Test Audio Speed</button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            <!-- textSize -->
            <div class="space-y-2">
              <label class="block ${T.promptText}" for="setting-text-size">Text Size (<code>textSize</code>)</label>
              <select id="setting-text-size"
                class="w-full min-h-[56px] px-4 rounded-2xl border border-purple-200 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400">
                <option value="md" ${learner.textSize === "md" ? "selected" : ""}>Medium (Standard)</option>
                <option value="lg" ${learner.textSize === "lg" ? "selected" : ""}>Large (Recommended)</option>
                <option value="xl" ${learner.textSize === "xl" ? "selected" : ""}>Extra Large (High Visibility)</option>
              </select>
            </div>

            <!-- audioSpeed -->
            <div class="space-y-2">
              <label class="block ${T.promptText}" for="setting-audio-speed">
                Audio Speed (<code>audioSpeed</code>): <span id="audio-speed-label" class="text-purple-800">${learner.audioSpeed}x</span>
              </label>
              <input id="setting-audio-speed" type="range" min="0.6" max="1.4" step="0.05" value="${learner.audioSpeed}"
                class="w-full accent-indigo-600 h-3 rounded-lg cursor-pointer mt-4" />
              <div class="flex justify-between text-xs text-slate-500 font-medium">
                <span>0.6x Slower</span>
                <span>1.0x Normal</span>
                <span>1.4x Faster</span>
              </div>
            </div>

            <!-- difficultyTier -->
            <div class="space-y-2">
              <label class="block ${T.promptText}" for="setting-tier">Difficulty Tier</label>
              <select id="setting-tier"
                class="w-full min-h-[56px] px-4 rounded-2xl border border-purple-200 bg-white text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400">
                <option value="Tier 1" ${learner.difficultyTier === "Tier 1" ? "selected" : ""}>Tier 1 · Guided &amp; Visual Hints</option>
                <option value="Tier 2" ${learner.difficultyTier === "Tier 2" ? "selected" : ""}>Tier 2 · Standard Support</option>
                <option value="Tier 3" ${learner.difficultyTier === "Tier 3" ? "selected" : ""}>Tier 3 · Independent Challenge</option>
              </select>
            </div>
          </div>
        </section>

        <!-- 3. Assigned Activity Toggles -->
        <section class="${T.card} space-y-4">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p class="${T.sectionLabel}">3. Activity Assignment</p>
              <h2 class="${T.cardTitle}">Assigned Activity Toggles (10 PPDK Modules)</h2>
            </div>
            <div class="flex gap-2">
              <button id="assign-all-btn" type="button" class="${T.btnGhost}">Assign All</button>
              <button id="clear-all-btn" type="button" class="${T.btnGhost}">Clear All</button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${state.activities
              .map((act) => {
                const isAssigned = learner.assignedIds.includes(act.id);
                return `
                  <label class="flex items-center justify-between gap-4 p-4 rounded-2xl border ${
                    isAssigned ? "bg-sky-50/70 border-sky-200" : "bg-slate-50/60 border-slate-200"
                  } cursor-pointer transition">
                    <div class="space-y-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="${getDomainBadgeClass(act.domain)}">${act.domain}</span>
                        <span class="text-xs font-semibold text-slate-500">${act.tier}</span>
                      </div>
                      <div class="text-base font-bold text-indigo-950">${act.title}</div>
                    </div>
                    <input
                      type="checkbox"
                      data-activity-id="${act.id}"
                      class="activity-toggle h-7 w-7 accent-indigo-600 rounded-lg cursor-pointer shrink-0"
                      ${isAssigned ? "checked" : ""}
                    />
                  </label>
                `;
              })
              .join("")}
          </div>
        </section>

        <!-- 4. Reward-Rule Controls -->
        <section class="${T.softBlueCard} space-y-5">
          <div>
            <p class="${T.sectionLabel}">4. RewardsService Configuration</p>
            <h2 class="${T.cardTitle}">Reward-Rule Controls</h2>
            <p class="${T.bodyText}">Define minimum score thresholds, points awarded, and badge names earned after each attempt.</p>
          </div>

          <div class="space-y-3">
            ${state.rewardRules
              .map(
                (rule) => `
                <div class="bg-white/95 rounded-2xl border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="${T.badgeReward}">${rule.badgeName}</span>
                      <span class="text-xs font-bold text-slate-500">${rule.ruleID}</span>
                    </div>
                    <p class="text-sm text-slate-600">
                      Min Score: <strong class="text-indigo-950">${rule.minScore}%</strong> ·
                      Award: <strong class="text-teal-800">+${rule.points} pts / stars</strong>
                    </p>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" data-toggle-rule="${rule.ruleID}" class="${rule.active ? T.btnSky : T.btnGhost}">
                      ${rule.active ? "Active" : "Paused"}
                    </button>
                    <button type="button" data-delete-rule="${rule.ruleID}" class="${T.btnGhost}" title="Remove rule">✕</button>
                  </div>
                </div>
              `
              )
              .join("")}
          </div>

          <!-- Add New Reward Rule -->
          <form id="add-rule-form" class="bg-white/90 rounded-2xl border border-sky-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-purple-700 mb-1" for="rule-min-score">Min Score (%)</label>
              <input id="rule-min-score" type="number" min="0" max="100" value="70" required
                class="w-full min-h-[52px] px-4 rounded-2xl border border-sky-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-purple-700 mb-1" for="rule-points">Points</label>
              <input id="rule-points" type="number" min="1" max="50" value="4" required
                class="w-full min-h-[52px] px-4 rounded-2xl border border-sky-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-purple-700 mb-1" for="rule-badge">Badge Name</label>
              <input id="rule-badge" type="text" placeholder="e.g., Calm Finisher" required
                class="w-full min-h-[52px] px-4 rounded-2xl border border-sky-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400" />
            </div>
            <button type="submit" class="${T.btnPrimary} w-full">+ Save Rule</button>
          </form>
        </section>
      </div>
    `;

    bindEvents(learner);
  }

  function bindEvents(learner) {
    // Select learner card
    container.querySelectorAll(".learner-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedLearnerId = btn.dataset.learnerId;
        const chosen = getSelectedLearner();
        announce(`Selected learner: ${chosen.fullName} (${chosen.difficultyTier}).`);
        render();
      });
    });

    // Add learner
    const addLearnerForm = document.getElementById("add-learner-form");
    addLearnerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("new-learner-name").value.trim();
      const dob = document.getElementById("new-learner-dob").value;
      if (!name || !dob) return;
      const newId = `L-${101 + state.learners.length}`;
      const pins = ["🦋⭐", "🐬💙", "🌻🍀", "🎨🎵"];
      state.learners.push({
        learnerID: newId,
        fullName: name,
        dateOfBirth: dob,
        picturePIN: pins[state.learners.length % pins.length],
        textSize: "lg",
        audioSpeed: 1,
        difficultyTier: "Tier 1",
        assignedIds: ["lit-1", "cog-1", "com-1"],
      });
      selectedLearnerId = newId;
      announce(`Added learner profile: ${name} (${newId}).`);
      render();
    });

    // Accessibility: textSize
    document.getElementById("setting-text-size").addEventListener("change", (e) => {
      learner.textSize = e.target.value;
      syncGlobalSettings(learner);
      announce(`Updated textSize to ${learner.textSize.toUpperCase()} for ${learner.fullName}.`);
      render();
    });

    // Accessibility: audioSpeed
    const speedSlider = document.getElementById("setting-audio-speed");
    const speedLabel = document.getElementById("audio-speed-label");
    speedSlider.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      learner.audioSpeed = val;
      speedLabel.textContent = `${val}x`;
      syncGlobalSettings(learner);
    });
    speedSlider.addEventListener("change", () => {
      announce(`Updated audioSpeed to ${learner.audioSpeed}x for ${learner.fullName}.`);
    });

    // Test Web Speech API audioSpeed
    document.getElementById("test-voice-btn").addEventListener("click", () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(
          `Hello ${learner.fullName}. This is your current audio speed.`
        );
        u.rate = Number(learner.audioSpeed) || 1;
        window.speechSynthesis.speak(u);
      } else {
        announce("Speech synthesis is not supported in this browser.");
      }
    });

    // Difficulty tier
    document.getElementById("setting-tier").addEventListener("change", (e) => {
      learner.difficultyTier = e.target.value;
      announce(`Updated difficulty tier to ${learner.difficultyTier} for ${learner.fullName}.`);
      render();
    });

    // Assigned activity toggles
    container.querySelectorAll(".activity-toggle").forEach((chk) => {
      chk.addEventListener("change", () => {
        const actId = chk.dataset.activityId;
        if (chk.checked) {
          if (!learner.assignedIds.includes(actId)) learner.assignedIds.push(actId);
        } else {
          learner.assignedIds = learner.assignedIds.filter((id) => id !== actId);
        }
        syncGlobalSettings(learner);
        announce(`Updated assigned activities for ${learner.fullName} (${learner.assignedIds.length} active).`);
        render();
      });
    });

    document.getElementById("assign-all-btn").addEventListener("click", () => {
      learner.assignedIds = state.activities.map((a) => a.id);
      syncGlobalSettings(learner);
      announce(`Assigned all ${state.activities.length} activities to ${learner.fullName}.`);
      render();
    });

    document.getElementById("clear-all-btn").addEventListener("click", () => {
      learner.assignedIds = [];
      syncGlobalSettings(learner);
      announce(`Cleared all assigned activities for ${learner.fullName}.`);
      render();
    });

    // Toggle reward rule active/paused
    container.querySelectorAll("[data-toggle-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rule = state.rewardRules.find((r) => r.ruleID === btn.dataset.toggleRule);
        if (!rule) return;
        rule.active = !rule.active;
        announce(`Rule ${rule.ruleID} (${rule.badgeName}) is now ${rule.active ? "Active" : "Paused"}.`);
        render();
      });
    });

    // Delete reward rule
    container.querySelectorAll("[data-delete-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deleteRule;
        state.rewardRules = state.rewardRules.filter((r) => r.ruleID !== id);
        announce(`Removed reward rule ${id}.`);
        render();
      });
    });

    // Add new reward rule
    document.getElementById("add-rule-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const minScore = Number(document.getElementById("rule-min-score").value);
      const points = Number(document.getElementById("rule-points").value);
      const badgeName = document.getElementById("rule-badge").value.trim();
      if (!badgeName) return;
      const newRuleId = `R-${state.rewardRules.length + 1}`;
      state.rewardRules.push({
        ruleID: newRuleId,
        minScore,
        points,
        badgeName,
        active: true,
      });
      announce(`Added reward rule ${newRuleId}: ${badgeName} (+${points} pts at ${minScore}%).`);
      render();
    });
  }

  render();
})();
