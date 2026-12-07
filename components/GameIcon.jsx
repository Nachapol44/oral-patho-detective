import Image from "next/image";

// One generated game icon from public/icons/<name>.png (made by scripts/slice-icons.mjs,
// list in docs/asset-list.md). `name` includes the folder, e.g. "hud/home" or "feedback/star-on".
//
// Size scale (use the names, not numbers):
//   xs 16 · sm 20 inline with body text (centred on the text line)
//   md 24 buttons, chips, panel/card title bars
//   lg 32 HUD, score display, stars, hotspots
//   xl 48 step / page header cards
//   hero 64 empty states, verdict result, summary highlights
// A number still works for a size computed from a parent (e.g. Avatar).
//
// Decorative by default: alt "" + aria-hidden. Pass a Thai `alt` when the icon carries meaning
// that no visible text next to it already gives (icon-only buttons, stars, lock/done states).
// `style` is merged last, for the odd placement or animation.
export const ICON_SIZES = { xs: 16, sm: 20, md: 24, lg: 32, xl: 48, hero: 64 };

export default function GameIcon({ name, size = "md", alt = "", className = "", style }) {
  const px = typeof size === "number" ? size : ICON_SIZES[size] || ICON_SIZES.md;
  return (
    <Image
      src={`/icons/${name}.png`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={px}
      height={px}
      className={className}
      draggable={false}
      style={{ display: "inline-block", flexShrink: 0, objectFit: "contain", verticalAlign: "middle", ...style }}
    />
  );
}
