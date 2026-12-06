(function () {
  function toEmbedUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    try {
      const url = new URL(rawUrl);
      let videoId = "";
      if (url.hostname === "youtu.be") {
        videoId = url.pathname.slice(1).split("/")[0];
      } else if (url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)) {
        videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)[1];
      } else {
        videoId = url.searchParams.get("v") || "";
      }
      if (!videoId) return rawUrl;
      return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
    } catch {
      return rawUrl;
    }
  }

  async function applySavedContent() {
    try {
      const res = await fetch("/api/content");
      if (!res.ok) return;
      const data = await res.json();
      const content = data?.content || {};
      const lang = localStorage.getItem("hc_lang") || "en";

      const isHygiene = document.body.classList.contains("hygiene-page");
      const group = isHygiene ? content.hygiene : content.learning;
      if (!group || typeof group !== "object") return;

      for (const [id, item] of Object.entries(group)) {
        const container = document.getElementById(id);
        if (!container || !item) continue;

        const heading = container.querySelector("h2, h3");
        if (heading && item.title) heading.textContent = item.title;

        const iframe = container.querySelector("iframe");
        const videoUrl = item.videos?.[lang] || item.videos?.en || "";
        if (iframe && videoUrl) {
          iframe.src = toEmbedUrl(videoUrl);
        }
      }
    } catch {
      // Ignore if offline
    }
  }

  window.HCMediaContent = { applySavedContent };
  document.addEventListener("DOMContentLoaded", applySavedContent);
})();
