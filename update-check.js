// Verificação de atualização via GitHub Releases — com segurança:
// só aceita o repositório OFICIAL, só HTTPS, versão em formato
// estrito X.Y.Z e URL de download validada antes de abrir.
// Fluxo do Severus: toda atualização vai pro GitHub (release com o ZIP)
// e depois o pessoal atualiza baixando a nova versão.
// Funciona offline: sem internet, só avisa — o app continua normal.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FichaUpdate = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const OFFICIAL = { owner: 'sevblackjones', repo: 'ficha-e-dados-rpg' };
  const VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)$/;

  function parseVersion(v) {
    const m = VERSION_RE.exec(String(v || '').trim());
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  function isValidVersion(v) { return !!parseVersion(v); }
  // Retorna 1 se a > b, -1 se a < b, 0 se iguais; null se inválida.
  function compareVersions(a, b) {
    const pa = parseVersion(a), pb = parseVersion(b);
    if (!pa || !pb) return null;
    for (let i = 0; i < 3; i++) {
      if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
    }
    return 0;
  }
  // Só o repositório oficial conta como configurado: config adulterada
  // apontando pra outro lugar é ignorada.
  function isConfigured(cfg) {
    return !!(cfg && cfg.owner === OFFICIAL.owner && cfg.repo === OFFICIAL.repo && isValidVersion(cfg.version));
  }
  function latestReleaseUrl() {
    return 'https://api.github.com/repos/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/releases/latest';
  }
  function releasesPageUrl() {
    return 'https://github.com/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/releases/latest';
  }
  // URL só é aceita se for HTTPS no github.com, dentro do repo oficial.
  function isOfficialUrl(url) {
    if (typeof url !== 'string') return false;
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && u.hostname === 'github.com' &&
        u.pathname.indexOf('/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/') === 0 &&
        !u.username && !u.password;
    } catch (e) { return false; }
  }
  // Avisa só se há versão nova E ela não foi dispensada ("Depois").
  // Se sair outra versão depois da dispensada, avisa de novo.
  function shouldNotify(latest, current, dismissed) {
    if (!isValidVersion(latest) || !isValidVersion(current)) return false;
    if (compareVersions(latest, current) !== 1) return false;
    if (dismissed && compareVersions(latest, dismissed) !== 1) return false;
    return true;
  }
  // fetchFn injetável para teste (mock). Nunca lança.
  async function checkForUpdate(cfg, fetchFn) {
    if (!isConfigured(cfg)) return { status: 'not-configured', current: cfg && cfg.version };
    const doFetch = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!doFetch) return { status: 'offline', current: cfg.version };
    let res;
    try {
      res = await doFetch(latestReleaseUrl(), { headers: { Accept: 'application/vnd.github+json' } });
    } catch (e) {
      return { status: 'offline', current: cfg.version };
    }
    if (!res || !res.ok) return { status: 'error', current: cfg.version, httpStatus: res && res.status };
    let data;
    try { data = await res.json(); } catch (e) { return { status: 'error', current: cfg.version }; }
    if (!data || typeof data !== 'object') return { status: 'error', current: cfg.version };
    const latest = String(data.tag_name || '').trim().replace(/^v/i, '');
    if (!isValidVersion(latest)) return { status: 'error', current: cfg.version };
    const zip = (Array.isArray(data.assets) ? data.assets : [])
      .find(a => a && /\.zip$/i.test(a.name || '') && isOfficialUrl(a.browser_download_url));
    const downloadUrl = (zip && zip.browser_download_url) ||
      (isOfficialUrl(data.html_url) ? data.html_url : releasesPageUrl());
    if (compareVersions(latest, cfg.version) === 1) {
      return { status: 'update-available', current: cfg.version, latest, downloadUrl, releaseUrl: releasesPageUrl() };
    }
    return { status: 'up-to-date', current: cfg.version, latest };
  }
  return { OFFICIAL, parseVersion, isValidVersion, compareVersions, isConfigured, latestReleaseUrl, releasesPageUrl, isOfficialUrl, shouldNotify, checkForUpdate };
});
