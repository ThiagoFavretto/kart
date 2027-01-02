import { TRACKS } from '../src/sim/pistas/index.ts';
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { type WebSocket, WebSocketServer } from 'ws';
import { DRIVERS, MAX_KARTS } from '../src/sim/constants.ts';
import { montagem } from '../src/sim/pecas.ts';
import { cleanName, type ClientMessage, decodeState, PROTOCOL, type ServerMessage, type Setup } from '../src/net/protocol.ts';
import { type Player, Room } from './room.ts';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_ROOMS = 20;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const rooms = new Map<string, Room>();
let nextId = 1;

const http = createServer((_, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
  res.end('ok');
});
const wss = new WebSocketServer({ server: http, maxPayload: 1024 });

wss.on('connection', (ws: WebSocket) => {
  let room: Room | null = null;
  let alive = true;
  let budget = 120;
  const send = (m: ServerMessage) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  const player: Player = {
    id: nextId++, name: '', driver: 0, parts: montagem(null, 0), send,
    // Conexão lenta pula quadros em vez de acumular atraso.
    sendBinary: (d) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 16_384) ws.send(d); },
  };
  const beat = setInterval(() => {
    if (!alive) { ws.terminate(); return; }
    alive = false;
    ws.ping();
  }, 15_000);
  const refill = setInterval(() => { budget = 120; }, 1000);
  ws.on('pong', () => { alive = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clearInterval(beat);
    clearInterval(refill);
    if (!room) return;
    room.leave(player);
    if (room.players.length === 0) rooms.delete(room.code);
  });
  ws.on('message', (data, binary) => {
    alive = true;
    if (--budget < 0) return;
    const buf = data as Buffer;
    if (binary) {
      const s = decodeState(new DataView(buf.buffer, buf.byteOffset, buf.byteLength));
      if (s) room?.state(player, s);
      return;
    }
    let m: ClientMessage;
    try { m = JSON.parse(buf.toString()); } catch { send({ t: 'error', code: 'message' }); return; }
    if (typeof m !== 'object' || m === null) return;
    if (m.t === 'start') room?.start(player, [0, 1, 2].includes(m.level) ? m.level : 1, randomInt(1, 2 ** 31), setup(m));
    if (m.t === 'setup') room?.choose(player, setup(m));
    if (m.t === 'kart' && room) { dress(player, m); room.lobby(); }
    if (m.t === 'ping' && Number.isFinite(m.n)) send({ t: 'pong', n: m.n });
    if (m.t === 'ready') room?.ready(player);
    if ((m.t !== 'create' && m.t !== 'join') || room) return;
    if (m.v !== PROTOCOL) { send({ t: 'error', code: 'version' }); return; }
    player.name = cleanName(m.name);
    dress(player, m);
    const target = m.t === 'create' ? openRoom() : rooms.get(String(m.code ?? '').toUpperCase());
    if (!target) { send({ t: 'error', code: m.t === 'create' ? 'full' : 'room' }); return; }
    const problem = target.join(player);
    if (problem) { send({ t: 'error', code: problem }); return; }
    room = target;
  });
});

/** Nada do que vem do navegador entra sem conferir. */
const setup = (m: Setup): Setup => ({ track: Number.isInteger(m.track) && TRACKS[m.track] ? m.track : 0, bots: Number.isInteger(m.bots) && m.bots >= 0 ? Math.min(m.bots, MAX_KARTS) : MAX_KARTS });
function dress(p: Player, m: { driver: number; parts: unknown }): void {
  p.driver = Number.isInteger(m.driver) && m.driver >= 0 && m.driver < DRIVERS.length ? m.driver : 0;
  p.parts = montagem(m.parts, p.driver);
}

function openRoom(): Room | undefined {
  if (rooms.size >= MAX_ROOMS) return undefined;
  let code: string;
  do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const r = new Room(code);
  rooms.set(code, r);
  return r;
}

let last = performance.now(), owed = 0;
setInterval(() => {
  const now = performance.now();
  owed = Math.min(owed + ((now - last) * 60) / 1000, 15);
  last = now;
  for (; owed >= 1; owed--) for (const r of rooms.values()) r.step();
}, 8);

http.listen(PORT, () => console.log(`Servidor de salas na porta ${PORT}`));
