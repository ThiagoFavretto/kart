import * as THREE from 'three';
import { type Kart, turboStage } from '../sim/kart.ts';
import { wrapAngle } from '../sim/track.ts';
import type { GameEvent, ThingKind, World } from '../sim/world.ts';
import { kartModel, type KartModel, plantModel, SCALE, thingModel } from './models.ts';
import { buildScenery } from './scenery.ts';

const STAGE_COLOR = [0xffffff, 0x3aa7ff, 0xff9a1f, 0xc04dff] as const;
const PARTICLES = 700;

interface Pose { x: number; y: number; z: number; yaw: number }

export class View {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(66, 1, 0.1, 1800);
  private readonly sun = new THREE.DirectionalLight(0xfff2d6, 3);
  private world!: World;
  private me!: Kart;
  private race = new THREE.Group();
  private karts: KartModel[] = [];
  private before: Pose[] = [];
  private spin: number[] = [];
  private lean: number[] = [];
  private plants: (ReturnType<typeof plantModel> & { bite: number })[] = [];
  private things = new Map<number, THREE.Group>();
  private boxes!: THREE.InstancedMesh;
  private coins!: THREE.InstancedMesh;
  private readonly sparks: Sparks;
  private camYaw = 0;
  private camPos = new THREE.Vector3();
  private shake = 0;
  private time = 0;
  private sceneryFor: unknown = null;
  private readonly tmp = new THREE.Object3D();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene.fog = new THREE.Fog(0xbfe6fa, 160, 720);
    this.scene.add(new THREE.HemisphereLight(0xd8f0ff, 0x7da35a, 1.7), this.sun, this.sun.target, this.race);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.sparks = new Sparks();
    this.scene.add(this.sparks.mesh);
    const fit = () => {
      this.renderer.setSize(innerWidth, innerHeight, false);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', fit);
    fit();
  }

  load(world: World, me: Kart): void {
    this.world = world;
    this.me = me;
    if (this.sceneryFor !== world.track) { this.scene.add(buildScenery(world.track)); this.sceneryFor = world.track; }
    this.race.clear();
    for (const m of [this.boxes, this.coins]) m?.dispose();
    this.things.clear();
    this.karts = world.karts.map((k) => {
      const m = kartModel(k.driver);
      this.race.add(m.root, m.shadow);
      return m;
    });
    this.plants = world.karts.map((_, i) => {
      const p = { ...plantModel(), bite: 0 };
      p.root.position.set(0, 0.55, 1.15);
      // Grande o bastante para o piloto não tapar a planta na câmera de trás.
      p.root.scale.setScalar(1.7);
      p.root.visible = false;
      this.karts[i]!.body.add(p.root);
      return p;
    });
    this.spin = world.karts.map(() => 0);
    this.lean = world.karts.map(() => 0);
    const gem = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    this.boxes = new THREE.InstancedMesh(gem, new THREE.MeshPhysicalMaterial({ map: boxFace(), transparent: true, opacity: 0.88, roughness: 0.1, emissive: 0xffffff, emissiveMap: boxFace(), emissiveIntensity: 0.12 }), world.track.boxes.length);
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 22).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd21f, metalness: 0.55, roughness: 0.25, emissive: 0xff9d00, emissiveIntensity: 0.3 }), world.track.coins.length);
    for (const m of [this.boxes, this.coins]) { m.frustumCulled = false; m.castShadow = true; this.race.add(m); }
    this.snapshot();
    this.camYaw = me.yaw;
    this.camPos.set(0, 0, 0);
  }

  /** Guarda as posições antes de cada passo, para interpolar entre quadros. */
  snapshot(): void {
    this.before = this.world.karts.map((k) => ({ x: k.x, y: k.y, z: k.z, yaw: k.yaw }));
  }

  event(e: GameEvent): void {
    const x = e.x * SCALE, y = e.y * SCALE + 0.5, z = e.z * SCALE;
    const mine = e.kart === this.me.id;
    switch (e.type) {
      case 'hit': this.sparks.burst(x, y, z, 26, 0xffe066, 7); if (mine) this.shake = 1; break;
      case 'explode': this.sparks.burst(x, y, z, 70, 0xff7b00, 15); this.sparks.burst(x, y, z, 40, 0x444444, 9); this.shake = Math.max(this.shake, Math.max(0, 1 - this.camPos.distanceTo(new THREE.Vector3(x, y, z)) / 40)); break;
      case 'coin': this.sparks.burst(x, y + 0.5, z, 8, 0xffd21f, 4); break;
      case 'box': this.sparks.burst(x, y + 0.6, z, 20, 0x9be7ff, 7); break;
      case 'bite': this.plants[e.kart]!.bite = 1; break;
      case 'block': this.sparks.burst(x, y, z, 16, 0x9dffb0, 6); break;
      case 'trick': this.sparks.burst(x, y + 0.4, z, 18, 0xfff275, 6); break;
      case 'boost': this.sparks.burst(x, y, z, 10, STAGE_COLOR[e.value as 1] ?? 0xffffff, 5); break;
      case 'use': if (e.item === 'wave') this.sparks.ring(x, y, z, 0x7df9ff); if (e.item === 'storm') this.sparks.burst(x, y + 2, z, 40, 0xe0aaff, 14); break;
      case 'bump': if (mine) this.shake = Math.max(this.shake, 0.25); break;
    }
  }

  render(alpha: number, dt: number): void {
    this.time += dt;
    const { world } = this;
    world.karts.forEach((k, i) => this.drawKart(k, i, alpha, dt));
    this.drawPickups();
    this.drawThings();
    this.sparks.step(dt);
    this.follow(alpha, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private drawKart(k: Kart, i: number, alpha: number, dt: number): void {
    const m = this.karts[i]!, p = this.before[i]!;
    const mix = (a: number, b: number) => a + (b - a) * alpha;
    const jump = Math.hypot(k.x - p.x, k.z - p.z) > 300;
    const x = jump ? k.x : mix(p.x, k.x), y = jump ? k.y : mix(p.y, k.y), z = jump ? k.z : mix(p.z, k.z);
    const yaw = p.yaw + wrapAngle(k.yaw - p.yaw) * alpha;
    m.root.position.set(x * SCALE, y * SCALE, z * SCALE);
    const ahead = this.world.track.at(k.track.i + 1), here = this.world.track.at(k.track.i);
    const facing = Math.cos(k.yaw - here.heading);
    const onRamp = k.grounded ? this.world.track.rampHeight(k.track.s + 10, k.track.d) - this.world.track.rampHeight(k.track.s, k.track.d) : 0;
    const slope = k.grounded ? Math.atan2(ahead.y - here.y, this.world.track.step) + (onRamp > 0 ? Math.atan2(onRamp, 10) : 0) : Math.max(-0.35, Math.min(0.35, k.vy * 0.07));
    m.root.rotation.set(-slope * facing, yaw, 0, 'YXZ');

    const steer = k.control === 'remote' ? k.drift * 0.6 : k.input.steer;
    this.lean[i]! += ((k.drift ? k.drift * 0.42 + steer * 0.14 : steer * 0.07) - this.lean[i]!) * Math.min(1, dt * 10);
    let turn = this.lean[i]!;
    if (k.stop > 0) turn += this.time * 13;
    if (k.launched && k.trick) turn += Math.min(1, (this.time * 2.2) % 1) * Math.PI * 2;
    m.body.rotation.set(k.stop > 0 ? 0.12 : -Math.min(0.1, k.boost > 0 ? 0.08 : 0), turn, -this.lean[i]! * 0.3);
    m.body.position.y = k.offroad && Math.abs(k.speed) > 1 ? Math.random() * 0.09 : Math.sin(this.time * 34 + i) * 0.008;
    m.head.rotation.y = steer * 0.35;
    this.spin[i]! += k.speed * SCALE * 60 * dt / 0.34;
    for (const w of m.wheels) w.rotation.x = this.spin[i]!;
    for (const f of m.front) f.rotation.y = steer * 0.4;
    const size = k.shrink > 0 ? 0.55 : k.rocket > 0 ? 1.15 : 1;
    m.root.scale.setScalar(size);
    m.root.visible = !(k.safe > 0 && k.stop <= 0 && k.star <= 0 && Math.floor(this.time * 14) % 2);

    for (const f of m.flames) { f.visible = k.boost > 0 || k.rocket > 0; if (f.visible) f.scale.set(1, 1, 0.8 + Math.random() * 0.9); }
    if (k.star > 0) { m.tint.emissive.setHSL((this.time * 1.6) % 1, 1, 0.5); m.tint.emissiveIntensity = 1.1; } else m.tint.emissiveIntensity = 0;
    m.shadow.position.set(x * SCALE, k.track.y * SCALE + 0.07, z * SCALE);
    m.shadow.rotation.y = yaw;
    m.shadow.visible = m.root.visible && (!k.track.fall || Math.abs(k.track.d) < k.track.w / 2);
    this.carry(m, k);
    const plant = this.plants[i]!;
    plant.root.visible = k.plant > 0;
    if (plant.root.visible) {
      // Bote: estica para a frente de boca aberta e fecha no fim.
      plant.bite = Math.max(0, plant.bite - dt * 3.2);
      const b = plant.bite, lunge = Math.sin(b * Math.PI), open = b > 0.45 ? 0.95 : b > 0 ? 0.06 : 0.28 + Math.sin(this.time * 5 + i) * 0.1;
      plant.head.position.set(0, 0.72 - lunge * 0.2, 0.05 + lunge * 1.1);
      plant.upper.rotation.x = -open;
      plant.lower.rotation.x = open * 0.7;
    }

    if (k.respawn > 0) return;
    const back = (side: number, far: number): [number, number, number] => [
      (x - Math.sin(yaw) * far + Math.cos(yaw) * side) * SCALE, y * SCALE + 0.15, (z - Math.cos(yaw) * far - Math.sin(yaw) * side) * SCALE,
    ];
    const near = Math.hypot(x * SCALE - this.camPos.x, z * SCALE - this.camPos.z) < 70;
    if (!near) return;
    if (k.drift && k.grounded) {
      const st = turboStage(k);
      for (const s of [-14, 14]) if (Math.random() < 0.3 + st * 0.2) this.sparks.emit(...back(s, 16), st ? STAGE_COLOR[st] : 0xdddddd, st ? 2.5 + st : 1.2, st ? 0.1 + st * 0.03 : 0.22, 0.35, st ? 3 : 0.6);
    }
    if (k.offroad && Math.abs(k.speed) > 1.5 && Math.random() < 0.5) this.sparks.emit(...back(Math.random() * 28 - 14, 16), 0x9a7b45, 1.5, 0.26, 0.5, 2);
    if (k.star > 0) this.sparks.emit(...back(Math.random() * 30 - 15, 0), new THREE.Color().setHSL(Math.random(), 1, 0.65).getHex(), 1.5, 0.16, 0.6, 2);
    if (k.fire > 0 && Math.random() < 0.6) this.sparks.emit(...back(Math.random() > 0.5 ? 20 : -20, Math.random() * 30 - 15), Math.random() < 0.5 ? 0xff6a13 : 0xffd60a, 0.8, 0.16, 0.4, 2);
    if (k.draft > 15 && k === this.me) this.sparks.emit(...back(Math.random() > 0.5 ? 22 : -22, -30), 0xffffff, 0.3, 0.06, 0.25, 0.2);
  }

  private carry(m: KartModel, k: Kart): void {
    const kind = k.held as ThingKind | null;
    if (m.held.userData.kind === kind) return;
    m.held.userData.kind = kind;
    m.held.clear();
    if (kind) m.held.add(thingModel(kind));
  }

  private drawPickups(): void {
    const { tmp, world } = this, { track } = world;
    const put = (mesh: THREE.InstancedMesh, i: number, s: number, d: number, up: number, size: number, tilt: number) => {
      const p = track.place(s, d);
      tmp.position.set(p.x * SCALE, p.y * SCALE + up, p.z * SCALE);
      tmp.rotation.set(tilt, this.time * 1.8 + i, tilt);
      tmp.scale.setScalar(size);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    };
    track.boxes.forEach((b, i) => put(this.boxes, i, b.s, b.d, 1.25 + Math.sin(this.time * 2 + i) * 0.1, world.boxes[i]! > 0 ? 0 : b.double ? 1.35 : 1, 0.5));
    track.coins.forEach((c, i) => put(this.coins, i, c.s, c.d, 0.9, world.coins[i]! > 0 ? 0 : 1, 0));
    this.boxes.instanceMatrix.needsUpdate = this.coins.instanceMatrix.needsUpdate = true;
  }

  private drawThings(): void {
    const seen = new Set<number>();
    for (const e of this.world.things) {
      seen.add(e.id);
      let g = this.things.get(e.id);
      if (!g) { g = thingModel(e.kind); this.things.set(e.id, g); this.race.add(g); }
      g.position.set(e.x * SCALE, e.y * SCALE, e.z * SCALE);
      g.rotation.y = e.kind === 'disc' || e.kind === 'hunter' ? this.time * 12 : e.dir;
      if (e.kind === 'fire') this.sparks.emit(e.x * SCALE, e.y * SCALE + 0.5, e.z * SCALE, 0xff7b00, 0.6, 0.16, 0.3, 0.8);
      if (e.kind === 'bomb') g.scale.setScalar(1 + Math.sin(this.time * 16) * 0.06);
    }
    for (const [id, g] of this.things) if (!seen.has(id)) { this.race.remove(g); this.things.delete(id); }
  }

  private follow(alpha: number, dt: number): void {
    const k = this.me, p = this.before[k.id]!;
    const x = (p.x + (k.x - p.x) * alpha) * SCALE, z = (p.z + (k.z - p.z) * alpha) * SCALE;
    const y = Math.max(k.track.y, p.y + (k.y - p.y) * alpha) * SCALE;
    const flip = k.input.back && k.finish === null ? Math.PI : 0;
    this.camYaw = wrapAngle(this.camYaw + wrapAngle(k.dir - this.camYaw) * (1 - Math.exp(-dt * 7)));
    // Depois da chegada a câmera gira devagar em volta do kart.
    const a = k.finish !== null ? this.camYaw + Math.PI + Math.sin(this.time * 0.4) * 0.7 : this.camYaw + flip;
    const far = 6.4, up = 2.9;
    this.camPos.set(x - Math.sin(a) * far, y + up, z - Math.cos(a) * far);
    this.camera.position.copy(this.camPos);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.camera.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake * 0.5));
    this.camera.lookAt(x + Math.sin(a) * 5, y + 1.2, z + Math.cos(a) * 5);
    const fov = 66 + (k.boost > 0 || k.rocket > 0 ? 11 : 0);
    this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-dt * 6));
    this.camera.updateProjectionMatrix();
    this.sun.position.set(x + 38, y + 62, z + 24);
    this.sun.target.position.set(x, y, z);
  }

}

function boxFace(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 128, 128);
  ['#ff5d8f', '#ffd60a', '#5dfdcb', '#3d8bfd', '#c04dff'].forEach((s, i) => grad.addColorStop(i / 4, s));
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
  // Estrela de quatro pontas, símbolo próprio.
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? 13 : 42, a = (i * Math.PI) / 4; g.lineTo(64 + Math.sin(a) * r, 64 - Math.cos(a) * r); }
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Partículas em uma única malha instanciada. */
class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly p = Array.from({ length: PARTICLES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0 }));
  private next = 0;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), PARTICLES);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < PARTICLES; i++) this.mesh.setColorAt(i, this.c);
  }

  emit(x: number, y: number, z: number, color: number, speed: number, size: number, life: number, lift: number): void {
    const i = this.next;
    this.next = (i + 1) % PARTICLES;
    const r = () => (Math.random() - 0.5) * 2 * speed;
    Object.assign(this.p[i]!, { x, y, z, vx: r(), vy: Math.random() * lift, vz: r(), life, max: life, size });
    this.mesh.setColorAt(i, this.c.set(color));
    this.mesh.instanceColor!.needsUpdate = true;
  }
  burst(x: number, y: number, z: number, n: number, color: number, speed: number): void {
    for (let i = 0; i < n; i++) this.emit(x, y, z, color, speed * 0.6, 0.12 + Math.random() * 0.16, 0.4 + Math.random() * 0.5, speed);
  }
  ring(x: number, y: number, z: number, color: number): void {
    for (let i = 0; i < 60; i++) {
      this.emit(x, y, z, color, 0, 0.25, 0.5, 0);
      const q = this.p[(this.next + PARTICLES - 1) % PARTICLES]!, a = (i / 60) * Math.PI * 2;
      q.vx = Math.cos(a) * 22; q.vz = Math.sin(a) * 22; q.vy = 2;
    }
  }
  step(dt: number): void {
    this.p.forEach((q, i) => {
      if (q.life > 0) {
        q.life -= dt;
        q.vy -= 9 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      }
      this.o.position.set(q.x, q.y, q.z);
      this.o.scale.setScalar(q.life > 0 ? q.size * (q.life / q.max) : 0);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
