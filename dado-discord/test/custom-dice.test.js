'use strict';

/** Testes dos dados customizados salvos — sem Discord, sem token. */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  DadosCustomizados,
  chaveServidor,
  normalizarNome,
  descreverDado,
  MAX_POR_SERVIDOR,
} = require('../src/custom-dice');
const { rolar, formatarSequencia } = require('../src/dice');

function arquivoTemporario() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dado-discord-'));
  return path.join(dir, 'custom-dice.json');
}

test('criar/buscar/listar: dado customizado salvo por servidor', () => {
  const arquivo = arquivoTemporario();
  const dados = new DadosCustomizados(arquivo);
  const srv = chaveServidor('servidor1', 'canal1');

  const { dado, substituido } = dados.criar(srv, 'Destino', { lados: 5, quantidade: 3, bonus: 2 });
  assert.equal(substituido, false);
  assert.deepEqual(dado, { nome: 'destino', quantidade: 3, lados: 5, bonus: 2 });
  assert.equal(descreverDado(dado), '3d5 +2/dado');

  // Busca ignora caixa/espaços; padrão de quantidade/bônus é 1/0.
  assert.deepEqual(dados.buscar(srv, '  DESTINO '), dado);
  dados.criar(srv, 'sorte', { lados: 7 });
  assert.deepEqual(dados.buscar(srv, 'sorte'), { nome: 'sorte', quantidade: 1, lados: 7, bonus: 0 });
  assert.equal(descreverDado(dados.buscar(srv, 'sorte')), '1d7');
  assert.deepEqual(
    dados.listar(srv).map((d) => d.nome),
    ['destino', 'sorte'],
  );
  assert.equal(dados.buscar(srv, 'inexistente'), null);

  // Persistiu: nova instância (bot reiniciado) enxerga os mesmos dados.
  const relido = new DadosCustomizados(arquivo);
  assert.deepEqual(relido.buscar(srv, 'destino'), dado);
});

test('usar o dado salvo via /dado usar (sequência + bônus por dado)', () => {
  const dados = new DadosCustomizados(arquivoTemporario());
  const srv = chaveServidor('servidor1', 'canal1');
  dados.criar(srv, 'destino', { lados: 5, quantidade: 3, bonus: 2 });
  const salvo = dados.buscar(srv, 'destino');

  let i = 0;
  const rng = () => [0.9, 0.1, 0.5][i++]; // faces 5, 1, 3 no d5
  const r = rolar(salvo.quantidade, salvo.lados, salvo.bonus, rng);
  assert.deepEqual(formatarSequencia(r), [
    'Dado 1: **5** +2 = **7**',
    'Dado 2: **1** +2 = **3**',
    'Dado 3: **3** +2 = **5**',
  ]);
});

test('substituir pelo mesmo nome, remover e isolamento entre servidores', () => {
  const arquivo = arquivoTemporario();
  const dados = new DadosCustomizados(arquivo);
  const a = chaveServidor('servidorA', 'canal1');
  const b = chaveServidor('servidorB', 'canal1');
  const dm = chaveServidor(null, 'dm1');

  dados.criar(a, 'destino', { lados: 5 });
  const { substituido } = dados.criar(a, 'destino', { lados: 9, quantidade: 2 });
  assert.equal(substituido, true);
  assert.deepEqual(dados.buscar(a, 'destino'), { nome: 'destino', quantidade: 2, lados: 9, bonus: 0 });
  assert.equal(dados.listar(a).length, 1); // substituiu, não duplicou

  // Outro servidor e a DM não enxergam o dado do servidor A.
  assert.equal(dados.buscar(b, 'destino'), null);
  assert.deepEqual(dados.listar(dm), []);
  dados.criar(b, 'destino', { lados: 3 });
  assert.equal(dados.buscar(b, 'destino').lados, 3);
  assert.equal(dados.buscar(a, 'destino').lados, 9);

  assert.equal(dados.remover(a, 'Destino').lados, 9);
  assert.equal(dados.buscar(a, 'destino'), null);
  assert.equal(dados.remover(a, 'destino'), null); // já não existe
  assert.equal(new DadosCustomizados(arquivo).buscar(b, 'destino').lados, 3);
});

test('validação: nome, lados, quantidade, bônus e limite por servidor', () => {
  const dados = new DadosCustomizados(arquivoTemporario());
  const srv = chaveServidor('servidor1', 'canal1');

  assert.equal(normalizarNome('  Dado do Destino '), 'dado do destino');
  assert.equal(normalizarNome(''), null);
  assert.equal(normalizarNome('!!!'), null);
  assert.equal(normalizarNome('a'.repeat(25)), null);
  assert.throws(() => dados.criar(srv, '!!!', { lados: 5 }), /Nome inválido/);
  assert.throws(() => dados.criar(srv, 'x', { lados: 1 }), /Lados/);
  assert.equal(dados.criar(srv, 'gigante', { lados: 1000000 }).dado.lados, 1000000); // atalho salvo também vai até 1.000.000
  dados.remover(srv, 'gigante'); // não conta pro limite testado abaixo
  assert.throws(() => dados.criar(srv, 'x', { lados: 1000001 }), /Lados/);
  assert.throws(() => dados.criar(srv, 'x', { lados: 5, quantidade: 101 }), /Quantidade/);
  assert.throws(() => dados.criar(srv, 'x', { lados: 5, bonus: 101 }), /Bônus/);

  for (let i = 0; i < MAX_POR_SERVIDOR; i++) dados.criar(srv, `dado${i}`, { lados: 6 });
  assert.throws(() => dados.criar(srv, 'um a mais', { lados: 6 }), /já tem/);
  // Substituir um existente continua permitido mesmo com a lista cheia.
  assert.equal(dados.criar(srv, 'dado0', { lados: 8 }).substituido, true);
});
