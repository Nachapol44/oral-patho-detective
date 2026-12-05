// Character presets for the 3D chibi characters (components/game/Character3D.jsx).
// One entry per case id (add more by copying a block), modelled on the patient's
// 2D art / character sheet. To change a look, edit ONLY this file.
//
//   hair.style : "short" | "neat" | "bob" | "long" | "wavy" | "curly"
//   mood       : default face — one of MOODS below
//   shirt      : { color, sleeves: "long"|"short", collar?, buttons?, pocket?, dots? }
//   apron      : { color, strap, pocket? } or omit
//   pants / shoes : colors (full-body framing)
//   earrings   : color or omit
//   face       : folder of face decals made by scripts/extract_face_decals.py
//                (<mood>.png + face.json). Omit → faces are drawn with geometry.
//   model      : optional .glb (docs/character-model-spec.md). Used when the file exists,
//                otherwise the procedural model is shown.
//   puppet     : 2D cutout layers made by scripts/build_puppet.py (components/game/Character2D.jsx)
//   scenes     : { clinic } — animation layer for that room background, made by
//                scripts/build_scene.py (components/game/SceneLife.jsx)
//   emptyRoom  : the clinic room without the patient (same framing), behind the opening
//                intro (components/game/PatientEntrance.jsx)
//   ref        : reference image for the dev lab only

import case1Puppet from "./puppets/case1.json";
import case1Clinic from "./scenes/case1_clinic.json";

export const INK = "#2a2e3a"; // outline + eye color (matches the 2D art)

export const CHARACTERS = {
  1: {
    label: "Case 1",
    skin: "#fee5ce",
    hair: { style: "bob", color: "#a06948" },
    shirt: { color: "#f2d6aa", sleeves: "long" },
    apron: { color: "#c5e6b5", strap: "#fff4e2", pocket: true },
    pants: "#7b4a2b",
    shoes: "#fff4e2",
    mood: "calm",
    face: "/characters/case1/face",
    model: "/models/case1_patient.glb",
    puppet: case1Puppet,
    scenes: { clinic: case1Clinic },
    emptyRoom: "/characters/case1/scene/empty_room.webp",
    ref: "/characters/case1/apose_front.png",
  },
  // add more characters by copying the block above, e.g. 2: { label: "Case 2", ... }
};

export const CHARACTER_IDS = Object.keys(CHARACTERS).map(Number);

// Faces and poses the 3D component understands (names match the model spec / GLB clips).
export const MOODS = ["calm", "happy", "worried", "surprised", "sad", "angry", "blink"];
export const POSES = ["idle", "wave", "nod", "cheer", "think", "walk"];
