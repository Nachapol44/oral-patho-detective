"use client";

import { useEffect, useRef, useState } from "react";

// Animated points coin: number rolls up on gain (15→16→…→20) + a floating "+N" pop.
export default function CoinCounter({ value = 0, style }) {
  const target = Math.round(Number(value) || 0);
  const [shown, setShown] = useState(target);
  const [pop, setPop] = useState(null); // { amt, key }
  const prev = useRef(target);
  const raf = useRef();

  useEffect(() => {
    const from = prev.current;
    if (target === from) return;
    if (target > from) setPop({ amt: target - from, key: Date.now() });
    const start = performance.now();
    const dur = Math.min(900, 250 + Math.abs(target - from) * 45);
    cancelAnimationFrame(raf.current);
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setShown(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick); else prev.current = target;
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target]);

  return (
    <div className="hud-score" style={{ position: "relative", ...style }}>
      <span className="coin"><svg viewBox="0 0 100 100"><path d="M50 8 C30 8 16 20 16 40 C16 55 20 70 26 86 C29 95 36 96 39 88 C42 80 44 70 50 70 C56 70 58 80 61 88 C64 96 71 95 74 86 C80 70 84 55 84 40 C84 20 70 8 50 8 Z" fill="#fff" /></svg></span>
      <span className="meta"><span className="num">{shown}</span><span className="lbl">POINTS</span></span>
      {pop && <span key={pop.key} className="coin-pop" onAnimationEnd={() => setPop(null)}>+{pop.amt}</span>}
    </div>
  );
}
