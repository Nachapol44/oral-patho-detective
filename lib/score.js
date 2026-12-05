// Central scoring model. Weights are admin-configurable via game_config.
// The running coin is a ledger keyed by activity step (see addPoints) so redoing a step
// after a refresh can't award it twice. The saved score is the report breakdown, which is
// worked out from each activity's own progress.

// weights sum to 100: jigsaw 5 + xray-quiz 15 + crossword 15 + histo-quiz 15 + dx 30 + treatment 10 + time 10
export const SCORE_DEFAULTS = {
  pts_jigsaw: 5,
  pts_xray_quiz: 15,
  pts_crossword: 15,
  pts_histo_quiz: 15,
  pts_dx: 30,
  pts_treatment: 10,
  pts_time: 10,
  time_grace: 0.5,        // finish within this fraction of the timer → full time pts
  star_pct1: 40, star_pct2: 65, star_pct3: 85,
};

export const cfgWith = (c) => ({ ...SCORE_DEFAULTS, ...(c || {}) });

// time limit per case — the ONE place to change it (splash text, timer and time bonus all read this)
export const CASE_MINUTES = 6;
export const CASE_SECONDS = CASE_MINUTES * 60;

// which scored activities a case actually has (a case row with its quiz / labeling columns)
const len = (v) => (Array.isArray(v) ? v.length : 0);
export function caseActivities(row) {
  if (!row) return null;
  const match = row.histo_match && len(row.histo_match.boxes);
  const cw = row.histo_crossword && len(row.histo_crossword.entries);
  return {
    xray: len(row.xray_quiz) > 0,
    label: !!(match || cw),
    histo: len(row.histo_quiz) > 0,
    treatment: len(row.treatment_quiz) > 0,
  };
}

// max possible score; with `row` (the case) only the activities that case has count
export const maxScore = (c, row) => {
  const w = cfgWith(c);
  const a = caseActivities(row) || { xray: true, label: true, histo: true, treatment: true };
  return w.pts_jigsaw + w.pts_dx + w.pts_time
    + (a.xray ? w.pts_xray_quiz : 0) + (a.label ? w.pts_crossword : 0)
    + (a.histo ? w.pts_histo_quiz : 0) + (a.treatment ? w.pts_treatment : 0);
};

// time bonus: full points up to `time_grace` of the budget used, then linear → 0 at the deadline
export function timeBonus(c, usedSec, totalSec) {
  const w = cfgWith(c);
  if (!totalSec) return 0;
  const f = Math.min(1, Math.max(0, usedSec / totalSec));
  const g = Math.min(0.95, Math.max(0, Number(w.time_grace)));
  if (f <= g) return w.pts_time;
  const past = (f - g) / (1 - g);
  return Math.max(0, Math.round(w.pts_time * (1 - past)));
}

export function starsFor(score, c, row) {
  if (score == null) return 0;
  const w = cfgWith(c);
  const max = maxScore(c, row);
  const pct = max ? (score / max) * 100 : 0;
  return pct >= w.star_pct3 ? 3 : pct >= w.star_pct2 ? 2 : pct >= w.star_pct1 ? 1 : 0;
}

// award points for one activity step (e.g. "jig", "q:xray:2", "match:1", "dx", "time").
// Each step pays once per run: redoing it (after a refresh) doesn't add again.
// amounts may be fractional; returns the new run total (the coin).
export function addPoints(id, amount, step) {
  try {
    const key = `opd:${id}:ledger`;
    const L = JSON.parse(sessionStorage.getItem(key) || "{}");
    if (!(step in L)) L[step] = amount;
    sessionStorage.setItem(key, JSON.stringify(L));
    const v = Object.values(L).reduce((a, b) => a + (Number(b) || 0), 0);
    sessionStorage.setItem(`opd:${id}:points`, String(v));
    return v;
  } catch { return 0; }
}
export const getPoints = (id) => { try { return Number(sessionStorage.getItem(`opd:${id}:points`)) || 0; } catch { return 0; } };
