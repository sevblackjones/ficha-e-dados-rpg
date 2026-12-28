// Testes do dado: lógica pura (dice.js) + app simulado (DOM/localStorage
// falsos) cobrindo rolagem, bônus, contador de críticos/evento, histórico,
// persistência e importação. Rodar: node test-dice.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Dice = require('./dice.js');

// rng que força resultados naturais: para tirar `n` num d`sides`,
// devolve um valor no meio da faixa daquele resultado.
const rngFor = (...rolls) => {
  const queue = rolls.map(([n, sides]) => (n - 0.5) / sides);
  return () => {
    assert.ok(queue.length, 'rng chamado mais vezes que o esperado');
    return queue.shift();
  };
};

// ---------- lógica pura ----------
assert.strictEqual(Dice.rollDie(20, () => 0), 1);
assert.strictEqual(Dice.rollDie(20, () => 0.99999), 20);
assert.strictEqual(Dice.rollDie(100, () => 0.99999), 100);
assert.strictEqual(Dice.clampBonus(500), 99);
assert.strictEqual(Dice.clampBonus(-500), -99);
assert.strictEqual(Dice.clampBonus('3.9'), 3);
assert.strictEqual(Dice.formatFormula({ natural: 17, bonus: 3, total: 20 }), '17 + 3 = 20');
assert.strictEqual(Dice.formatFormula({ natural: 17, bonus: -2, total: 15 }), '17 − 2 = 15');
assert.strictEqual(Dice.formatFormula({ natural: 17, bonus: 0, total: 17 }), '17 = 17');
assert.throws(() => Dice.performRoll(Dice.blankDice(), 1), /Dado inválido/);
assert.throws(() => Dice.performRoll(Dice.blankDice(), 1000001), /Dado inválido/);
assert.throws(() => Dice.performRoll(Dice.blankDice(), 2.5), /Dado inválido/);
assert.strictEqual(Dice.rollDie(5, () => 0.99999), 5);
// limites da sequência padrão: 1d2 e 1d1.000.000 rolam sem criar nada
assert.strictEqual(Dice.SIDES_MIN, 2);
assert.strictEqual(Dice.SIDES_MAX, 1000000);
assert.strictEqual(Dice.CUSTOM_SIDES_MAX, 1000000, 'atalho salvo tem o mesmo teto');
assert.strictEqual(Dice.rollDie(2, () => 0), 1);
assert.strictEqual(Dice.rollDie(2, () => 0.99999), 2);
assert.strictEqual(Dice.rollDie(1000000, () => 0), 1);
assert.strictEqual(Dice.rollDie(1000000, () => 0.999999999), 1000000);
assert.strictEqual(Dice.validSides(2), true);
assert.strictEqual(Dice.validSides(1000000), true);
assert.strictEqual(Dice.validSides(1001), true, 'acima do teto antigo (1000) agora vale');
assert.strictEqual(Dice.validSides(1), false);
assert.strictEqual(Dice.validSides(1000001), false);
assert.strictEqual(Dice.formatNumber(1000000), '1.000.000');
assert.strictEqual(Dice.formatNumber(12345), '12.345');

// ---------- rolagem rápida (qualquer NdX sem salvar) ----------
// só os lados usa a Quantidade atual; NdX usa o N digitado; ponto de
// milhar brasileiro vale; espaços e D maiúsculo valem
{
  assert.deepStrictEqual(Dice.parseQuickRoll('12345', 3), { ok: true, qty: 3, sides: 12345, explicitQty: false });
  assert.deepStrictEqual(Dice.parseQuickRoll('5d12345', 3), { ok: true, qty: 5, sides: 12345, explicitQty: true });
  assert.deepStrictEqual(Dice.parseQuickRoll('d100', 2), { ok: true, qty: 2, sides: 100, explicitQty: false });
  assert.deepStrictEqual(Dice.parseQuickRoll('1.000.000', 1), { ok: true, qty: 1, sides: 1000000, explicitQty: false });
  assert.deepStrictEqual(Dice.parseQuickRoll('2d1.000.000', 1), { ok: true, qty: 2, sides: 1000000, explicitQty: true });
  assert.deepStrictEqual(Dice.parseQuickRoll(' 5 D 12345 ', 1), { ok: true, qty: 5, sides: 12345, explicitQty: true });
  assert.deepStrictEqual(Dice.parseQuickRoll('2', 1), { ok: true, qty: 1, sides: 2, explicitQty: false }, 'limite mínimo 1d2');
  assert.deepStrictEqual(Dice.parseQuickRoll('20d1000000', 1), { ok: true, qty: 20, sides: 1000000, explicitQty: true }, 'limite máximo 20d1000000');
  assert.deepStrictEqual(Dice.parseQuickRoll('1d20', 5), { ok: true, qty: 1, sides: 20, explicitQty: true });
  for (const bad of ['', ' ', '0', '1', '1000001', '1d1', '1d1000001', '0d20', '21d20',
    '2.5', '5d2.5', 'abc', '5x20', '5d', 'd', '-5d20', '5d-20', '5dd20', '1.00.000', null, undefined]) {
    const r = Dice.parseQuickRoll(bad, 1);
    assert.strictEqual(r.ok, false, 'inválido deveria recusar: ' + JSON.stringify(bad));
    assert.ok(r.error && r.error.length > 5, 'erro explicado pra: ' + JSON.stringify(bad));
  }
  assert.ok(Dice.parseQuickRoll('1000001', 1).error.includes('1.000.000'));
  assert.ok(Dice.parseQuickRoll('21d20', 1).error.includes('1 a 20'));
}
// rolar rápido (keepQty): sequência/bônus iguais, NÃO salva atalho, NÃO
// muda a Quantidade da ficha e máximo/mínimo fora do d20 não é crítico
{
  const d = Dice.blankDice(); d.bonus = 2; d.qty = 3; d.critCount = 4;
  const p = Dice.parseQuickRoll('5d12345', d.qty);
  const e = Dice.performRoll(d, p.sides, { qty: p.qty, keepQty: true, rng: rngFor([12345, 12345], [1, 12345], [100, 12345], [9999, 12345], [2, 12345]) });
  assert.strictEqual(e.qty, 5);
  assert.strictEqual(e.sides, 12345);
  assert.deepStrictEqual(e.rolls.map(r => [r.natural, r.total, r.crit]),
    [[12345, 12347, null], [1, 3, null], [100, 102, null], [9999, 10001, null], [2, 4, null]]);
  assert.strictEqual(d.qty, 3, 'N da rolagem rápida não muda a Quantidade salva');
  assert.deepStrictEqual(d.custom, [], 'rolagem rápida não salva atalho');
  assert.strictEqual(d.critCount, 4, 'máximo/mínimo do d12345 não mexe no contador');
  assert.strictEqual(e.event, null);
  // limites: 1d2 e 1d1000000 diretos, sem atalho nenhum
  const moeda = Dice.performRoll(d, 2, { qty: 1, keepQty: true, rng: rngFor([2, 2]) });
  assert.strictEqual(moeda.natural, 2);
  const milhao = Dice.performRoll(d, 1000000, { qty: 2, keepQty: true, rng: rngFor([1000000, 1000000], [1, 1000000]) });
  assert.deepStrictEqual(milhao.rolls.map(r => r.natural), [1000000, 1]);
  assert.strictEqual(d.critCount, 4, '1d1000000 no máximo/mínimo não é crítico/falha');
  assert.deepStrictEqual(d.custom, []);
  // histórico grande sobrevive ao normalize/backup (lados > 1000 inclusos)
  const volta = Dice.normalizeDice(JSON.parse(JSON.stringify(d)));
  assert.deepStrictEqual(volta.history.map(h => [h.qty, h.sides]), [[2, 1000000], [1, 2], [5, 12345]]);
  assert.deepStrictEqual(volta.last.rolls.map(r => r.natural), [1000000, 1]);
  assert.strictEqual(volta.qty, 3);
}

// bônus entra no total, mas crítico é só natural: 17+3=20 não é crítico
{
  const d = Dice.blankDice(); d.bonus = 3;
  const e = Dice.performRoll(d, 20, { rng: rngFor([17, 20]) });
  assert.deepStrictEqual([e.natural, e.bonus, e.total, e.crit, d.critCount], [17, 3, 20, null, 0]);
}
// 20 natural com bônus negativo continua crítico; 1 natural é falha
{
  const d = Dice.blankDice(); d.bonus = -5;
  const e = Dice.performRoll(d, 20, { rng: rngFor([20, 20]) });
  assert.deepStrictEqual([e.total, e.crit, d.critCount], [15, 'success', 1]);
  const f = Dice.performRoll(d, 20, { rng: rngFor([1, 20]) });
  assert.deepStrictEqual([f.total, f.crit, d.critCount], [-4, 'fail', 2]);
}
// outros dados não mexem no contador, nem tirando máximo/mínimo
{
  const d = Dice.blankDice();
  Dice.performRoll(d, 4, { rng: rngFor([4, 4]) });
  Dice.performRoll(d, 6, { rng: rngFor([1, 6]) });
  Dice.performRoll(d, 100, { rng: rngFor([100, 100]) });
  assert.strictEqual(d.critCount, 0);
  assert.strictEqual(d.history.length, 3);
}
// contador único 0/5: mistura 20 e 1; 5º crítico (1) = evento negativo + intensidade, zera
{
  const d = Dice.blankDice();
  for (const n of [20, 1, 20, 1]) Dice.performRoll(d, 20, { rng: rngFor([n, 20]) });
  assert.strictEqual(d.critCount, 4);
  const e = Dice.performRoll(d, 20, { rng: rngFor([1, 20], [73, 100]) });
  assert.deepStrictEqual(e.event, { polarity: 'negative', intensity: 73 });
  assert.strictEqual(d.critCount, 0);
  assert.strictEqual(e.critCount, 0);
}
// 5º crítico sendo 20 = evento positivo
{
  const d = Dice.blankDice(); d.critCount = 4;
  const e = Dice.performRoll(d, 20, { rng: rngFor([20, 20], [100, 100]) });
  assert.deepStrictEqual(e.event, { polarity: 'positive', intensity: 100 });
  assert.strictEqual(d.critCount, 0);
}
// histórico limitado e normalizeDice aguenta lixo/importação antiga
{
  const d = Dice.blankDice();
  for (let i = 0; i < 60; i++) Dice.performRoll(d, 6, { rng: () => 0.5 });
  assert.strictEqual(d.history.length, Dice.HISTORY_MAX);
  assert.deepStrictEqual(Dice.normalizeDice(null), Dice.blankDice());
  assert.deepStrictEqual(Dice.normalizeDice('lixo'), Dice.blankDice());
  const n = Dice.normalizeDice({ bonus: 999, critCount: 7, history: [{ sides: 1000001, natural: 8, total: 8 }], last: null });
  assert.deepStrictEqual([n.bonus, n.critCount, n.history.length, n.last], [99, 2, 0, null]);
}

// ---------- múltiplos dados (padrão Nd20; outros via customizado) ----------
// 5d20 (ex.: 5 inimigos): sequência exata na ordem, mesmo bônus em cada
// dado, total por dado, crítico/falha marcados por dado
{
  const d = Dice.blankDice(); d.bonus = 3; d.qty = 5;
  const e = Dice.performRoll(d, 20, { rng: rngFor([17, 20], [20, 20], [1, 20], [8, 20], [14, 20]) });
  assert.strictEqual(e.qty, 5);
  assert.deepStrictEqual(e.rolls.map(r => r.index), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(e.rolls.map(r => r.natural), [17, 20, 1, 8, 14]);
  assert.deepStrictEqual(e.rolls.map(r => r.bonus), [3, 3, 3, 3, 3]);
  assert.deepStrictEqual(e.rolls.map(r => r.total), [20, 23, 4, 11, 17]);
  assert.deepStrictEqual(e.rolls.map(r => r.crit), [null, 'success', 'fail', null, null]);
  assert.deepStrictEqual(e.rolls.map(r => Dice.formatFormula(r)),
    ['17 + 3 = 20', '20 + 3 = 23', '1 + 3 = 4', '8 + 3 = 11', '14 + 3 = 17']);
  // 17+3=20 não conta; contam só o 20 e o 1 naturais, na ordem
  assert.deepStrictEqual(e.rolls.map(r => r.critCount), [0, 1, 2, 2, 2]);
  assert.strictEqual(d.critCount, 2);
  assert.strictEqual(d.history.length, 1, 'sequência inteira é 1 entrada de histórico');
  assert.deepStrictEqual(d.history[0].rolls.map(r => r.natural), [17, 20, 1, 8, 14]);
  assert.strictEqual(d.last, e);
}
// evento dispara NO MEIO da sequência e a contagem continua nos restantes:
// contador em 3, sequência 20,20(evento+),1,20,1 -> termina em 3
{
  const d = Dice.blankDice(); d.critCount = 3;
  const e = Dice.performRoll(d, 20, {
    qty: 5,
    rng: rngFor([20, 20], [20, 20], [88, 100], [1, 20], [20, 20], [1, 20])
  });
  assert.deepStrictEqual(e.rolls.map(r => r.critCount), [4, 0, 1, 2, 3]);
  assert.deepStrictEqual(e.rolls[1].event, { polarity: 'positive', intensity: 88 });
  assert.deepStrictEqual(e.events, [{ index: 2, polarity: 'positive', intensity: 88 }]);
  assert.deepStrictEqual(e.event, { polarity: 'positive', intensity: 88 });
  assert.strictEqual(d.critCount, 3);
  assert.strictEqual(e.critCount, 3);
}
// dois eventos numa sequência só (6 críticos seguidos partindo de 4):
// evento negativo no Dado 1 (1) e positivo no Dado 6 (20)
{
  const d = Dice.blankDice(); d.critCount = 4;
  const e = Dice.performRoll(d, 20, {
    qty: 6,
    rng: rngFor([1, 20], [55, 100], [20, 20], [1, 20], [20, 20], [1, 20], [20, 20], [7, 100])
  });
  assert.deepStrictEqual(e.rolls.map(r => r.critCount), [0, 1, 2, 3, 4, 0]);
  assert.deepStrictEqual(e.events, [
    { index: 1, polarity: 'negative', intensity: 55 },
    { index: 6, polarity: 'positive', intensity: 7 }
  ]);
  assert.strictEqual(d.critCount, 0);
}
// Nd4/Nd6/Nd100 (customizados pelo +): sequência com bônus por dado,
// sem mexer no contador
{
  const d = Dice.blankDice(); d.bonus = -1;
  const e4 = Dice.performRoll(d, 4, { qty: 3, rng: rngFor([4, 4], [1, 4], [2, 4]) });
  assert.deepStrictEqual(e4.rolls.map(r => [r.natural, r.total]), [[4, 3], [1, 0], [2, 1]]);
  const e6 = Dice.performRoll(d, 6, { qty: 2, rng: rngFor([6, 6], [6, 6]) });
  assert.deepStrictEqual(e6.rolls.map(r => r.total), [5, 5]);
  const e100 = Dice.performRoll(d, 100, { qty: 4, rng: rngFor([100, 100], [1, 100], [50, 100], [99, 100]) });
  assert.deepStrictEqual(e100.rolls.map(r => r.natural), [100, 1, 50, 99]);
  assert.strictEqual(d.critCount, 0);
  assert.deepStrictEqual(d.history.map(h => h.qty), [4, 2, 3]);
}
// quantidade limitada a 1–20 e salva no estado
{
  assert.strictEqual(Dice.clampQty(0), 1);
  assert.strictEqual(Dice.clampQty(-3), 1);
  assert.strictEqual(Dice.clampQty(21), 20);
  assert.strictEqual(Dice.clampQty(999), 20);
  assert.strictEqual(Dice.clampQty('5.9'), 5);
  assert.strictEqual(Dice.clampQty('lixo'), 1);
  const d = Dice.blankDice();
  const e = Dice.performRoll(d, 6, { qty: 25, rng: () => 0.5 });
  assert.strictEqual(e.qty, 20);
  assert.strictEqual(d.qty, 20);
  assert.strictEqual(Dice.normalizeDice({ qty: 7 }).qty, 7);
  assert.strictEqual(Dice.normalizeDice({}).qty, 1, 'estado antigo sem qty vira 1');
}
// compatibilidade: entrada antiga de 1 dado (sem rolls/qty) normaliza pra
// sequência de 1; entrada nova de sequência sobrevive ao normalize/backup
{
  const antiga = { id: 'a', ts: 1, sides: 20, natural: 1, bonus: 2, total: 3, crit: 'fail', critCount: 0, event: { polarity: 'negative', intensity: 42 } };
  const n = Dice.normalizeDice({ bonus: 2, critCount: 0, history: [antiga], last: antiga });
  assert.strictEqual(n.history[0].qty, 1);
  assert.deepStrictEqual(n.history[0].rolls,
    [{ index: 1, natural: 1, bonus: 2, total: 3, crit: 'fail', critCount: 0, event: { polarity: 'negative', intensity: 42 } }]);
  assert.deepStrictEqual(n.last.event, { polarity: 'negative', intensity: 42 });

  const d = Dice.blankDice(); d.bonus = 3; d.critCount = 4;
  Dice.performRoll(d, 20, { qty: 5, rng: rngFor([5, 20], [20, 20], [61, 100], [1, 20], [12, 20], [20, 20]) });
  const salvo = JSON.parse(JSON.stringify(d));
  const volta = Dice.normalizeDice(salvo);
  assert.strictEqual(volta.qty, 5);
  assert.strictEqual(volta.critCount, 2);
  assert.deepStrictEqual(volta.history[0].rolls.map(r => [r.index, r.natural, r.total, r.crit]),
    [[1, 5, 8, null], [2, 20, 23, 'success'], [3, 1, 4, 'fail'], [4, 12, 15, null], [5, 20, 23, 'success']]);
  assert.deepStrictEqual(volta.history[0].events, [{ index: 2, polarity: 'positive', intensity: 61 }]);
  assert.deepStrictEqual(volta.last.rolls, volta.history[0].rolls);
  // sequência inválida (dado fora da faixa / mais de 20) é descartada sem quebrar
  const lixo = Dice.normalizeDice({ history: [
    { sides: 20, qty: 2, rolls: [{ natural: 20 }, { natural: 21 }] },
    { sides: 6, qty: 21, rolls: Array.from({ length: 21 }, () => ({ natural: 3 })) }
  ] });
  assert.strictEqual(lixo.history.length, 0);
}

// ---------- dados customizados (ex.: 1d5) ----------
// criar atalho: lados livres 2–1.000.000, nome opcional; d4/d6/d100 PODEM
// (não são mais botões fixos); só o padrão d20/inválido/duplicado recusa
{
  const d = Dice.blankDice();
  assert.deepStrictEqual(d.custom, []);
  const r = Dice.addCustomDie(d, 5, '', 'd5');
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(d.custom, [{ id: 'd5', sides: 5, name: '' }]);
  assert.strictEqual(Dice.addCustomDie(d, '7', '  Sorte  ', 'd7').ok, true);
  assert.deepStrictEqual(d.custom[1], { id: 'd7', sides: 7, name: 'Sorte' });
  // mesmo lados com outro nome pode; mesmo lados+nome (sem caixa) não
  assert.strictEqual(Dice.addCustomDie(d, 7, 'Veneno', 'd7b').ok, true);
  assert.strictEqual(Dice.addCustomDie(d, 7, 'sorte').ok, false);
  assert.strictEqual(Dice.addCustomDie(d, 5, '').ok, false);
  assert.strictEqual(Dice.addCustomDie(d, 20, 'x').ok, false, 'd20 já é o padrão');
  for (const okSides of [4, 6, 100])
    assert.strictEqual(Dice.addCustomDie(d, okSides, '', 'd' + okSides).ok, true, 'customizado d' + okSides);
  for (const bad of [1, 0, -5, 1000001, 2.5, 'abc', '', null]) assert.strictEqual(Dice.addCustomDie(d, bad, 'x').ok, false, 'inválido ' + bad);
  assert.strictEqual(d.custom.length, 6, 'recusas não criam botão; d4/d6/d100 criam');
  assert.strictEqual(Dice.addCustomDie(d, 1000, 'Mil', 'd1000').ok, true);
  assert.strictEqual(Dice.addCustomDie(d, 2, 'Moeda', 'd2').ok, true);
  // atalho salvo também vai até 1.000.000 de lados (mesmo teto da rápida)
  assert.strictEqual(Dice.addCustomDie(d, 1000000, 'Milhão', 'd1000000').ok, true);
  assert.strictEqual(Dice.addCustomDie(d, 12345, '', 'd12345').ok, true);
  const erroTeto = Dice.addCustomDie(d, 1000001, 'Passou');
  assert.strictEqual(erroTeto.ok, false);
  assert.ok(erroTeto.error.includes('1.000.000'), 'erro do atalho mostra o teto novo');
}
// teto de customizados por ficha
{
  const d = Dice.blankDice();
  const lados = [];
  for (let n = 2; lados.length < Dice.CUSTOM_MAX; n++) if (!Dice.SIDES.includes(n)) lados.push(n);
  lados.forEach(n => assert.strictEqual(Dice.addCustomDie(d, n, '').ok, true));
  assert.strictEqual(Dice.addCustomDie(d, 999, '').ok, false);
  assert.strictEqual(d.custom.length, Dice.CUSTOM_MAX);
}
// rolar customizado: quantidade/bônus/sequência iguais; máximo/mínimo NÃO
// é crítico/falha e não mexe no contador de evento (só d20 natural)
{
  const d = Dice.blankDice(); d.bonus = 2; d.critCount = 4;
  Dice.addCustomDie(d, 5, '', 'd5');
  const e = Dice.performRoll(d, 5, { qty: 3, rng: rngFor([5, 5], [1, 5], [3, 5]) });
  assert.deepStrictEqual(e.rolls.map(r => [r.natural, r.total, r.crit]), [[5, 7, null], [1, 3, null], [3, 5, null]]);
  assert.strictEqual(d.critCount, 4, 'd5 no máximo/mínimo não enche o contador');
  assert.strictEqual(e.event, null);
  const mil = Dice.performRoll(d, 1000, { qty: 2, name: 'Mil', rng: rngFor([1000, 1000], [1, 1000]) });
  assert.deepStrictEqual(mil.rolls.map(r => r.natural), [1000, 1]);
  assert.strictEqual(mil.name, 'Mil');
  assert.strictEqual(d.critCount, 4);
  // e o d20 continua contando normalmente depois
  const v = Dice.performRoll(d, 20, { qty: 1, rng: rngFor([20, 20], [50, 100]) });
  assert.deepStrictEqual(v.event, { polarity: 'positive', intensity: 50 });
  assert.strictEqual(d.critCount, 0);
}
// persistência/backup: custom + histórico customizado sobrevivem ao
// normalize; remover o botão não apaga histórico; editar não reescreve o passado
{
  const d = Dice.blankDice(); d.bonus = 1;
  Dice.addCustomDie(d, 5, 'Fogo', 'd5');
  Dice.performRoll(d, 5, { qty: 2, name: 'Fogo', rng: rngFor([5, 5], [2, 5]) });
  const volta = Dice.normalizeDice(JSON.parse(JSON.stringify(d)));
  assert.deepStrictEqual(volta.custom, [{ id: 'd5', sides: 5, name: 'Fogo' }]);
  assert.strictEqual(volta.history[0].sides, 5);
  assert.strictEqual(volta.history[0].name, 'Fogo');
  assert.deepStrictEqual(volta.history[0].rolls.map(r => r.natural), [5, 2]);

  assert.strictEqual(Dice.updateCustomDie(volta, 'd5', 8, 'Gelo').ok, true);
  assert.deepStrictEqual(volta.custom, [{ id: 'd5', sides: 8, name: 'Gelo' }]);
  assert.strictEqual(volta.history[0].sides, 5, 'histórico guarda os lados da época');
  assert.strictEqual(volta.history[0].name, 'Fogo');
  assert.strictEqual(Dice.updateCustomDie(volta, 'd5', 20, 'x').ok, false, 'editar pra d20 recusa (padrão)');
  assert.strictEqual(Dice.updateCustomDie(volta, 'd5', 4, 'Gelo').ok, true, 'editar pra d4 pode');
  assert.deepStrictEqual(volta.custom, [{ id: 'd5', sides: 4, name: 'Gelo' }]);
  assert.strictEqual(volta.history[0].sides, 5, 'histórico continua com os lados da época');
  assert.strictEqual(Dice.updateCustomDie(volta, 'sumiu', 9, 'x').ok, false);

  assert.strictEqual(Dice.removeCustomDie(volta, 'd5'), true);
  assert.strictEqual(Dice.removeCustomDie(volta, 'd5'), false);
  assert.deepStrictEqual(volta.custom, []);
  const semBotao = Dice.normalizeDice(JSON.parse(JSON.stringify(volta)));
  assert.strictEqual(semBotao.history.length, 1, 'remover botão não apaga histórico');
  assert.strictEqual(semBotao.last.sides, 5);
}
// backup antigo (sem custom) e lixo: custom vira [], histórico válido fica
{
  const antigo = Dice.normalizeDice({ bonus: 3, qty: 2, critCount: 1, history: [{ id: 'a', ts: 1, sides: 20, natural: 20, bonus: 3, total: 23 }], last: null });
  assert.deepStrictEqual(antigo.custom, []);
  assert.strictEqual(antigo.history.length, 1);
  const lixo = Dice.normalizeDice({ custom: [
    { id: 'x', sides: 20, name: 'padrão' }, { id: 'y', sides: 1 }, { id: 'z', sides: 1000001 },
    { id: 'ok', sides: 5, name: '  Fogo  ' }, { id: 'ok', sides: 9, name: 'dup id' },
    { id: 'c4', sides: 4, name: '' }, { id: 'c6', sides: 6, name: '' },
    { id: 'c100', sides: 100, name: 'Porcentagem' },
    'lixo', null, { sides: 12 }
  ] });
  assert.deepStrictEqual(lixo.custom.map(c => [c.sides, c.name]),
    [[5, 'Fogo'], [9, 'dup id'], [4, ''], [6, ''], [100, 'Porcentagem'], [12, '']],
    'customizado salvo permanece (d4/d6/d100 inclusos); só o padrão d20 não duplica');
  assert.strictEqual(new Set(lixo.custom.map(c => c.id)).size, 6, 'ids únicos');
  // backup com atalho/histórico grandes (rolagem rápida e atalho de
  // 1.000.000) importa inteiro; acima do teto continua sendo descartado
  const grande = Dice.normalizeDice({
    bonus: 1, qty: 5, critCount: 2,
    custom: [{ id: 'm', sides: 1000000, name: 'Milhão' }, { id: 'q', sides: 12345, name: '' }],
    history: [
      { id: 'h1', ts: 3, sides: 12345, qty: 2, rolls: [{ natural: 12345, bonus: 1 }, { natural: 1, bonus: 1 }] },
      { id: 'h2', ts: 2, sides: 1000000, natural: 1000000, bonus: 1, total: 1000001 },
      { id: 'h3', ts: 1, sides: 1000001, natural: 5, bonus: 0, total: 5 }
    ],
    last: null
  });
  assert.deepStrictEqual(grande.custom.map(c => [c.sides, c.name]), [[1000000, 'Milhão'], [12345, '']]);
  assert.deepStrictEqual(grande.history.map(h => [h.qty, h.sides]), [[2, 12345], [1, 1000000]]);
  assert.deepStrictEqual(grande.history[0].rolls.map(r => [r.natural, r.total]), [[12345, 12346], [1, 2]]);
}

// ---------- app simulado ----------
function loadApp(storage) {
  const elements = {};
  const el = sel => elements[sel] || (elements[sel] = {
    innerHTML: '', textContent: '', value: '', hidden: false, dataset: {},
    className: '', offsetWidth: 100, children: [],
    style: { setProperty() {} },
    classList: {
      _set: new Set(),
      add(...n) { n.forEach(x => this._set.add(x)); },
      remove(...n) { n.forEach(x => this._set.delete(x)); },
      contains(n) { return this._set.has(n); }
    },
    appendChild(c) { this.children.push(c); return c; },
    remove() { this.removed = true; },
    addEventListener() {}, click() {}, focus() {}, setSelectionRange() {}
  });
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: {
      getItem: k => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); }
    },
    document: {
      querySelector: el,
      querySelectorAll: () => [],
      createElement: () => el('created-' + Math.random())
    },
    alert() {}, confirm: () => true,
    URL: { createObjectURL: () => '' }, Blob: class {}
  };
  sandbox.window = sandbox;
  sandbox.FichaDice = Dice;
  sandbox.FichaSecurity = require('./security.js');
  sandbox.FichaUpdate = { checkForUpdate: async () => ({ status: 'offline' }) };
  sandbox.vibrations = [];
  sandbox.navigator = { vibrate: p => { sandbox.vibrations.push(p); return true; } };
  sandbox.FICHA_UPDATE_CONFIG = { version: '2.8.0' };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), sandbox);
  return { sandbox, elements, html: () => elements['#app'].innerHTML };
}

// ficha antiga salva (sem dado) ganha dado zerado e a seção aparece
{
  const storage = {};
  const { sandbox, html } = loadApp(storage);
  for (const trecho of ['Rolar 1d20', 'Evento <b>0/5</b>', 'id="dice-bonus"', 'id="dice-qty"', 'Quantidade', 'id="btn-add-custom"', '+ Adicionar dado',
    'id="quick-roll"', 'id="btn-quick-roll"', 'Rolar rápido', 'Rolagem rápida', '1d2 até 1d1000000', '5d12345'])
    assert.ok(html().includes(trecho), 'faltou na ficha: ' + trecho);
  for (const trecho of ['Rolar 1d4', 'Rolar 1d6', 'Rolar 1d100', 'data-roll="4"', 'data-roll="6"', 'data-roll="100"'])
    assert.ok(!html().includes(trecho), 'padrão é só d20, não pode ter botão fixo: ' + trecho);
  assert.ok(html().indexOf('Rolar 1d20') < html().indexOf('id="quick-roll"'),
    'rolagem rápida fica embaixo do Rolar Nd20');
  assert.ok(html().indexOf('id="quick-roll"') < html().indexOf('>+ Adicionar dado</button>'),
    '+ Adicionar dado (atalho salvo) fica embaixo da rolagem rápida');
  assert.ok(!html().includes('data-roll-custom'), 'ficha nova sem dado customizado');
  assert.ok(!html().includes('data-cat="dados"'), 'não pode recriar aba Dados');

  // bônus + rolagem pela função que os botões chamam
  sandbox.setBonus(3);
  const e = sandbox.doRoll(20, { rng: rngFor([17, 20]), instant: true });
  assert.deepStrictEqual([e.natural, e.total, e.crit], [17, 20, null]);
  assert.ok(html().includes('17 + 3 = 20'), 'resultado dado+bônus=total na tela');

  // críticos até o evento negativo, tudo persistido no localStorage
  sandbox.setBonus(0);
  for (const n of [20, 20, 1, 20]) sandbox.doRoll(20, { rng: rngFor([n, 20]), instant: true });
  assert.ok(html().includes('Evento <b>4/5</b>'));
  const ev = sandbox.doRoll(20, { rng: rngFor([1, 20], [42, 100]), instant: true });
  assert.deepStrictEqual(ev.event, { polarity: 'negative', intensity: 42 });
  assert.ok(html().includes('EVENTO!') && html().includes('negativo (1)') && html().includes('Evento <b>0/5</b>'));
  assert.ok(html().includes('FALHA CRÍTICA') && html().includes('Últimas rolagens'));
  const salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.strictEqual(salvo.chars[0].dice.history.length, 6);
  assert.strictEqual(salvo.chars[0].dice.critCount, 0);

  // reabrir o app com o mesmo storage: histórico/contador continuam lá
  const deNovo = loadApp(storage);
  assert.ok(deNovo.html().includes('Últimas rolagens') && deNovo.html().includes('EVENTO!'));
}

// múltiplos dados no app: quantidade muda os botões, 5d20 mostra a
// sequência exata na ordem (resultado + histórico), evento no meio da
// sequência, tudo persistido e restaurado ao reabrir
{
  const storage = {};
  const { sandbox, html } = loadApp(storage);
  sandbox.setQty(5);
  assert.ok(html().includes('Rolar 5d20'), 'botão padrão deveria rolar 5d20');
  for (const trecho of ['Rolar 5d4', 'Rolar 5d6', 'Rolar 5d100'])
    assert.ok(!html().includes(trecho), 'sem botão fixo fora do d20: ' + trecho);
  sandbox.setQty(99);
  assert.ok(html().includes('Rolar 20d20'), 'quantidade limitada a 20');
  sandbox.setQty(5);
  sandbox.setBonus(3);
  // contador em 0: críticos no Dado 2 (20) e Dado 3 (1) -> 2/5
  const e = sandbox.doRoll(20, { rng: rngFor([17, 20], [20, 20], [1, 20], [8, 20], [14, 20]), instant: true });
  assert.deepStrictEqual(e.rolls.map(r => r.natural), [17, 20, 1, 8, 14]);
  const tela = html();
  assert.ok(tela.includes('5d20 — sequência na ordem:'));
  const posicoes = ['Dado 1:</span> <span class="seq-formula">17 + 3 = 20',
    'Dado 2:</span> <span class="seq-formula">20 + 3 = 23',
    'Dado 3:</span> <span class="seq-formula">1 + 3 = 4',
    'Dado 4:</span> <span class="seq-formula">8 + 3 = 11',
    'Dado 5:</span> <span class="seq-formula">14 + 3 = 17'].map(t => tela.indexOf(t));
  assert.ok(posicoes.every(p => p >= 0), 'sequência completa na tela: ' + posicoes);
  assert.deepStrictEqual([...posicoes].sort((a, b) => a - b), posicoes, 'sequência fora de ordem na tela');
  assert.ok(tela.includes('seq-ok') && tela.includes('★ CRÍTICO!'), 'crítico 20 destacado');
  assert.ok(tela.includes('seq-bad') && tela.includes('✖ FALHA CRÍTICA'), 'falha 1 destacada');
  assert.ok(tela.includes('Evento <b>2/5</b>'));
  // histórico registra a sequência completa, também na ordem
  assert.ok(tela.includes('<span class="h-die">5d20</span>'));
  const histPos = [1, 2, 3, 4, 5].map(i => tela.indexOf('Dado ' + i + ':</span> <span class="h-formula">'));
  assert.ok(histPos.every(p => p >= 0));
  assert.deepStrictEqual([...histPos].sort((a, b) => a - b), histPos, 'histórico fora de ordem');

  // evento no meio: contador 2/5 + 20,20,20(evento no Dado 3),1,20 -> 2/5
  const ev = sandbox.doRoll(20, { rng: rngFor([20, 20], [20, 20], [20, 20], [61, 100], [1, 20], [20, 20]), instant: true });
  assert.deepStrictEqual(ev.events, [{ index: 3, polarity: 'positive', intensity: 61 }]);
  assert.ok(html().includes('EVENTO!') && html().includes('intensidade 1d100 = <b>61</b>'));
  assert.ok(html().includes('Evento <b>2/5</b>'), 'contagem continuou depois do evento no meio');

  const salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.strictEqual(salvo.chars[0].dice.qty, 5);
  assert.strictEqual(salvo.chars[0].dice.history.length, 2);
  assert.deepStrictEqual(salvo.chars[0].dice.history[1].rolls.map(r => r.natural), [17, 20, 1, 8, 14]);

  const deNovo = loadApp(storage);
  assert.ok(deNovo.html().includes('Rolar 5d20'), 'quantidade restaurada ao reabrir');
  assert.ok(deNovo.html().includes('5d20 — sequência na ordem:'));
  assert.ok(deNovo.html().includes('Dado 5:</span> <span class="seq-formula">20 + 3 = 23'));
}

// rolagem rápida no app: qualquer NdX sem criar/salvar atalho, sem mudar
// a Quantidade, com bônus/sequência/histórico iguais; inválido mostra
// erro sem rolar; limites 1d2 e 1d1000000; d20 rápido continua crítico
{
  const storage = {};
  const { sandbox, html } = loadApp(storage);
  sandbox.setQty(3);
  sandbox.setBonus(2);
  assert.strictEqual(sandbox.quickPreviewText('5d12345', 3), '= 5d12345 (5 dados de 12.345 lados)');
  assert.strictEqual(sandbox.quickPreviewText('12345', 3), '= 3d12345 (3 dados de 12.345 lados)');
  assert.strictEqual(sandbox.quickPreviewText('lixo', 3), '');
  assert.strictEqual(sandbox.dieFaceClass(20), '');
  assert.strictEqual(sandbox.dieFaceClass(12345), 'face-5');
  assert.strictEqual(sandbox.dieFaceClass(1000000), 'face-7');

  // 5d12345: N digitado vale só nesta rolagem (Quantidade continua 3)
  const e = sandbox.rollQuick('5d12345', { rng: rngFor([12345, 12345], [1, 12345], [100, 12345], [9999, 12345], [2, 12345]), instant: true });
  assert.deepStrictEqual([...e.rolls.map(r => [r.natural, r.total, r.crit])],
    [[12345, 12347, null], [1, 3, null], [100, 102, null], [9999, 10001, null], [2, 4, null]]);
  assert.ok(html().includes('5d12345 — sequência na ordem:'));
  assert.ok(html().includes('Dado 1:</span> <span class="seq-formula">12345 + 2 = 12347'));
  assert.ok(html().includes('Rolar 3d20'), 'Quantidade da ficha não mudou com o N da rápida');
  assert.ok(html().includes('value="5d12345"'), 'texto da rápida fica pra rolar de novo');
  assert.ok(!html().includes('data-roll-custom'), 'rolagem rápida não salva atalho');
  assert.ok(html().includes('Evento <b>0/5</b>'), 'máximo/mínimo fora do d20 não mexe no contador');
  assert.ok(!html().includes('CRÍTICO'), 'd12345 não tem crítico');
  let salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.strictEqual(salvo.chars[0].dice.qty, 3);
  assert.deepStrictEqual(salvo.chars[0].dice.custom, []);
  assert.strictEqual(salvo.chars[0].dice.history[0].sides, 12345);

  // só os lados usa a Quantidade atual (3): "2" = 3d2 (limite mínimo)
  const moeda = sandbox.rollQuick('2', { rng: rngFor([2, 2], [1, 2], [2, 2]), instant: true });
  assert.deepStrictEqual([moeda.qty, moeda.sides], [3, 2]);
  assert.ok(html().includes('3d2 — sequência na ordem:'));

  // limite máximo com ponto de milhar: 1d1.000.000 tirando 1000000
  sandbox.setQty(1);
  sandbox.setBonus(0);
  const milhao = sandbox.rollQuick('1d1.000.000', { rng: rngFor([1000000, 1000000]), instant: true });
  assert.deepStrictEqual([milhao.qty, milhao.sides, milhao.natural, milhao.crit], [1, 1000000, 1000000, null]);
  assert.ok(html().includes('1d1000000') && html().includes('1000000 = 1000000'));
  assert.ok(html().includes('class="face-7">1000000</span>'), 'resultado de 7 dígitos encolhe no dado');
  assert.ok(html().includes('Evento <b>0/5</b>'));

  // inválidos: erro na tela, texto mantido, nada rola nem salva
  const histAntes = JSON.parse(storage['ficha-rpg-app-v2']).chars[0].dice.history.length;
  for (const bad of ['1000001', '1d1', '21d20', 'abc', '']) {
    const r = sandbox.rollQuick(bad, { instant: true });
    assert.strictEqual(r.ok, false, 'rápida inválida recusa: ' + JSON.stringify(bad));
    assert.ok(html().includes('id="quick-error"'), 'erro da rápida na tela: ' + JSON.stringify(bad));
  }
  assert.ok(html().includes('1.000.000'), 'erro mostra o teto de lados');
  salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.strictEqual(salvo.chars[0].dice.history.length, histAntes, 'inválido não entra no histórico');
  assert.deepStrictEqual(salvo.chars[0].dice.custom, []);

  // d20 pela rápida continua d20 natural: 20 é crítico e enche o contador
  const crit = sandbox.rollQuick('1d20', { rng: rngFor([20, 20]), instant: true });
  assert.strictEqual(crit.crit, 'success');
  assert.ok(html().includes('★ CRÍTICO!') && html().includes('Evento <b>1/5</b>'));
  assert.ok(!html().includes('id="quick-error"'), 'erro some depois de rolar certo');

  // reabrir: histórico da rápida continua, sem atalho salvo
  const deNovo = loadApp(storage);
  assert.ok(deNovo.html().includes('<span class="h-die">5d12345</span>'), 'histórico da rápida restaurado');
  assert.ok(deNovo.html().includes('<span class="h-die">1d1000000</span>'));
  assert.ok(!deNovo.html().includes('data-roll-custom'), 'nenhum atalho foi salvo pela rápida');
  assert.ok(deNovo.html().includes('id="quick-roll"'), 'campo da rápida continua lá');
}

// dados customizados no app: + abre o formulário, cria botão salvo por
// ficha, rola com quantidade/bônus/sequência, edita, remove sem apagar
// histórico e persiste ao reabrir
{
  const storage = {};
  const { sandbox, html } = loadApp(storage);
  assert.ok(!html().includes('data-roll-custom'), 'sem customizado de início');
  sandbox.openCustomForm(null);
  for (const trecho of ['id="custom-sides"', 'id="custom-name"', 'Criar atalho', 'Novo atalho de dado'])
    assert.ok(html().includes(trecho), 'formulário do +: ' + trecho);
  // inválidos mostram erro e mantêm o formulário aberto
  assert.strictEqual(sandbox.saveCustomDie(20, '').ok, false);
  assert.ok(html().includes('já é o dado padrão') && html().includes('id="custom-sides"'));
  assert.strictEqual(sandbox.saveCustomDie(1000001, '').ok, false);
  assert.ok(html().includes('de 2 a 1.000.000'));
  // d4 (antes botão fixo) agora nasce pelo + e apaga no 🗑
  const criado4 = sandbox.saveCustomDie(4, '');
  assert.strictEqual(criado4.ok, true, 'd4 customizado pelo +');
  assert.ok(html().includes('Rolar 1d4') && html().includes('data-roll-custom'),
    'botão Rolar 1d4 criado pelo +');
  assert.ok(html().includes('>🗑</button>'), 'apagar customizado é 🗑');
  assert.ok(!html().includes('>✕</button>'), 'sem ✕ nos customizados');
  assert.ok(html().includes('>✎</button>'), 'editar continua ✎');
  assert.strictEqual(sandbox.removeCustomDie(criado4.die.id), true, 'apagar pelo 🗑 (removeCustomDie)');
  assert.ok(!html().includes('Rolar 1d4') && !html().includes('data-roll-custom'),
    'd4 apagado some; volta o padrão só d20 + Adicionar dado');
  assert.ok(html().includes('Rolar 1d20') && html().includes('+ Adicionar dado'));
  sandbox.openCustomForm(null);
  // cria o 1d5 do exemplo
  const criado = sandbox.saveCustomDie(5, '');
  assert.strictEqual(criado.ok, true);
  assert.ok(html().includes('Rolar 1d5'), 'botão novo embaixo do padrão d20');
  assert.ok(html().includes('data-custom-edit') && html().includes('data-custom-remove'), 'editar/remover no botão');
  assert.ok(!html().includes('id="custom-sides"'), 'formulário fecha ao criar');
  let salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.deepStrictEqual(salvo.chars[0].dice.custom.map(c => [c.sides, c.name]), [[5, '']]);

  // quantidade/bônus valem pro customizado: botão vira Rolar 3d5
  sandbox.setQty(3);
  sandbox.setBonus(2);
  assert.ok(html().includes('Rolar 3d5') && html().includes('Rolar 3d20'));
  const id5 = criado.die.id;
  const e = sandbox.rollCustomDie(id5, { rng: rngFor([5, 5], [1, 5], [3, 5]), instant: true });
  assert.deepStrictEqual([...e.rolls.map(r => [r.natural, r.total, r.crit])], [[5, 7, null], [1, 3, null], [3, 5, null]]);
  assert.ok(html().includes('3d5 — sequência na ordem:'));
  assert.ok(html().includes('Evento <b>0/5</b>'), 'máximo/mínimo do d5 não mexe no contador');
  assert.ok(!html().includes('CRÍTICO'), 'd5 não tem crítico');

  // reabrir: botão, quantidade e histórico continuam
  const deNovo = loadApp(storage);
  assert.ok(deNovo.html().includes('Rolar 3d5'), 'customizado restaurado ao reabrir');
  assert.ok(deNovo.html().includes('<span class="h-die">3d5</span>'), 'histórico customizado restaurado');

  // editar: 1d5 vira 1d8 "Gelo"; histórico antigo continua 3d5
  sandbox.openCustomForm(id5);
  assert.ok(html().includes('Editar atalho de dado') && html().includes('value="5"'));
  assert.strictEqual(sandbox.saveCustomDie(8, 'Gelo', id5).ok, true);
  assert.ok(html().includes('Rolar 3d8 · Gelo'));
  assert.ok(html().includes('<span class="h-die">3d5</span>'), 'histórico não é reescrito ao editar');

  // rolar nomeado guarda o nome no resultado/histórico
  const e8 = sandbox.rollCustomDie(id5, { qty: 1, rng: rngFor([8, 8]), instant: true });
  assert.strictEqual(e8.name, 'Gelo');
  assert.ok(html().includes('Gelo · 1d8'));

  // remover: botão some, histórico (3d5 e Gelo · 1d8) fica, persiste
  assert.strictEqual(sandbox.removeCustomDie(id5), true);
  assert.ok(!html().includes('data-roll-custom'), 'botão removido');
  assert.ok(html().includes('<span class="h-die">3d5</span>'), 'histórico fica após remover');
  assert.ok(html().includes('Gelo · 1d8'), 'última rolagem fica após remover');
  salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.deepStrictEqual(salvo.chars[0].dice.custom, []);
  assert.strictEqual(salvo.chars[0].dice.history.length, 2);
  const semBotao = loadApp(storage);
  assert.ok(!semBotao.html().includes('data-roll-custom'));
  assert.ok(semBotao.html().includes('Últimas rolagens') && semBotao.html().includes('3d5'));
  assert.strictEqual(sandbox.rollCustomDie(id5, { instant: true }), null, 'atalho removido não rola pelo botão');

  // atalho salvo até 1.000.000 de lados: cria, rola e apaga no 🗑;
  // depois de apagar, o mesmo dado continua rolando na rolagem rápida
  sandbox.setQty(1);
  sandbox.setBonus(0);
  sandbox.openCustomForm(null);
  assert.ok(html().includes('Lados (2–1.000.000)'), 'formulário do + mostra o teto novo');
  const milhao = sandbox.saveCustomDie(1000000, 'Milhão');
  assert.strictEqual(milhao.ok, true, 'atalho 1d1000000 pelo +');
  assert.ok(html().includes('Rolar 1d1000000 · Milhão'), 'botão do atalho gigante');
  const eMilhao = sandbox.rollCustomDie(milhao.die.id, { rng: rngFor([1000000, 1000000]), instant: true });
  assert.deepStrictEqual([eMilhao.sides, eMilhao.natural, eMilhao.crit, eMilhao.name], [1000000, 1000000, null, 'Milhão']);
  assert.ok(html().includes('Milhão · 1d1000000'));
  assert.ok(html().includes('Evento <b>0/5</b>'), 'máximo do atalho gigante não é crítico');
  assert.strictEqual(sandbox.removeCustomDie(milhao.die.id), true);
  assert.ok(!html().includes('data-roll-custom'), 'atalho gigante apagado');
  assert.ok(html().includes('Milhão · 1d1000000'), 'histórico do atalho gigante fica');
  const semAtalho = sandbox.rollQuick('1d1000000', { rng: rngFor([777777, 1000000]), instant: true });
  assert.strictEqual(semAtalho.natural, 777777, 'sem atalho, 1d1000000 continua na rolagem rápida');
}

// importação: backup do app preserva dado; backup antigo sem dado não quebra;
// reimportar ficha do painel com mesmo nome mantém bônus/contador/histórico
{
  const { sandbox } = loadApp({});
  const backup = {
    cats: [{ id: 'c1', name: 'Status', parent: null }],
    chars: [{
      id: 'p1', name: 'Teste', subtitle: '', avatar: '', hp: 10, hpMax: 10,
      mana: 5, manaMax: 5, items: [], maps: [],
      dice: { bonus: 4, qty: 4, critCount: 3, custom: [{ id: 'd5', sides: 5, name: 'Fogo' }], history: [{ id: 'h1', ts: 1, sides: 5, name: 'Fogo', natural: 5, bonus: 4, total: 9, crit: null, critCount: 3, event: null }], last: null }
    }],
    activeChar: 0, activeCat: 'c1', texts: {}
  };
  const norm = sandbox.normalizeBackup(JSON.parse(JSON.stringify(backup)));
  assert.deepStrictEqual(
    [norm.chars[0].dice.bonus, norm.chars[0].dice.qty, norm.chars[0].dice.critCount, norm.chars[0].dice.history.length],
    [4, 4, 3, 1]);
  assert.deepStrictEqual(norm.chars[0].dice.custom, [{ id: 'd5', sides: 5, name: 'Fogo' }],
    'backup novo preserva dado customizado');
  assert.strictEqual(norm.chars[0].dice.history[0].sides, 5);
  delete backup.chars[0].dice;
  const antigo = sandbox.normalizeBackup(JSON.parse(JSON.stringify(backup)));
  assert.deepStrictEqual(antigo.chars[0].dice, Dice.blankDice());
  // backup da v2.5.0: customizado salvo permanece e o histórico com
  // rolagens dos antigos fixos (d4/d6/d100) fica intacto na v2.6.0
  const v250 = JSON.parse(JSON.stringify(backup));
  v250.chars[0].dice = { bonus: 1, qty: 2, critCount: 2,
    custom: [{ id: 'd5', sides: 5, name: 'Fogo' }, { id: 'd7', sides: 7, name: '' }],
    history: [
      { id: 'h4', ts: 4, sides: 4, natural: 4, bonus: 1, total: 5, crit: null, critCount: 2, event: null },
      { id: 'h6', ts: 3, sides: 6, natural: 1, bonus: 1, total: 2, crit: null, critCount: 2, event: null },
      { id: 'h100', ts: 2, sides: 100, natural: 100, bonus: 1, total: 101, crit: null, critCount: 2, event: null },
      { id: 'h20', ts: 1, sides: 20, natural: 20, bonus: 1, total: 21, crit: 'success', critCount: 2, event: null }
    ], last: null };
  const migrado = sandbox.normalizeBackup(v250);
  assert.deepStrictEqual(migrado.chars[0].dice.custom,
    [{ id: 'd5', sides: 5, name: 'Fogo' }, { id: 'd7', sides: 7, name: '' }],
    'customizados da ficha existente permanecem');
  assert.deepStrictEqual(migrado.chars[0].dice.history.map(h => [h.sides, h.natural, h.total]),
    [[4, 4, 5], [6, 1, 2], [100, 100, 101], [20, 20, 21]],
    'histórico antigo (d4/d6/d100/d20) intacto');
  assert.deepStrictEqual(
    [migrado.chars[0].dice.bonus, migrado.chars[0].dice.qty, migrado.chars[0].dice.critCount],
    [1, 2, 2]);
  // backup novo com rolagem rápida grande + atalho de 1.000.000 importa
  // inteiro (histórico e atalho), sem perder lados acima de 1000
  const v280 = JSON.parse(JSON.stringify(backup));
  v280.chars[0].dice = { bonus: 2, qty: 3, critCount: 1,
    custom: [{ id: 'm', sides: 1000000, name: 'Milhão' }],
    history: [
      { id: 'q1', ts: 2, sides: 12345, qty: 2, rolls: [{ natural: 12345, bonus: 2 }, { natural: 1, bonus: 2 }] },
      { id: 'q2', ts: 1, sides: 2, natural: 2, bonus: 2, total: 4 }
    ], last: null };
  const importado = sandbox.normalizeBackup(v280);
  assert.deepStrictEqual(importado.chars[0].dice.custom, [{ id: 'm', sides: 1000000, name: 'Milhão' }]);
  assert.deepStrictEqual(importado.chars[0].dice.history.map(h => [h.qty, h.sides]), [[2, 12345], [1, 2]]);
  assert.deepStrictEqual(importado.chars[0].dice.history[0].rolls.map(r => r.total), [12347, 3]);

  const storage = {
    'ficha-rpg-app-v2': JSON.stringify({
      cats: [{ id: 'c1', name: 'Status', parent: null }],
      chars: [{
        id: 'p1', name: 'Teste', subtitle: '', avatar: '', hp: 10, hpMax: 10,
        mana: 5, manaMax: 5, maps: [],
        items: [{ id: 'i1', catId: 'c1', name: 'Item velho', details: '', cd: '', conflict: '', images: [] }],
        dice: { bonus: 2, critCount: 3, custom: [{ id: 'd5', sides: 5, name: '' }], history: [], last: null }
      }],
      activeChar: 0, activeCat: 'c1', activeSub: null, view: 'cat',
      texts: { eyebrow: '', chips: '', footer: '', hpLabel: 'HP', manaLabel: 'Mana', manaHint: '', mapasLabel: 'Mapas e imagens' }
    })
  };
  const app = loadApp(storage);
  const imp = app.sandbox.importPanelExport({
    personagem: { nome: 'Teste' },
    categorias: [{ id: 1, nome: 'Status', pai: null }],
    itens_por_categoria: { Status: [{ nome: 'Item novo', detalhes: '', cd_valor: '', conflito_duvida: '' }] },
    vitals: { hp_atual: 9, hp_maximo: 10, mana_atual: 5, mana_maxima: 5 }
  });
  assert.ok(imp, 'importação do painel deveria funcionar');
  assert.deepStrictEqual(
    [imp.state.chars[0].dice.bonus, imp.state.chars[0].dice.critCount, imp.state.chars[0].items[0].name],
    [2, 3, 'Item novo']);
  assert.deepStrictEqual(imp.state.chars[0].dice.custom, [{ id: 'd5', sides: 5, name: '' }],
    'reimportar do painel mantém dado customizado');
}

// ---------- animação do dado ----------
// plano: um salto por dado NA ORDEM; 20 = sol/asas douradas + confete +
// vibração, 1 = caveira + fumaça + tremida + vibração longa; cada dado
// da sequência ganha o efeito dele, na ordem; mais dados = salto e pausa
// do efeito mais curtos (sem pular nenhum crítico)
{
  const { sandbox } = loadApp({});
  const entry = { qty: 5, sides: 20, rolls: [17, 20, 1, 8, 14].map((natural, i) => ({
    index: i + 1, natural, crit: natural === 20 ? 'success' : natural === 1 ? 'fail' : null
  })) };
  const plan = sandbox.rollAnimPlan(entry);
  assert.deepStrictEqual([...plan.map(p => p.index)], [1, 2, 3, 4, 5]);
  assert.deepStrictEqual([...plan.map(p => p.effect)], ['land', 'sun', 'skull', 'land', 'land'],
    'sol no 20 e caveira no 1, por dado, na ordem da sequência');
  assert.deepStrictEqual([...plan.map(p => p.fx)], [null, 'sun', 'skull', null, null]);
  assert.deepStrictEqual([...plan[1].vibrate], [70, 40, 120]);
  assert.deepStrictEqual([...plan[2].vibrate], [260]);
  assert.strictEqual(plan[0].vibrate, null);
  assert.ok(plan[1].hold > plan[0].hold && plan[2].hold === plan[1].hold,
    'pausa maior pra curtir sol/caveira');
  // sequência só de críticos: efeito em TODOS, alternando na ordem
  const soCrit = sandbox.rollAnimPlan({ qty: 4, sides: 20, rolls: [20, 1, 1, 20].map((natural, i) => ({
    index: i + 1, natural, crit: natural === 20 ? 'success' : 'fail'
  })) });
  assert.deepStrictEqual([...soCrit.map(p => p.fx)], ['sun', 'skull', 'skull', 'sun']);
  const solo = sandbox.rollAnimPlan({ qty: 1, sides: 20, rolls: [{ index: 1, natural: 20, crit: 'success' }] });
  const soloFalha = sandbox.rollAnimPlan({ qty: 1, sides: 20, rolls: [{ index: 1, natural: 1, crit: 'fail' }] });
  assert.strictEqual(solo[0].fx, 'sun');
  assert.strictEqual(soloFalha[0].fx, 'skull');
  const vinte = sandbox.rollAnimPlan({ qty: 20, sides: 20, rolls: Array.from({ length: 20 }, (_, i) => ({ index: i + 1, natural: 10, crit: null })) });
  assert.ok(solo[0].ms > plan[0].ms && plan[0].ms > vinte[0].ms, 'salto acelera com mais dados');
  const vinteCrit = sandbox.rollAnimPlan({ qty: 20, sides: 20, rolls: Array.from({ length: 20 }, (_, i) => ({ index: i + 1, natural: 20, crit: 'success' })) });
  assert.ok(vinteCrit.every(p => p.fx === 'sun'), '20 críticos = 20 sóis, nenhum pulado');
  assert.ok(solo[0].hold > plan[1].hold && plan[1].hold > vinteCrit[0].hold,
    'pausa do efeito encurta com mais dados');
  // customizado salta igual, mas máximo/mínimo não vira sol/caveira
  const customPlan = sandbox.rollAnimPlan({ qty: 2, sides: 5, rolls: [
    { index: 1, natural: 5, crit: null }, { index: 2, natural: 1, crit: null }] });
  assert.deepStrictEqual([...customPlan.map(p => p.effect)], ['land', 'land']);
  assert.deepStrictEqual([...customPlan.map(p => p.fx)], [null, null]);
  assert.deepStrictEqual([...customPlan.map(p => p.vibrate)], [null, null]);
  // rolagem rápida gigante salta igual, sem sol/caveira no máximo/mínimo
  const gigantePlan = sandbox.rollAnimPlan({ qty: 2, sides: 1000000, rolls: [
    { index: 1, natural: 1000000, crit: null }, { index: 2, natural: 1, crit: null }] });
  assert.deepStrictEqual([...gigantePlan.map(p => p.effect)], ['land', 'land']);
  assert.deepStrictEqual([...gigantePlan.map(p => p.fx)], [null, null]);
}
// rolagem animada de verdade (app simulado): 3 dados saltam em sequência,
// 20 abre o sol/asas + confete + vibra, 1 chama a caveira + fumaça +
// vibra longo, efeito por dado na ordem, e no fim libera rolar de novo;
// resultado já estava salvo antes da animação acabar
(async () => {
  const storage = {};
  const { sandbox, elements, html } = loadApp(storage);
  assert.ok(html().includes('id="crit-fx"'), 'overlay do efeito especial na ficha');
  sandbox.setQty(3);
  const e = sandbox.doRoll(20, { rng: rngFor([20, 20], [1, 20], [9, 20]), animMs: 60, holdMs: 60 });
  assert.deepStrictEqual(e.rolls.map(r => r.natural), [20, 1, 9]);
  assert.strictEqual(sandbox.doRoll(20, { instant: true }), null, 'não rola de novo no meio da animação');
  const salvo = JSON.parse(storage['ficha-rpg-app-v2']);
  assert.deepStrictEqual(salvo.chars[0].dice.last.rolls.map(r => r.natural), [20, 1, 9],
    'resultado salvo antes da animação terminar');
  // efeito de cada dado na ordem: dado 1 pousa 20 -> sol; dado 2 pousa 1
  // -> caveira (substitui o sol); dado 3 normal -> overlay limpo
  await new Promise(r => setTimeout(r, 95));
  assert.ok(elements['#crit-fx'].className.includes('fx-sun'), 'sol no 20 do Dado 1');
  assert.ok(elements['#crit-fx'].innerHTML.includes('☀️')
    && elements['#crit-fx'].innerHTML.includes('fx-wing-left')
    && elements['#crit-fx'].innerHTML.includes('fx-wing-right')
    && elements['#crit-fx'].innerHTML.includes('fx-rays'), 'sol com asas douradas e raios');
  await new Promise(r => setTimeout(r, 120));
  assert.ok(elements['#crit-fx'].className.includes('fx-skull'), 'caveira no 1 do Dado 2, na ordem');
  assert.ok(elements['#crit-fx'].innerHTML.includes('💀')
    && elements['#crit-fx'].innerHTML.includes('fx-skull-glow'), 'caveira com brilho vermelho');
  await new Promise(r => setTimeout(r, 500));
  assert.strictEqual(elements['#crit-fx'].innerHTML, '', 'dado normal limpa o efeito anterior');
  assert.deepStrictEqual(sandbox.vibrations.map(v => [...v]), [[70, 40, 120], [260]],
    'vibração do crítico e da falha, na ordem da sequência');
  const particulas = elements['#die-particles'].children;
  assert.ok(particulas.some(p => p.className.includes('particle')), 'confete do crítico 20');
  assert.ok(particulas.some(p => p.className === 'smoke'), 'fumaça da caveira no 1');
  assert.ok(particulas.some(p => p.className === 'trail'), 'rastro durante o salto');
  assert.ok(elements['#die-ring'].className.includes('ring-hit'), 'anel de impacto ao pousar');
  assert.ok(html().includes('Dado 3:</span> <span class="seq-formula">9 = 9'));
  // solo: 20 termina com o sol na tela; 1 termina com a caveira
  sandbox.doRoll(20, { rng: rngFor([20, 20]), qty: 1, animMs: 5, holdMs: 5 });
  await new Promise(r => setTimeout(r, 200));
  assert.ok(elements['#crit-fx'].innerHTML.includes('☀️'), '20 solo: sol');
  sandbox.doRoll(20, { rng: rngFor([1, 20]), qty: 1, animMs: 5, holdMs: 5 });
  await new Promise(r => setTimeout(r, 200));
  assert.ok(elements['#crit-fx'].innerHTML.includes('💀'), '1 solo: caveira');
  // reduzir movimento: crítico sai direto, sem sol/caveira nem vibração
  sandbox.matchMedia = () => ({ matches: true });
  const vibAntes = sandbox.vibrations.length;
  elements['#crit-fx'].innerHTML = '';
  const reduzido = sandbox.doRoll(20, { rng: rngFor([20, 20], [50, 100]), qty: 1 }); // 5º crítico: evento consome o 1d100
  assert.strictEqual(reduzido.natural, 20);
  await new Promise(r => setTimeout(r, 120));
  assert.strictEqual(elements['#crit-fx'].innerHTML, '', 'reduced-motion: sem efeito especial');
  assert.strictEqual(sandbox.vibrations.length, vibAntes, 'reduced-motion: sem vibração');
  delete sandbox.matchMedia;
  const deNovo = sandbox.doRoll(20, { rng: rngFor([12, 20]), qty: 1, instant: true });
  assert.strictEqual(deNovo.natural, 12, 'liberou pra rolar depois da animação');
  console.log('test-dice.js: todos os testes passaram');
})().catch(err => { console.error(err); process.exit(1); });
