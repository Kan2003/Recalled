// lib/meetingsCache.ts
// Tiny client-side cache for the dashboard's meeting list.
//
// Why: /dashboard is a client component that used to fetch /api/meetings on
// every mount. Opening a meeting (/dashboard/[id]) unmounts it, so coming back
// re-fetched everything. Module state survives client-side navigation, so the
// list can be shown instantly and only re-fetched when it is older than FRESH_MS
// (stale-while-revalidate). A full page reload (login, logout) resets it.

import type { RawMeeting } from "@/components/dashboard/data";

const FRESH_MS = 60_000;

let meetings: RawMeeting[] | null = null;
let fetchedAt = 0;
let selectedId: string | undefined;

export const meetingsCache = {
  get: () => meetings,
  getSelectedId: () => selectedId,
  setSelectedId: (id: string | undefined) => {
    selectedId = id;
  },

  // True when the cached list is recent enough that no network call is needed.
  isFresh: () => meetings !== null && Date.now() - fetchedAt < FRESH_MS,

  // Store a list that just came from the server.
  set: (data: RawMeeting[]) => {
    meetings = data;
    fetchedAt = Date.now();
  },

  // Mirror local edits (checked action items, deletes) without marking it fresh.
  update: (data: RawMeeting[]) => {
    meetings = data;
  },

  // A meeting was created: show it at the top and re-fetch on next visit.
  add: (meeting: RawMeeting) => {
    if (meetings) meetings = [meeting, ...meetings.filter((m) => m.id !== meeting.id)];
    fetchedAt = 0;
  },

  // A meeting was deleted somewhere (list pane or full meeting page).
  remove: (id: string) => {
    if (meetings) meetings = meetings.filter((m) => m.id !== id);
    if (selectedId === id) selectedId = undefined;
  },

  invalidate: () => {
    fetchedAt = 0;
  },
};
