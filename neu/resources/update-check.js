// Verificação de atualização via GitHub Releases.
// Fluxo do Severus: toda atualização vai pro GitHub (release com o ZIP)
// e depois o pessoal atualiza baixando a nova versão.
// Funciona offline: se não houver internet ou o repositório ainda não
// estiver configurado, só avisa — o app continua normal.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FichaUpdate = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  function parseVersion(v) {
    return String(v || '').trim().replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  }
  // Retorna 1 se a > b, -1 se a < b, 0 se iguais.
  function compareVersions(a, b) {
    const pa = parseVersion(a), pb = parseVersion(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d !== 0) return d > 0 ? 1 : -1;
    }
    return 0;
  }
  function isConfigured(cfg) {
    return !!(cfg && cfg.owner && cfg.repo && cfg.owner !== 'OWNER' && cfg.repo !== 'REPO');
  }
  function latestReleaseUrl(cfg) {
    return 'https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo + '/releases/latest';
  }
  function releasesPageUrl(cfg) {
    return 'https://github.com/' + cfg.owner + '/' + cfg.repo + '/releases/latest';
  }
  // fetchFn injetável para teste (mock). Retorna sempre um objeto de status,
  // nunca lança: {status:'not-configured'|'up-to-date'|'update-available'|'offline'|'error', ...}
  async function checkForUpdate(cfg, fetchFn) {
    if (!isConfigured(cfg)) return { status: 'not-configured', current: cfg && cfg.version };
    const doFetch = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!doFetch) return { status: 'offline', current: cfg.version };
    let res;
    try {
      res = await doFetch(latestReleaseUrl(cfg), { headers: { Accept: 'application/vnd.github+json' } });
    } catch (e) {
      return { status: 'offline', current: cfg.version };
    }
    if (!res || !res.ok) return { status: 'error', current: cfg.version, httpStatus: res && res.status };
    let data;
    try { data = await res.json(); } catch (e) { return { status: 'error', current: cfg.version }; }
    const latest = String(data.tag_name || '').replace(/^v/i, '');
    if (!latest) return { status: 'error', current: cfg.version };
    const zip = (data.assets || []).find(a => /\.zip$/i.test(a.name || ''));
    const downloadUrl = (zip && zip.browser_download_url) || data.html_url || releasesPageUrl(cfg);
    if (compareVersions(latest, cfg.version) > 0) {
      return { status: 'update-available', current: cfg.version, latest, downloadUrl, releaseUrl: data.html_url || releasesPageUrl(cfg), notes: data.body || '' };
    }
    return { status: 'up-to-date', current: cfg.version, latest };
  }
  return { parseVersion, compareVersions, isConfigured, latestReleaseUrl, releasesPageUrl, checkForUpdate };
});
