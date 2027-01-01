import * as THREE from 'three';
import { type Track, VERGE } from '../sim/track.ts';
import { fuse, SCALE } from './models.ts';

/** Chão, pista e enfeites. Nada aqui afeta a simulação. */
export function buildScenery(track: Track): THREE.Group {
  const g = new THREE.Group();
  g.add(ground(), ...roads(track), river(track), sky());
  for (const r of track.ramps) g.add(ramp(track, r.s, r.d, r.w, r.len, r.h));
  for (const p of track.pads) g.add(pad(track, p.s, p.d, p.w, p.len));
  g.add(gate(track), ...fences(track), ...plants(track), ...landmarks(track));
  g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  return g;
}

/** Repetível entre máquinas e recargas. */
function dice(seed: number): () => number {
  return () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function ground(): THREE.Mesh {
  const tex = canvas(256, 256, (c) => {
    c.fillStyle = '#6fbf4a'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#67b544'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
  });
  tex.repeat.set(70, 70);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  m.position.set(0, -0.5, -110);
  m.receiveShadow = true;
  return m;
}

/** Faixa ao longo da pista entre dois deslocamentos laterais. */
function ribbon(track: Track, edges: (i: number) => [d1: number, y1: number, d2: number, y2: number] | null, mat: THREE.Material, tile: number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = track.samples.length;
  for (let i = 0; i < n; i++) {
    const e = edges(i), f = edges((i + 1) % n);
    if (!e || !f) continue;
    const o = pos.length / 3;
    for (const [s, row, v] of [[track.at(i), e, i], [track.at(i + 1), f, i + 1]] as const) {
      for (const [d, y, u] of [[row[0], row[1], 0], [row[2], row[3], 1]] as const) {
        pos.push((s.x + s.tz * d) * SCALE, s.y * SCALE + y, (s.z - s.tx * d) * SCALE);
        uv.push(u, (v * track.step) / tile);
      }
    }
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

function roads(track: Track): THREE.Object3D[] {
  const asphalt = canvas(512, 512, (c) => {
    c.fillStyle = '#5d6270'; c.fillRect(0, 0, 512, 512);
    const r = dice(7);
    for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; c.fillRect(r() * 512, r() * 512, 3, 3); }
    c.fillStyle = '#f5f5f5'; c.fillRect(10, 0, 8, 512); c.fillRect(494, 0, 8, 512);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(252, 0, 8, 200);
  });
  const curb = canvas(16, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 16, 128); c.fillStyle = '#ff7a1a'; c.fillRect(0, 0, 16, 64); });
  const grass = canvas(128, 128, (c) => { c.fillStyle = '#86cf52'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#7cc64a'; c.fillRect(0, 0, 128, 64); });
  const wood = canvas(64, 128, (c) => { c.fillStyle = '#a9713c'; c.fillRect(0, 0, 64, 128); c.fillStyle = '#8c5a2d'; for (let y = 0; y < 128; y += 32) c.fillRect(0, y, 64, 5); });
  const mat = (map: THREE.Texture, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, side });
  const at = (i: number) => track.at(i);
  const verge = (i: number) => {
    // Encurta a grama perto da ponte.
    for (let k = -3; k <= 3; k++) if (at(i + k).fall) return 14;
    return VERGE;
  };
  const half = (i: number) => at(i).w / 2;
  const out: THREE.Object3D[] = [ribbon(track, (i) => [half(i), 0, -half(i), 0], mat(asphalt), 260)];
  for (const s of [1, -1]) {
    const pair = (a: number, ya: number, b: number, yb: number): [number, number, number, number] => (s > 0 ? [b, yb, a, ya] : [-a, ya, -b, yb]);
    out.push(ribbon(track, (i) => pair(half(i) - 3, 0.02, half(i) + 11, 0.05), mat(curb), 110));
    out.push(ribbon(track, (i) => (at(i).fall ? null : pair(half(i) + 11, 0.03, half(i) + verge(i), 0)), mat(grass), 220));
    out.push(ribbon(track, (i) => (at(i).fall ? null : pair(half(i) + verge(i), 0, half(i) + verge(i) + 130, -at(i).y * SCALE - 0.5)), mat(grass), 220));
    out.push(ribbon(track, (i) => (at(i).fall ? pair(half(i) + 11, 0.05, half(i) + 12, -0.7) : null), mat(wood, THREE.DoubleSide), 100));
  }
  return out;
}

function river(track: Track): THREE.Object3D {
  const on = track.samples.filter((s) => s.fall);
  const mid = on[on.length >> 1]!;
  const g = new THREE.Group();
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(on.length * track.step * SCALE * 0.86, 420).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3aaee8, roughness: 0.12, metalness: 0.1 }),
  );
  water.receiveShadow = true;
  g.add(water);
  g.position.set(mid.x * SCALE, -0.35, mid.z * SCALE);
  g.rotation.y = mid.heading - Math.PI / 2;
  return g;
}

function sky(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p;
      float n(vec2 q){ return sin(q.x*3.1+sin(q.y*2.3))*sin(q.y*2.7+sin(q.x*1.9)); }
      void main(){ vec3 d = normalize(p); float h = max(d.y, 0.);
        vec3 c = mix(vec3(.74,.90,.98), vec3(.16,.50,.90), pow(h, .55));
        vec2 q = d.xz / (h + .18) * 1.3;
        float f = n(q) * .5 + n(q * 2.1 + 3.) * .3 + n(q * 4.3) * .2;
        c = mix(c, vec3(1.), smoothstep(.12, .42, f) * smoothstep(.04, .2, h) * .85);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), mat);
}

function onTrack(track: Track, s: number, d: number, o: THREE.Object3D, lift = 0): THREE.Object3D {
  const p = track.place(s, d), q = track.place(s + 30, d);
  o.position.set(p.x * SCALE, p.y * SCALE + lift, p.z * SCALE);
  o.rotation.order = 'YXZ';
  o.rotation.set(-Math.atan2(q.y - p.y, 30), p.heading, 0);
  return o;
}

function ramp(track: Track, s: number, d: number, w: number, len: number, h: number): THREE.Object3D {
  const [W, L, H] = [w * SCALE, len * SCALE, h * SCALE];
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, H)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(W / 2, 0, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2f7df6, roughness: 0.5 }));
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  const tilt = Math.atan2(H, L);
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(chevron(W * 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const z = L * (0.22 + i * 0.27);
    v.position.set(0, (H * z) / L + 0.04, z);
    v.rotation.x = -tilt;
    g.add(v);
  }
  return onTrack(track, s, d, g, 0.01);
}

const chevron = (w: number) => new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(-w / 2, 0.5), new THREE.Vector2(0, -0.5), new THREE.Vector2(w / 2, 0.5), new THREE.Vector2(w / 2, 1), new THREE.Vector2(0, 0), new THREE.Vector2(-w / 2, 1),
])).rotateX(-Math.PI / 2);

function pad(track: Track, s: number, d: number, w: number, len: number): THREE.Object3D {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.PlaneGeometry(w * SCALE, len * SCALE).rotateX(-Math.PI / 2).translate(0, 0.05, (len * SCALE) / 2), new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff6a00, emissiveIntensity: 0.55 }));
  base.receiveShadow = true;
  g.add(base);
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(chevron(w * SCALE * 0.7), new THREE.MeshBasicMaterial({ color: 0xfff3a3 }));
    v.position.set(0, 0.08, len * SCALE * (0.2 + i * 0.3));
    g.add(v);
  }
  return onTrack(track, s, d, g);
}

function gate(track: Track): THREE.Object3D {
  const g = new THREE.Group();
  const w = (track.at(0).w / 2 + 30) * SCALE;
  const post = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 8, 16), post);
    p.position.set(s * w, 4, 0);
    p.castShadow = true;
    g.add(p);
  }
  const check = (cols: number, rows: number) => canvas(cols * 16, rows * 16, (c) => {
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) { c.fillStyle = (x + y) % 2 ? '#15161c' : '#fff'; c.fillRect(x * 16, y * 16, 16, 16); }
  });
  const sign = canvas(1024, 128, (c) => {
    c.fillStyle = '#1f5fd6'; c.fillRect(0, 0, 1024, 128);
    c.fillStyle = '#ffd60a'; c.fillRect(0, 0, 1024, 10); c.fillRect(0, 118, 1024, 10);
    c.fillStyle = '#fff'; c.font = '900 72px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(track.name.toUpperCase(), 512, 68);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 1, 2, 0.5), [0, 1, 2, 3, 4, 5].map((i) => (i >= 4 ? new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 }) : post)));
  beam.position.y = 7.4;
  beam.castShadow = true;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(track.at(0).w * SCALE, 2.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: check(28, 4) }));
  line.position.y = 0.04;
  line.receiveShadow = true;
  g.add(beam, line);
  return onTrack(track, 0, 0, g);
}

function spread(geo: THREE.BufferGeometry, spots: THREE.Matrix4[], shadow = true): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), spots.length);
  spots.forEach((s, i) => m.setMatrixAt(i, s));
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
}
const spot = (x: number, y: number, z: number, turn: number, size: number) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size));

function fences(track: Track): THREE.Object3D[] {
  const len = track.step * 2 * SCALE;
  const geo = fuse([
    [new THREE.BoxGeometry(0.22, 1.1, 0.22).translate(0, 0.55, 0), 0xffffff],
    [new THREE.BoxGeometry(0.1, 0.2, len).translate(0, 0.85, 0), 0xf3efe2],
    [new THREE.BoxGeometry(0.1, 0.2, len).translate(0, 0.45, 0), 0xf3efe2],
  ]);
  const spots: THREE.Matrix4[] = [];
  for (let i = 0; i < track.samples.length; i += 2) {
    if ([-3, -2, -1, 0, 1, 2, 3].some((k) => track.at(i + k).fall)) continue;
    const s = track.at(i);
    for (const side of [-1, 1]) {
      const d = side * (s.w / 2 + VERGE + 22);
      const bent = 1 - s.curve * d;
      const m = spot((s.x + s.tz * d) * SCALE, s.y * SCALE - 0.1, (s.z - s.tx * d) * SCALE, s.heading, 1);
      spots.push(m.multiply(new THREE.Matrix4().makeScale(1, 1, Math.max(0.3, bent))));
    }
  }
  return [spread(geo, spots, false)];
}

/** Menor folga até a borda da área corrida, para não plantar nada na pista. */
function clearance(track: Track, x: number, z: number): number {
  let m = Infinity;
  for (let i = 0; i < track.samples.length; i += 3) {
    const s = track.samples[i]!;
    m = Math.min(m, Math.hypot(x / SCALE - s.x, z / SCALE - s.z) - s.w / 2 - VERGE);
  }
  return m;
}

function plants(track: Track): THREE.Object3D[] {
  const r = dice(42);
  const petals: [THREE.BufferGeometry, number][] = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; petals.push([new THREE.OctahedronGeometry(0.24, 0).scale(1, 1.6, 0.4).translate(0, 0.5, 0).rotateZ(a).translate(0, 2.1, 0.1), 0xffc61a]); }
  const flower = fuse([
    [new THREE.CylinderGeometry(0.06, 0.08, 2, 6).translate(0, 1, 0), 0x3f8f3a],
    [new THREE.SphereGeometry(0.3, 6, 4).scale(1.6, 0.25, 0.8).translate(0.3, 0.9, 0), 0x55a84a],
    ...petals, [new THREE.SphereGeometry(0.36, 8, 5).scale(1, 1, 0.5).translate(0, 2.1, 0.14), 0x6b3f1d],
  ]);
  const tree = fuse([
    [new THREE.CylinderGeometry(0.35, 0.5, 2.4, 8).translate(0, 1.2, 0), 0x8a5a33],
    [new THREE.IcosahedronGeometry(2, 1).translate(0, 3.9, 0), 0x3fa34d],
    [new THREE.IcosahedronGeometry(1.5, 1).translate(1, 5.1, 0.3), 0x57b85c],
    [new THREE.IcosahedronGeometry(1.3, 1).translate(-1.1, 4.9, -0.2), 0x4aad55],
  ]);
  const hill = fuse([[new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), 0x7ccb58]]);
  const flowers: THREE.Matrix4[] = [], trees: THREE.Matrix4[] = [], hills: THREE.Matrix4[] = [];
  // Fileiras de girassóis logo depois da cerca.
  for (let i = 0; i < track.samples.length; i++) {
    const s = track.at(i);
    if (Math.sin(i / 11) < -0.1) continue;
    for (const side of [-1, 1]) for (let row = 0; row < 2; row++) {
      const d = side * (s.w / 2 + VERGE + 60 + row * 45 + r() * 18);
      const x = (s.x + s.tz * d) * SCALE, z = (s.z - s.tx * d) * SCALE;
      if (clearance(track, x, z) < 52) continue;
      flowers.push(spot(x, s.y * SCALE * Math.max(0, 1 - (60 + row * 45) / 130) - 0.5, z, s.heading + Math.PI + (r() - 0.5), 0.85 + r() * 0.5));
    }
  }
  const mid = { x: 0, z: -110 };
  for (let i = 0; i < 1400 && trees.length < 230; i++) {
    const a = r() * Math.PI * 2, d = 20 + r() * 330;
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d;
    if (clearance(track, x, z) > 190) trees.push(spot(x, -0.5, z, r() * 6, 0.9 + r() * 0.9));
  }
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2, d = 430 + r() * 120;
    hills.push(spot(mid.x + Math.cos(a) * d, -2, mid.z + Math.sin(a) * d, 0, 70 + r() * 80));
  }
  return [spread(flower, flowers, false), spread(tree, trees), spread(hill, hills, false)];
}

function landmarks(track: Track): THREE.Object3D[] {
  const mill = fuse([
    [new THREE.CylinderGeometry(2.6, 4, 14, 12).translate(0, 7, 0), 0xfff4e0],
    [new THREE.ConeGeometry(3.3, 4, 12).translate(0, 16, 0), 0xe4572e],
    [new THREE.BoxGeometry(1.8, 3.2, 0.4).translate(0, 1.6, 3.9), 0x8a5a33],
    ...[0, 1, 2, 3].map((i): [THREE.BufferGeometry, number] => [new THREE.BoxGeometry(1.5, 8.5, 0.18).translate(0, 5, 0).rotateZ((i * Math.PI) / 2 + 0.4).translate(0, 13.4, 3.9), 0x2f7df6]),
    [new THREE.SphereGeometry(0.8, 12, 8).translate(0, 13.4, 3.9), 0xffd60a],
  ]);
  const barn = fuse([
    [new THREE.BoxGeometry(12, 7, 16).translate(0, 3.5, 0), 0xd1432f],
    [new THREE.CylinderGeometry(7.1, 7.1, 16.6, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 0.55, 1).translate(0, 8.9, 0), 0xf7ead0],
    [new THREE.BoxGeometry(5, 5, 0.3).translate(0, 2.5, 8.05), 0xfff4e0],
    [new THREE.CylinderGeometry(2.4, 2.4, 13, 14).translate(10, 6.5, -2), 0xcfd8dc],
    [new THREE.SphereGeometry(2.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(10, 13, -2), 0x90a4ae],
  ]);
  const balloon = fuse([
    [new THREE.SphereGeometry(6, 18, 14).scale(1, 1.15, 1), 0xff5d8f],
    [new THREE.TorusGeometry(6, 0.5, 8, 24).rotateX(Math.PI / 2), 0xffffff],
    [new THREE.BoxGeometry(2.4, 1.8, 2.4).translate(0, -10, 0), 0x9c6b3f],
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): [THREE.BufferGeometry, number] => [new THREE.CylinderGeometry(0.06, 0.06, 4.5, 4).translate(x!, -7.2, z!), 0x5b3a1e]),
  ]);
  const beside = (s: number, d: number, size: number) => {
    const p = track.place(s * track.length, d);
    return spot(p.x * SCALE, -0.5, p.z * SCALE, p.heading + (d > 0 ? Math.PI * 0.75 : -Math.PI * 0.75), size);
  };
  return [
    spread(mill, [beside(0.24, 640, 1.2), beside(0.6, -620, 1.3)]),
    spread(barn, [beside(0.09, 700, 1.2), beside(0.83, 700, 1.1)]),
    spread(balloon, [spot(40, 46, -70, 0, 1), spot(-70, 58, -190, 0, 1.3), spot(110, 64, -230, 0, 1.1)], false),
  ];
}
