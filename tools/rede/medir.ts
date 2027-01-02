// Mede a sincronização sem abrir o jogo: a sala de verdade e dois navegadores simulados, com atraso de rede.
// Uso: node tools/rede/medir.ts [quadros de ida] [pista]. Três quadros de ida são 50 ms, ou 100 ms de ida e volta.
import { type NetClient, OnlineRace } from '../../src/net/client.ts';
import { type ClientMessage, decodeSnapshot, decodeState, type ServerMessage } from '../../src/net/protocol.ts';
import { full, type Item } from '../../src/sim/items.ts';
import type { Kart } from '../../src/sim/kart.ts';
import { TRACKS } from '../../src/sim/pistas/index.ts';
import { noTrack, Track } from '../../src/sim/track.ts';
import { World } from '../../src/sim/world.ts';
import { type Player, Room } from '../../server/room.ts';

const direto = !!process.argv[1]?.endsWith('medir.ts');
const IDA = direto ? Number(process.argv[2] ?? 5) : 5, PISTA = direto ? Number(process.argv[3] ?? 0) : 0;
const track = new Track(TRACKS[PISTA]!);

/** Maior variação do atraso, em quadros. Com TREME=6, um pacote ou outro chega 100 ms depois. */
const TREME = Number(process.env.TREME ?? 1);
/** Mensagens que chegam depois de um atraso que varia, sempre na ordem. */
class Fila {
  private q: [number, () => void][] = []; private livre = 0; private r = 7;
  manda(agora: number, f: () => void) { this.r = (this.r * 48271) % 2147483647; this.livre = Math.max(this.livre, agora + IDA + (this.r / 2147483647) ** (TREME > 1 ? 4 : 1) * TREME); this.q.push([this.livre, f]); }
  entrega(agora: number) { while (this.q.length && this.q[0]![0] <= agora) this.q.shift()![1](); }
}
interface Cliente { world: World; race: OnlineRace; me: Kart; sobe: Fila; desce: Fila }

export function monta(seed: number, bots = 0) {
  const sala = new Room('TEST'), relogio = { n: 0 }, clientes: Cliente[] = [];
  for (let i = 0; i < 2; i++) {
    const sobe = new Fila(), desce = new Fila(), c = { sobe, desce } as Cliente;
    const p: Player = {
      id: i + 1, name: `p${i}`, driver: 2, parts: [1, 1, 0],
      send: (m: ServerMessage) => desce.manda(relogio.n, () => {
        if (m.t === 'start') {
          c.world = new World(track, m.entries.map((e, k) => ({ name: e.name, driver: e.driver, parts: e.parts, control: k === m.you ? 'bot' as const : 'remote' as const })), m.seed, { authority: false });
          c.me = c.world.karts[m.you]!;
          const net = { sendState: (b: ArrayBuffer) => sobe.manda(relogio.n, () => { const s = decodeState(new DataView(b)); if (s) sala.state(p, s); }), send: (x: ClientMessage) => sobe.manda(relogio.n, () => { if (x.t === 'ready') sala.ready(p); else if (x.t === 'ping') p.send({ t: 'pong', n: x.n }); }) };
          c.race = new OnlineRace(net as unknown as NetClient, c.world, c.me);
        } else if (m.t === 'events') c.race.events(m.list);
        else if (m.t === 'pong') c.race.pong(m.n);
      }),
      sendBinary: (b) => desce.manda(relogio.n, () => c.race.push(decodeSnapshot(b))),
    };
    sala.join(p); clientes.push(c);
  }
  sala.start(sala.players[0]!, 1, seed, { track: PISTA, bots });
  /** Um quadro em todo mundo. `antes` mexe no kart de cada um depois de receber a rede. */
  const passo = (antes?: (c: Cliente, i: number) => void) => {
    relogio.n++;
    clientes.forEach((c, i) => {
      c.desce.entrega(relogio.n);
      if (!c.world) return;
      c.race.drawn(); c.race.before();
      if (!c.race.waiting) { antes?.(c, i); c.world.step(); c.world.events.length = 0; c.race.after(); }
    });
    clientes.forEach((c) => c.sobe.entrega(relogio.n));
    sala.step();
  };
  return { sala, clientes, passo };
}
const pct = (l: number[], q: number) => l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))]!;

/** Posição e suavidade dos outros na tela, em uma corrida com itens. */
export function telas(quadros = 6500) {
  const { sala, clientes, passo } = monta(11, 10);
  const erro: number[] = [], tranco: number[] = [], base: number[] = [], re: number[] = [];
  const antes = new Map<string, [number, number, number, number]>();
  const mede = (chave: string, k: Kart, out: number[]) => {
    const a = antes.get(chave), dx = a ? k.x - a[0] : 0, dz = a ? k.z - a[1] : 0;
    if (a && Math.hypot(dx, dz) < 60 && k.respawn <= 0) out.push(Math.hypot(dx - a[2], dz - a[3]));
    antes.set(chave, [k.x, k.z, dx, dz]);
    return dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw);
  };
  for (let n = 0; n < quadros && sala.world; n++) {
    passo();
    const w = sala.world; if (!w || w.t < 200) continue;
    clientes.forEach((c, i) => {
      const o = clientes[1 - i]!.me;
      // O erro que importa: onde o outro aparece, contra onde ele está de verdade agora.
      if (o.finish === null && o.respawn <= 0) erro.push(Math.hypot(c.world.karts[o.id]!.x - o.x, c.world.karts[o.id]!.z - o.z));
      for (const k of c.world.karts) if (k !== c.me && k.finish === null) { const v = mede(`${i}.${k.id}`, k, tranco); if (k.stop <= 0 && k.respawn <= 0) re.push(v < -1 ? 1 : 0); }
      mede(`eu${i}`, c.me, base);
    });
  }
  if (!direto) return { erro: pct(erro, 0.5), pior: pct(erro, 0.95), tranco: pct(tranco, 0.99) };
  console.log(`outro jogador fora do lugar: mediana ${pct(erro, 0.5).toFixed(0)}, pior 5% ${pct(erro, 0.95).toFixed(0)} un (um kart tem 60)`);
  console.log(`tranco por quadro: outros ${pct(tranco, 0.5).toFixed(2)} / 95% ${pct(tranco, 0.95).toFixed(2)} / 99% ${pct(tranco, 0.99).toFixed(2)}; o próprio kart ${pct(base, 0.95).toFixed(2)} / 99% ${pct(base, 0.99).toFixed(2)}; anda de ré ${((100 * re.reduce((a, b) => a + b, 0)) / re.length).toFixed(2)}% dos quadros`);
}

/** Dois jogadores andando juntos; quem está na frente joga para trás em quem aparece colado na tela dele. */
function paraTras(item: Item, naTela: number, lado: number, para: 'tras' | 'frente' = 'tras') {
  const visao = noTrack(0);
  let acertos = 0; const N = 24;
  for (let caso = 0; caso < N; caso++) {
    const { sala, clientes, passo } = monta(caso + 3);
    while (!sala.world || sala.world.t < 5 || clientes.some((c) => !c.world || c.world.t < 5)) passo();
    const T = 220 + caso * 14; // instante do arremesso: muda o trecho da pista e a fase da rede
    let s = 260, dif = para === 'tras' ? -naTela : naTela, jogou = 0, acertou = false;
    const anda = (c: Cliente, i: number) => {
      const k = c.me; if (k.stop > 0) return;
      const p = track.place(i ? s + dif : s, i ? lado : 0);
      Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed: 8, boost: 0, control: 'remote' });
      track.project(p.x, p.z, p.i, k.track, 60);
      k.input.back = para === 'tras'; k.input.item = false;
      if (!i && n === T - 10) { k.slots[0] = { item, n: full(item), roll: 0 }; }
      if (!i && n >= T && n < T + 3) k.input.item = true;
    };
    let n = 0;
    for (; n < T + 100; n++) {
      s += 8; passo(anda);
      const [a, b] = clientes as [Cliente, Cliente], o = a.world.karts[b.me.id]!, visto = track.delta(a.me.track.s, track.project(o.x, o.z, a.me.track.i, visao, 60).s);
      // Ajusta a distância real até a distância na tela de quem joga ser a pedida.
      if (n > 40 && n < T) dif += ((para === 'tras' ? -naTela : naTela) - visto) * 0.03;
      if (n === T - 10) sala.world!.karts[a.me.id]!.slots[0] = { item, n: full(item), roll: 0 };
      jogou += sala.world!.things.length;
      if (b.me.stop > 0 || sala.world!.karts[b.me.id]!.stop > 0) { acertou = true; break; }
    }
    if (process.env.VER) console.log(caso, acertou, 'real', dif.toFixed(0), 'quadros', n - T);
    if (acertou) acertos++; else if (!jogou) console.log('não saiu', item);
  }
  return Math.round((100 * acertos) / N);
}
if (direto) {
  console.log(`ida de ${IDA} quadros (${Math.round(IDA * 1000 / 30)} ms de ida e volta), ${track.name}`);
  telas();
  if (!process.env.SO_TELAS)  for (const [item, para] of [['disc', 'tras'], ['banana', 'tras'], ['fire', 'tras'], ['disc', 'frente']] as const)
    for (const lado of [0, 18]) console.log(`${item} para ${para === 'tras' ? 'trás' : 'a frente'}, ${lado} un de lado: ` + (para === 'tras' ? [45, 60, 80, 110, 160, 240] : [60, 110, 200, 300]).map((g) => `a ${g} un ${paraTras(item, g, lado, para)}%`).join(', '));
}
