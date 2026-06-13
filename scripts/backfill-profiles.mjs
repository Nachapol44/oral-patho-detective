import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sr = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = createClient(url, sr, { auth: { persistSession: false } });

const { data, error } = await sb.auth.admin.listUsers({ perPage: 1000 });
if (error) { console.error("listUsers failed:", error.message); process.exit(1); }

const rows = data.users.map((u) => {
  const dn = u.user_metadata?.display_name;
  const name = dn && dn !== "-" ? dn : u.email ? u.email.split("@")[0] : "Player";
  return { id: u.id, display_name: name };
});

const { error: upErr } = await sb.from("profiles").upsert(rows);
if (upErr) { console.error("upsert failed:", upErr.message); process.exit(1); }
console.log(`✅ backfilled ${rows.length} profiles`);
rows.forEach((r) => console.log(`  ${r.id.slice(0, 8)}… -> ${r.display_name}`));
