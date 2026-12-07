"use client";

import { useEffect, useRef, useState } from "react";
import Character2D from "@/components/game/Character2D";   // our own case-1 puppet (transparent parts)
import { PatientBust } from "@/components/game/PatientBust";

/* =====================================================================
   Cozy Detective — style board (dev only)
   Principles: the case folder is the main frame (tabs on top) · evidence
   is tangible paper you lay side by side · the verdict is a sentence you
   complete · soft brutalist: clickable = ink border + hard shadow,
   static = no shadow.
   Colours = tailwind.config.js tokens only. Character art = our own
   (public/characters/case1). Icons = Lucide (ISC licence, lucide.dev),
   redrawn inline as SVG paths. The logo mark is our own drawing.
   ===================================================================== */

const T = {
  purple: "#710193", purpleDeep: "#580173", purpleSoft: "#f4e9fa", purpleRing: "#e9d4f3",
  page: "#faf9fc", surface: "#ffffff", line: "#e9e4f0", ink: "#221b29", muted: "#6f6781",
  amber: "#b45309", amberSoft: "#fdf2e2", ok: "#15803d", bad: "#dc2626",
  mint: "#C5E6B5", blush: "#F4A3A3",
};

/* ---------- WCAG contrast ---------- */
function lum(hex) {
  const n = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const grade = (r) => (r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA large" : "fail");

/* ---------- icons: Lucide (ISC) path data ---------- */
const ICONS = {
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  folder: <path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />,
  lock: <><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  unlock: <><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 9.9-1" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  bulb: <><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></>,
  timer: <><path d="M10 2h4" /><path d="m12 14 3-3" /><circle cx="12" cy="14" r="8" /></>,
  home: <><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
  trophy: <><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></>,
  clip: <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />,
  zoom: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /><path d="M11 8v6" /><path d="M8 11h6" /></>,
  pin: <><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></>,
  star: <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />,
  chev: <path d="m9 18 6-6-6-6" />,
  arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  okc: <><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  spin: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
  user: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  steth: <><path d="M11 2v2" /><path d="M5 2v2" /><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1" /><path d="M8 15a6 6 0 0 0 12 0v-3" /><circle cx="20" cy="10" r="2" /></>,
  micro: <><path d="M6 18h8" /><path d="M3 22h18" /><path d="M14 22a7 7 0 1 0 0-14h-1" /><path d="M9 14h2" /><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z" /><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" /></>,
  scan: <><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></>,
  record: <><rect width="8" height="4" x="8" y="2" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="M12 11h4" /><path d="M12 16h4" /><path d="M8 11h.01" /><path d="M8 16h.01" /></>,
  gavel: <><path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" /><path d="m16 16 6-6" /><path d="m8 8 6-6" /><path d="m9 7 8 8" /><path d="m21 11-8-8" /></>,
  report: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M16 13H8" /><path d="M16 17H8" /><path d="M10 9H8" /></>,
  reset: <><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></>,
  image: <><rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></>,
  notebook: <><path d="M2 6h4" /><path d="M2 10h4" /><path d="M2 14h4" /><path d="M2 18h4" /><rect width="16" height="20" x="4" y="2" rx="2" /><path d="M16 2v20" /></>,
};
function Icon({ n, s = 18, w = 2, className, style }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{ICONS[n]}</svg>
  );
}

/* our own mark: a magnifier whose lens holds a molar */
function Mark({ s = 44 }) {
  return (
    <svg aria-hidden="true" width={s} height={s} viewBox="0 0 48 48">
      <rect x="1.5" y="1.5" width="45" height="45" rx="13" fill={T.purple} stroke={T.ink} strokeWidth="3" />
      <circle cx="21" cy="21" r="11" fill="#fff" stroke={T.ink} strokeWidth="3" />
      <path d="M29 29l9 9" stroke={T.ink} strokeWidth="5" strokeLinecap="round" />
      <path d="M17.2 15.4c-2 0-3.2 1.6-3.2 3.6 0 2.6 1 4.4 1.6 7.1.3 1.2 1.8 1.2 2.1 0 .4-1.7.8-3.2 1.5-3.2h1.6c.7 0 1.1 1.5 1.5 3.2.3 1.2 1.8 1.2 2.1 0 .6-2.7 1.6-4.5 1.6-7.1 0-2-1.2-3.6-3.2-3.6-.9 0-1.6.5-2.4.5s-1.4-.5-2.2-.5z" fill={T.purpleSoft} stroke={T.purple} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/* our own placeholder art, used when the case photo can't load */
function FallbackArt({ kind }) {
  if (kind === "xray") return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <defs><radialGradient id="cz-xr" cx="50%" cy="45%" r="70%"><stop offset="0" stopColor="#3a3a44" /><stop offset="1" stopColor="#0e0d12" /></radialGradient></defs>
      <rect width="160" height="120" fill="url(#cz-xr)" />
      <path d="M20 95c15-30 35-48 60-50s45 20 60 50" fill="none" stroke="#c9c6d2" strokeWidth="10" opacity=".55" />
      <ellipse cx="82" cy="58" rx="22" ry="15" fill="#0b0a0f" stroke="#8c8898" strokeWidth="2" opacity=".9" />
      {[40, 58, 104, 122].map((x) => <rect key={x} x={x - 6} y="62" width="12" height="30" rx="5" fill="#e8e6ee" opacity=".8" />)}
    </svg>
  );
  if (kind === "histo") return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <rect width="160" height="120" fill="#f6dbe8" />
      {Array.from({ length: 46 }).map((_, i) => { const x = (i * 37) % 160, y = (i * 53) % 120; return <circle key={i} cx={x} cy={y} r={3 + (i % 3)} fill={i % 4 ? "#7b3f8f" : "#b56aa8"} opacity=".75" />; })}
      <path d="M0 70c30-20 60 10 90-8s50-10 70 4" fill="none" stroke="#e8b3cf" strokeWidth="14" opacity=".8" />
    </svg>
  );
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <rect width="160" height="120" fill="#e9a6a6" />
      <path d="M0 0h160v38c-30 10-50 6-80 6S30 48 0 38z" fill="#f2f0ea" />
      <ellipse cx="86" cy="78" rx="34" ry="24" fill="#d98a8f" stroke="#c46f78" strokeWidth="2" />
      <ellipse cx="78" cy="70" rx="10" ry="6" fill="#f0bcbc" opacity=".8" />
    </svg>
  );
}
function CaseImage({ src, kind, alt }) {
  const [bad, setBad] = useState(!src);
  return bad
    ? <div className="cz-art" role="img" aria-label={alt + " (placeholder)"}><FallbackArt kind={kind} /></div>
    : <img className="cz-art" src={src} alt={alt} onError={() => setBad(true)} />;
}

/* patient portrait: the case-1 puppet bust; other patients get a neutral silhouette */
function Portrait({ size = 64, ring = T.mint, mood = "calm", who = 1 }) {
  return (
    <span className="cz-portrait" style={{ width: size, height: size, background: ring }}>
      {who === 1
        ? <PatientBust id={1} mood={mood} zoom={1.55} top="2%" />
        : <span className="cz-sil"><Icon n="user" s={Math.round(size * 0.5)} w={1.8} /></span>}
    </span>
  );
}

const IP = ({ v, big }) => (
  <span className={"cz-ip" + (big ? " big" : "")}><Icon n="bulb" s={big ? 18 : 15} /><b>{v}</b><span>IP</span></span>
);

function Section({ n, title, note, children }) {
  return (
    <section className="cz-sec" aria-labelledby={`cz-s${n}`}>
      <div className="cz-sec-h">
        <span className="cz-sec-n">{String(n).padStart(2, "0")}</span>
        <h2 id={`cz-s${n}`}>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      {children}
    </section>
  );
}

/* ---------- data ---------- */
const SWATCHES = [
  ["purple", T.purple, "#ffffff", "white text"],
  ["purple.deep", T.purpleDeep, "#ffffff", "white text"],
  ["purple.soft", T.purpleSoft, T.purple, "purple text"],
  ["purple.ring", T.purpleRing, T.ink, "ink text"],
  ["page", T.page, T.muted, "muted text"],
  ["surface", T.surface, T.ink, "ink text"],
  ["ink", T.ink, "#ffffff", "white text"],
  ["muted", T.muted, "#ffffff", "white text"],
  ["amber", T.amber, "#ffffff", "white text"],
  ["amber.soft", T.amberSoft, T.amber, "amber text"],
  ["ok", T.ok, "#ffffff", "white text"],
  ["bad", T.bad, "#ffffff", "white text"],
  ["mint (accent)", T.mint, T.ink, "ink text"],
  ["blush (accent)", T.blush, T.ink, "ink text"],
];
const STEPS = [
  { k: "Record", i: "record" }, { k: "Clinical", i: "steth" }, { k: "X-ray", i: "scan" },
  { k: "Histo", i: "micro" }, { k: "Verdict", i: "gavel" }, { k: "Report", i: "report" },
];
const BLANKS = [
  { id: "site", cat: "Site", answer: "Hard palate" },
  { id: "xray", cat: "Radiograph", answer: "Cupped-out bone erosion" },
  { id: "histo", cat: "Histology", answer: "Ducts in chondromyxoid stroma" },
  { id: "dx", cat: "Diagnosis", answer: "Pleomorphic adenoma" },
];
const BANK = {
  Site: ["Hard palate", "Buccal mucosa", "Floor of mouth"],
  Radiograph: ["Cupped-out bone erosion", "Multilocular radiolucency", "Sunburst pattern"],
  Histology: ["Ducts in chondromyxoid stroma", "Palisaded ameloblast-like cells", "Mucin pool with granulation tissue"],
  Diagnosis: ["Pleomorphic adenoma", "Ameloblastoma", "Mucocele"],
};

/* =====================================================================
   Board
   ===================================================================== */
export default function StyleBoard({ images }) {
  const [fileTab, setFileTab] = useState("Profile");
  const [unlocked, setUnlocked] = useState({ clinical: true });
  const [pinned, setPinned] = useState({ clinical: true, xray: true });
  const [ip, setIp] = useState(12);
  const [fill, setFill] = useState({ site: "Hard palate" });
  const [active, setActive] = useState("xray");
  const [checked, setChecked] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null); // evidence key awaiting unlock
  const [zoom, setZoom] = useState(null);

  const toast = (kind, text) => {
    const id = Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  };
  const doUnlock = (k) => {
    if (ip < 2) { toast("bad", "Not enough IP — solve a quiz to earn more."); setModal(null); return; }
    setIp((v) => v - 2); setUnlocked((u) => ({ ...u, [k]: true })); setModal(null);
    toast("ip", "−2 IP · reading unlocked");
  };
  const pick = (word) => {
    if (checked) setChecked(false);
    const target = active || BLANKS.find((b) => !fill[b.id])?.id;
    if (!target) return;
    const next = { ...fill, [target]: word };
    setFill(next);
    setActive(BLANKS.find((b) => !next[b.id])?.id || null);
  };
  const used = new Set(Object.values(fill));
  const allFilled = BLANKS.every((b) => fill[b.id]);

  const EVIDENCE = [
    { k: "clinical", title: "Clinical photo", sub: "Intraoral photo", icon: "steth", kind: "clinical", tilt: -1.2,
      text: <>ก้อนนูน ผิวเรียบ <mark>ขอบเขตชัด</mark> ขนาดประมาณ 2 ซม. เยื่อบุคลุมสีปกติ คลำได้แข็งยืดหยุ่น ไม่เจ็บ</> },
    { k: "xray", title: "Radiograph", sub: "Periapical view", icon: "scan", kind: "xray", tilt: 0.8, cost: 2,
      text: <>พบ<mark>เงาโปร่งรังสีขอบเขตชัด</mark> ขอบเรียบ ไม่พบการละลายของรากฟันหรือการทำลายกระดูกแบบลุกลาม</> },
    { k: "histo", title: "Histopathology", sub: "H&E · ×100", icon: "micro", kind: "histo", tilt: -0.6, cost: 2,
      text: <>มีเปลือกหุ้มบางส่วน พบ<mark>ท่อเล็ก ๆ ของ epithelial และ myoepithelial cells</mark> แทรกอยู่ใน stroma ชนิด chondromyxoid</> },
  ];

  return (
    <main className="cz">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* ============ intro ============ */}
      <header className="cz-hero">
        <div className="cz-hero-l">
          <span className="cz-eyebrow">DEV · STYLE BOARD</span>
          <h1>Cozy Detective</h1>
          <p lang="th">เกมสืบคดีพยาธิวิทยาช่องปาก ที่อบอุ่นเหมือนสมุดจดของนักสืบ — ชัดเจน อ่านง่าย และจับต้องได้</p>
          <ul className="cz-principles">
            <li><Icon n="folder" s={16} /> Case folder is the frame, tabs on top</li>
            <li><Icon n="clip" s={16} /> Evidence = paper you can compare</li>
            <li><Icon n="gavel" s={16} /> Verdict = complete the sentence</li>
            <li><Icon n="star" s={16} /> Clickable has ink + hard shadow; static has none</li>
          </ul>
        </div>
        <div className="cz-hero-r" aria-hidden="true">
          <div className="cz-hero-card"><Mark s={56} /><span>Oral Patho<br />Detective</span></div>
        </div>
      </header>

      {/* ============ foundations ============ */}
      <Section n={0} title="Foundations" note="Brand tokens from tailwind.config.js, with the WCAG ratio of the text colour each one is paired with.">
        <div className="cz-swatches">
          {SWATCHES.map(([name, bg, fg, pair]) => {
            const r = ratio(bg, fg);
            return (
              <div key={name} className="cz-sw">
                <div className="cz-sw-chip" style={{ background: bg, color: fg }}>Aa ก</div>
                <div className="cz-sw-meta">
                  <b>{name}</b><code>{bg}</code>
                  <span className={"cz-grade " + (r >= 4.5 ? "ok" : r >= 3 ? "mid" : "no")}>{r.toFixed(1)} · {grade(r)}</span>
                  <small>{pair}</small>
                </div>
              </div>
            );
          })}
        </div>

        <div className="cz-type">
          <div><span className="cz-tlabel">Display · Mitr 600</span><div className="cz-t-display">Case 01 · คดีก้อนที่เพดาน</div></div>
          <div><span className="cz-tlabel">Heading · Mitr 500</span><div className="cz-t-h">Patient File · แฟ้มผู้ป่วย</div></div>
          <div><span className="cz-tlabel">Body · IBM Plex Sans Thai Looped 400, 16/1.75</span>
            <p className="cz-t-body" lang="th">ผู้ป่วยหญิงอายุ 34 ปี มาด้วยก้อนที่เพดานปากโตขึ้นช้า ๆ ประมาณ 6 เดือน ไม่มีอาการเจ็บปวด ไม่มีประวัติบาดเจ็บ ใช้ฟันปลอมหรือสูบบุหรี่</p>
            <p className="cz-t-body">A 34-year-old woman with a slow-growing, painless palatal swelling for 6 months.</p></div>
          <div className="cz-type-row">
            <div><span className="cz-tlabel">Label · Plex Mono 600</span><div className="cz-t-mono">CASE 01 · 04:32 · 12 IP</div></div>
            <div><span className="cz-tlabel">Note · Itim (player notes only)</span><div className="cz-t-hand" lang="th">โตช้า ไม่เจ็บ → benign?</div></div>
          </div>
        </div>

        <div className="cz-rule">
          <div>
            <button className="cz-btn primary" type="button">Open file <Icon n="arrow" s={17} /></button>
            <p><b>Clickable</b> — 2px ink border, hard 3px shadow. Lifts on hover, presses flat.</p>
          </div>
          <div>
            <div className="cz-static">Chief complaint<br /><span lang="th">ก้อนที่เพดานปาก</span></div>
            <p><b>Static</b> — soft purple ring border, no shadow. Never looks pressable.</p>
          </div>
        </div>
      </Section>

      {/* ============ 1 home ============ */}
      <Section n={1} title="Home" note="One clear action. The patient waits beside the desk; the case folder holds the menu.">
        <div className="cz-screen cz-desk">
          <div className="cz-home-top">
            <span className="cz-profile"><Portrait size={34} ring={T.purpleSoft} /><span><b>Detective Mint</b><small>Year 4 · DDS</small></span></span>
            <IP v={ip} />
          </div>
          <div className="cz-home">
            <div className="cz-folder cz-home-folder">
              <div className="cz-tabs" role="presentation">
                <span className="cz-tab on">Menu</span>
              </div>
              <div className="cz-sticky" lang="th"><span className="cz-tape" />เคสใหม่ปลดล็อกแล้ว!<br /><b>Case 04</b></div>
              <div className="cz-folder-body">
                <div className="cz-logo"><Mark s={52} /><div><div className="cz-logo-1">Oral Patho</div><div className="cz-logo-2">Detective</div></div></div>
                <p className="cz-home-tag" lang="th">ตรวจ · ถ่ายภาพรังสี · ส่องกล้อง · วินิจฉัย</p>
                <div className="cz-home-btns">
                  <button className="cz-btn primary lg" type="button"><Icon n="folder" s={20} /> Open case files</button>
                  <button className="cz-btn secondary" type="button">Continue · Case 03 <Icon n="chev" s={17} /></button>
                  <div className="cz-home-row">
                    <button className="cz-btn secondary" type="button"><Icon n="trophy" s={17} /> Ranking</button>
                    <button className="cz-btn secondary" type="button"><Icon n="notebook" s={17} /> How to play</button>
                  </div>
                </div>
              </div>
            </div>
            <div className="cz-home-char">
              <div className="cz-bubble" lang="th">หมอคะ วันนี้ช่วยดูก้อนในปากให้หน่อยนะคะ</div>
              <div className="cz-home-pup" role="img" aria-label="Patient of Case 01"><Character2D character={1} mood="worried" height={340} /></div>
            </div>
          </div>
        </div>
      </Section>

      {/* ============ 2 stage cards ============ */}
      <Section n={2} title="Stage card" note="A case folder per patient. Ready = clickable. Solved keeps the stamp. Locked is flat and says why.">
        <div className="cz-stages">
          <button type="button" className="cz-stage ready">
            <span className="cz-stage-tab">CASE 01</span>
            <span className="cz-stage-body">
              <Portrait size={64} />
              <span className="cz-stage-txt">
                <b lang="th">หญิง 34 ปี</b>
                <span lang="th">ก้อนที่เพดานปาก โตช้า 6 เดือน</span>
              </span>
            </span>
            <span className="cz-stage-meta"><span><Icon n="timer" s={14} /> 6:00</span><span className="cz-diff" aria-label="Difficulty 1 of 3"><i className="on" /><i /><i /></span><span className="cz-go">Open <Icon n="chev" s={15} /></span></span>
          </button>
          <button type="button" className="cz-stage solved">
            <span className="cz-stage-tab">CASE 02</span>
            <span className="cz-stamp">SOLVED</span>
            <span className="cz-stage-body">
              <Portrait size={64} ring={T.blush} who={2} />
              <span className="cz-stage-txt">
                <b lang="th">ชาย 41 ปี</b>
                <span lang="th">ขากรรไกรล่างบวม ไม่เจ็บ</span>
              </span>
            </span>
            <span className="cz-stage-meta"><span className="cz-stars" aria-label="2 of 3 stars"><Icon n="star" s={16} className="on" /><Icon n="star" s={16} className="on" /><Icon n="star" s={16} /></span><span className="cz-best">Best 82</span><span className="cz-go">Replay <Icon n="reset" s={14} /></span></span>
          </button>
          <div className="cz-stage locked" aria-disabled="true">
            <span className="cz-stage-tab">CASE 03</span>
            <span className="cz-stage-body">
              <span className="cz-portrait lockface"><Icon n="lock" s={26} /></span>
              <span className="cz-stage-txt">
                <b>Locked</b>
                <span>Finish Case 02 to open this file</span>
              </span>
            </span>
          </div>
        </div>
      </Section>

      {/* ============ 3 game header ============ */}
      <Section n={3} title="Game header" note="Six steps of the investigation, the IP purse and the clock. On phones only the current step keeps its label.">
        <div className="cz-gh">
          <button className="cz-icon-btn" type="button" aria-label="Leave case"><Icon n="home" s={20} /></button>
          <div className="cz-gh-case"><span className="cz-mono-tag">CASE 01</span><b>X-ray room</b></div>
          <ol className="cz-steps" aria-label="Investigation progress">
            {STEPS.map((s, i) => {
              const st = i < 2 ? "done" : i === 2 ? "now" : "next";
              return (
                <li key={s.k} className={"cz-step " + st} aria-current={st === "now" ? "step" : undefined}>
                  <span className="cz-step-dot">{st === "done" ? <Icon n="check" s={14} w={3} /> : <Icon n={s.i} s={14} />}</span>
                  <span className="cz-step-l">{s.k}</span>
                  {st === "done" && <span className="sr-only"> (done)</span>}
                </li>
              );
            })}
          </ol>
          <div className="cz-gh-r">
            <IP v={ip} />
            <span className="cz-timer" role="timer" aria-label="4 minutes 32 seconds left"><Icon n="timer" s={16} />4:32</span>
          </div>
        </div>
      </Section>

      {/* ============ 4 patient file ============ */}
      <Section n={4} title="Patient File" note="Tabs sit on top of the folder. The open tab is part of the paper (static); the others are pressable.">
        <div className="cz-folder">
          <div className="cz-tabs" role="tablist" aria-label="Patient file">
            {["Profile", "History", "Exam notes", "Evidence · 3"].map((t) => (
              <button key={t} role="tab" type="button" aria-selected={fileTab === t} className={"cz-tab" + (fileTab === t ? " on" : "")} onClick={() => setFileTab(t)}>{t}</button>
            ))}
          </div>
          <div className="cz-folder-body cz-pf" role="tabpanel" aria-label={fileTab}>
            <div className="cz-pf-card">
              <div className="cz-pf-photo" role="img" aria-label="Patient portrait"><PatientBust id={1} mood="calm" zoom={1.25} top="4%" /></div>
              <div className="cz-pf-name" lang="th">นางสาว ก. <small>(นามสมมติ)</small></div>
              <div className="cz-tags">
                <span className="cz-tag">F · 34 y</span><span className="cz-tag">Teacher</span>
                <span className="cz-tag mint">Non-smoker</span><span className="cz-tag blush">No allergy</span>
              </div>
            </div>
            <div className="cz-pf-main">
              <dl className="cz-fields">
                <div><dt>Chief complaint</dt><dd lang="th">“มีก้อนที่เพดานปาก ไม่เจ็บ แต่รู้สึกว่าใหญ่ขึ้น”</dd></div>
                <div><dt>Present illness</dt><dd lang="th">สังเกตเห็นก้อนเมื่อประมาณ 6 เดือนก่อน ค่อย ๆ โตขึ้นช้า ๆ ไม่มีหนอง ไม่มีเลือดออก กลืนและพูดได้ปกติ</dd></div>
                <div><dt>Medical history</dt><dd lang="th">ปฏิเสธโรคประจำตัว ไม่มียาที่ใช้ประจำ</dd></div>
              </dl>
              <div className="cz-sticky inline" lang="th"><span className="cz-tape" />โตช้า + ไม่เจ็บ → นึกถึง benign ก่อน<br />ถามเรื่องชาที่ริมฝีปากด้วย</div>
            </div>
          </div>
        </div>
      </Section>

      {/* ============ 5 evidence ============ */}
      <Section n={5} title="Evidence card" note="Images are always free. The written reading costs IP. Pin cards to compare them side by side on the desk.">
        <div className="cz-mat">
          <div className="cz-mat-bar">
            <span><Icon n="pin" s={15} /> Compare tray · {Object.values(pinned).filter(Boolean).length} pinned</span>
            <IP v={ip} />
          </div>
          <div className="cz-evs">
            {EVIDENCE.map((e) => {
              const open = !!unlocked[e.k];
              return (
                <article key={e.k} className={"cz-ev" + (pinned[e.k] ? " pinned" : "")} style={{ "--tilt": `${e.tilt}deg` }} aria-labelledby={`ev-${e.k}`}>
                  <span className="cz-ev-clip"><Icon n="clip" s={26} w={2.2} /></span>
                  <button type="button" className="cz-ev-photo" onClick={() => setZoom(e)} aria-label={`Zoom ${e.title}`}>
                    <CaseImage src={images[e.kind]} kind={e.kind} alt={e.title} />
                    <span className="cz-free"><Icon n="image" s={13} /> Image · free</span>
                    <span className="cz-zoom"><Icon n="zoom" s={16} /></span>
                  </button>
                  <div className="cz-ev-h">
                    <span className="cz-ev-ic"><Icon n={e.icon} s={16} /></span>
                    <div><h3 id={`ev-${e.k}`}>{e.title}</h3><small>{e.sub}</small></div>
                    <button type="button" className={"cz-pin" + (pinned[e.k] ? " on" : "")} aria-pressed={!!pinned[e.k]} aria-label={(pinned[e.k] ? "Unpin " : "Pin ") + e.title} onClick={() => setPinned((p) => ({ ...p, [e.k]: !p[e.k] }))}><Icon n="pin" s={16} /></button>
                  </div>
                  {open ? (
                    <p className="cz-ev-text" lang="th">{e.text}</p>
                  ) : (
                    <div className="cz-ev-locked">
                      <div className="cz-ghost-lines" aria-hidden="true"><i /><i /><i style={{ width: "62%" }} /></div>
                      <button type="button" className="cz-btn ipcost sm" onClick={() => setModal(e)}>
                        <Icon n="lock" s={15} /> Unlock reading <span className="cz-cost"><Icon n="bulb" s={13} />{e.cost}</span>
                      </button>
                    </div>
                  )}
                  {open && e.k === "clinical" && <span className="cz-key"><Icon n="star" s={12} /> Key evidence</span>}
                </article>
              );
            })}
          </div>
        </div>
      </Section>

      {/* ============ 6 verdict ============ */}
      <Section n={6} title="Verdict" note="Complete the sentence. Tap a blank, then tap a word card. Words come from the evidence you collected.">
        <div className="cz-verdict">
          <div className="cz-nb">
            <div className="cz-nb-h"><Icon n="gavel" s={18} /> Your verdict · Case 01</div>
            <p className="cz-sentence" lang="th">
              ผู้ป่วยมีก้อนโตช้า ไม่เจ็บ ที่ <Blank b={BLANKS[0]} {...{ fill, active, setActive, checked, setFill }} />
              {" "}ภาพรังสีพบ <Blank b={BLANKS[1]} {...{ fill, active, setActive, checked, setFill }} />
              {" "}และภาพทางจุลพยาธิวิทยาพบ <Blank b={BLANKS[2]} {...{ fill, active, setActive, checked, setFill }} />
              {" "}จึงวินิจฉัยว่าเป็น <Blank b={BLANKS[3]} {...{ fill, active, setActive, checked, setFill }} />
            </p>
            {checked && (
              <div className={"cz-result " + (BLANKS.every((b) => fill[b.id] === b.answer) ? "ok" : "bad")} role="status">
                <Icon n={BLANKS.every((b) => fill[b.id] === b.answer) ? "okc" : "alert"} s={18} />
                {BLANKS.every((b) => fill[b.id] === b.answer)
                  ? "Case closed — every part of your reasoning holds."
                  : `${BLANKS.filter((b) => fill[b.id] === b.answer).length} of 4 correct. Tap a red blank to change it.`}
              </div>
            )}
            <div className="cz-nb-actions">
              <button className="cz-btn ghost" type="button" onClick={() => { setFill({}); setActive("site"); setChecked(false); }}><Icon n="reset" s={16} /> Clear</button>
              <button className="cz-btn primary" type="button" disabled={!allFilled} onClick={() => setChecked(true)}>Submit verdict <Icon n="gavel" s={17} /></button>
            </div>
          </div>
          <div className="cz-bank" aria-label="Word cards">
            {Object.entries(BANK).map(([cat, words]) => (
              <div key={cat} className="cz-bank-g">
                <div className="cz-bank-l">{cat}{active && BLANKS.find((b) => b.id === active)?.cat === cat && <span className="cz-now">for this blank</span>}</div>
                <div className="cz-bank-w">
                  {words.map((w) => (
                    <button key={w} type="button" className={"cz-word" + (used.has(w) ? " used" : "")} disabled={used.has(w)} onClick={() => pick(w)}>{w}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ============ 7 buttons ============ */}
      <Section n={7} title="Buttons" note="All states. Hover lifts 1px, pressed sinks flat, focus adds a 3px purple ring, disabled drops the shadow.">
        <div className="cz-btn-grid" role="table" aria-label="Button states">
          <div className="cz-bg-h" role="row">
            <span role="columnheader" />
            {["Default", "Hover", "Pressed", "Focus", "Disabled", "Loading"].map((s) => <span key={s} role="columnheader">{s}</span>)}
          </div>
          {[
            ["primary", "Open file", "Primary"], ["secondary", "Record", "Secondary"], ["ipcost", "Unlock", "IP cost"],
            ["danger", "Leave case", "Danger"], ["ghost", "Clear", "Text"],
          ].map(([v, label, name]) => (
            <div key={v} className="cz-bg-r" role="row">
              <span role="rowheader" className="cz-bg-name">{name}</span>
              {["", "is-hover", "is-press", "is-focus", "dis", "load"].map((st) => (
                <span key={st} role="cell">
                  <button type="button" className={`cz-btn ${v} sm ${st}`} disabled={st === "dis" || st === "load"} aria-busy={st === "load" || undefined}>
                    {st === "load" ? <><Icon n="spin" s={15} className="cz-spin" /> Saving</> : <>{label}{v === "ipcost" && <span className="cz-cost"><Icon n="bulb" s={12} />2</span>}</>}
                  </button>
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="cz-btn-extra">
          <button className="cz-icon-btn" type="button" aria-label="Home"><Icon n="home" s={20} /></button>
          <button className="cz-icon-btn" type="button" aria-label="Patient file"><Icon n="folder" s={20} /></button>
          <button className="cz-icon-btn" type="button" aria-label="Notebook"><Icon n="notebook" s={20} /></button>
          <span className="cz-note">Icon buttons: 44 × 44, always with an aria-label. Minimum tap target everywhere is 44px.</span>
        </div>
      </Section>

      {/* ============ 8 toast + 9 modal ============ */}
      <Section n={8} title="Toast & modal" note="Toasts confirm and fade on their own (role=status). The modal is only for spending IP or leaving the case.">
        <div className="cz-tm">
          <div className="cz-toasts-static">
            <div className="cz-toast ok"><Icon n="okc" s={20} /><span>Clinical photo filed to the case folder</span></div>
            <div className="cz-toast ip"><Icon n="bulb" s={20} /><span><b>−2 IP</b> · Radiograph reading unlocked</span></div>
            <div className="cz-toast bad"><Icon n="alert" s={20} /><span>Couldn&apos;t save. Check your connection.</span></div>
            <div className="cz-demo">
              <button className="cz-btn secondary sm" type="button" onClick={() => toast("ok", "Evidence filed to the case folder")}>Show toast</button>
              <button className="cz-btn ipcost sm" type="button" onClick={() => setModal(EVIDENCE[1])}>Open modal <span className="cz-cost"><Icon n="bulb" s={12} />2</span></button>
            </div>
          </div>
          <ModalCard ev={EVIDENCE[1]} ip={ip} preview />
        </div>
      </Section>

      <footer className="cz-foot">
        Fonts: Mitr, IBM Plex Sans Thai Looped, IBM Plex Mono, Itim — Google Fonts, SIL OFL 1.1 · Icons: Lucide, ISC · Character and case images: our own.
      </footer>

      {/* live toast stack */}
      <div className="cz-toast-live" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={"cz-toast " + t.kind}><Icon n={t.kind === "ok" ? "okc" : t.kind === "ip" ? "bulb" : "alert"} s={20} /><span>{t.text}</span></div>
        ))}
      </div>

      {modal && <LiveModal onClose={() => setModal(null)}><ModalCard ev={modal} ip={ip} onCancel={() => setModal(null)} onConfirm={() => doUnlock(modal.k)} /></LiveModal>}
      {zoom && (
        <LiveModal onClose={() => setZoom(null)}>
          <div className="cz-zoombox">
            <CaseImage src={images[zoom.kind]} kind={zoom.kind} alt={zoom.title} />
            <div className="cz-zoombar"><b>{zoom.title}</b><span>{zoom.sub}</span><button className="cz-btn secondary sm" type="button" onClick={() => setZoom(null)}>Close</button></div>
          </div>
        </LiveModal>
      )}
    </main>
  );
}

function Blank({ b, fill, active, setActive, checked, setFill }) {
  const v = fill[b.id];
  const state = checked && v ? (v === b.answer ? "right" : "wrong") : active === b.id ? "focus" : v ? "filled" : "empty";
  return (
    <button type="button" className={"cz-blank " + state} aria-label={`${b.cat} blank: ${v || "empty"}${checked && v ? (v === b.answer ? ", correct" : ", wrong") : ""}`}
      onClick={() => { if (v && active === b.id) setFill((f) => { const n = { ...f }; delete n[b.id]; return n; }); setActive(b.id); }}>
      {v ? <span lang="en">{v}</span> : <span className="cz-blank-ph">{b.cat}</span>}
      {state === "right" && <Icon n="check" s={14} w={3} />}
      {state === "wrong" && <Icon n="x" s={14} w={3} />}
    </button>
  );
}

function ModalCard({ ev, ip, preview, onCancel, onConfirm }) {
  const after = ip - (ev.cost || 2);
  return (
    <div className={"cz-modal" + (preview ? " preview" : "")}>
      <div className="cz-modal-tab">IP</div>
      <h3 id={preview ? undefined : "cz-modal-t"}>Unlock the {ev.title.toLowerCase()} reading?</h3>
      <p>The image stays free. The written reading costs <b>{ev.cost || 2} IP</b> and stays in your case folder.</p>
      <div className="cz-ipmath">
        <IP v={ip} big /><Icon n="arrow" s={18} /><IP v={Math.max(0, after)} big />
      </div>
      <div className="cz-modal-a">
        <button className="cz-btn secondary" type="button" onClick={onCancel}>Keep looking</button>
        <button className="cz-btn primary" type="button" onClick={onConfirm} autoFocus={!preview} disabled={after < 0}>Unlock <span className="cz-cost on-dark"><Icon n="bulb" s={13} />{ev.cost || 2}</span></button>
      </div>
    </div>
  );
}

function LiveModal({ children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    const k = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); opener && opener.focus && opener.focus(); };
  }, [onClose]);
  return (
    <div className="cz-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="cz-modal-t" className="cz-dialog">{children}</div>
    </div>
  );
}

/* =====================================================================
   CSS
   ===================================================================== */
const CSS = `
.cz{
  --purple:${T.purple};--purple-deep:${T.purpleDeep};--purple-soft:${T.purpleSoft};--purple-ring:${T.purpleRing};
  --page:${T.page};--surface:#fff;--line:${T.line};--ink:${T.ink};--muted:${T.muted};
  --amber:${T.amber};--amber-soft:${T.amberSoft};--ok:${T.ok};--ok-soft:#e8f5ec;--bad:${T.bad};--bad-soft:#fdeded;
  --mint:${T.mint};--blush:${T.blush};
  --hard:3px 3px 0 var(--ink);--hard-up:4px 4px 0 var(--ink);--hard-in:1px 1px 0 var(--ink);
  --r:14px;--r-lg:20px;--r-sm:10px;
  --f-head:var(--cz-head),"IBM Plex Sans Thai",sans-serif;--f-body:var(--cz-body),"IBM Plex Sans Thai",sans-serif;
  --f-mono:var(--cz-mono),ui-monospace,monospace;--f-hand:var(--cz-hand),cursive;
  min-height:100vh;background:var(--page);color:var(--ink);font-family:var(--f-body);font-size:16px;line-height:1.6;
  padding:40px clamp(16px,4vw,56px) 80px;max-width:1240px;margin:0 auto;
}
.cz *{box-sizing:border-box}
.cz [lang="th"]{line-height:1.75}
.cz h1,.cz h2,.cz h3{font-family:var(--f-head);font-weight:500;margin:0;line-height:1.3}
.cz button{font-family:inherit}
.cz :focus-visible{outline:3px solid var(--purple);outline-offset:3px}
.cz .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* hero */
.cz-hero{display:grid;grid-template-columns:1fr auto;gap:32px;align-items:center;margin-bottom:56px}
.cz-eyebrow{font-family:var(--f-mono);font-size:12px;letter-spacing:.12em;color:var(--purple);font-weight:600}
.cz-hero h1{font-size:clamp(40px,6vw,64px);font-weight:600;color:var(--ink);margin:6px 0 10px;letter-spacing:-.01em}
.cz-hero p{font-size:18px;color:var(--muted);max-width:620px;margin:0 0 18px}
.cz-principles{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}
.cz-principles li{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border:1.5px solid var(--purple-ring);border-radius:999px;background:var(--surface);font-size:14px;color:var(--ink)}
.cz-principles li svg{color:var(--purple)}
.cz-hero-card{display:flex;align-items:center;gap:14px;padding:22px 26px;border:2px solid var(--ink);border-radius:var(--r-lg);background:var(--purple-soft);transform:rotate(2deg);font-family:var(--f-head);font-size:24px;line-height:1.1;color:var(--purple);font-weight:600}

/* sections */
.cz-sec{margin:0 0 64px}
.cz-sec-h{display:grid;grid-template-columns:auto 1fr;column-gap:14px;align-items:baseline;margin-bottom:20px;padding-bottom:12px;border-bottom:2px dashed var(--purple-ring)}
.cz-sec-n{font-family:var(--f-mono);font-weight:600;font-size:14px;color:#fff;background:var(--ink);border-radius:8px;padding:3px 8px;align-self:center}
.cz-sec-h h2{font-size:28px;color:var(--ink)}
.cz-sec-h p{grid-column:2;margin:4px 0 0;color:var(--muted);font-size:15px}

/* foundations */
.cz-swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;margin-bottom:28px}
.cz-sw{border:1.5px solid var(--line);border-radius:var(--r);overflow:hidden;background:var(--surface)}
.cz-sw-chip{height:64px;display:flex;align-items:center;padding:0 14px;font-family:var(--f-head);font-size:22px;border-bottom:1.5px solid var(--line)}
.cz-sw-meta{padding:9px 12px 11px;display:grid;gap:1px;font-size:13px}
.cz-sw-meta code{font-family:var(--f-mono);color:var(--muted);font-size:12px}
.cz-sw-meta small{color:var(--muted);font-size:12px}
.cz-grade{justify-self:start;font-family:var(--f-mono);font-size:11.5px;font-weight:600;padding:1px 7px;border-radius:6px;margin-top:3px}
.cz-grade.ok{background:var(--ok-soft);color:var(--ok)} .cz-grade.mid{background:var(--amber-soft);color:var(--amber)} .cz-grade.no{background:var(--bad-soft);color:var(--bad)}
.cz-type{display:grid;gap:22px;padding:26px;border:1.5px solid var(--purple-ring);border-radius:var(--r-lg);background:var(--surface);margin-bottom:24px}
.cz-tlabel{display:block;font-family:var(--f-mono);font-size:11.5px;color:var(--muted);letter-spacing:.04em;margin-bottom:4px}
.cz-t-display{font-family:var(--f-head);font-weight:600;font-size:clamp(28px,4vw,40px);line-height:1.35;color:var(--purple)}
.cz-t-h{font-family:var(--f-head);font-weight:500;font-size:24px;line-height:1.4}
.cz-t-body{margin:0 0 6px;max-width:68ch}
.cz-type-row{display:flex;flex-wrap:wrap;gap:40px}
.cz-t-mono{font-family:var(--f-mono);font-weight:600;font-size:15px;letter-spacing:.04em}
.cz-t-hand{font-family:var(--f-hand);font-size:22px;color:var(--purple-deep)}
.cz-rule{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cz-rule>div{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:20px;border-radius:var(--r);background:var(--purple-soft)}
.cz-rule p{margin:0;font-size:14.5px;color:var(--ink)}
.cz-static{padding:12px 16px;border:1.5px solid var(--purple-ring);border-radius:var(--r-sm);background:var(--surface);font-size:14px;color:var(--muted)}
.cz-static span{color:var(--ink);font-size:16px}

/* buttons */
.cz-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 20px;border:2px solid var(--ink);border-radius:var(--r);
  font-size:16px;font-weight:600;line-height:1.2;cursor:pointer;box-shadow:var(--hard);transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease;white-space:nowrap;text-decoration:none}
.cz-btn.lg{min-height:56px;font-size:18px;padding:14px 26px;border-radius:16px}
.cz-btn.sm{min-height:44px;padding:8px 14px;font-size:14.5px;border-radius:12px}
.cz-btn:hover,.cz-btn.is-hover{transform:translate(-1px,-1px);box-shadow:var(--hard-up)}
.cz-btn:active,.cz-btn.is-press{transform:translate(2px,2px);box-shadow:var(--hard-in)}
.cz-btn.is-focus{outline:3px solid var(--purple);outline-offset:3px}
.cz-btn:disabled,.cz-btn.dis{cursor:not-allowed;box-shadow:none;transform:none;border-color:#b9b2c4;background:#f1eff4 !important;color:#6f6781 !important}
.cz-btn.load{border-color:var(--ink);opacity:1}
.cz-btn.primary{background:var(--purple);color:#fff}
.cz-btn.primary:hover,.cz-btn.primary.is-hover,.cz-btn.primary.is-press{background:var(--purple-deep)}
.cz-btn.secondary{background:var(--surface);color:var(--ink)}
.cz-btn.secondary:hover,.cz-btn.secondary.is-hover{background:var(--purple-soft)}
.cz-btn.ipcost{background:var(--amber-soft);color:var(--ink)}
.cz-btn.ipcost:hover,.cz-btn.ipcost.is-hover{background:#fbe6c8}
.cz-btn.danger{background:var(--surface);color:var(--bad);border-color:var(--bad);box-shadow:3px 3px 0 var(--bad)}
.cz-btn.danger:hover,.cz-btn.danger.is-hover{background:var(--bad-soft);box-shadow:4px 4px 0 var(--bad)}
.cz-btn.danger:active,.cz-btn.danger.is-press{box-shadow:1px 1px 0 var(--bad)}
.cz-btn.ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--purple);text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px}
.cz-btn.ghost:hover,.cz-btn.ghost.is-hover{transform:none;box-shadow:none;background:var(--purple-soft);text-decoration:none}
.cz-btn.ghost:active,.cz-btn.ghost.is-press{transform:none;box-shadow:none;background:var(--purple-ring)}
.cz-btn.ghost:disabled,.cz-btn.ghost.dis{background:transparent !important;border-color:transparent}
.cz-cost{display:inline-flex;align-items:center;gap:3px;padding:2px 8px 2px 6px;border-radius:999px;background:var(--amber);color:#fff;font-family:var(--f-mono);font-size:13px;font-weight:600}
.cz-cost.on-dark{background:#fff;color:var(--amber)}
.cz-btn:disabled .cz-cost{background:#d9d4e0;color:var(--muted)}
.cz-spin{animation:cz-spin 1s linear infinite}
@keyframes cz-spin{to{transform:rotate(360deg)}}
.cz-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border:2px solid var(--ink);border-radius:12px;background:var(--surface);color:var(--ink);box-shadow:var(--hard);cursor:pointer;transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease;flex:none}
.cz-icon-btn:hover{transform:translate(-1px,-1px);box-shadow:var(--hard-up);background:var(--purple-soft)}
.cz-icon-btn:active{transform:translate(2px,2px);box-shadow:var(--hard-in)}
.cz-btn-grid{display:grid;gap:10px;padding:22px;border:1.5px solid var(--purple-ring);border-radius:var(--r-lg);background:var(--surface);overflow-x:auto}
.cz-bg-h,.cz-bg-r{display:grid;grid-template-columns:96px repeat(6,minmax(128px,1fr));gap:12px;align-items:center;min-width:900px}
.cz-bg-h span{font-family:var(--f-mono);font-size:12px;color:var(--muted)}
.cz-bg-name{font-family:var(--f-head);font-size:15px}
.cz-btn-extra{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:16px}
.cz-note{color:var(--muted);font-size:14px}

/* IP + chips */
.cz-ip{display:inline-flex;align-items:center;gap:5px;padding:5px 12px 5px 9px;border:1.5px solid #f0d3a8;border-radius:999px;background:var(--amber-soft);color:var(--amber);font-family:var(--f-mono);font-size:14px;line-height:1}
.cz-ip b{font-size:16px;color:var(--amber)} .cz-ip span{font-size:12px;font-weight:600}
.cz-ip.big{padding:8px 16px 8px 12px} .cz-ip.big b{font-size:22px}
.cz-tag{display:inline-flex;padding:4px 11px;border-radius:999px;background:var(--purple-soft);color:var(--purple-deep);font-size:13.5px;font-weight:500}
.cz-tag.mint{background:#e6f4de;color:#2f5d22} .cz-tag.blush{background:#fde4e4;color:#8a2c2c}
.cz-tags{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.cz-mono-tag{font-family:var(--f-mono);font-weight:600;font-size:12px;letter-spacing:.06em;color:var(--purple);background:var(--purple-soft);padding:3px 8px;border-radius:6px}

/* portrait */
.cz-portrait{position:relative;display:inline-block;border-radius:50%;overflow:hidden;border:2px solid var(--ink);flex:none}
.cz-sil{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;color:#8a2c2c;padding-bottom:2px}
.cz-portrait.lockface{display:inline-flex;align-items:center;justify-content:center;background:#efedf2;border:2px dashed #b9b2c4;color:var(--muted);width:64px;height:64px}

/* desk + screen */
.cz-desk{background-color:#f7f2fb;background-image:radial-gradient(var(--purple-ring) 1.2px,transparent 1.3px);background-size:22px 22px}
.cz-screen{position:relative;border:2px solid var(--ink);border-radius:26px;padding:20px clamp(16px,3vw,32px) 32px;overflow:hidden}

/* folder */
.cz-folder{position:relative}
.cz-tabs{display:flex;gap:6px;padding-left:18px;position:relative;z-index:2;margin-bottom:-2px;overflow-x:auto;scrollbar-width:none}
.cz-tab{flex:none;min-height:44px;padding:9px 18px 10px;border:2px solid var(--ink);border-bottom:none;border-radius:14px 14px 0 0;background:var(--purple-soft);color:var(--ink);font-family:var(--f-head);font-size:15.5px;cursor:pointer;transition:background-color .12s ease,transform .12s ease;transform:translateY(5px)}
.cz-tab:hover{background:var(--purple-ring);transform:translateY(2px)}
.cz-tab.on{background:var(--surface);color:var(--purple);transform:none;cursor:default;font-weight:500;position:relative}
.cz-tab.on::after{content:"";position:absolute;left:0;right:0;bottom:-3px;height:5px;background:var(--surface)}
.cz-folder-body{position:relative;background:var(--surface);border:2px solid var(--ink);border-radius:0 var(--r-lg) var(--r-lg) var(--r-lg);padding:clamp(18px,3vw,30px)}
.cz-folder-body::before{content:"";position:absolute;inset:10px -10px -10px 10px;z-index:-1;border:2px solid var(--ink);border-radius:var(--r-lg);background:var(--purple-ring)}
.cz-folder{isolation:isolate}

/* home */
.cz-home-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:10px}
.cz-profile{display:inline-flex;align-items:center;gap:10px;padding:5px 14px 5px 5px;border:1.5px solid var(--purple-ring);border-radius:999px;background:var(--surface)}
.cz-profile span{display:grid;line-height:1.25;font-size:14px} .cz-profile small{color:var(--muted);font-size:12px}
.cz-home{display:grid;grid-template-columns:minmax(0,440px) 1fr;gap:28px;align-items:end;position:relative}
.cz-home-folder{max-width:440px}
.cz-logo{display:flex;align-items:center;gap:14px}
.cz-logo-1{font-family:var(--f-head);font-size:18px;color:var(--muted);line-height:1.1}
.cz-logo-2{font-family:var(--f-head);font-weight:600;font-size:36px;color:var(--purple);line-height:1.05}
.cz-home-tag{margin:12px 0 22px;color:var(--muted);font-size:15px}
.cz-home-btns{display:grid;gap:14px}
.cz-home-btns .cz-btn{width:100%}
.cz-home-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cz-home-char{position:relative;display:flex;flex-direction:column;align-items:center;align-self:stretch;justify-content:flex-end;min-height:360px}
.cz-home-pup{margin-bottom:-34px;position:relative}
.cz-home-pup::after{content:"";position:absolute;left:50%;bottom:30px;width:200px;height:22px;transform:translateX(-50%);border-radius:50%;background:rgba(113,1,147,.1);z-index:-1}
.cz-bubble{position:relative;max-width:260px;padding:12px 16px;background:var(--surface);border:2px solid var(--ink);border-radius:18px 18px 18px 6px;font-size:15.5px;margin-bottom:-8px;z-index:1}
.cz-bubble::after{content:"";position:absolute;left:28px;bottom:-11px;width:16px;height:16px;background:var(--surface);border-right:2px solid var(--ink);border-bottom:2px solid var(--ink);transform:rotate(45deg) skew(8deg,8deg)}
.cz-sticky{position:absolute;right:-26px;top:-30px;z-index:3;width:150px;padding:20px 14px 14px;background:#fff6c9;border:1.5px solid #e9d98a;font-family:var(--f-hand);font-size:17px;line-height:1.45;color:#4a3d0b;transform:rotate(4deg)}
.cz-sticky b{font-weight:400;color:var(--purple)}
.cz-sticky.inline{position:relative;right:auto;top:auto;width:auto;max-width:330px;margin-top:20px;transform:rotate(-1.2deg)}
.cz-tape{position:absolute;top:-10px;left:50%;width:70px;height:20px;transform:translateX(-50%) rotate(-3deg);background:rgba(197,230,181,.85);border:1px solid rgba(34,27,41,.12)}

/* stage cards */
.cz-stages{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:52px 20px;padding-top:30px}
.cz-stage{position:relative;display:flex;flex-direction:column;gap:14px;text-align:left;padding:20px 18px 16px;border:2px solid var(--ink);border-radius:4px var(--r-lg) var(--r-lg) var(--r-lg);background:var(--surface);color:var(--ink);font-size:15px}
.cz-stage-tab{position:absolute;left:-2px;top:-30px;height:30px;padding:5px 14px 0;border:2px solid var(--ink);border-bottom:none;border-radius:12px 12px 0 0;background:inherit;font-family:var(--f-mono);font-weight:600;font-size:12.5px;letter-spacing:.06em;color:var(--purple)}
.cz-stage.ready,.cz-stage.solved{cursor:pointer;box-shadow:var(--hard);transition:transform .12s ease,box-shadow .12s ease}
.cz-stage.ready:hover,.cz-stage.solved:hover{transform:translate(-1px,-1px);box-shadow:var(--hard-up)}
.cz-stage.ready:active,.cz-stage.solved:active{transform:translate(2px,2px);box-shadow:var(--hard-in)}
.cz-stage.ready{background:var(--surface)}
.cz-stage.solved{background:#fbfaf6}
.cz-stage.locked{border:2px dashed #b9b2c4;background:#f4f2f6;color:var(--muted)}
.cz-stage.locked .cz-stage-tab{border:2px dashed #b9b2c4;border-bottom:none;color:var(--muted);background:#f4f2f6}
.cz-stage-body{display:flex;gap:14px;align-items:center}
.cz-stage-txt{display:grid;gap:2px;min-width:0}
.cz-stage-txt b{font-family:var(--f-head);font-weight:500;font-size:18px}
.cz-stage-txt span{color:var(--muted);font-size:15px;line-height:1.55}
.cz-stage.locked .cz-stage-txt b{color:var(--ink)}
.cz-stage-meta{display:flex;align-items:center;gap:12px;padding-top:12px;border-top:1.5px dashed var(--purple-ring);font-size:13.5px;color:var(--muted)}
.cz-stage-meta>span:first-child{display:inline-flex;align-items:center;gap:5px;font-family:var(--f-mono)}
.cz-diff{display:inline-flex;gap:4px} .cz-diff i{width:8px;height:8px;border-radius:50%;border:1.5px solid var(--purple)} .cz-diff i.on{background:var(--purple)}
.cz-go{margin-left:auto;display:inline-flex;align-items:center;gap:3px;font-weight:600;color:var(--purple);font-size:14.5px}
.cz-stars{display:inline-flex;gap:2px;color:#cfc8d8} .cz-stars .on{color:var(--amber);fill:#f6c453}
.cz-best{font-family:var(--f-mono);color:var(--ink)}
.cz-stamp{position:absolute;right:14px;top:14px;padding:3px 10px;border:2.5px solid var(--ok);border-radius:8px;color:var(--ok);font-family:var(--f-mono);font-weight:600;font-size:13px;letter-spacing:.12em;transform:rotate(-7deg);background:rgba(232,245,236,.7)}

/* game header */
.cz-gh{display:flex;align-items:center;gap:16px;padding:12px 14px;border:2px solid var(--ink);border-radius:var(--r-lg);background:var(--surface)}
.cz-gh-case{display:grid;gap:3px;flex:none} .cz-gh-case b{font-family:var(--f-head);font-weight:500;font-size:16px;line-height:1.2}
.cz-steps{flex:1;display:flex;align-items:center;list-style:none;margin:0;padding:0;min-width:0}
.cz-step{display:flex;align-items:center;gap:7px;flex:1;min-width:0;font-size:14px;color:var(--muted)}
.cz-step:not(:last-child)::after{content:"";flex:1;height:2px;min-width:8px;margin:0 8px;background:repeating-linear-gradient(90deg,var(--purple-ring) 0 6px,transparent 6px 10px)}
.cz-step.done:not(:last-child)::after{background:var(--ok)}
.cz-step-dot{width:30px;height:30px;flex:none;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--purple-ring);background:var(--surface);color:var(--muted)}
.cz-step.done .cz-step-dot{background:var(--ok);border-color:var(--ok);color:#fff}
.cz-step.done{color:var(--ink)}
.cz-step.now .cz-step-dot{background:var(--purple);border-color:var(--ink);color:#fff;width:34px;height:34px}
.cz-step.now{color:var(--purple);font-weight:600}
.cz-step-l{white-space:nowrap}
.cz-step.now{flex:0 0 auto}
.cz-step.now:not(:last-child)::after{min-width:22px;flex:none;width:22px}
.cz-gh-r{display:flex;align-items:center;gap:8px;flex:none}
.cz-timer{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1.5px solid var(--purple-ring);border-radius:999px;font-family:var(--f-mono);font-weight:600;font-size:15px;color:var(--ink)}

/* patient file */
.cz-pf{display:grid;grid-template-columns:250px 1fr;gap:28px}
.cz-pf-card{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px;border:1.5px solid var(--purple-ring);border-radius:var(--r);background:linear-gradient(180deg,var(--purple-soft),var(--surface) 70%)}
.cz-pf-photo{position:relative;width:100%;aspect-ratio:1;border-radius:12px;overflow:hidden;background:#eef7e8;border:1.5px solid var(--purple-ring)}
.cz-pf-name{font-family:var(--f-head);font-size:20px} .cz-pf-name small{font-family:var(--f-body);font-size:13px;color:var(--muted)}
.cz-fields{margin:0;display:grid;gap:0}
.cz-fields>div{display:grid;grid-template-columns:170px 1fr;gap:16px;padding:14px 0;border-bottom:1.5px dashed var(--purple-ring)}
.cz-fields>div:first-child{padding-top:2px}
.cz-fields dt{font-family:var(--f-mono);font-size:12.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);padding-top:4px}
.cz-fields dd{margin:0;font-size:16.5px}

/* evidence */
.cz-mat{padding:18px clamp(14px,2.5vw,26px) 30px;border-radius:var(--r-lg);background-color:var(--purple-soft);background-image:linear-gradient(var(--purple-ring) 1px,transparent 1px),linear-gradient(90deg,var(--purple-ring) 1px,transparent 1px);background-size:26px 26px}
.cz-mat-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;font-size:14px;color:var(--purple-deep);font-weight:500}
.cz-mat-bar>span:first-child{display:inline-flex;align-items:center;gap:6px}
.cz-evs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.cz-ev{position:relative;display:flex;flex-direction:column;gap:12px;padding:14px 14px 16px;background:var(--surface);border:1.5px solid var(--purple-ring);border-radius:6px 6px 14px 14px;transform:rotate(var(--tilt));transition:transform .2s ease}
.cz-ev.pinned{border-color:var(--purple);outline:2px solid var(--purple-ring);outline-offset:2px}
.cz-ev-clip{position:absolute;top:-16px;left:22px;color:#8d859b;transform:rotate(-20deg)}
.cz-ev-photo{position:relative;padding:0;border:2px solid var(--ink);border-radius:8px;overflow:hidden;aspect-ratio:4/3;background:#1d1a22;cursor:zoom-in;box-shadow:var(--hard);transition:transform .12s ease,box-shadow .12s ease}
.cz-ev-photo:hover{transform:translate(-1px,-1px);box-shadow:var(--hard-up)}
.cz-ev-photo:active{transform:translate(2px,2px);box-shadow:var(--hard-in)}
.cz-art{display:block;width:100%;height:100%;object-fit:cover}
.cz-free{position:absolute;left:8px;bottom:8px;display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.94);color:var(--ok);font-size:12px;font-weight:600}
.cz-zoom{position:absolute;right:8px;top:8px;width:30px;height:30px;border-radius:8px;background:rgba(255,255,255,.94);color:var(--ink);display:inline-flex;align-items:center;justify-content:center}
.cz-ev-h{display:flex;align-items:center;gap:10px}
.cz-ev-ic{width:32px;height:32px;flex:none;border-radius:9px;background:var(--purple-soft);color:var(--purple);display:inline-flex;align-items:center;justify-content:center}
.cz-ev-h>div{flex:1;min-width:0} .cz-ev-h h3{font-size:17px} .cz-ev-h small{color:var(--muted);font-size:13px}
.cz-pin{width:44px;height:44px;flex:none;border:2px solid var(--ink);border-radius:12px;background:var(--surface);color:var(--muted);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:2px 2px 0 var(--ink);transition:transform .12s ease,box-shadow .12s ease}
.cz-pin:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--ink)}
.cz-pin:active{transform:translate(1px,1px);box-shadow:1px 1px 0 var(--ink)}
.cz-pin.on{background:var(--purple);color:#fff}
.cz-ev-text{margin:0;font-size:15.5px}
.cz-ev-text mark{background:linear-gradient(transparent 55%,#fde1b8 55%);color:inherit;padding:0 1px}
.cz-ev-locked{position:relative;display:grid;gap:12px;justify-items:start}
.cz-ghost-lines{display:grid;gap:9px;width:100%;padding-top:4px}
.cz-ghost-lines i{display:block;height:10px;border-radius:6px;background:repeating-linear-gradient(90deg,#ece8f1 0 28px,#e4dfeb 28px 40px)}
.cz-key{position:absolute;right:-8px;top:-12px;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;background:var(--amber);color:#fff;font-size:12px;font-weight:600;transform:rotate(4deg)}
.cz-key svg{fill:#fff}

/* verdict */
.cz-verdict{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:24px;align-items:start}
.cz-nb{position:relative;padding:24px 26px 22px 56px;border:2px solid var(--ink);border-radius:var(--r-lg);background-color:var(--surface);
  background-image:linear-gradient(90deg,transparent 38px,var(--blush) 38px,var(--blush) 40px,transparent 40px),repeating-linear-gradient(transparent 0 47px,var(--purple-ring) 47px 48px);background-position:0 0,0 18px}
.cz-nb-h{display:flex;align-items:center;gap:8px;font-family:var(--f-head);font-size:18px;color:var(--purple);margin-bottom:10px}
.cz-sentence{margin:0;font-size:19px;line-height:48px !important}
.cz-blank{display:inline-flex;align-items:center;gap:6px;min-height:40px;max-width:100%;vertical-align:middle;padding:4px 14px;margin:2px 2px;border-radius:999px;border:2px solid var(--ink);background:var(--purple-soft);color:var(--ink);font-size:16px;font-weight:500;line-height:1.3;cursor:pointer;box-shadow:2px 2px 0 var(--ink);transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease;text-align:left}
.cz-blank:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--ink)}
.cz-blank.empty{background:var(--surface);border-style:dashed;border-color:var(--muted);box-shadow:none;min-width:150px}
.cz-blank.focus{background:var(--surface);border:2px dashed var(--purple);box-shadow:0 0 0 4px var(--purple-ring);min-width:150px}
.cz-blank-ph{color:var(--muted);font-family:var(--f-mono);font-size:13px;letter-spacing:.04em;text-transform:uppercase}
.cz-blank.focus .cz-blank-ph{color:var(--purple)}
.cz-blank.right{background:var(--ok-soft);border-color:var(--ok);color:#0f5c2c;box-shadow:2px 2px 0 var(--ok)}
.cz-blank.wrong{background:var(--bad-soft);border-color:var(--bad);color:#991b1b;box-shadow:2px 2px 0 var(--bad)}
.cz-result{display:flex;align-items:center;gap:8px;margin-top:14px;padding:10px 14px;border-radius:12px;font-size:15px;font-weight:500}
.cz-result.ok{background:var(--ok-soft);color:var(--ok)} .cz-result.bad{background:var(--bad-soft);color:#b91c1c}
.cz-nb-actions{display:flex;justify-content:flex-end;gap:12px;margin-top:18px}
.cz-bank{display:grid;gap:16px;padding:18px;border-radius:var(--r-lg);background:var(--purple-soft)}
.cz-bank-l{display:flex;align-items:center;gap:8px;font-family:var(--f-mono);font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--purple-deep);font-weight:600;margin-bottom:8px}
.cz-now{font-family:var(--f-body);text-transform:none;letter-spacing:0;font-weight:500;font-size:12px;padding:1px 8px;border-radius:999px;background:var(--purple);color:#fff}
.cz-bank-w{display:flex;flex-wrap:wrap;gap:8px}
.cz-word{min-height:44px;padding:8px 14px;border:2px solid var(--ink);border-radius:12px;background:var(--surface);color:var(--ink);font-size:15px;font-weight:500;cursor:pointer;box-shadow:var(--hard);transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease;text-align:left;line-height:1.3}
.cz-word:hover{transform:translate(-1px,-1px);box-shadow:var(--hard-up);background:#fffdfd}
.cz-word:active{transform:translate(2px,2px);box-shadow:var(--hard-in)}
.cz-word.used,.cz-word:disabled{border:2px dashed #c7c0d0;background:transparent;color:#8a8297;box-shadow:none;cursor:default;transform:none}

/* toast + modal */
.cz-tm{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start}
.cz-toasts-static{display:grid;gap:12px;justify-items:start}
.cz-toast{display:flex;align-items:center;gap:10px;min-height:52px;padding:10px 16px;border-radius:14px;background:var(--ink);color:#fff;font-size:15px;max-width:420px;border:2px solid var(--ink)}
.cz-toast.ok svg{color:#86efac} .cz-toast.ip svg{color:#fcd34d} .cz-toast.bad{background:#fff;color:var(--ink);border-color:var(--bad)} .cz-toast.bad svg{color:var(--bad)}
.cz-demo{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}
.cz-toast-live{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);display:grid;gap:8px;z-index:90;pointer-events:none}
.cz-toast-live .cz-toast{animation:cz-up .22s ease-out both}
@keyframes cz-up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.cz-modal{position:relative;width:min(440px,100%);padding:26px 24px 22px;border:2px solid var(--ink);border-radius:var(--r-lg);background:var(--surface)}
.cz-modal.preview{justify-self:center}
.cz-modal-tab{position:absolute;top:-2px;right:24px;padding:4px 12px 6px;border:2px solid var(--ink);border-top:none;border-radius:0 0 10px 10px;background:var(--amber-soft);color:var(--amber);font-family:var(--f-mono);font-weight:600;font-size:12px}
.cz-modal h3{font-size:21px;margin-bottom:8px;padding-right:40px}
.cz-modal p{margin:0 0 16px;color:var(--muted);font-size:15.5px}
.cz-modal p b{color:var(--amber)}
.cz-ipmath{display:flex;align-items:center;justify-content:center;gap:12px;padding:14px;border-radius:14px;background:#fffaf2;margin-bottom:18px;color:var(--muted)}
.cz-modal-a{display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap}
.cz-scrim{position:fixed;inset:0;z-index:80;background:rgba(34,27,41,.48);display:flex;align-items:center;justify-content:center;padding:18px;animation:cz-fade .18s ease-out both}
.cz-dialog{animation:cz-up .2s ease-out both;max-width:100%}
@keyframes cz-fade{from{opacity:0}to{opacity:1}}
.cz-zoombox{width:min(880px,94vw);border:2px solid var(--ink);border-radius:var(--r-lg);background:var(--surface);overflow:hidden}
.cz-zoombox .cz-art{max-height:70vh;object-fit:contain;background:#1d1a22;height:auto;aspect-ratio:4/3}
.cz-zoombar{display:flex;align-items:center;gap:12px;padding:12px 16px} .cz-zoombar span{color:var(--muted);flex:1}
.cz-foot{margin-top:24px;padding-top:18px;border-top:1.5px solid var(--line);color:var(--muted);font-size:13px}

/* responsive */
@media (max-width:980px){
  .cz-evs{grid-template-columns:repeat(3,minmax(250px,1fr));overflow-x:auto;padding:16px 4px 10px;scroll-snap-type:x mandatory}
  .cz-ev{scroll-snap-align:start}
  .cz-verdict,.cz-tm{grid-template-columns:1fr}
  .cz-step-l{display:none} .cz-step.now .cz-step-l{display:inline}
  .cz-fields>div{grid-template-columns:1fr;gap:2px}
  .cz-pf{grid-template-columns:200px 1fr}
}
@media (max-width:760px){
  .cz-hero{grid-template-columns:1fr} .cz-hero-r{display:none}
  .cz-rule{grid-template-columns:1fr}
  .cz-home{grid-template-columns:1fr} .cz-home-char{display:none} .cz-sticky:not(.inline){display:none}
  .cz-home-folder{margin-right:10px}
  .cz-folder{margin-right:6px} .cz-folder-body::before{inset:7px -6px -7px 6px}
  .cz-pf{grid-template-columns:1fr} .cz-pf-card{flex-direction:row;flex-wrap:wrap;justify-content:center}
  .cz-pf-photo{width:120px}
  .cz-fields>div{grid-template-columns:1fr;gap:2px}
  .cz-gh{flex-wrap:wrap} .cz-steps{order:3;flex-basis:100%} .cz-gh-case{flex:1}
  .cz-nb{padding-left:46px} .cz-sentence{font-size:17px}
  .cz-evs{grid-template-columns:repeat(3,minmax(78%,1fr))}
  .cz-ev{transform:none}
}
@media (prefers-reduced-motion:reduce){
  .cz *,.cz *::before,.cz *::after{transition:none !important;animation:none !important}
}
`;
