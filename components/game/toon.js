// Shared 3-step toon ramp for the 3D characters (procedural and GLB).
import * as THREE from "three";

let gradTex;
export function toonGradient() {
  if (!gradTex) {
    const d = new Uint8Array([185, 185, 185, 255, 232, 232, 232, 255, 255, 255, 255, 255]);
    gradTex = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
    gradTex.generateMipmaps = false;
    gradTex.needsUpdate = true;
  }
  return gradTex;
}
