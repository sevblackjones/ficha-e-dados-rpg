'use strict';

/**
 * Principal: texto simples no chat (qualquer 1dX de 1d2 a 1d1.000.000
 * por padrão, sem criar antes); slash é extra, com este mesmo embed.
 * Rolagem de atalho salvo (criado pelo mestre via /dado) vem
 * identificada no embed, com o 🗑 /dado remover. Números grandes saem
 * formatados em pt-BR (999.999, 1.000.000).
 *
 * Embeds no visual aprovado: roxo (normal), dourado (crítico/evento
 * positivo), rosa forte (falha/evento negativo). Resultado grande,
 * dado + bônus = total, contador 0/5 no rodapé.
 *
 * Efeito especial: 20 = sol/asas de luz douradas ☀️🪽; 1 = caveira 💀
 * surgindo (no GIF e no texto, inclusive dado a dado na sequência).
 *
 * Vários 1d20 (/d20 quantidade:5) ou dado customizado: a descrição lista a SEQUÊNCIA NA ORDEM rolada,
 * uma linha por dado (Dado 1, Dado 2, ...), cada um com bônus e total
 * próprios e crítico/falha destacados. A soma geral vai no fim, sem
 * esconder a sequência. Se o evento disparou no meio, a linha daquele
 * dado avisa (☀️🪽/💀) e o embed do evento vem logo depois.
 */

const { EmbedBuilder } = require('discord.js');
const { CORES, LIMITE_EVENTO, formatarBonus, formatarNumero, barraContador, formatarSequencia } = require('./dice');

function rodapeContador(contador) {
  return `Críticos p/ evento: ${barraContador(contador)} ${contador}/${LIMITE_EVENTO} — evento só no 5º`;
}

/**
 * Embeds de uma rolagem (1 ou mais: sequência longa, ex. 100 dados,
 * é fatiada pra respeitar o limite de descrição do Discord).
 * resultado: retorno de dice.rolar()/rolarCombinacao(); estado:
 * retorno de counter.registrarRolagem().
 */
function embedsRolagem({ resultado, estado, autor, rotulo, imagem, customizadoNome = null }) {
  const { quantidade, somaDados, bonus, bonusTotal, total, criticos, falhas } = resultado;
  const grupos = resultado.grupos || [];
  const combinacao = grupos.length > 1 || (grupos[0] && grupos[0].sinal === -1);
  const notacao = resultado.notacao || `${quantidade}d${resultado.lados}`;
  const eventos = estado.eventos || (estado.evento ? [estado.evento] : []);

  let cor = CORES.normal;
  if (criticos > 0 && falhas === 0) cor = CORES.critico;
  else if (falhas > 0 && criticos === 0) cor = CORES.falha;

  const avisoCustomizado = customizadoNome
    ? `\n🎲 Atalho salvo **${customizadoNome}**, criado pelo mestre via \`/dado\` — ou digite \`${notacao}\` direto no chat. Apagar: 🗑 \`/dado remover nome:${customizadoNome}\`.`
    : '';

  let titulo;
  let cabecalho;
  let campos;
  if (quantidade === 1 && !combinacao) {
    let destaque = '';
    if (criticos > 0) destaque = '\n☀️🪽 **CRÍTICO NATURAL — 20! Sol e asas de luz dourada!** 🪽☀️';
    else if (falhas > 0) destaque = '\n💀 **FALHA NATURAL — 1! A caveira surge!** 💀';
    titulo = rotulo ? `${rotulo} — ${formatarNumero(total)}` : `🎲 ${notacao} → ${formatarNumero(total)}`;
    cabecalho = `# ${formatarNumero(total)}${destaque}`;
    campos = [
      { name: 'Dado', value: formatarNumero(somaDados), inline: true },
      { name: 'Bônus', value: formatarBonus(bonus), inline: true },
      { name: 'Total', value: `**${formatarNumero(total)}**`, inline: true },
    ];
  } else if (combinacao) {
    titulo = rotulo ? `${rotulo} — ${notacao}` : `🎲 ${notacao} — combinação`;
    cabecalho = `# ${notacao}`;
    campos = [
      { name: 'Dados (total)', value: String(quantidade), inline: true },
      { name: 'Grupos', value: String(grupos.length), inline: true },
      { name: 'Soma geral', value: `**${formatarNumero(total)}**`, inline: true },
    ];
  } else {
    titulo = rotulo ? `${rotulo} — ${notacao}` : `🎲 ${notacao} — sequência`;
    cabecalho = `# ${notacao}`;
    campos = [
      { name: 'Dados (soma)', value: formatarNumero(somaDados), inline: true },
      { name: 'Bônus por dado', value: formatarBonus(bonus), inline: true },
      { name: 'Soma geral', value: `**${formatarNumero(total)}**`, inline: true },
    ];
  }
  titulo = titulo.slice(0, 250);

  const rodapeSoma = combinacao
    ? `**Soma geral da combinação: ${formatarNumero(somaDados)} ${formatarBonus(bonusTotal)} = ${formatarNumero(total)}**${avisoCustomizado}`
    : quantidade === 1
      ? avisoCustomizado.trim()
      : `**Soma geral: ${formatarNumero(somaDados)} ${formatarBonus(bonusTotal)} = ${formatarNumero(total)}** (bônus ${formatarBonus(bonus)} em cada dado)${avisoCustomizado}`;

  // Fatia a sequência em descrições <= ~3800 caracteres (limite: 4096).
  const linhas = [cabecalho, ...formatarSequencia(resultado, eventos)];
  if (rodapeSoma) linhas.push(rodapeSoma);
  const descricoes = [];
  let atual = '';
  for (const linha of linhas) {
    if (atual && atual.length + 1 + linha.length > 3800) {
      descricoes.push(atual);
      atual = linha;
    } else {
      atual = atual ? `${atual}\n${linha}` : linha;
    }
  }
  if (atual) descricoes.push(atual);

  return descricoes.map((descricao, i) => {
    const embed = new EmbedBuilder()
      .setColor(cor)
      .setTitle(descricoes.length > 1 ? `${titulo} (${i + 1}/${descricoes.length})`.slice(0, 250) : titulo)
      .setDescription(descricao)
      .setFooter({ text: rodapeContador(estado.contador) })
      .setTimestamp();
    if (i === descricoes.length - 1) embed.addFields(campos);
    if (autor && i === 0) embed.setAuthor({ name: autor.nome, iconURL: autor.avatarUrl || undefined });
    if (imagem && i === 0) embed.setImage(imagem);
    return embed;
  });
}

/** Compatibilidade: primeiro embed da rolagem. */
function embedRolagem(args) {
  return embedsRolagem(args)[0];
}

/** Embed do evento disparado (5º crítico) ou forçado pelo mestre. */
function embedEvento({ evento, forcado = false, contador }) {
  const positivo = evento.tipo === 'positivo';
  const onde =
    !forcado && evento.dadoIndice
      ? `5º crítico alcançado no **Dado ${evento.dadoIndice}**${evento.grupoIndice ? ` (grupo ${evento.grupoIndice}, dado ${evento.indiceNoGrupo})` : ''} (${evento.valor} natural) — o destino se move!`
      : '5º crítico alcançado — o destino se move!';
  const embed = new EmbedBuilder()
    .setColor(positivo ? CORES.eventoPositivo : CORES.eventoNegativo)
    .setTitle(positivo ? '☀️🪽 EVENTO POSITIVO! Sol e asas de luz dourada!' : '💀 EVENTO NEGATIVO! A caveira surge!')
    .setDescription(
      `${forcado ? 'O mestre forçou a tabela de evento.' : onde}\n\n` +
        `🎲 Intensidade (1d100): **${evento.d100}** — **${evento.faixa}**\n${evento.descricao}`,
    )
    .setTimestamp();
  if (typeof contador === 'number') {
    embed.setFooter({ text: rodapeContador(contador) });
  }
  return embed;
}

/** Embed simples do contador (ver/zerar) e do /evento sem forçar. */
function embedContador({ contador, titulo, texto }) {
  return new EmbedBuilder()
    .setColor(CORES.normal)
    .setTitle(titulo)
    .setDescription(texto)
    .setFooter({ text: rodapeContador(contador) })
    .setTimestamp();
}

/** Embed simples (dados customizados etc.), sem rodapé de contador. */
function embedSimples({ titulo, texto }) {
  return new EmbedBuilder()
    .setColor(CORES.normal)
    .setTitle(titulo)
    .setDescription(texto)
    .setTimestamp();
}

module.exports = { embedRolagem, embedsRolagem, embedEvento, embedContador, embedSimples, rodapeContador };
