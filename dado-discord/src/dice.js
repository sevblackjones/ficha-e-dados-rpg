'use strict';

/**
 * Lógica pura de rolagem — sem Discord, sem token. Testável isolada.
 *
 * Regras do Severus:
 * - Visual roxo/rosa/dourado, bônus ao lado, dado + bônus = total.
 * - Crítico natural 20 e falha natural 1 em destaque.
 * - Evento SÓ no 5º crítico: contador 0/5, cada 20/1 natural soma +1,
 *   no 5º dispara o evento e zera. 20 = evento positivo, 1 = negativo.
 * - PRINCIPAL: texto simples no chat ("1d20", "5d20", "1d20+5", "1d5").
 *   A sequência padrão COMPLETA já existe sem configurar nada: qualquer
 *   1dX de 1d2 até 1d1.000.000 funciona por padrão (ex.: 1d999999,
 *   5d12345+3), sem precisar criar antes. É uma faixa/regra na memória
 *   do dado, não um cadastro de 999.999 itens. Dado criado (/dado criar,
 *   apagar 🗑 /dado remover) é só atalho salvo com nome. Slash é extra.
 * - Vários 1d20 de uma vez (ex.: quantidade:5 pros 5 inimigos): a sequência sai
 *   NA ORDEM rolada (Dado 1, Dado 2, ...), o bônus vale POR DADO
 *   (cada dado tem seu total) e cada 20/1 natural dos d20 conta pro
 *   contador na ordem — o evento pode disparar no meio da sequência
 *   e a contagem continua nos dados seguintes.
 */

const CORES = {
  normal: 0x8b5cf6, // roxo
  critico: 0xffd700, // dourado
  falha: 0xff2e88, // rosa forte
  eventoPositivo: 0xffd700, // dourado
  eventoNegativo: 0xff2e88, // rosa forte
};

const LIMITE_EVENTO = 5;

/**
 * Limites do dado (iguais no texto simples, no slash e no atalho salvo):
 * quantidade 1–100 no total (até 20 grupos), lados 2–1.000.000 (sequência padrão 1d2..1d1.000.000,
 * qualquer X na faixa já funciona sem criar), bônus -100..+100 por dado.
 */
const LIMITES_DADO = {
  quantidadeMin: 1,
  quantidadeMax: 100,
  gruposMax: 20,
  dadosTotalMax: 100,
  ladosMin: 2,
  ladosMax: 1000000,
  bonusMin: -100,
  bonusMax: 100,
};

/** O 1dX já existe por padrão (sem criar/configurar)? X de 2 a 1.000.000. */
function dadoPadraoExiste(lados) {
  return Number.isInteger(lados) && lados >= LIMITES_DADO.ladosMin && lados <= LIMITES_DADO.ladosMax;
}

/** Rola um dado de `lados` lados. rng injetável pra teste (0 <= rng() < 1). */
function rolarDado(lados, rng = Math.random) {
  if (!dadoPadraoExiste(lados)) {
    throw new Error(`Número de lados inválido: ${lados}`);
  }
  return Math.floor(rng() * lados) + 1;
}

/**
 * Interpreta notação tipo "1d20", "d20", "1d999999" (sem bônus; o parser
 * completo do chat, com bônus, é o de comando-texto.js).
 * Retorna { quantidade, lados } ou null se inválido.
 */
function interpretarNotacao(texto) {
  if (typeof texto !== 'string') return null;
  const m = texto.trim().toLowerCase().match(/^(\d{0,3})d(\d{1,7})$/);
  if (!m) return null;
  const quantidade = m[1] === '' ? 1 : Number(m[1]);
  const lados = Number(m[2]);
  if (quantidade < LIMITES_DADO.quantidadeMin || quantidade > LIMITES_DADO.quantidadeMax) return null;
  if (!dadoPadraoExiste(lados)) return null;
  return { quantidade, lados };
}

/**
 * Rola `quantidade`d`lados` com bônus POR DADO.
 *
 * Retorna:
 * - `dados`: a sequência NA ORDEM rolada, um item por dado:
 *   { indice (1..N), valor, bonus, total (valor+bonus), critico, falha }
 *   critico/falha só existem em d20 (20 / 1 natural, antes do bônus) —
 *   valem pra cada dado, mesmo rolando vários de uma vez (5d20).
 * - `rolagens`: só os valores, na mesma ordem (compatibilidade).
 * - `somaDados`, `bonus` (por dado), `bonusTotal` (bonus × quantidade)
 *   e `total` = soma geral (somaDados + bonusTotal). A soma geral é
 *   extra: quem manda é a sequência dado a dado.
 * - `criticos`/`falhas`: quantos 20/1 naturais saíram (só d20).
 * - `critico`/`falha`: true se saiu pelo menos um (no 1d20, é o de sempre).
 */
function rolar(quantidade, lados, bonus = 0, rng = Math.random) {
  return rolarCombinacao([{ quantidade, lados, bonus, sinal: 1 }], rng);
}

/** Notação canônica de um grupo: "2d20+5", "3d6", "1d5-2". */
function notacaoGrupo(grupo) {
  const base = `${grupo.quantidade}d${grupo.lados}`;
  const bonus = grupo.bonus || 0;
  return bonus === 0 ? base : `${base}${bonus > 0 ? '+' : ''}${bonus}`;
}

/** Notação canônica da combinação inteira: "2d20+5 + 3d6 - 1d4". */
function notacaoCombinacao(grupos) {
  return grupos.map((g, i) => {
    const sinal = g.sinal === -1 ? '-' : '+';
    return i === 0 ? `${g.sinal === -1 ? '-' : ''}${notacaoGrupo(g)}` : `${sinal} ${notacaoGrupo(g)}`;
  }).join(' ');
}

function validarGrupo(grupo) {
  const { quantidade, lados, bonus = 0, sinal = 1 } = grupo || {};
  if (!Number.isInteger(quantidade) || quantidade < LIMITES_DADO.quantidadeMin || quantidade > LIMITES_DADO.quantidadeMax) {
    throw new Error(`Quantidade de dados inválida: ${quantidade}`);
  }
  if (!dadoPadraoExiste(lados)) throw new Error(`Número de lados inválido: ${lados}`);
  if (!Number.isInteger(bonus) || bonus < LIMITES_DADO.bonusMin || bonus > LIMITES_DADO.bonusMax) {
    throw new Error(`Bônus inválido: ${bonus}`);
  }
  if (sinal !== 1 && sinal !== -1) throw new Error(`Sinal de grupo inválido: ${sinal}`);
  return { quantidade, lados, bonus, sinal };
}

/**
 * Rola uma COMBINAÇÃO de grupos já programada, sem configurar nada:
 * ex.: [{2d20+5}, {3d6}, {-1d4}]. Limites: 1–20 grupos, 1–100 dados
 * no total, lados 2–1.000.000, bônus -100..+100 POR DADO do grupo.
 * Sequência exata na ordem: grupos na ordem digitada e, dentro de
 * cada grupo, Dado 1..N; cada dado também ganha o índice geral.
 * Crítico/falha (20/1 natural) só em d20, em qualquer grupo.
 */
function rolarCombinacao(gruposEntrada, rng = Math.random) {
  if (!Array.isArray(gruposEntrada) || gruposEntrada.length < 1 || gruposEntrada.length > LIMITES_DADO.gruposMax) {
    throw new Error(`Número de grupos inválido: ${gruposEntrada && gruposEntrada.length}`);
  }
  const gruposValidados = gruposEntrada.map(validarGrupo);
  const totalDados = gruposValidados.reduce((a, g) => a + g.quantidade, 0);
  if (totalDados > LIMITES_DADO.dadosTotalMax) {
    throw new Error(`Total de dados inválido: ${totalDados} (máximo ${LIMITES_DADO.dadosTotalMax})`);
  }

  const dados = [];
  const grupos = gruposValidados.map((grupo, gi) => {
    const dadosGrupo = Array.from({ length: grupo.quantidade }, (_, i) => {
      const valor = rolarDado(grupo.lados, rng);
      const dado = {
        indice: dados.length + 1, // índice geral na combinação
        grupoIndice: gi + 1,
        indiceNoGrupo: i + 1,
        lados: grupo.lados,
        sinal: grupo.sinal,
        valor,
        bonus: grupo.bonus,
        total: grupo.sinal * (valor + grupo.bonus),
        critico: grupo.lados === 20 && valor === 20,
        falha: grupo.lados === 20 && valor === 1,
      };
      dados.push(dado);
      return dado;
    });
    return {
      ...grupo,
      indice: gi + 1,
      notacao: notacaoGrupo(grupo),
      dados: dadosGrupo,
      somaDados: grupo.sinal * dadosGrupo.reduce((a, d) => a + d.valor, 0),
      bonusTotal: grupo.sinal * grupo.bonus * grupo.quantidade,
      total: dadosGrupo.reduce((a, d) => a + d.total, 0),
      criticos: dadosGrupo.filter((d) => d.critico).length,
      falhas: dadosGrupo.filter((d) => d.falha).length,
    };
  });

  const criticos = dados.filter((d) => d.critico).length;
  const falhas = dados.filter((d) => d.falha).length;
  const unico = grupos.length === 1 ? grupos[0] : null;
  return {
    grupos,
    notacao: notacaoCombinacao(gruposValidados),
    quantidade: totalDados,
    quantidadeTotal: totalDados,
    lados: unico ? unico.lados : null,
    bonus: unico ? unico.bonus : 0,
    dados,
    rolagens: dados.map((d) => d.valor),
    somaDados: grupos.reduce((a, g) => a + g.somaDados, 0),
    bonusTotal: grupos.reduce((a, g) => a + g.bonusTotal, 0),
    total: dados.reduce((a, d) => a + d.total, 0),
    criticos,
    falhas,
    critico: criticos > 0,
    falha: falhas > 0,
  };
}

/** Atalho pro /d20 (quantidade opcional: /d20 quantidade:5 = 5d20). */
function rolarD20(bonus = 0, rng = Math.random, quantidade = 1) {
  return rolar(quantidade, 20, bonus, rng);
}

/**
 * Tabela de intensidade do evento (1d100).
 * Faixas genéricas — o mestre narra o que acontece na cena.
 */
function intensidadeEvento(d100) {
  if (d100 <= 40) return { faixa: 'Leve', descricao: 'Um empurrãozinho do destino. Vantagem/complicação pequena na cena.' };
  if (d100 <= 70) return { faixa: 'Moderado', descricao: 'Algo muda de verdade na cena: um aliado, um item, um problema novo.' };
  if (d100 <= 90) return { faixa: 'Forte', descricao: 'Reviravolta séria. O rumo da cena muda.' };
  if (d100 <= 99) return { faixa: 'Épico', descricao: 'Momento de cinema. Todo mundo vai lembrar dessa cena.' };
  return { faixa: 'LENDÁRIO (100!)', descricao: 'O destino inteiro virou. O mestre que se vire pra narrar isso.' };
}

/**
 * Gera um evento: tipo 'positivo' | 'negativo', intensidade 1d100.
 */
function gerarEvento(tipo, rng = Math.random) {
  if (tipo !== 'positivo' && tipo !== 'negativo') {
    throw new Error(`Tipo de evento inválido: ${tipo}`);
  }
  const d100 = rolarDado(100, rng);
  return { tipo, d100, ...intensidadeEvento(d100) };
}

/** Número grande legível em pt-BR: 1000000 -> "1.000.000", 999999 -> "999.999". */
function formatarNumero(n) {
  const sinal = n < 0 ? '-' : '';
  return sinal + String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Formata o bônus com sinal: +3, -1, +0. */
function formatarBonus(bonus) {
  return bonus >= 0 ? `+${bonus}` : `${bonus}`;
}

/** Barra visual do contador: ●●○○○ (2/5). */
function barraContador(atual, limite = LIMITE_EVENTO) {
  const cheio = Math.max(0, Math.min(atual, limite));
  return '●'.repeat(cheio) + '○'.repeat(limite - cheio);
}

/**
 * Linhas da sequência, na ordem rolada — uma por dado:
 *   Dado 1: **14** +3 = **17**
 *   Dado 2: ☀️🪽 **20** +3 = **23** — **CRÍTICO NATURAL! Sol e asas de luz dourada!**
 *   Dado 3: 💀 **1** +3 = **4** — **FALHA NATURAL! A caveira surge!**
 * Se `eventos` (do contador) tiver um evento disparado naquele dado,
 * a linha ganha o aviso ☀️🪽/💀 — o evento pode cair no meio da sequência.
 */
function formatarSequencia(resultado, eventos = []) {
  const eventoPorDado = new Map(eventos.map((e) => [e.dadoIndice, e]));
  const linhaDado = (d, rotulo) => {
    let linha = `${rotulo}: `;
    if (d.critico) linha += '☀️🪽 ';
    else if (d.falha) linha += '💀 ';
    if (d.sinal === -1) {
      linha += `−(**${formatarNumero(d.valor)}** ${formatarBonus(d.bonus)}) = **${formatarNumero(d.total)}**`;
    } else {
      linha += `**${formatarNumero(d.valor)}** ${formatarBonus(d.bonus)} = **${formatarNumero(d.total)}**`;
    }
    if (d.critico) linha += ' — **CRÍTICO NATURAL! Sol e asas de luz dourada!**';
    else if (d.falha) linha += ' — **FALHA NATURAL! A caveira surge!**';
    const evento = eventoPorDado.get(d.indice);
    if (evento) {
      linha += evento.tipo === 'positivo' ? ' ☀️🪽 **EVENTO POSITIVO disparou aqui!**' : ' 💀 **EVENTO NEGATIVO disparou aqui!**';
    }
    return linha;
  };

  const grupos = resultado.grupos && resultado.grupos.length ? resultado.grupos : null;
  if (!grupos || (grupos.length === 1 && grupos[0].sinal !== -1)) {
    return resultado.dados.map((d) => linhaDado(d, `Dado ${d.indice}`));
  }
  // Combinação: sequência por grupo E geral, na ordem exata digitada.
  const linhas = [];
  for (const grupo of grupos) {
    linhas.push(`**Grupo ${grupo.indice} — ${grupo.sinal === -1 ? '−' : ''}${grupo.notacao}**`);
    for (const d of grupo.dados) {
      linhas.push(linhaDado(d, `Dado ${d.indiceNoGrupo} (geral ${d.indice})`));
    }
    linhas.push(`Subtotal do grupo ${grupo.indice}: **${formatarNumero(grupo.total)}**`);
  }
  return linhas;
}

module.exports = {
  CORES,
  LIMITE_EVENTO,
  LIMITES_DADO,
  dadoPadraoExiste,
  formatarNumero,
  rolarDado,
  interpretarNotacao,
  rolar,
  rolarCombinacao,
  notacaoGrupo,
  notacaoCombinacao,
  rolarD20,
  intensidadeEvento,
  gerarEvento,
  formatarBonus,
  barraContador,
  formatarSequencia,
};
