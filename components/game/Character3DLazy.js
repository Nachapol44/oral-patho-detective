"use client";

// Client-only wrapper: WebGL can't render on the server, and this keeps three.js
// out of the main bundle — it downloads only on screens that show a 3D character.
import dynamic from "next/dynamic";

const Character3D = dynamic(() => import("./Character3D"), {
  ssr: false,
  loading: () => <div style={{ height: 340 }} />,
});

export default Character3D;
