// Pedir melhoria / reportar problema — abre o formulário de issue do
// repositório OFICIAL no GitHub, com título/corpo pré-preenchidos só
// com a versão do app. NENHUM dado da ficha é coletado ou enviado:
// quem escreve e envia é a pessoa, na página do GitHub.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FichaFeedback = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const OFFICIAL = { owner: 'sevblackjones', repo: 'ficha-e-dados-rpg' };
  const VERSION_RE = /^\d+\.\d+\.\d+$/;
  const TIPOS = {
    melhoria: {
      template: 'pedir-adicao.yml',
      titulo: '[Melhoria] ',
      corpo: '## O que tu quer que seja adicionado ou melhorado?\n\n\n## Pra que serviria na mesa?\n\n',
    },
    problema: {
      template: 'reportar-problema.yml',
      titulo: '[Problema] ',
      corpo: '## O que aconteceu?\n\n\n## O que tu esperava que acontecesse?\n\n\n## Como reproduzir (passo a passo)\n\n1. \n2. \n',
    },
  };

  function versaoSegura(v) {
    const s = String(v || '').trim().replace(/^v/i, '');
    return VERSION_RE.test(s) ? s : 'desconhecida';
  }

  // URL do formulário de issue, só no repo oficial via HTTPS.
  // tipo: 'melhoria' | 'problema'. versao: só X.Y.Z entra; resto vira
  // 'desconhecida' (nada arbitrário vai na URL).
  function feedbackUrl(tipo, versao, origem) {
    const t = TIPOS[tipo] || TIPOS.melhoria;
    const v = versaoSegura(versao);
    const de = origem === 'discord' ? 'bot Dado do Sol Obscuro (Discord)' : 'app Ficha de RPG';
    const corpo = t.corpo + '\n---\nVersão: ' + v + ' · Enviado pelo botão do ' + de + '.\n';
    const q = new URLSearchParams({ template: t.template, title: t.titulo, body: corpo });
    return 'https://github.com/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/issues/new?' + q.toString();
  }

  function issuesUrl() {
    return 'https://github.com/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/issues';
  }

  // Só aceita URL HTTPS do formulário/issues do repo oficial.
  function isOfficialFeedbackUrl(url) {
    if (typeof url !== 'string') return false;
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && u.hostname === 'github.com' &&
        (u.pathname === '/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/issues' ||
         u.pathname === '/' + OFFICIAL.owner + '/' + OFFICIAL.repo + '/issues/new') &&
        !u.username && !u.password;
    } catch (e) { return false; }
  }

  return { OFFICIAL, TIPOS, feedbackUrl, issuesUrl, isOfficialFeedbackUrl, versaoSegura };
});
