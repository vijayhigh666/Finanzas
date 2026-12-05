'use strict';
/* =====================  UTILIDADES  ===================== */
const U = {
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
  pad: n => String(n).padStart(2, '0'),
  iso(d) { return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); },
  today() { return U.iso(new Date()); },
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
  clamp(y, m0, day) { return Math.min(day, new Date(y, m0 + 1, 0).getDate()); },
  addMonthsKey(key, n) { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1); },
  dateIn(key, day) { const [y, m] = key.split('-').map(Number); return U.iso(new Date(y, m - 1, U.clamp(y, m - 1, day))); },
  daysTo(s) { return Math.round((U.parse(s) - U.parse(U.today())) / 86400000); },
  money(n, cur) { n = Number(n) || 0; return (n < 0 ? '-' : '') + (cur || 'S/') + ' ' + Math.abs(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
  fdate(s) { if (!s) return '—'; const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; },
  MESES: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  mlabel(key) { const [y, m] = key.split('-').map(Number); return U.MESES[m - 1] + ' ' + y; },
  mshort(key) { const [, m] = key.split('-').map(Number); return U.MESES[m - 1].slice(0, 3); }
};

const Plug = n => { try { return (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins[n]) || null; } catch (e) { return null; } };
const isNative = () => { try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } };

/* Almacenamiento local en el celular (Preferences nativo / localStorage en navegador) */
const Disk = {
  async get(k) { const P = Plug('Preferences'); if (isNative() && P) { const r = await P.get({ key: k }); return r.value; } return localStorage.getItem(k); },
  async set(k, v) { const P = Plug('Preferences'); if (isNative() && P) { await P.set({ key: k, value: v }); } else localStorage.setItem(k, v); },
  async del(k) { const P = Plug('Preferences'); if (isNative() && P) { await P.remove({ key: k }); } else localStorage.removeItem(k); }
};

const CATS = {
  egreso: ['Alimentación', 'Transporte', 'Servicios', 'Casa', 'Celular', 'Tarjeta', 'Salud', 'Educación', 'Ocio', 'Ropa', 'Suscripciones', 'Préstamo dado', 'Otros'],
  ingreso: ['Sueldo', 'Negocio', 'Alquiler', 'Intereses', 'Ventas', 'Cobro de préstamo', 'Otros']
};

/* =====================  STORE  ===================== */
const Store = (function () {
  const KEY = 'mf_db_v1', BGKEY = 'mf_bg_v1';
  const empty = () => ({
    v: 1,
    settings: { currency: 'S/', initial: 0, antThreshold: 20, antMinCount: 3, notifyDaysBefore: 2, notifyHour: 9 },
    tx: [], fixed: [], cards: [], cardMov: [], oblig: [], obligPay: [], loans: [], loanPay: []
  });
  let db = empty();
  let onSave = null;

  function normalize(o) {
    const e = empty();
    const r = Object.assign(e, o || {});
    r.settings = Object.assign(e.settings, (o && o.settings) || {});
    ['tx', 'fixed', 'cards', 'cardMov', 'oblig', 'obligPay', 'loans', 'loanPay'].forEach(k => { if (!Array.isArray(r[k])) r[k] = []; });
    return r;
  }

  async function load() {
    try { const raw = await Disk.get(KEY); if (raw) db = normalize(JSON.parse(raw)); } catch (e) { console.error(e); db = empty(); }
    applyFixed();
    await save();
  }
  async function save() { try { await Disk.set(KEY, JSON.stringify(db)); } catch (e) { console.error(e); } if (onSave) onSave(); }
  function replaceAll(o) { db = normalize(o); applyFixed(); return save(); }
  async function wipe() { db = empty(); await save(); }

  /* ---------- Movimientos ---------- */
  const S = () => db.settings;
  function addTx(t) { t.id = t.id || U.uid(); t.amount = Number(t.amount) || 0; db.tx.push(t); return t; }
  function balance() { return Number(S().initial || 0) + db.tx.reduce((a, t) => a + (t.type === 'ingreso' ? t.amount : -t.amount), 0); }
  function monthTotals(key) {
    let ing = 0, egr = 0;
    db.tx.forEach(t => { if (t.date.slice(0, 7) === key) { if (t.type === 'ingreso') ing += t.amount; else egr += t.amount; } });
    return { ing, egr, net: ing - egr };
  }
  function catTotals(key, type) {
    const m = {};
    db.tx.forEach(t => { if (t.type === type && t.date.slice(0, 7) === key) m[t.cat || 'Otros'] = (m[t.cat || 'Otros'] || 0) + t.amount; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }
  function monthKeys() {
    const s = new Set(db.tx.map(t => t.date.slice(0, 7))); s.add(U.today().slice(0, 7));
    return [...s].sort();
  }
  /* Gastos hormiga: gastos pequeños y repetidos */
  function hormigas(key) {
    const th = Number(S().antThreshold) || 20, mc = Number(S().antMinCount) || 3, g = {};
    db.tx.forEach(t => {
      if (t.type !== 'egreso' || t.date.slice(0, 7) !== key) return;
      const forced = t.tag === 'hormiga';
      if (forced || (t.amount <= th && !t.fixedId && !t.src)) {
        const k = (t.desc || t.cat || '').trim().toLowerCase();
        const o = g[k] || (g[k] = { name: t.desc || t.cat, count: 0, total: 0, forced: false });
        o.count++; o.total += t.amount; if (forced) o.forced = true;
      }
    });
    const list = Object.values(g).filter(o => o.count >= mc || o.forced).sort((a, b) => b.total - a.total);
    return { list, total: list.reduce((a, o) => a + o.total, 0) };
  }

  /* ---------- Fijos (ingresos / egresos recurrentes) ---------- */
  function applyFixed() {
    const tk = U.today();
    db.fixed.forEach(f => {
      if (!f.active || !f.start) return;
      f.applied = f.applied || [];
      let key = f.start.slice(0, 7), guard = 0;
      while (guard++ < 600) {
        const d = U.dateIn(key, f.day);
        if (d > tk) break;
        if (d >= f.start && !f.applied.includes(key)) {
          f.applied.push(key);
          addTx({ type: f.type, desc: f.desc, amount: f.amount, date: d, cat: f.cat, tag: 'fijo', fixedId: f.id, src: 'fixed' });
        }
        key = U.addMonthsKey(key, 1);
      }
    });
  }

  /* ---------- Obligaciones (casa / celular) ---------- */
  function oblDue(o, n) {
    if (o.total > 0 && n >= o.total) return null;
    const [y, m] = o.start.split('-').map(Number);
    const mm = m - 1 + n, yy = y + Math.floor(mm / 12), m2 = ((mm % 12) + 12) % 12;
    return U.iso(new Date(yy, m2, U.clamp(yy, m2, o.day)));
  }
  function oblNext(o) { return oblDue(o, o.paid); }
  function oblPay(id, amount, date, createTx) {
    const o = db.oblig.find(x => x.id === id); if (!o) return;
    o.paid++;
    const pay = { id: U.uid(), oblId: id, n: o.paid, amount: Number(amount) || 0, date, txId: '' };
    if (createTx) {
      const t = addTx({ type: 'egreso', desc: 'Pago ' + o.name + (o.total > 0 ? ' (' + o.paid + '/' + o.total + ')' : ''), amount: pay.amount, date, cat: o.kind === 'casa' ? 'Casa' : 'Celular', tag: 'fijo', src: 'oblig', oblId: id });
      pay.txId = t.id;
    }
    db.obligPay.push(pay);
  }
  function oblUndo(id) {
    const o = db.oblig.find(x => x.id === id); if (!o || o.paid <= 0) return false;
    const pays = db.obligPay.filter(p => p.oblId === id);
    const last = pays[pays.length - 1];
    if (last) { db.obligPay = db.obligPay.filter(p => p.id !== last.id); if (last.txId) db.tx = db.tx.filter(t => t.id !== last.txId); }
    o.paid--; return true;
  }

  /* ---------- Tarjetas ---------- */
  function cardDebt(c) {
    return db.cardMov.filter(m => m.cardId === c.id).reduce((a, m) => a + (m.kind === 'compra' ? m.amount : -m.amount), 0);
  }
  function cardDue(c, from) {
    from = from || U.today();
    const d = U.parse(from); let y = d.getFullYear(), m = d.getMonth();
    let ds = U.iso(new Date(y, m, U.clamp(y, m, c.dueDay)));
    if (ds < from) { m++; ds = U.iso(new Date(y, m, U.clamp(y, m, c.dueDay))); }
    return ds;
  }
  function cardMovAdd(cardId, kind, desc, amount, date, createTx) {
    const m = { id: U.uid(), cardId, kind, desc, amount: Number(amount) || 0, date, txId: '' };
    if (kind === 'pago' && createTx) {
      const c = db.cards.find(x => x.id === cardId);
      const t = addTx({ type: 'egreso', desc: 'Pago tarjeta ' + (c ? c.name : ''), amount: m.amount, date, cat: 'Tarjeta', tag: 'normal', src: 'card' });
      m.txId = t.id;
    }
    db.cardMov.push(m); return m;
  }

  /* ---------- Préstamos (dinero que presté) ---------- */
  function loanPaid(l) { return db.loanPay.filter(p => p.loanId === l.id).reduce((a, p) => a + p.amount, 0); }
  function loanPending(l) { return Math.max(0, l.amount - loanPaid(l)); }
  function loanCreate(l, createTx) {
    l.id = U.uid(); l.amount = Number(l.amount) || 0; l.txId = '';
    if (createTx) { const t = addTx({ type: 'egreso', desc: 'Préstamo a ' + l.person, amount: l.amount, date: l.date, cat: 'Préstamo dado', tag: 'normal', src: 'loan' }); l.txId = t.id; }
    db.loans.push(l); return l;
  }
  function loanCollect(loanId, amount, date, createTx) {
    const l = db.loans.find(x => x.id === loanId); if (!l) return;
    const p = { id: U.uid(), loanId, amount: Number(amount) || 0, date, txId: '' };
    if (createTx) { const t = addTx({ type: 'ingreso', desc: 'Cobro de ' + l.person, amount: p.amount, date, cat: 'Cobro de préstamo', tag: 'normal', src: 'loan' }); p.txId = t.id; }
    db.loanPay.push(p);
  }

  /* ---------- Eventos futuros (dashboard + notificaciones) ---------- */
  function events(maxPerItem) {
    maxPerItem = maxPerItem || 6;
    const ev = [], t = U.today();
    db.fixed.forEach(f => {
      if (!f.active) return;
      let key = t.slice(0, 7), c = 0, g = 0;
      while (c < maxPerItem && g++ < 30) {
        const d = U.dateIn(key, f.day);
        if (d >= t && d >= f.start) { ev.push({ date: d, title: f.desc, amount: f.amount, kind: f.type === 'ingreso' ? 'cobro' : 'pago', mod: 'fixed', label: f.type === 'ingreso' ? 'Ingreso fijo' : 'Egreso fijo' }); c++; }
        key = U.addMonthsKey(key, 1);
      }
    });
    db.oblig.forEach(o => {
      for (let k = 0; k < maxPerItem; k++) {
        const d = oblDue(o, o.paid + k); if (!d) break;
        ev.push({ date: d, title: o.name, amount: o.amount, kind: 'pago', mod: o.kind, label: o.kind === 'casa' ? 'Pago de casa' : 'Pago de celular', overdue: d < t });
      }
    });
    db.cards.forEach(c => {
      const debt = cardDebt(c); if (debt <= 0) return;
      let from = t;
      for (let k = 0; k < 2; k++) { const d = cardDue(c, from); ev.push({ date: d, title: 'Tarjeta ' + c.name, amount: debt, kind: 'pago', mod: 'card', label: 'Vence tarjeta' }); from = U.iso(new Date(U.parse(d).getTime() + 86400000)); }
    });
    db.loans.forEach(l => {
      const p = loanPending(l); if (p <= 0 || !l.due) return;
      ev.push({ date: l.due, title: l.person + ' debe pagarte', amount: p, kind: 'cobro', mod: 'loan', label: 'Préstamo', overdue: l.due < t });
    });
    return ev.sort((a, b) => a.date.localeCompare(b.date));
  }

  /* ---------- Proyección ---------- */
  function avgVariable() {
    const cur = U.today().slice(0, 7), vals = [];
    for (let i = 1; i <= 3; i++) {
      const key = U.addMonthsKey(cur, -i);
      const has = db.tx.some(t => t.date.slice(0, 7) === key);
      if (!has) continue;
      vals.push(db.tx.filter(t => t.type === 'egreso' && !t.src && t.date.slice(0, 7) === key).reduce((a, t) => a + t.amount, 0));
    }
    if (!vals.length) return 0;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  function forecast(n) {
    n = n || 6;
    const t = U.today(), cur = t.slice(0, 7), avg = avgVariable();
    const spentVar = db.tx.filter(x => x.type === 'egreso' && !x.src && x.date.slice(0, 7) === cur).reduce((a, x) => a + x.amount, 0);
    let bal = balance(); const rows = [];
    for (let i = 0; i < n; i++) {
      const key = U.addMonthsKey(cur, i);
      let ingF = 0, egrF = 0, obl = 0, card = 0, loans = 0;
      db.fixed.forEach(f => {
        if (!f.active) return;
        const d = U.dateIn(key, f.day);
        if (d < f.start || (i === 0 && d <= t)) return;
        if (f.type === 'ingreso') ingF += f.amount; else egrF += f.amount;
      });
      db.oblig.forEach(o => {
        for (let k = 0; k < 400; k++) {
          const d = oblDue(o, o.paid + k); if (!d) break;
          const dk = d.slice(0, 7);
          if (dk === key || (i === 0 && dk < key)) obl += o.amount;
          if (dk > key) break;
        }
      });
      db.cards.forEach(c => { const debt = cardDebt(c); if (debt > 0) { const d = cardDue(c); if (d.slice(0, 7) === key) card += debt; } });
      db.loans.forEach(l => { const p = loanPending(l); if (p > 0 && l.due && (l.due.slice(0, 7) === key || (i === 0 && l.due < t))) loans += p; });
      const vari = i === 0 ? Math.max(0, avg - spentVar) : avg;
      const net = ingF + loans - egrF - obl - card - vari;
      bal += net;
      rows.push({ key, ingF, egrF, obl, card, loans, vari, net, bal });
    }
    return { rows, avg };
  }

  return {
    get db() { return db; }, set onSave(f) { onSave = f; },
    load, save, replaceAll, wipe, normalize, empty, applyFixed,
    addTx, balance, monthTotals, catTotals, monthKeys, hormigas,
    oblDue, oblNext, oblPay, oblUndo, cardDebt, cardDue, cardMovAdd,
    loanPaid, loanPending, loanCreate, loanCollect, events, forecast, avgVariable,
    async getBg() { return Disk.get(BGKEY); }, async setBg(v) { return v ? Disk.set(BGKEY, v) : Disk.del(BGKEY); }
  };
})();
