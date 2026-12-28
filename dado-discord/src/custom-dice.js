'use strict';

/**
 * Dados customizados salvos por servidor (ex.: "dado do destino" = 3d5+2):
 * são só ATALHOS salvos com nome, criados com /dado criar e apagados com
 * 🗑 /dado remover. Não são pré-requisito de nada: a sequência padrão
 * completa (qualquer 1dX de 1d2 a 1d1.000.000) já funciona digitando no
 * chat, sem criar/configurar antes.
 *
 * Persistência em JSON local (data/custom-dice.json), no mesmo padrão
 * do contador: escrita atômica (temporário + rename), reiniciar o bot
 * não apaga. Cada servidor tem sua lista (em DM, a lista é da conversa).
 *
 * Um dado salvo guarda: nome, quantidade, lados e bônus padrão.
 * Ao usar, quantidade/bônus podem ser sobrescritos na hora; o que não
 * for informado usa o salvo. A rolagem em si é a de sempre (sequência
 * na ordem, bônus por dado, GIF, contador só se for d20).
 */

const fs = require('node:fs');
const { LIMITES_DADO, dadoPadraoExiste } = require('./dice');
const path = require('node:path');

const CAMINHO_PADRAO = path.join(__dirname, '..', 'data', 'custom-dice.json');
const MAX_POR_SERVIDOR = 25;
// Nome: 1-24 caracteres, letras/números/espaço/-/_ , começando com letra ou número.
const NOME_VALIDO = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,23}$/u;

/** Chave da lista: um conjunto por servidor (ou por DM). */
function chaveServidor(guildId, channelId) {
  return guildId || `dm:${channelId}`;
}

/** Normaliza o nome (trim + minúsculas) ou retorna null se inválido. */
function normalizarNome(nome) {
  if (typeof nome !== 'string') return null;
  const limpo = nome.trim().replace(/\s+/g, ' ').toLowerCase();
  return NOME_VALIDO.test(limpo) ? limpo : null;
}

function validarDefinicao({ quantidade = 1, lados, bonus = 0 }) {
  if (!dadoPadraoExiste(lados)) {
    throw new Error(`Lados inválidos: ${lados} (use 2–1.000.000)`);
  }
  if (!Number.isInteger(quantidade) || quantidade < LIMITES_DADO.quantidadeMin || quantidade > LIMITES_DADO.quantidadeMax) {
    throw new Error(`Quantidade inválida: ${quantidade} (use 1–100)`);
  }
  if (!Number.isInteger(bonus) || bonus < LIMITES_DADO.bonusMin || bonus > LIMITES_DADO.bonusMax) {
    throw new Error(`Bônus inválido: ${bonus} (use -100 a 100)`);
  }
  return { quantidade, lados, bonus };
}

class DadosCustomizados {
  constructor(caminhoArquivo = CAMINHO_PADRAO) {
    this.caminhoArquivo = caminhoArquivo;
    this.dados = this._carregar();
  }

  _carregar() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.caminhoArquivo, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {}; // ainda não existe ou está corrompido: começa vazio
    }
  }

  _salvar() {
    fs.mkdirSync(path.dirname(this.caminhoArquivo), { recursive: true });
    const temporario = `${this.caminhoArquivo}.tmp`;
    fs.writeFileSync(temporario, JSON.stringify(this.dados, null, 2), 'utf8');
    fs.renameSync(temporario, this.caminhoArquivo);
  }

  /** Lista os dados salvos do servidor, ordenados por nome. */
  listar(chave) {
    const doServidor = this.dados[chave] || {};
    return Object.values(doServidor).sort((a, b) => a.nome.localeCompare(b.nome));
  }

  /** Busca um dado pelo nome (normalizado). Retorna a definição ou null. */
  buscar(chave, nome) {
    const normalizado = normalizarNome(nome);
    if (!normalizado) return null;
    return (this.dados[chave] || {})[normalizado] || null;
  }

  /**
   * Cria (ou substitui, se o nome já existir) um dado customizado.
   * Retorna { dado, substituido }. Lança Error com mensagem amigável
   * se o nome/definição for inválido ou a lista estiver cheia.
   */
  criar(chave, nome, definicao) {
    const normalizado = normalizarNome(nome);
    if (!normalizado) {
      throw new Error('Nome inválido: use 1–24 caracteres (letras, números, espaço, - ou _).');
    }
    const { quantidade, lados, bonus } = validarDefinicao(definicao);
    if (!this.dados[chave]) this.dados[chave] = {};
    const substituido = Boolean(this.dados[chave][normalizado]);
    if (!substituido && Object.keys(this.dados[chave]).length >= MAX_POR_SERVIDOR) {
      throw new Error(`Este servidor já tem ${MAX_POR_SERVIDOR} dados salvos. Apague um com 🗑 /dado remover.`);
    }
    const dado = { nome: normalizado, quantidade, lados, bonus };
    this.dados[chave][normalizado] = dado;
    this._salvar();
    return { dado, substituido };
  }

  /** Remove pelo nome. Retorna a definição removida ou null. */
  remover(chave, nome) {
    const normalizado = normalizarNome(nome);
    if (!normalizado || !this.dados[chave] || !this.dados[chave][normalizado]) return null;
    const removido = this.dados[chave][normalizado];
    delete this.dados[chave][normalizado];
    if (Object.keys(this.dados[chave]).length === 0) delete this.dados[chave];
    this._salvar();
    return removido;
  }
}

/** Texto curto da definição: "3d5 +2/dado" (bônus só se não for zero). */
function descreverDado(dado) {
  const base = `${dado.quantidade}d${dado.lados}`;
  return dado.bonus === 0 ? base : `${base} ${dado.bonus > 0 ? '+' : ''}${dado.bonus}/dado`;
}

module.exports = {
  DadosCustomizados,
  chaveServidor,
  normalizarNome,
  descreverDado,
  MAX_POR_SERVIDOR,
  CAMINHO_PADRAO,
};
