"use strict";

const CACHE_NAME = "engineer-field-guide-pwa-v53";
const APP_FILES = [
  "./",
  "./index.html",
  "./verify.html",
  "./manifest.webmanifest",
  "./assets/premium-app-logo.svg",
  "./assets/pwa.js",
  "./assets/hourly-reminders.js?v=module-feedback-20261130",
  "./assets/qrcode.min.js?v=credential-qr-20261128",
  "./assets/qrcodejs-LICENSE.txt",
  "./assets/daily-learning.js?v=module-feedback-20261130",
  "./assets/day3-ai-submissions.js?v=module-flow-20261130",
  "./assets/enterprise-polish.css?v=module-feedback-20261130",
  "./assets/firebase-bridge.js?v=cloud-sync-20261128",
  "./assets/firebase-portal.js?v=account-link-notifications-20261130",
  "./assets/cloud-hero.png",
  "./assets/security-hero.png",
  "./assets/ai-hero.png",
  "./assets/iot-blockchain-hero.png",
  "./assets/future-tech-hero.png",
  "./assets/landing-banner.png",
  "./assets/gu-led-banner.png",
  "./assets/pwa-icon-192.png",
  "./assets/pwa-icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = APP_FILES.map(path => new URL(path, self.registration.scope).href);
    await cache.addAll(urls);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("engineer-field-guide-pwa-") && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(new URL("./index.html", self.registration.scope), response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match(new URL("./index.html", self.registration.scope))) || (await caches.match(new URL("./", self.registration.scope)));
      }
    })());
    return;
  }

  const isCodeAsset = /\.(js|mjs|css|webmanifest)$/i.test(url.pathname);
  if (isCodeAsset) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response("This resource is not available offline yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return new Response("This resource is not available offline yet.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
  })());
});


self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
    const app = clients.find(client => client.url.startsWith(self.registration.scope));
    if (app) return app.focus();
    return self.clients.openWindow(new URL("./", self.registration.scope).href);
  }));
});
