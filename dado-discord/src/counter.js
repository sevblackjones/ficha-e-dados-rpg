'use strict';

/**
 * Contador de críticos persistente por servidor/canal, em JSON local.
 *
 * Regra: cada crítico natural (20) ou falha natural (1) soma +1.
 * Ao chegar em 5, o evento dispara (positivo se o 5º foi 20, negativo
 * se foi 1) e o contador zera. Antes disso, nada de evento.
 *
 * Rolando vários d20 de uma vez (5d20), cada 20/1 conta NA ORDEM da
 * sequência: o evento pode disparar num dado do meio, o contador zera
 * ali e os dados seguintes continuam contando (podendo até disparar
 * um segundo evento na mesma rolagem).
 */

const fs = require('node:fs');
const path = require('node:path');
const { LIMITE_EVENTO, gerarEvento } = require('./dice');

const CAMINHO_PADRAO = path.join(__dirname, '..', 'data', 'counters.json');

/** Chave do contador: um por canal (servidor+canal, ou DM). */
function chaveContador(guildId, channelId) {
  return `${guildId || 'dm'}:${channelId}`;
}

class ContadorCriticos {
  constructor(caminhoArquivo = CAMINHO_PADRAO) {
    this.caminhoArquivo = caminhoArquivo;
    this.dados = this._carregar();
  }

  _carregar() {
    try {
      const bruto = fs.readFileSync(this.caminhoArquivo, 'utf8');
      const parsed = JSON.parse(bruto);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {}; // arquivo ainda não existe ou está corrompido: começa do zero
    }
  }

  _salvar() {
    fs.mkdirSync(path.dirname(this.caminhoArquivo), { recursive: true });
    // Escreve em arquivo temporário e renomeia: se cair no meio, não corrompe.
    const temporario = `${this.caminhoArquivo}.tmp`;
    fs.writeFileSync(temporario, JSON.stringify(this.dados, null, 2), 'utf8');
    fs.renameSync(temporario, this.caminhoArquivo);
  }

  /** Valor atual do contador da chave (0 se nunca rolou crítico ali). */
  ver(chave) {
    return this.dados[chave] || 0;
  }

  /** Zera o contador da chave. Retorna o valor anterior. */
  zerar(chave) {
    const anterior = this.ver(chave);
    delete this.dados[chave];
    this._salvar();
    return anterior;
  }

  /**
   * Registra uma rolagem (1 dado ou vários, ex.: 5d20).
   * Percorre a sequência NA ORDEM: cada 20/1 natural de d20 soma +1;
   * ao chegar em 5, o evento dispara naquele dado (positivo se foi 20,
   * negativo se foi 1, intensidade 1d100), o contador zera e os dados
   * seguintes continuam contando. Dados que não são d20 nunca contam.
   *
   * Retorna {
   *   contador,          // valor DEPOIS da rolagem inteira (rodapé)
   *   contadorAntes,     // valor antes
   *   criticosRegistrados, // quantos 20/1 contaram nesta rolagem
   *   disparouEvento,    // disparou pelo menos um evento?
   *   eventos,           // [{ tipo, d100, faixa, descricao, dadoIndice, valor }]
   *                      // na ordem em que dispararam (dadoIndice = em qual
   *                      // dado da sequência o 5º caiu)
   *   evento,            // primeiro evento ou null (compatibilidade)
   * }
   */
  registrarRolagem(chave, resultado, rng = Math.random) {
    const contadorAntes = this.ver(chave);
    // Sequência de dados; aceita também o formato antigo (só critico/falha).
    const dados = Array.isArray(resultado.dados)
      ? resultado.dados
      : [{ indice: 1, valor: resultado.critico ? 20 : 1, critico: !!resultado.critico, falha: !!resultado.falha }];

    let contador = contadorAntes;
    let criticosRegistrados = 0;
    const eventos = [];

    for (const dado of dados) {
      if (!dado.critico && !dado.falha) continue;
      criticosRegistrados += 1;
      contador += 1;
      if (contador >= LIMITE_EVENTO) {
        const evento = gerarEvento(dado.critico ? 'positivo' : 'negativo', rng);
        eventos.push({ ...evento, dadoIndice: dado.indice, grupoIndice: dado.grupoIndice || null, indiceNoGrupo: dado.indiceNoGrupo || dado.indice, valor: dado.valor });
        contador = 0; // zera e segue contando os próximos dados
      }
    }

    if (criticosRegistrados > 0) {
      if (contador === 0) delete this.dados[chave];
      else this.dados[chave] = contador;
      this._salvar();
    }

    return {
      contador,
      contadorAntes,
      criticosRegistrados,
      disparouEvento: eventos.length > 0,
      eventos,
      evento: eventos[0] || null,
    };
  }
}

module.exports = { ContadorCriticos, chaveContador, CAMINHO_PADRAO };
