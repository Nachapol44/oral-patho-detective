import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sr = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = createClient(url, sr, { auth: { persistSession: false } });

const { data: cases, error } = await sb.from("cases").select("id, history");
if (error) { console.error("select failed:", error.message); process.exit(1); }

for (const c of cases) {
  const h = c.history;
  if (typeof h === "string") { console.log(`#${c.id} already text — skip`); continue; }
  if (!Array.isArray(h)) { console.log(`#${c.id} history is ${h === null ? "null" : typeof h} — skip`); continue; }

  const text = h
    .map((x) => (typeof x === "string" ? x : x.answer || x.question || ""))
    .map((s) => String(s).trim())
    .filter(Boolean)
    .join("\n");

  const { error: e } = await sb.from("cases").update({ history: text }).eq("id", c.id);
  if (e) console.error(`#${c.id} update failed:`, e.message);
  else console.log(`#${c.id} -> ${JSON.stringify(text)}`);
}
console.log("done");
