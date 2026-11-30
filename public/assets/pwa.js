"use strict";

(() => {
  if (!("serviceWorker" in navigator)) return;

  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const topbar = document.querySelector(".top");
  const profile = document.querySelector(".profile");
  if (!standalone && topbar && profile && profile.parentElement) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pwa-install-button";
    button.textContent = "Install app";
    button.setAttribute("aria-label", "Install Engineer Field Guide on this device");
    button.style.cssText = "border:1px solid var(--pbi-border, #d8deeb);background:var(--pbi-surface-alt, #fff);color:var(--pbi-ink, #23345b);padding:6px 12px;border-radius:4px;font-size:12px;font-weight:600;white-space:nowrap";
    profile.parentElement.insertBefore(button, profile);

    let installPrompt = null;
    window.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      installPrompt = event;
    });

    button.addEventListener("click", async () => {
      if (!installPrompt) {
        const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
        const msg = ios
          ? "To install: open the Share menu in Safari, then choose ‘Add to Home Screen’."
          : "To install: open your browser menu and choose ‘Install app’ or ‘Add to Home screen’ for offline study notes.";
        if (typeof window.toast === "function") {
          window.toast(msg);
        }
        return;
      }
      await installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
    });

    window.addEventListener("appinstalled", () => button.remove());
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(error => {
      console.warn("Offline install support could not start:", error);
    });
  }, { once: true });
})();
