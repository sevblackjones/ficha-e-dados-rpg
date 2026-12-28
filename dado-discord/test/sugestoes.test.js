'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { interpretarSugestaoTexto, urlSugestao, limparTexto, RegistroSugestoes, textoRespostaSugestao } = require('../src/sugestoes');
const { criarManipuladorMensagemTexto } = require('../src/comando-texto');
const { comandos } = require('../src/commands');

test('texto simples: sugestao / sugestão / melhoria / problema', () => {
  assert.deepStrictEqual(interpretarSugestaoTexto('sugestao'), { tipo: 'melhoria', texto: '' });
  assert.deepStrictEqual(interpretarSugestaoTexto('sugestão adicionar dado de destino'), { tipo: 'melhoria', texto: 'adicionar dado de destino' });
  assert.deepStrictEqual(interpretarSugestaoTexto('melhoria: botão maior'), { tipo: 'melhoria', texto: 'botão maior' });
  assert.deepStrictEqual(interpretarSugestaoTexto('problema o GIF não aparece'), { tipo: 'problema', texto: 'o GIF não aparece' });
  assert.strictEqual(interpretarSugestaoTexto('1d20'), null);
  assert.strictEqual(interpretarSugestaoTexto('oi pessoal'), null);
});

test('URL oficial pré-preenchida, menções removidas', () => {
  const url = urlSugestao('melhoria', 'adicionar @everyone dado', '1.2.0');
  assert.ok(url.startsWith('https://github.com/sevblackjones/ficha-e-dados-rpg/issues/new?'));
  const u = new URL(url);
  assert.strictEqual(u.searchParams.get('template'), 'pedir-adicao.yml');
  assert.ok(!u.searchParams.get('body').includes('@everyone'));
  assert.strictEqual(new URL(urlSugestao('problema', 'quebrou')).searchParams.get('template'), 'reportar-problema.yml');
  assert.strictEqual(limparTexto('<@123> oi'), '(menção removida) oi');
});

test('registro local sanitizado e limitado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sug-'));
  const reg = new RegistroSugestoes(path.join(dir, 'sugestoes.json'));
  reg.registrar({ tipo: 'melhoria', texto: 'x'.repeat(900), autor: 'player', guildId: '1', channelId: '2' });
  const lidos = reg.ler();
  assert.strictEqual(lidos.length, 1);
  assert.strictEqual(lidos[0].texto.length, 500);
});

test('manipulador responde sugestão sem rolar dado', async () => {
  let recebeu = null;
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: async () => { throw new Error('não devia rolar'); },
    responderSugestao: async ({ sugestao }) => { recebeu = sugestao; },
  });
  const msg = { content: 'sugestao mais cores no dado', author: { bot: false, id: '9' }, guildId: '1', client: { user: { id: 'bot' } } };
  assert.strictEqual(await manipular(msg), true);
  assert.deepStrictEqual(recebeu, { tipo: 'melhoria', texto: 'mais cores no dado' });
});

test('slash /sugestao existe e resposta traz o link', () => {
  assert.ok(comandos.some((c) => c.name === 'sugestao'));
  assert.ok(textoRespostaSugestao('melhoria', 'oi', '1.2.0').includes('github.com/sevblackjones/ficha-e-dados-rpg/issues/new'));
});
