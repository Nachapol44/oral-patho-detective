import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// service-role client (server-side only — never expose the key to the browser)
export function serviceClient() {
  return createClient(URL, SERVICE, { auth: { persistSession: false } });
}

// verify the request comes from a signed-in admin; returns the user or null
export async function requireAdmin(req) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const asUser = createClient(URL, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data } = await asUser.auth.getUser();
  const user = data?.user;
  if (!user) return null;
  const svc = serviceClient();
  const { data: prof } = await svc.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if ((prof?.role || "").toLowerCase() !== "admin") return null;
  return user;
}
