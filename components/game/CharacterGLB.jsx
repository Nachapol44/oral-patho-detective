"use client";

// CharacterGLB — plays a rigged .glb made to docs/character-model-spec.md.
//   pose → animation clip of the same name (cross-faded), falls back to "idle"
//   mood → morph target of the same name; if the model has none, renderFace() is
//          attached to an empty named "face_anchor" (head center, head radius = 1 unit)
// The model is scaled to `height` and its feet put at `footY`, so the same camera
// framing works for both the GLB and the procedural character.

import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { toonGradient } from "./toon";

export default function CharacterGLB({ url, pose, mood, still, rotRef, height, footY, renderFace }) {
  const gltf = useLoader(GLTFLoader, url, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const root = useRef();
  const current = useRef(null);
  const mixer = useMemo(() => new THREE.AnimationMixer(gltf.scene), [gltf]);

  // one-time prep: toon materials, no culling pops on skinned meshes, normalize size + feet
  useMemo(() => {
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const m = o.material;
      o.material = new THREE.MeshToonMaterial({
        map: m.map || null, color: m.color || new THREE.Color("#ffffff"), gradientMap: toonGradient(),
        transparent: m.transparent, alphaTest: m.alphaTest, side: m.side,
      });
    });
    gltf.scene.scale.setScalar(1);
    gltf.scene.position.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const s = height / Math.max(1e-6, box.max.y - box.min.y);
    gltf.scene.scale.setScalar(s);
    gltf.scene.position.set(-((box.min.x + box.max.x) / 2) * s, footY - box.min.y * s, -((box.min.z + box.max.z) / 2) * s);
  }, [gltf, height, footY]);

  // pose → clip
  useEffect(() => {
    const clip = THREE.AnimationClip.findByName(gltf.animations, pose) || THREE.AnimationClip.findByName(gltf.animations, "idle");
    if (!clip) return;
    const next = mixer.clipAction(clip);
    next.reset().setEffectiveWeight(1).play();
    if (current.current && current.current !== next) current.current.crossFadeTo(next, 0.25, false);
    current.current = next;
  }, [pose, gltf, mixer]);

  // mood → morph targets
  const hasMorph = useMemo(() => {
    let found = false;
    gltf.scene.traverse((o) => {
      if (!o.morphTargetDictionary || !o.morphTargetInfluences) return;
      for (const [name, i] of Object.entries(o.morphTargetDictionary)) {
        o.morphTargetInfluences[i] = name === mood ? 1 : 0;
        if (name === mood) found = true;
      }
    });
    return found;
  }, [gltf, mood]);
  const anchor = useMemo(() => gltf.scene.getObjectByName("face_anchor"), [gltf]);

  useFrame((_, dt) => {
    if (!still) mixer.update(dt);
    if (root.current) root.current.rotation.y += (rotRef.current - root.current.rotation.y) * 0.15;
  });

  return (
    <group ref={root}>
      <primitive object={gltf.scene} />
      {!hasMorph && anchor && renderFace && createPortal(renderFace(), anchor)}
    </group>
  );
}
