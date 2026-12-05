// Per-run session flags. A "run" starts at the loader and ends when the player
// reaches the report or leaves — clearing these blocks deep-linking back into a
// room / diagnosis without re-entering through the loader.
export const RUN_KEYS = [
  "talked", "done", "asked", "findings", "deadline", "fileSeen",
  "evSeen", "mode", "points", "play", "timeup", "suspicious",
  // quest / activity progress
  "jig", "q:xray", "q:histo", "q:treatment", "cwsolved", "match", "dx", "dxok", "ledger",
  // answers kept for the Case review on the result screen
  "rev:xray", "rev:histo", "rev:treatment",
];

export function clearRun(id) {
  if (typeof window === "undefined") return;
  try { RUN_KEYS.forEach((k) => sessionStorage.removeItem(`opd:${id}:${k}`)); } catch {}
}
