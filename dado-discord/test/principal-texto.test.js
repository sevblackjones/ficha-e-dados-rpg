'use strict';

/**
 * Regressão da apresentação (Severus 22:03/22:04): o PRINCIPAL é texto
 * simples digitado no chat ("1d20", "5d20", "1d20+5", "1d5",
 * "1d999999", "5d12345+3") — a sequência padrão completa 1d2 até
 * 1d1.000.000 já existe sem configurar/criar antes; dado criado é só
 * atalho salvo com nome e slash é extra. Lê os arquivos como texto:
 * sem Discord, sem token, sem discord.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const ler = (p) => fs.readFileSync(path.join(raiz, p), 'utf8');

test('principal é texto simples no chat; slash é extra; sequência 1d2..1d1.000.000', () => {
  const comandos = ler('src/commands.js');
  const index = ler('src/index.js');
  const embeds = ler('src/embeds.js');
  const readme = ler('README.md');

  // Listener de mensagens com as intents do texto simples + fallback.
  assert.match(index, /GatewayIntentBits\.GuildMessages/);
  assert.match(index, /GatewayIntentBits\.MessageContent/);
  assert.match(index, /Events\.MessageCreate/);
  assert.match(index, /ehErroIntentNaoPermitida/);
  assert.match(index, /AVISO_MESSAGE_CONTENT/);
  // Mesma resposta pros dois caminhos (função compartilhada).
  assert.match(index, /responderRolagemMensagem/);
  assert.match(index, /responderRolagemInteracao/);

  // Slash continua existindo como extra (sem /rolar).
  for (const nome of ['d20', 'dado', 'criar', 'usar', 'listar', 'remover', 'evento', 'contador']) {
    assert.match(comandos, new RegExp(`setName\\('${nome}'\\)`), `slash /${nome} (extra) sumiu`);
  }
  assert.doesNotMatch(comandos, /setName\('rolar'\)/);
  assert.match(comandos, /setMaxValue\(1000000\)/); // atalho salvo até 1.000.000
  assert.doesNotMatch(comandos, /único jeito|Outros dados só aqui|Dado padrão \(único\)/);
  assert.doesNotMatch(index, /padrão é só o|padrão segue sendo só/);
  assert.doesNotMatch(embeds, /padrão é só o/);

  // 🗑 no remover: comandos, textos/embeds do bot e README.
  assert.match(comandos, /🗑 Apaga um dado customizado/);
  assert.match(index, /🗑 \\`\/dado remover/);
  assert.match(embeds, /🗑 \\`\/dado remover/);
  assert.match(readme, /🗑 `\/dado remover/);

  // README: principal texto simples, exemplos, sequência padrão completa,
  // atalho salvo, intent privilegiada passo a passo e permissões.
  assert.match(readme, /[Pp]rincipal[^\n]*texto simples/);
  for (const exemplo of ['1d20', '5d20', '1d20+5', '1d5', '1d999999', '5d12345+3']) {
    assert.ok(readme.includes(exemplo), `README sem exemplo ${exemplo}`);
  }
  assert.match(readme, /1d2[^\n]*1d1\.000\.000/);
  assert.match(readme, /sem (precisar )?(criar|configurar)/);
  assert.match(readme, /atalhos? salvos?/);
  assert.match(readme, /Message Content Intent/);
  assert.match(readme, /Privileged Gateway Intents/);
  assert.match(readme, /Save Changes/);
  assert.match(readme, /52224/);
  assert.doesNotMatch(readme, /padrão é só o 1d20|único jeito de ter dado|Intents privilegiadas: nenhuma/);

  // Descrições slash dentro do limite do Discord (100 caracteres).
  for (const [, descricao] of comandos.matchAll(/setDescription\('([^']*)'\)/g)) {
    assert.ok(descricao.length <= 100, `descrição longa demais (${descricao.length}): ${descricao}`);
  }
});
