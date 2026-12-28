'use strict';

/**
 * Lugar pra pedir adição/melhoria ou reportar problema — igual na
 * ficha e no dado/Discord, bem visível nos dois.
 *
 * No chat: digite `sugestao` (ou `sugestão`, `melhoria`, `problema`),
 * podendo escrever o pedido junto: `sugestao adicionar dado de destino`.
 * Extra slash: /sugestao [tipo] [texto].
 *
 * O bot responde com o link do formulário oficial de issue do GitHub
 * (sevblackjones/ficha-e-dados-rpg), título/corpo pré-preenchidos, e
 * registra o pedido localmente em data/sugestoes.json (texto limitado
 * e sanitizado, sem menções; arquivo fora do repositório). Quem envia
 * de verdade é a pessoa, no formulário — o bot não posta nada sozinho.
 */

const fs = require('fs');
const path = require('path');

const REPO = 'sevblackjones/ficha-e-dados-rpg';
const MAX_TEXTO = 500;
const MAX_REGISTROS = 1000;

const TIPOS = {
  melhoria: { template: 'pedir-adicao.yml', titulo: '[Melhoria] ' },
  problema: { template: 'reportar-problema.yml', titulo: '[Problema] ' },
};

function limparTexto(texto) {
  return String(texto || '')
    .replace(/@everyone|@here/gi, '(menção removida)')
    .replace(/<@[!&]?\d+>/g, '(menção removida)')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXTO);
}

/** URL do formulário oficial, pré-preenchida. Só HTTPS no repo oficial. */
function urlSugestao(tipo, texto, versaoBot) {
  const t = TIPOS[tipo] || TIPOS.melhoria;
  const pedido = limparTexto(texto);
  const corpo =
    (tipo === 'problema'
      ? '## O que aconteceu?\n\n' + (pedido || '') + '\n\n## Como reproduzir (passo a passo)\n\n1. \n2. \n'
      : '## O que tu quer que seja adicionado ou melhorado?\n\n' + (pedido || '') + '\n\n## Pra que serviria na mesa?\n\n') +
    '\n---\nEnviado pelo comando de sugestão do bot Dado do Sol Obscuro (Discord)' +
    (versaoBot ? ', versão ' + String(versaoBot).replace(/[^\d.]/g, '') : '') + '.\n';
  const q = new URLSearchParams({ template: t.template, title: t.titulo + pedido.slice(0, 80), body: corpo });
  return 'https://github.com/' + REPO + '/issues/new?' + q.toString();
}

/**
 * Interpreta texto simples de sugestão. Retorna { tipo, texto } ou null.
 * Formatos: sugestao | sugestão | melhoria | problema [+ texto do pedido]
 */
function interpretarSugestaoTexto(conteudo) {
  if (typeof conteudo !== 'string') return null;
  const m = conteudo.trim().match(/^(sugest[aã]o|melhoria|problema)\b[:\s-]*(.*)$/is);
  if (!m) return null;
  const tipo = /^problema$/i.test(m[1]) ? 'problema' : 'melhoria';
  return { tipo, texto: limparTexto(m[2] || '') };
}

class RegistroSugestoes {
  constructor(arquivo = path.join(__dirname, '..', 'data', 'sugestoes.json')) {
    this.arquivo = arquivo;
  }
  ler() {
    try {
      const dados = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
      return Array.isArray(dados) ? dados : [];
    } catch { return []; }
  }
  registrar({ tipo, texto, autor, guildId, channelId }) {
    const registro = {
      em: new Date().toISOString(),
      tipo: TIPOS[tipo] ? tipo : 'melhoria',
      texto: limparTexto(texto),
      autor: limparTexto(autor).slice(0, 80),
      guildId: guildId ? String(guildId) : null,
      channelId: channelId ? String(channelId) : null,
    };
    const todos = this.ler();
    todos.push(registro);
    const cortados = todos.slice(-MAX_REGISTROS);
    fs.mkdirSync(path.dirname(this.arquivo), { recursive: true });
    const tmp = this.arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cortados, null, 2));
    fs.renameSync(tmp, this.arquivo);
    return registro;
  }
}

function textoRespostaSugestao(tipo, texto, versaoBot) {
  const url = urlSugestao(tipo, texto, versaoBot);
  return (
    '💬 **Pedir melhoria / reportar problema**\n' +
    (texto ? 'Anotei aqui no bot: “' + limparTexto(texto) + '”\n' : '') +
    'Pra enviar de verdade pro Severus, abre o formulário oficial (já vem preenchido, é só completar e enviar):\n' +
    url + '\n' +
    'Vale pra ficha e pro dado. No chat também dá: `sugestao <teu pedido>` ou `problema <o que quebrou>`.'
  );
}

module.exports = { REPO, TIPOS, MAX_TEXTO, limparTexto, urlSugestao, interpretarSugestaoTexto, RegistroSugestoes, textoRespostaSugestao };
