// Segurança da Ficha de RPG: validação de importação e de imagens.
// Regra de ouro: arquivo importado é DADO, nunca código — nada aqui
// executa, avalia ou injeta HTML vindo de ficha/backup.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FichaSecurity = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const MAX_IMPORT_BYTES = 50 * 1024 * 1024; // 50 MB (backup com imagens)
  const LIMITS = {
    chars: 100, cats: 500, itemsPerChar: 10000, mapsPerChar: 1000,
    imagesPerItem: 50, name: 500, text: 100000, caption: 2000,
    imageSrc: 20 * 1024 * 1024
  };

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }
  // String limpa e limitada; qualquer outro tipo vira texto ou ''.
  function cleanString(v, max) {
    if (v == null) return '';
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return '';
    return String(v).slice(0, max || LIMITS.text);
  }
  function cleanNumber(v, fallback, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }
  // Só imagem de verdade: data:image/... ou https://. Bloqueia
  // javascript:, data:text/html, http:, file:, vbscript: etc.
  function safeImageSrc(v) {
    if (typeof v !== 'string' || !v || v.length > LIMITS.imageSrc) return '';
    const s = v.trim();
    if (/^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);/i.test(s)) return s;
    if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
    return '';
  }
  function cleanImages(list, uidFn) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const im of list.slice(0, LIMITS.imagesPerItem)) {
      if (!isPlainObject(im)) continue;
      const src = safeImageSrc(im.src);
      if (!src) continue;
      out.push({
        id: cleanString(im.id, 64) || uidFn(),
        src,
        caption: cleanString(im.caption, LIMITS.caption)
      });
    }
    return out;
  }
  // Valida o arquivo de importação ANTES de interpretar: tamanho,
  // tipo declarado e JSON válido com objeto na raiz. Retorna
  // {ok:true, data} ou {ok:false, error:'mensagem pro usuário'}.
  function validateImportText(text, meta) {
    meta = meta || {};
    const size = meta.size != null ? meta.size : (text ? text.length : 0);
    if (!text || typeof text !== 'string') return { ok: false, error: 'Arquivo vazio ou ilegível.' };
    if (size > MAX_IMPORT_BYTES) return { ok: false, error: 'Arquivo grande demais (máximo 50 MB).' };
    if (meta.name && !/\.json$/i.test(meta.name)) return { ok: false, error: 'Só importo arquivo .json de backup/ficha.' };
    if (meta.type && !/(json|text\/plain|octet-stream)/i.test(meta.type)) {
      return { ok: false, error: 'Tipo de arquivo não reconhecido como backup JSON.' };
    }
    let data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'Arquivo inválido: não é um JSON válido.' }; }
    if (!isPlainObject(data)) return { ok: false, error: 'Arquivo inválido: estrutura não reconhecida.' };
    // Chaves perigosas de protótipo nunca entram no estado.
    for (const k of ['__proto__', 'constructor', 'prototype']) delete data[k];
    return { ok: true, data };
  }
  return { MAX_IMPORT_BYTES, LIMITS, isPlainObject, cleanString, cleanNumber, safeImageSrc, cleanImages, validateImportText };
});
