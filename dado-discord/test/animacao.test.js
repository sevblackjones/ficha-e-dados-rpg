'use strict';

/** Testes do GIF animado — sem Discord, sem token. Rode: npm test */

const test = require('node:test');
const assert = require('node:assert/strict');

const { rolar } = require('../src/dice');
const { gerarGifRolagem, montarFrames, LARGURA, ALTURA } = require('../src/animacao');

// rng que força uma sequência exata de faces, na ordem.
function rngSequencia(faces, lados) {
  const valores = faces.map((f) => (f - 0.5) / lados);
  let i = 0;
  return () => valores[i++ % valores.length];
}

// Índices da paleta usados nas asserções (ver src/animacao.js).
const COR_DOURADO = 6;
const COR_ROSA = 4;
const COR_BRANCO = 8; // osso da caveira / pena clara da asa
const COR_FACE_CRITICO = 14; // sol/asa de luz dourada
const CORES_FACE = new Set([13, 14, 15]);

function contarCor(frame, cores) {
  let n = 0;
  for (const p of frame.pixels) if (cores.has(p)) n++;
  return n;
}

test('GIF válido: cabeçalho GIF89a, loop, dimensões e tamanho enxuto', () => {
  const gif = gerarGifRolagem(rolar(1, 20, 3, rngSequencia([14], 20)));
  assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.equal(gif[gif.length - 1], 0x3b); // trailer
  assert.ok(gif.includes(Buffer.from('NETSCAPE2.0'))); // loop
  assert.equal(gif.readUInt16LE(6), LARGURA);
  assert.equal(gif.readUInt16LE(8), ALTURA);
  assert.ok(gif.length < 100_000, `GIF de 1d20 com ${gif.length} bytes`);

  // Pior caso (20 dados): continua leve pro Discord.
  const faces = [20, 1, 5, 12, 20, 3, 18, 1, 9, 20, 7, 14, 2, 20, 11, 6, 1, 17, 20, 8];
  const gif20 = gerarGifRolagem(rolar(20, 20, 2, rngSequencia(faces, 20)));
  assert.ok(gif20.length < 250_000, `GIF de 20d20 com ${gif20.length} bytes`);
});

test('1 dado: cai com "?", revela no fim e segura o resultado', () => {
  const { frames } = montarFrames(rolar(1, 20, 0, rngSequencia([14], 20)));
  assert.equal(frames.length, 16);
  assert.ok(frames[frames.length - 1].delayCs >= 100); // pausa no resultado
  // Frames da queda diferem entre si (movimento) e do frame final.
  assert.notDeepEqual(frames[0].pixels, frames[4].pixels);
  assert.notDeepEqual(frames[4].pixels, frames[15].pixels);
});

test('crítico tem confete dourado; falha tem rosa e treme', () => {
  const crit = montarFrames(rolar(1, 20, 3, rngSequencia([20], 20))).frames;
  const normal = montarFrames(rolar(1, 20, 3, rngSequencia([14], 20))).frames;
  assert.ok(contarCor(crit[15], new Set([COR_DOURADO])) > contarCor(normal[15], new Set([COR_DOURADO])));

  const falha = montarFrames(rolar(1, 20, 3, rngSequencia([1], 20))).frames;
  assert.ok(contarCor(falha[12], new Set([COR_ROSA])) > 200); // borda/dado rosa
  // Tremida: a caixa do dado muda de posição entre frames da revelação.
  const minXFace = (frame) => {
    let min = LARGURA;
    frame.pixels.forEach((p, i) => {
      if (p === 15) min = Math.min(min, i % LARGURA);
    });
    return min;
  };
  assert.notEqual(minXFace(falha[9]), minXFace(falha[10]));
});

test('5d20: dados aparecem um a um, na ordem da sequência', () => {
  const resultado = rolar(5, 20, 3, rngSequencia([14, 20, 1, 7, 18], 20));
  const { frames } = montarFrames(resultado);
  assert.equal(frames.length, 5 + 4); // 1 frame por dado + respiro final
  // A área de faces só cresce nos 5 primeiros frames: um dado novo por vez.
  const areas = frames.slice(0, 5).map((f) => contarCor(f, CORES_FACE));
  for (let i = 1; i < areas.length; i++) {
    assert.ok(areas[i] > areas[i - 1], `frame ${i} deveria ter um dado a mais`);
  }
  assert.ok(frames[frames.length - 1].delayCs >= 100);
});

test('outros dados e bônus negativo também animam; evento muda o GIF', () => {
  for (const r of [
    rolar(3, 6, -1, rngSequencia([6, 1, 4], 6)),
    rolar(2, 100, 0, rngSequencia([87, 100], 100)),
    rolar(4, 4, 5, rngSequencia([4, 3, 2, 1], 4)),
  ]) {
    const gif = gerarGifRolagem(r);
    assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
  }
  const r = rolar(5, 20, 0, rngSequencia([20, 1, 9, 20, 20], 20));
  const semEvento = gerarGifRolagem(r, []);
  const comEvento = gerarGifRolagem(r, [{ tipo: 'negativo', dadoIndice: 2 }]);
  assert.notDeepEqual(comEvento, semEvento);
});

test('determinístico: mesma rolagem gera o mesmo GIF', () => {
  const r = rolar(5, 20, 3, rngSequencia([14, 20, 1, 7, 18], 20));
  assert.deepEqual(gerarGifRolagem(r), gerarGifRolagem(r));
  const outro = rolar(5, 20, 3, rngSequencia([14, 20, 1, 7, 19], 20));
  assert.notDeepEqual(gerarGifRolagem(outro), gerarGifRolagem(r));
});

test('efeito especial: 1 = caveira surge; 20 = sol/asas douradas (inclusive na sequência, na ordem)', () => {
  // Conta pixels de certas cores numa região do frame.
  const contarRegiao = (frame, cores, x0, x1, y0, y1) => {
    let n = 0;
    frame.pixels.forEach((p, i) => {
      const x = i % LARGURA;
      const y = Math.floor(i / LARGURA);
      if (x >= x0 && x < x1 && y >= y0 && y < y1 && cores.has(p)) n++;
    });
    return n;
  };
  const OSSO = new Set([COR_BRANCO]);
  const LUZ_DOURADA = new Set([COR_DOURADO, COR_FACE_CRITICO, COR_BRANCO]);

  // 1 dado, falha 1: no frame final a caveira (osso branco) está por
  // cima do dado (topo do frame); num 14 normal, quase nada ali.
  const falha = montarFrames(rolar(1, 20, 3, rngSequencia([1], 20))).frames;
  const normal = montarFrames(rolar(1, 20, 3, rngSequencia([14], 20))).frames;
  assert.ok(contarRegiao(falha[15], OSSO, 110, 210, 0, 48) > 300, 'caveira deveria surgir sobre o dado do 1');
  assert.ok(contarRegiao(normal[15], OSSO, 110, 210, 0, 48) < 50);
  // E ela SURGE: sobe durante a revelação (topo ganha osso com o tempo).
  assert.ok(
    contarRegiao(falha[15], OSSO, 110, 210, 0, 30) > contarRegiao(falha[9], OSSO, 110, 210, 0, 30),
    'caveira deveria subir ao longo da revelação',
  );

  // 1 dado, crítico 20: sol/asas de luz dourada ocupam as laterais do
  // dado (fora da face), bem mais que numa rolagem normal.
  const crit = montarFrames(rolar(1, 20, 3, rngSequencia([20], 20))).frames;
  const asasCrit = contarRegiao(crit[15], LUZ_DOURADA, 0, 100, 20, 180)
    + contarRegiao(crit[15], LUZ_DOURADA, 220, LARGURA, 20, 180);
  const asasNormal = contarRegiao(normal[15], LUZ_DOURADA, 0, 100, 20, 180)
    + contarRegiao(normal[15], LUZ_DOURADA, 220, LARGURA, 20, 180);
  assert.ok(asasCrit > 800, `sol/asas douradas deveriam abrir dos lados do 20 (${asasCrit}px)`);
  assert.ok(asasCrit > asasNormal * 4);

  // Sequência na ordem: Dado 1 = 20 (sol/asas na célula 1 já no frame
  // dele, sem caveira ainda), Dado 2 = 1 (caveira surge na célula 2 só
  // no frame dele) e os dois efeitos ficam no frame final.
  const seq = montarFrames(rolar(5, 20, 3, rngSequencia([20, 1, 7, 14, 18], 20))).frames;
  // Grade 3 colunas x 2 linhas: célula 1 = x 0-106, célula 2 = x 106-213 (topo).
  assert.ok(contarRegiao(seq[0], LUZ_DOURADA, 0, 106, 0, 98) > 200, 'sol/asas no Dado 1 (20)');
  assert.ok(contarRegiao(seq[0], OSSO, 146, 176, 0, 34) < 50, 'sem caveira antes do Dado 2 aparecer');
  assert.ok(contarRegiao(seq[1], OSSO, 146, 176, 0, 34) > 80, 'caveira surge no Dado 2 (1)');
  const ultimoFrame = seq[seq.length - 1];
  assert.ok(contarRegiao(ultimoFrame, LUZ_DOURADA, 0, 106, 0, 98) > 200, 'sol/asas ficam no fim');
  assert.ok(contarRegiao(ultimoFrame, OSSO, 146, 176, 0, 34) > 80, 'caveira fica no fim');
});
