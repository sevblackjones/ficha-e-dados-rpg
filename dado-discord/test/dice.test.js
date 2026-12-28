'use strict';

/** Testes locais da lógica — sem Discord, sem token. Rode: npm test */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  rolarDado,
  interpretarNotacao,
  rolar,
  rolarD20,
  gerarEvento,
  intensidadeEvento,
  formatarBonus,
  barraContador,
  formatarSequencia,
} = require('../src/dice');
const { ContadorCriticos, chaveContador } = require('../src/counter');

// rng falso: devolve os valores da fila, na ordem.
function rngFila(valores) {
  let i = 0;
  return () => valores[i++ % valores.length];
}
// rng que força um resultado exato num dado de `lados` lados.
const rngPara = (resultado, lados) => () => (resultado - 0.5) / lados;
// rng que força uma sequência exata de faces, na ordem (ex.: 5d20).
const rngSequencia = (faces, lados) => rngFila(faces.map((f) => (f - 0.5) / lados));

test('rolarDado fica dentro dos limites', () => {
  assert.equal(rolarDado(20, () => 0), 1);
  assert.equal(rolarDado(20, () => 0.999999), 20);
  assert.equal(rolarDado(100, () => 0.999999), 100);
  assert.throws(() => rolarDado(1), /inválido/);
});

test('interpretarNotacao aceita formatos válidos e rejeita lixo', () => {
  assert.deepEqual(interpretarNotacao('1d20'), { quantidade: 1, lados: 20 });
  assert.deepEqual(interpretarNotacao('5d20'), { quantidade: 5, lados: 20 });
  assert.deepEqual(interpretarNotacao('3d4'), { quantidade: 3, lados: 4 });
  assert.deepEqual(interpretarNotacao('2d100'), { quantidade: 2, lados: 100 });
  // Sequência padrão completa 1d2..1d1.000.000: qualquer X já existe sem criar.
  assert.deepEqual(interpretarNotacao('1d5'), { quantidade: 1, lados: 5 });
  assert.deepEqual(interpretarNotacao('3d5'), { quantidade: 3, lados: 5 });
  assert.deepEqual(interpretarNotacao('1d7'), { quantidade: 1, lados: 7 });
  assert.deepEqual(interpretarNotacao('2d999'), { quantidade: 2, lados: 999 });
  assert.deepEqual(interpretarNotacao('1d1000'), { quantidade: 1, lados: 1000 });
  assert.deepEqual(interpretarNotacao('1d999999'), { quantidade: 1, lados: 999999 });
  assert.deepEqual(interpretarNotacao('1d1000000'), { quantidade: 1, lados: 1000000 });
  assert.equal(interpretarNotacao('1d1000001'), null);
  assert.deepEqual(interpretarNotacao('d20'), { quantidade: 1, lados: 20 });
  assert.deepEqual(interpretarNotacao('2D6'), { quantidade: 2, lados: 6 });
  assert.deepEqual(interpretarNotacao(' 1d100 '), { quantidade: 1, lados: 100 });
  assert.equal(interpretarNotacao('abc'), null);
  assert.equal(interpretarNotacao('1d1'), null);
  assert.equal(interpretarNotacao('0d20'), null);
  assert.equal(interpretarNotacao('101d6'), null);
  assert.equal(interpretarNotacao(''), null);
  assert.equal(interpretarNotacao(null), null);
});

test('d20 + bônus = total (dado e bônus separados)', () => {
  const r = rolarD20(3, rngPara(14, 20));
  assert.equal(r.somaDados, 14);
  assert.equal(r.bonus, 3);
  assert.equal(r.total, 17);
  assert.equal(r.critico, false);
  assert.equal(r.falha, false);
});

test('crítico natural 20 e falha natural 1 (bônus não interfere)', () => {
  const crit = rolarD20(-5, rngPara(20, 20)); // total 15, mas é crítico
  assert.equal(crit.critico, true);
  assert.equal(crit.total, 15);

  const falha = rolarD20(10, rngPara(1, 20)); // total 11, mas é falha
  assert.equal(falha.falha, true);
  assert.equal(falha.total, 11);
});

test('outros dados não geram crítico/falha (nem no máximo/mínimo)', () => {
  assert.equal(rolar(1, 6, 0, rngPara(6, 6)).critico, false);
  assert.equal(rolar(1, 100, 0, rngPara(100, 100)).critico, false);
  const tresD6 = rolar(3, 6, 0, rngSequencia([6, 1, 6], 6));
  assert.equal(tresD6.criticos, 0);
  assert.equal(tresD6.falhas, 0);
  const doisD100 = rolar(2, 100, 0, rngSequencia([100, 1], 100));
  assert.equal(doisD100.critico, false);
  assert.equal(doisD100.falha, false);
});

test('evento: intensidade 1d100 nas faixas certas', () => {
  assert.equal(intensidadeEvento(1).faixa, 'Leve');
  assert.equal(intensidadeEvento(40).faixa, 'Leve');
  assert.equal(intensidadeEvento(41).faixa, 'Moderado');
  assert.equal(intensidadeEvento(70).faixa, 'Moderado');
  assert.equal(intensidadeEvento(71).faixa, 'Forte');
  assert.equal(intensidadeEvento(90).faixa, 'Forte');
  assert.equal(intensidadeEvento(91).faixa, 'Épico');
  assert.equal(intensidadeEvento(99).faixa, 'Épico');
  assert.match(intensidadeEvento(100).faixa, /LENDÁRIO/);

  const ev = gerarEvento('negativo', rngPara(87, 100));
  assert.equal(ev.tipo, 'negativo');
  assert.equal(ev.d100, 87);
  assert.equal(ev.faixa, 'Forte');
  assert.throws(() => gerarEvento('neutro'), /inválido/);
});

test('formatos visuais: bônus com sinal e barra do contador', () => {
  assert.equal(formatarBonus(3), '+3');
  assert.equal(formatarBonus(0), '+0');
  assert.equal(formatarBonus(-2), '-2');
  assert.equal(barraContador(0), '○○○○○');
  assert.equal(barraContador(2), '●●○○○');
  assert.equal(barraContador(5), '●●●●●');
});

test('5d20: sequência exata na ordem, bônus e total POR DADO', () => {
  const r = rolar(5, 20, 3, rngSequencia([14, 20, 1, 7, 18], 20));
  assert.deepEqual(r.rolagens, [14, 20, 1, 7, 18]);
  assert.deepEqual(
    r.dados.map((d) => [d.indice, d.valor, d.bonus, d.total]),
    [
      [1, 14, 3, 17],
      [2, 20, 3, 23],
      [3, 1, 3, 4],
      [4, 7, 3, 10],
      [5, 18, 3, 21],
    ],
  );
  assert.equal(r.somaDados, 60);
  assert.equal(r.bonusTotal, 15); // +3 em cada um dos 5 dados
  assert.equal(r.total, 75); // soma geral, sem esconder a sequência
  assert.equal(r.criticos, 1);
  assert.equal(r.falhas, 1);
  assert.equal(r.dados[1].critico, true);
  assert.equal(r.dados[2].falha, true);
});

test('sequência formatada: Dado i: valor + bônus = total, 20/1 destacados', () => {
  const r = rolar(5, 20, 3, rngSequencia([14, 20, 1, 7, 18], 20));
  assert.deepEqual(formatarSequencia(r), [
    'Dado 1: **14** +3 = **17**',
    'Dado 2: ☀️🪽 **20** +3 = **23** — **CRÍTICO NATURAL! Sol e asas de luz dourada!**',
    'Dado 3: 💀 **1** +3 = **4** — **FALHA NATURAL! A caveira surge!**',
    'Dado 4: **7** +3 = **10**',
    'Dado 5: **18** +3 = **21**',
  ]);
  // Bônus negativo e zero também aparecem em cada dado.
  const neg = rolar(2, 6, -1, rngSequencia([4, 5], 6));
  assert.deepEqual(formatarSequencia(neg), ['Dado 1: **4** -1 = **3**', 'Dado 2: **5** -1 = **4**']);
  assert.equal(neg.total, 7);
  const zero = rolar(3, 4, 0, rngSequencia([2, 4, 1], 4));
  assert.deepEqual(
    zero.dados.map((d) => d.total),
    [2, 4, 1],
  );
});

test('/d20 com quantidade equivale a Nd20; quantidade inválida é rejeitada', () => {
  const r = rolarD20(2, rngSequencia([20, 20, 5], 20), 3);
  assert.equal(r.quantidade, 3);
  assert.equal(r.criticos, 2);
  assert.deepEqual(
    r.dados.map((d) => d.total),
    [22, 22, 7],
  );
  assert.throws(() => rolar(0, 20), /Quantidade/);
  assert.throws(() => rolar(101, 20), /Quantidade/);
  assert.throws(() => rolar(2.5, 20), /Quantidade/);
});

test('NdX qualquer da sequência padrão (1d5, 1d7, 1d1000000): sequência e bônus por dado', () => {
  const tresD5 = rolar(3, 5, 2, rngSequencia([5, 1, 3], 5));
  assert.deepEqual(formatarSequencia(tresD5), [
    'Dado 1: **5** +2 = **7**',
    'Dado 2: **1** +2 = **3**', // 1 num d5 NÃO é falha natural (só d20)
    'Dado 3: **3** +2 = **5**',
  ]);
  assert.equal(tresD5.criticos, 0);
  assert.equal(tresD5.falhas, 0);
  assert.equal(tresD5.total, 15);

  const umD7 = rolar(1, 7, -1, rngSequencia([7], 7));
  assert.equal(umD7.dados[0].total, 6);
  assert.equal(umD7.critico, false); // máximo de d7 não é crítico

  // Limites da sequência padrão são respeitados na rolagem.
  const d1000 = rolar(2, 1000, 0, rngSequencia([1000, 1], 1000));
  assert.deepEqual(d1000.rolagens, [1000, 1]);
  const dMilhao = rolar(1, 1000000, 0, () => 0.9999999);
  assert.deepEqual(dMilhao.rolagens, [1000000]);
  assert.equal(dMilhao.critico, false); // máximo de d1000000 não é crítico (só 20 no d20)
  assert.throws(() => rolar(1, 1000001), /lados/);
  assert.throws(() => rolar(1, 1), /lados/);
});

function contadorTemporario() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dado-discord-'));
  return { dir, arquivo: path.join(dir, 'counters.json') };
}

test('contador: só sobe em 20/1, evento só no 5º e zera', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const chave = chaveContador('servidor1', 'canal1');

  // Rolagem normal não mexe no contador.
  let estado = c.registrarRolagem(chave, rolarD20(0, rngPara(10, 20)));
  assert.equal(estado.contador, 0);
  assert.equal(estado.disparouEvento, false);

  // 4 críticos (misturando 20 e 1): contador sobe, SEM evento.
  for (const face of [20, 1, 20, 1]) {
    estado = c.registrarRolagem(chave, rolarD20(0, rngPara(face, 20)));
    assert.equal(estado.disparouEvento, false);
  }
  assert.equal(c.ver(chave), 4);

  // 5º crítico sendo 20 → evento POSITIVO, contador zera.
  estado = c.registrarRolagem(chave, rolarD20(0, rngPara(20, 20)), rngPara(55, 100));
  assert.equal(estado.disparouEvento, true);
  assert.equal(estado.evento.tipo, 'positivo');
  assert.equal(estado.evento.d100, 55);
  assert.equal(estado.contador, 0);
  assert.equal(c.ver(chave), 0);
});

test('contador: 5º crítico sendo 1 → evento NEGATIVO', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const chave = chaveContador('servidor1', 'canal1');
  for (let i = 0; i < 4; i++) c.registrarRolagem(chave, rolarD20(0, rngPara(20, 20)));
  const estado = c.registrarRolagem(chave, rolarD20(0, rngPara(1, 20)), rngPara(100, 100));
  assert.equal(estado.disparouEvento, true);
  assert.equal(estado.evento.tipo, 'negativo');
  assert.match(estado.evento.faixa, /LENDÁRIO/);
  assert.equal(c.ver(chave), 0);
});

test('contador é separado por servidor/canal e persiste no arquivo', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const a = chaveContador('servidor1', 'canal1');
  const b = chaveContador('servidor1', 'canal2');
  const dm = chaveContador(null, 'dm1');

  c.registrarRolagem(a, rolarD20(0, rngPara(20, 20)));
  c.registrarRolagem(a, rolarD20(0, rngPara(1, 20)));
  c.registrarRolagem(b, rolarD20(0, rngPara(20, 20)));
  assert.equal(c.ver(a), 2);
  assert.equal(c.ver(b), 1);
  assert.equal(c.ver(dm), 0);

  // Nova instância lendo o mesmo arquivo = bot reiniciado, contador continua.
  const c2 = new ContadorCriticos(arquivo);
  assert.equal(c2.ver(a), 2);
  assert.equal(c2.ver(b), 1);

  // Zerar devolve o valor anterior e persiste.
  assert.equal(c2.zerar(a), 2);
  assert.equal(new ContadorCriticos(arquivo).ver(a), 0);
});

test('contador: vários críticos numa sequência contam todos, na ordem', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const chave = chaveContador('servidor1', 'canal1');

  // 5d20 com 20, 1 e 20: +3 no contador, ainda sem evento.
  let estado = c.registrarRolagem(chave, rolar(5, 20, 0, rngSequencia([20, 7, 1, 12, 20], 20)));
  assert.equal(estado.criticosRegistrados, 3);
  assert.equal(estado.disparouEvento, false);
  assert.deepEqual(estado.eventos, []);
  assert.equal(estado.contador, 3);
  assert.equal(c.ver(chave), 3);

  // Sequência sem 20/1 e dados que não são d20 não mexem no contador.
  estado = c.registrarRolagem(chave, rolar(5, 20, 0, rngSequencia([2, 19, 10, 3, 18], 20)));
  assert.equal(estado.contador, 3);
  estado = c.registrarRolagem(chave, rolar(3, 6, 0, rngSequencia([6, 1, 6], 6)));
  assert.equal(estado.criticosRegistrados, 0);
  assert.equal(estado.contador, 3);
});

test('contador: evento dispara NO MEIO da sequência e a contagem continua', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const chave = chaveContador('servidor1', 'canal1');

  // Contador em 3/5.
  c.registrarRolagem(chave, rolar(3, 20, 0, rngSequencia([20, 1, 20], 20)));
  assert.equal(c.ver(chave), 3);

  // 5d20: Dado 1 (20) → 4/5; Dado 2 (1) → 5º = EVENTO NEGATIVO no meio;
  // Dado 3 normal; Dado 4 (20) → 1/5; Dado 5 (20) → 2/5.
  const resultado = rolar(5, 20, 2, rngSequencia([20, 1, 9, 20, 20], 20));
  const estado = c.registrarRolagem(chave, resultado, rngPara(87, 100));
  assert.equal(estado.contadorAntes, 3);
  assert.equal(estado.criticosRegistrados, 4);
  assert.equal(estado.disparouEvento, true);
  assert.equal(estado.eventos.length, 1);
  assert.equal(estado.eventos[0].tipo, 'negativo'); // o 5º foi o 1 do Dado 2
  assert.equal(estado.eventos[0].dadoIndice, 2);
  assert.equal(estado.eventos[0].valor, 1);
  assert.equal(estado.eventos[0].d100, 87);
  assert.equal(estado.evento, estado.eventos[0]);
  assert.equal(estado.contador, 2); // zerou no meio e os últimos 20 contaram
  assert.equal(c.ver(chave), 2);
  assert.equal(new ContadorCriticos(arquivo).ver(chave), 2); // persistiu

  // A linha do Dado 2 avisa que o evento disparou ali.
  const linhas = formatarSequencia(resultado, estado.eventos);
  assert.match(linhas[1], /EVENTO NEGATIVO disparou aqui/);
  assert.doesNotMatch(linhas[0], /EVENTO/);
  assert.doesNotMatch(linhas[3], /EVENTO/);
});

test('contador: 5º sendo 20 no meio → evento POSITIVO; dois eventos na mesma rolagem', () => {
  const { arquivo } = contadorTemporario();
  const c = new ContadorCriticos(arquivo);
  const chave = chaveContador('servidor1', 'canal1');

  // Contador em 4/5; 3d20 começando com 20: evento positivo já no Dado 1,
  // depois 1 e 20 contam de novo → termina em 2/5.
  for (let i = 0; i < 4; i++) c.registrarRolagem(chave, rolarD20(0, rngPara(1, 20)));
  let estado = c.registrarRolagem(
    chave,
    rolar(3, 20, 0, rngSequencia([20, 1, 20], 20)),
    rngPara(55, 100),
  );
  assert.equal(estado.eventos.length, 1);
  assert.equal(estado.eventos[0].tipo, 'positivo');
  assert.equal(estado.eventos[0].dadoIndice, 1);
  assert.equal(estado.contador, 2);

  // Sequência longa de críticos: 10d20 todos 20 a partir de 2/5 →
  // evento no Dado 3 (2+3=5), outro no Dado 8, termina em 2/5.
  const dez = rolar(10, 20, 0, rngSequencia(Array(10).fill(20), 20));
  estado = c.registrarRolagem(chave, dez, rngSequencia([30, 95], 100));
  assert.equal(estado.criticosRegistrados, 10);
  assert.deepEqual(
    estado.eventos.map((e) => [e.dadoIndice, e.tipo, e.d100]),
    [
      [3, 'positivo', 30],
      [8, 'positivo', 95],
    ],
  );
  assert.equal(estado.contador, 2);
  assert.equal(c.ver(chave), 2);
});
