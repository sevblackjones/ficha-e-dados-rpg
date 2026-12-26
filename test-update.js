// Teste simulado da verificação de atualização (mock do GitHub) e da
// comparação de versões. Rodar: node test-update.js
const assert = require('assert');
const U = require('./update-check.js');

assert.strictEqual(U.compareVersions('2.2.0', '2.1.0'), 1);
assert.strictEqual(U.compareVersions('v2.2.0', '2.2.0'), 0);
assert.strictEqual(U.compareVersions('2.1.9', '2.2.0'), -1);
assert.strictEqual(U.isConfigured({ owner: 'OWNER', repo: 'REPO' }), false);
assert.strictEqual(U.isConfigured({ owner: 'severus', repo: 'ficha-de-rpg' }), true);

const cfg = { version: '2.2.0', owner: 'severus', repo: 'ficha-de-rpg' };
const mockRelease = tag => async url => {
  assert.ok(url.includes('/repos/severus/ficha-de-rpg/releases/latest'), url);
  return {
    ok: true,
    json: async () => ({
      tag_name: tag,
      html_url: 'https://github.com/severus/ficha-de-rpg/releases/tag/' + tag,
      assets: [{ name: 'Ficha-de-RPG-Windows.zip', browser_download_url: 'https://example.invalid/Ficha-de-RPG-Windows.zip' }]
    })
  };
};

(async () => {
  let r = await U.checkForUpdate({ version: '2.2.0', owner: 'OWNER', repo: 'REPO' }, mockRelease('v9.9.9'));
  assert.strictEqual(r.status, 'not-configured');

  r = await U.checkForUpdate(cfg, mockRelease('v2.3.0'));
  assert.strictEqual(r.status, 'update-available');
  assert.strictEqual(r.latest, '2.3.0');
  assert.ok(r.downloadUrl.endsWith('.zip'));

  r = await U.checkForUpdate(cfg, mockRelease('v2.2.0'));
  assert.strictEqual(r.status, 'up-to-date');

  r = await U.checkForUpdate(cfg, async () => { throw new Error('sem rede'); });
  assert.strictEqual(r.status, 'offline');

  r = await U.checkForUpdate(cfg, async () => ({ ok: false, status: 404 }));
  assert.strictEqual(r.status, 'error');

  console.log('test-update.js: todos os testes passaram');
})();
