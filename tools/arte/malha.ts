/** Transforma peças em malha: redes de superfície, projeção, oclusão e redução. */
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import type { F, Peca } from './sdf.ts';

const B = 8; // cubos por bloco
export interface Malha { pos: number[]; nor: number[]; cor: number[]; mat: number[]; idx: number[]; longe: number[] }

function blocos(f: F, h: number, alcance: number): [number, number, number][] {
  const out: [number, number, number][] = [], lado = B * h;
  let n = 1; while (n * lado < alcance * 2) n *= 2;
  const desce = (x: number, y: number, z: number, s: number) => {
    const m = (s * lado) / 2, o = (-n * lado) / 2;
    const d = f(o + x * lado + m, o + y * lado + m, o + z * lado + m);
    if (Number.isNaN(d)) throw new Error('campo inválido (NaN)');
    if (Math.abs(d) > m * 1.7321 * 1.25 + h) return;
    if (s === 1) { out.push([x, y, z]); return; }
    const t = s / 2;
    for (let i = 0; i < 8; i++) desce(x + (i & 1) * t, y + ((i >> 1) & 1) * t, z + (i >> 2) * t, t);
  };
  // Começa dividido para não perder peças pequenas longe do centro.
  const c = Math.max(1, n / 8);
  for (let x = 0; x < n; x += c) for (let y = 0; y < n; y += c) for (let z = 0; z < n; z += c) desce(x, y, z, c);
  return out.map(([x, y, z]) => [x - n / 2, y - n / 2, z - n / 2]);
}

function superficie(f: F, h: number, alcance: number): { pos: number[]; idx: number[] } {
  const bs = blocos(f, h, alcance);
  if (!bs.length) return { pos: [], idx: [] };
  const lo = [0, 1, 2].map((a) => Math.min(...bs.map((b) => b[a]!)) * B), hi = [0, 1, 2].map((a) => (Math.max(...bs.map((b) => b[a]!)) + 1) * B);
  const [nx, ny, nz] = lo.map((l, a) => hi[a]! - l + 1) as [number, number, number];
  const val = new Float32Array(nx * ny * nz).fill(NaN), vert = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const ox = lo[0]! * h, oy = lo[1]! * h, oz = lo[2]! * h;
  const celulas: number[][] = [], pos: number[] = [], idx: number[] = [];
  for (const [bx, by, bz] of bs) {
    const [x0, y0, z0] = [bx * B - lo[0]!, by * B - lo[1]!, bz * B - lo[2]!];
    for (let k = z0; k <= z0 + B; k++) for (let j = y0; j <= y0 + B; j++) for (let i = x0; i <= x0 + B; i++) {
      const q = at(i, j, k);
      if (Number.isNaN(val[q]!)) val[q] = f(ox + i * h, oy + j * h, oz + k * h) || 1e-9;
    }
    for (let k = z0; k < z0 + B; k++) for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) {
      let n = 0, sx = 0, sy = 0, sz = 0;
      for (let e = 0; e < 12; e++) {
        const ax = e >> 2, u = e & 1, v = (e >> 1) & 1;
        const a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = [...a]; b[ax] = 1;
        const p = val[at(i + a[0]!, j + a[1]!, k + a[2]!)]!, q = val[at(i + b[0]!, j + b[1]!, k + b[2]!)]!;
        if (p > 0 === q > 0) continue;
        const t = p / (p - q);
        n++; sx += a[0]! + (b[0]! - a[0]!) * t; sy += a[1]! + (b[1]! - a[1]!) * t; sz += a[2]! + (b[2]! - a[2]!) * t;
      }
      if (!n) continue;
      vert[at(i, j, k)] = pos.length / 3;
      let [x, y, z] = [ox + (i + sx / n) * h, oy + (j + sy / n) * h, oz + (k + sz / n) * h];
      for (let r = 0; r < 3; r++) {
        const d = f(x, y, z), g = grad(f, x, y, z, h * 0.25), l = Math.max(0.3, g[3]);
        const s = Math.max(-h * 0.5, Math.min(h * 0.5, d / l));
        x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
      }
      pos.push(x, y, z);
      celulas.push([i, j, k]);
    }
  }
  for (const [i, j, k] of celulas as [number, number, number][]) {
    const a = val[at(i, j, k)]! > 0;
    const face = (q: number, v: number[]) => {
      const b = val[q]!;
      if (Number.isNaN(b) || a === b > 0 || v.some((c) => c < 0)) return;
      const [p0, p1, p2, p3] = v as [number, number, number, number];
      if (a) idx.push(p0, p2, p1, p0, p3, p2); else idx.push(p0, p1, p2, p0, p2, p3);
    };
    const V = (x: number, y: number, z: number) => (x < 0 || y < 0 || z < 0 ? -1 : vert[at(x, y, z)]!);
    face(at(i + 1, j, k), [V(i, j - 1, k - 1), V(i, j, k - 1), V(i, j, k), V(i, j - 1, k)]);
    face(at(i, j + 1, k), [V(i - 1, j, k - 1), V(i - 1, j, k), V(i, j, k), V(i, j, k - 1)]);
    face(at(i, j, k + 1), [V(i - 1, j - 1, k), V(i, j - 1, k), V(i, j, k), V(i - 1, j, k)]);
  }
  return { pos, idx };
}

function grad(f: F, x: number, y: number, z: number, e: number): [number, number, number, number] {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l, l / (2 * e)];
}

const linear = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

/** `vizinhos` são as outras peças do modelo: fazem sombra de contato e escondem o que fica dentro delas. */
export async function malha(pecas: Peca[], vizinhos: Peca[], o: { alcance: number; chao: boolean; oclusao: number; longe: number }): Promise<Malha> {
  await MeshoptSimplifier.ready;
  const out: Malha = { pos: [], nor: [], cor: [], mat: [], idx: [], longe: [] };
  const todos = [...pecas, ...vizinhos], sups = new Map(todos.map((p) => [p, superficie(p.f, p.h, o.alcance)]));
  // Caixa de cada peça: evita medir distância a peças que não podem ser a mais próxima.
  const caixas = new Map(todos.map((p) => {
    const q = sups.get(p)!.pos, c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < q.length; i++) { const a = i % 3; if (q[i]! < c[a]!) c[a] = q[i]!; if (q[i]! > c[a + 3]!) c[a + 3] = q[i]!; }
    return [p, c];
  }));
  const fora = (p: Peca, x: number, y: number, z: number) => { const c = caixas.get(p)!; return Math.max(c[0]! - x, x - c[3]!, c[1]! - y, y - c[4]!, c[2]! - z, z - c[5]!); };
  for (const p of pecas) {
    const s = sups.get(p)!, n = s.pos.length / 3;
    if (!n) { console.warn('  peça vazia, cor', typeof p.cor === 'number' ? p.cor.toString(16) : 'função'); continue; }
    const outros = todos.filter((q) => q !== p);
    const dentro = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [s.pos[i * 3]!, s.pos[i * 3 + 1]!, s.pos[i * 3 + 2]!];
      for (const q of outros) if (fora(q, x, y, z) < 0 && q.f(x, y, z) < -0.012) { dentro[i] = 1; break; }
    }
    const visiveis: number[] = [];
    for (let i = 0; i < s.idx.length; i += 3) { const t = s.idx.slice(i, i + 3); if (!t.every((v) => dentro[v])) visiveis.push(...t); }
    if (!visiveis.length) continue;
    const pos = new Float32Array(s.pos), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) nor.set(grad(p.f, pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, p.h * 0.35).slice(0, 3), i * 3);
    const liso = typeof p.cor === 'number';
    const attr = liso ? nor : new Float32Array(n * 6);
    if (!liso) for (let i = 0; i < n; i++) {
      const c = cor(p, pos, nor, i);
      attr.set([nor[i * 3]!, nor[i * 3 + 1]!, nor[i * 3 + 2]!, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], i * 6);
    }
    const reduz = (idx: Uint32Array, erro: number, peso: number) => MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, liso ? 3 : 6, liso ? [peso, peso, peso] : [peso, peso, peso, peso * 2, peso * 2, peso * 2], null, 12, erro, ['ErrorAbsolute', 'Prune'])[0];
    const perto = reduz(new Uint32Array(visiveis), p.erro * 1.5, p.erro * 1.5);
    const longe = reduz(perto, p.erro * o.longe, p.erro * o.longe * 0.35);
    const novo = new Map<number, number>();
    const poe = (v: number) => {
      let r = novo.get(v);
      if (r !== undefined) return r;
      r = out.pos.length / 3; novo.set(v, r);
      const P = [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!] as const, N = [nor[v * 3]!, nor[v * 3 + 1]!, nor[v * 3 + 2]!] as const;
      let ao = 0, soma = 0;
      for (let k = 0; k < 5; k++) {
        const d = o.oclusao * (0.08 + 0.23 * k), q = [P[0] + N[0] * d, P[1] + N[1] * d, P[2] + N[2] * d] as const;
        let m = o.chao ? q[1] : Infinity;
        for (const t of todos) { if (fora(t, ...q) > m) continue; const e = t.f(...q); if (e < m) m = e; }
        const w = 0.72 ** k; soma += w; ao += w * Math.max(0, Math.min(1, (d - m) / d));
      }
      const c = cor(p, pos, nor, v);
      out.pos.push(...P); out.nor.push(...N);
      out.cor.push(linear(c >> 16), linear((c >> 8) & 255), linear(c & 255));
      out.mat.push(p.rug, p.met, p.luz, Math.max(0.12, 1 - 0.95 * (ao / soma)));
      return r;
    };
    for (const v of perto) out.idx.push(poe(v));
    for (const v of longe) out.longe.push(poe(v));
  }
  return out;
}
const cor = (p: Peca, pos: Float32Array, nor: Float32Array, i: number) =>
  typeof p.cor === 'number' ? p.cor : p.cor(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, nor[i * 3]!, nor[i * 3 + 1]!, nor[i * 3 + 2]!);
