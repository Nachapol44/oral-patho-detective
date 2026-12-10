// Central scoring model. Every activity adds points into the running total
// (the coin = the saved score). Weights are admin-configurable via game_config.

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

// Points taken off when the timer runs out before the case is finished. Change it here.
export const TIMEOUT_PENALTY = 10;

// apply the time-out penalty; the total never goes below 0.
// returns { score, deducted } — deducted is what was actually taken (≤ TIMEOUT_PENALTY)
export function applyTimeoutPenalty(score) {
  const s = Math.max(0, Math.round(Number(score) || 0));
  const deducted = Math.min(TIMEOUT_PENALTY, s);
  return { score: s - deducted, deducted };
}

export const maxScore = (c) => {
  const w = cfgWith(c);
  return w.pts_jigsaw + w.pts_xray_quiz + w.pts_crossword + w.pts_histo_quiz + w.pts_dx + w.pts_treatment + w.pts_time;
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

export function starsFor(score, c) {
  const w = cfgWith(c);
  const max = maxScore(c);
  const pct = max ? (score / max) * 100 : 0;
  return pct >= w.star_pct3 ? 3 : pct >= w.star_pct2 ? 2 : pct >= w.star_pct1 ? 1 : 0;
}

// add points to the run total (coin). amounts may be fractional; returns the new total.
export function addPoints(id, amount) {
  try {
    const v = (Number(sessionStorage.getItem(`opd:${id}:points`)) || 0) + amount;
    sessionStorage.setItem(`opd:${id}:points`, String(v));
    return v;
  } catch { return 0; }
}
export const getPoints = (id) => { try { return Number(sessionStorage.getItem(`opd:${id}:points`)) || 0; } catch { return 0; } };
