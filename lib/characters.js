// 2D patient characters, one entry per case id (ported from redesign-ui c3eb218, 2D only).
// To change a look, edit ONLY this file.
//
//   label     : name for screen readers / the dev lab
//   mood      : default face — one of MOODS below
//   puppet    : 2D cutout layers made by scripts/build_puppet.py (components/game/Character2D.jsx)
//   scenes    : { clinic } — animation layer for that room background, made by
//               scripts/build_scene.py (components/game/SceneLife.jsx)
//   emptyRoom : the clinic room without the patient (same framing), behind the opening
//               intro (components/game/PatientEntrance.jsx)

import case1Puppet from "./puppets/case1.json";
import case1Clinic from "./scenes/case1_clinic.json";

export const CHARACTERS = {
  1: {
    label: "Case 1",
    mood: "calm",
    puppet: case1Puppet,
    scenes: { clinic: case1Clinic },
    emptyRoom: "/characters/case1/scene/empty_room.webp",
  },
  // add more characters by copying the block above, e.g. 2: { label: "Case 2", ... }
};

export const CHARACTER_IDS = Object.keys(CHARACTERS).map(Number);

// faces and poses the 2D puppet understands
export const MOODS = ["calm", "happy", "worried", "surprised", "sad", "angry", "blink"];
export const POSES = ["idle", "wave", "nod", "cheer", "think", "walk"];
