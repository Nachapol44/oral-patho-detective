import { notFound } from "next/navigation";
import { Mitr, IBM_Plex_Sans_Thai_Looped, IBM_Plex_Mono, Itim } from "next/font/google";
import StyleBoard from "./StyleBoard";

// Dev-only style board — "Cozy Detective" direction. 404 on the live (production) site.
// Self-contained: tokens live in StyleBoard.jsx (mirroring tailwind.config.js);
// nothing here touches globals.css or the real game pages.
//
// Fonts — all Google Fonts, SIL Open Font License 1.1:
//   Mitr (Cadson Demak)                      headings, Thai + Latin, rounded and friendly
//   IBM Plex Sans Thai Looped (IBM)          body: looped Thai is the easiest to read in long case text
//   IBM Plex Mono (IBM)                      codes and numbers (CASE 01, IP, timer)
//   Itim (Cadson Demak)                      handwritten notes only (the player's sticky notes)
export const metadata = { title: "Style — Cozy Detective" };

const head = Mitr({ subsets: ["thai", "latin"], weight: ["400", "500", "600"], display: "swap", variable: "--cz-head" });
const body = IBM_Plex_Sans_Thai_Looped({ subsets: ["thai", "latin"], weight: ["400", "500", "600"], display: "swap", variable: "--cz-body" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500", "600"], display: "swap", variable: "--cz-mono" });
const hand = Itim({ subsets: ["thai", "latin"], weight: ["400"], display: "swap", variable: "--cz-hand" });

export default function Page() {
  // hidden on the live site only: open in dev and on Vercel preview deployments
  const live = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
  if (live) notFound();
  // case 1 images from our own Supabase bucket (the same files the game uses)
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const img = (p) => (base ? `${base}/storage/v1/object/public/image/${p}` : "");
  const images = { clinical: img("clinical/1_clinical.png"), xray: img("xray/1_xray.png"), histo: img("histo/1_histo.png") };
  return (
    <div className={[head.variable, body.variable, mono.variable, hand.variable].join(" ")} style={{ background: "#faf9fc", minHeight: "100vh", position: "relative", zIndex: 1 }}>
      <StyleBoard images={images} />
    </div>
  );
}
