// Joga no Chrome de verdade: dirige pelo teclado, termina uma corrida e corre online com dois navegadores.
// Uso: npm run build && npm run e2e. As capturas ficam em tests/e2e/out/.
import assert from 'node:assert/strict';
import { ITEMS } from '../../src/sim/items.ts';
import { info, launch, open, OUT, serve, URL_SITE } from './lib.mjs';

const say = (s) => console.log(s);
const shot = (page, n) => page.screenshot({ path: `${OUT}${n}.png` });
const until = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 50 });

/** Piloto automático que aperta as teclas do jogo: segue o meio da pista, derrapa nas curvas e usa itens. */
const autopilot = (page, on = true, lane = 0) => page.evaluate(([on, lane]) => {
  clearInterval(window.__pilot);
  const held = new Set();
  const key = (code, want) => {
    if (want === held.has(code)) return;
    held[want ? 'add' : 'delete'](code);
    dispatchEvent(new KeyboardEvent(want ? 'keydown' : 'keyup', { code }));
  };
  if (!on) { for (const c of ['KeyW', 'KeyA', 'KeyD', 'Space', 'KeyE']) dispatchEvent(new KeyboardEvent('keyup', { code: c })); return; }
  let n = 0;
  window.__seen = {};
  window.__pilot = setInterval(() => {
    const { world, me } = window.__kart.race;
    if (me.finish !== null) { clearInterval(window.__pilot); for (const c of [...held]) key(c, false); return; }
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const aim = (far) => { const p = world.track.ahead(me.track.s, far, 0, me.track.b || lane); return wrap(Math.atan2(p.x - me.x, p.z - me.z) - me.yaw); };
    const e = aim(260), far = aim(620);
    n++;
    if (!window.__seen.turbo && me.boost > 0 && world.t > 300) window.__seen.turbo = true;
    if (me.drift) window.__seen.drift = true;
    if (me.stop > 0) window.__seen.hit = true;
    if (me.glide) window.__seen.voo = true;
    if (me.wet) window.__seen.agua = true;
    if (me.track.b) window.__seen[`caminho${me.track.b}`] = true;
    key('KeyW', world.t > -120);
    const drifting = held.has('Space');
    const curve = Math.abs(far) > 0.5 && Math.sign(far) === Math.sign(e) && me.speed > 5.5;
    key('Space', drifting ? me.drift === 0 ? curve : !(Math.abs(far) < 0.12 || Math.sign(far) !== me.drift) : curve && n % 4 === 0);
    key('KeyA', e > 0.06);
    key('KeyD', e < -0.06);
    key('KeyE', !!me.slots[0] && me.slots[0].roll === 0 && n % 60 === 0);
  }, 33);
}, [on, lane]);
/** Do menu à corrida sozinho, na pista de número `n`. */
const corre = async (page, n = 1) => { await page.click('#solo'); await page.click(`#prep-tracks .track:nth-of-type(${n})`); await page.click('#race'); };
const table = (page) => page.$$eval('#table li', (l) => l.map((x) => x.textContent));
const names = (rows) => rows.map((r) => r.replace(/\d+:\d+.*$|correndo$|não chegou$/, ''));

async function controls(browser) {
  const { page, errors } = await open(browser);
  await shot(page, 'menu');
  await page.fill('#name', 'Teste');
  await corre(page);
  await until(page, () => window.__kart.race.world.t >= -115 && !window.__kart.demo);
  await page.keyboard.down('KeyW');
  await until(page, () => window.__kart.race.world.t > 3);
  const go = await info(page);
  assert.ok(go.boost > 0 && go.speed > 2, 'largada com impulso');
  await shot(page, 'largada');
  // Derrapagem com teclas reais, longe dos outros.
  const place = (s, d = 0, speed = 7.5) => page.evaluate(([s, d, speed]) => {
    const { me: k, world: w } = window.__kart.race, p = w.track.place(s * w.track.length, d);
    Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed, prog: s * w.track.length, stop: 0, safe: 600, drift: 0, charge: 0, boost: 0, respawn: 0 });
    w.track.project(p.x, p.z, p.i, k.track);
  }, [s, d, speed]);
  await place(0.74, -185);
  await page.keyboard.down('KeyA'); await page.keyboard.down('Space');
  await until(page, () => window.__kart.race.me.drift === 1);
  await until(page, () => window.__kart.race.me.charge > 256 || window.__kart.race.me.drift === 0);
  assert.equal((await info(page)).drift, 1, 'a derrapagem se mantém até o turbo');
  await page.keyboard.up('Space'); await page.keyboard.up('KeyA');
  await until(page, () => window.__kart.race.me.boost > 0 && window.__kart.race.me.drift === 0, null, 1000);
  // A captura demora e deixaria o kart sair da pista: fica em uma segunda derrapagem.
  await place(0.74, -185);
  await page.keyboard.down('KeyA'); await page.keyboard.down('Space');
  await until(page, () => window.__kart.race.me.drift === 1);
  await shot(page, 'derrapagem');
  await page.keyboard.up('Space'); await page.keyboard.up('KeyA');
  // Item segurado vira escudo e é lançado ao soltar.
  await place(0.02);
  await page.evaluate(() => { window.__kart.race.me.slots[0] = { item: 'banana', n: 1, roll: 0 }; });
  await page.keyboard.down('KeyE');
  await until(page, () => window.__kart.race.me.held === 'banana', null, 2000);
  await shot(page, 'escudo');
  await page.keyboard.up('KeyE');
  await until(page, () => window.__kart.race.me.held === null, null, 2000);
  // Enter solta o poder mesmo com foco no botão de som, e não o aciona.
  const arma = (item) => page.evaluate((item) => { window.__kart.race.me.slots[0] = { item, n: 1, roll: 0 }; }, item);
  const som = await page.textContent('#mute');
  await arma('turbo');
  await page.focus('#mute');
  await page.keyboard.press('Enter');
  await until(page, () => window.__kart.race.me.slots[0] === null, null, 2000);
  assert.equal(await page.textContent('#mute'), som, 'Enter não muda o som');
  // R joga a banana para a frente, e quem jogou não é atingido.
  await place(0.02);
  await until(page, () => !window.__kart.race.me.itemHeld);
  await arma('banana');
  await page.keyboard.press('KeyR');
  const frente = await until(page, () => { const { me: k, world: w } = window.__kart.race, e = w.things.find((e) => e.kind === 'banana' && e.owner === k.id && e.left); return e && (e.x - k.x) * Math.sin(k.yaw) + (e.z - k.z) * Math.cos(k.yaw); }, null, 2000);
  assert.ok(await frente.jsonValue() > 400, 'a banana cai à frente');
  // Troca a tecla do poder na pausa, pelo teclado.
  await page.keyboard.press('Escape');
  await page.click('#pause summary');
  await page.click('#pause [data-key=item0]');
  await page.keyboard.press('ShiftLeft');
  assert.match(await page.textContent('#pause .controls p'), /navegador/);
  await page.keyboard.press('KeyK');
  assert.equal(await page.textContent('#pause [data-key=item0]'), 'K');
  await shot(page, 'controles');
  await page.focus('#resume');
  await page.keyboard.press('Enter');
  await until(page, () => document.getElementById('pause').hidden);
  await arma('turbo');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  assert.ok(await page.evaluate(() => window.__kart.race.me.slots[0]), 'Enter não solta mais');
  await page.keyboard.press('KeyK');
  await until(page, () => window.__kart.race.me.slots[0] === null, null, 2000);
  // Queda da ponte e volta à pista.
  const fall = await page.evaluate(() => { const t = window.__kart.race.world.track, i = t.samples.findIndex((s) => s.fall) + 6; return [i / t.samples.length, t.at(i).w / 2 + 40]; });
  await place(...fall, 1);
  await until(page, () => window.__kart.race.me.respawn > 0, null, 5000);
  await until(page, () => { const k = window.__kart.race.me; return k.respawn === 0 && k.grounded && Math.abs(k.track.d) < k.track.w / 2; }, null, 8000);
  // Pausa para o tempo; continuar retoma.
  await page.keyboard.press('Escape');
  const a = (await info(page)).t; await page.waitForTimeout(400);
  assert.equal((await info(page)).t, a, 'pausa para a corrida');
  await page.click('#resume');
  await until(page, (t) => window.__kart.race.world.t > t + 10, a);
  assert.deepEqual(errors, []);
  await page.close();
  say('ok controles: largada com impulso, derrapagem, escudo, queda, pausa');
}

/** Aviso de perseguição, planta e bola de fogo, com capturas. */
async function items(browser) {
  const { page, errors } = await open(browser);
  await page.click('#menu details:last-of-type summary');
  await shot(page, 'menu-itens');
  assert.equal(await page.locator('#items li').count(), ITEMS.length);
  await page.click('#menu details:has(.volumes) summary');
  await page.locator('#menu .volumes input').first().fill('30');
  assert.equal(await page.locator('#pause .volumes input').first().inputValue(), '30');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kart.volume')).motor), 0.3);
  await shot(page, 'volume');
  await corre(page);
  await until(page, () => window.__kart.race.world.t > 3);
  const setup = (s, item) => page.evaluate(([s, item]) => {
    const { me, world: w } = window.__kart.race, L = w.track.length;
    w.things = [];
    const put = (k, at, d, speed) => {
      const p = w.track.place(at, d);
      Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed, prog: at, stop: 0, safe: 0, boost: 0, respawn: 0, slots: [null, null], held: null, star: 0, plant: 0, fire: 0 });
      w.track.project(p.x, p.z, p.i, k.track);
    };
    w.karts.forEach((k, i) => { if (k !== me) put(k, s * L + (i < 2 ? 90 + i * 120 : -900 - i * 60), i < 2 ? i * 50 - 10 : 0, 0); });
    put(me, s * L, 0, 0);
    if (item) me.slots[0] = { item, n: 1, roll: 0 };
  }, [s, item]);
  const chase = (kind) => page.evaluate((kind) => {
    const { me, world: w } = window.__kart.race, p = w.track.place(me.track.s - 1100, 60);
    w.things.push({ id: 999, kind, owner: 5, x: p.x, y: p.y, z: p.z, dir: p.heading, speed: 15, age: 0, bounces: 0, target: me.id, track: { ...me.track, i: p.i, s: me.track.s - 1100, d: 60, y: p.y } });
  }, kind);
  await setup(0.02, null);
  await chase('hunter');
  await page.waitForSelector('.alert');
  assert.equal(await page.textContent('.alert b'), 'Casco vermelho atrás!');
  await page.waitForTimeout(450);
  await shot(page, 'aviso-vermelho');
  await until(page, () => window.__kart.race.me.stop > 0, null, 5000);
  await until(page, () => !document.querySelector('.alert'), null, 2000);
  await setup(0.02, 'plant');
  await page.keyboard.press('KeyE');
  // Confere antes da foto: com o computador ocupado ela demora, e o kart mordido já voltou a andar.
  await until(page, () => window.__kart.race.me.plant > 0 && window.__kart.race.world.karts[0].stop > 0, null, 5000);
  await shot(page, 'planta');
  await setup(0.02, 'fire');
  // Toca até sair o segundo tiro: se a página engasga, toques seguidos viram um só.
  const shots = () => page.evaluate(() => window.__kart.race.me.shots);
  for (let i = 0; i < 30 && !((await shots()) > 0 && (await shots()) < 9); i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(90); }
  const left = await shots();
  assert.ok(left > 0 && left < 9, `atirou mais de uma vez: restam ${left}`);
  await shot(page, 'fogo');
  await setup(0.02, 'disc');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(60);
  await shot(page, 'casco-verde');
  // Casco azul: o jogador precisa ser o primeiro.
  await page.evaluate(() => { const { me, world: w } = window.__kart.race; for (const k of w.karts) if (k !== me) k.prog -= 9000; });
  await chase('blue');
  await page.waitForSelector('.alert');
  await page.waitForTimeout(700);
  await shot(page, 'aviso-azul');
  assert.deepEqual(errors, []);
  await page.close();
  say('ok itens: aviso vermelho e azul, planta, bola de fogo');
}

/** Modo de testes: recebe cada poder pelo painel, usa com a tecla e confere que aconteceu algo. */
async function testes(browser) {
  const { page, errors } = await open(browser);
  await page.click('#tests');
  await until(page, () => !window.__kart.demo && window.__kart.race.world.t > 3);
  await page.evaluate(() => {
    window.__log = [];
    const { view } = window.__kart, old = view.event.bind(view);
    view.event = (e) => { if (e.kart === window.__kart.race.me.id) window.__log.push(e.type + ':' + (e.item ?? e.hit ?? '')); old(e); };
  });
  const list = page.locator('#test-items button'), total = await list.count();
  assert.equal(total, ITEMS.length);
  for (let i = 0; i < total; i++) {
    await page.evaluate(() => { window.__log.length = 0; });
    await list.nth(i).click();
    await until(page, (item) => window.__kart.race.me.slots[0]?.item === item, ITEMS[i], 3000);
    await page.waitForTimeout(120);
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(260);
    await shot(page, `poder-${ITEMS[i]}`);
    await page.keyboard.up('KeyE');
    await until(page, () => window.__log.some((e) => /use|throw|bite|deploy/.test(e)), null, 3000);
  }
  // Repetir devolve o último poder.
  await list.nth(ITEMS.indexOf('turbo')).click();
  await page.keyboard.press('KeyE');
  await until(page, () => window.__log.includes('use:turbo'));
  await until(page, () => window.__kart.race.me.slots[0]?.item === 'turbo', null, 4000);
  // Receber: o aviso aparece e o golpe chega.
  await page.locator('#test-in button').nth(0).click();
  await page.waitForTimeout(900);
  await shot(page, 'tinta');
  assert.ok(await page.isVisible('#ink'), 'tinta na tela');
  await page.keyboard.press('KeyE');
  await until(page, () => document.getElementById('ink').hidden, null, 3000);
  for (const kind of ['hunter', 'blue']) {
    await page.evaluate(() => {
      const { me: k, world: w } = window.__kart.race, p = w.track.place(0.03 * w.track.length, 0);
      window.__log.length = 0;
      Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed: 0, boost: 0, prog: 0.03 * w.track.length, star: 0, safe: 0 });
      w.track.project(p.x, p.z, p.i, k.track);
    });
    await page.locator('#test-in button').nth(kind === 'blue' ? 2 : 1).click();
    await page.waitForSelector('.alert');
    await until(page, () => window.__log.some((e) => e.startsWith('hit')), null, 9000);
    await until(page, () => window.__kart.race.me.safe === 0, null, 6000);
  }
  await page.keyboard.press('KeyT');
  assert.equal(await page.isVisible('#test-body'), false);
  await page.keyboard.press('KeyT');
  await page.selectOption('#test-rivals', 'correndo');
  await until(page, () => window.__kart.race.world.karts[0].speed > 3);
  await shot(page, 'testes-correndo');
  assert.deepEqual(errors, []);
  await page.close();
  say(`ok modo de testes: ${total} poderes entregues e usados, repetir, receber, recolher`);
}

async function solo(browser) {
  const { page, errors } = await open(browser);
  await corre(page);
  await autopilot(page);
  await page.waitForTimeout(25000);
  await shot(page, 'corrida');
  await until(page, () => window.__kart.race.me.finish !== null, null, 240000);
  await page.waitForSelector('#results:not([hidden])', { timeout: 8000 });
  await until(page, () => window.__kart.race.world.ended, null, 60000);
  await page.waitForTimeout(700);
  await shot(page, 'resultado');
  const rows = await table(page), i = await info(page), seen = await page.evaluate(() => window.__seen);
  assert.equal(rows.length, 12);
  assert.deepEqual(errors, []);
  await page.close();
  say(`ok corrida inteira: ${i.place}º em ${(i.finish / 60).toFixed(1)} s ${JSON.stringify(seen)}`);
}

/** A pista grande do começo ao fim pelo caminho estreito, com uma captura de cada trecho. */
async function canion(browser) {
  const { page, errors } = await open(browser);
  await corre(page, 2);
  assert.equal(await page.evaluate(() => window.__kart.race.world.track.name), 'Cânion das Cachoeiras');
  await autopilot(page, true, 1);
  const when = async (name, fn) => { await until(page, fn, null, 90000); await page.waitForTimeout(500); await shot(page, `canion-${name}`); };
  await when('largada', () => window.__kart.race.world.t > 60);
  await when('estreito', () => window.__kart.race.me.track.b === 1);
  await when('ponte', () => window.__kart.race.world.track.at(window.__kart.race.me.track.i).deck);
  await until(page, () => window.__kart.race.me.glide, null, 90000);
  // A manobra acaba no ar: braços de volta ao volante antes do pouso.
  await page.evaluate(() => { for (const type of ['keyup', 'keydown']) dispatchEvent(new KeyboardEvent(type, { code: 'Space' })); });
  await until(page, () => { const { me } = window.__kart.race; return me.launched && me.trick; }, null, 1000);
  await shot(page, 'manobra-asa');
  await until(page, () => { const { race: { me }, view } = window.__kart; return me.launched && me.trick && view.karts[me.id].arms.gesto === null; }, null, 2500);
  await shot(page, 'canion-voo');
  await when('lago', () => window.__kart.race.me.wet && window.__kart.race.me.grounded);
  await when('saida', () => !window.__kart.race.me.wet);
  await until(page, () => window.__kart.race.me.finish !== null, null, 260000);
  await page.waitForSelector('#results:not([hidden])', { timeout: 8000 });
  const i = await info(page), seen = await page.evaluate(() => window.__seen);
  for (const s of ['voo', 'agua', 'caminho1']) assert.ok(seen[s], s);
  assert.deepEqual(errors, []);
  await page.close();
  say(`ok cânion inteiro: ${i.place}º em ${(i.finish / 60).toFixed(1)} s ${JSON.stringify(seen)}`);
}

/** Pista com perigos: corrida inteira, passando por cada trecho, e um golpe de propósito. */
const perigosa = (n, nome, golpe) => async (browser) => {
  const { page, errors } = await open(browser), id = golpe === 'crush' ? 'ruinas' : 'fogo';
  await corre(page, n);
  assert.equal(await page.evaluate(() => window.__kart.race.world.track.name), nome);
  await page.evaluate(() => { window.__golpes = {}; const { view } = window.__kart, old = view.event.bind(view); view.event = (e) => { if (e.type === 'hit' && e.value === -1 || ['slam', 'erupt', 'impact', 'lift'].includes(e.type)) window.__golpes[e.hit ?? e.type] = (window.__golpes[e.hit ?? e.type] ?? 0) + 1; old(e); }; });
  await autopilot(page, true);
  await until(page, () => window.__kart.race.me.glide, null, 120000);
  await shot(page, `${id}-voo`);
  await until(page, () => window.__kart.race.me.prog > window.__kart.race.world.track.length, null, 120000);
  await shot(page, `${id}-volta`);
  await until(page, () => window.__kart.race.me.finish !== null, null, 300000);
  await page.waitForSelector('#results:not([hidden])', { timeout: 8000 });
  const i = await info(page), g = await page.evaluate(() => window.__golpes);
  // Nova corrida: parado debaixo do perigo, o golpe vem e o kart volta a andar.
  await page.click('#again');
  // No quadro 160 a prensa está no alto: posto ali com ela no chão, o kart seria empurrado para fora.
  await until(page, () => window.__kart.race.world.t > 160);
  await autopilot(page, false);
  await page.evaluate((tipo) => {
    const { me: k, world: w } = window.__kart.race, h = w.track.hazards.find((o) => o.kind === tipo && !o.b), q = w.track.place(h.s, h.d);
    Object.assign(k, { x: q.x, y: q.y, z: q.z, yaw: q.heading, dir: q.heading, speed: 0, stop: 0, safe: 0 });
    w.track.project(q.x, q.z, q.i, k.track);
  }, golpe === 'crush' ? 'press' : 'geyser');
  await until(page, () => window.__kart.race.me.stop > 20, null, 12000);
  await shot(page, `${id}-golpe`);
  await page.keyboard.down('KeyW');
  const de = await page.evaluate(() => window.__kart.race.me.prog);
  await until(page, (de) => window.__kart.race.me.prog > de + 300, de, 12000);
  assert.deepEqual(errors, []);
  await page.close();
  say(`ok ${nome}: ${i.place}º em ${(i.finish / 60).toFixed(1)} s, eventos ${JSON.stringify(g)}`);
};
const fogo = perigosa(3, 'Vulcão Fornalha', 'fire'), ruinas = perigosa(4, 'Ruínas dos Colossos', 'crush');

/** Ilhas do Vento: as duas voltas inteiras, com voos, argolas e molas. */
async function ilhas(browser) {
  const { page, errors } = await open(browser);
  await corre(page, 5);
  assert.equal(await page.evaluate(() => window.__kart.race.world.track.name), 'Ilhas do Vento');
  await page.evaluate(() => { window.__voos = 0; let voava = false; setInterval(() => { const g = window.__kart.race.me.glide; if (g && !voava) window.__voos++; voava = g; }, 40); });
  await autopilot(page, true);
  await until(page, () => window.__kart.race.me.glide, null, 120000);
  await shot(page, 'ilhas-voo');
  await until(page, () => window.__kart.race.me.prog > window.__kart.race.world.track.length, null, 240000);
  await shot(page, 'ilhas-volta');
  await until(page, () => window.__kart.race.me.finish !== null, null, 300000);
  await page.waitForSelector('#results:not([hidden])', { timeout: 8000 });
  const i = await info(page), voos = await page.evaluate(() => window.__voos);
  assert.ok(voos >= 6, `poucos voos: ${voos}`);
  assert.deepEqual(errors, []);
  await page.close();
  say(`ok Ilhas do Vento: ${i.place}º em ${(i.finish / 60).toFixed(1)} s, ${voos} voos`);
}

const salaEm = (n, nome) => async (browser) => {
  const a = await open(browser);
  // O segundo jogador fica a 120 ms de ida e 120 ms de volta, como quem joga longe do servidor.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const bp = await ctx.newPage(), errors = [];
  bp.on('pageerror', (e) => errors.push(String(e)));
  await bp.routeWebSocket(/:8787/, (ws) => {
    const srv = ws.connectToServer();
    ws.onMessage((m) => setTimeout(() => srv.send(m), 120));
    srv.onMessage((m) => setTimeout(() => ws.send(m), 120));
  });
  await a.page.fill('#name', 'Ana');
  await a.page.click('#create');
  await a.page.waitForSelector('#lobby:not([hidden])');
  const code = await a.page.textContent('#room');
  await bp.goto(`${URL_SITE}?sala=${code}`);
  await bp.waitForFunction(() => window.__kart);
  await bp.fill('#name', 'Beto');
  await bp.click('#join button');
  await bp.waitForSelector('#lobby:not([hidden])');
  await until(a.page, () => document.querySelectorAll('#players li:not(.vaga)').length === 2);
  assert.equal(await bp.isVisible('#go'), false, 'só quem criou começa');
  await a.page.click(`#lobby-tracks .track:nth-of-type(${n})`);
  for (const id of ['#lobby-tracks .tracks', '#lobby-lider']) assert.equal(await bp.isVisible(id), false, 'só quem criou escolhe a pista e os adversários');
  await until(bp, (nome) => document.querySelector('#lobby-tracks .mapa b').textContent === nome && document.querySelector('#lobby-tracks .mapa img').naturalWidth > 0, nome);
  // O convidado troca de kart na sala e a Ana vê.
  await bp.click('#rodas .peca:nth-of-type(4)');
  await until(a.page, () => [...document.querySelectorAll('#players li')].some((l) => l.textContent.includes('Beto') && l.textContent.includes('Trator')));
  await bp.click('#asa .peca:nth-of-type(3)');
  await bp.waitForTimeout(600);
  await shot(bp, 'sala-convidado');
  await shot(a.page, 'sala');
  // Anota quando o primeiro adversário anda, pelo relógio de cada tela.
  for (const p of [a.page, bp]) await p.evaluate(() => {
    const { view } = window.__kart, old = view.snapshot.bind(view);
    view.snapshot = () => { old(); const r = window.__kart.race; if (!window.__kart.demo && window.__largou === undefined && r.world.karts.some((k) => k !== r.me && k.speed > 0.05)) window.__largou = r.world.t; };
  });
  await a.page.click('#go');
  for (const p of [a.page, bp]) { await until(p, () => !window.__kart.demo); await autopilot(p); }
  // Nome em cima dos outros jogadores, e só deles; a montagem do Beto vale na tela da Ana.
  for (const [p, outro] of [[a.page, 'Beto'], [bp, 'Ana']]) assert.deepEqual(await p.evaluate(() => [...window.__kart.view.placas.keys()].map((i) => window.__kart.race.world.karts[i].name)), [outro]);
  assert.equal(await a.page.evaluate(() => window.__kart.race.world.karts.find((k) => k.name === 'Beto').parts[1]), 3);
  for (const p of [a.page, bp]) {
    await until(p, () => window.__largou !== undefined);
    const t = await p.evaluate(() => window.__largou);
    assert.ok(t >= 0 && t < 40, `adversários andam no quadro ${t}`);
  }
  // Os perigos dependem do relógio da corrida: as duas telas precisam marcar o mesmo quadro.
  await until(a.page, () => window.__kart.race.world.t > 400);
  const relogio = () => { const { t } = window.__kart.race.world; return t - Date.now() * 0.06; };
  const difs = [];
  for (let i = 0; i < 9; i++) { const [x, y] = await Promise.all([a.page.evaluate(relogio), bp.evaluate(relogio)]); difs.push(Math.abs(x - y)); await a.page.waitForTimeout(150); }
  const dif = difs.sort((x, y) => x - y)[4];
  // Cada tela se atrasa pelo caminho do servidor até ela: aqui, 7 quadros a mais para o Beto. Quem tem rede parecida vê igual.
  assert.ok(dif < 11, `relógios a ${dif.toFixed(1)} quadros`);
  say(`relógios online a ${dif.toFixed(1)} quadros`);
  // As gravações decodificam no navegador e as falas saem na corrida.
  await a.page.evaluate(async () => {
    const { rec } = window.__kart.sound;
    await rec.ready;
    window.__sons = new Set();
    const play = rec.play.bind(rec);
    rec.play = (...x) => { const ok = play(...x); if (ok) window.__sons.add(x[0]); return ok; };
  });
  // Anota, na tela do Beto, os gestos e os itens na mão dos outros pilotos.
  await bp.evaluate(() => {
    const { view, race } = window.__kart;
    window.__gestos = new Set();
    view.karts.forEach((m, i) => {
      if (i === race.me.id) return;
      const faz = m.arms.faz.bind(m.arms);
      m.arms.faz = (g) => { window.__gestos.add(g); faz(g); };
    });
    window.__naMao = 0;
    window.__asas = window.__helices = 0;
    setInterval(() => {
      window.__asas = Math.max(window.__asas, view.karts.filter((m, i) => i !== race.me.id && m.glider.visible).length);
      window.__helices = Math.max(window.__helices, view.karts.filter((m, i) => i !== race.me.id && m.prop.visible).length); window.__naMao = Math.max(window.__naMao, view.karts.filter((m, i) => i !== race.me.id && m.arms.palma.children.length).length); }, 100);
  });
  // Compara onde cada um se vê com onde o outro o vê.
  const gaps = [];
  for (let n = 0; n < 20; n++) {
    await a.page.waitForTimeout(2000);
    if (n === 8) await Promise.all([shot(a.page, 'online-ana'), shot(bp, 'online-beto')]);
    const pos = (p) => p.evaluate(() => window.__kart.race.world.karts.map((k) => ({ name: k.name, x: k.x, z: k.z })));
    const [x, y] = await Promise.all([pos(a.page), pos(bp)]);
    for (const n of ['Ana', 'Beto']) { const [p, q] = [x, y].map((l) => l.find((k) => k.name === n)); gaps.push(Math.hypot(p.x - q.x, p.z - q.z)); }
  }
  gaps.sort((p, q) => p - q);
  // Inclui a diferença entre as duas leituras do teste, de alguns quadros.
  assert.ok(gaps[gaps.length >> 1] < 80, `outro jogador fora do lugar: ${gaps[gaps.length >> 1].toFixed(0)}`);
  for (const p of [a.page, bp]) await until(p, () => window.__kart.race.world.ended && !document.getElementById('results').hidden, null, 260000);
  const [ra, rb] = [await table(a.page), await table(bp)];
  // Quais falas saem depende da sorte da corrida; três diferentes já mostram que as vozes tocam.
  const sons = await a.page.evaluate(() => [...window.__sons]);
  assert.ok(sons.filter((s) => s.startsWith('voz')).length >= 3, `falas na corrida: ${sons}`);
  const visto = await bp.evaluate(() => ({ gestos: [...window.__gestos].sort(), naMao: window.__naMao, asas: window.__asas, helices: window.__helices, pista: window.__kart.race.world.track.name }));
  assert.equal(visto.pista, nome, 'todos correm na pista escolhida');
  assert.ok(visto.asas > 2 && (n !== 2 || visto.helices > 2), `asa e hélice dos outros: ${visto.asas}, ${visto.helices}`);
  assert.ok(visto.naMao > 0, 'o item aparece na mão dos outros');
  for (const g of ['ativa', 'festeja', 'lanca', 'lancaTras']) assert.ok(visto.gestos.includes(g), `gesto dos outros: ${g}`);
  await shot(a.page, 'online-resultado');
  assert.equal((await a.page.evaluate(() => window.__kart.race.world.karts.filter((k) => k.finish === null).length)), 0, 'todos chegam');
  assert.deepEqual(ra, rb, 'os dois veem a mesma classificação');
  assert.ok(names(ra).some((r) => r.includes('Ana')) && names(ra).some((r) => r.includes('Beto')));
  // Segunda corrida na mesma sala; um sai no meio e o computador assume.
  await a.page.click('#again');
  await a.page.selectOption('#bots', '0');
  await shot(a.page, 'sala-sem-computador');
  await a.page.click('#go');
  await until(bp, () => window.__kart.race.world.t < 0 && !window.__kart.demo);
  await until(a.page, () => window.__kart.race.world.t > 60);
  assert.equal(await a.page.evaluate(() => window.__kart.race.world.karts.length), 2, 'só os dois jogadores');
  await shot(a.page, 'online-so-jogadores');
  const before = await a.page.evaluate(() => window.__kart.race.world.karts.find((k) => k.name === 'Beto').prog);
  await ctx.close();
  await until(a.page, (b) => window.__kart.race.world.karts.find((k) => k.name.startsWith('Beto')).prog > b + 1500, before, 20000);
  assert.deepEqual([...a.errors, ...errors], []);
  await a.page.close();
  say(`ok online: mesma classificação nos dois; diferença de posição mediana ${gaps[gaps.length >> 1].toFixed(0)} un, maior ${gaps.at(-1).toFixed(0)} un`);
  say(`${nome}: ${ra.join(' | ')}`);
};
const online = salaEm(2, 'Cânion das Cachoeiras'), onlineIlhas = salaEm(5, 'Ilhas do Vento'), sala = salaEm(4, 'Ruínas dos Colossos');

/** Mensagens ruins não derrubam o servidor; servidor dormindo avisa e tenta de novo. */
async function server(browser) {
  const bad = new WebSocket('ws://localhost:8787');
  await new Promise((r) => { bad.onopen = r; });
  for (const m of ['{', 'null', '[]', '7', '{"t":"join"}', '{"t":"join","v":1,"code":{"a":1}}', '{"t":"start","level":"x"}', new Uint8Array(3), new Uint8Array(18).fill(255)]) bad.send(m);
  for (let i = 0; i < 500; i++) bad.send('{"t":"create","v":1}');
  bad.send('x'.repeat(5000));
  await new Promise((r) => { bad.onclose = r; });
  const ctx = await browser.newContext(), page = await ctx.newPage();
  // A primeira tentativa falha, como com o servidor dormindo.
  await page.addInitScript(() => {
    const W = window.WebSocket; let n = 0;
    window.WebSocket = class extends W { constructor(u) { super(n++ ? u : 'ws://localhost:1'); } };
  });
  await page.goto(URL_SITE);
  await page.click('#create');
  await until(page, () => document.getElementById('status').textContent.includes('acordando'));
  await page.waitForSelector('#lobby:not([hidden])', { timeout: 15000 });
  await page.click('#leave');
  await page.fill('#code', 'zzzz'); await page.click('#join button');
  await until(page, () => document.getElementById('status').textContent.includes('Não existe sala'));
  await ctx.close();
  say('ok servidor: resiste a mensagens ruins; aviso de servidor dormindo; código inexistente');
}

const stop = await serve();
const browser = await launch();
try {
  const jobs = { controls, testes, items, solo, canion, fogo, ruinas, ilhas, online, onlineIlhas, sala, server };
  // Os controles dependem do tempo das teclas: rodam sozinhos, antes dos outros.
  // Sem argumento, joga o resto ao mesmo tempo; com argumentos, só os roteiros pedidos.
  const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(jobs);
  const all = (list) => Promise.allSettled(list.map((n) => jobs[n](browser)));
  const done = [...await all(names.filter((n) => n === 'controls')), ...await all(names.filter((n) => n !== 'controls'))];
  for (const d of done) if (d.status === 'rejected') { console.error(d.reason); process.exitCode = 1; }
} finally {
  await browser.close();
  stop();
}
