import { expect, it } from 'vitest';
import { ACTIONS, assign, assignPad, defaults, parse, refused } from '../../src/ui/teclas.ts';

it('Enter e E soltam o poder por padrão', () => { expect(defaults().keys.item).toEqual(['Enter', 'KeyE']); });
it('tecla já usada troca de lugar', () => {
  const c = defaults();
  expect(assign(c, 'item', 0, 'Space')).toBe(true);
  expect(c.keys.item).toEqual(['Space', 'KeyE']);
  expect(c.keys.drift).toEqual(['Enter', '']);
});
it('nenhuma ação fica sem tecla nem duas com a mesma, em qualquer sequência', () => {
  const c = defaults(), codes = ['Space', 'KeyQ', 'KeyW', 'Enter', 'KeyP', 'ArrowUp', 'KeyE', 'KeyS'];
  for (let i = 0; i < 400; i++) {
    assign(c, ACTIONS[(i * 5) % ACTIONS.length]!, ((i >> 1) % 2) as 0 | 1, codes[(i * 3 + (i >> 3)) % codes.length]!);
    const all = ACTIONS.flatMap((a) => c.keys[a]).filter(Boolean);
    expect(new Set(all).size).toBe(all.length);
    for (const a of ACTIONS) expect(c.keys[a].some(Boolean), `${i} ${a}`).toBe(true);
  }
  expect(parse(JSON.stringify(c))).toEqual(c);
});
it.each(['ControlLeft', 'ShiftRight', 'AltLeft', 'MetaLeft', 'Tab', 'Escape', 'F5', ''])('recusa %s', (code) => {
  const c = defaults();
  expect(refused(code)).toBe(true);
  expect(assign(c, 'gas', 0, code)).toBe(false);
  expect(c).toEqual(defaults());
});
it('botão do gamepad sai da ação antiga sem deixá-la vazia', () => {
  const c = defaults();
  assignPad(c, 'item', 0);
  expect(c.pad.item).toEqual([0]);
  expect(c.pad.gas).toEqual([4, 6]);
});
it.each(['lixo', '{}', '{"keys":{"gas":["KeyW","KeyW"]}}', 'null'])('guardado inválido vira padrão: %s', (s) => { expect(parse(s)).toEqual(defaults()); });

it('quem já tinha escolhido as teclas as mantém, e a ação nova entra numa tecla livre', () => {
  const old = defaults();
  old.keys.item = ['KeyK', 'KeyR'];
  const raw = JSON.parse(JSON.stringify(old)) as { keys: Record<string, unknown>; pad: Record<string, unknown> };
  delete raw.keys.ahead; delete raw.pad.ahead;
  const c = parse(JSON.stringify(raw));
  expect(c.keys.item).toEqual(['KeyK', 'KeyR']);
  expect(c.keys.ahead[0]).toBe('KeyF');
});
