import { requireAdmin, serviceClient } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const admin = await requireAdmin(req);
  if (!admin) return Response.json({ error: "forbidden" }, { status: 403 });

  const svc = serviceClient();
  const { data: list, error } = await svc.auth.admin.listUsers({ perPage: 1000 });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const { data: profs } = await svc.from("profiles").select("id, role");
  const roleMap = Object.fromEntries((profs || []).map((p) => [p.id, p.role]));

  const users = (list?.users || [])
    .map((u) => ({ id: u.id, email: u.email || "(no email)", role: roleMap[u.id] || "User" }))
    .sort((a, b) => a.email.localeCompare(b.email));

  return Response.json({ users });
}
