import { DRIVERS, FPS, MAX_KARTS } from './sim/constants.ts';
import { ITEM_HELP, ITEM_LABEL, ITEMS } from './sim/items.ts';
import type { Kart } from './sim/kart.ts';
import { TRACKS } from './sim/pistas/index.ts';
import { Track } from './sim/track.ts';
import { type Entry, lapOf, World } from './sim/world.ts';
import { CHANNELS, Sound } from './audio/sound.ts';
import { NetClient, type OnlineRace } from './net/client.ts';
import { cleanName, type ServerMessage } from './net/protocol.ts';
import { View } from './render/view.ts';
import { $, clock, dot, hex, Hud, outline } from './ui/hud.ts';
import { retratos } from './render/art/retratos.ts';
import { FACES, ICONS, usePhotos } from './ui/icons.ts';
import { driving, onPause, readInput } from './ui/input.ts';
import { TestPanel } from './ui/testes.ts';

const SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? (import.meta.env.DEV || location.hostname === 'localhost' ? `ws://${location.hostname}:8787` : '');
const tracks = TRACKS.map((t) => new Track(t));
/** Uma linha sobre cada pista, na ordem de TRACKS. */
const TRACK_NOTE = ['curta, curvas abertas e uma ponte', 'longa, com voo de asa, lago e dois caminhos', 'lava, barras de fogo, gêiseres e martelos', 'selva, colossos que esmagam e pedras rolando', 'enorme: duas voltas, quatro voos e caminhos por cima e por baixo'];
const view = new View($<HTMLCanvasElement>('view'));
usePhotos(retratos());
const hud = new Hud();
const test = new TestPanel();
const sound = new Sound();

interface Race { world: World; me: Kart; online: OnlineRace | null; count: number; lap: number; wrong: number; done: number; alarm: number }
let race: Race;
let demo = true;
let testing = false;
let paused = false;
let net: NetClient | null = null;
let lobby: Extract<ServerMessage, { t: 'lobby' }> | null = null;

// ---------- preferências ----------
const saved = JSON.parse(localStorage.getItem('kart') ?? '{}') as { name?: string; driver?: number; assist?: boolean; autogas?: boolean; level?: string; track?: number; bots?: number };
/** Quantos o computador dirige na sala; passando das vagas livres, completa a grade. */
let bots = saved.bots ?? MAX_KARTS;
let chosen = tracks[saved.track ?? 0] ? (saved.track ?? 0) : 0;
const pref = {
  get name() { return cleanName($<HTMLInputElement>('name').value); },
  get driver() { return Number(document.querySelector<HTMLInputElement>('input[name=driver]:checked')?.value ?? 2); },
  get assist() { return $<HTMLInputElement>('assist').checked; },
  get autogas() { return $<HTMLInputElement>('autogas').checked; },
  get level() { return Number($<HTMLSelectElement>('level').value); },
};
$<HTMLInputElement>('name').value = saved.name ?? '';
$<HTMLInputElement>('assist').checked = saved.assist ?? false;
$<HTMLInputElement>('autogas').checked = saved.autogas ?? false;
$<HTMLSelectElement>('level').value = saved.level ?? '1';
DRIVERS.forEach((d, i) => {
  const label = document.createElement('label'), input = document.createElement('input'), card = document.createElement('span');
  const face = document.createElement('img'), kind = document.createElement('small');
  label.className = 'driver';
  Object.assign(input, { type: 'radio', name: 'driver', value: String(i), checked: i === (saved.driver ?? 2) });
  face.src = FACES[i] ?? '';
  face.alt = '';
  card.style.setProperty('--cor', hex(d.color));
  kind.textContent = d.stats.weight < 8 ? 'leve, arranca rápido' : d.stats.weight > 12 ? 'pesado, corre mais' : 'equilibrado';
  card.append(face, d.name, kind);
  label.append(input, card);
  $('drivers').append(label);
});
const cards = [...document.querySelectorAll('.tracks')].flatMap((box, n) => tracks.map((track, i) => {
  const label = document.createElement('label'), input = document.createElement('input'), card = document.createElement('span'), info = document.createElement('small');
  label.className = 'track';
  Object.assign(input, { type: 'radio', name: `track${n}`, checked: i === chosen });
  input.addEventListener('change', () => { chosen = i; save(); for (const c of cards) c.input.checked = c.i === i; if (demo && !net) attract(); });
  info.textContent = TRACK_NOTE[i]!;
  card.append(outline(track), track.name, info);
  label.append(input, card);
  box.append(label);
  return { i, input };
}));
$('items').append(...ITEMS.map((item) => {
  const li = document.createElement('li'), text = document.createElement('span'), name = document.createElement('b');
  li.innerHTML = ICONS[item];
  name.textContent = ITEM_LABEL[item];
  text.append(name, `: ${ITEM_HELP[item]}`);
  li.append(text);
  return li;
}));
const save = () => localStorage.setItem('kart', JSON.stringify({ name: $<HTMLInputElement>('name').value, driver: pref.driver, assist: pref.assist, autogas: pref.autogas, level: String(pref.level), track: chosen, bots }));
$('menu').addEventListener('change', save);

// ---------- telas ----------
type Screen = 'menu' | 'lobby' | 'pause' | 'results' | null;
function show(s: Screen): void {
  for (const id of ['menu', 'lobby', 'pause', 'results']) $(id).hidden = id !== s;
  $('hud').hidden = demo;
  // A tabela final ocupa o lugar da lista e do letreiro.
  for (const id of ['big', 'order', 'map']) $(id).hidden = s === 'results';
}
const status = (text: string) => { $('status').textContent = text; };

function begin(entries: Entry[], me: number, seed: number, online: boolean, testes = false, track = chosen): void {
  const world = new World(tracks[track] ?? tracks[0]!, entries, seed, { authority: !online, level: pref.level, endless: testes });
  testing = testes;
  // Sem contagem: o teste começa andando.
  if (testes) world.t = -1;
  const kart = world.karts[me]!;
  kart.assist = pref.assist;
  race = { world, me: kart, online: online && net ? net.attach(world, kart) : null, count: 4, lap: 1, wrong: 0, done: 0, alarm: 0 };
  demo = false;
  paused = false;
  view.load(world, kart);
  view.largada();
  hud.load(world);
  test.start(testes ? world : null, kart);
  sound.startRace(kart);
  show(null);
  (document.activeElement as HTMLElement | null)?.blur();
}

function solo(testes = false): void {
  const bots: Entry[] = Array.from({ length: MAX_KARTS - 1 }, (_, i) => {
    const driver = (i + pref.driver + 1) % DRIVERS.length;
    return { name: DRIVERS[driver]!.name, driver, control: 'bot' };
  });
  begin([...bots, { name: pref.name, driver: pref.driver, control: 'human' }], MAX_KARTS - 1, (Date.now() % 1e9) + 1, false, testes);
}

/** Corrida só do computador, atrás do menu. */
function attract(): void {
  sound.stopRace();
  const world = new World(tracks[chosen]!, Array.from({ length: MAX_KARTS }, (_, i) => ({ name: '', driver: i % DRIVERS.length, control: 'bot' as const })), 11, { level: 1 });
  world.t = -1;
  race = { world, me: world.karts[3]!, online: null, count: 4, lap: 1, wrong: 0, done: 0, alarm: 0 };
  demo = true;
  testing = false;
  test.start(null, race.me);
  paused = false;
  view.load(world, race.me);
}

function home(text = ''): void {
  net?.close();
  net = null;
  lobby = null;
  attract();
  show('menu');
  status(text);
}

function results(): void {
  const { world, me } = race;
  const list = [...world.karts].sort((a, b) => a.place - b.place);
  $('table').replaceChildren(...list.map((k) => {
    const li = document.createElement('li'), b = document.createElement('b'), t = document.createElement('time');
    b.textContent = `${k.place}º`;
    t.textContent = k.finish === null ? (world.ended ? 'não chegou' : 'correndo') : clock(k.finish);
    li.append(b, dot(k.driver), k.name, t);
    li.classList.toggle('me', k === me);
    return li;
  }));
}

// ---------- online ----------
function online(t: 'create' | 'join', code?: string): void {
  if (!SERVER) { status('O servidor das salas ainda não foi publicado. Por enquanto, corra contra o computador.'); return; }
  net?.close();
  const client = (net = new NetClient(SERVER));
  client.onStatus = (s) => {
    if (net !== client) return;
    if (s === 'connecting') status('Conectando…');
    else if (s === 'waking') status('O servidor estava dormindo e está acordando. Isso leva cerca de 1 minuto.');
    else if (s === 'closed') home('A conexão com a sala caiu. Crie ou entre em uma sala de novo.');
  };
  client.onMessage = (m) => { if (net === client) receive(m); };
  void client.connect({ t, code, name: pref.name, driver: pref.driver });
}

function receive(m: ServerMessage): void {
  switch (m.t) {
    case 'error':
      home({
        version: 'O jogo foi atualizado. Recarregue a página.', room: 'Não existe sala com esse código.', full: 'A sala está cheia.',
        racing: 'Essa sala está no meio de uma corrida. Tente de novo quando ela acabar.', message: 'O servidor não entendeu o pedido. Recarregue a página.',
      }[m.code]);
      break;
    case 'lobby':
      lobby = m;
      status('');
      drawLobby();
      if (demo) show('lobby');
      break;
    case 'start':
      begin(m.entries.map((e, i) => ({ name: e.name, driver: e.driver, control: i === m.you ? 'human' : 'remote' })), m.you, m.seed, true, false, m.track);
      break;
    case 'end':
      race.world.ended = true;
      net?.detach();
      race.online = null;
      results();
      show('results');
      break;
  }
}

function drawLobby(): void {
  if (!lobby) return;
  const { you, players, code } = lobby;
  const host = players.find((p) => p.host);
  $('room').textContent = code;
  $('players').replaceChildren(...players.map((p) => {
    const li = document.createElement('li');
    li.append(dot(p.driver), p.name + (p.host ? ' (criou a sala)' : ''));
    li.classList.toggle('me', p.id === you);
    return li;
  }));
  const mine = host?.id === you;
  $('go').hidden = $('lobby-tracks').hidden = $('lobby-bots').hidden = !mine;
  const free = MAX_KARTS - players.length, n = Math.min(bots, free);
  $('bots').replaceChildren(...Array.from({ length: free + 1 }, (_, i) => new Option(i === 0 ? 'Nenhum, só jogadores' : i === free ? `${i}, completa as ${MAX_KARTS} vagas` : String(i), String(i), i === n, i === n)));
  $('wait').textContent = mine ? `Vão largar ${players.length + n} de ${MAX_KARTS} karts. Não precisa encher a sala.` : `Esperando ${host?.name ?? 'quem criou a sala'} começar.`;
}

// ---------- botões ----------
const click = (id: string, run: () => void) => $(id).addEventListener('click', () => { sound.unlock(); run(); });
click('solo', () => { save(); solo(); });
click('tests', () => { save(); solo(true); });
click('create', () => { save(); online('create'); });
$('join').addEventListener('submit', (e) => {
  e.preventDefault();
  sound.unlock();
  save();
  const code = $<HTMLInputElement>('code').value.trim().toUpperCase();
  if (code.length === 4) online('join', code);
  else status('O código da sala tem 4 letras.');
});
click('copy', () => {
  const url = new URL(location.href);
  url.search = `?sala=${lobby?.code ?? ''}`;
  navigator.clipboard.writeText(url.href).then(() => { $('copy').textContent = 'Link copiado'; }, () => { $('copy').textContent = url.href; });
  setTimeout(() => { $('copy').textContent = 'Copiar link de convite'; }, 2500);
});
$('bots').addEventListener('change', () => {
  const n = Number($<HTMLSelectElement>('bots').value);
  // Quem escolhe completar continua completando se alguém entrar ou sair.
  bots = n && n === MAX_KARTS - (lobby?.players.length ?? 1) ? MAX_KARTS : n;
  save();
  drawLobby();
});
click('go', () => net?.send({ t: 'start', level: pref.level, track: chosen, bots }));
click('leave', () => home());
click('resume', () => pause(false));
click('restart', () => solo(testing));
click('quit', () => home());
click('home', () => home());
click('again', () => { if (net) { attract(); drawLobby(); show('lobby'); } else solo(); });
const mute = () => { $('mute').textContent = sound.muted ? 'Som: desligado' : 'Som: ligado'; $('mute').setAttribute('aria-pressed', String(sound.muted)); };
click('mute', () => { sound.toggle(); mute(); $('mute').blur(); });
mute();
const CHANNEL_LABEL = { motor: 'Motor', efeitos: 'Efeitos', musica: 'Música', vozes: 'Vozes' };
const sliders = [...document.querySelectorAll('.volumes')].flatMap((box) => CHANNELS.map((ch) => {
  const label = document.createElement('label'), range = Object.assign(document.createElement('input'), { type: 'range', min: '0', max: '100', value: String(Math.round(sound.volume[ch] * 100)) });
  range.addEventListener('input', () => {
    sound.unlock();
    sound.setVolume(ch, Number(range.value) / 100);
    for (const s of sliders) if (s.ch === ch) s.range.value = range.value;
  });
  // Um toque para ouvir o volume escolhido; motor e música já se ouvem na corrida.
  range.addEventListener('change', () => { if (ch === 'efeitos') sound.beep(); if (ch === 'vozes') sound.sample(); });
  label.append(CHANNEL_LABEL[ch], range);
  box.append(label);
  return { ch, range };
}));
addEventListener('keydown', () => sound.unlock(), { once: true });

function pause(on: boolean): void {
  if (demo || !$('results').hidden) return;
  // Online a corrida continua: o menu só cobre a tela.
  paused = on && !race.online;
  $('restart').hidden = !!race.online;
  show(on ? 'pause' : null);
  if (on) $('resume').focus();
}
driving.on = () => !demo && ['menu', 'lobby', 'pause', 'results'].every((id) => $(id).hidden);
onPause.run = () => pause($('pause').hidden === true);
document.addEventListener('visibilitychange', () => { if (document.hidden && !demo && !race.online && race.me.finish === null) pause(true); });

// ---------- corrida ----------
function step(): void {
  const { world, me, online: net } = race;
  view.snapshot();
  if (!demo) readInput(me.input, pref.autogas);
  net?.before();
  if (net?.waiting) { hud.note('Esperando todos carregarem a pista', 10); hud.update(world, me); return; }
  test.step();
  world.step();
  net?.after();
  for (const e of world.events) {
    view.event(e);
    if (!demo) { sound.event(e, me, world.karts); announce(e.type, e.kart === me.id, e.value, e.item, e.kart); }
  }
  world.events.length = 0;
  if (demo) { if (world.ended) attract(); return; }

  const t = world.t;
  const count = Math.ceil(-t / 60);
  if (t <= 0 && count < race.count) {
    race.count = count;
    if (count <= 0) hud.big('JÁ!', 50);
    else if (count <= 3) { hud.big(String(count), 55); sound.beep(); }
  }
  const lap = lapOf(me, world.track);
  if (lap > race.lap && me.finish === null && !testing) {
    race.lap = lap;
    hud.note(lap === world.track.laps ? 'Última volta!' : `Volta ${lap}`, 110);
    sound.lap(lap === world.track.laps);
  }
  const against = me.speed > 2 && Math.cos(me.dir - world.track.at(me.track.i).heading) < -0.3;
  race.wrong = against ? race.wrong + 1 : 0;
  if (race.wrong > 50) hud.note('Você está na contramão', 20);
  hud.update(world, me);
  const threats = me.finish === null ? world.threats(me) : [];
  hud.danger(threats);
  // O alarme acelera conforme a distância diminui.
  const near = threats[0];
  if (!near) race.alarm = 0;
  else if (--race.alarm <= 0) { sound.alarm(near.kind, 1 - Math.min(1, near.gap / 1500)); race.alarm = Math.max(14, Math.min(48, near.gap / 22)); }
  if (me.finish !== null) {
    race.done++;
    if (race.done > 2.5 * FPS && race.done % 30 === 0) { results(); if ($('results').hidden) show('results'); }
  }
}

function announce(type: string, mine: boolean, value: number, item?: keyof typeof ITEM_LABEL, by = -1): void {
  const thief = race.world.karts[by]?.name;
  if (type === 'steal' && item) {
    if (mine) hud.note(`Você pegou ${ITEM_LABEL[item]} de ${race.world.karts[value]?.name ?? 'alguém'}`);
    else if (value === race.me.id) hud.note(`${thief} roubou seu item: ${ITEM_LABEL[item]}`);
    return;
  }
  if (!mine) { if (type === 'use' && (item === 'blue' || item === 'storm')) hud.note(`${ITEM_LABEL[item]} à solta!`); return; }
  if (type === 'finish') hud.big(`${race.me.place}º lugar`, 140);
  else if (type === 'stall') hud.note('Acelerou cedo demais');
  else if (type === 'boost' && value === 3) hud.note('Turbo máximo!', 50);
  else if (type === 'ink') hud.note('Tinta! Use um turbo para limpar', 110);
  else if (type === 'block') hud.note('Bloqueou!', 50);
  else if (type === 'trick') hud.note('Manobra!', 40);
}

let last = performance.now(), owed = 0;
function frame(now: number): void {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  // Enquanto a placa prepara a pista, a última imagem fica na tela e a corrida espera.
  if (!view.pronto) { if (!demo) hud.note('Preparando a pista…', 20); requestAnimationFrame(frame); return; }
  $('loading').hidden = true;
  if (!paused) {
    owed += dt * FPS;
    for (; owed >= 1; owed--) step();
  }
  view.render(paused ? 1 : owed, paused ? 0 : dt);
  race.online?.drawn();
  if (!demo) sound.update(race.me, race.world, paused);
  requestAnimationFrame(frame);
}

attract();
show('menu');
const invite = new URLSearchParams(location.search).get('sala');
if (invite) { $<HTMLInputElement>('code').value = invite.slice(0, 4).toUpperCase(); status('Você foi convidado. Escolha nome e piloto e clique em Entrar.'); }
requestAnimationFrame(frame);

declare global { interface Window { __kart: unknown } }
window.__kart = { get race() { return race; }, get demo() { return demo; }, view, step, sound };
