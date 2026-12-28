'use strict';

/** Todas as combinações de dados já programadas no bot (sem configurar). */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { interpretarComandoTexto, criarManipuladorMensagemTexto } = require('../src/comando-texto');
const { rolarCombinacao, formatarSequencia, LIMITES_DADO } = require('../src/dice');
const { ContadorCriticos } = require('../src/counter');
const { gerarGifRolagem, montarFrames } = require('../src/animacao');

/** RNG que devolve valores naturais exatos, na ordem (dado a dado). */
function rngValores(pares) {
  // pares: [lados, valor] na ordem em que os dados serão rolados
  let i = 0;
  return () => {
    const [lados, valor] = pares[i++];
    return (valor - 0.5) / lados;
  };
}

test('catálogo: combinações simples, espaços e maiúsculas', () => {
  const casos = {
    '1d20': '1d20', '5d20': '5d20', '1D20': '1d20', '5 d20': '5d20',
    '5d 20': '5d20', '5 d 20': '5d20', d20: '1d20', D20: '1d20',
    '1d20+5': '1d20+5', '1d20-2': '1d20-2', '1d20 + 5': '1d20+5',
    '1d20+5+3': '1d20+8', '1d20+5-2': '1d20+3', ' 1d20 ': '1d20',
  };
  for (const [entrada, notacao] of Object.entries(casos)) {
    assert.equal(interpretarComandoTexto(entrada)?.notacao, notacao, entrada);
  }
});

test('catálogo: grupos mistos numa mensagem só', () => {
  const casos = {
    '2d20+5 3d6': '2d20+5 + 3d6',
    '1d20+1d6': '1d20 + 1d6',
    '1d20-1d6': '1d20 - 1d6',
    '1d20, 3d6; 1d4': '1d20 + 3d6 + 1d4',
    '2d20+5+3d6-2': '2d20+5 + 3d6-2',
    '1d20+d6': '1d20 + 1d6',
    '3d6 2d20-1 1d100+10': '3d6 + 2d20-1 + 1d100+10',
    '-1d6': '-1d6',
  };
  for (const [entrada, notacao] of Object.entries(casos)) {
    assert.equal(interpretarComandoTexto(entrada)?.notacao, notacao, entrada);
  }
  const cmd = interpretarComandoTexto('2d20+5 3d6');
  assert.equal(cmd.quantidade, 5);
  assert.deepEqual(cmd.grupos, [
    { quantidade: 2, lados: 20, bonus: 5, sinal: 1 },
    { quantidade: 3, lados: 6, bonus: 0, sinal: 1 },
  ]);
});

test('extremos: 1d2, 1d1000000, 1d1.000.000, 100d20, 20 grupos', () => {
  assert.equal(interpretarComandoTexto('1d2').lados, 2);
  assert.equal(interpretarComandoTexto('1d1000000').lados, 1000000);
  assert.equal(interpretarComandoTexto('1d1.000.000').lados, 1000000);
  assert.equal(interpretarComandoTexto('100d20').quantidade, 100);
  assert.equal(interpretarComandoTexto('50d20 50d6').quantidade, 100);
  const vinteGrupos = Array(20).fill('1d6').join(' ');
  assert.equal(interpretarComandoTexto(vinteGrupos).grupos.length, 20);
  // Fora dos limites documentados: silêncio.
  for (const fora of ['101d20', '60d20 60d6', Array(21).fill('1d6').join(' '),
    '1d1000001', '1d1', '0d20', '1d20+101', '1d20-101']) {
    assert.equal(interpretarComandoTexto(fora), null, fora);
  }
  assert.equal(LIMITES_DADO.dadosTotalMax, 100);
  assert.equal(LIMITES_DADO.gruposMax, 20);
});

test('combinação rola na ordem exata por grupo e geral, com subtotais', () => {
  const rng = rngValores([[20, 20], [20, 1], [6, 6], [6, 3], [6, 1], [4, 4]]);
  const r = rolarCombinacao([
    { quantidade: 2, lados: 20, bonus: 5 },
    { quantidade: 3, lados: 6 },
    { quantidade: 1, lados: 4, sinal: -1 },
  ], rng);
  assert.deepEqual(r.rolagens, [20, 1, 6, 3, 1, 4]);
  assert.deepEqual(r.dados.map((d) => [d.grupoIndice, d.indiceNoGrupo, d.indice]),
    [[1, 1, 1], [1, 2, 2], [2, 1, 3], [2, 2, 4], [2, 3, 5], [3, 1, 6]]);
  assert.equal(r.grupos[0].total, 25 + 6);
  assert.equal(r.grupos[1].total, 10);
  assert.equal(r.grupos[2].total, -4);
  assert.equal(r.total, 37);
  assert.equal(r.criticos, 1);
  assert.equal(r.falhas, 1);
  const linhas = formatarSequencia(r);
  assert.match(linhas[0], /Grupo 1 — 2d20\+5/);
  assert.match(linhas[1], /Dado 1 \(geral 1\): ☀️🪽 \*\*20\*\* \+5 = \*\*25\*\*/);
  assert.match(linhas[2], /Dado 2 \(geral 2\): 💀 \*\*1\*\*/);
  assert.match(linhas.join('\n'), /Grupo 3 — −1d4/);
  assert.match(linhas.join('\n'), /Subtotal do grupo 2: \*\*10\*\*/);
});

test('crítico/falha só em d20, mesmo em combinação com outros dados', () => {
  const r = rolarCombinacao(
    [{ quantidade: 1, lados: 100 }, { quantidade: 1, lados: 2 }, { quantidade: 1, lados: 20 }],
    rngValores([[100, 100], [2, 1], [20, 20]]),
  );
  assert.equal(r.criticos, 1);
  assert.equal(r.falhas, 0);
  assert.equal(r.dados[2].critico, true);
});

test('contador 0/5 atravessa grupos na ordem e dispara no 5º', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dado-combo-'));
  const contador = new ContadorCriticos(path.join(dir, 'counters.json'));
  // 4 críticos já contados; a combinação traz o 5º no grupo 2.
  const antes = rolarCombinacao([{ quantidade: 4, lados: 20 }],
    rngValores([[20, 20], [20, 20], [20, 20], [20, 20]]));
  contador.registrarRolagem('srv:canal', antes);
  assert.equal(contador.ver('srv:canal'), 4);
  const combo = rolarCombinacao(
    [{ quantidade: 2, lados: 6 }, { quantidade: 2, lados: 20 }],
    rngValores([[6, 6], [6, 1], [20, 1], [20, 20]]),
  );
  const estado = contador.registrarRolagem('srv:canal', combo);
  assert.equal(estado.eventos.length, 1);
  assert.equal(estado.eventos[0].tipo, 'negativo'); // 5º foi o 1
  assert.equal(estado.eventos[0].dadoIndice, 3); // índice geral
  assert.equal(estado.eventos[0].grupoIndice, 2);
  assert.equal(estado.contador, 1); // o 20 seguinte já conta de novo
});

test('GIF de combinação e de 100 dados (paginado, leve)', () => {
  const combo = rolarCombinacao(
    [{ quantidade: 2, lados: 20, bonus: 5 }, { quantidade: 3, lados: 6 }],
    rngValores([[20, 20], [20, 7], [6, 6], [6, 3], [6, 1]]),
  );
  const gif = gerarGifRolagem(combo, []);
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  const cem = rolarCombinacao([{ quantidade: 100, lados: 20 }], () => 0.5);
  const frames = montarFrames(cem, []).frames;
  assert.ok(frames.length <= 40, `frames demais: ${frames.length}`);
  assert.ok(gerarGifRolagem(cem, []).length < 400_000);
});

test('embed de combinação e de 100 dados respeita limite do Discord', () => {
  const { embedsRolagem } = require('../src/embeds');
  const combo = rolarCombinacao(
    [{ quantidade: 2, lados: 20, bonus: 5 }, { quantidade: 3, lados: 6 }],
    rngValores([[20, 20], [20, 7], [6, 6], [6, 3], [6, 1]]),
  );
  const [embed] = embedsRolagem({ resultado: combo, estado: { contador: 1, eventos: [] } });
  assert.match(embed.data.title, /2d20\+5 \+ 3d6/);
  assert.match(embed.data.description, /Soma geral da combinação/);
  const cem = rolarCombinacao([{ quantidade: 100, lados: 20, bonus: 5 }], () => 0.99);
  const embeds = embedsRolagem({ resultado: cem, estado: { contador: 0, eventos: [] } });
  assert.ok(embeds.length >= 2 && embeds.length <= 9);
  for (const e of embeds) assert.ok(e.data.description.length <= 4096);
});

test('mensagem de combinação no chat responde uma vez, na ordem', async () => {
  const respostas = [];
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: async ({ resultado, comando }) => respostas.push({ resultado, comando }),
    rng: rngValores([[20, 20], [20, 7], [6, 6], [6, 3], [6, 1]]),
  });
  const msg = {
    content: '2d20+5 3d6', guildId: 'srv', channelId: 'canal',
    author: { id: 'u1', bot: false }, client: { user: { id: 'bot1' } },
  };
  assert.equal(await manipular(msg), true);
  assert.equal(respostas.length, 1);
  assert.deepEqual(respostas[0].resultado.rolagens, [20, 7, 6, 3, 1]);
  assert.equal(respostas[0].comando.notacao, '2d20+5 + 3d6');
});
