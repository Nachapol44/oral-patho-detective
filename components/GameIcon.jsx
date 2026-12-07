import Image from "next/image";

// One generated game icon from public/icons/<name>.png (made by scripts/slice-icons.mjs,
// list in docs/asset-list.md). `name` includes the folder, e.g. "hud/home" or "feedback/star-on".
// Square, `size` px. Decorative by default (alt ""); pass `alt` when the icon carries meaning
// that no nearby text already gives.
export default function GameIcon({ name, size = 24, alt = "", className = "" }) {
  return (
    <Image
      src={`/icons/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      className={className}
      draggable={false}
      style={{ display: "inline-block", flexShrink: 0, objectFit: "contain" }}
    />
  );
}
