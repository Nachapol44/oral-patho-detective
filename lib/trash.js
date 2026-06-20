import { supabase } from "./supabaseClient";
import { logAudit } from "./audit";

// Soft-delete helpers: move rows to public.trash instead of hard-deleting,
// so an accidental delete can be restored. Admin-only (enforced by RLS).
// actor: { id, name } for the audit log.

export async function trashCase(caseRow, actor) {
  const label = `Case ${caseRow.id}${caseRow.name ? " · " + caseRow.name : ""}`;
  await supabase.from("trash").insert({ kind: "case", label, payload: caseRow, deleted_by: actor?.id || null });
  const res = await supabase.from("cases").delete().eq("id", caseRow.id);
  if (!res.error) logAudit("case.trash", label, null, actor);
  return res;
}

// rows: array of student_progress rows removed together (one trash entry)
export async function trashProgress(rows, label, actor) {
  if (!rows || !rows.length) return { error: null };
  await supabase.from("trash").insert({ kind: "progress", label, payload: rows, deleted_by: actor?.id || null });
  const ids = rows.map((r) => r.id).filter((v) => v != null);
  const res = await supabase.from("student_progress").delete().in("id", ids);
  if (!res.error) logAudit("progress.trash", label, { count: rows.length }, actor);
  return res;
}

export async function restoreTrash(entry, actor) {
  if (entry.kind === "case") {
    const { error } = await supabase.from("cases").upsert(entry.payload, { onConflict: "id" });
    if (error) return { error };
  } else if (entry.kind === "progress") {
    const rows = Array.isArray(entry.payload) ? entry.payload : [entry.payload];
    const { error } = await supabase.from("student_progress").upsert(rows, { onConflict: "id" });
    if (error) return { error };
  }
  const res = await supabase.from("trash").delete().eq("id", entry.id);
  if (!res.error) logAudit("restore", entry.label || entry.kind, { kind: entry.kind }, actor);
  return res;
}

export async function purgeTrash(entry, actor) {
  const res = await supabase.from("trash").delete().eq("id", entry?.id || entry);
  if (!res.error) logAudit("purge", entry?.label || "", { kind: entry?.kind }, actor);
  return res;
}
