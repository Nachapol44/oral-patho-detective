import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Fetches REAL medical images via the Google Custom Search JSON API.
// Requires GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX. If not configured, returns
// configured:false so the UI can show a setup hint + a direct Google Images link
// (never a fake placeholder slide).

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const num = Math.min(6, Math.max(1, Number(searchParams.get("num")) || 3));

  if (!q) {
    return NextResponse.json({ error: "missing query" }, { status: 400 });
  }

  const key = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;

  if (!key || !cx) {
    return NextResponse.json({
      configured: false,
      query: q,
      images: [],
      fallbackUrl: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
    });
  }

  try {
    const url =
      `https://www.googleapis.com/customsearch/v1` +
      `?key=${key}&cx=${cx}` +
      `&q=${encodeURIComponent(q)}` +
      `&searchType=image&num=${num}&safe=active&imgType=photo`;

    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(`CSE ${res.status}`);
    const data = await res.json();

    const images = (data.items || []).map((it) => ({
      url: it.link,
      thumbnail: it.image?.thumbnailLink || it.link,
      title: it.title,
      source: it.image?.contextLink || it.displayLink,
      display: it.displayLink,
    }));

    return NextResponse.json({ configured: true, query: q, images });
  } catch (e) {
    console.error("[images] CSE error:", e.message);
    return NextResponse.json({
      configured: true,
      query: q,
      images: [],
      error: "fetch-failed",
      fallbackUrl: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
    });
  }
}
