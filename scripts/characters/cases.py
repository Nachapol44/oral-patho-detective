"""Per-case settings for build_bust.py (patient portraits) and build_scene.py (clinic rooms).

Units: eyes / seed in source pixels; everything named *_box / cut / drop in eye-spacing units
(u right, v down, measured from the point between the eyes)."""

# moods the game actually shows (PatientBust / PatientReaction / report bust): see Character2D
MOODS_PUPPET = ["calm", "happy", "worried", "sad", "blink"]
# moods the clinic scene shows (SceneLife: worried -> calm -> happy, each with a blink frame)
MOODS_SCENE = ["worried", "calm", "happy"]

BUST = {
    2: dict(eyes=[(540, 458), (699, 458)], hair_rgb=(45, 42, 44), hair_tol=60, hair_drop=2.2,
            brow_tilt=14, mouth_keep={"worried": True},
            extra_boxes={"tears": (-0.75, 0.08, 0.75, 0.42)}, extras={"worried": ["tears"], "sad": ["tears"]}),
    3: dict(eyes=[(645, 413), (806, 412)], hair_rgb=(35, 33, 35), hair_tol=60, brow_tilt=12),
    4: dict(eyes=[(648, 437), (813, 437)], hair_rgb=(30, 26, 26), hair_tol=55, brow_tilt=0),
    5: dict(eyes=[(655, 398), (807, 398)], hair_rgb=[(85, 82, 80), (45, 40, 40)], hair_tol=80, hair_drop=1.6,
            holes=[(692, 91), (949, 298), (971, 358), (450, 401), (929, 588)], brow_tilt=0, mouth_keep={"calm": True}),
    6: dict(eyes=[(507, 431), (662, 428)], hair_rgb=(185, 182, 180), hair_tol=55, brow_tilt=0, mouth_keep={"calm": True}),
    7: dict(eyes=[(483, 455), (629, 453)], hair_rgb=(165, 158, 156), hair_tol=75, hair_drop=0.9, brow_tilt=0, mouth_keep={"calm": True},
            reink={"darken": 0.55, "thicken": 0.6, "contour": 3.0}),
}

# full-body A-pose art (generated from each portrait, 1080x1080 on white) -> build_apose.py
APOSE = {
    2: dict(eyes=[(487, 252), (588, 252)], hair_rgb=(62, 59, 56), hair_tol=45, hair_drop=2.3,
            brow_tilt=14, mouth_keep={"worried": True},
            extra_boxes={"tears": (-0.75, 0.08, 0.75, 0.42)}, extras={"worried": ["tears"], "sad": ["tears"]}),
    3: dict(eyes=[(487, 254), (584, 255)], hair_rgb=(62, 56, 53), hair_tol=45, brow_tilt=12),
    4: dict(eyes=[(481, 273), (581, 273)], hair_rgb=(58, 50, 46), hair_tol=45, brow_tilt=0),
    5: dict(eyes=[(478, 267), (578, 267)], seed=(528, 252), hair_rgb=[(100, 88, 80), (68, 56, 48)], hair_tol=45, hair_drop=1.5,
            brow_tilt=0, mouth_keep={"calm": True}),
}

# clinic rooms (background pixels). The painted patients of 2-4 are worried (their mouth and
# tears are kept for "worried"); 5-7 smile (their mouth is kept for "calm").
SCENE = {
    2: dict(eyes=[(538, 343), (608, 340)], brow_tilt=14, mouth_keep={"worried": True},
            extra_boxes={"tears": (-0.8, 0.12, 0.8, 0.5)}, extras={"worried": ["tears"]}),
    3: dict(eyes=[(537, 292), (608, 288)], brow_tilt=14, mouth_keep={"worried": True},
            extra_boxes={"tears": (-0.8, 0.12, 0.8, 0.6)}, extras={"worried": ["tears"]}),
    4: dict(eyes=[(537, 293), (607, 289)], brow_tilt=14, mouth_keep={"worried": True},
            extra_boxes={"tears": (-0.8, 0.12, 0.8, 0.6)}, extras={"worried": ["tears"]}),
    5: dict(eyes=[(539, 277), (611, 277)], brow_tilt=0, mouth_keep={"calm": True}),
    6: dict(eyes=[(536, 267), (604, 258)], brow_tilt=0, mouth_keep={"calm": True}),
    7: dict(eyes=[(521, 277), (585, 265)], brow_tilt=0, mouth_keep={"calm": True}),
}
