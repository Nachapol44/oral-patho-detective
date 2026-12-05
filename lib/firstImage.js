"use client";

// Pick the first image in a fallback list that actually loads, so a room downloads ONE
// background instead of stacking every fallback in CSS (the browser fetches every
// layer of a multi-url background-image). The answer is remembered for the session.

import { useEffect, useState } from "react";

const cache = new Map(); // list key → winning url (or "" when none load)

export function firstImage(urls) {
  const list = urls.filter(Boolean);
  const key = list.join("|");
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  return new Promise((resolve) => {
    const tryAt = (i) => {
      if (i >= list.length) { cache.set(key, ""); resolve(""); return; }
      const im = new Image();
      im.onload = () => { cache.set(key, list[i]); resolve(list[i]); };
      im.onerror = () => tryAt(i + 1);
      im.src = list[i];
    };
    tryAt(0);
  });
}

// React hook: the first url that loads (null while checking, "" if none)
export function useFirstImage(urls) {
  const key = urls.filter(Boolean).join("|");
  const [url, setUrl] = useState(() => (cache.has(key) ? cache.get(key) : null));
  useEffect(() => {
    let alive = true;
    if (cache.has(key)) { setUrl(cache.get(key)); return; }
    setUrl(null);
    firstImage(key.split("|")).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [key]);
  return url;
}
