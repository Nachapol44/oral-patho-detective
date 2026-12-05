// Checking a typed diagnosis against the case's answer.
//
// cases.correct_diagnosis may list accepted names separated by "|", e.g.
//   "Medication-related osteonecrosis of the jaw | MRONJ"
// The first one is the name shown to players; any of them counts as correct.
// Small typos are forgiven on longer names (1 letter from 6 letters up, 2 from 12 up);
// short names and abbreviations must match exactly.

export const norm = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const dxAnswers = (raw) => String(raw || "").split("|").map((s) => s.trim()).filter(Boolean);

// the display name (first accepted answer)
export const dxLabel = (raw) => dxAnswers(raw)[0] || "";

function lev(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function dxMatches(input, raw) {
  const a = norm(input);
  if (!a) return false;
  return dxAnswers(raw).some((ans) => {
    const c = norm(ans);
    if (!c) return false;
    if (a === c || a.includes(c)) return true;          // exact, or the full name inside a longer answer
    const allow = c.length >= 12 ? 2 : c.length >= 6 ? 1 : 0;
    return allow > 0 && Math.abs(a.length - c.length) <= allow && lev(a, c) <= allow;
  });
}
