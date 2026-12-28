'use strict';

/**
 * Comando PRINCIPAL: texto simples no chat ("1d20", "5d20", "1d20+5",
 * "1d5", "1d999999", "5d12345+3") — parser estrito + integração simulada
 * (mensagem falsa, sem Discord/token/discord.js). A resposta simulada
 * usa as peças reais (contador, sequência formatada, GIF); no bot, quem
 * monta embed+GIF é a mesma função do slash (extra), no index.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  interpretarComandoTexto,
  deveIgnorarMensagem,
  ehErroIntentNaoPermitida,
  AVISO_MESSAGE_CONTENT,
  criarManipuladorMensagemTexto,
} = require('../src/comando-texto');
const { formatarSequencia, formatarNumero, dadoPadraoExiste } = require('../src/dice');
const { ContadorCriticos, chaveContador } = require('../src/counter');
const { gerarGifRolagem, escalaQueCabe, larguraTexto } = require('../src/animacao');

test('parser: formatos principais (1d20, 5d20, 1d20+5, 1d5, d20)', () => {
  assert.equal(interpretarComandoTexto('1d20').notacao, '1d20');
  assert.equal(interpretarComandoTexto('5d20').notacao, '5d20');
  assert.equal(interpretarComandoTexto('1d20+5').notacao, '1d20+5');
  assert.equal(interpretarComandoTexto('1d20-2').notacao, '1d20-2');
  assert.equal(interpretarComandoTexto('1d5').notacao, '1d5');
  assert.equal(interpretarComandoTexto('d20').notacao, '1d20');
  assert.equal(interpretarComandoTexto('  5d20+3  ').notacao, '5d20+3');
  assert.equal(interpretarComandoTexto('1D20').notacao, '1d20');
  assert.equal(interpretarComandoTexto('1d20+0').bonus, 0);
  assert.equal(interpretarComandoTexto('1d20-0').notacao, '1d20'); // sem -0
});

test('parser: sequência padrão 1d2..1d1.000.000 sem criar antes', () => {
  assert.equal(dadoPadraoExiste(2), true);
  assert.equal(dadoPadraoExiste(999999), true);
  assert.equal(dadoPadraoExiste(1000000), true);
  assert.equal(dadoPadraoExiste(1000001), false);
  assert.equal(dadoPadraoExiste(1), false);
  assert.equal(interpretarComandoTexto('1d2').notacao, '1d2');
  assert.equal(interpretarComandoTexto('1d999999').notacao, '1d999999');
  assert.equal(interpretarComandoTexto('5d12345+3').notacao, '5d12345+3');
  assert.equal(interpretarComandoTexto('20d1000000+100').notacao, '20d1000000+100');
  assert.equal(interpretarComandoTexto('1d1000001'), null); // acima do teto
});

test('parser estrito: o que não casa exatamente é ignorado (anti-spam)', () => {
  for (const lixo of [
    'rola 1d20', '1d20 ataque', 'ataque 1d20', '1d20!', '!1d20', '/d20',
    '1d20++5', '1d20+', '1d20 5', '1d20+',
    '0d20', '101d20', '60d20 60d6', '1d1', '1d0', '1d20+101', '1d20-101', 'd', '20',
    '1x20', '1dd20', '', '   ', 'oi',
  ]) {
    assert.equal(interpretarComandoTexto(lixo), null, `deveria ignorar: ${JSON.stringify(lixo)}`);
  }
  assert.equal(interpretarComandoTexto(null), null);
  assert.equal(interpretarComandoTexto(undefined), null);
  assert.equal(interpretarComandoTexto(20), null);
});

test('ignora bot/próprio bot/webhook/sistema/DM; pessoa no servidor passa', () => {
  const base = { guildId: 'srv', channelId: 'canal', author: { id: 'u1', bot: false } };
  assert.equal(deveIgnorarMensagem(base, 'bot1'), false);
  assert.equal(deveIgnorarMensagem({ ...base, author: { id: 'u2', bot: true } }, 'bot1'), true);
  assert.equal(deveIgnorarMensagem({ ...base, author: { id: 'bot1', bot: false } }, 'bot1'), true);
  assert.equal(deveIgnorarMensagem({ ...base, webhookId: 'w1' }, 'bot1'), true);
  assert.equal(deveIgnorarMensagem({ ...base, system: true }, 'bot1'), true);
  assert.equal(deveIgnorarMensagem({ ...base, guildId: null }, 'bot1'), true); // DM: só slash
  assert.equal(deveIgnorarMensagem(null), true);
  assert.equal(deveIgnorarMensagem({ guildId: 'srv' }), true);
});

test('sem Message Content Intent: reconhece o erro e avisa o passo a passo', () => {
  assert.equal(ehErroIntentNaoPermitida({ code: 'DisallowedIntents', message: 'x' }), true);
  assert.equal(ehErroIntentNaoPermitida(new Error('Used disallowed intents')), true);
  assert.equal(ehErroIntentNaoPermitida(new Error('token inválido')), false);
  assert.match(AVISO_MESSAGE_CONTENT, /Message Content Intent/);
  assert.match(AVISO_MESSAGE_CONTENT, /Privileged Gateway Intents/);
  assert.match(AVISO_MESSAGE_CONTENT, /Save Changes/);
  assert.match(AVISO_MESSAGE_CONTENT, /Reinicie o bot/);
});

// ---- Integração simulada -------------------------------------------------

function rngFila(valores) {
  let i = 0;
  return () => valores[i++ % valores.length];
}
const rngFaces = (faces, lados) => rngFila(faces.map((f) => (f - 0.5) / lados));

function mensagemFalsa(content, extras = {}) {
  const respostas = [];
  return {
    content,
    guildId: 'srv1',
    channelId: 'canal1',
    author: { id: 'u1', bot: false, username: 'Severus', displayAvatarURL: () => null },
    member: { displayName: 'Severus' },
    client: { user: { id: 'bot1' } },
    respostas,
    async reply(payload) { respostas.push(payload); return payload; },
    ...extras,
  };
}

/** Responder simulado com as peças reais: contador + sequência + GIF. */
function responderSimulado(contador) {
  return async ({ message, resultado }) => {
    const estado = contador.registrarRolagem(chaveContador(message.guildId, message.channelId), resultado);
    const gif = gerarGifRolagem(resultado, estado.eventos);
    await message.reply({
      embeds: [{
        descricao: formatarSequencia(resultado, estado.eventos).join('\n'),
        rodape: `${estado.contador}/5`,
        eventos: estado.eventos,
      }],
      files: [{ name: 'rolagem.gif', gif }],
    });
  };
}

function contadorTemporario() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dado-texto-'));
  return new ContadorCriticos(path.join(dir, 'counters.json'));
}

test('integração: "5d20+3" responde sequência na ordem, bônus/total, ☀️/💀, evento no 5º e GIF', async () => {
  const contador = contadorTemporario();
  // Contador já em 3/5: Dado 2 (20) vai a 4, Dado 3 (1) é o 5º -> evento
  // negativo no meio da sequência, contador zera.
  contador.dados[chaveContador('srv1', 'canal1')] = 3;
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: responderSimulado(contador),
    rng: rngFaces([14, 20, 1, 7, 18], 20),
  });
  const msg = mensagemFalsa('5d20+3');
  assert.equal(await manipular(msg), true);
  assert.equal(msg.respostas.length, 1);
  const { descricao, rodape, eventos } = msg.respostas[0].embeds[0];
  assert.deepEqual(descricao.split('\n'), [
    'Dado 1: **14** +3 = **17**',
    'Dado 2: ☀️🪽 **20** +3 = **23** — **CRÍTICO NATURAL! Sol e asas de luz dourada!**',
    'Dado 3: 💀 **1** +3 = **4** — **FALHA NATURAL! A caveira surge!** 💀 **EVENTO NEGATIVO disparou aqui!**',
    'Dado 4: **7** +3 = **10**',
    'Dado 5: **18** +3 = **21**',
  ]);
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].tipo, 'negativo');
  assert.equal(eventos[0].dadoIndice, 3);
  assert.equal(rodape, '0/5');
  const gif = msg.respostas[0].files[0].gif;
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
});

test('integração: "1d999999" e "5d12345+3" rolam sem criar antes; número grande formatado', async () => {
  const contador = contadorTemporario();
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: responderSimulado(contador),
    rng: () => 0.9999999, // topo do dado
  });
  const msg1 = mensagemFalsa('1d999999');
  assert.equal(await manipular(msg1), true);
  assert.match(msg1.respostas[0].embeds[0].descricao, /Dado 1: \*\*999\.999\*\* \+0 = \*\*999\.999\*\*/);
  assert.equal(msg1.respostas[0].embeds[0].rodape, '0/5'); // não é d20: sem crítico/contador
  assert.equal(msg1.respostas[0].files[0].gif.subarray(0, 6).toString(), 'GIF89a');

  const msg2 = mensagemFalsa('5d12345+3');
  assert.equal(await manipular(msg2), true);
  const linhas = msg2.respostas[0].embeds[0].descricao.split('\n');
  assert.equal(linhas.length, 5);
  assert.equal(linhas[0], 'Dado 1: **12.345** +3 = **12.348**');
  assert.equal(linhas[4], 'Dado 5: **12.345** +3 = **12.348**');
  assert.equal(formatarNumero(1000000), '1.000.000');
});

test('integração: conversa normal e bot não geram resposta (sem spam)', async () => {
  let chamou = 0;
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: async () => { chamou += 1; },
    rng: () => 0.5,
  });
  for (const msg of [
    mensagemFalsa('oi gente, rola 1d20 aí'),
    mensagemFalsa('1d20 ataque'),
    mensagemFalsa('1d20', { author: { id: 'outro-bot', bot: true, username: 'Bot' } }),
    mensagemFalsa('1d20', { author: { id: 'bot1', bot: true, username: 'Eu' } }),
    mensagemFalsa('1d20', { guildId: null }),
  ]) {
    assert.equal(await manipular(msg), false);
    assert.equal(msg.respostas.length, 0);
  }
  assert.equal(chamou, 0);
});

test('integração: conteúdo vazio (sem intent) avisa uma vez só, sem responder', async () => {
  let avisos = 0;
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: async () => { throw new Error('não deveria responder'); },
    aoConteudoVazio: () => { avisos += 1; },
  });
  assert.equal(await manipular(mensagemFalsa('')), false);
  assert.equal(await manipular(mensagemFalsa('')), false);
  assert.equal(avisos, 1);
});

test('integração: erro ao responder é logado, sem segunda mensagem nem quebra', async () => {
  const erros = [];
  const manipular = criarManipuladorMensagemTexto({
    responderRolagem: async () => { throw new Error('sem permissão'); },
    logger: { error: (...args) => erros.push(args.join(' ')) },
  });
  const msg = mensagemFalsa('1d20');
  assert.equal(await manipular(msg), true); // era comando; tentou e logou
  assert.equal(msg.respostas.length, 0);
  assert.match(erros[0], /1d20/);
});

test('GIF: número gigante encolhe pra caber no dado (valor e bônus=total)', () => {
  for (const [str, larguraMax, escalaMax] of [
    ['1000000', 92, 8], ['999999', 92, 8], ['+100=1000100', 92, 3],
    ['12345', 64, 4], ['=12348', 64, 3], ['20D1000000  +100/DADO', 304, 2],
  ]) {
    const escala = escalaQueCabe(str, larguraMax, escalaMax);
    assert.ok(escala >= 1 && escala <= escalaMax);
    assert.ok(larguraTexto(str, escala) <= larguraMax, `${str} vazou: ${larguraTexto(str, escala)} > ${larguraMax}`);
  }
  // E o GIF inteiro de dado gigante gera sem quebrar.
  const { rolar } = require('../src/dice');
  const gif = gerarGifRolagem(rolar(20, 1000000, 100, () => 0.9999999), []);
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
});
