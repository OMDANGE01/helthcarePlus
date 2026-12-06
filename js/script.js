(function () {
  document.addEventListener("DOMContentLoaded", async () => {
    // 1. Mobile menu toggle
    const menuBtn = document.getElementById("menuBtn");
    const navLinks = document.getElementById("navLinks");
    if (menuBtn && navLinks) {
      menuBtn.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    // 2. Check logged-in user session & update navbar
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        window.__hcCurrentUser = data.user || null;
        const loginBtn = document.querySelector(".nav-links .login-btn");
        if (loginBtn && data.user) {
          const prefix = data.user.role === "doctor" ? "Dr. " : "";
          const badge = data.user.role === "doctor" ? (data.user.verified ? " ✓" : " (Pending)") : "";
          loginBtn.textContent = `👤 ${prefix}${data.user.fullName}${badge}`;
          loginBtn.href = "medical-camps.html";
          loginBtn.title = "Signed in · Click to view medical camps";

          const logoutBtn = document.createElement("button");
          logoutBtn.type = "button";
          logoutBtn.className = "nav-logout-btn";
          logoutBtn.textContent = "Sign out";
          logoutBtn.addEventListener("click", async () => {
            await fetch("/api/auth/logout", {
              method: "POST",
              headers: { "X-Requested-With": "XMLHttpRequest" },
            });
            window.location.reload();
          });
          loginBtn.insertAdjacentElement("afterend", logoutBtn);
        }
      }
    } catch {
      window.__hcCurrentUser = null;
    }

    // 3. Floating AI Health Assistant
    const aiFloatBtn = document.getElementById("aiFloatBtn");
    const aiChatPopup = document.getElementById("aiChatPopup");
    const closeAiChat = document.getElementById("closeAiChat");
    const aiPopupMessages = document.getElementById("aiPopupMessages");
    const aiPopupInput = document.getElementById("aiPopupInput");
    const aiPopupSend = document.getElementById("aiPopupSend");
    const aiMicBtn = document.getElementById("aiMicBtn");
    const aiVoiceToggle = document.getElementById("aiVoiceToggle");
    const aiPopupStatus = document.getElementById("aiPopupStatus");
    const aiModeLabel = document.getElementById("aiModeLabel");

    const openTriggers = [
      document.getElementById("navAiBtn"),
      document.getElementById("heroAiBtn"),
      document.getElementById("serviceAiBtn"),
    ].filter(Boolean);

    const chatHistory = [];

    function openChat() {
      if (!aiChatPopup) return;
      aiChatPopup.classList.add("open");
      if (aiFloatBtn) aiFloatBtn.setAttribute("aria-expanded", "true");
      aiPopupInput?.focus();
    }

    function closeChat() {
      if (!aiChatPopup) return;
      aiChatPopup.classList.remove("open");
      if (aiFloatBtn) aiFloatBtn.setAttribute("aria-expanded", "false");
    }

    if (aiFloatBtn) {
      aiFloatBtn.addEventListener("click", () => {
        if (aiChatPopup?.classList.contains("open")) closeChat();
        else openChat();
      });
    }
    if (closeAiChat) closeAiChat.addEventListener("click", closeChat);
    openTriggers.forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        openChat();
      })
    );

    if (window.location.hash === "#ai-assistant") {
      openChat();
    }

    function localDemoReply(question) {
      const lang = localStorage.getItem("hc_lang") || "en";
      const q = question.toLowerCase();

      if (q.includes("emergency") || q.includes("chest pain") || q.includes("bleeding") || q.includes("unconscious") || q.includes("108") || q.includes("112")) {
        if (lang === "mr") {
          return "⚠️ अचानक किंवा गंभीर लक्षणांसाठी कृपया ताबडतोब 112 (राष्ट्रीय आपत्कालीन सेवा) किंवा 108 (रुग्णवाहिका) वर कॉल करा किंवा जवळच्या रुग्णालयात जा.";
        }
        if (lang === "hi") {
          return "⚠️ अचानक या गंभीर लक्षणों के लिए कृपया तुरंत 112 (राष्ट्रीय आपातकालीन सेवा) या 108 (एम्बुलेंस) पर कॉल करें, या नजदीकी अस्पताल जाएं।";
        }
        return "⚠️ For sudden or severe symptoms, please call 112 (National Emergency) or 108 (Ambulance) immediately, or visit the nearest emergency hospital.";
      }
      if (q.includes("hand") || q.includes("wash") || q.includes("hygiene") || q.includes("स्वच्छता") || q.includes("हात")) {
        if (lang === "mr") {
          return "जेवणापूर्वी, अन्न शिजवण्यापूर्वी आणि शौचालयाचा वापर केल्यानंतर किमान २० सेकंद साबण आणि स्वच्छ पाण्याने हात धुवा.";
        }
        if (lang === "hi") {
          return "भोजन से पहले, खाना बनाने से पहले और शौचालय के उपयोग के बाद कम से कम 20 सेकंड तक साबुन और साफ पानी से हाथ धोएं।";
        }
        return "Wash your hands with soap and clean water for at least 20 seconds—especially before eating, preparing food, and after using the toilet.";
      }
      if (q.includes("water") || q.includes("drink") || q.includes("hydration") || q.includes("पाणी") || q.includes("पानी")) {
        if (lang === "mr") {
          return "नेहमी स्वच्छ आणि सुरक्षित पिण्याचे पाणी वापरा (शंका असल्यास पाणी उकळून किंवा गाळून घ्या) आणि झाकलेल्या स्वच्छ भांड्यात ठेवा.";
        }
        if (lang === "hi") {
          return "हमेशा साफ और सुरक्षित पीने के पानी का उपयोग करें (संदेह होने पर पानी उबालें या छान लें) और इसे साफ, ढके हुए बर्तन में रखें।";
        }
        return "Use clean, safe drinking water (boiled or filtered when unsure) and store it in a clean, covered container.";
      }
      if (q.includes("pregnan") || q.includes("maternal") || q.includes("mother") || q.includes("गर्भवती") || q.includes("माता")) {
        return "Regular antenatal check-ups, balanced iron-rich nutrition, safe hydration, and rest are vital during pregnancy. Seek urgent care for warning signs like heavy bleeding, severe headache, or fever.";
      }
      if (q.includes("camp") || q.includes("शिबिर") || q.includes("कैंप")) {
        return "You can browse, filter, and register for upcoming community health check-up camps on the Medical Camps page once signed in.";
      }
      if (lang === "mr") {
        return "चांगले आरोग्य स्वच्छ पाणी, साबणाने हात धुणे, संतुलित आहार, ७-८ तासांची झोप आणि वेळेवर वैद्यकीय तपासणीपासून सुरू होते. वैयक्तिक तक्रारींसाठी कृपया डॉक्टरांचा सल्ला घ्या.";
      }
      if (lang === "hi") {
        return "अच्छा स्वास्थ्य साफ पानी, साबुन से हाथ धोने, संतुलित आहार, 7-8 घंटे की नींद और समय पर स्वास्थ्य जांच से शुरू होता है। व्यक्तिगत लक्षणों के लिए कृपया डॉक्टर से परामर्श लें।";
      }
      return "Good health starts with clean drinking water, regular handwashing with soap, balanced meals, 7–8 hours of sleep, and timely medical check-ups. For personal symptoms, please consult a qualified healthcare professional.";
    }

    function speakText(text) {
      if (!aiVoiceToggle?.checked || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const lang = localStorage.getItem("hc_lang") || "en";
        utterance.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore TTS errors
      }
    }

    function appendMessage(text, isUser) {
      if (!aiPopupMessages) return;
      const div = document.createElement("div");
      div.className = isUser ? "popup-user-message" : "popup-bot-message";
      div.setAttribute("data-i18n-ignore", "");
      div.textContent = text;
      aiPopupMessages.appendChild(div);
      aiPopupMessages.scrollTop = aiPopupMessages.scrollHeight;
    }

    async function sendQuestion() {
      const question = (aiPopupInput?.value || "").trim();
      if (!question) return;
      aiPopupInput.value = "";
      appendMessage(question, true);
      chatHistory.push({ role: "user", content: question });

      if (aiPopupStatus) aiPopupStatus.textContent = "Thinking...";

      try {
        const lang = localStorage.getItem("hc_lang") || "en";
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: JSON.stringify({ language: lang, messages: chatHistory }),
        });

        if (res.ok) {
          const data = await res.json();
          const answer = data.answer || localDemoReply(question);
          chatHistory.push({ role: "assistant", content: answer });
          appendMessage(answer, false);
          if (aiModeLabel) aiModeLabel.textContent = "Live AI connected · General health education";
          speakText(answer);
        } else {
          const fallback = localDemoReply(question);
          chatHistory.push({ role: "assistant", content: fallback });
          appendMessage(fallback, false);
          speakText(fallback);
        }
      } catch {
        const fallback = localDemoReply(question);
        chatHistory.push({ role: "assistant", content: fallback });
        appendMessage(fallback, false);
        speakText(fallback);
      } finally {
        if (aiPopupStatus) aiPopupStatus.textContent = "";
      }
    }

    if (aiPopupSend) aiPopupSend.addEventListener("click", sendQuestion);
    if (aiPopupInput) {
      aiPopupInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          sendQuestion();
        }
      });
    }

    // Speech recognition (voice input)
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (aiMicBtn && SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;

      aiMicBtn.addEventListener("click", () => {
        const lang = localStorage.getItem("hc_lang") || "en";
        recognition.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
        if (aiPopupStatus) aiPopupStatus.textContent = "Listening...";
        try {
          recognition.start();
        } catch {
          // Already started
        }
      });

      recognition.addEventListener("result", (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript && aiPopupInput) {
          aiPopupInput.value = transcript;
          sendQuestion();
        }
      });

      recognition.addEventListener("end", () => {
        if (aiPopupStatus && aiPopupStatus.textContent === "Listening...") {
          aiPopupStatus.textContent = "";
        }
      });
    } else if (aiMicBtn) {
      aiMicBtn.addEventListener("click", () => {
        if (aiPopupStatus) {
          aiPopupStatus.textContent = "Voice input is not supported in this browser.";
        }
      });
    }
  });
})();
