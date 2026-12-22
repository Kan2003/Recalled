"use client";

// Forces a real page load when the user presses Back/Forward.
// Without this, the URL can change (e.g. "/" -> "/login") while the old
// screen stays, because the history entry isn't one the Next router can
// re-render, or because the browser restored a stale cached copy (bfcache).
// A reload makes the server (and proxy.ts auth check) decide what to show.

import { useEffect } from "react";

export function ReloadOnHistoryNav() {
  useEffect(() => {
    const reload = () => window.location.reload();
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) reload(); // restored from bfcache
    };
    window.addEventListener("popstate", reload);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", reload);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return null;
}
