// Patient pose by where it hurts / where the lesion is (feedback round 1, item 6).
//
// There is no "location" column on cases, so the location is read from the case's own text
// (chief_complaint + clinical_desc) with the keyword rules below; LOCATION_OVERRIDE pins a
// case by id when its text is missing or misleading. No database change needed.
//
// Pose images (to be generated, same character and style) live in
// public/characters/patient/<pose>.png. Add a pose name to POSE_IMAGES once its image is
// in place; until then poseImageFor() returns null and the game keeps the current patient.
// Not shown anywhere yet: wire poseImageFor() in when the images exist.

// pose for each location
export const POSE_FOR = {
  molar: "hold-cheek",        // jaw / molar pain: hand holding the cheek
  anterior: "cover-mouth",    // front teeth: hand covering the mouth
  gingiva: "point-gums",      // gums: pointing at the gums
  tongue: "tongue-point",     // tongue slightly out, pointing at it
  tmj: "hold-jaw-joints",     // TMJ: both hands on the jaw joints
  swelling: "hand-swelling",  // swelling (palate / jaw / cheek): hand on the swollen side
  none: "neutral",            // no pain / no location
};

// first rule that matches wins (lower-cased text; English and Thai keywords)
const RULES = [
  ["tmj", /\b(tmj|temporomandibular|jaw joint|clicking|trismus)\b|ข้อต่อขากรรไกร/],
  ["tongue", /\btongue\b|ลิ้น/],
  ["gingiva", /\b(gingiva|gingival|gum|gums|periodont)\w*|เหงือก/],
  ["swelling", /\b(swelling|swollen|expansile|expansion|mass|lump|enlargement)\b|บวม|ก้อน/],
  ["anterior", /\b(anterior|incisor|incisors|front tooth|front teeth|canine)\b|ฟันหน้า/],
  ["molar", /\b(molar|premolar|posterior|mandib\w*|maxill\w*|jaw|toothache)\b|ฟันกราม|ขากรรไกร|ปวดฟัน/],
];

// cases whose text doesn't say it (or says it wrongly): id → location key of POSE_FOR
export const LOCATION_OVERRIDE = {
  // 1: Ossifying Fibroma — painless swelling of the palate / maxillary ridge → matched as "swelling"
};

export function locationOf(c) {
  if (!c) return "none";
  if (LOCATION_OVERRIDE[Number(c.id)]) return LOCATION_OVERRIDE[Number(c.id)];
  const text = `${c.chief_complaint || ""} ${c.clinical_desc || ""}`.toLowerCase();
  for (const [loc, re] of RULES) if (re.test(text)) return loc;
  return "none";
}

// poses that have an image in public/characters/patient/ (add a name once its PNG is in place)
export const POSE_IMAGES = [];

// image for the case's pose, or null → keep the current (neutral) patient
export function poseImageFor(c) {
  const pose = POSE_FOR[locationOf(c)] || "neutral";
  return POSE_IMAGES.includes(pose) ? `/characters/patient/${pose}.png` : null;
}
