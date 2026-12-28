// Dado da ficha: lógica pura de rolagem (sem DOM), testável em Node.
// Regra do Severus: contador único de críticos 0/5 — cada crítico natural
// no d20 (20 ou 1) soma +1; no 5º crítico dispara um evento e o contador
// zera. O evento é positivo se o 5º crítico foi 20 e negativo se foi 1,
// com intensidade rolada em 1d100. Bônus entra em toda rolagem manual.
// Múltiplos dados: o padrão da ficha é só o Nd20 (N de 1 a 20), ex.:
// 5 inimigos = 5d20. O mesmo bônus vale pra cada dado (total por dado) e
// o resultado é a SEQUÊNCIA EXATA na ordem rolada (Dado 1, Dado 2, ...).
// Cada crítico natural nos d20 conta na ordem: o evento pode disparar no
// meio da sequência e a contagem continua nos dados restantes.
// Dados customizados: além do padrão (só d20), cada ficha pode criar
// os seus pelo + (ex.: 1d4, 1d6, 1d100, 1d5) com lados de 2 a 1000 e
// nome opcional — só o d20 não vira customizado, pois já é o padrão,
// salvos na ficha/backup e removíveis sem apagar o histórico. Quantidade,
// bônus, sequência e animação valem igual; crítico/falha/evento continuam
// só no d20 natural — tirar o máximo/mínimo num dado customizado (ou num
// d4/d6/d100) não mexe no contador.
// Não é coleta/aba de dados: é só a ferramenta de rolar, com histórico curto.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FichaDice = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const SIDES = [20]; // dado padrão da ficha: só o d20 tem botão fixo
  const CRIT_GOAL = 5;
  const HISTORY_MAX = 50;
  const BONUS_MIN = -99;
  const BONUS_MAX = 99;
  const QTY_MIN = 1;
  const QTY_MAX = 20;
  const CUSTOM_SIDES_MIN = 2;
  const CUSTOM_SIDES_MAX = 1000;
  const CUSTOM_MAX = 20;
  const CUSTOM_NAME_MAX = 40;

  function clampBonus(v) {
    const n = Math.trunc(Number(v) || 0);
    return Math.max(BONUS_MIN, Math.min(BONUS_MAX, n));
  }
  function clampQty(v) {
    const n = Math.trunc(Number(v));
    if (!Number.isFinite(n)) return QTY_MIN;
    return Math.max(QTY_MIN, Math.min(QTY_MAX, n));
  }
  function blankDice() {
    return { bonus: 0, qty: 1, critCount: 0, custom: [], history: [], last: null };
  }
  // Lados válidos pra rolar: inteiro de 2 a 1000 (padrão d20 incluso).
  function validSides(sides) {
    return Number.isInteger(sides) && sides >= CUSTOM_SIDES_MIN && sides <= CUSTOM_SIDES_MAX;
  }
  function cleanCustomName(name) {
    return String(name == null ? '' : name).trim().slice(0, CUSTOM_NAME_MAX);
  }
  // Lista de dados customizados salva: só entradas sãs, sem duplicar id,
  // sem recriar o padrão d20, com teto. Customizados salvos de versões
  // anteriores permanecem (inclusive d4/d6/d100 criados pelo +).
  // Lixo vira lista vazia, sem quebrar.
  function normalizeCustom(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((d, i) => {
      if (!d || typeof d !== 'object') return;
      const sides = Math.trunc(Number(d.sides));
      if (!validSides(sides) || SIDES.includes(sides)) return;
      let id = String(d.id || '');
      if (!id || seen.has(id)) id = 'custom-' + sides + '-' + (i + 1);
      if (seen.has(id)) return;
      seen.add(id);
      out.push({ id, sides, name: cleanCustomName(d.name) });
    });
    return out.slice(0, CUSTOM_MAX);
  }
  function validateCustom(dice, sides, name, ignoreId) {
    const n = Number(sides);
    if (!Number.isInteger(n) || n < CUSTOM_SIDES_MIN || n > CUSTOM_SIDES_MAX)
      return { ok: false, error: 'Lados precisa ser um número inteiro de ' + CUSTOM_SIDES_MIN + ' a ' + CUSTOM_SIDES_MAX + ' (ex.: 5 pra criar o 1d5).' };
    if (SIDES.includes(n))
      return { ok: false, error: 'O 1d20 já é o dado padrão da ficha — ele já tem botão.' };
    const cleanName = cleanCustomName(name);
    const dup = (dice.custom || []).some(d => d.id !== ignoreId && d.sides === n
      && cleanCustomName(d.name).toLowerCase() === cleanName.toLowerCase());
    if (dup)
      return { ok: false, error: 'Já existe um dado 1d' + n + (cleanName ? ' chamado "' + cleanName + '"' : ' sem nome') + ' nesta ficha.' };
    return { ok: true, sides: n, name: cleanName };
  }
  // Cria dado customizado na ficha. Devolve { ok, die } ou { ok:false, error }.
  function addCustomDie(dice, sides, name, id) {
    dice.custom = normalizeCustom(dice.custom);
    if (dice.custom.length >= CUSTOM_MAX)
      return { ok: false, error: 'Limite de ' + CUSTOM_MAX + ' dados customizados por ficha. Remove um pra criar outro.' };
    const v = validateCustom(dice, sides, name, null);
    if (!v.ok) return v;
    const die = { id: String(id || Math.random().toString(36).slice(2, 10)), sides: v.sides, name: v.name };
    dice.custom.push(die);
    return { ok: true, die };
  }
  // Edita lados/nome de um customizado. Histórico antigo não muda: cada
  // rolagem guarda os lados/nome da época em que foi rolada.
  function updateCustomDie(dice, id, sides, name) {
    dice.custom = normalizeCustom(dice.custom);
    const die = dice.custom.find(d => d.id === id);
    if (!die) return { ok: false, error: 'Dado customizado não encontrado.' };
    const v = validateCustom(dice, sides, name, id);
    if (!v.ok) return v;
    die.sides = v.sides;
    die.name = v.name;
    return { ok: true, die };
  }
  // Remove só o botão: histórico/última rolagem ficam intactos.
  function removeCustomDie(dice, id) {
    dice.custom = normalizeCustom(dice.custom);
    const before = dice.custom.length;
    dice.custom = dice.custom.filter(d => d.id !== id);
    return dice.custom.length < before;
  }
  function critOf(sides, natural) {
    return sides === 20 && natural === 20 ? 'success'
      : sides === 20 && natural === 1 ? 'fail' : null;
  }
  function validRoll(r, sides) {
    return r && Number.isFinite(r.natural) && r.natural >= 1 && r.natural <= sides;
  }
  function cleanEvent(ev) {
    return ev && (ev.polarity === 'positive' || ev.polarity === 'negative')
      ? { polarity: ev.polarity, intensity: Math.max(1, Math.min(100, Math.trunc(ev.intensity) || 1)) }
      : null;
  }
  function cleanRoll(r, sides, index, fallbackBonus, fallbackEvent) {
    const natural = Math.trunc(r.natural);
    const bonus = clampBonus(r.bonus != null ? r.bonus : fallbackBonus);
    return {
      index,
      natural,
      bonus,
      total: natural + bonus,
      crit: critOf(sides, natural),
      critCount: Math.max(0, Math.min(CRIT_GOAL, Math.trunc(r.critCount) || 0)),
      event: cleanEvent(r.event) || cleanEvent(fallbackEvent)
    };
  }
  // Entrada de histórico = uma rolagem (1 dado ou sequência de N dados).
  // Aceita o formato antigo (um dado só, sem `rolls`) e o novo (com a
  // sequência em `rolls`, na ordem). Os campos natural/bonus/total/crit/
  // event no topo espelham o Dado 1 / primeiro evento, pra leitores
  // antigos continuarem funcionando.
  function validEntry(e) {
    if (!e || !validSides(e.sides)) return false;
    if (Array.isArray(e.rolls) && e.rolls.length)
      return e.rolls.length <= QTY_MAX && e.rolls.every(r => validRoll(r, e.sides));
    return validRoll(e, e.sides) && Number.isFinite(e.total);
  }
  function cleanEntry(e) {
    const hasRolls = Array.isArray(e.rolls) && e.rolls.length;
    const rawRolls = hasRolls ? e.rolls : [e];
    const rolls = rawRolls.map((r, i) =>
      cleanRoll(r, e.sides, i + 1, e.bonus, !hasRolls && i === 0 ? e.event : null));
    const first = rolls[0];
    const lastRoll = rolls[rolls.length - 1];
    const events = rolls.filter(r => r.event)
      .map(r => ({ index: r.index, polarity: r.event.polarity, intensity: r.event.intensity }));
    return {
      id: String(e.id || ''),
      ts: Number(e.ts) || 0,
      sides: e.sides,
      name: cleanCustomName(e.name),
      qty: rolls.length,
      rolls,
      natural: first.natural,
      bonus: first.bonus,
      total: first.total,
      crit: first.crit,
      critCount: lastRoll.critCount,
      event: events.length ? { polarity: events[0].polarity, intensity: events[0].intensity } : null,
      events
    };
  }
  // Aceita estado salvo de versões antigas/importações: qualquer coisa
  // estranha vira dado zerado, sem quebrar a ficha.
  function normalizeDice(d) {
    if (!d || typeof d !== 'object') return blankDice();
    const history = (Array.isArray(d.history) ? d.history : [])
      .filter(validEntry).map(cleanEntry).slice(0, HISTORY_MAX);
    const last = validEntry(d.last) ? cleanEntry(d.last) : (history[0] || null);
    let critCount = Math.trunc(Number(d.critCount) || 0);
    if (!Number.isFinite(critCount) || critCount < 0) critCount = 0;
    if (critCount >= CRIT_GOAL) critCount = critCount % CRIT_GOAL;
    return { bonus: clampBonus(d.bonus), qty: clampQty(d.qty), critCount, custom: normalizeCustom(d.custom), history, last };
  }
  function rollDie(sides, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    return 1 + Math.floor(Math.min(0.999999999, Math.max(0, r())) * sides);
  }
  // Rola N dados (opts.qty ou dice.qty, 1–20) na ordem, aplica o mesmo
  // bônus a cada dado, atualiza contador de críticos/histórico no estado
  // recebido e devolve a entrada com a sequência completa em `rolls`.
  // O contador anda dado a dado: se o 5º crítico cai no meio da
  // sequência, o evento (com intensidade 1d100) dispara ali e os dados
  // restantes continuam contando do zero.
  // opts: { qty, rng, now, id, name } injetáveis para teste. `name` é o
  // nome do dado customizado (snapshot na entrada do histórico).
  function performRoll(dice, sides, opts) {
    if (!validSides(sides)) throw new Error('Dado inválido: 1d' + sides);
    const o = opts || {};
    const qty = clampQty(o.qty != null ? o.qty : dice.qty);
    dice.qty = qty;
    const bonus = clampBonus(dice.bonus);
    const rolls = [];
    for (let i = 1; i <= qty; i++) {
      const natural = rollDie(sides, o.rng);
      const crit = critOf(sides, natural);
      let event = null;
      if (crit) {
        dice.critCount = (Math.trunc(dice.critCount) || 0) + 1;
        if (dice.critCount >= CRIT_GOAL) {
          dice.critCount = 0;
          event = {
            polarity: crit === 'success' ? 'positive' : 'negative',
            intensity: rollDie(100, o.rng)
          };
        }
      }
      rolls.push({
        index: i,
        natural,
        bonus,
        total: natural + bonus,
        crit,
        critCount: Math.trunc(dice.critCount) || 0,
        event
      });
    }
    const events = rolls.filter(r => r.event)
      .map(r => ({ index: r.index, polarity: r.event.polarity, intensity: r.event.intensity }));
    const entry = {
      id: o.id || Math.random().toString(36).slice(2, 10),
      ts: o.now || Date.now(),
      sides,
      name: cleanCustomName(o.name),
      qty,
      rolls,
      natural: rolls[0].natural,
      bonus,
      total: rolls[0].total,
      crit: rolls[0].crit,
      critCount: Math.trunc(dice.critCount) || 0,
      event: events.length ? { polarity: events[0].polarity, intensity: events[0].intensity } : null,
      events
    };
    dice.history = [entry, ...(Array.isArray(dice.history) ? dice.history : [])].slice(0, HISTORY_MAX);
    dice.last = entry;
    return entry;
  }
  // "17 + 3 = 20" / "17 − 2 = 15" / "17 = 17" (sem bônus)
  function formatFormula(e) {
    if (!e) return '';
    if (!e.bonus) return e.natural + ' = ' + e.total;
    return e.natural + (e.bonus > 0 ? ' + ' + e.bonus : ' − ' + Math.abs(e.bonus)) + ' = ' + e.total;
  }
  return { SIDES, CRIT_GOAL, HISTORY_MAX, QTY_MIN, QTY_MAX, CUSTOM_SIDES_MIN, CUSTOM_SIDES_MAX, CUSTOM_MAX, CUSTOM_NAME_MAX, clampBonus, clampQty, blankDice, normalizeDice, normalizeCustom, validSides, cleanCustomName, addCustomDie, updateCustomDie, removeCustomDie, rollDie, performRoll, formatFormula };
});
