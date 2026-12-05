"use client";

// Character3D — chibi 3D characters for the game.
//   • If the preset has a `model` .glb and the file exists → CharacterGLB (rigged model).
//   • Otherwise → a procedural model built from primitives (toon shading + outlines).
//   • Faces: decals cut from the 2D character art (preset.face, made by
//     scripts/extract_face_decals.py); falls back to geometry faces if they can't load.
// Looks come from lib/characters.js — edit colors / hair / mood there, not here.
// Load it client-only (WebGL): import from "./Character3DLazy" in pages.
//
//   <Character3D character={1} pose="wave" mood="happy" framing="full" />

import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CHARACTERS, INK } from "@/lib/characters";
import { toonGradient } from "./toon";
import CharacterGLB from "./CharacterGLB";

const TAU = Math.PI * 2;
const HEAD_Y = 2.3;
const SHOULDER_Y = 1.15;
const FOOT_Y = -2.07;         // bottom of the shoes; GLB models are aligned to this too
const MODEL_HEIGHT = 5.52;    // feet → top of hair (~2.6 heads)

// one shape = toon mesh + slightly larger back-face "hull" for the cartoon outline
function Part({ geo, color, outline = 0.04, children, ...t }) {
  return (
    <group {...t}>
      <mesh>
        {geo}
        {/* DoubleSide: open shells (hair, apron) show their own color inside, not the dark hull */}
        <meshToonMaterial color={color} gradientMap={toonGradient()} side={THREE.DoubleSide} />
      </mesh>
      {outline > 0 && (
        <mesh scale={1 + outline}>
          {geo}
          <meshBasicMaterial color={INK} side={THREE.BackSide} />
        </mesh>
      )}
      {children}
    </group>
  );
}

const sphere = (r, w = 28, h = 20) => <sphereGeometry args={[r, w, h]} />;
const capsule = (r, len) => <capsuleGeometry args={[r, len, 8, 16]} />;
const box = (x, y, z) => <boxGeometry args={[x, y, z]} />;
const tube = (pts, r = 0.022) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), 20, r, 8, false);

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// ---------- face: decal from the 2D art ----------
const EYE_SPACING = 0.8; // head-local units between eye centers
const EYE_Y = -0.08;     // head-local height of the eyes
const DROP = "#9ed4f2";

function FaceDecal({ dir, mood }) {
  const meta = JSON.parse(useLoader(THREE.FileLoader, `${dir}/face.json`));
  const texs = useLoader(THREE.TextureLoader, meta.moods.map((m) => `${dir}/${m}.png`));
  useMemo(() => texs.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }), [texs]);

  // a patch of sphere hugging the front of the head; UVs are a straight front projection,
  // scaled so the decal's eye centers land on (±EYE_SPACING/2, EYE_Y)
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1.006, 48, 32, Math.PI / 2 - 0.95, 1.9, 0.95, 1.5);
    const [l, r] = meta.eyes;
    const k = EYE_SPACING / (r[0] - l[0]);
    const mx = (l[0] + r[0]) / 2, my = (l[1] + r[1]) / 2;
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = mx + pos.getX(i) / k;
      const py = my - (pos.getY(i) - EYE_Y) / k;
      uv.setXY(i, px / meta.width, 1 - py / meta.height);
    }
    uv.needsUpdate = true;
    return g;
  }, [meta]);

  const tex = texs[Math.max(0, meta.moods.indexOf(mood))];
  return (
    <mesh geometry={geo} renderOrder={1}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function Cheeks({ x = 0.62, y = -0.3, z = 0.76 }) {
  return [-1, 1].map((s) => (
    <mesh key={s} position={[s * x, y, z]} scale={[1.3, 0.75, 0.3]}>
      {sphere(0.14, 16, 12)}
      <meshBasicMaterial color="#f4a3a3" transparent opacity={0.5} />
    </mesh>
  ));
}

// ---------- face: geometry fallback (no decals / decals failed to load) ----------
const EYES_CLOSED = {
  happy: [[-0.09, -0.02], [0, 0.045], [0.09, -0.02]], // ^ ^
  sad: [[-0.09, 0.015], [0, -0.025], [0.09, 0.015]],
  blink: [[-0.09, 0.005], [0, -0.012], [0.09, 0.005]],
};
const MOUTH_LINES = {
  calm: [[-0.1, 0], [0, -0.045], [0.1, 0]],
  blink: [[-0.1, 0], [0, -0.045], [0.1, 0]],
  worried: [[-0.15, 0], [-0.075, 0.03], [0, -0.01], [0.075, 0.03], [0.15, 0]],
  uneasy: [[-0.11, -0.02], [0, 0.02], [0.11, -0.02]],
  sad: [[-0.1, -0.02], [0, 0.03], [0.1, -0.02]],
  angry: [[-0.09, -0.01], [0, 0.025], [0.09, -0.01]],
};
// [inner-brow tilt, raise]
const BROWS = {
  calm: [-0.06, 0], blink: [-0.06, 0], happy: [-0.06, 0.03], worried: [0.32, 0], uneasy: [0.25, 0],
  sad: [0.35, -0.02], surprised: [-0.12, 0.08], angry: [-0.42, -0.03],
};
const MOUTH_RED = "#b8574a";

function GeoFace({ skin, mood }) {
  const closed = EYES_CLOSED[mood];
  const geo = useMemo(
    () => ({
      eye: closed ? tube(closed, 0.024) : null,
      mouth: MOUTH_LINES[mood] ? tube(MOUTH_LINES[mood]) : null,
    }),
    [mood] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const nose = useMemo(() => new THREE.Color(skin).multiplyScalar(0.9), [skin]);
  const [tilt, raise] = BROWS[mood] || BROWS.calm;

  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          {closed ? (
            <mesh geometry={geo.eye} position={[s * 0.33, 0.02, 0.95]} rotation={[-0.05, 0, 0]}>
              <meshBasicMaterial color={INK} />
            </mesh>
          ) : (
            <>
              <mesh position={[s * 0.33, 0.02, 0.93]} scale={mood === "surprised" ? [1.1, 1.3, 0.5] : [1, 1.15, 0.5]}>
                {sphere(0.095, 16, 12)}
                <meshBasicMaterial color={INK} />
              </mesh>
              <mesh position={[s * 0.33 + 0.03, 0.06, 0.98]}>
                {sphere(0.03, 8, 6)}
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </>
          )}
          <mesh position={[s * 0.33, 0.22 + raise, 0.93]} rotation={[0, 0, -s * tilt]}>
            {box(0.2, 0.04, 0.03)}
            <meshBasicMaterial color={INK} />
          </mesh>
        </group>
      ))}
      <Cheeks x={0.58} y={-0.22} z={0.79} />
      <mesh position={[0, -0.12, 0.99]}>
        {sphere(0.035, 10, 8)}
        <meshToonMaterial color={nose} gradientMap={toonGradient()} />
      </mesh>
      {geo.mouth && (
        <mesh geometry={geo.mouth} position={[0, -0.36, 0.935]} rotation={[-0.2, 0, 0]}>
          <meshBasicMaterial color={INK} />
        </mesh>
      )}
      {mood === "happy" && (
        <mesh position={[0, -0.33, 0.95]} rotation={[-0.2, 0, 0]}>
          <circleGeometry args={[0.12, 20, Math.PI, Math.PI]} />
          <meshBasicMaterial color={MOUTH_RED} side={THREE.DoubleSide} />
        </mesh>
      )}
      {mood === "surprised" && (
        <mesh position={[0, -0.38, 0.94]} rotation={[-0.2, 0, 0]} scale={[1, 1.3, 1]}>
          <circleGeometry args={[0.07, 20]} />
          <meshBasicMaterial color={MOUTH_RED} side={THREE.DoubleSide} />
        </mesh>
      )}
      {mood === "sad" && (
        <Part geo={sphere(0.06, 16, 12)} color={DROP} position={[-0.36, -0.16, 0.9]} scale={[0.8, 1.3, 0.5]} outline={0.08} />
      )}
    </group>
  );
}

// Face for the current mood: decal if available, geometry otherwise. Auto-blinks on "calm".
function Face({ c, mood, still }) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (still || mood !== "calm") return;
    let t1, t2;
    const loop = () => {
      t1 = setTimeout(() => { setBlink(true); t2 = setTimeout(() => { setBlink(false); loop(); }, 120); }, 3000 + Math.random() * 2000);
    };
    loop();
    return () => { clearTimeout(t1); clearTimeout(t2); setBlink(false); };
  }, [mood, still]);
  const m = blink ? "blink" : mood;
  const geoFace = <GeoFace skin={c.skin} mood={m} />;

  return (
    <group>
      {c.face ? (
        <Boundary key={c.face} fallback={geoFace}>
          <Suspense fallback={geoFace}>
            <group scale={[1.06, 1, 1]}>
              <FaceDecal dir={c.face} mood={m} />
            </group>
            <Cheeks />
          </Suspense>
        </Boundary>
      ) : (
        geoFace
      )}
      {mood === "worried" && (
        <Part geo={sphere(0.07, 16, 12)} color={DROP} position={[-0.74, 0.0, 0.72]} scale={[0.8, 1.3, 0.5]} outline={0.08} />
      )}
    </group>
  );
}

// ---------- hair ----------
function Hair({ style, color }) {
  const P = (key, geo, props = {}) => <Part key={key} geo={geo} color={color} {...props} />;
  const cap = (theta, tilt = -0.5, r = 1.09) =>
    P("cap", <sphereGeometry args={[r, 40, 20, 0, TAU, 0, theta]} />, { rotation: [tilt, 0, 0] });
  const back = (theta = 2.1) =>
    P("back", <sphereGeometry args={[1.13, 40, 24, Math.PI, Math.PI, 0, theta]} />);
  const bangs = (n = 5, y = 0.6, size = 0.3, shift = 0) =>
    Array.from({ length: n }, (_, k) => {
      const i = k - (n - 1) / 2;
      const a = i * 0.36 + shift;
      return P("b" + k, sphere(size, 20, 14), {
        position: [Math.sin(a) * 0.9, y - Math.abs(i) * 0.06, Math.cos(a) * 0.8],
        scale: [1, 0.75, 0.5],
        rotation: [0.3, a, 0],
        outline: 0.05,
      });
    });
  const sides = (len = 0.55, y = -0.2, r = 0.3) =>
    [-1, 1].map((s) => P("s" + s, capsule(r, len), { position: [s * 0.93, y, 0.12] }));

  const parts = [];
  switch (style) {
    case "neat":
      parts.push(cap(1.3, -0.5));
      parts.push(P("swoop", sphere(0.55, 24, 16), { position: [0.22, 0.68, 0.52], scale: [1.4, 0.55, 0.7], rotation: [0.5, 0.3, -0.25], outline: 0.05 }));
      parts.push(...[-1, 1].map((s) => P("sb" + s, capsule(0.12, 0.2), { position: [s * 1.0, 0.05, 0.25] })));
      break;
    case "bob": {
      // crown cap + a lathed "curtain" (smooth bell, ends curling in) open at the front for the face,
      // middle part with two side-swept bangs that stop above the brows
      const OPEN = 0.85;
      // profile runs bottom → top so the lathe's faces point outward (else the outline hull shows in front)
      const profile = [[0.86, -1.05], [0.98, -1.02], [1.1, -0.85], [1.16, -0.55], [1.17, -0.2], [1.13, 0.12], [1.04, 0.38]]
        .map(([r, y]) => new THREE.Vector2(r, y));
      parts.push(cap(1.5, -0.35, 1.12));
      parts.push(P("curtain", <latheGeometry args={[profile, 48, OPEN, TAU - 2 * OPEN]} />));
      parts.push(...[-1, 1].map((s) => P("sw" + s, sphere(0.56, 24, 16), { position: [s * 0.5, 0.55, 0.74], scale: [1.3, 0.42, 0.42], rotation: [0.35, s * 0.45, -s * 0.75], outline: 0.05 })));
      break;
    }
    case "long":
      parts.push(cap(1.45, -0.45), back(2.1), ...sides(0.7, -0.3), ...bangs(5, 0.58, 0.3));
      parts.push(P("panel", capsule(0.5, 1.4), { position: [0, -1.05, -0.55], scale: [1.7, 1, 0.55] }));
      parts.push(...[-1, 1].map((s) => P("st" + s, capsule(0.2, 1.2), { position: [s * 0.9, -0.85, 0.15] })));
      break;
    case "wavy":
      parts.push(cap(1.4, -0.45), back(2.0), ...bangs(4, 0.6, 0.3, 0.2));
      [-1, 1].forEach((s) =>
        [[0.0, 0.05], [-0.3, -0.08], [-0.58, -0.2]].forEach(([y, z], j) =>
          parts.push(P(`w${s}${j}`, sphere(0.32, 18, 14), { position: [s * (0.97 - j * 0.03), y, z] }))
        )
      );
      break;
    case "curly": {
      const n = 46;
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 1.3; // top → slightly below equator
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.39996; // golden angle
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (z > 0.45 && y < 0.55) continue; // keep the face clear
        parts.push(P("c" + i, sphere(0.3, 16, 12), { position: [x * 1.02, y * 1.02 + 0.02, z * 1.02], outline: 0.06 }));
      }
      break;
    }
    case "short":
    default:
      parts.push(cap(1.25, -0.55), ...bangs(5, 0.62, 0.28));
      [[-0.3, 0.95, 0.2, -0.4], [0.05, 1.02, 0.1, 0.1], [0.38, 0.92, 0.15, 0.5], [0.15, 0.9, -0.4, 0.3]].forEach(([x, y, z, rz], i) =>
        parts.push(P("t" + i, <coneGeometry args={[0.2, 0.42, 10]} />, { position: [x, y, z], rotation: [0.2, 0, rz] }))
      );
      parts.push(...[-1, 1].map((s) => P("sb" + s, capsule(0.12, 0.2), { position: [s * 1.0, 0.05, 0.25] })));
      break;
  }
  return <group>{parts}</group>;
}

// ---------- body ----------
const TORSO_TOP = 1.2;
const bodyR = (y) => 0.62 + (TORSO_TOP - y) * (0.1 / 1.3); // tapered torso radius at height y

function Body({ c }) {
  const s = c.shirt || {};
  const a = c.apron;
  const dots = useMemo(() => {
    if (!s.dots) return [];
    return Array.from({ length: 16 }, (_, i) => {
      const ang = ((i * 0.618) % 1) * 1.8 - 0.9;
      const y = ((i * 0.381) % 1) * 1.1;
      const r = bodyR(y) + 0.01;
      return { pos: [Math.sin(ang) * r, y, Math.cos(ang) * r], color: s.dots[i % s.dots.length] };
    });
  }, [s.dots]);

  return (
    <group scale={[1, 1, 0.75]}>
      <Part geo={<cylinderGeometry args={[0.62, 0.72, 1.3, 32]} />} color={s.color} position={[0, 0.55, 0]} />
      <Part geo={<sphereGeometry args={[0.62, 32, 16, 0, TAU, 0, Math.PI / 2]} />} color={s.color} position={[0, TORSO_TOP, 0]} scale={[1, 0.45, 1]} />
      <Part geo={<torusGeometry args={[0.26, 0.07, 10, 24]} />} color={s.color} position={[0, 1.44, 0]} rotation={[Math.PI / 2, 0, 0]} outline={0.06} />
      <Part geo={<cylinderGeometry args={[0.72, 0.72, 0.35, 32]} />} color={c.pants || s.color} position={[0, -0.25, 0]} />

      {s.collar && [-1, 1].map((k) => (
        <Part key={k} geo={box(0.24, 0.13, 0.05)} color={s.collar} position={[k * 0.13, 1.36, 0.52]} rotation={[-0.55, 0, k * 0.5]} outline={0.08} />
      ))}
      {s.buttons && [1.0, 0.75, 0.5, 0.25].map((y) => (
        <mesh key={y} position={[0, y, bodyR(y) + 0.01]}>
          {sphere(0.035, 10, 8)}
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {s.pocket && <Part geo={box(0.22, 0.22, 0.03)} color={s.color} position={[0.3, 0.75, bodyR(0.75) - 0.02]} outline={0.1} />}
      {dots.map((d, i) => (
        <mesh key={i} position={d.pos}>
          {sphere(0.045, 10, 8)}
          <meshBasicMaterial color={d.color} />
        </mesh>
      ))}

      {a && (
        <group>
          {/* skirt flares out like the A-pose art; skirt + bib are open cylinder arcs that wrap the body */}
          <Part geo={<cylinderGeometry args={[0.74, 1.0, 1.5, 28, 1, true, -0.95, 1.9]} />} color={a.color} position={[0, -0.3, 0]} />
          <Part geo={<cylinderGeometry args={[0.66, 0.7, 0.62, 24, 1, true, -0.7, 1.4]} />} color={a.color} position={[0, 0.95, 0]} />
          {a.pocket && <Part geo={box(0.66, 0.42, 0.03)} color={a.color} position={[0, -0.35, 0.86]} rotation={[-0.08, 0, 0]} outline={0.06} />}
          {/* straps over the shoulders, crossing into an X on the back, tied in a bow */}
          {[-1, 1].map((k) => (
            <Part key={"s" + k} geo={<torusGeometry args={[0.62, 0.045, 8, 24, Math.PI]} />} color={a.strap} position={[k * 0.3, 1.22, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.42, 1]} outline={0} />
          ))}
          {[-1, 1].map((k) => (
            <Part key={"x" + k} geo={box(0.08, 1.0, 0.03)} color={a.strap} position={[0, 0.62, -bodyR(0.62) - 0.03]} rotation={[0, 0, k * 0.55]} outline={0.12} />
          ))}
          {[-1, 1].map((k) => (
            <Part key={"w" + k} geo={sphere(0.09, 12, 10)} color={a.strap} position={[k * 0.1, 0.05, -bodyR(0.05) - 0.04]} scale={[1.3, 0.7, 0.5]} outline={0.1} />
          ))}
        </group>
      )}
    </group>
  );
}

function Arm({ c, side, armRef }) {
  const s = c.shirt || {};
  return (
    <group ref={armRef} position={[side * 0.78, SHOULDER_Y, 0]}>
      {s.sleeves === "long" ? (
        <Part geo={capsule(0.15, 0.72)} color={s.color} position={[0, -0.5, 0]} />
      ) : (
        <>
          <Part geo={capsule(0.18, 0.18)} color={s.color} position={[0, -0.2, 0]} />
          <Part geo={capsule(0.13, 0.55)} color={c.skin} position={[0, -0.6, 0]} />
        </>
      )}
      <Part geo={sphere(0.14)} color={c.skin} position={[0, -0.98, 0]} />
    </group>
  );
}

function Leg({ c, side, legRef }) {
  return (
    <group ref={legRef} position={[side * 0.33, -0.35, 0]}>
      <Part geo={<cylinderGeometry args={[0.3, 0.34, 1.5, 20]} />} color={c.pants || "#7b4a2b"} position={[0, -0.75, 0]} />
      <Part geo={sphere(0.3, 20, 14)} color={c.shoes || "#fff4e2"} position={[0, -1.55, 0.08]} scale={[1, 0.55, 1.35]} />
    </group>
  );
}

// ---------- procedural character + pose animation ----------
function Character({ c, pose, mood, still, rotRef }) {
  const root = useRef(), head = useRef();
  const armL = useRef(), armR = useRef(), legL = useRef(), legR = useRef();

  useFrame((st) => {
    const t = still ? 0 : st.clock.elapsedTime;
    const g = root.current;
    if (!g) return;
    g.rotation.y += (rotRef.current - g.rotation.y) * 0.15;
    const br = Math.sin(t * 2);
    let y = br * 0.02, hx = 0, hz = Math.sin(t * 1.3) * 0.04;
    let L = [0, 0, -0.12 - br * 0.02], R = [0, 0, 0.12 + br * 0.02]; // arm rotations [x, y, z]
    let lx = 0, rx = 0; // leg swing

    switch (pose) {
      case "wave":
        R = [0, 0, 2.5 + Math.sin(t * 9) * 0.28];
        break;
      case "nod":
        hx = Math.max(0, Math.sin(t * 5)) * 0.22;
        break;
      case "cheer": {
        const w = Math.sin(t * 10) * 0.15;
        y = Math.abs(Math.sin(t * 5)) * 0.3;
        L = [0.35, 0, -2.25 - w]; // V-shape, tipped forward so the arms clear the hair
        R = [0.35, 0, 2.25 + w];
        break;
      }
      case "think": // right hand to chin, left arm folded across
        R = [-2.0, 0, -0.5];
        L = [-1.2, 0, 0.6];
        hx = 0.05;
        hz = 0.12 + Math.sin(t * 1.3) * 0.03;
        break;
      case "walk": {
        const w = Math.sin(t * 6);
        lx = w * 0.45;
        rx = -w * 0.45;
        L = [-w * 0.4, 0, -0.12];
        R = [w * 0.4, 0, 0.12];
        y = Math.abs(Math.cos(t * 6)) * 0.06;
        break;
      }
      default:
        break;
    }
    g.position.y = y;
    head.current.rotation.set(hx, 0, hz);
    armL.current.rotation.set(...L);
    armR.current.rotation.set(...R);
    legL.current.rotation.x = lx;
    legR.current.rotation.x = rx;
  });

  return (
    <group ref={root}>
      <Body c={c} />
      <Leg c={c} side={-1} legRef={legL} />
      <Leg c={c} side={1} legRef={legR} />
      <Arm c={c} side={-1} armRef={armL} />
      <Arm c={c} side={1} armRef={armR} />
      <group ref={head} position={[0, HEAD_Y, 0]}>
        <Part geo={sphere(1, 40, 28)} color={c.skin} scale={[1.06, 1, 1]} />
        {[-1, 1].map((s) => <Part key={s} geo={sphere(0.17)} color={c.skin} position={[s * 1.03, -0.05, 0]} />)}
        {c.earrings && [-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.04, -0.24, 0.05]}>
            {sphere(0.05, 10, 8)}
            <meshToonMaterial color={c.earrings} gradientMap={toonGradient()} />
          </mesh>
        ))}
        <Face c={c} mood={mood} still={still} />
        <Hair style={c.hair?.style} color={c.hair?.color} />
      </group>
    </group>
  );
}

// ---------- GLB detection ----------
const glbChecks = new Map(); // url → Promise<boolean>
function useGlbAvailable(url) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!url) return setOk(false);
    let live = true;
    if (!glbChecks.has(url)) {
      glbChecks.set(url, fetch(url, { method: "HEAD" })
        .then((r) => r.ok && !(r.headers.get("content-type") || "").includes("text/html"))
        .catch(() => false));
    }
    glbChecks.get(url).then((v) => live && setOk(v));
    return () => { live = false; };
  }, [url]);
  return ok;
}

// camera presets: whole body, or head-and-shoulders like the patient photo
const FRAMES = { full: { y: 0.7, d: 12 }, bust: { y: 1.95, d: 7.2 } };
function Framing({ framing }) {
  const { camera } = useThree();
  useEffect(() => {
    const f = FRAMES[framing] || FRAMES.full;
    camera.position.set(0, f.y, f.d);
    camera.lookAt(0, f.y, 0);
    camera.updateProjectionMatrix();
  }, [framing, camera]);
  return null;
}

export default function Character3D({
  character = 1, pose = "idle", mood, framing = "full", height = 340, interactive = true, style, onSource,
}) {
  const c = typeof character === "object" ? character : CHARACTERS[character] || CHARACTERS[1];
  const face = mood || (pose === "cheer" ? "happy" : c.mood);
  const rot = useRef(0);
  const drag = useRef(null);
  const [still, setStill] = useState(false);
  const glbFound = useGlbAvailable(c.model);
  const [glbFailed, setGlbFailed] = useState(false);
  const useGlb = glbFound && !glbFailed;

  useEffect(() => { setGlbFailed(false); }, [c.model]);
  useEffect(() => { onSource?.(useGlb ? "glb" : "procedural"); }, [useGlb, onSource]);

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setStill(m.matches);
    const f = (e) => setStill(e.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);

  const handlers = interactive
    ? {
        onPointerDown: (e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); },
        onPointerMove: (e) => {
          if (drag.current == null) return;
          rot.current += (e.clientX - drag.current) * 0.012;
          drag.current = e.clientX;
        },
        onPointerUp: () => { drag.current = null; },
        onPointerCancel: () => { drag.current = null; },
      }
    : {};

  const procedural = <Character c={c} pose={pose} mood={face} still={still} rotRef={rot} />;
  const decalFace = () =>
    c.face ? (
      <Suspense fallback={null}>
        <group scale={[1.06, 1, 1]}><FaceDecal dir={c.face} mood={face} /></group>
      </Suspense>
    ) : null;

  return (
    <div style={{ height, touchAction: "none", cursor: interactive ? "grab" : "default", ...style }} {...handlers}>
      {/* flat = no tone mapping, so on-screen colors match the hex values in lib/characters.js */}
      <Canvas flat dpr={[1, 2]} camera={{ position: [0, FRAMES.full.y, FRAMES.full.d], fov: 30 }}>
        <Framing framing={framing} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[1.5, 3, 6]} intensity={1.4} />
        <directionalLight position={[-4, 2, -3]} intensity={0.35} />
        {useGlb ? (
          <Boundary key={c.model} fallback={procedural} onError={() => setGlbFailed(true)}>
            <Suspense fallback={procedural}>
              <CharacterGLB url={c.model} pose={pose} mood={face} still={still} rotRef={rot}
                height={MODEL_HEIGHT} footY={FOOT_Y} renderFace={decalFace} />
            </Suspense>
          </Boundary>
        ) : (
          procedural
        )}
      </Canvas>
    </div>
  );
}
