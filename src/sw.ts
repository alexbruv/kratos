/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";

declare let self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

self.skipWaiting();
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

interface ReminderPushPayload {
  title?: string;
  body?: string;
}

self.addEventListener("push", (event: PushEvent) => {
  let payload: ReminderPushPayload = {};
  try {
    payload = event.data ? (event.data.json() as ReminderPushPayload) : {};
  } catch {
    payload = { body: event.data?.text() };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title ?? "Kratos", {
      body: payload.body ?? "No session logged yet today. One is enough to keep your streak going.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "kratos-daily-reminder",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => "focus" in c);
      if (existing) return (existing as WindowClient).focus();
      return self.clients.openWindow("/");
    }),
  );
});
