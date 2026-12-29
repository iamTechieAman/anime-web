"use client";

import { useEffect } from "react";

/** Static-shell PWA only: never persist personalized API/RSC responses. */
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(registration => registration.update())
      .catch(() => { /* Offline registration is optional; normal site remains usable. */ });
  }, []);
  return null;
}
