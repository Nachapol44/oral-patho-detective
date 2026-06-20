import { requireAdmin, serviceClient } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const admin = await requireAdmin(req);
  if (!admin) return Response.json({ error: "forbidden" }, { status: 403 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "bad body" }, { status: 400 }); }
  const { userId, role } = body || {};
  if (!userId || !["admin", "editor", "User"].includes(role)) return Response.json({ error: "invalid role" }, { status: 400 });

  // don't let an admin strip their own admin (avoid lockout)
  if (userId === admin.id && role !== "admin") return Response.json({ error: "cannot change your own admin" }, { status: 400 });

  const svc = serviceClient();
  // update if the profile exists; otherwise insert with a display_name (column is NOT NULL)
  const { data: existing } = await svc.from("profiles").select("id").eq("id", userId).maybeSingle();
  let error;
  if (existing) {
    ({ error } = await svc.from("profiles").update({ role }).eq("id", userId));
  } else {
    let dn = "User";
    try { const { data: u } = await svc.auth.admin.getUserById(userId); if (u?.user?.email) dn = u.user.email.split("@")[0]; } catch {}
    ({ error } = await svc.from("profiles").insert({ id: userId, role, display_name: dn }));
  }
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
