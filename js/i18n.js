(function () {
  if (window.__hcI18nLoaded) return;
  window.__hcI18nLoaded = true;

  const STORAGE_KEY = "hc_lang";
  const FONT_SCALE_KEY = "hc_font_scale";
  const CACHE_KEY = "hc_i18n_cache_v2";
  const originalTextMap = new WeakMap();
  const originalPlaceholderMap = new WeakMap();

  const LANGUAGES = [
    { code: "en", native: "English", speech: "en-IN", listenLabel: "🔊 Listen" },
    { code: "mr", native: "मराठी", speech: "mr-IN", listenLabel: "🔊 ऐका" },
    { code: "hi", native: "हिंदी", speech: "hi-IN", listenLabel: "🔊 सुनें" },
    { code: "gu", native: "ગુજરાતી", speech: "gu-IN", listenLabel: "🔊 સાંભળો" },
    { code: "ta", native: "தமிழ்", speech: "ta-IN", listenLabel: "🔊 கேளுங்கள்" },
    { code: "te", native: "తెలుగు", speech: "te-IN", listenLabel: "🔊 వినండి" },
    { code: "kn", native: "ಕನ್ನಡ", speech: "kn-IN", listenLabel: "🔊 ಆಲಿಸಿ" },
  ];

  const staticDict = {
    mr: {
      Home: "मुख्यपृष्ठ",
      "Health Awareness": "आरोग्य जनजागृती",
      "Learning Centre": "शिक्षण केंद्र",
      Hygiene: "स्वच्छता",
      "Women & Child Health": "महिला व बाल आरोग्य",
      "Medical Camps": "वैद्यकीय शिबिरे",
      "Emergency Support": "आपत्कालीन मदत",
      "AI Assistant": "AI सहाय्यक",
      About: "आमच्याबद्दल",
      Language: "भाषा",
      Login: "लॉगिन",
      "Sign out": "बाहेर पडा",
      "Sign in": "लॉगिन करा",
      "Explore Health": "आरोग्य माहिती पहा",
      "Ask AI Assistant": "AI सहाय्यकाला विचारा",
      "View Camps": "शिबिरे पहा",
      "← Back to Home": "← मुख्यपृष्ठावर परत जा",
      "Back to Home": "मुख्यपृष्ठावर परत जा",
      "Register for Camp": "शिबिरासाठी नोंदणी करा",
      "✓ Registered (Cancel)": "✓ नोंदणीकृत (रद्द करा)",
      "☆ Save for later": "☆ नंतरसाठी जतन करा",
      "★ Saved": "★ जतन केले",
      "Save for later": "नंतरसाठी जतन करा",
      "Daily Checklist": "दैनंदिन यादी",
      "Explore Hygiene": "स्वच्छता माहिती पहा",
      "Emergency Help →": "आपत्कालीन मदत →",
      "Health Awareness For Everyone.": "सर्वांसाठी आरोग्य जनजागृती.",
      "Clean Habits, Healthy Life.": "स्वच्छ सवयी, निरोगी जीवन.",
      "In an Emergency, Act Quickly.": "आपत्कालीन परिस्थितीत त्वरित कृती करा.",
      "Free Health Check-up Camp": "मोफत आरोग्य तपासणी शिबिर",
      "Women Health Camp": "महिला आरोग्य शिबिर",
      "Child Health & Nutrition Camp": "बाल आरोग्य आणि पोषण शिबिर",
      "Full Name": "पूर्ण नाव",
      "Mobile Number": "मोबाईल नंबर",
      Age: "वय",
      Gender: "लिंग",
      Password: "पासवर्ड",
      "Confirm Password": "पासवर्डची पुष्टी करा",
      "Create Account": "नवीन खाते तयार करा",
      "✓ Create Patient Account": "✓ रुग्ण खाते तयार करा",
      "✓ Register Doctor Account": "✓ डॉक्टर खाते नोंदणी करा",
      "Ask a health question...": "आरोग्याबद्दल प्रश्न विचारा...",
    },
    hi: {
      Home: "होम",
      "Health Awareness": "स्वास्थ्य जागरूकता",
      "Learning Centre": "लर्निंग सेंटर",
      Hygiene: "स्वच्छता",
      "Women & Child Health": "महिला एवं बाल स्वास्थ्य",
      "Medical Camps": "मेडिकल कैंप",
      "Emergency Support": "आपातकालीन सहायता",
      "AI Assistant": "AI सहायक",
      About: "हमारे बारे में",
      Language: "भाषा",
      Login: "लॉगिन",
      "Sign out": "लॉग आउट",
      "Sign in": "साइन इन करें",
      "Explore Health": "स्वास्थ्य जानकारी देखें",
      "Ask AI Assistant": "AI सहायक से पूछें",
      "View Camps": "कैंप देखें",
      "← Back to Home": "← होम पर वापस जाएं",
      "Back to Home": "होम पर वापस जाएं",
      "Register for Camp": "कैंप के लिए पंजीकरण करें",
      "✓ Registered (Cancel)": "✓ पंजीकृत (रद्द करें)",
      "☆ Save for later": "☆ बाद के लिए सहेजें",
      "★ Saved": "★ सहेजा गया",
      "Save for later": "बाद के लिए सहेजें",
      "Daily Checklist": "दैनिक चेकलिस्ट",
      "Explore Hygiene": "स्वच्छता जानकारी देखें",
      "Emergency Help →": "आपातकालीन सहायता →",
      "Health Awareness For Everyone.": "सभी के लिए स्वास्थ्य जागरूकता।",
      "Clean Habits, Healthy Life.": "स्वच्छ आदतें, स्वस्थ जीवन।",
      "In an Emergency, Act Quickly.": "आपातकाल में तुरंत कदम उठाएं।",
      "Free Health Check-up Camp": "निःशुल्क स्वास्थ्य जांच कैंप",
      "Women Health Camp": "महिला स्वास्थ्य कैंप",
      "Child Health & Nutrition Camp": "बाल स्वास्थ्य एवं पोषण कैंप",
      "Full Name": "पूरा नाम",
      "Mobile Number": "मोबाइल नंबर",
      Age: "आयु",
      Gender: "लिंग",
      Password: "पासवर्ड",
      "Confirm Password": "पासवर्ड की पुष्टि करें",
      "Create Account": "खाता बनाएं",
      "✓ Create Patient Account": "✓ मरीज खाता बनाएं",
      "✓ Register Doctor Account": "✓ डॉक्टर खाता पंजीकृत करें",
      "Ask a health question...": "स्वास्थ्य संबंधी प्रश्न पूछें...",
    },
  };

  function loadClientCache() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveClientCache(cache) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Ignore quota exceeded
    }
  }

  function collectTextNodes() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName;
        if (["SCRIPT", "STYLE", "NOSCRIPT", "CODE"].includes(tag)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (parent.closest("[data-i18n-ignore]")) return NodeFilter.FILTER_REJECT;
        const trimmed = node.nodeValue.replace(/\s+/g, " ").trim();
        if (!trimmed || trimmed.length < 2 || /^[0-9+\-•·✓★☆→←↗📞🚑🏥🩺🤖👁️🙈🎙️➤×✚]+$/.test(trimmed)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let current;
    while ((current = walker.nextNode())) {
      if (!originalTextMap.has(current)) {
        originalTextMap.set(current, current.nodeValue);
      }
      nodes.push(current);
    }
    return nodes;
  }

  function collectInputPlaceholders() {
    const inputs = Array.from(document.querySelectorAll("input[placeholder], textarea[placeholder]"));
    inputs.forEach((el) => {
      if (!originalPlaceholderMap.has(el)) {
        originalPlaceholderMap.set(el, el.getAttribute("placeholder") || "");
      }
    });
    return inputs;
  }

  function updateBarUI(activeLang) {
    const pills = document.querySelectorAll("[data-hc-lang-btn]");
    pills.forEach((btn) => {
      const code = btn.getAttribute("data-hc-lang-btn");
      const isActive = code === activeLang;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
    const select = document.getElementById("languageSelect");
    if (select && select.value !== activeLang) {
      select.value = activeLang;
    }
    const listenBtn = document.getElementById("hcListenPageBtn");
    const langMeta = LANGUAGES.find((l) => l.code === activeLang) || LANGUAGES[0];
    if (listenBtn && !listenBtn.classList.contains("speaking")) {
      listenBtn.textContent = langMeta.listenLabel;
    }
  }

  async function setLanguage(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    updateBarUI(lang);

    const statusEl = document.getElementById("languageStatus");
    const barStatusEl = document.getElementById("hcBarLangStatus");
    const nodes = collectTextNodes();
    const inputs = collectInputPlaceholders();

    if (lang === "en") {
      nodes.forEach((node) => {
        const orig = originalTextMap.get(node);
        if (orig) node.nodeValue = orig;
      });
      inputs.forEach((el) => {
        const orig = originalPlaceholderMap.get(el);
        if (orig) el.setAttribute("placeholder", orig);
      });
      if (statusEl) statusEl.textContent = "";
      if (barStatusEl) barStatusEl.textContent = "";
      if (window.HCMediaContent) window.HCMediaContent.applySavedContent();
      return;
    }

    const dict = staticDict[lang] || {};
    const cache = loadClientCache();
    const langCache = cache[lang] || {};
    const toTranslateNodes = [];
    const toTranslateTexts = [];

    nodes.forEach((node) => {
      const origRaw = originalTextMap.get(node) || node.nodeValue;
      const normalized = origRaw.replace(/\s+/g, " ").trim();
      if (dict[normalized]) {
        node.nodeValue = ` ${dict[normalized]} `;
      } else if (langCache[normalized]) {
        node.nodeValue = ` ${langCache[normalized]} `;
      } else {
        toTranslateNodes.push({ node, normalized });
        toTranslateTexts.push(normalized);
      }
    });

    inputs.forEach((el) => {
      const orig = (originalPlaceholderMap.get(el) || "").trim();
      if (dict[orig]) {
        el.setAttribute("placeholder", dict[orig]);
      } else if (langCache[orig]) {
        el.setAttribute("placeholder", langCache[orig]);
      }
    });

    if (toTranslateTexts.length === 0) {
      if (statusEl) statusEl.textContent = "";
      if (barStatusEl) barStatusEl.textContent = "";
      if (window.HCMediaContent) window.HCMediaContent.applySavedContent();
      return;
    }

    if (statusEl) statusEl.textContent = "Translating...";
    if (barStatusEl) barStatusEl.textContent = "⏳";

    try {
      const chunkSize = 35;
      for (let i = 0; i < toTranslateTexts.length; i += chunkSize) {
        if ((localStorage.getItem(STORAGE_KEY) || "en") !== lang) break;
        const batchTexts = toTranslateTexts.slice(i, i + chunkSize);
        const batchNodes = toTranslateNodes.slice(i, i + chunkSize);

        const res = await fetch("/api/translate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: JSON.stringify({ language: lang, texts: batchTexts }),
        });

        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.translations)) {
            batchNodes.forEach((item, idx) => {
              const translated = data.translations[idx];
              if (translated && typeof translated === "string") {
                item.node.nodeValue = ` ${translated} `;
                langCache[item.normalized] = translated;
              }
            });
            cache[lang] = langCache;
            saveClientCache(cache);
          }
        }
      }
    } catch {
      // Keep cached & static translations if offline
    } finally {
      if (statusEl) statusEl.textContent = "";
      if (barStatusEl) barStatusEl.textContent = "";
      if (window.HCMediaContent) window.HCMediaContent.applySavedContent();
    }
  }

  function toggleReadPageAloud() {
    const listenBtn = document.getElementById("hcListenPageBtn");
    const activeLang = localStorage.getItem(STORAGE_KEY) || "en";
    const langMeta = LANGUAGES.find((l) => l.code === activeLang) || LANGUAGES[0];

    if (!("speechSynthesis" in window)) return;

    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      if (listenBtn) {
        listenBtn.classList.remove("speaking");
        listenBtn.textContent = langMeta.listenLabel;
      }
      return;
    }

    const mainEl = document.querySelector("main") || document.body;
    const elements = Array.from(mainEl.querySelectorAll("h1, h2, h3, p, li"))
      .filter((el) => !el.closest("[data-i18n-ignore]") && el.offsetParent !== null)
      .slice(0, 18);
    const textToRead = elements.map((el) => el.textContent.replace(/\s+/g, " ").trim()).join(". ");
    if (!textToRead) return;

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = langMeta.speech;
    utterance.onend = () => {
      if (listenBtn) {
        listenBtn.classList.remove("speaking");
        listenBtn.textContent = langMeta.listenLabel;
      }
    };
    if (listenBtn) {
      listenBtn.classList.add("speaking");
      listenBtn.textContent = "⏹ Stop";
    }
    window.speechSynthesis.speak(utterance);
  }

  function applyFontScale(scale) {
    const clamped = Math.max(90, Math.min(125, scale));
    localStorage.setItem(FONT_SCALE_KEY, String(clamped));
    document.documentElement.style.fontSize = `${clamped}%`;
  }

  function injectUniversalLanguageBar() {
    if (document.getElementById("hcUniversalLangBar")) return;

    if (!document.getElementById("hcUniversalLangStyle")) {
      const style = document.createElement("style");
      style.id = "hcUniversalLangStyle";
      style.textContent = `
        .hc-universal-lang-bar { width: 100%; background: linear-gradient(90deg, #0b5e60, #0d7d80); color: #fff; padding: 7px 4%; font-size: 12.5px; border-bottom: 1px solid rgba(255,255,255,0.16); box-sizing: border-box; z-index: 1500; }
        .hc-lang-bar-inner { max-width: 1280px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 14px; }
        .hc-lang-bar-title { font-weight: 700; white-space: nowrap; }
        .hc-lang-pills { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
        .hc-lang-pill { border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.1); color: #fff; font-size: 12px; font-weight: 700; padding: 4px 11px; border-radius: 8px; cursor: pointer; }
        .hc-lang-pill.active { background: #fff; color: #0b5e60; border-color: #fff; }
        .hc-lang-tools { display: flex; align-items: center; gap: 6px; }
        .hc-tool-btn { border: 1px solid rgba(255,255,255,0.35); background: rgba(0,0,0,0.16); color: #fff; font-size: 11.5px; font-weight: 700; padding: 4px 10px; border-radius: 8px; cursor: pointer; }
        .hc-tool-btn.speaking { background: #fde047; color: #123b4a; border-color: #fde047; }
      `;
      document.head.appendChild(style);
    }

    if (window.getComputedStyle(document.body).display === "flex") {
      document.body.style.flexDirection = "column";
      document.body.style.gap = "20px";
    }

    const bar = document.createElement("div");
    bar.id = "hcUniversalLangBar";
    bar.className = "hc-universal-lang-bar";
    bar.setAttribute("data-i18n-ignore", "true");
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Language and accessibility toolbar");

    const inner = document.createElement("div");
    inner.className = "hc-lang-bar-inner";

    const labelSpan = document.createElement("span");
    labelSpan.className = "hc-lang-bar-title";
    labelSpan.textContent = "🌐 भाषा / Language:";
    inner.appendChild(labelSpan);

    const pillsGroup = document.createElement("div");
    pillsGroup.className = "hc-lang-pills";

    const currentLang = localStorage.getItem(STORAGE_KEY) || "en";
    LANGUAGES.forEach((lang) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hc-lang-pill" + (lang.code === currentLang ? " active" : "");
      btn.setAttribute("data-hc-lang-btn", lang.code);
      btn.setAttribute("aria-pressed", String(lang.code === currentLang));
      btn.textContent = lang.native;
      btn.addEventListener("click", () => setLanguage(lang.code));
      pillsGroup.appendChild(btn);
    });

    const statusSpan = document.createElement("span");
    statusSpan.id = "hcBarLangStatus";
    statusSpan.className = "hc-lang-bar-status";
    pillsGroup.appendChild(statusSpan);
    inner.appendChild(pillsGroup);

    const toolsGroup = document.createElement("div");
    toolsGroup.className = "hc-lang-tools";

    const listenBtn = document.createElement("button");
    listenBtn.type = "button";
    listenBtn.id = "hcListenPageBtn";
    listenBtn.className = "hc-tool-btn";
    const activeMeta = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];
    listenBtn.textContent = activeMeta.listenLabel;
    listenBtn.title = "Listen to this page read aloud in your chosen language";
    listenBtn.addEventListener("click", toggleReadPageAloud);
    toolsGroup.appendChild(listenBtn);

    const fontDownBtn = document.createElement("button");
    fontDownBtn.type = "button";
    fontDownBtn.className = "hc-tool-btn";
    fontDownBtn.textContent = "A-";
    fontDownBtn.title = "Decrease text size";
    fontDownBtn.addEventListener("click", () => {
      const current = Number(localStorage.getItem(FONT_SCALE_KEY) || "100");
      applyFontScale(current - 8);
    });

    const fontUpBtn = document.createElement("button");
    fontUpBtn.type = "button";
    fontUpBtn.className = "hc-tool-btn";
    fontUpBtn.textContent = "A+";
    fontUpBtn.title = "Increase text size";
    fontUpBtn.addEventListener("click", () => {
      const current = Number(localStorage.getItem(FONT_SCALE_KEY) || "100");
      applyFontScale(current + 8);
    });

    toolsGroup.appendChild(fontDownBtn);
    toolsGroup.appendChild(fontUpBtn);
    inner.appendChild(toolsGroup);
    bar.appendChild(inner);

    document.body.insertBefore(bar, document.body.firstChild);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const savedScale = Number(localStorage.getItem(FONT_SCALE_KEY) || "100");
    if (savedScale !== 100) applyFontScale(savedScale);

    injectUniversalLanguageBar();

    const select = document.getElementById("languageSelect");
    const saved = localStorage.getItem(STORAGE_KEY) || "en";
    if (select) {
      select.setAttribute("data-i18n-ignore", "true");
      select.innerHTML = "";
      LANGUAGES.forEach((lang) => {
        const opt = document.createElement("option");
        opt.value = lang.code;
        opt.textContent = lang.native;
        select.appendChild(opt);
      });
      select.value = saved;
      select.addEventListener("change", (e) => setLanguage(e.target.value));
    }

    if (saved !== "en") {
      setLanguage(saved);
    }
  });
})();
