(function () {
  const defaultTopics = {
    learning: {
      "safe-water": { title: "Safe water and clean storage", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      handwashing: { title: "Handwashing that protects everyone", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "personal-care": { title: "Daily personal hygiene habits", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "balanced-meals": { title: "Everyday balanced meals", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "daily-movement": { title: "Move more in everyday life", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "healthy-sleep": { title: "Build a steady sleep routine", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "mental-wellbeing": { title: "Care for stress and mental well-being", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "oral-care": { title: "Care for teeth, gums, and mouth", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "menstrual-health": { title: "Menstrual hygiene with comfort and dignity", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "food-safety": { title: "Five keys to safer food", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "clean-surroundings": { title: "Keep water and surroundings clean", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "pregnancy-care": { title: "Pregnancy check-ups and warning signs", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "child-nutrition": { title: "Child nutrition and growth checks", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "get-help": { title: "Know when and how to get help", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
    },
    hygiene: {
      "hand-hygiene": { title: "Hand Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "personal-hygiene": { title: "Personal Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "oral-hygiene": { title: "Oral Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "menstrual-hygiene": { title: "Menstrual Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "food-hygiene": { title: "Food Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
      "environmental-hygiene": { title: "Environmental Hygiene", summary: "", related: "", steps: [], source: "", videos: { en: "", mr: "", hi: "" } },
    },
  };

  document.addEventListener("DOMContentLoaded", async () => {
    const loginPanel = document.getElementById("adminLoginPanel");
    const authHeading = document.getElementById("adminAuthHeading");
    const authDesc = document.getElementById("adminAuthDesc");
    const bootstrapForm = document.getElementById("adminBootstrapForm");
    const loginForm = document.getElementById("adminLoginForm");
    const loginMsg = document.getElementById("adminLoginMessage");
    const editorPanel = document.getElementById("adminEditor");
    const logoutBtn = document.getElementById("adminLogout");

    const collectionSelect = document.getElementById("adminCollection");
    const itemSelect = document.getElementById("adminItem");
    const saveBtn = document.getElementById("adminSave");
    const saveMsg = document.getElementById("adminSaveMessage");

    const editTitle = document.getElementById("editTitle");
    const editSummary = document.getElementById("editSummary");
    const editRelated = document.getElementById("editRelated");
    const editSteps = document.getElementById("editSteps");
    const editSource = document.getElementById("editSource");
    const editVideoEn = document.getElementById("editVideoEn");
    const editVideoMr = document.getElementById("editVideoMr");
    const editVideoHi = document.getElementById("editVideoHi");

    const adminCampForm = document.getElementById("adminCampForm");
    const adminCampMessage = document.getElementById("adminCampMessage");
    const adminCampsList = document.getElementById("adminCampsList");
    const adminDoctorsList = document.getElementById("adminDoctorsList");

    let adminToken = "";
    let store = structuredClone(defaultTopics);

    function authHeaders(includeJson = true) {
      const headers = { "X-Requested-With": "XMLHttpRequest" };
      if (includeJson) headers["Content-Type"] = "application/json";
      if (adminToken) headers["Authorization"] = `Bearer ${adminToken}`;
      return headers;
    }

    async function loadServerContent() {
      try {
        const res = await fetch("/api/content");
        if (!res.ok) return;
        const data = await res.json();
        if (data?.content) {
          for (const group of ["learning", "hygiene"]) {
            if (data.content[group]) {
              for (const [k, v] of Object.entries(data.content[group])) {
                store[group][k] = { ...store[group][k], ...v };
              }
            }
          }
        }
      } catch {
        // Use defaults
      }
    }

    function populateItems() {
      const col = collectionSelect.value;
      const items = store[col] || {};
      itemSelect.innerHTML = "";
      for (const [id, item] of Object.entries(items)) {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = item.title || id;
        itemSelect.appendChild(opt);
      }
      loadSelectedItem();
    }

    function loadSelectedItem() {
      const col = collectionSelect.value;
      const id = itemSelect.value;
      const item = store[col]?.[id];
      if (!item) return;
      editTitle.value = item.title || "";
      editSummary.value = item.summary || "";
      editRelated.value = item.related || "";
      editSteps.value = Array.isArray(item.steps) ? item.steps.join("\n") : "";
      editSource.value = item.source || "";
      editVideoEn.value = item.videos?.en || "";
      editVideoMr.value = item.videos?.mr || "";
      editVideoHi.value = item.videos?.hi || "";
    }

    function syncCurrentFieldsToStore() {
      const col = collectionSelect.value;
      const id = itemSelect.value;
      if (!store[col]?.[id]) return;
      store[col][id] = {
        title: editTitle.value.trim(),
        summary: editSummary.value.trim(),
        related: editRelated.value.trim(),
        steps: editSteps.value
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        source: editSource.value.trim(),
        videos: {
          en: editVideoEn.value.trim(),
          mr: editVideoMr.value.trim(),
          hi: editVideoHi.value.trim(),
        },
      };
    }

    async function loadDashboardData() {
      try {
        const res = await fetch("/api/admin/dashboard", {
          headers: authHeaders(false),
        });
        if (!res.ok) return;
        const data = await res.json();
        renderAdminCamps(data.camps || [], data.registrations || []);
        renderAdminDoctors(data.doctors || []);
      } catch {
        // Ignore error
      }
    }

    function renderAdminCamps(camps, registrations) {
      if (!adminCampsList) return;
      adminCampsList.innerHTML = "";
      if (!camps.length) {
        const empty = document.createElement("p");
        empty.textContent = "No medical camps listed yet.";
        adminCampsList.appendChild(empty);
        return;
      }

      camps.forEach((camp) => {
        const campRegs = registrations.filter((r) => r.campId === camp.id);
        const item = document.createElement("div");
        item.className = "admin-item-row";

        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = `${camp.icon || "🏥"} ${camp.title}`;
        const meta = document.createElement("p");
        meta.textContent = `${camp.date} · ${camp.location} (${camp.category}) — ${campRegs.length} attendee(s) registered`;
        info.appendChild(title);
        info.appendChild(meta);

        if (campRegs.length > 0) {
          const regList = document.createElement("small");
          regList.textContent =
            "Registered: " + campRegs.map((r) => `${r.userName} (${r.userMobile})`).join(", ");
          info.appendChild(regList);
        }

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "admin-quiet-button";
        delBtn.textContent = "Remove";
        delBtn.addEventListener("click", async () => {
          const res = await fetch("/api/admin/camps", {
            method: "DELETE",
            headers: authHeaders(),
            body: JSON.stringify({ id: camp.id }),
          });
          if (res.ok) loadDashboardData();
        });

        item.appendChild(info);
        item.appendChild(delBtn);
        adminCampsList.appendChild(item);
      });
    }

    function renderAdminDoctors(doctors) {
      if (!adminDoctorsList) return;
      adminDoctorsList.innerHTML = "";
      if (!doctors.length) {
        const empty = document.createElement("p");
        empty.textContent = "No doctor registrations submitted yet. Register a doctor on doctor-signup.html to review them here.";
        adminDoctorsList.appendChild(empty);
        return;
      }

      doctors.forEach((doc) => {
        const row = document.createElement("div");
        row.className = "admin-item-row";

        const info = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = `Dr. ${doc.fullName} (${doc.degree} · ${doc.specialization})`;
        const details = document.createElement("p");
        details.textContent = `Mobile: ${doc.mobile} · Reg No: ${doc.registrationNumber} · Document: ${doc.certificateName || "Provided"}`;
        const status = document.createElement("small");
        status.textContent = doc.verified ? "Status: ✓ Verified Doctor" : "Status: Pending Verification";
        info.appendChild(name);
        info.appendChild(details);
        info.appendChild(status);

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = doc.verified ? "admin-quiet-button" : "admin-primary-button";
        toggleBtn.textContent = doc.verified ? "Revoke Verification" : "✓ Verify Doctor";
        toggleBtn.addEventListener("click", async () => {
          const res = await fetch("/api/admin/doctors/verify", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({ doctorId: doc.id, verified: !doc.verified }),
          });
          if (res.ok) loadDashboardData();
        });

        row.appendChild(info);
        row.appendChild(toggleBtn);
        adminDoctorsList.appendChild(row);
      });
    }

    function showEditor() {
      loginPanel.hidden = true;
      editorPanel.hidden = false;
      loginMsg.textContent = "";
      loadDashboardData();
    }

    await loadServerContent();
    populateItems();

    // Check initial admin status
    try {
      const statusRes = await fetch("/api/admin/status");
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        if (statusData.authenticated) {
          showEditor();
        } else if (statusData.needsSetup) {
          authHeading.textContent = "First-Run Admin Setup";
          authDesc.textContent =
            "Claim the administrator password for this HealthCare+ server to unlock content, camp, and doctor management.";
          bootstrapForm.hidden = false;
          loginForm.hidden = true;
        }
      }
    } catch {
      // Default login view
    }

    collectionSelect?.addEventListener("change", populateItems);
    itemSelect?.addEventListener("change", loadSelectedItem);

    bootstrapForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = document.getElementById("bootstrapPassword")?.value || "";
      loginMsg.textContent = "Claiming admin access...";
      try {
        const res = await fetch("/api/admin/bootstrap", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ password }),
        });
        const data = await res.json();
        if (res.ok) {
          adminToken = data.token || "";
          showEditor();
        } else {
          loginMsg.textContent = data.error || "Could not claim admin password.";
        }
      } catch {
        loginMsg.textContent = "Could not connect to server.";
      }
    });

    loginForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = document.getElementById("adminPassword")?.value || "";
      loginMsg.textContent = "Signing in...";
      try {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ password }),
        });
        const data = await res.json();
        if (res.ok) {
          adminToken = data.token || "";
          showEditor();
        } else {
          loginMsg.textContent = data.error || "Sign-in failed.";
        }
      } catch {
        loginMsg.textContent = "Could not connect to server.";
      }
    });

    logoutBtn?.addEventListener("click", async () => {
      await fetch("/api/admin/logout", {
        method: "POST",
        headers: authHeaders(false),
      });
      adminToken = "";
      editorPanel.hidden = true;
      loginPanel.hidden = false;
      bootstrapForm.hidden = true;
      loginForm.hidden = false;
      authHeading.textContent = "Welcome back.";
    });

    saveBtn?.addEventListener("click", async () => {
      syncCurrentFieldsToStore();
      saveMsg.textContent = "Saving...";
      try {
        const res = await fetch("/api/admin/content", {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({ content: store }),
        });
        const data = await res.json();
        if (res.ok) {
          saveMsg.textContent = "✓ Lesson changes saved.";
        } else {
          saveMsg.textContent = data.error || "Could not save changes.";
        }
      } catch {
        saveMsg.textContent = "Network error while saving.";
      }
    });

    adminCampForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = document.getElementById("campTitleInput")?.value.trim() || "";
      const category = document.getElementById("campCategoryInput")?.value || "general";
      const date = document.getElementById("campDateInput")?.value.trim() || "";
      const location = document.getElementById("campLocationInput")?.value.trim() || "";
      const description = document.getElementById("campDescInput")?.value.trim() || "";

      adminCampMessage.textContent = "Publishing camp...";
      try {
        const res = await fetch("/api/admin/camps", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({ title, category, date, location, description }),
        });
        const data = await res.json();
        if (res.ok) {
          adminCampMessage.textContent = `✓ Camp "${data.camp.title}" saved.`;
          adminCampForm.reset();
          loadDashboardData();
        } else {
          adminCampMessage.textContent = data.error || "Could not save camp.";
        }
      } catch {
        adminCampMessage.textContent = "Network error while saving camp.";
      }
    });
  });
})();
