(function () {
  const LEARNING_KEY = "hc_learning_completed";
  const SAVED_CAMPS_KEY = "hc_saved_camps";

  async function syncProgressToServer(patch) {
    try {
      await fetch("/api/user/progress", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(patch),
      });
    } catch {
      // Offline or unauthenticated; localStorage remains active
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    // Load server-saved user progress if signed in
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayKey = `hc_hygiene_${todayIso}`;
    let serverProgress = null;

    try {
      const res = await fetch("/api/user/progress");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.progress) {
          serverProgress = data.progress;
          if (Array.isArray(serverProgress.learningCompleted) && serverProgress.learningCompleted.length) {
            const localSet = new Set(JSON.parse(localStorage.getItem(LEARNING_KEY) || "[]"));
            serverProgress.learningCompleted.forEach((id) => localSet.add(id));
            localStorage.setItem(LEARNING_KEY, JSON.stringify([...localSet]));
          }
          if (Array.isArray(serverProgress.savedCamps) && serverProgress.savedCamps.length) {
            const localCamps = new Set(JSON.parse(localStorage.getItem(SAVED_CAMPS_KEY) || "[]"));
            serverProgress.savedCamps.forEach((id) => localCamps.add(id));
            localStorage.setItem(SAVED_CAMPS_KEY, JSON.stringify([...localCamps]));
          }
          if (serverProgress.hygieneDaily && Array.isArray(serverProgress.hygieneDaily[todayIso])) {
            const localHyg = new Set(JSON.parse(localStorage.getItem(todayKey) || "[]"));
            serverProgress.hygieneDaily[todayIso].forEach((id) => localHyg.add(id));
            localStorage.setItem(todayKey, JSON.stringify([...localHyg]));
          }
        }
      }
    } catch {
      // Guest fallback
    }

    // 1. Home page service finder
    const serviceNavigator = document.getElementById("serviceNavigator");
    if (serviceNavigator) {
      serviceNavigator.addEventListener("submit", (e) => {
        e.preventDefault();
        const goal = document.getElementById("serviceGoal")?.value;
        if (goal) {
          window.location.href = goal;
        }
      });
    }

    // 2. Health Awareness topic search & filter
    const healthSearch = document.getElementById("healthTopicSearch");
    const healthCategory = document.getElementById("healthCategoryFilter");
    const topicCountEl = document.querySelector("[data-topic-count]");
    const healthTopics = Array.from(document.querySelectorAll(".health-topic, [data-topic-category]"));

    function filterHealthTopics() {
      if (!healthTopics.length) return;
      const q = (healthSearch?.value || "").trim().toLowerCase();
      const cat = healthCategory?.value || "all";
      let visible = 0;

      healthTopics.forEach((card) => {
        const cardCat = card.getAttribute("data-topic-category") || "all";
        const text = card.textContent.toLowerCase();
        const matchCat = cat === "all" || cardCat === cat;
        const matchText = !q || text.includes(q);
        const show = matchCat && matchText;
        card.hidden = !show;
        card.style.display = show ? "" : "none";
        if (show) visible += 1;
      });

      if (topicCountEl) {
        topicCountEl.textContent = `Showing ${visible} of ${healthTopics.length} health topics.`;
      }
    }

    if (healthSearch) healthSearch.addEventListener("input", filterHealthTopics);
    if (healthCategory) healthCategory.addEventListener("change", filterHealthTopics);

    // 3. Learning Centre progress & filtering
    const learningSearch = document.getElementById("learningSearch");
    const learningCategory = document.getElementById("learningCategory");
    const learningFilterStatus = document.getElementById("learningFilterStatus");
    const learningCards = Array.from(document.querySelectorAll(".learning-card"));
    const learningCheckboxes = Array.from(document.querySelectorAll("[data-learning-complete]"));
    const learningProgressText = document.getElementById("learningProgressText");
    const resetLearningBtn = document.getElementById("resetLearningProgress");

    function loadLearningSet() {
      try {
        return new Set(JSON.parse(localStorage.getItem(LEARNING_KEY) || "[]"));
      } catch {
        return new Set();
      }
    }

    function updateLearningProgress() {
      if (!learningCheckboxes.length) return;
      const doneSet = loadLearningSet();
      learningCheckboxes.forEach((cb) => {
        const id = cb.getAttribute("data-learning-complete");
        cb.checked = doneSet.has(id);
      });
      if (learningProgressText) {
        learningProgressText.textContent = `${doneSet.size} of ${learningCheckboxes.length} lessons marked as learned`;
      }
    }

    learningCheckboxes.forEach((cb) => {
      cb.addEventListener("change", () => {
        const doneSet = loadLearningSet();
        const id = cb.getAttribute("data-learning-complete");
        if (cb.checked) doneSet.add(id);
        else doneSet.delete(id);
        const arr = [...doneSet];
        localStorage.setItem(LEARNING_KEY, JSON.stringify(arr));
        updateLearningProgress();
        syncProgressToServer({ learningCompleted: arr });
      });
    });

    if (resetLearningBtn) {
      resetLearningBtn.addEventListener("click", () => {
        localStorage.removeItem(LEARNING_KEY);
        updateLearningProgress();
        syncProgressToServer({ learningCompleted: [] });
      });
    }

    function filterLearningCards() {
      if (!learningCards.length) return;
      const q = (learningSearch?.value || "").trim().toLowerCase();
      const cat = learningCategory?.value || "all";
      let visible = 0;

      learningCards.forEach((card) => {
        const cardCat = card.getAttribute("data-learning-category") || "all";
        const text = card.textContent.toLowerCase();
        const show = (cat === "all" || cardCat === cat) && (!q || text.includes(q));
        card.hidden = !show;
        card.style.display = show ? "" : "none";
        if (show) visible += 1;
      });

      if (learningFilterStatus) {
        learningFilterStatus.textContent = `Showing ${visible} of ${learningCards.length} lessons.`;
      }
    }

    if (learningSearch) learningSearch.addEventListener("input", filterLearningCards);
    if (learningCategory) learningCategory.addEventListener("change", filterLearningCards);
    updateLearningProgress();

    if (window.location.hash) {
      const targetLesson = document.querySelector(window.location.hash);
      const details = targetLesson?.querySelector("details");
      if (details) details.open = true;
    }

    // 4. Hygiene Daily Checklist (Server + LocalStorage)
    const hygieneChecklist = document.getElementById("hygieneChecklist");
    if (hygieneChecklist) {
      const boxes = Array.from(hygieneChecklist.querySelectorAll('input[type="checkbox"]'));
      const progressText = hygieneChecklist.querySelector("[data-progress-text]");
      const resetBtn = hygieneChecklist.querySelector("[data-reset-checklist]");

      function syncChecklist() {
        let saved = [];
        try {
          saved = JSON.parse(localStorage.getItem(todayKey) || "[]");
        } catch {
          saved = [];
        }
        boxes.forEach((box, idx) => {
          const key = box.value || String(idx);
          box.checked = saved.includes(key);
        });
        const count = boxes.filter((b) => b.checked).length;
        if (progressText) {
          progressText.textContent = `${count} of ${boxes.length} daily habits completed today`;
        }
      }

      boxes.forEach((box, idx) => {
        box.addEventListener("change", () => {
          const active = boxes
            .map((b, i) => (b.checked ? b.value || String(i) : null))
            .filter(Boolean);
          localStorage.setItem(todayKey, JSON.stringify(active));
          syncChecklist();
          syncProgressToServer({ hygieneDaily: { [todayIso]: active } });
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          localStorage.removeItem(todayKey);
          syncChecklist();
          syncProgressToServer({ hygieneDaily: { [todayIso]: [] } });
        });
      }

      syncChecklist();
    }

    // 5. Women & Child Health quiz
    const quizForm = document.getElementById("communityTrainingQuiz");
    const quizResult = document.getElementById("trainingQuizResult");
    if (quizForm && quizResult) {
      if (serverProgress && typeof serverProgress.quizScore === "number") {
        quizResult.textContent = `Your last saved quiz score: ${serverProgress.quizScore} / 3.`;
      }
      quizForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const questions = Array.from(quizForm.querySelectorAll(".quiz-question"));
        let score = 0;
        questions.forEach((fieldset) => {
          const expected = fieldset.getAttribute("data-answer");
          const checked = fieldset.querySelector('input[type="radio"]:checked');
          if (checked && checked.value === expected) score += 1;
        });
        quizResult.textContent = `You answered ${score} of ${questions.length} questions correctly.`;
        syncProgressToServer({ quizScore: score });
      });
    }

    // 6. Medical Camps — Server-Backed Listings, Real Camp Registration & Save for Later
    const campExplorer = document.getElementById("campExplorer");
    const upcomingSection = document.getElementById("upcoming-camps");
    const campsGrid = upcomingSection?.querySelector(".services-grid");
    const campSearch = document.getElementById("campSearch");
    const campCategoryFilter = document.getElementById("campCategoryFilter");
    const campStatusEl = document.querySelector("[data-camp-status]");

    if (campCategoryFilter && !campCategoryFilter.querySelector('option[value="registered"]')) {
      const regOpt = document.createElement("option");
      regOpt.value = "registered";
      regOpt.textContent = "My registered camps";
      campCategoryFilter.appendChild(regOpt);

      const savedOpt = document.createElement("option");
      savedOpt.value = "saved";
      savedOpt.textContent = "Saved for later";
      campCategoryFilter.appendChild(savedOpt);
    }

    function getSavedCamps() {
      try {
        return new Set(JSON.parse(localStorage.getItem(SAVED_CAMPS_KEY) || "[]"));
      } catch {
        return new Set();
      }
    }

    let liveCamps = [];

    function renderCampsGrid() {
      if (!campsGrid || !liveCamps.length) return;
      campsGrid.innerHTML = "";
      const savedSet = getSavedCamps();

      liveCamps.forEach((camp) => {
        const card = document.createElement("div");
        card.className = "service-card camp-listing";
        card.setAttribute("data-camp-category", camp.category || "general");
        card.setAttribute("data-camp-id", camp.id);

        const topRow = document.createElement("div");
        topRow.className = "camp-top";

        const iconDiv = document.createElement("div");
        iconDiv.className = "service-icon";
        iconDiv.textContent = camp.icon || "🏥";

        const badgeSpan = document.createElement("span");
        badgeSpan.className = "camp-status";
        badgeSpan.textContent = `${camp.registrationsCount || 0} registered`;

        topRow.appendChild(iconDiv);
        topRow.appendChild(badgeSpan);

        const titleEl = document.createElement("h3");
        titleEl.textContent = camp.title;

        const descEl = document.createElement("p");
        descEl.textContent = camp.description;

        const dateEl = document.createElement("p");
        const dateStrong = document.createElement("strong");
        dateStrong.textContent = camp.date;
        dateEl.textContent = "🗓️ ";
        dateEl.appendChild(dateStrong);

        const locEl = document.createElement("p");
        locEl.textContent = `📍 ${camp.location}`;

        const actionsRow = document.createElement("div");
        actionsRow.className = "camp-card-actions";

        const regBtn = document.createElement("button");
        regBtn.type = "button";
        regBtn.className = camp.registered ? "secondary-btn camp-reg-active" : "primary-btn";
        regBtn.textContent = camp.registered ? "✓ Registered (Cancel)" : "Register for Camp";
        regBtn.addEventListener("click", async () => {
          regBtn.disabled = true;
          try {
            const res = await fetch("/api/camps/register", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "XMLHttpRequest",
              },
              body: JSON.stringify({ campId: camp.id }),
            });
            const data = await res.json();
            if (res.status === 401) {
              if (campStatusEl) {
                campStatusEl.textContent =
                  "Please sign in on the Login page first to register for a medical camp.";
              }
              setTimeout(() => {
                window.location.href = "login.html";
              }, 1100);
              return;
            }
            if (res.ok) {
              camp.registered = data.registered;
              camp.registrationsCount = data.registrationsCount;
              if (campStatusEl) {
                campStatusEl.textContent = data.registered
                  ? `✓ You are registered for "${camp.title}".`
                  : `Registration cancelled for "${camp.title}".`;
              }
              renderCampsGrid();
              filterCamps();
            }
          } finally {
            regBtn.disabled = false;
          }
        });

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "camp-save-button";
        saveBtn.setAttribute("data-save-camp", camp.id);
        const isSaved = savedSet.has(camp.id);
        saveBtn.setAttribute("aria-pressed", String(isSaved));
        saveBtn.textContent = isSaved ? "★ Saved" : "☆ Save for later";
        saveBtn.addEventListener("click", () => {
          const currentSaved = getSavedCamps();
          if (currentSaved.has(camp.id)) currentSaved.delete(camp.id);
          else currentSaved.add(camp.id);
          const arr = [...currentSaved];
          localStorage.setItem(SAVED_CAMPS_KEY, JSON.stringify(arr));
          syncProgressToServer({ savedCamps: arr });
          renderCampsGrid();
          filterCamps();
        });

        actionsRow.appendChild(regBtn);
        actionsRow.appendChild(saveBtn);

        card.appendChild(topRow);
        card.appendChild(titleEl);
        card.appendChild(descEl);
        card.appendChild(dateEl);
        card.appendChild(locEl);
        card.appendChild(actionsRow);
        campsGrid.appendChild(card);
      });
    }

    function filterCamps() {
      if (!campsGrid) return;
      const cards = Array.from(campsGrid.querySelectorAll(".camp-listing"));
      if (!cards.length) return;
      const q = (campSearch?.value || "").trim().toLowerCase();
      const cat = campCategoryFilter?.value || "all";
      const saved = getSavedCamps();
      let visible = 0;

      cards.forEach((card) => {
        const cardCat = card.getAttribute("data-camp-category") || "all";
        const campId = card.getAttribute("data-camp-id") || "";
        const campObj = liveCamps.find((c) => c.id === campId);
        const text = card.textContent.toLowerCase();

        let matchCat = true;
        if (cat === "saved") {
          matchCat = saved.has(campId);
        } else if (cat === "registered") {
          matchCat = Boolean(campObj?.registered);
        } else if (cat !== "all") {
          matchCat = cardCat === cat;
        }

        const matchText = !q || text.includes(q);
        const show = matchCat && matchText;
        card.hidden = !show;
        card.style.display = show ? "" : "none";
        if (show) visible += 1;
      });

      if (campStatusEl && !campStatusEl.textContent.startsWith("✓")) {
        campStatusEl.textContent = `Showing ${visible} of ${cards.length} medical camps.`;
      }
    }

    if (campExplorer && campsGrid) {
      try {
        const res = await fetch("/api/camps");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.camps) && data.camps.length) {
            liveCamps = data.camps;
            renderCampsGrid();
            filterCamps();
          }
        }
      } catch {
        // Keep static cards if offline
      }
    }

    if (campSearch) campSearch.addEventListener("input", filterCamps);
    if (campCategoryFilter) campCategoryFilter.addEventListener("change", filterCamps);
  });
})();
