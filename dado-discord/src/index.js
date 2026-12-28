'use strict';

/**
 * Bot de dados para Discord — ponto de entrada.
 *
 * PRINCIPAL: texto simples digitado no chat do servidor. A pessoa digita
 * a mensagem inteira — "1d20", "5d20", "1d20+5", "1d5", "d20" — e o bot
 * lê a mensagem (intents GuildMessages + MessageContent) e responde com
 * a rolagem. Parser estrito em comando-texto.js: o que não casar
 * exatamente é ignorado em silêncio (sem spam); bot/webhook também.
 * A Message Content Intent é privilegiada e precisa ser ativada no
 * Developer Portal (passo a passo no README); sem ela, o login com a
 * intent é recusado, o bot avisa no log e sobe só com o slash (extra).
 *
 * EXTRA: comandos slash, com a MESMA resposta do texto simples:
 *   /d20 [quantidade] [bonus] [rotulo] → 1d20 + bônus (quantidade:5 =
 *                                        cinco 1d20 em sequência)
 *   /dado criar|usar|listar|remover 🗑 → dados customizados salvos com
 *                                        nome pelo mestre (apagar: 🗑
 *                                        remover); opcional — qualquer
 *                                        NdX também vai direto no texto.
 *   /evento [forcar] [tipo]            → mostra contador / força tabela
 *   /contador [acao: ver|zerar]        → contador de críticos do canal
 *
 * Vários dados saem na sequência exata (Dado 1, Dado 2, ...), bônus
 * por dado. Regra: evento só no 5º crítico (cada 20/1 natural soma +1
 * na ordem; no 5º dispara — pode ser no meio da sequência — e zera;
 * 20 = positivo, 1 = negativo, intensidade 1d100).
 * Contador persistente por servidor/canal em data/counters.json.
 *
 * Token: SÓ no arquivo .env local (veja .env.example). Nunca no código.
 */

require('dotenv').config();

const { Client, GatewayIntentBits, Events, AttachmentBuilder } = require('discord.js');
const { rolar, rolarD20, gerarEvento, barraContador, LIMITE_EVENTO } = require('./dice');
const { ContadorCriticos, chaveContador } = require('./counter');
const { embedsRolagem, embedEvento, embedContador, embedSimples } = require('./embeds');
const { gerarGifRolagem } = require('./animacao');
const { DadosCustomizados, chaveServidor, descreverDado } = require('./custom-dice');
const { criarManipuladorMensagemTexto, ehErroIntentNaoPermitida, AVISO_MESSAGE_CONTENT } = require('./comando-texto');
const { RegistroSugestoes, textoRespostaSugestao } = require('./sugestoes');
const VERSAO_BOT = require('../package.json').version;

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('Falta DISCORD_TOKEN. Copie .env.example para .env e preencha o token localmente.');
  process.exit(1);
}

const contador = new ContadorCriticos();
const dadosCustomizados = new DadosCustomizados();
const registroSugestoes = new RegistroSugestoes();

function autorDaInteracao(interaction) {
  return {
    nome: interaction.member?.displayName || interaction.user.username,
    avatarUrl: interaction.user.displayAvatarURL(),
  };
}

function autorDaMensagem(message) {
  return {
    nome: message.member?.displayName || message.author.username,
    avatarUrl: typeof message.author.displayAvatarURL === 'function' ? message.author.displayAvatarURL() : null,
  };
}

/**
 * Resposta de rolagem COMPARTILHADA pelo texto simples (principal) e
 * pelo slash (extra): mesmo embed (sequência Dado 1..N na ordem,
 * bônus/total por dado, ☀️🪽 no 20, 💀 no 1), mesmo contador/evento
 * (0/5, evento só no 5º crítico) e mesmo GIF animado.
 * `enviar(payload)` é o reply de cada caminho; `jaRespondeu()` diz se
 * já saiu resposta (só o slash tem esse estado).
 */
async function responderRolagem({ guildId, channelId, autor, enviar, jaRespondeu = () => false }, resultado, rotulo, customizadoNome = null) {
  const chave = chaveContador(guildId, channelId);
  const estado = contador.registrarRolagem(chave, resultado);

  // GIF animado gerado localmente (JS puro, dezenas de KB). Se algo
  // der errado na geração, a rolagem sai sem GIF — animação nunca
  // pode quebrar o dado. ANIMACAO=0 no .env desliga.
  let arquivo = null;
  if (process.env.ANIMACAO !== '0') {
    try {
      arquivo = new AttachmentBuilder(gerarGifRolagem(resultado, estado.eventos), { name: 'rolagem.gif' });
    } catch (erro) {
      console.error('Falha ao gerar o GIF da rolagem (segue sem animação):', erro);
    }
  }

  const montarEmbeds = (comImagem) => {
    const embeds = embedsRolagem({
      resultado,
      estado,
      autor,
      rotulo,
      customizadoNome,
      imagem: comImagem ? 'attachment://rolagem.gif' : null,
    });
    // Um embed por evento disparado, na ordem (pode ser mais de um numa
    // sequência longa de críticos). Rodapé com o contador já atualizado.
    for (const evento of estado.eventos) {
      embeds.push(embedEvento({ evento, contador: estado.contador }));
    }
    return embeds;
  };

  try {
    await enviar({ embeds: montarEmbeds(!!arquivo), files: arquivo ? [arquivo] : [] });
  } catch (erro) {
    // Sem permissão de anexar arquivo no canal, o Discord recusa a
    // resposta com GIF: reenvia a mesma rolagem sem animação.
    if (!arquivo || jaRespondeu()) throw erro;
    console.error('Envio com GIF recusado (falta Attach Files?), reenviando sem animação:', erro.message);
    await enviar({ embeds: montarEmbeds(false) });
  }
}

/** Slash (extra): responde na interação. */
function responderRolagemInteracao(interaction, resultado, rotulo, customizadoNome = null) {
  return responderRolagem(
    {
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      autor: autorDaInteracao(interaction),
      enviar: (payload) => interaction.reply(payload),
      jaRespondeu: () => interaction.replied,
    },
    resultado,
    rotulo,
    customizadoNome,
  );
}

/** Texto simples (principal): responde à mensagem, sem pingar o autor. */
function responderRolagemMensagem(message, resultado) {
  return responderRolagem(
    {
      guildId: message.guildId,
      channelId: message.channelId,
      autor: autorDaMensagem(message),
      enviar: (payload) => message.reply({ ...payload, allowedMentions: { repliedUser: false } }),
    },
    resultado,
    null,
  );
}

function registrarHandlers(client, { comMessageContent }) {
  client.once(Events.ClientReady, (c) => {
    console.log(`🎲 Bot online como ${c.user.tag}. Contadores em data/counters.json.`);
    if (comMessageContent) {
      console.log('⌨️ Texto simples ATIVO (principal): digite 1d20, 5d20, 1d20+5, 1d5 ou 1d999999 no chat (qualquer 1d2–1d1.000.000). Slash é extra (/d20, /dado, /evento, /contador).');
    } else {
      console.error('⚠️ Modo degradado: só slash (extra). Ative a Message Content Intent (aviso acima) e reinicie pra ligar o texto simples.');
    }
  });

  // PRINCIPAL: texto simples no chat ("1d20", "5d20", "1d20+5", "1d5").
  // Parser estrito: o resto é ignorado em silêncio. Sem a intent de
  // conteúdo, as mensagens chegam vazias e o manipulador avisa 1x no log.
  const manipularMensagemTexto = criarManipuladorMensagemTexto({
    responderRolagem: ({ message, resultado }) => responderRolagemMensagem(message, resultado),
    responderSugestao: async ({ message, sugestao }) => {
      try {
        registroSugestoes.registrar({ ...sugestao, autor: message.author.username, guildId: message.guildId, channelId: message.channelId });
      } catch (erro) { console.error('Falha ao registrar sugestão localmente:', erro); }
      await message.reply({ content: textoRespostaSugestao(sugestao.tipo, sugestao.texto, VERSAO_BOT), allowedMentions: { repliedUser: false } });
    },
    aoConteudoVazio: comMessageContent
      ? null
      : () => console.error('⚠️ Chegou mensagem sem conteúdo (Message Content Intent desligada) — texto simples desativado. Veja o aviso acima.'),
  });
  client.on(Events.MessageCreate, manipularMensagemTexto);

  // EXTRA: comandos slash, mesma resposta do texto simples.
  client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const chave = chaveContador(interaction.guildId, interaction.channelId);

  try {
    switch (interaction.commandName) {
      case 'd20': {
        const quantidade = interaction.options.getInteger('quantidade') ?? 1;
        const bonus = interaction.options.getInteger('bonus') ?? 0;
        const rotulo = interaction.options.getString('rotulo');
        await responderRolagemInteracao(interaction, rolarD20(bonus, Math.random, quantidade), rotulo);
        break;
      }


      case 'dado': {
        const chaveSrv = chaveServidor(interaction.guildId, interaction.channelId);
        const sub = interaction.options.getSubcommand();

        if (sub === 'criar') {
          try {
            const { dado, substituido } = dadosCustomizados.criar(
              chaveSrv,
              interaction.options.getString('nome', true),
              {
                lados: interaction.options.getInteger('lados', true),
                quantidade: interaction.options.getInteger('quantidade') ?? 1,
                bonus: interaction.options.getInteger('bonus') ?? 0,
              },
            );
            await interaction.reply({
              embeds: [
                embedSimples({
                  titulo: substituido ? '🎲 Dado customizado atualizado' : '🎲 Dado customizado criado',
                  texto:
                    `**${dado.nome}** = \`${descreverDado(dado)}\` salvo neste servidor. ` +
                    'O padrão continua sendo só o **1d20** (`/d20`) — este é um dado customizado criado pelo mestre.\n' +
                    `Use com \`/dado usar nome:${dado.nome}\` (dá pra sobrescrever quantidade/bônus na hora). ` +
                    `Pra apagar: 🗑 \`/dado remover nome:${dado.nome}\`.`,
                }),
              ],
            });
          } catch (erro) {
            await interaction.reply({ content: `❌ ${erro.message}`, ephemeral: true });
          }
          break;
        }

        if (sub === 'usar') {
          const nome = interaction.options.getString('nome', true);
          const salvo = dadosCustomizados.buscar(chaveSrv, nome);
          if (!salvo) {
            const nomes = dadosCustomizados.listar(chaveSrv).map((d) => d.nome);
            await interaction.reply({
              content:
                `❌ Não achei o dado **${nome}** neste servidor.` +
                (nomes.length ? ` Salvos: ${nomes.join(', ')}.` : ' Nenhum dado customizado ainda — digite o dado direto no chat (ex.: `1d5`) ou salve um com `/dado criar`.'),
              ephemeral: true,
            });
            break;
          }
          const quantidade = interaction.options.getInteger('quantidade') ?? salvo.quantidade;
          const bonus = interaction.options.getInteger('bonus') ?? salvo.bonus;
          const rotulo = interaction.options.getString('rotulo') || salvo.nome;
          await responderRolagemInteracao(interaction, rolar(quantidade, salvo.lados, bonus), rotulo, salvo.nome);
          break;
        }

        if (sub === 'listar') {
          const lista = dadosCustomizados.listar(chaveSrv);
          await interaction.reply({
            embeds: [
              embedSimples({
                titulo: '🎲 Dados customizados do servidor',
                texto: lista.length
                  ? 'Estes são os dados salvos com nome pelo mestre (extra). O principal é digitar no chat: `1d20`, `5d20`, `1d20+5`, `1d5`.\n' +
                    lista.map((d) => `• **${d.nome}** = \`${descreverDado(d)}\``).join('\n') +
                    '\n\nRole com `/dado usar nome:<nome>`. Pra apagar um: 🗑 `/dado remover nome:<nome>`.'
                  : 'Nenhum dado customizado ainda. O principal é digitar no chat: `1d20`, `5d20`, `1d20+5`, `1d5`. Pra salvar um com nome: `/dado criar nome:destino lados:5 quantidade:3` (apagar depois: 🗑 `/dado remover nome:destino`).',
              }),
            ],
          });
          break;
        }

        if (sub === 'remover') {
          const nome = interaction.options.getString('nome', true);
          const removido = dadosCustomizados.remover(chaveSrv, nome);
          await interaction.reply({
            content: removido
              ? `🗑 Dado customizado **${removido.nome}** (\`${descreverDado(removido)}\`) apagado deste servidor. O principal segue sendo digitar no chat (ex.: \`1d20\`).`
              : `❌ Não achei o dado customizado **${nome}** neste servidor pra apagar 🗑.`,
            ephemeral: !removido,
          });
          break;
        }
        break;
      }

      case 'sugestao': {
        const tipo = interaction.options.getString('tipo') || 'melhoria';
        const texto = interaction.options.getString('texto') || '';
        try {
          registroSugestoes.registrar({ tipo, texto, autor: interaction.user.username, guildId: interaction.guildId, channelId: interaction.channelId });
        } catch (erro) { console.error('Falha ao registrar sugestão localmente:', erro); }
        await interaction.reply({ content: textoRespostaSugestao(tipo, texto, VERSAO_BOT), ephemeral: true });
        break;
      }

      case 'evento': {
        const forcar = interaction.options.getBoolean('forcar') ?? false;
        if (!forcar) {
          const atual = contador.ver(chave);
          await interaction.reply({
            embeds: [
              embedContador({
                contador: atual,
                titulo: '🌌 Contador de evento',
                texto:
                  `${barraContador(atual)} **${atual}/${LIMITE_EVENTO}**\n` +
                  'Cada crítico natural (20) ou falha natural (1) de um d20 soma +1 — inclusive cada um de uma sequência `5d20` digitada no chat (ou `/d20 quantidade:5`), na ordem. ' +
                  'O evento só dispara no **5º** (pode cair no meio da sequência) — positivo se for 20, negativo se for 1 — e aí o contador zera e segue contando.',
              }),
            ],
          });
          break;
        }
        // Forçar a tabela NÃO mexe no contador (é ferramenta do mestre).
        const tipo = interaction.options.getString('tipo') || (Math.random() < 0.5 ? 'positivo' : 'negativo');
        const evento = gerarEvento(tipo);
        await interaction.reply({
          embeds: [embedEvento({ evento, forcado: true, contador: contador.ver(chave) })],
        });
        break;
      }

      case 'contador': {
        const acao = interaction.options.getString('acao') || 'ver';
        if (acao === 'zerar') {
          const anterior = contador.zerar(chave);
          await interaction.reply({
            embeds: [
              embedContador({
                contador: 0,
                titulo: '🧹 Contador zerado',
                texto: `Estava em **${anterior}/${LIMITE_EVENTO}**, agora está em **0/${LIMITE_EVENTO}** neste canal.`,
              }),
            ],
          });
        } else {
          const atual = contador.ver(chave);
          await interaction.reply({
            embeds: [
              embedContador({
                contador: atual,
                titulo: '🎲 Contador de críticos',
                texto: `${barraContador(atual)} **${atual}/${LIMITE_EVENTO}** neste canal. Evento só no 5º crítico.`,
              }),
            ],
          });
        }
        break;
      }

      default:
        await interaction.reply({ content: 'Comando desconhecido.', ephemeral: true });
    }
  } catch (erro) {
    console.error(`Erro no comando /${interaction.commandName}:`, erro);
    const msg = { content: '❌ Deu ruim ao rolar. Tenta de novo.', ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(msg).catch(() => {});
    else await interaction.reply(msg).catch(() => {});
  }
  });
}

/**
 * Sobe o bot pedindo GuildMessages + MessageContent (texto simples,
 * principal). Se a Message Content Intent não estiver ativada no
 * Developer Portal, o Discord recusa o login ("disallowed intents"):
 * aí avisa no log com o passo a passo e sobe degradado, só com o slash
 * (extra) — sem quebrar o bot inteiro por falta da intent.
 */
async function iniciar() {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  registrarHandlers(client, { comMessageContent: true });
  try {
    await client.login(token);
    return client;
  } catch (erro) {
    if (!ehErroIntentNaoPermitida(erro)) throw erro;
    console.error(AVISO_MESSAGE_CONTENT);
    console.error('Subindo degradado: só comandos slash (extra) até ativar a intent e reiniciar.');
    client.destroy();
    const degradado = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
    });
    registrarHandlers(degradado, { comMessageContent: false });
    await degradado.login(token);
    return degradado;
  }
}

iniciar().catch((erro) => {
  console.error('❌ Falha ao ligar o bot (token inválido? confira o .env):', erro.message);
  process.exit(1);
});
