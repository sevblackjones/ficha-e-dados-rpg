'use strict';

/**
 * Comando PRINCIPAL do bot: texto simples digitado no chat do servidor.
 *
 * A pessoa digita a mensagem inteira — e só ela — num destes formatos:
 *   1d20      5d20      1d20+5      1d20-2      1d5      d20 (= 1d20)
 *   1d999999  5d12345+3   (qualquer 1dX da sequência padrão, abaixo)
 * e o bot responde com a mesma rolagem do slash (extra): sequência
 * exata na ordem (Dado 1..N), bônus/total por dado, ☀️🪽 no 20 natural,
 * 💀 no 1 natural, contador de evento 0/5 (evento só no 5º crítico) e
 * o GIF animado. Quem monta essa resposta é o index.js (função
 * compartilhada com o slash); aqui fica só o parser estrito e o
 * manipulador de mensagem, testáveis sem Discord e sem token.
 *
 * Parser ESTRITO de propósito (anti-spam): a mensagem inteira (depois
 * do trim das pontas) tem que casar exatamente com NdX, NdX+B ou NdX-B
 * (N opcional: d20 = 1d20). Qualquer outra coisa — "rola 1d20",
 * "1d20 ataque", "1d20!" — é ignorada em
 * silêncio: o bot não responde, não reclama, não polui o chat.
 * Sequência padrão completa já na memória do dado: qualquer 1dX de
 * 1d2 até 1d1.000.000 funciona por padrão, sem players/mestre
 * configurarem nem criarem antes (é faixa/regra, não cadastro item a
 * item). Dado criado é só atalho salvo com nome.
 * Combinações de grupos (2d20+5 3d6, 1d20+1d6, 1d20-1d6) já vêm
 * programadas. Limites: 1–20 grupos, 1–100 dados no total, X 2–1.000.000, bônus
 * -100..+100 (bônus POR DADO, como no slash: 5d20+3 soma +3 em cada).
 * Mensagem de bot (inclusive a do próprio bot), de webhook, de sistema
 * ou fora de servidor (DM) também é ignorada.
 *
 * Pra ler o texto, o bot pede as intents GuildMessages + MessageContent
 * (ver index.js). Message Content Intent é privilegiada: precisa ser
 * ATIVADA no Developer Portal (passo a passo no README). Sem ela, o
 * login com a intent é recusado ("disallowed intents") e o index.js
 * avisa no log e sobe só com o slash (extra) — texto simples fica
 * desativado até ativar a intent e reiniciar o bot.
 */

const { rolarCombinacao, LIMITES_DADO, dadoPadraoExiste, notacaoCombinacao } = require('./dice');
const { interpretarSugestaoTexto } = require('./sugestoes');

const LIMITES_TEXTO = { ...LIMITES_DADO };

/**
 * TODAS as combinações já programadas, sem configurar nada.
 * Gramática da mensagem inteira (anti-spam: conversa continua ignorada):
 *
 *   combinação := grupo (separador grupo)*
 *   grupo      := [sinal] [N] d X [bônus empilhado]
 *   separador  := espaço | vírgula | ponto-e-vírgula | + | -
 *   bônus      := (+|-) número   (vale POR DADO; pode empilhar: +5-2 = +3)
 *
 * Exemplos: 1d20 · 5d20 · 1D20 · 5 d20 · d20 · 1d20+5 · 1d20 + 5 ·
 * 2d20+5 3d6 · 1d20+1d6 · 1d20-1d6 · 1d20, 3d6; 1d4 · 1d2 ·
 * 1d1000000 · 1d1.000.000 · 100d20.
 * Limites: 1–20 grupos, 1–100 dados NO TOTAL, lados 2–1.000.000,
 * bônus final -100..+100 por dado. Fora disso: silêncio.
 * Ambiguidade resolvida: "+5" depois do dado é bônus; "+1d6"/"+d6"
 * é grupo novo somado; "-1d6" é grupo subtraído.
 */
function interpretarComandoTexto(texto) {
  if (typeof texto !== 'string') return null;
  const t = texto.trim();
  if (!t || t.length > 500) return null;
  // Só dígitos, d/D, sinais, separadores e ponto de milhar: conversa fora.
  if (!/^[\d\s,;+\-.dD]+$/.test(t)) return null;

  let i = 0;
  const grupos = [];
  const pularEspacos = () => { while (i < t.length && /\s/.test(t[i])) i++; };
  const lerNumero = () => {
    // Aceita milhar com ponto: 1.000.000. Retorna null se não houver número.
    const m = t.slice(i).match(/^\d{1,3}(?:\.\d{3})+|^\d+/);
    if (!m) return null;
    i += m[0].length;
    return Number(m[0].replace(/\./g, ''));
  };
  // Espia, sem consumir: a partir de `pos`, há sinal+número+d (grupo novo)?
  const espiarGrupoAposSinal = (pos) => {
    let j = pos;
    if (t[j] !== '+' && t[j] !== '-') return false;
    j++;
    while (j < t.length && /\s/.test(t[j])) j++;
    const m = t.slice(j).match(/^\d+/);
    if (m) j += m[0].length;
    while (j < t.length && /\s/.test(t[j])) j++;
    return t[j] === 'd' || t[j] === 'D';
  };

  let sinalGrupo = 1;
  let primeiro = true;
  while (i < t.length) {
    // Separadores entre grupos: espaços, vírgula, ponto-e-vírgula.
    let separou = false;
    while (i < t.length && /[\s,;]/.test(t[i])) { i++; separou = true; }
    if (i >= t.length) break;
    if (!primeiro && !separou && t[i] !== '+' && t[i] !== '-') return null;

    // Sinal do grupo (+ soma, - subtrai). No primeiro grupo, só "-" faz
    // sentido (ex.: -1d6); "+" inicial também é aceito.
    sinalGrupo = 1;
    if (t[i] === '+' || t[i] === '-') {
      sinalGrupo = t[i] === '-' ? -1 : 1;
      i++;
      pularEspacos();
    }

    // [N] d X — N opcional (d20 = 1d20), espaços permitidos (5 d 20).
    let quantidade = lerNumero();
    pularEspacos();
    if (t[i] !== 'd' && t[i] !== 'D') return null;
    i++;
    pularEspacos();
    const lados = lerNumero();
    if (lados === null) return null;
    if (quantidade === null) quantidade = 1;

    // Bônus empilhado: (+|-)número que NÃO é grupo novo (sem d depois).
    let bonus = 0;
    for (;;) {
      const antes = i;
      pularEspacos();
      if ((t[i] === '+' || t[i] === '-') && !espiarGrupoAposSinal(i)) {
        const sinalBonus = t[i] === '-' ? -1 : 1;
        i++;
        pularEspacos();
        const valorBonus = lerNumero();
        if (valorBonus === null) return null;
        bonus += sinalBonus * valorBonus;
      } else {
        i = antes;
        break;
      }
    }

    if (quantidade < LIMITES_TEXTO.quantidadeMin || quantidade > LIMITES_TEXTO.quantidadeMax) return null;
    if (!dadoPadraoExiste(lados)) return null;
    if (bonus < LIMITES_TEXTO.bonusMin || bonus > LIMITES_TEXTO.bonusMax) return null;
    grupos.push({ quantidade, lados, bonus: bonus + 0, sinal: sinalGrupo });
    if (grupos.length > LIMITES_TEXTO.gruposMax) return null;
    primeiro = false;
  }

  if (!grupos.length) return null;
  const totalDados = grupos.reduce((a, g) => a + g.quantidade, 0);
  if (totalDados > LIMITES_TEXTO.dadosTotalMax) return null;

  const notacao = notacaoCombinacao(grupos);
  const unico = grupos.length === 1 ? grupos[0] : null;
  return {
    grupos,
    quantidade: totalDados,
    lados: unico ? unico.lados : null,
    bonus: unico ? unico.bonus : 0,
    notacao,
  };
}

/**
 * Esta mensagem deve ser ignorada antes mesmo do parser?
 * - sem autor, autor bot (inclui o próprio bot e qualquer outro),
 *   webhook ou mensagem de sistema: ignora (nunca responder a bot).
 * - fora de servidor (DM): ignora — o texto simples é no chat do
 *   servidor (intent GuildMessages); em DM continua o slash (extra).
 * `botUserId` é opcional: se informado, a mensagem do próprio bot é
 * ignorada mesmo que `author.bot` venha faltando (defesa extra).
 */
function deveIgnorarMensagem(message, botUserId = null) {
  if (!message || !message.author) return true;
  if (message.author.bot) return true;
  if (botUserId && message.author.id === botUserId) return true;
  if (message.webhookId) return true;
  if (message.system) return true;
  if (!message.guildId) return true;
  return false;
}

/** O erro de login é a intent privilegiada não ativada no Portal? */
function ehErroIntentNaoPermitida(erro) {
  if (!erro) return false;
  return erro.code === 'DisallowedIntents' || /disallowed intents/i.test(String(erro.message || erro));
}

/** Aviso (log) quando falta ativar a Message Content Intent. */
const AVISO_MESSAGE_CONTENT = [
  '⚠️ Message Content Intent NÃO ativada: o comando principal de texto simples',
  '   (digitar 1d20, 5d20, 1d20+5, 1d5 no chat) fica DESATIVADO.',
  '   O bot subiu só com os comandos slash (extra). Pra ativar o texto simples:',
  '   1. Acesse https://discord.com/developers/applications e abra o app do bot.',
  '   2. Menu lateral: Bot → seção "Privileged Gateway Intents".',
  '   3. Ligue "Message Content Intent" e clique em "Save Changes".',
  '   4. Reinicie o bot (Ctrl+C e npm start de novo).',
].join('\n');

/**
 * Cria o manipulador do evento MessageCreate.
 *
 * Dependências injetadas (testável sem discord.js):
 * - responderRolagem({ message, resultado, comando }): monta e envia a
 *   resposta (no index.js é a MESMA função do slash: embed sequência
 *   Dado 1..N, bônus/total por dado, ☀️🪽/💀, contador/evento e GIF).
 * - rng: gerador injetável pra teste (padrão Math.random).
 * - aoConteudoVazio(message): chamado UMA vez se chegar mensagem de
 *   pessoa em servidor com conteúdo vazio — sinal de que o bot subiu
 *   sem a Message Content Intent (o index.js só liga isso nesse modo
 *   degradado, pra avisar no log sem spammar).
 * - logger: onde logar erro de resposta (padrão console).
 *
 * Retorna async (message) => boolean: true se era um comando de texto
 * (respondeu ou tentou responder), false se ignorou em silêncio.
 * Erro ao responder é logado e NÃO gera segunda mensagem (anti-spam).
 */
function criarManipuladorMensagemTexto({ responderRolagem, responderSugestao = null, rng = Math.random, aoConteudoVazio = null, logger = console } = {}) {
  if (typeof responderRolagem !== 'function') {
    throw new Error('criarManipuladorMensagemTexto precisa de responderRolagem({ message, resultado, comando }).');
  }
  let avisouConteudoVazio = false;

  return async function manipularMensagemTexto(message) {
    const botUserId = message?.client?.user?.id || null;
    if (deveIgnorarMensagem(message, botUserId)) return false;

    const conteudo = typeof message.content === 'string' ? message.content : '';
    if (conteudo === '') {
      // Sem Message Content Intent o Discord entrega o evento com o
      // conteúdo vazio: avisa uma vez no log (nunca no chat).
      if (aoConteudoVazio && !avisouConteudoVazio) {
        avisouConteudoVazio = true;
        aoConteudoVazio(message);
      }
      return false;
    }

    // Pedir melhoria / reportar problema (bem visível, igual na ficha):
    // "sugestao", "sugestão <pedido>", "melhoria <pedido>", "problema <o que quebrou>".
    const sugestao = interpretarSugestaoTexto(conteudo);
    if (sugestao && responderSugestao) {
      try { await responderSugestao({ message, sugestao }); }
      catch (erro) { logger.error('Erro ao responder sugestão:', erro); }
      return true;
    }

    const comando = interpretarComandoTexto(conteudo);
    if (!comando) return false; // não casou exatamente: silêncio, sem spam

    try {
      const resultado = rolarCombinacao(comando.grupos, rng);
      await responderRolagem({ message, resultado, comando });
    } catch (erro) {
      logger.error(`Erro ao responder o comando de texto "${comando.notacao}":`, erro);
    }
    return true;
  };
}

module.exports = {
  LIMITES_TEXTO,
  interpretarComandoTexto,
  deveIgnorarMensagem,
  ehErroIntentNaoPermitida,
  AVISO_MESSAGE_CONTENT,
  criarManipuladorMensagemTexto,
};
