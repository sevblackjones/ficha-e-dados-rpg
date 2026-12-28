'use strict';

/**
 * Definição dos comandos slash (usada pelo bot e pelo deploy-commands).
 *
 * EXTRA: o principal é texto simples no chat ("1d20", "5d20",
 * "1d20+5", "1d5", "1d999999" — qualquer 1dX de 1d2 a 1d1.000.000 já
 * funciona por padrão, sem criar antes; ver comando-texto.js). Estes
 * slash são o extra: /d20, /dado (atalhos salvos com nome, apagar com
 * 🗑 /dado remover), /evento e /contador, com a mesma resposta.
 */

const { SlashCommandBuilder } = require('discord.js');

const comandos = [
  new SlashCommandBuilder()
    .setName('d20')
    .setDescription('Extra (slash): rola 1d20 + bônus — ou digite 1d20, 5d20, 1d20+5 no chat')
    .addIntegerOption((o) =>
      o
        .setName('quantidade')
        .setDescription('Quantos 1d20 de uma vez, na sequência (ex.: 5 pros 5 inimigos). Padrão: 1')
        .setMinValue(1)
        .setMaxValue(100),
    )
    .addIntegerOption((o) =>
      o.setName('bonus').setDescription('Bônus somado a CADA dado (ex.: 3, -1)').setMinValue(-100).setMaxValue(100),
    )
    .addStringOption((o) =>
      o.setName('rotulo').setDescription('O que você está rolando? (ex.: Ataque, Furtividade)').setMaxLength(80),
    ),


  new SlashCommandBuilder()
    .setName('evento')
    .setDescription('Mostra o contador de críticos ou força a tabela de evento (mestre)')
    .addBooleanOption((o) =>
      o.setName('forcar').setDescription('Forçar a tabela de evento agora, sem mexer no contador'),
    )
    .addStringOption((o) =>
      o
        .setName('tipo')
        .setDescription('Tipo do evento forçado (padrão: sorteia)')
        .addChoices(
          { name: 'Positivo ✨', value: 'positivo' },
          { name: 'Negativo 💀', value: 'negativo' },
        ),
    ),

  new SlashCommandBuilder()
    .setName('dado')
    .setDescription('Extra: atalhos salvos com nome (ex.: destino = 3d5); ou digite 1d5 no chat')
    .addSubcommand((s) =>
      s
        .setName('criar')
        .setDescription('Salva um atalho com nome (qualquer 1d2–1d1.000.000 já vai direto no chat)')
        .addStringOption((o) =>
          o.setName('nome').setDescription('Nome do dado (ex.: destino, sorte)').setRequired(true).setMaxLength(24),
        )
        .addIntegerOption((o) =>
          o.setName('lados').setDescription('Quantos lados (2–1.000.000, ex.: 5)').setRequired(true).setMinValue(2).setMaxValue(1000000),
        )
        .addIntegerOption((o) =>
          o.setName('quantidade').setDescription('Quantos dados por rolagem (padrão: 1)').setMinValue(1).setMaxValue(100),
        )
        .addIntegerOption((o) =>
          o.setName('bonus').setDescription('Bônus padrão por dado (padrão: 0)').setMinValue(-100).setMaxValue(100),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('usar')
        .setDescription('Rola um atalho salvo pelo mestre (sequência, bônus por dado e GIF)')
        .addStringOption((o) =>
          o.setName('nome').setDescription('Nome do dado salvo (ex.: destino)').setRequired(true).setMaxLength(24),
        )
        .addIntegerOption((o) =>
          o.setName('quantidade').setDescription('Sobrescreve a quantidade salva nesta rolagem').setMinValue(1).setMaxValue(100),
        )
        .addIntegerOption((o) =>
          o.setName('bonus').setDescription('Sobrescreve o bônus salvo nesta rolagem (por dado)').setMinValue(-100).setMaxValue(100),
        )
        .addStringOption((o) =>
          o.setName('rotulo').setDescription('O que você está rolando? (padrão: nome do dado)').setMaxLength(80),
        ),
    )
    .addSubcommand((s) => s.setName('listar').setDescription('Lista os dados customizados deste servidor'))
    .addSubcommand((s) =>
      s
        .setName('remover')
        .setDescription('🗑 Apaga um dado customizado deste servidor')
        .addStringOption((o) =>
          o.setName('nome').setDescription('🗑 Nome do dado customizado a apagar').setRequired(true).setMaxLength(24),
        ),
    ),

  new SlashCommandBuilder()
    .setName('sugestao')
    .setDescription('💬 Pedir melhoria ou reportar problema (ficha e dado) — ou digite sugestao no chat')
    .addStringOption((o) =>
      o
        .setName('tipo')
        .setDescription('É pedido de adição/melhoria ou problema pra arrumar?')
        .addChoices(
          { name: '✨ Pedir adição / melhoria', value: 'melhoria' },
          { name: '🛠 Reportar problema', value: 'problema' },
        ),
    )
    .addStringOption((o) =>
      o.setName('texto').setDescription('Escreve teu pedido (ex.: adicionar dado de destino)').setMaxLength(500),
    ),

  new SlashCommandBuilder()
    .setName('contador')
    .setDescription('Vê ou zera o contador de críticos deste canal (evento no 5º)')
    .addStringOption((o) =>
      o
        .setName('acao')
        .setDescription('O que fazer (padrão: ver)')
        .addChoices(
          { name: 'Ver contador', value: 'ver' },
          { name: 'Zerar contador', value: 'zerar' },
        ),
    ),
];

module.exports = { comandos };
