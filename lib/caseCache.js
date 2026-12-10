import { supabase } from "@/lib/supabaseClient";
import { cfgWith } from "@/lib/score";

// Case row + scoring config fetched ONCE per run and reused by every room and the diagnosis
// (each page used to re-query both on every navigation). Kept in sessionStorage under
// opd:<id>:case (a RUN_KEY, so the loader's clearRun starts the next run fresh).
export const CASE_COLS =
  "name, correct_diagnosis, clinical_desc, xray_desc, histo_desc, patient_name, patient_age, patient_gender, " +
  "chief_complaint, history, xray_quiz, histo_quiz, treatment_quiz, histo_crossword, histo_match";

const mem = new Map();

export async function getCase(id) {
  const k = `opd:${id}:case`;
  if (mem.has(k)) return mem.get(k);
  try { const s = sessionStorage.getItem(k); if (s) { const v = JSON.parse(s); mem.set(k, v); return v; } } catch {}
  const { data, error } = await supabase.from("cases").select(CASE_COLS).eq("id", id).single();
  if (error) { console.error("cases fetch:", error.message); return {}; }
  const v = data || {};
  mem.set(k, v);
  try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {}
  return v;
}

// forget the cached row (the loader calls clearRun, which removes the sessionStorage copy)
export function dropCase(id) { mem.delete(`opd:${id}:case`); }

let cfgPromise = null;
export function getConfig() {
  if (!cfgPromise) {
    cfgPromise = supabase.from("game_config").select("*").eq("id", 1).maybeSingle()
      .then(({ data }) => { if (!data) cfgPromise = null; return data || null; }) // retry next time if it failed
      .catch(() => { cfgPromise = null; return null; });
  }
  return cfgPromise;
}
export const getConfigWith = () => getConfig().then(cfgWith);
