'use strict';

/**
 * Animação da rolagem em GIF, gerada localmente a cada rolagem.
 *
 * JS puro, ZERO dependências (encoder GIF89a + desenho pixel a pixel
 * escritos aqui): roda em qualquer PC com Node, sem instalar nada,
 * sem internet e sem token. O bot anexa o GIF ao embed
 * (attachment://rolagem.gif) e o Discord anima sozinho.
 *
 * O que anima:
 * - 1 dado: ele cai saltando e girando com "?", pousa e revela o valor.
 *   Crítico 20 = SOL com ASAS DE LUZ douradas se abrindo atrás do dado
 *   (+ confete); falha 1 = uma CAVEIRA surge por cima do dado
 *   (+ tremida e flash rosa).
 * - Vários dados (5d20 no chat ou /d20 quantidade:5): aparecem UM A UM, na
 *   ordem exata da sequência (Dado 1, Dado 2, ...), cada um com seu
 *   valor natural — e o efeito surge junto com o dado dele, na ordem:
 *   20 ganha sol/asas douradas, 1 ganha a caveira por cima. Se o bônus não
 *   é zero, o total de cada dado vai embaixo do valor.
 * - Evento disparado na rolagem: confete extra (positivo) ou flash
 *   rosa nas bordas (negativo).
 *
 * Número grande (qualquer 1dX até 1d1.000.000 por padrão, ex.:
 * 1d999999, 5d12345+3): a fonte encolhe automaticamente pra caber
 * dentro do dado (valor, "+bônus=total" e legenda), sem vazar pra
 * cima do dado vizinho; o número oficial formatado (999.999) é o do
 * embed. No GIF vai sem separador de milhar, pra caber.
 *
 * Limites honestos: é um GIF simples de paleta limitada (16 cores),
 * não um vídeo — o Discord não anima embed de verdade, só imagem
 * anexada. O GIF repete em loop (com pausa no resultado final) e
 * mostra os valores naturais; bônus/total/contador oficiais são os
 * do texto do embed. Tamanho típico: dezenas de KB por rolagem.
 */

const LARGURA = 320;
const ALTURA = 220;

// Paleta fixa (índice -> RGB). 16 cores = GIF enxuto e compressão boa.
const PALETA = [
  [23, 16, 43], // 0 fundo escuro
  [36, 21, 71], // 1 fundo claro (faixas)
  [139, 92, 246], // 2 roxo
  [91, 33, 182], // 3 roxo escuro
  [255, 46, 136], // 4 rosa forte
  [255, 143, 184], // 5 rosa claro
  [255, 215, 0], // 6 dourado
  [184, 134, 11], // 7 dourado escuro
  [255, 255, 255], // 8 branco
  [30, 16, 51], // 9 texto escuro
  [13, 8, 25], // 10 sombra
  [34, 211, 238], // 11 ciano (confete)
  [52, 211, 153], // 12 verde (confete)
  [245, 240, 255], // 13 face do dado normal
  [255, 243, 176], // 14 face do dado crítico
  [255, 224, 236], // 15 face do dado de falha
];

const COR = {
  fundo: 0, fundoClaro: 1, roxo: 2, roxoEscuro: 3, rosa: 4, rosaClaro: 5,
  dourado: 6, douradoEscuro: 7, branco: 8, texto: 9, sombra: 10,
  ciano: 11, verde: 12, face: 13, faceCritico: 14, faceFalha: 15,
};

// Fonte bitmap 3x5 (só o que a animação usa: dígitos e símbolos).
const GLIFOS = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '-': ['...', '...', '###', '...', '...'],
  '=': ['...', '###', '...', '###', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  d: ['..#', '..#', '.##', '#.#', '.##'],
  a: ['.#.', '#.#', '###', '#.#', '#.#'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  o: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
};

/** RNG determinístico (mesma rolagem = mesmo GIF; bom pra teste). */
function rngSemeado(semente) {
  let a = semente >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function novoFrame() {
  return new Uint8Array(LARGURA * ALTURA);
}

function px(frame, x, y, cor) {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && x < LARGURA && y >= 0 && y < ALTURA) frame[y * LARGURA + x] = cor;
}

function retangulo(frame, x, y, w, h, cor) {
  for (let j = Math.max(0, Math.round(y)); j < Math.min(ALTURA, Math.round(y + h)); j++) {
    for (let i = Math.max(0, Math.round(x)); i < Math.min(LARGURA, Math.round(x + w)); i++) {
      frame[j * LARGURA + i] = cor;
    }
  }
}

function circulo(frame, cx, cy, r, cor) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) px(frame, x, y, cor);
    }
  }
}

function elipse(frame, cx, cy, rx, ry, cor) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(frame, x, y, cor);
    }
  }
}

/** Quadrado (dado) girado de `angulo` rad, com borda. */
function dadoGirado(frame, cx, cy, tamanho, angulo, corFace, corBorda) {
  const metade = tamanho / 2;
  const cos = Math.cos(-angulo);
  const sen = Math.sin(-angulo);
  const alcance = Math.ceil(metade * 1.45);
  for (let y = Math.floor(cy - alcance); y <= cy + alcance; y++) {
    for (let x = Math.floor(cx - alcance); x <= cx + alcance; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const lx = dx * cos - dy * sen;
      const ly = dx * sen + dy * cos;
      const m = Math.max(Math.abs(lx), Math.abs(ly));
      if (m <= metade) px(frame, x, y, m > metade - 5 ? corBorda : corFace);
    }
  }
}

/** Dado de frente, cantos arredondados, com borda. */
function dadoFrente(frame, cx, cy, tamanho, corFace, corBorda) {
  const metade = tamanho / 2;
  const raio = Math.max(4, tamanho * 0.16);
  for (let y = Math.floor(cy - metade); y <= cy + metade; y++) {
    for (let x = Math.floor(cx - metade); x <= cx + metade; x++) {
      const dx = Math.abs(x - cx) - (metade - raio);
      const dy = Math.abs(y - cy) - (metade - raio);
      const fora = dx > 0 && dy > 0 && dx * dx + dy * dy > raio * raio;
      if (fora) continue;
      const borda = Math.abs(x - cx) > metade - 4 || Math.abs(y - cy) > metade - 4;
      px(frame, x, y, borda ? corBorda : corFace);
    }
  }
}

function larguraTexto(texto, escala) {
  return texto.length * 4 * escala - escala;
}

/**
 * Maior escala (até `escalaMax`, mínimo 1) em que `str` cabe em
 * `larguraMax` px. É o que faz valor de dado gigante (ex.: 999999,
 * 1000000) caber dentro do desenho do dado em vez de vazar.
 */
function escalaQueCabe(str, larguraMax, escalaMax) {
  let escala = escalaMax;
  while (escala > 1 && larguraTexto(str, escala) > larguraMax) escala -= 1;
  return escala;
}

function texto(frame, str, cx, cy, escala, cor) {
  let x = cx - larguraTexto(str, escala) / 2;
  const y0 = cy - (5 * escala) / 2;
  for (const ch of str) {
    if (ch === ' ') { x += 4 * escala; continue; }
    const glifo = GLIFOS[ch] || GLIFOS['?'];
    for (let linha = 0; linha < 5; linha++) {
      for (let col = 0; col < 3; col++) {
        if (glifo[linha][col] === '#') {
          retangulo(frame, x + col * escala, y0 + linha * escala, escala, escala, cor);
        }
      }
    }
    x += 4 * escala;
  }
}

function anel(frame, cx, cy, raio, cor) {
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    for (let e = 0; e < 3; e++) {
      px(frame, cx + Math.cos(a) * (raio + e), cy + Math.sin(a) * (raio + e), cor);
    }
  }
}

function brilho(frame, cx, cy, tamanho, cor) {
  for (let i = -tamanho; i <= tamanho; i++) {
    px(frame, cx + i, cy, cor);
    px(frame, cx, cy + i, cor);
  }
  px(frame, cx, cy, COR.branco);
}

function fundo(frame, rng) {
  for (let y = 0; y < ALTURA; y++) {
    const cor = Math.floor(y / 28) % 2 === 0 ? COR.fundo : COR.fundoClaro;
    retangulo(frame, 0, y, LARGURA, 1, cor);
  }
  // Estrelinhas fixas (mesmas em todo frame: rng reiniciado por frame).
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(rng() * LARGURA);
    const y = Math.floor(rng() * (ALTURA - 26));
    px(frame, x, y, i % 5 === 0 ? COR.rosaClaro : COR.roxo);
  }
  retangulo(frame, 0, ALTURA - 24, LARGURA, 24, COR.sombra);
}

function legenda(frame, resultado, pagina = null) {
  let str;
  if (resultado.grupos && resultado.grupos.length > 1) {
    str = resultado.notacao.toUpperCase();
    if (str.length > 34) str = `${resultado.quantidade} DADOS ${resultado.grupos.length} GRUPOS`;
  } else {
    const { quantidade, lados, bonus } = resultado;
    str = `${quantidade}D${lados}`;
    if (bonus !== 0) str += `  ${bonus > 0 ? '+' : '-'}${Math.abs(bonus)}/DADO`;
  }
  if (pagina) str += `  ${pagina}`;
  texto(frame, str, LARGURA / 2, ALTURA - 12, escalaQueCabe(str, LARGURA - 16, 2), COR.rosaClaro);
}

function corFace(dado) {
  if (dado.critico) return COR.faceCritico;
  if (dado.falha) return COR.faceFalha;
  return COR.face;
}
function corBorda(dado) {
  if (dado.critico) return COR.dourado;
  if (dado.falha) return COR.rosa;
  return COR.roxo;
}

/** Confete caindo (partículas pré-sorteadas, posição por frame). */
function confete(frame, particulas, t) {
  for (const p of particulas) {
    const y = (p.y + t * p.velocidade) % (ALTURA - 24);
    const x = p.x + Math.sin((t + p.fase) * 0.9) * 6;
    retangulo(frame, x, y, p.tamanho, Math.max(2, p.tamanho - 1), p.cor);
  }
}

function fazerParticulas(rng, n) {
  const cores = [COR.dourado, COR.rosa, COR.roxo, COR.ciano, COR.verde, COR.rosaClaro, COR.branco];
  return Array.from({ length: n }, () => ({
    x: rng() * LARGURA,
    y: rng() * (ALTURA - 24),
    velocidade: 7 + rng() * 9,
    fase: rng() * 6,
    tamanho: 3 + Math.floor(rng() * 3),
    cor: cores[Math.floor(rng() * cores.length)],
  }));
}


/**
 * Efeitos especiais dos críticos (pedido do Severus):
 * - falha natural 1: uma CAVEIRA surge por cima do dado (olhos rosa
 *   brilhando), subindo conforme a revelação avança;
 * - crítico natural 20: o contrário — um SOL dourado atrás do dado,
 *   com raios e ASAS DE LUZ douradas se abrindo dos dois lados.
 * Na sequência, cada dado ganha o seu efeito no frame em que aparece,
 * na ordem (Dado 1, Dado 2, ...) e o efeito fica até o fim.
 */

// Caveira em pixel art: # = osso, O = olho brilhando, N = nariz.
const CAVEIRA = [
  '....########....',
  '..############..',
  '.##############.',
  '################',
  '###OOO####OOO###',
  '##OOOO####OOOO##',
  '###OOO#NN#OOO###',
  '.######NN######.',
  '..############..',
  '...##########...',
  '...#O#O##O#O#...',
  '...##########...',
];

function desenharCaveira(frame, cx, cy, escala) {
  const largura = CAVEIRA[0].length * escala;
  const altura = CAVEIRA.length * escala;
  const x0 = cx - largura / 2;
  const y0 = cy - altura / 2;
  // Sombra deslocada primeiro, pra caveira "saltar" do fundo/dado.
  for (const [desloc, corOsso] of [[escala, COR.sombra], [0, COR.branco]]) {
    CAVEIRA.forEach((linha, j) => {
      [...linha].forEach((ch, i) => {
        if (ch === '.') return;
        const cor = desloc ? COR.sombra : ch === 'O' ? COR.rosa : ch === 'N' ? COR.sombra : corOsso;
        retangulo(frame, x0 + i * escala + desloc, y0 + j * escala + desloc, escala, escala, cor);
      });
    });
  }
}

/** Uma pena da asa: faixa afunilando na direção (dir, angulo). */
function pena(frame, cx, cy, dir, comprimento, angulo, espessura, cor) {
  const passos = Math.max(6, Math.floor(comprimento / 3));
  for (let s = 0; s <= passos; s++) {
    const t = s / passos;
    const x = cx + dir * Math.cos(angulo) * comprimento * t;
    const y = cy + Math.sin(angulo) * comprimento * t + t * t * comprimento * 0.12;
    circulo(frame, x, y, Math.max(1.5, espessura * (1 - t * 0.75)), cor);
  }
}

/**
 * Sol + asas de luz douradas atrás do dado do 20.
 * raio = tamanho do sol; comprimento = alcance de cada asa.
 */
function desenharSolEAsas(frame, cx, cy, raio, comprimento, pulso = 0) {
  // Asas primeiro (atrás do sol): 4 penas em leque de cada lado,
  // contorno dourado escuro deslocado + pena clara por cima.
  const coresPena = [COR.faceCritico, COR.branco, COR.dourado, COR.faceCritico];
  for (const dir of [-1, 1]) {
    [-0.62, -0.34, -0.06, 0.24].forEach((angulo, k) => {
      const baseX = cx + dir * raio * 0.42;
      const baseY = cy - raio * 0.18 + k * raio * 0.16;
      const comp = comprimento * (1 - k * 0.13);
      const esp = Math.max(3, raio * 0.13);
      pena(frame, baseX, baseY + 3, dir, comp, angulo, esp, COR.douradoEscuro);
      pena(frame, baseX, baseY, dir, comp, angulo, esp, coresPena[k]);
    });
  }
  // Raios do sol (alternando dourado claro/escuro, pulsando).
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + pulso * 0.06;
    const r1 = raio * 0.66;
    const r2 = raio * (i % 2 === 0 ? 1.08 : 0.92) + pulso * 2;
    for (let r = r1; r <= r2; r += 2) {
      circulo(frame, cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(1.5, raio * 0.045), i % 2 === 0 ? COR.dourado : COR.douradoEscuro);
    }
  }
  // Disco do sol (o dado cobre o centro; sobra o halo dourado).
  circulo(frame, cx, cy, raio * 0.74, COR.douradoEscuro);
  circulo(frame, cx, cy, raio * 0.68, COR.dourado);
  circulo(frame, cx, cy, raio * 0.56, COR.faceCritico);
}

/** Frames da rolagem de 1 dado: cai girando, pousa, revela, reage. */
function framesUmDado(resultado, eventos, semente) {
  const dado = resultado.dados[0];
  const frames = [];
  const cx = LARGURA / 2;
  const cyFinal = 96;
  const particulas = fazerParticulas(rngSemeado(semente + 7), dado.critico || eventos.length ? 70 : 0);
  const tremida = [5, -5, 4, -3, 2, 0];

  for (let f = 0; f < 16; f++) {
    const frame = novoFrame();
    fundo(frame, rngSemeado(semente));
    const revelado = f >= 9;
    let cy = cyFinal;
    let angulo = 0;
    let tamanho = 104;
    let dx = 0;

    if (f < 8) {
      // Queda com saltos: sobe/desce e gira até quase endireitar.
      const p = f / 7;
      cy = 60 + (cyFinal - 60) * p - Math.abs(Math.sin(p * Math.PI * 2)) * 16 * (1 - p);
      tamanho = 88 + 16 * p;
      angulo = (1 - p) * -0.7 + Math.sin(f * 1.7) * 0.18 * (1 - p);
    } else if (f === 8) {
      tamanho = 112; // pouso: achata um tico (largura maior)
      cy = cyFinal + 4;
    } else {
      tamanho = f === 9 ? 112 : 104; // pop da revelação
      if (dado.falha) dx = tremida[Math.min(f - 9, tremida.length - 1)];
    }

    elipse(frame, cx, cyFinal + 62, 52 - Math.max(0, cyFinal - cy) * 0.25, 9, COR.sombra);
    if (revelado && dado.critico) {
      // Sol + asas de luz douradas se abrindo atrás do dado do 20.
      const abertura = Math.min(1, (f - 8) / 4); // abre nos frames da revelação
      desenharSolEAsas(frame, cx + dx, cy, 46 + 26 * abertura, 34 + 52 * abertura, f % 2);
    }
    dadoGirado(frame, cx + dx, cy, tamanho, angulo, revelado ? corFace(dado) : COR.face, revelado ? corBorda(dado) : COR.roxo);
    if (revelado && dado.falha) {
      // A caveira surge por cima do dado do 1, subindo até pousar sobre ele.
      const subida = Math.min(1, (f - 8) / 4);
      desenharCaveira(frame, cx + dx, cy - 30 - 38 * subida, 4);
    }

    if (!revelado) {
      texto(frame, '?', cx, cy, 9, COR.roxoEscuro);
    } else {
      const valorStr = String(dado.valor);
      const escala = escalaQueCabe(valorStr, tamanho - 12, valorStr.length > 2 ? 8 : 10);
      texto(frame, valorStr, cx + dx, dado.bonus !== 0 ? cy - 12 : cy, escala, dado.falha ? COR.rosa : COR.texto);
      if (dado.bonus !== 0) {
        const bonusStr = `${dado.bonus > 0 ? '+' : '-'}${Math.abs(dado.bonus)}=${dado.total}`;
        texto(frame, bonusStr, cx + dx, cy + 30, escalaQueCabe(bonusStr, tamanho - 12, 3), COR.roxoEscuro);
      }
      if (dado.critico) {
        confete(frame, particulas, f - 9);
        brilho(frame, cx - 74, cy - 52, 7, COR.dourado);
        brilho(frame, cx + 78, cy - 34, 5, COR.rosaClaro);
        brilho(frame, cx + 66, cy + 44, 6, COR.dourado);
      } else if (dado.falha) {
        // Flash rosa nas bordas + rachadura simples no dado.
        if (f % 2 === 0) {
          retangulo(frame, 0, 0, LARGURA, 5, COR.rosa);
          retangulo(frame, 0, ALTURA - 29, LARGURA, 5, COR.rosa);
        }
        for (let i = 0; i < 26; i++) px(frame, cx + dx - 30 + i, cy - 34 + i * 1.6, COR.rosa);
        for (let i = 0; i < 16; i++) px(frame, cx + dx - 6 + i, cy + 6 + i, COR.rosa);
      } else {
        brilho(frame, cx - 72, cy - 44, 5, COR.roxo);
        brilho(frame, cx + 74, cy + 38, 4, COR.rosaClaro);
      }
      if (eventos.some((e) => e.tipo === 'positivo')) confete(frame, particulas, f - 6);
    }
    legenda(frame, resultado);
    frames.push({ pixels: frame, delayCs: f === 15 ? 110 : 7 });
  }
  return frames;
}

/** Frames de vários dados: aparecem um a um, na ordem da sequência. */
function framesVariosDados(resultado, eventos, semente) {
  const quantidadeTotal = resultado.quantidade;
  // Acima de 20 dados, o GIF pagina de 20 em 20 (ordem exata mantida);
  // a sequência completa oficial é a do embed.
  const porPagina = Math.min(quantidadeTotal, 20);
  const paginas = Math.ceil(quantidadeTotal / porPagina);
  const frames = [];
  for (let pagina = 0; pagina < paginas; pagina++) {
    const inicio = pagina * porPagina;
    const quantidade = Math.min(porPagina, quantidadeTotal - inicio);
    const dadosPagina = resultado.dados.slice(inicio, inicio + quantidade);
  const cols = quantidade <= 3 ? quantidade : quantidade <= 6 ? 3 : quantidade <= 12 ? 4 : 5;
  const linhas = Math.ceil(quantidade / cols);
  const areaH = ALTURA - 24;
  const celW = LARGURA / cols;
  const celH = areaH / linhas;
  const tamanho = Math.min(celW, celH) - 14;
  const particulas = fazerParticulas(rngSemeado(semente + 7), 80);
  const temCritico = resultado.criticos > 0 || eventos.some((e) => e.tipo === 'positivo');
  const temFalhaEvento = eventos.some((e) => e.tipo === 'negativo');
  const delayPasso = quantidade <= 6 ? 17 : quantidade <= 12 ? 12 : 8;
  const passo = paginas > 1 ? 5 : 1; // páginas grandes revelam 5 a 5, na ordem
  const totalFrames = Math.ceil(quantidade / passo) + (paginas > 1 ? 2 : 4);

  for (let f = 0; f < totalFrames; f++) {
    const frame = novoFrame();
    fundo(frame, rngSemeado(semente));
    const visiveis = Math.min((f + 1) * passo, quantidade);
    const ultimo = visiveis - 1;

    // Efeitos atrás dos dados primeiro (sol/asas do 20 de cada dado já
    // revelado, na ordem da sequência), pra asa não cobrir valor nenhum.
    for (let i = 0; i < visiveis; i++) {
      const dado = dadosPagina[i];
      if (!dado.critico) continue;
      const cxE = celW * (i % cols) + celW / 2;
      const cyE = celH * Math.floor(i / cols) + celH / 2;
      desenharSolEAsas(frame, cxE, cyE, tamanho * 0.62, tamanho * 0.72, f % 2);
    }

    for (let i = 0; i < visiveis; i++) {
      const dado = dadosPagina[i];
      const col = i % cols;
      const lin = Math.floor(i / cols);
      let cx = celW * col + celW / 2;
      const cy = celH * lin + celH / 2;
      const ehUltimo = i === ultimo && visiveis < quantidade;
      // Falha treme no frame em que aparece e no seguinte.
      if (dado.falha && (i === ultimo || i === ultimo - 1) && visiveis < quantidade) {
        cx += i === ultimo ? 4 : -3;
      }
      if (ehUltimo) anel(frame, cx, cy, tamanho / 2 + 5, dado.critico ? COR.dourado : dado.falha ? COR.rosa : COR.roxo);
      dadoFrente(frame, cx, cy, tamanho, corFace(dado), corBorda(dado));
      // Número do dado na sequência (canto superior esquerdo da célula).
      texto(frame, String(dado.indice), celW * col + 12, celH * lin + 10, 2, COR.rosaClaro);
      const escalaValor = tamanho >= 62 ? 5 : tamanho >= 46 ? 4 : 3;
      const valorStr = String(dado.valor);
      texto(
        frame, valorStr, cx, (dado.bonus !== 0 || dado.sinal === -1) ? cy - tamanho * 0.13 : cy,
        escalaQueCabe(valorStr, tamanho - 8, valorStr.length > 2 ? escalaValor - 1 : escalaValor),
        dado.falha ? COR.rosa : COR.texto,
      );
      if (dado.bonus !== 0 || dado.sinal === -1) {
        const totalStr = `=${dado.total}`;
        texto(frame, totalStr, cx, cy + tamanho * 0.26, escalaQueCabe(totalStr, tamanho - 8, Math.max(2, escalaValor - 2)), COR.roxoEscuro);
      }
      if (dado.critico && ehUltimo) {
        brilho(frame, cx - tamanho / 2 - 4, cy - tamanho / 2, 5, COR.dourado);
        brilho(frame, cx + tamanho / 2 + 4, cy + tamanho / 2 - 4, 4, COR.rosaClaro);
      }
      if (dado.falha) {
        // Caveira surgindo por cima deste dado (o do 1), na ordem dele.
        const escalaCaveira = tamanho >= 58 ? 2 : 1;
        // Por cima da borda superior do dado, sem sair do frame na 1ª linha.
        const cyCaveira = Math.max(escalaCaveira * 6 + 1, cy - tamanho / 2 + escalaCaveira * 4);
        desenharCaveira(frame, cx, cyCaveira, escalaCaveira);
      }
    }

    const ultimoDado = dadosPagina[ultimo];
    if (temCritico && (visiveis >= quantidade || ultimoDado.critico)) confete(frame, particulas, f);
    if (temFalhaEvento && visiveis >= quantidade && f % 2 === 0) {
      retangulo(frame, 0, 0, LARGURA, 5, COR.rosa);
      retangulo(frame, 0, ALTURA - 29, LARGURA, 5, COR.rosa);
    }
    legenda(frame, resultado, paginas > 1 ? `${pagina + 1}/${paginas}` : null);
    frames.push({
      pixels: frame,
      delayCs: pagina === paginas - 1 && f === totalFrames - 1 ? 120 : visiveis >= quantidade ? 14 : delayPasso,
    });
  }
  }
  return frames;
}

/** Monta os frames (pixels + delays) da rolagem. Exportado pra teste. */
function montarFrames(resultado, eventos = []) {
  const semente = resultado.dados.reduce((acc, d) => acc * 31 + d.valor * 7 + d.indice, 12345 + (resultado.lados || resultado.dados.reduce((a, d) => a + d.lados, 0)));
  const frames = resultado.quantidade === 1
    ? framesUmDado(resultado, eventos, semente)
    : framesVariosDados(resultado, eventos, semente);
  return { largura: LARGURA, altura: ALTURA, frames };
}

// ---- Encoder GIF89a (LZW) ------------------------------------------------

function codificarLzw(pixels, tamanhoMinimo) {
  const clear = 1 << tamanhoMinimo;
  const fim = clear + 1;
  let proximoCodigo;
  let tamanhoCodigo;
  let dicionario;
  const saida = [];
  let acumulador = 0;
  let bits = 0;

  function emitir(codigo) {
    acumulador |= codigo << bits;
    bits += tamanhoCodigo;
    while (bits >= 8) {
      saida.push(acumulador & 0xff);
      acumulador >>= 8;
      bits -= 8;
    }
  }
  function reiniciar() {
    dicionario = new Map();
    proximoCodigo = fim + 1;
    tamanhoCodigo = tamanhoMinimo + 1;
  }

  reiniciar();
  emitir(clear);
  let prefixo = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i];
    const chave = prefixo * 256 + k;
    const existente = dicionario.get(chave);
    if (existente !== undefined) {
      prefixo = existente;
    } else {
      emitir(prefixo);
      if (proximoCodigo < 4096) {
        dicionario.set(chave, proximoCodigo++);
        if (proximoCodigo - 1 === (1 << tamanhoCodigo) && tamanhoCodigo < 12) tamanhoCodigo++;
      } else {
        emitir(clear);
        reiniciar();
      }
      prefixo = k;
    }
  }
  emitir(prefixo);
  emitir(fim);
  if (bits > 0) saida.push(acumulador & 0xff);
  return saida;
}

function codificarGif({ largura, altura, frames }) {
  const bytes = [];
  const push = (...vals) => bytes.push(...vals);
  const pushTexto = (s) => { for (const ch of s) bytes.push(ch.charCodeAt(0)); };
  const push16 = (n) => push(n & 0xff, (n >> 8) & 0xff);

  pushTexto('GIF89a');
  push16(largura);
  push16(altura);
  push(0xf3, 0, 0); // tabela global de 16 cores, fundo = índice 0
  for (const [r, g, b] of PALETA) push(r, g, b);
  // Loop infinito (o Discord repete; o último frame segura o resultado).
  push(0x21, 0xff, 11);
  pushTexto('NETSCAPE2.0');
  push(3, 1, 0, 0, 0);

  for (const frame of frames) {
    push(0x21, 0xf9, 4, 0); // graphic control, sem transparência
    push16(frame.delayCs);
    push(0, 0);
    push(0x2c); // image descriptor
    push16(0); push16(0); push16(largura); push16(altura);
    push(0);
    const dados = codificarLzw(frame.pixels, 4);
    push(4); // tamanho mínimo do código LZW
    for (let i = 0; i < dados.length; i += 255) {
      const bloco = dados.slice(i, i + 255);
      push(bloco.length, ...bloco);
    }
    push(0);
  }
  push(0x3b);
  return Buffer.from(bytes);
}

/** GIF animado (Buffer) da rolagem, pronto pra anexar no Discord. */
function gerarGifRolagem(resultado, eventos = []) {
  return codificarGif(montarFrames(resultado, eventos));
}

module.exports = { gerarGifRolagem, montarFrames, escalaQueCabe, larguraTexto, LARGURA, ALTURA };
