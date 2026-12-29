import * as THREE from 'three';
import {
  steelTextures,
  castIronTextures,
  brushedTinTextures,
  featherTexture,
  leatherTexture,
  woodTexture,
  fabricTexture,
  skinTexture,
} from './textures.js';

let M = null;
export function materials() {
  if (M) return M;
  const steel = steelTextures(3);
  const steel2 = steelTextures(9);
  const iron = castIronTextures(19);
  const tin = brushedTinTextures(29);
  const feat = featherTexture(31);
  const lth = leatherTexture(37);
  const fab = fabricTexture();
  const skinN = skinTexture();

  M = {
    skin: new THREE.MeshPhysicalMaterial({
      color: 0xdca07b,
      roughness: 0.5,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xffcdb6),
      sheenRoughness: 0.52,
      bumpMap: skinN,
      bumpScale: 0.45,
      clearcoat: 0.08,
    }),
    lip: new THREE.MeshStandardMaterial({ color: 0xa65a4e, roughness: 0.46 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x352216, roughness: 0.85, bumpMap: fab, bumpScale: 1.8 }),
    beard: new THREE.MeshStandardMaterial({ color: 0x4b3629, roughness: 0.92, bumpMap: fab, bumpScale: 2.2 }),
    eyeWhite: new THREE.MeshPhysicalMaterial({ color: 0xf4f0ea, roughness: 0.14, clearcoat: 1 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0x402a1a, roughness: 0.18, clearcoat: 1 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x260c0a, roughness: 0.9 }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.35 }),

    // Character outfits — strong contrast against studio sky
    shirtMustard: new THREE.MeshStandardMaterial({ color: 0xd99226, roughness: 0.86, bumpMap: fab, bumpScale: 1.3 }),
    shirtMustardCuff: new THREE.MeshStandardMaterial({ color: 0xb7761b, roughness: 0.88, bumpMap: fab, bumpScale: 1.5 }),
    shirtArcher: new THREE.MeshStandardMaterial({ color: 0x2c4b3c, roughness: 0.9, bumpMap: fab, bumpScale: 1.4 }),
    pantsNavy: new THREE.MeshStandardMaterial({ color: 0x242e40, roughness: 0.88, bumpMap: fab, bumpScale: 1.3 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.92, bumpMap: fab, bumpScale: 1.2 }),
    clothGrey: new THREE.MeshStandardMaterial({ color: 0x3b4448, roughness: 0.9, bumpMap: fab, bumpScale: 1.2 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x4e321e, roughness: 0.56, bumpMap: lth, bumpScale: 0.008 }),
    leatherDark: new THREE.MeshStandardMaterial({ color: 0x311e12, roughness: 0.62, bumpMap: lth, bumpScale: 0.009 }),
    sneaker: new THREE.MeshStandardMaterial({ color: 0xede9df, roughness: 0.65 }),
    shoeSole: new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.82 }),

    // Heavy cast-iron skillet materials
    castIron: new THREE.MeshPhysicalMaterial({
      color: 0x4b515c,
      map: iron.color,
      metalness: 0.54,
      roughness: 0.56,
      roughnessMap: iron.rough,
      bumpMap: iron.bump,
      bumpScale: 0.0042,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
      side: THREE.DoubleSide,
    }),
    castIronCut: new THREE.MeshPhysicalMaterial({
      color: 0x8a929e,
      metalness: 0.86,
      roughness: 0.34,
      roughnessMap: steel.rough,
    }),
    // Glowing amber metallic cut face on sliced 3D cast-iron skillet
    cutFaceIron: new THREE.MeshPhysicalMaterial({
      color: 0xffc65a,
      metalness: 0.55,
      roughness: 0.28,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    }),
    // Glowing cyan-silver cut face on sliced 3D aluminum pot
    cutFaceTin: new THREE.MeshPhysicalMaterial({
      color: 0x9be7ff,
      metalness: 0.72,
      roughness: 0.20,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.62,
      side: THREE.DoubleSide,
    }),

    // Thin shiny aluminum/tin pot materials
    tinPot: new THREE.MeshPhysicalMaterial({
      color: 0xd6dce4,
      map: tin.color,
      metalness: 0.95,
      roughness: 0.24,
      roughnessMap: tin.rough,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    }),
    tinPotDark: new THREE.MeshStandardMaterial({
      color: 0x8f98a4,
      metalness: 0.92,
      roughness: 0.34,
      side: THREE.DoubleSide,
    }),
    bakelite: new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.36, metalness: 0.15 }),

    // Studio test bench & architectural props
    benchTop: new THREE.MeshPhysicalMaterial({
      color: 0x263244,
      roughness: 0.42,
      metalness: 0.25,
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
    }),
    benchTrim: new THREE.MeshStandardMaterial({ color: 0x62738c, metalness: 0.78, roughness: 0.32 }),
    benchLeg: new THREE.MeshStandardMaterial({ color: 0x1a2332, metalness: 0.62, roughness: 0.42 }),

    // Shared zach metals & wood
    steel: new THREE.MeshPhysicalMaterial({ color: 0xc4c6ca, map: steel.color, metalness: 1, roughness: 0.42, roughnessMap: steel.rough, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    steelDark: new THREE.MeshPhysicalMaterial({ color: 0x45494f, map: steel2.color, metalness: 1, roughness: 0.28, roughnessMap: steel2.rough }),
    steelBright: new THREE.MeshPhysicalMaterial({ color: 0xd6d9de, metalness: 1, roughness: 0.2, roughnessMap: steel2.rough }),
    wood: new THREE.MeshStandardMaterial({ map: woodTexture(7), color: 0xa67446, roughness: 0.74 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodTexture(21), color: 0x6f4d32, roughness: 0.78 }),
    rivet: new THREE.MeshStandardMaterial({ color: 0xb68b52, metalness: 0.85, roughness: 0.32 }),
    featherRed: new THREE.MeshStandardMaterial({ color: 0xd94b3d, map: feat, roughness: 0.74, side: THREE.DoubleSide }),
    feather: new THREE.MeshStandardMaterial({ color: 0xf0ece0, map: feat, roughness: 0.74, side: THREE.DoubleSide }),
    string: new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.58 }),
  };
  return M;
}
