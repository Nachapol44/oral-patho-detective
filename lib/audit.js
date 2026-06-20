import { supabase } from "./supabaseClient";

// Best-effort admin action log (admin_audit). Never blocks the main action.
// actor: { id, name }
export async function logAudit(action, target, detail, actor) {
  try {
    await supabase.from("admin_audit").insert({
      action,
      target: target || null,
      detail: detail || null,
      actor: actor?.id || null,
      actor_name: actor?.name || null,
    });
  } catch {}
}
