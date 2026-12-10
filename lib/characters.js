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
import case2Puppet from "./puppets/case2.json";
import case2Clinic from "./scenes/case2_clinic.json";
import case3Puppet from "./puppets/case3.json";
import case3Clinic from "./scenes/case3_clinic.json";
import case4Puppet from "./puppets/case4.json";
import case4Clinic from "./scenes/case4_clinic.json";
import case5Puppet from "./puppets/case5.json";
import case5Clinic from "./scenes/case5_clinic.json";
import case6Puppet from "./puppets/case6.json";
import case6Clinic from "./scenes/case6_clinic.json";
import case7Puppet from "./puppets/case7.json";
import case7Clinic from "./scenes/case7_clinic.json";

export const CHARACTERS = {
  1: {
    label: "Case 1",
    mood: "calm",
    puppet: case1Puppet,
    scenes: { clinic: case1Clinic },
    emptyRoom: "/characters/case1/scene/empty_room.webp",
  },
  // cases 2-5: full puppets (head, body, both arms; no leg layers) cut from a full-body A-pose
  // drawn from each portrait, by scripts/characters/build_apose.py.
  // cases 6-7: bust puppets cut from image/patient/<id>_patient.png by
  // scripts/characters/build_bust.py (body + head only, so their arms don't move).
  // Every case: only the moods the game shows, and the clinic scene from
  // image/background/<id>_clinic_room.png by scripts/characters/build_scene.py.
  // No emptyRoom: the walk-in (PatientEntrance) is turned off in the game.
  2: { label: "Case 2", mood: "worried", puppet: case2Puppet, scenes: { clinic: case2Clinic } },
  3: { label: "Case 3", mood: "worried", puppet: case3Puppet, scenes: { clinic: case3Clinic } },
  4: { label: "Case 4", mood: "calm", puppet: case4Puppet, scenes: { clinic: case4Clinic } },
  5: { label: "Case 5", mood: "calm", puppet: case5Puppet, scenes: { clinic: case5Clinic } },
  6: { label: "Case 6", mood: "calm", puppet: case6Puppet, scenes: { clinic: case6Clinic } },
  7: { label: "Case 7", mood: "calm", puppet: case7Puppet, scenes: { clinic: case7Clinic } },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS).map(Number);

// faces and poses the 2D puppet understands
export const MOODS = ["calm", "happy", "worried", "surprised", "sad", "angry", "blink"];
export const POSES = ["idle", "wave", "nod", "cheer", "think", "walk"];
