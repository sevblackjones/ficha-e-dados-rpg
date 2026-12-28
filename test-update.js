// Teste da verificação de atualização (mock do GitHub), da comparação
// de versões, da notificação (dispensar/avisar de novo) e das regras
// de segurança: só repo oficial, só HTTPS, versão estrita X.Y.Z.
// Rodar: node test-update.js
const assert = require('assert');
const U = require('./update-check.js');

// Comparação de versões
assert.strictEqual(U.compareVersions('2.9.0', '2.8.1'), 1);
assert.strictEqual(U.compareVersions('v2.9.0', '2.9.0'), 0);
assert.strictEqual(U.compareVersions('2.8.9', '2.9.0'), -1);
assert.strictEqual(U.compareVersions('2.9', '2.9.0'), null);
assert.strictEqual(U.compareVersions('v2.9.0-beta', '2.9.0'), null);
assert.strictEqual(U.isValidVersion('2.9.0'), true);
assert.strictEqual(U.isValidVersion('9.9.9; rm -rf'), false);

// Só o repositório oficial conta como configurado
assert.strictEqual(U.isConfigured({ version: '2.9.0', owner: 'sevblackjones', repo: 'ficha-e-dados-rpg' }), true);
assert.strictEqual(U.isConfigured({ version: '2.9.0', owner: 'outro', repo: 'ficha-e-dados-rpg' }), false);
assert.strictEqual(U.isConfigured({ version: '2.9.0', owner: 'sevblackjones', repo: 'outro-repo' }), false);
assert.strictEqual(U.isConfigured({ version: 'x', owner: 'sevblackjones', repo: 'ficha-e-dados-rpg' }), false);

// URL oficial: só HTTPS, github.com, dentro do repo oficial
assert.strictEqual(U.isOfficialUrl('https://github.com/sevblackjones/ficha-e-dados-rpg/releases/download/v2.9.0/Ficha.zip'), true);
assert.strictEqual(U.isOfficialUrl('http://github.com/sevblackjones/ficha-e-dados-rpg/releases'), false);
assert.strictEqual(U.isOfficialUrl('https://github.com/outro/ficha-e-dados-rpg/releases'), false);
assert.strictEqual(U.isOfficialUrl('https://github.com.evil.com/sevblackjones/ficha-e-dados-rpg/'), false);
assert.strictEqual(U.isOfficialUrl('https://user:pass@github.com/sevblackjones/ficha-e-dados-rpg/'), false);
assert.strictEqual(U.isOfficialUrl('javascript:alert(1)'), false);

// Notificação: avisa versão nova, não repete dispensada, avisa outra
assert.strictEqual(U.shouldNotify('2.9.0', '2.8.1', null), true);
assert.strictEqual(U.shouldNotify('2.9.0', '2.8.1', '2.9.0'), false);
assert.strictEqual(U.shouldNotify('2.10.0', '2.8.1', '2.9.0'), true);
assert.strictEqual(U.shouldNotify('2.8.1', '2.8.1', null), false);
assert.strictEqual(U.shouldNotify('lixo', '2.8.1', null), false);

const cfg = { version: '2.8.1', owner: 'sevblackjones', repo: 'ficha-e-dados-rpg' };
const mockRelease = (tag, assetUrl) => async url => {
  assert.strictEqual(url, 'https://api.github.com/repos/sevblackjones/ficha-e-dados-rpg/releases/latest');
  return {
    ok: true,
    json: async () => ({
      tag_name: tag,
      html_url: 'https://github.com/sevblackjones/ficha-e-dados-rpg/releases/tag/' + tag,
      assets: [{ name: 'Ficha-de-RPG-Windows.zip', browser_download_url: assetUrl }]
    })
  };
};
const officialZip = 'https://github.com/sevblackjones/ficha-e-dados-rpg/releases/download/v2.9.0/Ficha-de-RPG-Windows.zip';

(async () => {
  // Config adulterada: nem consulta
  let r = await U.checkForUpdate({ version: '2.8.1', owner: 'outro', repo: 'x' }, mockRelease('v9.9.9', officialZip));
  assert.strictEqual(r.status, 'not-configured');

  // Versão nova com ZIP oficial
  r = await U.checkForUpdate(cfg, mockRelease('v2.9.0', officialZip));
  assert.strictEqual(r.status, 'update-available');
  assert.strictEqual(r.latest, '2.9.0');
  assert.strictEqual(r.downloadUrl, officialZip);

  // ZIP fora do oficial é descartado: cai pra página da release
  r = await U.checkForUpdate(cfg, mockRelease('v2.9.0', 'https://example.invalid/Ficha.zip'));
  assert.strictEqual(r.status, 'update-available');
  assert.ok(r.downloadUrl.startsWith('https://github.com/sevblackjones/ficha-e-dados-rpg/'), r.downloadUrl);

  // Já atualizado
  r = await U.checkForUpdate(cfg, mockRelease('v2.8.1', officialZip));
  assert.strictEqual(r.status, 'up-to-date');

  // Tag em formato inválido: erro, sem aviso
  r = await U.checkForUpdate(cfg, mockRelease('release-nova', officialZip));
  assert.strictEqual(r.status, 'error');

  // Offline e erro HTTP: app continua normal
  r = await U.checkForUpdate(cfg, async () => { throw new Error('sem rede'); });
  assert.strictEqual(r.status, 'offline');
  r = await U.checkForUpdate(cfg, async () => ({ ok: false, status: 404 }));
  assert.strictEqual(r.status, 'error');

  console.log('test-update.js: todos os testes passaram');
})();
