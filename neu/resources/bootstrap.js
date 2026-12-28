(async () => {
  const KEYS = ['ficha-rpg-app-v2', 'ficha-rpg-app-v1', 'ficha-rpg-update-dismissed', 'ficha-rpg-mode', 'ficha-rpg-master-v1'];
  try {
    if (window.Neutralino) {
      Neutralino.init();
      for (const k of KEYS) {
        try {
          const v = await Neutralino.storage.getData(k);
          if (v) localStorage.setItem(k, v);
        } catch (e) { /* sem dados salvos ainda */ }
      }
      const synced = {};
      const sync = () => {
        for (const k of KEYS) {
          const v = localStorage.getItem(k);
          if (v && v !== synced[k]) {
            synced[k] = v;
            Neutralino.storage.setData(k, v).catch(() => { synced[k] = null; });
          }
        }
      };
      setInterval(sync, 800);
      window.addEventListener('pagehide', sync);
      window.addEventListener('beforeunload', sync);
    }
  } catch (e) { /* segue só com localStorage */ }
  const s = document.createElement('script');
  s.src = 'app.js';
  s.onload = () => {
    const m = document.createElement('script');
    m.src = 'master.js';
    document.body.appendChild(m);
  };
  document.body.appendChild(s);
})();
