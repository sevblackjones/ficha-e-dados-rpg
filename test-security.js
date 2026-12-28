// Teste das proteções de importação e imagens (security.js).
// Rodar: node test-security.js
const assert = require('assert');
const S = require('./security.js');

// Imagens: só data:image/... ou https://
assert.ok(S.safeImageSrc('data:image/png;base64,iVBORw0KGgo='));
assert.ok(S.safeImageSrc('https://example.com/mapa.png'));
assert.strictEqual(S.safeImageSrc('javascript:alert(1)'), '');
assert.strictEqual(S.safeImageSrc('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), '');
assert.strictEqual(S.safeImageSrc('http://example.com/mapa.png'), '');
assert.strictEqual(S.safeImageSrc('file:///etc/passwd'), '');
assert.strictEqual(S.safeImageSrc('vbscript:msgbox(1)'), '');
assert.strictEqual(S.safeImageSrc('https://example.com/a.png" onerror="alert(1)'), '');
assert.strictEqual(S.safeImageSrc(123), '');
assert.strictEqual(S.safeImageSrc(''), '');

// Importação: tamanho, extensão, tipo, JSON e raiz
assert.strictEqual(S.validateImportText('', {}).ok, false);
assert.strictEqual(S.validateImportText('{}', { name: 'backup.json', size: 2 }).ok, true);
assert.strictEqual(S.validateImportText('{}', { name: 'backup.exe' }).ok, false);
assert.strictEqual(S.validateImportText('{}', { name: 'backup.json', size: 60 * 1024 * 1024 }).ok, false);
assert.strictEqual(S.validateImportText('não é json', { name: 'backup.json' }).ok, false);
assert.strictEqual(S.validateImportText('[1,2,3]', { name: 'backup.json' }).ok, false);
assert.strictEqual(S.validateImportText('"texto"', { name: 'backup.json' }).ok, false);

// Chaves de protótipo removidas, resto preservado
const r = S.validateImportText('{"__proto__":{"x":1},"constructor":{},"personagem":"Teste"}', { name: 'ficha.json' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.data.personagem, 'Teste');
assert.strictEqual(Object.prototype.hasOwnProperty.call(r.data, '__proto__'), false);
assert.strictEqual({}.x, undefined);

// Limpeza de strings/números/imagens
assert.strictEqual(S.cleanString('abc', 2), 'ab');
assert.strictEqual(S.cleanString({ mal: true }), '');
assert.strictEqual(S.cleanNumber('999', 0, 0, 100), 100);
assert.strictEqual(S.cleanNumber('lixo', 7, 0, 100), 7);
const imgs = S.cleanImages([
  { src: 'data:image/png;base64,AAAA', caption: 'ok' },
  { src: 'javascript:alert(1)', caption: 'mal' },
  'lixo'
], () => 'id-teste');
assert.strictEqual(imgs.length, 1);
assert.strictEqual(imgs[0].caption, 'ok');

console.log('test-security.js: todos os testes passaram');
