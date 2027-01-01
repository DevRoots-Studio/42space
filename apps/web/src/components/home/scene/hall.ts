import {
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { blocks, DESK, desks, type Seat, seatAt, seats, TOWER_Z } from "./layout.ts";
import { blockParts, clamp, DISPLAY_FONT, disposeAll, INK, land, makeCase, pictureOf } from "./parts.ts";

const BLUE = "#2336ef";

/** How the camera looks at the seat you are on, for each part of the story. */
type Shot = {
  /** Where the camera stands, seen from the point it looks at. */
  from: [number, number, number];
  /** How much of your position the camera follows, from 0 (the hall) to 1 (your seat). */
  follow: number;
  /** Height of the point it looks at. */
  height: number;
  /** Where that point lands on the screen, from 0 to 1. */
  at: [number, number];
};

const WIDE: Shot[] = [
  { from: [-4.6, 6.2, 16.5], follow: 1, height: 3.4, at: [0.76, 0.58] },
  { from: [-1.9, 1.7, 11.5], follow: 1, height: 3.7, at: [0.72, 0.5] },
  { from: [-3, 8.5, 17], follow: 1, height: 2.6, at: [0.68, 0.56] },
  { from: [-7, 27, 41], follow: 0, height: 0, at: [1, 0.52] },
];
const TALL: Shot[] = [
  { from: [-3.4, 4.6, 25], follow: 1, height: 3.4, at: [0.76, 0.79] },
  { from: [-2.4, 2.2, 25], follow: 1, height: 3.4, at: [0.62, 0.82] },
  { from: [-3.6, 8.5, 32], follow: 1, height: 2.6, at: [0.6, 0.84] },
  { from: [-7, 32, 72], follow: 0, height: 0, at: [0.62, 0.78] },
];

/** The seat you are on in each part of the story. */
const START = seatAt(2, 2);
const STOPS = [START, START, seatAt(1, 1), seatAt(3, 4)];

const smooth = (t: number) => t * t * (3 - 2 * t);

export type HallEvents = {
  /** You sat down somewhere else. */
  onMove: (seat: Seat) => void;
  /** The setup at your seat finished building. */
  onReady: (seat: Seat) => void;
  /** Where your seat is on the screen, in pixels, for the label beside it. */
  onPlace: (x: number, y: number) => void;
};

export class Hall {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private fog = new Fog(BLUE, 30, 84);
  private camera = new PerspectiveCamera(32, 1, 1, 140);
  /** Every block and its name, in pairs that share their positions. */
  private blockMeshes: InstancedMesh[] = [];
  private screens: InstancedMesh;
  private desktop: Mesh;
  private targets: InstancedMesh;
  private bag = makeCase();

  /** How much of each seat's tower is built, now and in the end. */
  private built = new Float32Array(seats.length);
  private visited = new Set<number>();
  /** The place of each tower in the block meshes. Seats get one when their tower is first built. */
  private slots = new Map<number, number>();
  private seat = START;
  private hop?: { from: Vector3; to: Seat; start: number; length: number };
  private waiting = true;
  private hovered = -1;

  private part = 0;
  private shownPart = 0;
  private stop = 0;
  private focus = new Vector3(START.x, 0, START.z);
  private pointer = new Vector2();
  private sway = new Vector2();

  private size = new Vector2(1, 1);
  private frame = 0;
  private last = 0;
  private visible = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private events: HallEvents,
    private still: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // The camera moves far more often than the hall does, so shadows are redrawn only when asked.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.fog = this.fog;

    this.addLights();
    this.addFloor();
    this.addFurniture();
    this.screens = this.addScreens();
    this.desktop = this.addDesktop();
    this.targets = this.addTargets();
    this.addBlocks();
    this.scene.add(this.bag);

    this.bag.position.set(START.x, still ? 0 : 16, START.z + TOWER_Z);
    if (still) this.arrive(START);
    else this.hop = { from: this.bag.position.clone(), to: START, start: performance.now() + 250, length: 750 };
    this.paintScreens();
    this.events.onMove(START);
  }

  private addLights() {
    this.scene.add(new HemisphereLight("#ffffff", "#7d89ff", 2.3));
    const sun = new DirectionalLight("#fff4e0", 2.6);
    sun.position.set(-20, 24, 16);
    sun.target.position.set(0, 0, -16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.radius = 2.5;
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 100 });
    this.scene.add(sun, sun.target);
  }

  /** Only the shadows are drawn, so the floor is exactly the colour of the page. */
  private addFloor() {
    const floor = new Mesh(new PlaneGeometry(220, 220), new ShadowMaterial({ color: "#0a1199", opacity: 0.55 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  private instances(geometry: BufferGeometry, material: Material, count: number, shadows = true) {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private addFurniture() {
    const matrix = new Matrix4();
    const top = new RoundedBoxGeometry(DESK.width, DESK.height, DESK.depth, 2, 0.1);
    top.translate(0, DESK.top - DESK.height / 2, 0);
    const legs = [-1, 1].map((side) => {
      const leg = new RoundedBoxGeometry(0.24, DESK.top - DESK.height, DESK.depth - 0.5, 1, 0.06);
      leg.translate(side * (DESK.width / 2 - 0.6), (DESK.top - DESK.height) / 2, 0);
      return leg;
    });
    const desk = this.instances(
      mergeGeometries([top, ...legs]),
      new MeshStandardMaterial({ color: "#4a5cff", roughness: 0.7 }),
      desks.length,
    );
    desks.forEach(({ x, z }, index) => desk.setMatrixAt(index, matrix.makeTranslation(x, 0, z)));

    const panel = new RoundedBoxGeometry(1.5, 1.02, 0.09, 1, 0.04);
    panel.translate(0, DESK.top + 0.86, 0.3);
    const neck = new RoundedBoxGeometry(0.34, 0.5, 0.07, 1, 0.02);
    neck.translate(0, DESK.top + 0.28, 0.24);
    const foot = new RoundedBoxGeometry(0.5, 0.05, 0.42, 1, 0.02);
    foot.translate(0, DESK.top + 0.025, 0.26);
    const keys = new RoundedBoxGeometry(0.86, 0.06, 0.28, 1, 0.025);
    keys.translate(-0.1, DESK.top + 0.03, 0.86);
    const mouse = new RoundedBoxGeometry(0.15, 0.07, 0.24, 1, 0.03);
    mouse.translate(0.56, DESK.top + 0.035, 0.86);
    const machine = this.instances(
      mergeGeometries([panel, neck, foot, keys, mouse]),
      new MeshStandardMaterial({ color: "#c3cdff", roughness: 0.45 }),
      seats.length,
    );

    const cushion = new RoundedBoxGeometry(0.92, 0.2, 0.86, 1, 0.08);
    cushion.translate(0, 0.95, 2.05);
    const back = new RoundedBoxGeometry(0.88, 0.72, 0.14, 1, 0.05);
    back.translate(0, 1.5, 2.5);
    const pole = new RoundedBoxGeometry(0.14, 0.9, 0.14, 1, 0.03);
    pole.translate(0, 0.45, 2.05);
    const base = new RoundedBoxGeometry(0.72, 0.08, 0.72, 1, 0.03);
    base.translate(0, 0.05, 2.05);
    const chair = this.instances(
      mergeGeometries([cushion, back, pole, base]),
      new MeshStandardMaterial({ color: "#1a28c4", roughness: 0.8 }),
      seats.length,
    );
    for (const seat of seats) {
      matrix.makeTranslation(seat.x, 0, seat.z);
      machine.setMatrixAt(seat.index, matrix);
      // Nobody pushes every chair back the same way.
      const turn = Math.sin(seat.index * 12.9898) * 0.28;
      matrix.makeRotationY(turn).setPosition(seat.x - Math.sin(turn) * 2.05, 0, seat.z + 2.05 * (1 - Math.cos(turn)));
      chair.setMatrixAt(seat.index, matrix);
    }
  }

  private addScreens() {
    const face = new PlaneGeometry(1.38, 0.8);
    face.translate(0, DESK.top + 0.91, 0.352);
    const mesh = this.instances(face, new MeshBasicMaterial({ color: "#ffffff" }), seats.length, false);
    const matrix = new Matrix4();
    for (const { index, x, z } of seats) mesh.setMatrixAt(index, matrix.makeTranslation(x, 0, z));
    return mesh;
  }

  /** What your own screen shows once the setup is there. */
  private addDesktop() {
    const canvas = document.createElement("canvas");
    canvas.width = 552;
    canvas.height = 320;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = `40px ${DISPLAY_FONT}`;
    blocks.slice(0, 5).forEach(({ label }, index) => {
      context.fillStyle = "#ff7417";
      context.fillRect(40, 41 + index * 52, 26, 26);
      context.fillStyle = INK;
      context.fillText(label, 88, 68 + index * 52);
    });
    const map = pictureOf(canvas);
    const face = new PlaneGeometry(1.38, 0.8);
    face.translate(0, DESK.top + 0.91, 0.356);
    const mesh = new Mesh(face, new MeshBasicMaterial({ map }));
    mesh.visible = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** Invisible boxes around each seat, larger than the machine so they are easy to hit. */
  private addTargets() {
    const box = new RoundedBoxGeometry(2, 3, 3.6, 1, 0.01);
    box.translate(0, 1.7, 0.6);
    const mesh = new InstancedMesh(box, new MeshBasicMaterial(), seats.length);
    const matrix = new Matrix4();
    for (const { index, x, z } of seats) mesh.setMatrixAt(index, matrix.makeTranslation(x, 0, z));
    mesh.computeBoundingSphere();
    return mesh;
  }

  private addBlocks() {
    for (const block of blocks) {
      const { body, front, paint, name } = blockParts(block);
      const mesh = this.instances(body, paint, seats.length);
      const sticker = this.instances(front, name, seats.length, false);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      sticker.instanceMatrix = mesh.instanceMatrix;
      mesh.count = 0;
      sticker.count = 0;
      this.blockMeshes.push(mesh, sticker);
    }
  }

  private matrix = new Matrix4();
  private at = new Vector3();
  private turn = new Quaternion();
  private grow = new Vector3();
  private up = new Vector3(0, 1, 0);

  /** Stacks a seat's blocks for how much is built, and returns the height of the top. */
  private placeTower({ index, x, z }: Seat): number {
    const progress = this.built[index];
    let top = DESK.top;
    let slot = this.slots.get(index);
    if (slot === undefined) {
      if (progress === 0) return top;
      slot = this.slots.size;
      this.slots.set(index, slot);
      for (const mesh of this.blockMeshes) mesh.count = slot + 1;
    }
    blocks.forEach((block, order) => {
      const own = clamp(progress * (blocks.length * 0.55 + 1) - order * 0.55);
      const scale = own <= 0 ? 0 : own >= 1 ? 1 : Math.max(0.001, land(own));
      this.at.set(x + block.shift, top, z + TOWER_Z);
      this.turn.setFromAxisAngle(this.up, block.turn + Math.sin(index * 7.13 + order) * 0.06);
      this.matrix.compose(this.at, this.turn, this.grow.setScalar(scale));
      this.blockMeshes[order * 2].setMatrixAt(slot, this.matrix);
      top += block.height * scale;
    });
    return top;
  }

  private paintScreens() {
    this.desktop.visible = !this.hop;
    this.desktop.position.set(this.seat.x, 0, this.seat.z);
    const color = new Color();
    for (const { index } of seats) {
      const own = index === this.seat.index && !this.hop;
      const glow = own ? "#ffffff" : index === this.hovered ? "#ffc62e" : this.built[index] > 0.5 ? "#dbe2ff" : "#121d9e";
      this.screens.setColorAt(index, color.set(glow));
    }
    if (this.screens.instanceColor) this.screens.instanceColor.needsUpdate = true;
  }

  moveTo(seat: Seat) {
    if (seat === (this.hop?.to ?? this.seat)) return;
    this.events.onMove(seat);
    if (this.still) {
      this.arrive(seat);
      this.wake();
      return;
    }
    const from = this.bag.position.clone();
    const distance = Math.hypot(seat.x - from.x, seat.z - from.z);
    this.hop = { from, to: seat, start: performance.now(), length: clamp(420 + distance * 26, 480, 1100) };
    this.paintScreens();
    this.wake();
  }

  private arrive(seat: Seat) {
    this.hop = undefined;
    this.seat = seat;
    this.visited.add(seat.index);
    this.waiting = true;
    if (this.still) this.built[seat.index] = 1;
    this.placeTower(seat);
    this.paintScreens();
    for (const mesh of this.blockMeshes) mesh.instanceMatrix.needsUpdate = true;
  }

  /** `part` is how far the story has been scrolled: 0 is the opening, 3 is the whole hall. */
  setPart(part: number) {
    this.part = part;
    const stop = Math.round(part);
    if (stop !== this.stop) {
      // Your own choice of seat is kept until the story itself changes seats.
      if (STOPS[stop] !== STOPS[this.stop]) this.moveTo(STOPS[stop]);
      this.stop = stop;
    }
    this.wake();
  }

  private ray = new Raycaster();
  private seatUnder(x: number, y: number) {
    this.ray.setFromCamera(new Vector2((x / this.size.x) * 2 - 1, 1 - (y / this.size.y) * 2), this.camera);
    const hit = this.ray.intersectObject(this.targets)[0];
    return hit?.instanceId === undefined || hit.distance > 62 ? undefined : seats[hit.instanceId];
  }

  point(x: number, y: number) {
    this.pointer.set((x / this.size.x) * 2 - 1, (y / this.size.y) * 2 - 1);
    const hovered = this.seatUnder(x, y)?.index ?? -1;
    if (hovered !== this.hovered) {
      this.hovered = hovered;
      this.canvas.style.cursor = hovered < 0 ? "" : "pointer";
      this.paintScreens();
    }
    this.wake();
  }

  choose(x: number, y: number) {
    const seat = this.seatUnder(x, y);
    if (seat) this.moveTo(seat);
  }

  /** A free seat close to yours. */
  moveAnywhere() {
    const near = seats.filter(
      ({ index, x, z }) =>
        !this.visited.has(index) && Math.abs(x - this.seat.x) < 9 && z > -18 && z < -2 && Math.abs(x) < 15,
    );
    const pool = near.length ? near : seats.slice(18, 72);
    this.moveTo(pool[Math.floor(Math.random() * pool.length)]);
  }

  resize(width: number, height: number) {
    this.size.set(width, height);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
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

  /** Draws only while something moves, then sleeps. */
  private draw = (now: number) => {
    this.frame = 0;
    const step = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const changed = [this.moveBag(now), this.buildTowers(step)].some(Boolean);
    const moving = this.moveCamera(step) || changed;
    if (changed) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    if (moving && this.visible) this.frame = requestAnimationFrame(this.draw);
  };

  private moveBag(now: number) {
    if (!this.hop) return false;
    const { from, to, start, length } = this.hop;
    const t = clamp((now - start) / length);
    const travel = smooth(t);
    const ground = this.topOf(to);
    const arc = Math.sin(Math.PI * t) * (2.2 + Math.hypot(to.x - from.x, to.z - from.z) * 0.16);
    this.bag.position.set(
      from.x + (to.x - from.x) * travel,
      from.y + (ground - from.y) * t * t + arc,
      from.z + (to.z + TOWER_Z - from.z) * travel,
    );
    this.bag.rotation.set(0, Math.sin(Math.PI * t) * 0.9, Math.sin(Math.PI * 2 * t) * 0.16);
    if (t === 1) this.arrive(to);
    return true;
  }

  private topOf({ index }: Seat) {
    return this.built[index] > 0
      ? DESK.top + blocks.reduce((sum, { height }) => sum + height, 0) * this.built[index]
      : DESK.top;
  }

  private buildTowers(step: number) {
    // Near the end of the story, every other seat gets the same setup, from yours outwards.
    const reach = clamp((this.shownPart - 2.15) / 0.75) * 46;
    let changed = false;
    for (const seat of seats) {
      const near = Math.hypot(seat.x - this.focus.x * 0.4, (seat.z + 14) * 0.9) < reach;
      const goal = near || this.visited.has(seat.index) ? 1 : 0;
      const now = this.built[seat.index];
      if (now !== goal) {
        this.built[seat.index] = this.still ? goal : clamp(now + Math.sign(goal - now) * step * 0.85, 0, 1);
        changed = true;
        const top = this.placeTower(seat);
        if (seat === this.seat && !this.hop) this.bag.position.y = top;
      } else if (seat === this.seat && !this.hop) {
        this.bag.position.y = this.placeTower(seat);
        this.bag.rotation.set(0, -0.12, 0);
        if (this.waiting && now === 1) {
          this.waiting = false;
          this.events.onReady(seat);
        }
      }
    }
    if (changed) {
      for (const mesh of this.blockMeshes) mesh.instanceMatrix.needsUpdate = true;
      this.paintScreens();
    }
    return changed;
  }

  private look = new Vector3();
  private moveCamera(step: number) {
    const ease = this.still ? 1 : 1 - Math.exp(-step * 6);
    const goalPart = this.still ? Math.round(this.part) : this.part;
    this.shownPart += (goalPart - this.shownPart) * (this.still ? 1 : 1 - Math.exp(-step * 9));
    const { x, z } = this.hop?.to ?? this.seat;
    const travel = this.still ? 1 : 1 - Math.exp(-step * 3.2);
    this.focus.x += (x - this.focus.x) * travel;
    this.focus.z += (z - this.focus.z) * travel;
    if (!this.still) this.sway.lerp(this.pointer, ease * 0.5);

    const shots = this.size.x / this.size.y > 1.05 ? WIDE : TALL;
    const index = Math.min(shots.length - 2, Math.floor(this.shownPart));
    const t = smooth(clamp(this.shownPart - index));
    const [a, b] = [shots[index], shots[index + 1]];
    const mix = (from: number, to: number) => from + (to - from) * t;
    const follow = mix(a.follow, b.follow);
    // From far away the haze has to start further off, or it would cover the front rows too.
    const back = Math.hypot(mix(a.from[1], b.from[1]), mix(a.from[2], b.from[2]));
    this.fog.near = back + 10;
    this.fog.far = back + 62;
    const centre = -14;
    this.look.set(this.focus.x * follow, mix(a.height, b.height), this.focus.z * follow + centre * (1 - follow));
    this.camera.position.set(
      this.look.x + mix(a.from[0], b.from[0]) + this.sway.x * 0.7,
      this.look.y + mix(a.from[1], b.from[1]) - this.sway.y * 0.4,
      this.look.z + mix(a.from[2], b.from[2]),
    );
    this.camera.lookAt(this.look);
    const { x: width, y: height } = this.size;
    this.camera.setViewOffset(
      width,
      height,
      (0.5 - mix(a.at[0], b.at[0])) * width,
      (0.5 - mix(a.at[1], b.at[1])) * height,
      width,
      height,
    );
    this.camera.updateMatrixWorld();

    const label = this.at.set(this.seat.x + 1.1, DESK.top + 0.2, this.seat.z + 1).project(this.camera);
    this.events.onPlace(((label.x + 1) / 2) * width, ((1 - label.y) / 2) * height);

    return (
      Math.abs(goalPart - this.shownPart) > 0.0005 ||
      Math.abs(x - this.focus.x) + Math.abs(z - this.focus.z) > 0.002 ||
      (!this.still && this.sway.distanceTo(this.pointer) > 0.002)
    );
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.visible = false;
    disposeAll(this.scene);
    this.targets.geometry.dispose();
    this.renderer.dispose();
  }
}
