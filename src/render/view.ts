import * as THREE from 'three';
import { RING as RING_SIZE } from '../sim/constants.ts';
import { type Item, RING } from '../sim/items.ts';
import { type Kart, ringAngle, turboStage } from '../sim/kart.ts';
import { type Spot, wrapAngle } from '../sim/track.ts';
import { FLIGHT, type GameEvent, type ThingKind, WAVE, type World } from '../sim/world.ts';
import { handModel, itemModel, kartModel, type KartModel, plantModel, SCALE, thingModel } from './models.ts';
import { Graos, Marcas, onda } from './art/efeitos.ts';
import { Acabamento, ajusta, ambiente, CEU } from './art/luz.ts';
import { forma } from './art/loja.ts';
import { pintura, preparaRuido, SOMBRA_COPIAS, TEMPO } from './art/material.ts';
import { DRIVERS } from '../sim/constants.ts';
import { Placa } from './placas.ts';
import { Perigos } from './perigos.ts';
import { buildScenery, HAZE, type Scenery } from './scenery.ts';

const STAGE_COLOR = [0xffffff, 0x3aa7ff, 0xff9a1f, 0xc04dff] as const;

interface Pose { x: number; y: number; z: number; yaw: number }

export class View {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(66, 1, 0.2, 2600);
  private readonly sun = new THREE.DirectionalLight(0xffeccc, 2.6);
  private world!: World;
  private me!: Kart;
  private race = new THREE.Group();
  private karts: KartModel[] = [];
  private before: Pose[] = [];
  private spin: number[] = [];
  private flame: number[] = [];
  private lean: number[] = [];
  private wings: number[] = [];
  private bank: number[] = [];
  private plants: (ReturnType<typeof plantModel> & { bite: number })[] = [];
  private things = new Map<number, THREE.Group>();
  private rings: THREE.Group[] = [];
  /** Arremessos recentes: o objeto novo sai da mão de quem o lançou. */
  private thrown: { kind: Item; kart: number; at: number }[] = [];
  /** Lula e Fantasma em ação: aparecem por um instante sobre os karts. */
  private visits: { mesh: THREE.Mesh; from: Kart; to: Kart; kind: 'squid' | 'ghost'; age: number }[] = [];
  private boxes!: THREE.InstancedMesh;
  private symbols!: THREE.InstancedMesh;
  private coins!: THREE.InstancedMesh;
  /** Moedas distantes, com o modelo simples. */
  private coinsFar!: THREE.InstancedMesh;
  /** Lugar de cada caixa e moeda, em metros. */
  private spots: { boxes: THREE.Vector3[]; coins: THREE.Vector3[] } = { boxes: [], coins: [] };
  private readonly olha = new THREE.Vector3();
  /** Ondas em ação: a área desenhada é a que atinge. */
  private waves: { kart: number; age: number; mesh: THREE.Group; mat: THREE.ShaderMaterial }[] = [];
  private readonly sparks = new Graos();
  private readonly marks = new Marcas();
  private readonly finish: Acabamento;
  private readonly light: THREE.Texture;
  private readonly lights = new Map<string, THREE.Texture>();
  private scenery: Scenery | null = null;
  private hazards: Perigos | null = null;
  /** Quanto cada kart está amassado, de 0 a 1. */
  private flat: number[] = [];
  private camYaw = 0;
  private camPos = new THREE.Vector3();
  private shake = 0;
  private zoom = 0;
  private sunk = false;
  private time = 0;
  private sceneryFor: unknown = null;
  private readonly placas = new Map<number, Placa>();
  /** Falso enquanto a placa prepara a pista; até lá nada é desenhado e a corrida espera. */
  pronto = false;
  private vez = 0;
  private readonly tmp = new THREE.Object3D();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    // Conferir cada programa obriga a placa a parar; só interessa durante o desenvolvimento.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    ajusta(this.renderer);
    preparaRuido(this.renderer);
    this.light = this.scene.environment = ambiente(this.renderer);
    this.scene.environmentIntensity = 1;
    this.scene.fog = new THREE.Fog(HAZE, 110, 900);
    this.finish = new Acabamento(this.renderer, this.scene, this.camera);
    this.scene.add(this.sun, this.sun.target, this.race);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2.5;
    this.scene.add(this.marks.mesh, this.sparks.mesh);
    const fit = () => {
      this.finish.size(innerWidth, innerHeight);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', fit);
    fit();
  }

  /** Corrida de verdade, e não a do menu. */
  largada(): void { this.finish.recomeca(); }

  /** `jogadores`: karts que levam o nome em cima. */
  load(world: World, me: Kart, jogadores: readonly number[] = []): void {
    this.world = world;
    this.me = me;
    const nova = this.sceneryFor !== world.track;
    if (nova) { if (this.scenery) this.scene.remove(this.scenery.group); this.scenery = buildScenery(world.track); this.scene.add(this.scenery.group); if (this.hazards) this.scene.remove(this.hazards.group); this.hazards = new Perigos(world.track, this.sparks); this.scene.add(this.hazards.group); this.sunk = false; this.climate(); { const t = world.track.theme, l = this.scenery.clima?.luz; if (l && !this.lights.has(t)) this.lights.set(t, ambiente(this.renderer, l)); this.scene.environment = this.lights.get(t) ?? this.light; } this.marks.limpa(); this.sceneryFor = world.track; }
    this.race.clear();
    for (const p of this.placas.values()) p.solta();
    this.placas.clear();
    for (const i of jogadores) { const k = world.karts[i]!, p = new Placa(k.name, DRIVERS[k.driver]!.color); this.placas.set(i, p); this.race.add(p.sprite); }
    for (const m of [this.boxes, this.symbols, this.coins, this.coinsFar]) m?.dispose();
    this.things.clear();
    this.visits = [];
    this.waves = [];
    this.thrown = [];
    this.karts = world.karts.map((k) => {
      const m = kartModel(k.driver, k.parts);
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
    this.rings = this.karts.map((m) => { const g = new THREE.Group(); m.root.add(g); return g; });
    this.spin = world.karts.map(() => 0);
    this.lean = world.karts.map(() => 0);
    this.flat = world.karts.map(() => 0);
    this.wings = world.karts.map(() => 0);
    this.bank = world.karts.map(() => 0);
    const n = world.track.boxes.length + world.track.boxes.filter((b) => b.double).length;
    this.boxes = new THREE.InstancedMesh(forma('i_caixa.vidro'), GLASS, n);
    this.symbols = new THREE.InstancedMesh(forma('i_caixa.simbolo'), SCULPT, n);
    this.coins = new THREE.InstancedMesh(forma('i_moeda.tudo'), SCULPT, world.track.coins.length);
    this.coinsFar = new THREE.InstancedMesh(forma('i_moeda.tudo', true), SCULPT, world.track.coins.length);
    const lugar = ({ s, d, b }: Spot) => { const p = world.track.place(s, d, b); return new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(SCALE); };
    this.spots = { boxes: world.track.boxes.map(lugar), coins: world.track.coins.map(lugar) };
    for (const m of [this.symbols, this.boxes, this.coins, this.coinsFar]) { m.frustumCulled = false; m.castShadow = true; m.customDepthMaterial = SOMBRA_COPIAS.lisa; this.race.add(m); }
    this.boxes.renderOrder = 2;
    this.snapshot();
    this.camYaw = me.yaw;
    this.camPos.set(0, 0, 0);
    void this.prepara(nova);
  }
  /** Programas, texturas e modelos vão para a placa antes da largada, e não quando aparecem pela primeira vez na corrida. */
  private async prepara(nova: boolean): Promise<void> {
    const vez = ++this.vez;
    if (!nova) { this.pronto = true; return; }
    this.pronto = false;
    // Peças que só surgem durante a corrida.
    const extra = new THREE.Group(), some = pintura();
    some.transparent = true;
    extra.add(onda().mesh, itemModel('squid'), new THREE.Mesh(forma('i_moeda.tudo'), some));
    this.scene.add(extra);
    try { await this.finish.aquece(); } catch (e) { console.error(e); }
    if (vez === this.vez) this.ensaia();
    this.scene.remove(extra);
    some.dispose();
    if (vez === this.vez) this.pronto = true;
  }
  /** Um quadro com tudo à mostra, que ninguém vê: envia modelos e texturas de uma vez. */
  private ensaia(): void {
    const volta: [THREE.Object3D, boolean, boolean][] = [];
    this.scene.traverse((o) => { volta.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    this.finish.ensaia();
    for (const [o, v, f] of volta) { o.visible = v; o.frustumCulled = f; }
  }

  /** Guarda as posições antes de cada passo, para interpolar entre quadros. */
  snapshot(): void {
    this.before = this.world.karts.map((k) => ({ x: k.x, y: k.y, z: k.z, yaw: k.yaw }));
  }

  event(e: GameEvent): void {
    const x = e.x * SCALE, y = e.y * SCALE + 0.5, z = e.z * SCALE;
    const mine = e.kart === this.me.id;
    this.gesture(e);
    switch (e.type) {
      case 'hit': this.sparks.burst(x, y + 0.4, z, 16, 0xffe066, 8, 'estrela', 0.3); this.sparks.burst(x, y, z, 10, 0xffffff, 3, 'fumaca', 0.5); if (mine) this.shake = 1; if (e.hit === 'crush') this.flat[e.kart] = 1; break;
      case 'slam': case 'erupt': case 'impact': this.hazards?.event(e.type, e.value, x, y - 0.5, z); this.shake = Math.max(this.shake, (e.type === 'erupt' ? 0.15 : 0.6) * Math.max(0, 1 - this.camPos.distanceTo(new THREE.Vector3(x, y, z)) / 28)); break;
      case 'lift': this.sparks.burst(x, y, z, 12, 0xcbb98c, 6, 'fumaca', 0.5); break;
      case 'fall': if (this.world.track.lava !== null) { const l = this.world.track.lava * SCALE; this.sparks.burst(x, l + 0.6, z, 30, 0xff6a13, 11, 'brilho', 0.7); this.sparks.burst(x, l + 0.6, z, 18, 0xffc24a, 14); this.sparks.burst(x, l + 1, z, 8, 0x3d3a44, 4, 'fumaca', 1.2); } break;
      case 'explode': this.sparks.burst(x, y, z, 26, 0x3d3a44, 9, 'fumaca', 1.7); this.sparks.burst(x, y, z, 34, 0xff6a13, 13, 'brilho', 1.3); this.sparks.burst(x, y, z, 50, 0xffc24a, 20); this.sparks.ring(x, y, z, 0xff9a3d, 16); this.shake = Math.max(this.shake, Math.max(0, 1 - this.camPos.distanceTo(new THREE.Vector3(x, y, z)) / 40)); break;
      case 'coin': this.sparks.burst(x, y + 0.5, z, 7, 0xffd21f, 4, 'estrela', 0.22); break;
      case 'box': for (const c of [0xff5d8f, 0xffd60a, 0x5dfdcb, 0x5aa9ff, 0xffffff]) this.sparks.burst(x, y + 0.6, z, 6, c, 8, 'caco', 0.17); this.sparks.burst(x, y + 0.6, z, 8, 0xffffff, 5, 'estrela', 0.3); break;
      case 'ink': this.visit('squid', this.world.karts[e.kart]!); break;
      case 'steal': this.visit('ghost', this.world.karts[e.kart]!, this.world.karts[e.value]); break;
      case 'gift': this.sparks.burst(x, y + 0.5, z, 14, 0xfff275, 6, 'estrela', 0.3); break;
      case 'splash': { const l = this.scenery?.lago ?? y; this.sparks.burst(x, l + 0.3, z, 26, 0xe8fbff, 9, 'faisca', 0.24); this.sparks.burst(x, l, z, 14, 0xffffff, 4, 'fumaca', 1); this.sparks.ring(x, l + 0.1, z, 0xffffff, 6); if (mine) this.drip(e.value === 0); break; }
      case 'glide': this.sparks.burst(x, y + 1.5, z, 12, 0xffffff, 6, 'estrela', 0.3); break;
      case 'deploy': this.sparks.ring(x, y, z, 0xffffff, 3); break;
      case 'bite': this.plants[e.kart]!.bite = 1; break;
      case 'block': this.sparks.burst(x, y, z, 16, 0x9dffb0, 6); this.sparks.burst(x, y, z, 10, 0xffffff, 7, 'caco', 0.2); break;
      case 'trick': this.sparks.burst(x, y + 0.4, z, 14, 0xfff275, 6, 'estrela', 0.28); break;
      case 'boost': this.sparks.burst(x, y, z, 10, STAGE_COLOR[e.value as 1] ?? 0xffffff, 7); this.flame[e.kart] = STAGE_COLOR[e.value as 1] ?? 0xff8a1f; break;
      case 'use': if (e.item === 'wave') this.wave(e.kart); if (e.item === 'storm') this.sparks.burst(x, y + 2, z, 50, 0xe0aaff, 16); break;
      case 'bump': if (mine) this.shake = Math.max(this.shake, 0.25); break;
    }
  }

  render(alpha: number, dt: number): void {
    this.time += dt;
    TEMPO.value = this.time;
    const { world } = this;
    world.karts.forEach((k, i) => this.drawKart(k, i, alpha, dt));
    this.drawThings();
    this.hazards?.update(world.t + alpha, dt, this.camera.position, this.me.under);
    this.drawVisits(dt);
    this.drawWaves(dt);
    this.sparks.step(dt);
    this.follow(alpha, dt);
    this.drawPickups();
    this.scenery?.update(this.camera.position);
    this.finish.render(dt);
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
    const onRamp = k.grounded ? this.world.track.rampHeight(k.track.s + 10, k.track.d, k.track.b) - this.world.track.rampHeight(k.track.s, k.track.d, k.track.b) : 0;
    const slope = k.grounded ? Math.atan2(ahead.y - here.y, this.world.track.step) + (onRamp > 0 ? Math.atan2(onRamp, 10) : 0) : k.glide ? Math.max(-0.16, Math.min(0.3, k.vy * 0.06)) : Math.max(-0.35, Math.min(0.35, k.vy * 0.07));
    m.root.rotation.set(-slope * facing, yaw, 0, 'YXZ');

    const steer = k.control === 'remote' ? k.drift * 0.6 : k.input.steer;
    this.lean[i]! += ((k.drift ? k.drift * 0.42 + steer * 0.14 : steer * 0.07) - this.lean[i]!) * Math.min(1, dt * 10);
    let turn = this.lean[i]!;
    // Amassado, o kart fica no lugar e estufa de volta; nos outros golpes, rodopia.
    const flat = (this.flat[i] = k.stop > 0 && this.flat[i]! > 0 ? Math.min(1, k.stop / 22) : 0);
    if (k.stop > 0 && !flat) turn += this.time * 13;
    // Uma volta ou uma olhada para trás, e o piloto retoma o volante ainda no ar.
    const { arms } = m, u = arms.andamento('giro');
    turn += u * u * (3 - 2 * u) * Math.PI * 2 + Math.sin(arms.andamento('olha') * Math.PI) * 0.55;
    // Abre crescendo, e o kart deita para o lado da curva.
    const open = (this.wings[i]! += ((k.glide ? 1 : 0) - this.wings[i]!) * Math.min(1, dt * 12));
    m.glider.visible = open > 0.04;
    m.glider.scale.set(open, 0.4 + open * 0.6, open);
    this.bank[i]! += ((k.glide ? wrapAngle(k.yaw - p.yaw) * 22 : 0) - this.bank[i]!) * Math.min(1, dt * 5);
    m.prop.visible = k.wet;
    m.prop.rotation.z = this.time * 9 + this.spin[i]!;
    m.body.rotation.set(k.stop > 0 ? 0.12 : -Math.min(0.1, k.boost > 0 ? 0.08 : 0), turn, -this.lean[i]! * 0.3 - Math.max(-0.5, Math.min(0.5, this.bank[i]!)));
    m.body.position.y = k.offroad && Math.abs(k.speed) > 1 ? Math.random() * 0.09 : Math.sin(this.time * 34 + i) * 0.008;
    m.head.rotation.set(0, steer * 0.35, this.lean[i]! * 0.25 + Math.sin(this.time * 9 + i) * 0.012);
    m.detail(Math.hypot(x * SCALE - this.camPos.x, z * SCALE - this.camPos.z) > 20);
    m.body.visible = k.rocket <= 0;
    if ((m.rocket.visible = k.rocket > 0)) m.rocket.rotation.z = Math.sin(this.time * 11) * 0.12;
    this.spin[i]! += k.speed * SCALE * 60 * dt / 0.34;
    for (const w of m.wheels) w.rotation.x = this.spin[i]!;
    for (const f of m.front) f.rotation.y = steer * 0.4;
    const size = k.shrink > 0 ? 0.55 : k.rocket > 0 ? 1.15 : 1;
    m.root.scale.set(size * (1 + flat * 0.45), size * (1 - flat * 0.8), size * (1 + flat * 0.45));
    m.root.visible = !(k.safe > 0 && k.stop <= 0 && k.star <= 0 && Math.floor(this.time * 14) % 2);

    for (const f of m.flames) { f.mesh.visible = k.boost > 0; if (f.mesh.visible) { f.mesh.scale.z = 1.1 + Math.random() * 0.5; f.cor.set(this.flame[i] && k.boost > 0 ? this.flame[i]! : 0xff8a1f); } }
    if (k.star > 0) { m.tint.emissive.setHSL((this.time * 1.6) % 1, 1, 0.5); m.tint.emissiveIntensity = 1.1; } else m.tint.emissiveIntensity = 0;
    m.shadow.position.set(x * SCALE, k.track.y * SCALE + 0.05, z * SCALE);
    m.shadow.rotation.y = yaw + this.lean[i]!;
    m.shadow.scale.set(2.5 * size, 1, 3.5 * size);
    m.shadow.visible = m.root.visible && !here.air && (!k.track.fall || Math.abs(k.track.d) < k.track.w / 2);
    // O Fantasma some; o nome entregaria onde ele está.
    this.placas.get(i)?.atualiza(x * SCALE, y * SCALE + (k.glide ? 4.9 : 2.45) * size, z * SCALE, Math.hypot(x * SCALE - this.camPos.x, z * SCALE - this.camPos.z), k.ghost <= 0 && k.respawn <= 0);
    this.carry(m, k);
    this.act(m, k, steer, dt);
    this.orbit(k, i, alpha);
    this.fade(m, k);
    const plant = this.plants[i]!;
    plant.root.visible = k.plant > 0;
    if (plant.root.visible) {
      // Bote: estica para a frente de boca aberta e fecha no fim.
      plant.bite = Math.max(0, plant.bite - dt * 3.2);
      const b = plant.bite, lunge = Math.sin(b * Math.PI), open = b > 0.45 ? 0.95 : b > 0 ? 0.06 : 0.28 + Math.sin(this.time * 5 + i) * 0.1;
      plant.head.position.set(0, 0.78 - lunge * 0.2, 0.02 + lunge * 2.1);
      plant.neck.lookAt(plant.head.getWorldPosition(new THREE.Vector3()));
      plant.neck.scale.z = 0.01 + plant.neck.position.distanceTo(plant.head.position);
      plant.upper.rotation.x = -open;
      plant.lower.rotation.x = open * 0.7;
    }

    if (k.respawn > 0) return;
    const back = (side: number, far: number): [number, number, number] => [
      (x - Math.sin(yaw) * far + Math.cos(yaw) * side) * SCALE, y * SCALE + 0.15, (z - Math.cos(yaw) * far - Math.sin(yaw) * side) * SCALE,
    ];
    const near = Math.hypot(x * SCALE - this.camPos.x, z * SCALE - this.camPos.z) < 70;
    if (!near) return;
    const c = this.scenery?.cortina;
    if (c && Math.abs(k.speed) > 1 && Math.hypot(x * SCALE - c.x, z * SCALE - c.z) < 9 && Math.abs((x * SCALE - c.x) * here.tx + (z * SCALE - c.z) * here.tz) < 0.9) {
      this.sparks.burst(x * SCALE, y * SCALE + 1.2, z * SCALE, 5, 0xe8fbff, 6, 'faisca', 0.14);
      if (k === this.me) this.drip(true);
    }
    if (k.wet && Math.random() < 0.5) this.sparks.emit(...back(Math.random() * 16 - 8, 30), 0xd8f6ff, 0.7, 0.07 + Math.random() * 0.1, 1.1, 2.2, 'bolha', -1.5);
    if (k.glide) for (const s of [-38, 38]) this.sparks.emit((x + Math.cos(yaw) * s) * SCALE, y * SCALE + 2.3, (z - Math.sin(yaw) * s) * SCALE, 0xffffff, 0.1, 0.09, 0.45, 0, 'faisca', 0);
    if (k.drift && k.grounded) {
      const st = turboStage(k);
      const c = Math.cos(yaw + this.lean[i]!), n = Math.sin(yaw + this.lean[i]!);
      for (const s of [-14, 14]) {
        const [bx, by, bz] = [(x - n * 14 + c * s) * SCALE, k.track.y * SCALE, (z - c * 14 - n * s) * SCALE];
        if (!k.offroad) this.marks.risca(`${i}/${s}`, bx, by + 0.03, bz, c, -n);
        if (Math.random() < dt * 22) this.sparks.emit(bx, by + 0.15, bz, k.wet ? 0xe6d3a2 : 0xe9edf5, 0.7, 0.28, 0.55, 0.8, 'fumaca');
        if (!st) continue;
        this.sparks.emit(bx, by + 0.16, bz, STAGE_COLOR[st], 0.1, 0.3 + st * 0.07, 0.09, 0);
        for (let q = 0; q < st; q++) if (Math.random() < dt * 40) this.sparks.emit(bx, by + 0.12, bz, STAGE_COLOR[st], 2.2 + st * 0.8, 0.1 + st * 0.02, 0.4, 3.5 + st, 'faisca');
      }
    }
    if (k.offroad && Math.abs(k.speed) > 1.5 && Math.random() < 0.5) this.sparks.emit(...back(Math.random() * 28 - 14, 16), 0xa98b58, 1.2, 0.34, 0.6, 1.6, 'fumaca');
    if (k.star > 0) this.sparks.emit(...back(Math.random() * 30 - 15, 0), new THREE.Color().setHSL(Math.random(), 1, 0.6).getHex(), 1.5, 0.3, 0.6, 2, 'estrela');
    if (k.fire > 0 && Math.random() < 0.6) this.sparks.emit(...back(Math.random() > 0.5 ? 20 : -20, Math.random() * 30 - 15), Math.random() < 0.5 ? 0xff6a13 : 0xffb020, 0.8, 0.3, 0.4, 2, 'brilho', -3);
    if (k.draft > 15 && k === this.me) this.sparks.emit(...back(Math.random() > 0.5 ? 22 : -22, -30), 0xffffff, 0.3, 0.07, 0.25, 0.2, 'faisca');
    if (k.rocket > 0) for (let q = 0; q < 2; q++) { this.sparks.emit(...back(0, 44), q ? 0xff8a1f : 0xffd23f, 1, 0.55, 0.3, 0.6, 'brilho', 0); this.sparks.emit(...back(0, 54), 0xf1f3f8, 0.9, 0.6, 0.34, 0.6, 'fumaca'); }
  }

  /** Braços e item na mão. */
  private act(m: KartModel, k: Kart, steer: number, dt: number): void {
    const s = k.slots[0], ready = s && s.roll <= 0 && !s.out ? s.item : null, { arms } = m, { palma } = arms;
    arms.atualiza({
      volante: k.stop > 0 ? 0 : steer, segura: !!ready && !k.held, arrasta: !!k.held, atingido: k.stop > 0,
      fim: k.finish === null ? null : k.place <= 6 ? 'vence' : 'perde',
    }, this.time + k.id, dt);
    m.head.rotation.y += arms.viraCabeca * -1;
    m.head.rotation.x = arms.baixaCabeca + arms.tranco * 0.18;
    m.body.rotation.x += arms.tranco * 0.07;
    // O item usado continua na mão até o fim do gesto de ativar.
    const a = arms.ativando, show = a > 0 ? palma.userData.item as Item | null : k.held || k.stop > 0 || k.finish !== null ? null : ready;
    if (palma.userData.item !== show) {
      palma.userData.item = show;
      palma.clear();
      if (show) palma.add(handModel(show));
      palma.userData.born = this.time;
    }
    const grow = Math.min(1, (this.time - ((palma.userData.born as number | undefined) ?? 0)) / 0.18);
    palma.scale.setScalar(a > 0 ? a < 0.55 ? 1 + a * 0.9 : Math.max(0.01, 1.5 * (1 - (a - 0.55) / 0.3)) : 0.2 + 0.8 * grow * (1.7 - 0.7 * grow));
    palma.rotation.y = a > 0 ? a * 14 : 0.35;
  }
  /** Gestos disparados pelos acontecimentos da corrida. */
  private gesture(e: GameEvent): void {
    const k = this.world.karts[e.kart], arms = this.karts[e.kart]?.arms;
    if (!k || !arms) return;
    if (e.type === 'throw') this.thrown.push({ kind: e.item!, kart: e.kart, at: this.time });
    if (e.type === 'throw') arms.faz((e.item === 'banana' ? !k.input.ahead : k.input.back) ? 'lancaTras' : 'lanca');
    else if (e.type === 'use' || e.type === 'deploy') arms.faz('ativa');
    else if (e.type === 'hit' && e.value >= 0 && e.value !== e.kart) this.karts[e.value]?.arms.faz('festeja');
    // F46: na asa, a manobra é sempre a mesma.
    else if (e.type === 'trick') arms.faz(k.glide || Math.random() < 0.5 ? 'olha' : 'giro');
  }

  /** Peças girando em volta do kart. */
  private orbit(k: Kart, i: number, alpha: number): void {
    const g = this.rings[i]!, s = k.slots[0], item = s?.out ? s.item : null;
    if (g.userData.item !== item) {
      g.userData.item = item;
      g.clear();
      for (const p of item ? RING[item]! : []) { const m = itemModel(p); m.scale.setScalar(PIECE_SIZE[p] ?? 0.62); g.add(m); }
    }
    g.visible = !!item && k.rocket <= 0;
    if (!item) return;
    g.children.forEach((c, n) => {
      const a = ringAngle(this.world.t + alpha, n, g.children.length);
      c.visible = !!(s!.n & (1 << n));
      c.position.set(Math.sin(a) * RING_SIZE.radius * SCALE, 0.25 + Math.sin(this.time * 4 + n) * 0.06, Math.cos(a) * RING_SIZE.radius * SCALE);
      c.rotation.y = this.time * 5 + n;
    });
  }

  /** Com o Fantasma, o próprio kart fica translúcido e os outros quase somem. */
  private fade(m: KartModel, k: Kart): void {
    const on = k.ghost > 0;
    if (m.tint.transparent !== on) { m.tint.transparent = on; m.tint.needsUpdate = true; }
    m.tint.opacity = on ? (k === this.me ? 0.38 : 0.1) + Math.sin(this.time * 6) * 0.04 : 1;
    if (on) m.shadow.visible = false;
  }

  private visit(kind: 'squid' | 'ghost', from: Kart, to = from): void {
    const mesh = itemModel(kind);
    this.race.add(mesh);
    this.visits.push({ mesh, from, to, kind, age: 0 });
  }
  private drawVisits(dt: number): void {
    this.visits = this.visits.filter((v) => {
      const before = v.age;
      v.age += dt;
      const { mesh, from, to, age } = v;
      const [fx, fz] = [Math.sin(to.yaw), Math.cos(to.yaw)];
      if (v.kind === 'squid') {
        // Desce na frente do piloto, incha e esguicha.
        const drop = Math.min(1, age / 0.35), puff = Math.max(0, 1 - Math.abs(age - 0.6) / 0.16);
        mesh.position.set(to.x * SCALE + fx * 1.5, to.y * SCALE + 1.5 + (1 - drop) * 2.5 + Math.max(0, age - 0.85) * 9, to.z * SCALE + fz * 1.5);
        mesh.rotation.y = to.yaw + Math.PI;
        mesh.scale.set(0.95 * (1 + puff * 0.35), 0.95 * (1 - puff * 0.28), 0.95 * (1 + puff * 0.35));
        if (before < 0.6 && age >= 0.6) this.sparks.burst(mesh.position.x, mesh.position.y + 0.3, mesh.position.z, 26, 0x1d0f38, 5, 'fumaca', 0.5);
        if (age < 1.3) return true;
      } else {
        // Vai até a vítima e volta com o item no saco.
        const s = Math.sin(Math.min(1, age / 1.5) * Math.PI), x = from.x + (to.x - from.x) * s, y = from.y + (to.y - from.y) * s, z = from.z + (to.z - from.z) * s;
        mesh.position.set(x * SCALE, y * SCALE + 1.9 + Math.sin(this.time * 8) * 0.12, z * SCALE);
        mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z) + (age > 0.75 ? Math.PI : 0);
        if (Math.random() < 0.5) this.sparks.emit(mesh.position.x, mesh.position.y + 0.4, mesh.position.z, 0xbffff2, 0.5, 0.3, 0.5, 0.4, 'brilho', 0);
        if (age < 1.5) return true;
      }
      this.race.remove(mesh);
      return false;
    });
  }

  private wave(kart: number): void {
    const o = onda();
    this.race.add(o.mesh);
    this.waves.push({ kart, age: 0, ...o });
  }
  /** Cresce até o alcance real, acompanha o kart enquanto atinge e se apaga. */
  private drawWaves(dt: number): void {
    const live = WAVE.frames / 60;
    this.waves = this.waves.filter((w) => {
      w.age += dt;
      if (w.age > live + 0.35) { this.race.remove(w.mesh); w.mat.dispose(); return false; }
      const k = this.world.karts[w.kart]!, { position: p } = this.karts[w.kart]!.root, { track } = this.world, q = track.at(k.track.i);
      if (w.age <= live) {
        w.mesh.position.set(p.x, p.y, p.z);
        w.mesh.rotation.set(k.grounded ? -Math.atan2(track.at(k.track.i + 1).y - q.y, track.step) : 0, q.heading, 0, 'YXZ');
      }
      w.mesh.scale.setScalar(WAVE.radius * SCALE * (1 - (1 - Math.min(1, w.age / 0.12)) ** 2));
      w.mat.uniforms.some!.value = Math.min(1, Math.max(0, (live + 0.35 - w.age) / 0.35));
      return true;
    });
  }

  private carry(m: KartModel, k: Kart): void {
    const kind = k.held as ThingKind | null;
    if (m.held.userData.kind === kind) return;
    m.held.userData.kind = kind;
    m.held.clear();
    if (kind) m.held.add(thingModel(kind));
  }

  private drawPickups(): void {
    const { tmp, world, spots } = this, { track } = world, cam = this.camera.position, frente = this.camera.getWorldDirection(this.olha);
    // Atrás da câmera ninguém vê; a folga cobre a sombra e o giro rápido da vista.
    const visto = (p: THREE.Vector3) => (p.x - cam.x) * frente.x + (p.z - cam.z) * frente.z > -12;
    const put = (mesh: THREE.InstancedMesh, p: THREE.Vector3, up: number, tilt: number, turn: number) => {
      tmp.position.set(p.x, p.y + up, p.z);
      tmp.rotation.set(tilt, this.time * 1.8 + turn, tilt);
      tmp.scale.setScalar(1);
      tmp.updateMatrix();
      mesh.setMatrixAt(mesh.count++, tmp.matrix);
    };
    const { boxes, symbols, coins, coinsFar } = this;
    boxes.count = symbols.count = coins.count = coinsFar.count = 0;
    track.boxes.forEach((b, i) => {
      const p = spots.boxes[i]!;
      if (world.boxes[i]! > 0 || !visto(p)) return;
      const up = (b.double ? 0.95 : 1.3) + Math.sin(this.time * 2 + i) * 0.1, tilt = b.double ? 0 : 0.5;
      for (let n = 0; n < (b.double ? 2 : 1); n++) { put(boxes, p, up + n * 1.5, tilt, i); put(symbols, p, up + n * 1.5, 0, i); }
    });
    spots.coins.forEach((p, i) => { if (!(world.coins[i]! > 0) && visto(p)) put(p.distanceToSquared(cam) < 900 ? coins : coinsFar, p, 0.9, 0, i); });
    for (const m of [boxes, symbols, coins, coinsFar]) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; }
  }

  private drawThings(): void {
    const seen = new Set<number>();
    this.thrown = this.thrown.filter((q) => this.time - q.at < 0.8);
    for (const e of this.world.things) {
      seen.add(e.id);
      let g = this.things.get(e.id);
      if (!g) {
        g = thingModel(e.kind);
        this.things.set(e.id, g);
        this.race.add(g);
        const i = this.thrown.findIndex((q) => q.kind === e.kind);
        if (i >= 0) { g.userData.from = this.karts[this.thrown[i]!.kart]!.arms.palma.getWorldPosition(new THREE.Vector3()); g.userData.born = this.time; g.userData.lob = Math.hypot(e.x - this.world.karts[this.thrown[i]!.kart]!.x, e.z - this.world.karts[this.thrown[i]!.kart]!.z) > 150 && (e.kind === 'bomb' || e.kind === 'banana'); this.thrown.splice(i, 1); }
      }
      g.position.set(e.x * SCALE, e.y * SCALE, e.z * SCALE);
      const from = g.userData.from as THREE.Vector3 | undefined;
      if (from) {
        // Da mão até o ponto da pista, em arco; a bomba vai longe e demora mais.
        const u = (this.time - (g.userData.born as number)) / (g.userData.lob ? FLIGHT / 60 : 0.16);
        if (u >= 1) g.userData.from = undefined;
        else { const { y } = g.position; g.position.lerpVectors(from, g.position, u); g.position.y = from.y + (y - from.y) * u + Math.sin(u * Math.PI) * (g.userData.lob ? 2.6 : 0.3); }
      }
      g.rotation.y = e.kind === 'disc' || e.kind === 'hunter' ? this.time * 12 : e.kind === 'boomerang' ? this.time * 22 : e.dir;
      if (e.kind === 'fire') this.sparks.emit(e.x * SCALE, e.y * SCALE + 0.5, e.z * SCALE, Math.random() < 0.5 ? 0xff5a0a : 0xffb020, 0.5, 0.42, 0.32, 0.8, 'brilho', -2);
      if (e.kind === 'bomb' && Math.random() < 0.7) this.sparks.emit(e.x * SCALE, e.y * SCALE + 1.35, e.z * SCALE, 0xffc24a, 1.2, 0.09, 0.35, 2.5, 'faisca');
      if (e.kind === 'bomb') g.scale.setScalar(1 + Math.sin(this.time * 16) * 0.06);
    }
    for (const [id, g] of this.things) if (!seen.has(id)) { this.race.remove(g); this.things.delete(id); }
  }

  /** Debaixo d'água a vista fica azul e curta. */
  private dive(): void {
    const lago = this.scenery?.lago ?? null, on = lago !== null && this.camera.position.y < lago;
    if (on === this.sunk) return;
    this.sunk = on;
    this.climate();
  }
  private climate(): void {
    const on = this.sunk, fog = this.scene.fog as THREE.Fog, c = this.scenery?.clima;
    fog.color.set(on ? 0x1a86a8 : c?.nevoa ?? HAZE);
    [fog.near, fog.far] = on ? [4, 120] : [c?.perto ?? 110, c?.longe ?? 900];
    this.scene.background = on ? fog.color : null;
    this.scene.environmentIntensity = on ? 0.75 : c?.ambiente ?? 1;
    this.sun.color.set(on ? 0x9fe6ee : c?.sol ?? 0xffeccc);
    this.sun.intensity = c?.forca ?? 2.6;
    if (this.scenery) this.scenery.ceu.visible = !on;
    document.body.classList.toggle('sunk', on);
  }
  /** Gotas na tela ao sair do lago. */
  private drip(out: boolean): void { document.body.classList.toggle('drip', out); if (out) setTimeout(() => document.body.classList.remove('drip'), 1600); }

  private follow(alpha: number, dt: number): void {
    const k = this.me, p = this.before[k.id]!;
    const x = (p.x + (k.x - p.x) * alpha) * SCALE, z = (p.z + (k.z - p.z) * alpha) * SCALE;
    const y = Math.max(k.grounded ? k.track.y : -Infinity, p.y + (k.y - p.y) * alpha) * SCALE;
    const flip = k.input.back && k.finish === null ? Math.PI : 0;
    this.camYaw = wrapAngle(this.camYaw + wrapAngle(k.dir - this.camYaw) * (1 - Math.exp(-dt * 7)));
    // Depois da chegada a câmera gira devagar em volta do kart.
    const a = k.finish !== null ? this.camYaw + Math.PI + Math.sin(this.time * 0.4) * 0.7 : this.camYaw + flip;
    // No voo a câmera recua para caber a asa.
    this.zoom += ((k.glide ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 3));
    const far = 6.4 + this.zoom * 2.6, up = 2.9 + this.zoom * 1.2;
    this.camPos.set(x - Math.sin(a) * far, y + up, z - Math.cos(a) * far);
    this.camera.position.copy(this.camPos);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.camera.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake * 0.5));
    this.camera.lookAt(x + Math.sin(a) * 5, y + 1.2, z + Math.cos(a) * 5);
    const fov = 66 + (k.boost > 0 || k.rocket > 0 ? 11 : 0);
    this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-dt * 6));
    this.camera.updateProjectionMatrix();
    this.dive();
    this.sun.position.set(x, y, z).addScaledVector(CEU.sol, 80);
    this.sun.target.position.set(x, y, z);
  }

}

/** Tamanho das peças do anel; a forma original é a do item solto na pista. */
const PIECE_SIZE: Partial<Record<Item, number>> = { banana: 0.6, disc: 0.72, hunter: 0.72, turbo: 0.6, bomb: 0.62, squid: 0.6, star: 0.55, coin: 0.7 };

const SCULPT = pintura({ contorno: 0.5 });
/** Vidro da caixa de item: arco-íris que muda com o ângulo, claro nas bordas. */
const GLASS = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { tempo: TEMPO },
  vertexShader: `varying vec3 n, v, l;
    void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); l = position; n = normalize(mat3(instanceMatrix) * normal); v = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 n, v, l; uniform float tempo;
    void main(){ vec3 m = normalize(n), d = normalize(v); float f = pow(1. - abs(dot(m, d)), 2.2);
      vec3 cor = .55 + .45 * cos(6.283 * ((l.x + l.y + l.z) * .33 + f * .5 + tempo * .18 + vec3(0., .33, .67)));
      vec3 q = abs(l) / .72; float aresta = smoothstep(.78, .92, max(min(q.x, q.y), max(min(q.y, q.z), min(q.x, q.z))));
      float brilho = pow(max(dot(reflect(-d, m), normalize(vec3(.5, .72, .42))), 0.), 40.);
      gl_FragColor = vec4(mix(cor, vec3(1.), aresta * .65 + f * .25) + brilho, clamp(.38 + f * .4 + aresta * .5 + brilho, 0., 1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
