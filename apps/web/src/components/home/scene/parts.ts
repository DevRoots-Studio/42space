import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const INK = "#0a0f3d";
export const DISPLAY_FONT = '"Special Gothic Expanded One"';
export const BLOCK_DEPTH = 1.02;

export type Block = { label: string; color: string; width: number; height: number; turn: number; shift: number };

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
/** Lands with a small overshoot, like something put down with weight. */
export const land = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

export function pictureOf(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function nameplate({ label, color, width, height }: Block) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = color === "#2336ef" ? "#ffffff" : INK;
  context.textAlign = "center";
  let size = canvas.height * 0.62;
  context.font = `${size}px ${DISPLAY_FONT}`;
  size *= Math.min(1, (canvas.width * 0.84) / context.measureText(label).width);
  context.font = `${size}px ${DISPLAY_FONT}`;
  context.fillText(label, canvas.width / 2, canvas.height / 2 + size * 0.34);
  return pictureOf(canvas);
}

/** The two parts of a block, standing on y = 0: its body, and its name on the front. */
export function blockParts(block: Block) {
  const { width, height, color } = block;
  const body = new RoundedBoxGeometry(width, height, BLOCK_DEPTH, 2, 0.1);
  body.translate(0, height / 2, 0);
  const front = new PlaneGeometry(width, height);
  front.translate(0, height / 2, BLOCK_DEPTH / 2 + 0.004);
  return {
    body,
    front,
    paint: new MeshStandardMaterial({ color, roughness: 0.5 }),
    name: new MeshBasicMaterial({ map: nameplate(block), transparent: true }),
  };
}

/** The case from the logo: a handle, and a gauge that is a little used. */
export function makeCase() {
  const group = new Group();
  const white = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 });
  const ink = new MeshStandardMaterial({ color: INK, roughness: 0.6 });
  const orange = new MeshStandardMaterial({ color: "#ff7417", roughness: 0.4 });
  const add = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
  };
  add(new RoundedBoxGeometry(1.26, 1, 0.62, 4, 0.2), white, 0, 0.5, 0);
  add(new TorusGeometry(0.27, 0.07, 10, 24, Math.PI), white, 0, 0.98, 0);
  add(new RoundedBoxGeometry(0.92, 0.36, 0.1, 3, 0.05), ink, 0, 0.45, 0.28);
  add(new RoundedBoxGeometry(0.22, 0.26, 0.1, 3, 0.05), orange, -0.29, 0.45, 0.305);
  return group;
}

/** Frees everything under `root` that lives on the graphics card. */
export function disposeAll(root: Object3D) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    object.material.map?.dispose();
    object.material.dispose();
  });
}
