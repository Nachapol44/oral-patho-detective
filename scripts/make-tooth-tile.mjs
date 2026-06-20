import fs from "node:fs";
import path from "node:path";

const pub = path.resolve(process.cwd(), "public");
const b = fs.readFileSync(path.join(pub, "tooth.png")).toString("base64");

// small tooth (50px) centered in a large tile (130px) → smaller + more spacing
const TILE = 130, SIZE = 50, POS = (TILE - SIZE) / 2;
const data = `data:image/png;base64,${b}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}"><image opacity="0.1" x="${POS}" y="${POS}" width="${SIZE}" height="${SIZE}" href="${data}" xlink:href="${data}"/></svg>`;

fs.writeFileSync(path.join(pub, "tooth-tile.svg"), svg);
console.log(`wrote public/tooth-tile.svg (${svg.length} bytes), tooth ${SIZE}px in ${TILE}px tile`);
