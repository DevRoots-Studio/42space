import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector2,
  WebGLRenderer,
} from "three";
import { type Block, blockParts, clamp, disposeAll, land, makeCase } from "./parts.ts";

type Piece = { block: Block; group: Group; size: number; leaving: boolean };

/** A pile you build by picking tools. New ones land on top, and the case stays above them. */
export class Pile {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(24, 1, 1, 100);
  private pieces: Piece[] = [];
  private bag = makeCase();
  private reach = 4;
  private pointer = new Vector2();
  private sway = new Vector2();
  private frame = 0;
  private last = 0;
  private visible = true;
  private aspect = 1;

  constructor(
    canvas: HTMLCanvasElement,
    private still: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const sun = new DirectionalLight("#fff4e0", 2.6);
    sun.position.set(-7, 12, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 9, bottom: -4, near: 1, far: 40 });
    const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ color: "#1c4f9c", opacity: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(new HemisphereLight("#ffffff", "#9db0ff", 2.3), sun, floor, this.bag);
  }

  show(blocks: Block[]) {
    for (const piece of this.pieces) piece.leaving = !blocks.includes(piece.block);
    for (const block of blocks) {
      const known = this.pieces.find((piece) => piece.block === block);
      if (known) continue;
      const { body, front, paint, name } = blockParts(block);
      const mesh = new Mesh(body, paint);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const group = new Group().add(mesh, new Mesh(front, name));
      this.scene.add(group);
      this.pieces.push({ block, group, size: 0, leaving: false });
    }
    this.wake();
  }

  point(x: number, y: number) {
    this.pointer.set(x, y);
    this.wake();
  }

  resize(width: number, height: number) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.aspect = width / height;
    this.wake();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
  }

  private wake() {
    if (this.frame || !this.visible) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  }

  private draw = (now: number) => {
    this.frame = 0;
    const step = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    let moving = false;
    let top = 0;

    for (const piece of [...this.pieces]) {
      const goal = piece.leaving ? 0 : 1;
      if (piece.size !== goal) {
        piece.size = this.still ? goal : clamp(piece.size + Math.sign(goal - piece.size) * step * 2.4);
        moving = true;
      }
      if (piece.leaving && piece.size === 0) {
        this.scene.remove(piece.group);
        disposeAll(piece.group);
        this.pieces.splice(this.pieces.indexOf(piece), 1);
        continue;
      }
      const scale = Math.max(0.001, piece.leaving ? piece.size : land(piece.size));
      const { block, group } = piece;
      group.position.set(block.shift * 1.4, top, 0);
      group.rotation.y = block.turn * 1.5 + (1 - piece.size) * 0.9;
      group.scale.setScalar(scale);
      top += block.height * scale;
    }
    this.bag.position.y = top;
    this.bag.rotation.y = -0.14;

    // The camera steps back as the pile grows.
    const ease = this.still ? 1 : 1 - Math.exp(-step * 6);
    const goal = Math.max(4.4, top + 1.9);
    this.reach += (goal - this.reach) * ease;
    this.sway.lerp(this.pointer, this.still ? 0 : ease);
    moving ||= Math.abs(goal - this.reach) > 0.002 || (!this.still && this.sway.distanceTo(this.pointer) > 0.002);

    const distance = (Math.max(this.reach, 2.9 / this.aspect) / 2 / Math.tan((12 * Math.PI) / 180)) * 1.06;
    const angle = -0.42 + this.sway.x * 0.35;
    this.camera.aspect = this.aspect;
    this.camera.position.set(Math.sin(angle) * distance, this.reach * 0.5 + distance * 0.16, Math.cos(angle) * distance);
    this.camera.lookAt(0, this.reach / 2 - 0.15, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    if (moving && this.visible) this.frame = requestAnimationFrame(this.draw);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.visible = false;
    disposeAll(this.scene);
    this.renderer.dispose();
  }
}
