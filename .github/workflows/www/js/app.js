'use strict';
/* =====================  HELPERS UI  ===================== */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = () => Store.db;
const M = n => U.money(n, D().settings.currency);
const ICON = { 'Alimentación': '🍽️', 'Transporte': '🚌', 'Servicios': '💡', 'Casa': '🏠', 'Celular': '📱', 'Tarjeta': '💳', 'Salud': '🩺', 'Educación': '🎓', 'Ocio': '🎮', 'Ropa': '👕', 'Suscripciones': '🔁', 'Préstamo dado': '🤝', 'Otros': '🧾', 'Sueldo': '💼', 'Negocio': '🏪', 'Alquiler': '🏘️', 'Intereses': '📈', 'Ventas': '🛒', 'Cobro de préstamo': '🤝' };
const MAIN = ['home', 'ing', 'egr', 'mas', 'set'];
const PARENT = { cards: 'mas', card: 'cards', casa: 'mas', cel: 'mas', loans: 'mas', fixed: 'mas', forecast: 'mas' };
const st = { screen: 'home', month: U.today().slice(0, 7), cat: '', q: '', cardId: null };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400); }
function daysText(date) {
  const n = U.daysTo(date);
  if (n < 0) return 'vencido hace ' + (-n) + (n === -1 ? ' día' : ' días');
  if (n === 0) return 'vence hoy'; if (n === 1) return 'vence mañana';
  return 'en ' + n + ' días';
}
function row(icon, title, sub, right, act, id, rcls) {
  return '<div class="row"' + (act ? ' data-act="' + act + '" data-id="' + esc(id) + '"' : '') + '><div class="ico">' + icon + '</div><div class="mid"><b>' + esc(title) + '</b><small>' + sub + '</small></div><div class="amt ' + (rcls || '') + '">' + right + '</div></div>';
}

/* =====================  GRÁFICOS SVG  ===================== */
function barsSVG(groups, colors) {
  const W = 320, H = 150, base = H - 22, top = 10, n = groups.length, gw = (W - 16) / n;
  const max = Math.max(1, ...groups.flatMap(g => g.vals));
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%"><line x1="8" x2="' + (W - 8) + '" y1="' + base + '" y2="' + base + '" stroke="rgba(120,180,255,.3)"/>';
  groups.forEach((g, i) => {
    const bw = Math.min(16, gw / 3), x0 = 8 + i * gw + gw / 2 - bw * g.vals.length / 2;
    g.vals.forEach((v, j) => { const h = Math.max(1, v / max * (base - top)); s += '<rect x="' + (x0 + j * bw) + '" y="' + (base - h) + '" width="' + (bw - 2) + '" height="' + h + '" rx="3" fill="' + colors[j] + '"/>'; });
    s += '<text x="' + (8 + i * gw + gw / 2) + '" y="' + (H - 7) + '" text-anchor="middle">' + g.label + '</text>';
  });
  return s + '</svg>';
}
function signedSVG(items) {
  const W = 320, H = 170, n = items.length, gw = (W - 16) / n;
  const mx = Math.max(1, ...items.map(i => Math.abs(i.v)));
  const hasNeg = items.some(i => i.v < 0), zero = hasNeg ? 80 : H - 28, up = zero - 12, down = H - 28 - zero + 4 > 0 ? H - 28 - zero : 0;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%"><line x1="8" x2="' + (W - 8) + '" y1="' + zero + '" y2="' + zero + '" stroke="rgba(120,180,255,.35)"/>';
  items.forEach((it, i) => {
    const bw = Math.min(30, gw - 8), x = 8 + i * gw + (gw - bw) / 2;
    const h = Math.max(1, Math.abs(it.v) / mx * (it.v >= 0 ? up : (down || 40)));
    const y = it.v >= 0 ? zero - h : zero;
    s += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="4" fill="' + (it.v >= 0 ? '#2ee6a6' : '#ff5c7a') + '"/>';
    s += '<text x="' + (x + bw / 2) + '" y="' + (it.v >= 0 ? y - 3 : y + h + 10) + '" text-anchor="middle">' + (Math.abs(it.v) >= 1000 ? Math.round(it.v / 1000) + 'k' : Math.round(it.v)) + '</text>';
    s += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + it.label + '</text>';
  });
  return s + '</svg>';
}

/* =====================  VISTAS  ===================== */
const VIEWS = {};

VIEWS.home = () => {
  const d = D(), cur = U.today().slice(0, 7), t = Store.monthTotals(cur), bal = Store.balance();
  let h = '<div class="card hero"><small>Dinero disponible ahora</small><div class="big ' + (bal < 0 ? 'neg' : '') + '">' + M(bal) + '</div>' +
    '<div class="grid3"><div class="kpi"><small>Ingresos mes</small><b class="pos">' + M(t.ing) + '</b></div><div class="kpi"><small>Egresos mes</small><b class="neg">' + M(t.egr) + '</b></div><div class="kpi"><small>Neto mes</small><b class="' + (t.net < 0 ? 'neg' : 'pos') + '">' + M(t.net) + '</b></div></div></div>';
  h += '<div class="grid2"><button class="btn primary" data-act="new-tx" data-id="ingreso">+ Ingreso</button><button class="btn primary" data-act="new-tx" data-id="egreso" style="background:linear-gradient(135deg,#ff7a93,#e0334f)">− Egreso</button></div>';
  if (t.ing > 0 && t.egr > t.ing) h += '<div class="alert">⚠️ Este mes estás gastando más de lo que ingresas (' + M(t.egr - t.ing) + ' de déficit).</div>';

  /* Próximos vencimientos */
  const evs = Store.events(3).filter(e => e.overdue || U.daysTo(e.date) <= 30).slice(0, 8);
  h += '<div class="card"><h3>📅 Próximos 30 días <small>pagos y cobros</small></h3>';
  h += evs.length ? evs.map(e => {
    const pago = e.kind === 'pago', late = U.daysTo(e.date) < 0;
    return row(late ? '🔴' : pago ? '⏰' : '💵', e.title, e.label + ' · ' + U.fdate(e.date) + ' · ' + daysText(e.date), (pago ? '−' : '+') + M(e.amount), '', '', late ? 'neg' : pago ? 'warn' : 'pos');
  }).join('') : '<div class="empty">Sin vencimientos próximos 🎉</div>';
  h += '</div>';

  /* Gráfico 6 meses */
  const keys = []; for (let i = 5; i >= 0; i--) keys.push(U.addMonthsKey(cur, -i));
  h += '<div class="card"><h3>📈 Últimos 6 meses</h3>' + barsSVG(keys.map(k => { const x = Store.monthTotals(k); return { label: U.mshort(k), vals: [x.ing, x.egr] }; }), ['#2ee6a6', '#ff5c7a']) +
    '<div class="legend"><span><i style="background:#2ee6a6"></i>Ingresos</span><span><i style="background:#ff5c7a"></i>Egresos</span></div></div>';

  /* Egresos críticos */
  const cats = Store.catTotals(cur, 'egreso');
  h += '<div class="card"><h3>🚨 Egresos críticos <small>' + U.mlabel(cur) + '</small></h3>';
  if (!cats.length) h += '<div class="empty">Aún no hay egresos este mes.</div>';
  else {
    cats.slice(0, 5).forEach(([c, v]) => {
      const share = t.egr ? v / t.egr * 100 : 0, ofIng = t.ing ? v / t.ing * 100 : null;
      const sev = ofIng != null ? (ofIng >= 30 ? 'red' : ofIng >= 15 ? 'org' : '') : (share >= 40 ? 'red' : share >= 25 ? 'org' : '');
      h += '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span>' + (ICON[c] || '🧾') + ' ' + esc(c) + (sev === 'red' ? ' <span class="pill red">crítico</span>' : sev === 'org' ? ' <span class="pill org">alto</span>' : '') + '</span><b>' + M(v) + '</b></div>' +
        '<div class="bar ' + sev + '"><i style="width:' + Math.min(100, share).toFixed(0) + '%"></i></div><small class="mut">' + share.toFixed(0) + '% de tus egresos' + (ofIng != null ? ' · ' + ofIng.toFixed(0) + '% de tus ingresos' : '') + '</small></div>';
    });
    const big = D().tx.filter(x => x.type === 'egreso' && x.date.slice(0, 7) === cur).sort((a, b) => b.amount - a.amount).slice(0, 3);
    h += '<div class="hint" style="margin-top:14px">Los 3 egresos más grandes del mes:</div>' + big.map(x => row(ICON[x.cat] || '🧾', x.desc, esc(x.cat) + ' · ' + U.fdate(x.date), '−' + M(x.amount), 'edit-tx', x.id, 'neg')).join('');
  }
  h += '</div>';

  /* Gastos hormiga */
  const ant = Store.hormigas(cur);
  h += '<div class="card"><h3>🐜 Gastos hormiga <small>' + U.mlabel(cur) + '</small></h3>';
  if (!ant.list.length) h += '<div class="empty">No se detectan gastos hormiga este mes. Son gastos de ' + M(d.settings.antThreshold) + ' o menos que se repiten ' + d.settings.antMinCount + '+ veces (o los que marques como “hormiga”).</div>';
  else {
    h += '<div class="alert" style="background:rgba(255,179,71,.14);border-color:rgba(255,179,71,.45);color:#ffe0b0">Llevas <b>' + M(ant.total) + '</b> en gastos pequeños este mes. Al año serían ≈ <b>' + M(ant.total * 12) + '</b>.</div>';
    h += ant.list.slice(0, 6).map(o => row('🐜', o.name, o.count + (o.count === 1 ? ' vez' : ' veces') + ' este mes', '−' + M(o.total), '', '', 'warn')).join('');
  }
  h += '</div>';

  /* Deudas y cobros */
  const debtCards = d.cards.reduce((a, c) => a + Math.max(0, Store.cardDebt(c)), 0), owed = d.loans.reduce((a, l) => a + Store.loanPending(l), 0);
  h += '<div class="grid2"><div class="card" data-act="go" data-id="cards" style="margin:6px 0;text-align:center"><small class="mut">💳 Deuda tarjetas</small><div class="neg" style="font-size:18px;font-weight:700">' + M(debtCards) + '</div></div>' +
    '<div class="card" data-act="go" data-id="loans" style="margin:6px 0;text-align:center"><small class="mut">🤝 Me deben</small><div class="pos" style="font-size:18px;font-weight:700">' + M(owed) + '</div></div></div>';
  return { title: 'Mis Finanzas', html: h };
};

/* ---- Ingresos / Egresos ---- */
function txListHtml(type) {
  const q = st.q.trim().toLowerCase();
  const list = D().tx.filter(t => t.type === type && t.date.slice(0, 7) === st.month && (!st.cat || t.cat === st.cat) && (!q || (t.desc + ' ' + t.cat + ' ' + (t.note || '')).toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return '<div class="empty">Sin movimientos.<br>Toca <b>+</b> para agregar.</div>';
  return list.map(t => row(ICON[t.cat] || '🧾', t.desc, esc(t.cat) + ' · ' + U.fdate(t.date) + (t.tag === 'hormiga' ? ' · <span class="pill hor">hormiga</span>' : t.tag === 'fijo' ? ' · <span class="pill">fijo</span>' : ''), (type === 'ingreso' ? '+' : '−') + M(t.amount), 'edit-tx', t.id, type === 'ingreso' ? 'pos' : 'neg')).join('');
}
function vTx(type) {
  const tot = Store.monthTotals(st.month), v = type === 'ingreso' ? tot.ing : tot.egr;
  let h = '<div class="mnav"><button data-act="mprev">‹</button><b>' + U.mlabel(st.month) + '</b><button data-act="mnext">›</button></div>';
  h += '<div class="card hero" style="margin-top:4px"><small>Total ' + (type === 'ingreso' ? 'ingresos' : 'egresos') + ' del mes</small><div class="big ' + (type === 'ingreso' ? 'pos' : 'neg') + '" style="font-size:28px">' + M(v) + '</div></div>';
  h += '<div style="display:flex;gap:8px"><input id="q" placeholder="Buscar…" value="' + esc(st.q) + '" style="flex:1"><select id="catf" style="flex:1">' + '<option value="">Todas las categorías</option>' + CATS[type].map(c => '<option ' + (st.cat === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></div>';
  h += '<div class="card" id="txlist" style="padding:4px 10px">' + txListHtml(type) + '</div>';
  return { title: type === 'ingreso' ? 'Ingresos' : 'Egresos', html: h, fab: () => txForm(type) };
}
VIEWS.ing = () => vTx('ingreso');
VIEWS.egr = () => vTx('egreso');

/* ---- Módulos ---- */
VIEWS.mas = () => {
  const d = D();
  const debt = d.cards.reduce((a, c) => a + Math.max(0, Store.cardDebt(c)), 0), owed = d.loans.reduce((a, l) => a + Store.loanPending(l), 0);
  const tile = (i, t, s, id) => '<div class="tile" data-act="go" data-id="' + id + '"><i>' + i + '</i>' + t + '<small>' + s + '</small></div>';
  return {
    title: 'Módulos', html: '<div class="menu" style="margin-top:8px">' +
      tile('💳', 'Tarjetas', d.cards.length + ' · deuda ' + M(debt), 'cards') + tile('🏠', 'Pagos de casa', d.oblig.filter(o => o.kind === 'casa').length + ' registrados', 'casa') +
      tile('📱', 'Pagos de celular', d.oblig.filter(o => o.kind === 'celular').length + ' registrados', 'cel') + tile('🤝', 'Préstamos', 'Me deben ' + M(owed), 'loans') +
      tile('🔁', 'Fijos', d.fixed.filter(f => f.active).length + ' ingresos/egresos fijos', 'fixed') + tile('🔮', 'Proyección', 'Próximos 6 meses', 'forecast') + '</div>'
  };
};

/* ---- Fijos ---- */
VIEWS.fixed = () => {
  const list = D().fixed.slice().sort((a, b) => a.type.localeCompare(b.type) || a.day - b.day);
  const sum = t => list.filter(f => f.active && f.type === t).reduce((a, f) => a + f.amount, 0);
  let h = '<div class="grid2" style="margin-top:8px"><div class="kpi"><small>Ingresos fijos/mes</small><b class="pos">' + M(sum('ingreso')) + '</b></div><div class="kpi"><small>Egresos fijos/mes</small><b class="neg">' + M(sum('egreso')) + '</b></div></div>';
  h += '<div class="card" style="padding:4px 10px">' + (list.length ? list.map(f => row(f.type === 'ingreso' ? '💰' : '🔁', f.desc, (f.type === 'ingreso' ? 'Ingreso' : 'Egreso') + ' fijo · día ' + f.day + (f.active ? '' : ' · <span class="pill">pausado</span>'), (f.type === 'ingreso' ? '+' : '−') + M(f.amount), 'edit-fixed', f.id, f.type === 'ingreso' ? 'pos' : 'neg')).join('') : '<div class="empty">Agrega tu sueldo, alquiler, suscripciones, etc.<br>Se registran solos cada mes y te avisamos.</div>') + '</div>';
  return { title: 'Ingresos y egresos fijos', html: h, fab: () => fixedForm() };
};

/* ---- Tarjetas ---- */
VIEWS.cards = () => {
  const cards = D().cards, total = cards.reduce((a, c) => a + Math.max(0, Store.cardDebt(c)), 0);
  let h = '<div class="card hero" style="margin-top:8px"><small>Deuda total en tarjetas</small><div class="big neg" style="font-size:28px">' + M(total) + '</div></div>';
  h += cards.length ? cards.map(c => {
    const debt = Store.cardDebt(c), due = Store.cardDue(c);
    return '<div class="card" data-act="open-card" data-id="' + c.id + '"><h3>💳 ' + esc(c.name) + '<span class="' + (debt > 0 ? 'neg' : 'pos') + '">' + M(debt) + '</span></h3><small class="mut">' + (debt > 0 ? 'Debes pagar antes del <b>' + U.fdate(due) + '</b> (' + daysText(due) + ')' : 'Sin deuda 🎉 · próximo vencimiento ' + U.fdate(due)) + '</small>' +
      (c.limit > 0 ? '<div class="bar ' + (debt / c.limit > .8 ? 'red' : debt / c.limit > .5 ? 'org' : '') + '"><i style="width:' + Math.min(100, Math.max(0, debt / c.limit * 100)) + '%"></i></div><small class="mut">Disponible ' + M(c.limit - debt) + ' de ' + M(c.limit) + '</small>' : '') + '</div>';
  }).join('') : '<div class="empty">Agrega tus tarjetas (solo nombre y fechas, nunca los datos de la tarjeta).</div>';
  return { title: 'Tarjetas de crédito', html: h, fab: () => cardForm() };
};
VIEWS.card = () => {
  const c = D().cards.find(x => x.id === st.cardId); if (!c) { st.screen = 'cards'; return VIEWS.cards(); }
  const movs = D().cardMov.filter(m => m.cardId === c.id).sort((a, b) => b.date.localeCompare(a.date)), debt = Store.cardDebt(c), due = Store.cardDue(c);
  const comp = movs.filter(m => m.kind === 'compra').reduce((a, m) => a + m.amount, 0), pag = movs.filter(m => m.kind === 'pago').reduce((a, m) => a + m.amount, 0);
  let h = '<div class="card hero" style="margin-top:8px"><small>Debes pagar</small><div class="big ' + (debt > 0 ? 'neg' : 'pos') + '" style="font-size:30px">' + M(Math.max(0, debt)) + '</div><small>Vence el <b>' + U.fdate(due) + '</b> · ' + daysText(due) + (c.closeDay ? ' · cierre día ' + c.closeDay : '') + '</small>' +
    '<div class="grid2" style="margin-top:10px"><div class="kpi"><small>Salidas (compras)</small><b class="neg">' + M(comp) + '</b></div><div class="kpi"><small>Pagos hechos</small><b class="pos">' + M(pag) + '</b></div></div></div>';
  h += '<div class="btns"><button class="btn primary" data-act="card-buy" data-id="' + c.id + '">+ Compra / consumo</button><button class="btn" data-act="card-pay" data-id="' + c.id + '">Registrar pago</button></div>';
  h += '<div class="card" style="padding:4px 10px">' + (movs.length ? movs.map(m => row(m.kind === 'compra' ? '🛍️' : '✅', m.desc || (m.kind === 'compra' ? 'Compra' : 'Pago'), (m.kind === 'compra' ? 'Salida' : 'Pago') + ' · ' + U.fdate(m.date), (m.kind === 'compra' ? '+' : '−') + M(m.amount), 'edit-cardmov', m.id, m.kind === 'compra' ? 'neg' : 'pos')).join('') : '<div class="empty">Sin movimientos.</div>') + '</div>';
  h += '<button class="btn block" data-act="edit-card" data-id="' + c.id + '">✏️ Editar tarjeta</button>';
  return { title: c.name, html: h };
};

/* ---- Casa / Celular ---- */
function vOblig(kind) {
  const list = D().oblig.filter(o => o.kind === kind), nm = kind === 'casa' ? 'casa' : 'celular';
  const monthly = list.reduce((a, o) => a + (Store.oblNext(o) ? o.amount : 0), 0);
  let h = '<div class="card hero" style="margin-top:8px"><small>Total por mes (' + nm + ')</small><div class="big warn" style="font-size:28px">' + M(monthly) + '</div></div>';
  h += list.length ? list.map(o => {
    const nx = Store.oblNext(o), fin = !nx, left = o.total > 0 ? o.total - o.paid : null, pays = D().obligPay.filter(p => p.oblId === o.id).sort((a, b) => b.date.localeCompare(a.date));
    const pill = fin ? '<span class="pill grn">Completado</span>' : U.daysTo(nx) < 0 ? '<span class="pill red">Vencido</span>' : U.daysTo(nx) <= 5 ? '<span class="pill org">Por vencer</span>' : '<span class="pill">Al día</span>';
    return '<div class="card"><h3>' + (kind === 'casa' ? '🏠 ' : '📱 ') + esc(o.name) + pill + '</h3><div style="font-size:22px;font-weight:800">' + M(o.amount) + ' <small class="mut" style="font-size:12px;font-weight:400">por pago</small></div>' +
      (fin ? '' : '<div class="' + (U.daysTo(nx) < 0 ? 'neg' : 'warn') + '" style="margin:4px 0">Próximo pago: <b>' + U.fdate(nx) + '</b> · ' + daysText(nx) + '</div>') +
      (o.total > 0 ? '<div class="bar grn"><i style="width:' + Math.min(100, o.paid / o.total * 100) + '%"></i></div><small class="mut">Pagados ' + o.paid + ' de ' + o.total + ' · <b>faltan ' + Math.max(0, left) + '</b> · por pagar ' + M(Math.max(0, left) * o.amount) + '</small>' : '<small class="mut">Pagos realizados: ' + o.paid + ' · sin fecha final</small>') +
      '<div class="btns">' + (fin ? '' : '<button class="btn primary sm" data-act="obl-pay" data-id="' + o.id + '">Marcar pago</button>') + '<button class="btn sm" data-act="edit-obl" data-id="' + o.id + '">Editar</button></div>' +
      '<details><summary>Historial (' + pays.length + ')</summary>' + (pays.length ? pays.map(p => row('✅', 'Pago ' + p.n, U.fdate(p.date), M(p.amount), '', '', 'pos')).join('') + '<button class="btn danger sm" data-act="obl-undo" data-id="' + o.id + '" style="margin-top:8px">Deshacer último pago</button>' : '<small class="mut">Sin pagos registrados desde la app.</small>') + '</details></div>';
  }).join('') : '<div class="empty">Toca <b>+</b> para agregar ' + (kind === 'casa' ? 'el pago de tu casa (cuota, alquiler, hipoteca…)' : 'tu plan o equipo de celular') + '.</div>';
  return { title: kind === 'casa' ? 'Pagos de casa' : 'Pagos de celular', html: h, fab: () => obligForm(kind) };
}
VIEWS.casa = () => vOblig('casa');
VIEWS.cel = () => vOblig('celular');

/* ---- Préstamos ---- */
VIEWS.loans = () => {
  const list = D().loans.slice().sort((a, b) => (Store.loanPending(b) > 0) - (Store.loanPending(a) > 0) || (a.due || '9').localeCompare(b.due || '9'));
  const owed = list.reduce((a, l) => a + Store.loanPending(l), 0);
  let h = '<div class="card hero" style="margin-top:8px"><small>Total que me deben</small><div class="big pos" style="font-size:28px">' + M(owed) + '</div></div>';
  h += list.length ? list.map(l => {
    const pend = Store.loanPending(l), pays = D().loanPay.filter(p => p.loanId === l.id).sort((a, b) => b.date.localeCompare(a.date));
    const pill = pend <= 0 ? '<span class="pill grn">Pagado</span>' : l.due && U.daysTo(l.due) < 0 ? '<span class="pill red">Vencido</span>' : '<span class="pill org">Pendiente</span>';
    return '<div class="card"><h3>🤝 ' + esc(l.person) + pill + '</h3><div style="font-size:22px;font-weight:800" class="' + (pend > 0 ? 'pos' : 'mut') + '">' + M(pend) + ' <small class="mut" style="font-size:12px;font-weight:400">pendiente de ' + M(l.amount) + '</small></div>' +
      '<small class="mut">Prestado el ' + U.fdate(l.date) + (l.due ? ' · debe pagar el <b>' + U.fdate(l.due) + '</b>' + (pend > 0 ? ' (' + daysText(l.due) + ')' : '') : ' · sin fecha de pago') + (l.note ? '<br>' + esc(l.note) : '') + '</small>' +
      '<div class="bar grn"><i style="width:' + Math.min(100, l.amount ? (l.amount - pend) / l.amount * 100 : 0) + '%"></i></div>' +
      '<div class="btns">' + (pend > 0 ? '<button class="btn primary sm" data-act="loan-collect" data-id="' + l.id + '">Registrar cobro</button>' : '') + '<button class="btn sm" data-act="edit-loan" data-id="' + l.id + '">Editar</button></div>' +
      (pays.length ? '<details><summary>Cobros (' + pays.length + ')</summary>' + pays.map(p => row('💵', 'Cobro', U.fdate(p.date), M(p.amount), 'edit-loanpay', p.id, 'pos')).join('') + '</details>' : '') + '</div>';
  }).join('') : '<div class="empty">Toca <b>+</b> para registrar a quién le prestaste, cuánto y cuándo debe pagarte.</div>';
  return { title: 'Préstamos que di', html: h, fab: () => loanForm() };
};

/* ---- Proyección ---- */
VIEWS.forecast = () => {
  const f = Store.forecast(6), bal = Store.balance();
  let h = '<div class="card" style="margin-top:8px"><h3>🔮 Saldo proyectado <small>hoy ' + M(bal) + '</small></h3>' + signedSVG(f.rows.map(r => ({ label: U.mshort(r.key), v: r.bal }))) + '<div class="hint">Cada barra es tu saldo estimado a fin de mes.</div></div>';
  f.rows.forEach(r => {
    h += '<div class="card"><h3>' + U.mlabel(r.key) + '<span class="' + (r.bal < 0 ? 'neg' : 'pos') + '">' + M(r.bal) + '</span></h3><table class="t">' +
      '<tr><td>Ingresos fijos</td><td class="pos">+' + M(r.ingF) + '</td></tr>' + (r.loans ? '<tr><td>Cobros de préstamos</td><td class="pos">+' + M(r.loans) + '</td></tr>' : '') +
      '<tr><td>Egresos fijos</td><td class="neg">−' + M(r.egrF) + '</td></tr>' + (r.obl ? '<tr><td>Casa / celular</td><td class="neg">−' + M(r.obl) + '</td></tr>' : '') + (r.card ? '<tr><td>Pago de tarjetas</td><td class="neg">−' + M(r.card) + '</td></tr>' : '') +
      '<tr><td>Gasto variable estimado</td><td class="neg">−' + M(r.vari) + '</td></tr><tr><td><b>Neto del mes</b></td><td class="' + (r.net < 0 ? 'neg' : 'pos') + '">' + M(r.net) + '</td></tr></table></div>';
  });
  h += '<div class="hint">El gasto variable se estima con el promedio de tus últimos 3 meses (egresos que no son fijos). Mientras más registres, más exacta será la proyección.</div>';
  return { title: 'Proyección', html: h };
};

/* ---- Ajustes ---- */
VIEWS.set = () => {
  const s = D().settings;
  const inp = (k, label, type) => '<label class="f">' + label + '<input data-set="' + k + '" type="' + (type || 'number') + '" step="any" value="' + esc(s[k]) + '"></label>';
  return {
    title: 'Ajustes', html:
      '<div class="card"><h3>🖼️ Fondo de la app</h3><div class="bgprev" id="bgprev"></div><div class="btns"><label class="btn" for="bgfile">Elegir imagen</label><button class="btn danger" data-act="bg-clear">Quitar</button></div></div>' +
      '<div class="card"><h3>💾 Respaldo en Excel</h3><div class="hint">Exporta todo ordenado en un Excel (guárdalo en Drive, WhatsApp, etc.). Si reinstalas la app, importa ese mismo archivo y recuperas todo.</div><div class="btns"><button class="btn primary" data-act="export">⬇️ Exportar Excel</button><label class="btn" for="impfile">⬆️ Importar Excel</label></div></div>' +
      '<div class="card"><h3>🔔 Notificaciones</h3><div class="btns" style="margin-top:0"><button class="btn" data-act="notif-perm">Activar permiso</button><button class="btn" data-act="notif-test">Probar (5 seg)</button></div>' + inp('notifyDaysBefore', 'Avisar pagos X días antes') + inp('notifyHour', 'Hora del aviso (0-23)') + '</div>' +
      '<div class="card"><h3>⚙️ General</h3>' + inp('currency', 'Símbolo de moneda', 'text') + inp('initial', 'Saldo inicial (dinero con el que empiezas)') + inp('antThreshold', 'Gasto hormiga: monto máximo') + inp('antMinCount', 'Gasto hormiga: repeticiones mínimas al mes') + '</div>' +
      '<div class="card"><h3>⚠️ Zona peligrosa</h3><button class="btn danger block" data-act="wipe">Borrar todos los datos</button></div>' +
      '<div class="hint" style="text-align:center">Mis Finanzas v1.0 · Patrick Castillo<br>Todos tus datos se guardan solo en este celular.</div>',
    after: async () => { const bg = await Store.getBg(); const p = $('#bgprev'); if (p && bg) p.style.backgroundImage = 'url(' + bg + ')'; }
  };
};

/* =====================  RENDER / NAVEGACIÓN  ===================== */
let curView = null;
function render(keepScroll) {
  const v = (VIEWS[st.screen] || VIEWS.home)(); curView = v;
  const view = $('#view'), sc = view.scrollTop;
  view.innerHTML = v.html; view.scrollTop = keepScroll ? sc : 0;
  $('#title').textContent = v.title;
  $('#back').classList.toggle('hidden', MAIN.includes(st.screen));
  $('#fab').classList.toggle('hidden', !v.fab);
  const tab = MAIN.includes(st.screen) ? st.screen : 'mas';
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.nav === tab));
  if (v.after) v.after();
}
function go(screen, keep) { st.screen = screen; if (!keep) { st.q = ''; st.cat = ''; } render(); }
function goBack() { go(PARENT[st.screen] || 'home'); }

/* =====================  FORMULARIOS  ===================== */
function fld(f, val) {
  const v = val == null ? (f.def == null ? '' : f.def) : val;
  if (f.t === 'hint') return '<div class="hint">' + f.label + '</div>';
  if (f.t === 'check') return '<label class="chk"><input type="checkbox" name="' + f.k + '" ' + (v ? 'checked' : '') + '>' + f.label + '</label>';
  let ctl;
  if (f.t === 'select') ctl = '<select name="' + f.k + '">' + f.opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(ov) + '" ' + (String(v) === String(ov) ? 'selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
  else if (f.t === 'area') ctl = '<textarea name="' + f.k + '" rows="2">' + esc(v) + '</textarea>';
  else if (f.t === 'number') ctl = '<input name="' + f.k + '" type="number" step="any" inputmode="decimal" value="' + esc(v) + '">';
  else ctl = '<input name="' + f.k + '" type="' + (f.t || 'text') + '" value="' + esc(v) + '">';
  return '<label class="f">' + f.label + (f.req ? ' *' : '') + ctl + '</label>';
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
function openForm(o) {
  const m = $('#modal'), vals = o.values || {};
  m.innerHTML = '<div class="sheet"><div class="sh-head"><b>' + o.title + '</b><button class="x" data-close>✕</button></div><form id="f" autocomplete="off">' + o.fields.map(f => fld(f, vals[f.k])).join('') +
    '<div class="btns">' + (o.onDelete ? '<button type="button" class="btn danger" id="fdel">Eliminar</button>' : '') + '<button type="submit" class="btn primary">Guardar</button></div></form></div>';
  m.classList.remove('hidden');
  m.onclick = e => { if (e.target === m || e.target.dataset.close != null) closeModal(); };
  const form = $('#f');
  form.onsubmit = async e => {
    e.preventDefault(); const out = {};
    for (const f of o.fields) {
      if (f.t === 'hint') continue;
      const el = form.elements[f.k];
      if (f.t === 'check') out[f.k] = el.checked;
      else if (f.t === 'number') { const raw = String(el.value).replace(',', '.').trim(); out[f.k] = raw === '' ? NaN : parseFloat(raw); if (f.req && (isNaN(out[f.k]))) return toast('Completa: ' + f.label); if (isNaN(out[f.k])) out[f.k] = 0; if (f.min != null && out[f.k] < f.min) return toast(f.label + ' debe ser ≥ ' + f.min); if (f.max != null && out[f.k] > f.max) return toast(f.label + ' debe ser ≤ ' + f.max); }
      else { out[f.k] = String(el.value).trim(); if (f.req && !out[f.k]) return toast('Completa: ' + f.label); }
    }
    await o.onSave(out); await Store.save(); closeModal(); render(true);
  };
  if (o.onDelete) $('#fdel').onclick = async () => { if (confirm(o.delMsg || '¿Eliminar este registro?')) { await o.onDelete(); await Store.save(); closeModal(); render(true); toast('Eliminado'); } };
}

function txForm(type, id) {
  const t = id ? D().tx.find(x => x.id === id) : null;
  const fields = [
    { k: 'desc', label: 'Descripción', req: true }, { k: 'amount', label: 'Monto', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha', t: 'date', req: true, def: U.today() },
    { k: 'cat', label: 'Categoría', t: 'select', opts: CATS[type] }
  ];
  if (type === 'egreso') fields.push({ k: 'tag', label: 'Etiqueta', t: 'select', opts: [['normal', 'Normal'], ['hormiga', '🐜 Gasto hormiga'], ['fijo', 'Fijo']] });
  fields.push({ k: 'note', label: 'Nota (opcional)', t: 'area' });
  if (!t) fields.push({ k: 'repeat', t: 'check', label: 'Repetir todos los meses (' + (type === 'ingreso' ? 'ingreso fijo' : 'egreso fijo') + ')' });
  openForm({
    title: (t ? 'Editar ' : 'Nuevo ') + type, fields, values: t || { tag: 'normal' },
    onSave: async v => {
      if (t) { Object.assign(t, { desc: v.desc, amount: v.amount, date: v.date, cat: v.cat, note: v.note }); if (type === 'egreso') t.tag = v.tag; return; }
      const nt = Store.addTx({ type, desc: v.desc, amount: v.amount, date: v.date, cat: v.cat, tag: type === 'egreso' ? v.tag : 'normal', note: v.note });
      if (v.repeat) {
        const f = { id: U.uid(), type, desc: v.desc, amount: v.amount, day: parseInt(v.date.slice(8, 10), 10), start: v.date, cat: v.cat, active: true, applied: [v.date.slice(0, 7)] };
        D().fixed.push(f); nt.fixedId = f.id; nt.src = 'fixed'; nt.tag = 'fijo'; Store.applyFixed(); toast('Fijo creado: se registrará cada mes');
      }
    },
    onDelete: t ? async () => { D().tx = D().tx.filter(x => x.id !== id); } : null
  });
}
function fixedForm(id) {
  const f = id ? D().fixed.find(x => x.id === id) : null;
  openForm({
    title: f ? 'Editar fijo' : 'Nuevo ingreso / egreso fijo', values: f || { type: 'ingreso', day: new Date().getDate(), start: U.today() },
    fields: [{ k: 'type', label: 'Tipo', t: 'select', opts: [['ingreso', '💰 Ingreso fijo'], ['egreso', '🔁 Egreso fijo']] }, { k: 'desc', label: 'Descripción', req: true }, { k: 'amount', label: 'Monto mensual', t: 'number', req: true, min: 0.01 },
      { k: 'day', label: 'Día del mes (1-31)', t: 'number', req: true, min: 1, max: 31 }, { k: 'start', label: 'Empieza desde', t: 'date', req: true },
      { k: 'cat', label: 'Categoría', t: 'select', opts: CATS.egreso.concat(CATS.ingreso.filter(c => !CATS.egreso.includes(c))) },
      { k: 'active', t: 'check', label: 'Activo', def: true }, { k: 'h', t: 'hint', label: 'Si “Empieza desde” es una fecha pasada, se registrarán automáticamente los meses ya transcurridos.' }],
    onSave: async v => {
      v.day = Math.round(v.day);
      if (f) Object.assign(f, { type: v.type, desc: v.desc, amount: v.amount, day: v.day, start: v.start, cat: v.cat, active: v.active });
      else D().fixed.push({ id: U.uid(), type: v.type, desc: v.desc, amount: v.amount, day: v.day, start: v.start, cat: v.cat, active: v.active, applied: [] });
      Store.applyFixed();
    },
    delMsg: '¿Eliminar este fijo? Los movimientos ya registrados se mantienen.',
    onDelete: f ? async () => { D().fixed = D().fixed.filter(x => x.id !== id); } : null
  });
}
function cardForm(id) {
  const c = id ? D().cards.find(x => x.id === id) : null;
  openForm({
    title: c ? 'Editar tarjeta' : 'Nueva tarjeta', values: c || {},
    fields: [{ k: 'name', label: 'Nombre (ej. BCP Visa)', req: true }, { k: 'limit', label: 'Línea de crédito (opcional)', t: 'number', min: 0 }, { k: 'closeDay', label: 'Día de cierre (opcional)', t: 'number', min: 0, max: 31 }, { k: 'dueDay', label: 'Día de pago (1-31)', t: 'number', req: true, min: 1, max: 31 },
      { k: 'h', t: 'hint', label: 'Solo registra salidas y pagos. No guardes números de tarjeta.' }],
    onSave: async v => { v.dueDay = Math.round(v.dueDay); v.closeDay = Math.round(v.closeDay); if (c) Object.assign(c, { name: v.name, limit: v.limit, closeDay: v.closeDay, dueDay: v.dueDay }); else D().cards.push({ id: U.uid(), name: v.name, limit: v.limit, closeDay: v.closeDay, dueDay: v.dueDay }); },
    delMsg: '¿Eliminar la tarjeta y todos sus movimientos?',
    onDelete: c ? async () => { D().cards = D().cards.filter(x => x.id !== id); D().cardMov = D().cardMov.filter(m => m.cardId !== id); st.screen = 'cards'; } : null
  });
}
function cardMovForm(cardId, kind, movId) {
  const m = movId ? D().cardMov.find(x => x.id === movId) : null; kind = m ? m.kind : kind;
  const fields = [{ k: 'desc', label: kind === 'compra' ? 'Detalle del consumo' : 'Detalle', req: kind === 'compra' }, { k: 'amount', label: 'Monto', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha', t: 'date', req: true, def: U.today() }];
  if (kind === 'pago' && !m) fields.push({ k: 'tx', t: 'check', label: 'Descontar de mi saldo (registrar como egreso)', def: true });
  openForm({
    title: (m ? 'Editar ' : 'Nuevo ') + (kind === 'compra' ? 'consumo con tarjeta' : 'pago de tarjeta'), fields, values: m || { amount: kind === 'pago' ? Math.max(0, Store.cardDebt(D().cards.find(c => c.id === cardId))) || '' : '' },
    onSave: async v => {
      if (m) { Object.assign(m, { desc: v.desc, amount: v.amount, date: v.date }); const t = D().tx.find(x => x.id === m.txId); if (t) { t.amount = v.amount; t.date = v.date; } }
      else Store.cardMovAdd(cardId, kind, v.desc, v.amount, v.date, v.tx);
    },
    onDelete: m ? async () => { D().cardMov = D().cardMov.filter(x => x.id !== movId); if (m.txId) D().tx = D().tx.filter(t => t.id !== m.txId); } : null
  });
}
function obligForm(kind, id) {
  const o = id ? D().oblig.find(x => x.id === id) : null, nm = kind === 'casa' ? 'casa' : 'celular';
  openForm({
    title: (o ? 'Editar ' : 'Nuevo pago de ') + nm, values: o || { paid: 0, total: 0, start: U.today() },
    fields: [{ k: 'name', label: kind === 'casa' ? 'Nombre (ej. Cuota departamento)' : 'Nombre (ej. Plan Claro / Equipo)', req: true }, { k: 'amount', label: 'Monto de cada pago', t: 'number', req: true, min: 0.01 },
      { k: 'start', label: 'Fecha del primer vencimiento', t: 'date', req: true }, { k: 'total', label: 'Total de pagos (0 = sin fecha final)', t: 'number', min: 0 }, { k: 'paid', label: 'Pagos ya realizados', t: 'number', min: 0 },
      { k: 'h', t: 'hint', label: 'El día de pago de cada mes sale de la fecha del primer vencimiento. “Pagos ya realizados” sirve si empiezas a usar la app a mitad de las cuotas.' }],
    onSave: async v => {
      const data = { kind, name: v.name, amount: v.amount, start: v.start, day: parseInt(v.start.slice(8, 10), 10), total: Math.round(v.total), paid: Math.round(v.paid) };
      if (o) Object.assign(o, data); else D().oblig.push(Object.assign({ id: U.uid() }, data));
    },
    delMsg: '¿Eliminar este registro y su historial?',
    onDelete: o ? async () => { D().oblig = D().oblig.filter(x => x.id !== id); D().obligPay = D().obligPay.filter(p => p.oblId !== id); } : null
  });
}
function obligPayForm(id) {
  const o = D().oblig.find(x => x.id === id), nx = Store.oblNext(o);
  openForm({
    title: 'Marcar pago · ' + esc(o.name), values: { amount: o.amount, date: U.today() },
    fields: [{ k: 'h', t: 'hint', label: 'Pago correspondiente al vencimiento del ' + U.fdate(nx) + (o.total > 0 ? ' (' + (o.paid + 1) + ' de ' + o.total + ')' : '') }, { k: 'amount', label: 'Monto pagado', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha de pago', t: 'date', req: true }, { k: 'tx', t: 'check', label: 'Descontar de mi saldo (registrar como egreso)', def: true }],
    onSave: async v => { Store.oblPay(id, v.amount, v.date, v.tx); toast('Pago registrado ✅'); }
  });
}
function loanForm(id) {
  const l = id ? D().loans.find(x => x.id === id) : null;
  const fields = [{ k: 'person', label: 'A quién le presté', req: true }, { k: 'amount', label: 'Monto prestado', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha del préstamo', t: 'date', req: true, def: U.today() }, { k: 'due', label: 'Fecha en que debe pagar (opcional)', t: 'date' }, { k: 'note', label: 'Nota (opcional)', t: 'area' }];
  if (!l) fields.push({ k: 'tx', t: 'check', label: 'Descontar de mi saldo ahora (registrar egreso)', def: true });
  openForm({
    title: l ? 'Editar préstamo' : 'Nuevo préstamo', fields, values: l || {},
    onSave: async v => {
      if (l) { Object.assign(l, { person: v.person, amount: v.amount, date: v.date, due: v.due, note: v.note }); const t = D().tx.find(x => x.id === l.txId); if (t) { t.amount = v.amount; t.date = v.date; t.desc = 'Préstamo a ' + v.person; } }
      else Store.loanCreate({ person: v.person, amount: v.amount, date: v.date, due: v.due, note: v.note }, v.tx);
    },
    delMsg: '¿Eliminar este préstamo y sus cobros? (Los movimientos de saldo ya registrados se mantienen)',
    onDelete: l ? async () => { D().loans = D().loans.filter(x => x.id !== id); D().loanPay = D().loanPay.filter(p => p.loanId !== id); } : null
  });
}
function loanCollectForm(id) {
  const l = D().loans.find(x => x.id === id), pend = Store.loanPending(l);
  openForm({
    title: 'Cobro · ' + esc(l.person), values: { amount: pend, date: U.today() },
    fields: [{ k: 'h', t: 'hint', label: 'Pendiente: ' + M(pend) }, { k: 'amount', label: 'Monto cobrado', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha', t: 'date', req: true }, { k: 'tx', t: 'check', label: 'Sumar a mi saldo (registrar ingreso)', def: true }],
    onSave: async v => { Store.loanCollect(id, v.amount, v.date, v.tx); toast('Cobro registrado ✅'); }
  });
}
function loanPayEdit(id) {
  const p = D().loanPay.find(x => x.id === id);
  openForm({
    title: 'Editar cobro', values: p, fields: [{ k: 'amount', label: 'Monto', t: 'number', req: true, min: 0.01 }, { k: 'date', label: 'Fecha', t: 'date', req: true }],
    onSave: async v => { Object.assign(p, { amount: v.amount, date: v.date }); const t = D().tx.find(x => x.id === p.txId); if (t) { t.amount = v.amount; t.date = v.date; } },
    onDelete: async () => { D().loanPay = D().loanPay.filter(x => x.id !== id); if (p.txId) D().tx = D().tx.filter(t => t.id !== p.txId); }
  });
}

/* =====================  ACCIONES (clicks)  ===================== */
const A = {
  go: d => { st.cardId = null; go(d.id); },
  'new-tx': d => txForm(d.id),
  'edit-tx': d => { const t = D().tx.find(x => x.id === d.id); if (t) txForm(t.type, t.id); },
  'edit-fixed': d => fixedForm(d.id),
  'open-card': d => { st.cardId = d.id; go('card'); },
  'edit-card': d => cardForm(d.id),
  'card-buy': d => cardMovForm(d.id, 'compra'), 'card-pay': d => cardMovForm(d.id, 'pago'), 'edit-cardmov': d => cardMovForm(null, null, d.id),
  'edit-obl': d => { const o = D().oblig.find(x => x.id === d.id); obligForm(o.kind, o.id); },
  'obl-pay': d => obligPayForm(d.id),
  'obl-undo': async d => { if (confirm('¿Deshacer el último pago registrado?')) { Store.oblUndo(d.id); await Store.save(); render(true); toast('Pago deshecho'); } },
  'edit-loan': d => loanForm(d.id), 'loan-collect': d => loanCollectForm(d.id), 'edit-loanpay': d => loanPayEdit(d.id),
  mprev: () => { st.month = U.addMonthsKey(st.month, -1); render(); }, mnext: () => { st.month = U.addMonthsKey(st.month, 1); render(); },
  'bg-clear': async () => { await Store.setBg(null); applyBg(); render(true); toast('Fondo quitado'); },
  export: async () => { try { await Excel.export(); toast('Backup listo ✅'); } catch (e) { console.error(e); toast('No se pudo exportar: ' + (e.message || e)); } },
  'notif-perm': async () => { const ok = await Notify.ensurePermission(); toast(ok ? 'Notificaciones activadas ✅' : 'Permiso no concedido (revisa Ajustes del celular)'); if (ok) Notify.sync(); },
  'notif-test': async () => { const ok = await Notify.test(); toast(ok ? 'Llegará una notificación en 5 segundos…' : 'Activa el permiso de notificaciones'); },
  wipe: async () => { if (confirm('¿Borrar TODOS tus datos? Esta acción no se puede deshacer. (Exporta un backup antes)') && confirm('¿Seguro? Se borrará todo.')) { await Store.wipe(); await Store.setBg(null); applyBg(); render(); toast('Datos borrados'); } }
};

/* =====================  FONDO / IMÁGENES  ===================== */
async function applyBg() {
  const bg = await Store.getBg(), el = $('#bg');
  el.style.backgroundImage = bg ? 'url(' + bg + ')' : '';
}
function compressImage(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1280, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => rej(new Error('Imagen no válida')); img.src = url;
  });
}

/* =====================  EVENTOS GLOBALES  ===================== */
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]'); if (nav) { closeModal(); st.cardId = null; return go(nav.dataset.nav); }
  if (e.target.closest('#back')) return goBack();
  if (e.target.closest('#fab') && curView && curView.fab) return curView.fab();
  const el = e.target.closest('[data-act]');
  if (el && A[el.dataset.act]) A[el.dataset.act](el.dataset, el);
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { st.q = e.target.value; const type = st.screen === 'ing' ? 'ingreso' : 'egreso'; $('#txlist').innerHTML = txListHtml(type); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'catf') { st.cat = t.value; $('#txlist').innerHTML = txListHtml(st.screen === 'ing' ? 'ingreso' : 'egreso'); }
  else if (t.dataset && t.dataset.set) {
    const k = t.dataset.set, cur = D().settings[k];
    D().settings[k] = typeof cur === 'number' ? (parseFloat(String(t.value).replace(',', '.')) || 0) : t.value.trim() || 'S/';
    await Store.save(); toast('Ajuste guardado');
  } else if (t.id === 'bgfile' && t.files[0]) {
    try { await Store.setBg(await compressImage(t.files[0])); await applyBg(); render(true); toast('Fondo actualizado ✅'); } catch (err) { toast('No se pudo cargar la imagen'); }
    t.value = '';
  } else if (t.id === 'impfile' && t.files[0]) {
    const f = t.files[0]; t.value = '';
    if (!confirm('Importar reemplazará los datos actuales por los del Excel. ¿Continuar?')) return;
    try { await Excel.import(f); render(); toast('Datos importados ✅'); } catch (err) { console.error(err); toast(err.message || 'Archivo no válido'); }
  }
});

/* =====================  ARRANQUE  ===================== */
(async function boot() {
  await Store.load();
  Store.onSave = Notify.schedule;
  applyBg(); render();
  const AppP = Plug('App');
  if (AppP && AppP.addListener) AppP.addListener('backButton', () => {
    if (!$('#modal').classList.contains('hidden')) return closeModal();
    if (!MAIN.includes(st.screen)) return goBack();
    if (st.screen !== 'home') return go('home');
    AppP.exitApp();
  });
  document.addEventListener('visibilitychange', async () => { if (!document.hidden) { Store.applyFixed(); await Store.save(); if ($('#modal').classList.contains('hidden')) render(true); } });
  if (isNative()) { await Notify.ensurePermission(); Notify.sync(); }
})();
