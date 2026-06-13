// Cute tooth mascot — 4 anatomical types, recolorable, with selectable eyes & mouth.
// <ToothMascot type="incisor" color="#710193" eyes="dot" mouth="smile" size={120} />

const SHAPES = {
  incisor:
    "M50 12 C30 12 20 26 20 50 C20 68 25 88 37 108 C42 118 50 120 50 120 C50 120 58 118 63 108 C75 88 80 68 80 50 C80 26 70 12 50 12 Z",
  canine:
    "M50 8 C40 18 26 30 22 50 L22 62 C22 84 32 108 47 122 C49 127 51 127 53 122 C68 108 78 84 78 62 L78 50 C74 30 60 18 50 8 Z",
  premolar:
    "M22 32 C22 22 28 18 35 18 C43 18 47 24 50 30 C53 24 57 18 65 18 C72 18 78 22 78 32 L78 56 C78 78 67 102 54 118 C52 122 48 122 46 118 C33 102 22 78 22 56 Z",
  molar:
    "M18 32 C18 22 24 18 31 18 C38 18 41 24 43 30 C45 23 48 19 50 19 C52 19 55 23 57 30 C59 24 62 18 69 18 C76 18 82 22 82 32 L82 56 C82 74 78 92 72 108 C70 116 63 117 60 108 C57 100 53 92 50 92 C47 92 43 100 40 108 C37 117 30 116 28 108 C22 92 18 74 18 56 Z",
};

const FACE_Y = { incisor: 50, canine: 56, premolar: 58, molar: 56 };

export const EYE_TYPES = ["dot", "line", "x", "happy", "wink", "dizzy"];
export const MOUTH_TYPES = ["smile", "frown", "smirk", "line", "tongue", "three", "dot"];

function Eyes({ type, ey, color }) {
  switch (type) {
    case "line":
      return <path d={`M37 ${ey} H45 M55 ${ey} H63`} stroke={color} strokeWidth="3.4" strokeLinecap="round" />;
    case "x":
      return (
        <path
          d={`M38 ${ey - 4} L45 ${ey + 4} M45 ${ey - 4} L38 ${ey + 4} M55 ${ey - 4} L62 ${ey + 4} M62 ${ey - 4} L55 ${ey + 4}`}
          stroke={color} strokeWidth="2.6" strokeLinecap="round"
        />
      );
    case "happy":
      return <path d={`M37 ${ey + 2} Q41 ${ey - 5} 45 ${ey + 2} M55 ${ey + 2} Q59 ${ey - 5} 63 ${ey + 2}`} stroke={color} strokeWidth="3.2" strokeLinecap="round" fill="none" />;
    case "wink":
      return (
        <>
          <path d={`M37 ${ey + 2} Q41 ${ey - 5} 45 ${ey + 2}`} stroke={color} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <circle cx="59" cy={ey} r="3.2" fill={color} />
        </>
      );
    case "dizzy":
      return (
        <>
          <circle cx="42" cy={ey} r="4.2" fill="none" stroke={color} strokeWidth="2.2" />
          <circle cx="42" cy={ey} r="1.2" fill={color} />
          <circle cx="58" cy={ey} r="4.2" fill="none" stroke={color} strokeWidth="2.2" />
          <circle cx="58" cy={ey} r="1.2" fill={color} />
        </>
      );
    default: // dot (small)
      return (
        <>
          <circle cx="42" cy={ey} r="3.2" fill={color} />
          <circle cx="58" cy={ey} r="3.2" fill={color} />
        </>
      );
  }
}

function Mouth({ type, my, color }) {
  switch (type) {
    case "frown":
      return <path d={`M42 ${my + 5} Q50 ${my - 3} 58 ${my + 5}`} stroke={color} strokeWidth="3.4" strokeLinecap="round" fill="none" />;
    case "smirk":
      return <path d={`M42 ${my + 2} Q50 ${my + 6} 58 ${my - 3}`} stroke={color} strokeWidth="3.4" strokeLinecap="round" fill="none" />;
    case "line":
      return <path d={`M43 ${my + 2} H57`} stroke={color} strokeWidth="3.4" strokeLinecap="round" />;
    case "tongue":
      return (
        <>
          <path d={`M42 ${my} Q50 ${my + 8} 58 ${my}`} stroke={color} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d={`M47 ${my + 3} Q50 ${my + 12} 53 ${my + 3} Z`} fill="#f48fb1" />
        </>
      );
    case "three":
      return <path d={`M43 ${my} Q47 ${my + 6} 50 ${my} Q53 ${my + 6} 57 ${my}`} stroke={color} strokeWidth="3.2" strokeLinecap="round" fill="none" />;
    case "dot":
      return <circle cx="50" cy={my + 2} r="2.6" fill={color} />;
    default: // smile
      return <path d={`M42 ${my} Q50 ${my + 8} 58 ${my}`} stroke={color} strokeWidth="3.4" strokeLinecap="round" fill="none" />;
  }
}

export default function ToothMascot({
  type = "incisor",
  color = "#710193",
  size = 120,
  withFace = true,
  blush = true,
  eyes = "dot",
  mouth = "smile",
  ears = "none",
  className = "",
}) {
  const d = SHAPES[type] || SHAPES.incisor;
  const ey = FACE_Y[type] ?? 54;
  const my = ey + 10;

  return (
    <svg viewBox="0 0 100 135" width={size} height={(size * 135) / 100} fill="none" className={className} role="img" aria-label={`${type} tooth`}>
      {ears === "cat" && (
        <>
          <path d="M30 22 L23 2 L46 16 Z" fill="#fff" stroke={color} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M70 22 L77 2 L54 16 Z" fill="#fff" stroke={color} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M32 17 L28 7 L40 15 Z" fill="#f3c6e8" />
          <path d="M68 17 L72 7 L60 15 Z" fill="#f3c6e8" />
        </>
      )}
      <path d={d} fill="#fff" stroke={color} strokeWidth="4.5" />
      {withFace && (
        <>
          {blush && (
            <>
              <circle cx="34" cy={ey + 8} r="3.8" fill="#f3c6e8" />
              <circle cx="66" cy={ey + 8} r="3.8" fill="#f3c6e8" />
            </>
          )}
          <Eyes type={eyes} ey={ey} color={color} />
          <Mouth type={mouth} my={my} color={color} />
        </>
      )}
    </svg>
  );
}
