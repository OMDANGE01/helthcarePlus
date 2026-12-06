(function () {
  if (window.__hcI18nLoaded) return;
  window.__hcI18nLoaded = true;

  const STORAGE_KEY = "hc_lang";
  const originalTextMap = new WeakMap();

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
      "Explore Health": "आरोग्य माहिती पहा",
      "Ask AI Assistant": "AI सहाय्यकाला विचारा",
      "View Camps": "शिबिरे पहा",
      "← Back to Home": "← मुख्यपृष्ठावर परत जा",
      "Register for Camp": "शिबिरासाठी नोंदणी करा",
      "✓ Registered (Cancel)": "✓ नोंदणीकृत (रद्द करा)",
      "☆ Save for later": "☆ नंतरसाठी जतन करा",
      "★ Saved": "★ जतन केले",
      "Daily Checklist": "दैनंदिन यादी",
      "Explore Hygiene": "स्वच्छता माहिती पहा",
      "Emergency Help →": "आपत्कालीन मदत →",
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
      "Explore Health": "स्वास्थ्य जानकारी देखें",
      "Ask AI Assistant": "AI सहायक से पूछें",
      "View Camps": "कैंप देखें",
      "← Back to Home": "← होम पर वापस जाएं",
      "Register for Camp": "कैंप के लिए पंजीकरण करें",
      "✓ Registered (Cancel)": "✓ पंजीकृत (रद्द करें)",
      "☆ Save for later": "☆ बाद के लिए सहेजें",
      "★ Saved": "★ सहेजा गया",
      "Daily Checklist": "दैनिक चेकलिस्ट",
      "Explore Hygiene": "स्वच्छता जानकारी देखें",
      "Emergency Help →": "आपातकालीन सहायता →",
    },
  };

  function collectTextNodes() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName;
        if (["SCRIPT", "STYLE", "NOSCRIPT", "OPTION", "CODE"].includes(tag)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (parent.closest("[data-i18n-ignore]")) return NodeFilter.FILTER_REJECT;
        const trimmed = node.nodeValue.trim();
        if (!trimmed || trimmed.length < 2) return NodeFilter.FILTER_REJECT;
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

  async function setLanguage(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    const statusEl = document.getElementById("languageStatus");
    const nodes = collectTextNodes();

    if (lang === "en") {
      nodes.forEach((node) => {
        const orig = originalTextMap.get(node);
        if (orig) node.nodeValue = orig;
      });
      if (statusEl) statusEl.textContent = "";
      if (window.HCMediaContent) window.HCMediaContent.applySavedContent();
      return;
    }

    const dict = staticDict[lang] || {};
    nodes.forEach((node) => {
      const orig = originalTextMap.get(node) || node.nodeValue;
      const trimmed = orig.trim();
      if (dict[trimmed]) {
        node.nodeValue = orig.replace(trimmed, dict[trimmed]);
      }
    });

    if (statusEl) statusEl.textContent = "Translating...";
    try {
      const batchNodes = nodes.slice(0, 75);
      const texts = batchNodes.map((n) => (originalTextMap.get(n) || n.nodeValue).trim());
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ language: lang, texts }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.translations)) {
          batchNodes.forEach((n, idx) => {
            if (data.translations[idx]) {
              n.nodeValue = ` ${data.translations[idx]} `;
            }
          });
        }
      }
    } catch {
      // Keep local dictionary translations if live AI translation is offline
    } finally {
      if (statusEl) statusEl.textContent = "";
      if (window.HCMediaContent) window.HCMediaContent.applySavedContent();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const select = document.getElementById("languageSelect");
    const saved = localStorage.getItem(STORAGE_KEY) || "en";
    if (select) {
      select.value = saved;
      select.addEventListener("change", (e) => setLanguage(e.target.value));
    }
    if (saved !== "en") {
      setLanguage(saved);
    }
  });
})();
