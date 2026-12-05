'use strict';
/* =====================  NOTIFICACIONES LOCALES  ===================== */
const Notify = {
  _t: null,
  async ensurePermission() {
    const LN = Plug('LocalNotifications'); if (!LN) return false;
    try {
      let p = await LN.checkPermissions();
      if (p.display !== 'granted') p = await LN.requestPermissions();
      return p.display === 'granted';
    } catch (e) { return false; }
  },
  schedule() { clearTimeout(Notify._t); Notify._t = setTimeout(() => Notify.sync(), 1500); },
  async sync() {
    const LN = Plug('LocalNotifications'); if (!isNative() || !LN) return 0;
    try {
      if (!(await Notify.ensurePermission())) return 0;
      const pend = await LN.getPending();
      if (pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
      const s = Store.db.settings, hour = Number(s.notifyHour) || 9, before = Number(s.notifyDaysBefore) || 0, cur = s.currency || 'S/';
      const now = Date.now(), items = [];
      Store.events(6).forEach(ev => {
        const d = U.parse(ev.date), amt = U.money(ev.amount, cur);
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 0, 0);
        if (ev.kind === 'cobro') {
          items.push({ at, title: '💰 ' + (ev.mod === 'loan' ? 'Hoy te toca cobrar' : 'Ingreso fijo hoy'), body: ev.title + ' · ' + amt });
        } else {
          items.push({ at, title: '⚠️ Hoy vence: ' + ev.title, body: 'Monto: ' + amt });
          if (before > 0) {
            const at2 = new Date(d.getFullYear(), d.getMonth(), d.getDate() - before, hour, 0, 0);
            items.push({ at: at2, title: '🔔 Pago por vencer: ' + ev.title, body: 'Vence el ' + U.fdate(ev.date) + ' · ' + amt });
          }
        }
      });
      const list = items.filter(i => i.at.getTime() > now + 5000).sort((a, b) => a.at - b.at).slice(0, 200)
        .map((i, k) => ({ id: k + 1, title: i.title, body: i.body, schedule: { at: i.at, allowWhileIdle: true } }));
      if (list.length) await LN.schedule({ notifications: list });
      return list.length;
    } catch (e) { console.error('Notify', e); return 0; }
  },
  async test() {
    const LN = Plug('LocalNotifications'); if (!LN) return false;
    if (!(await Notify.ensurePermission())) return false;
    await LN.schedule({ notifications: [{ id: 999999, title: '✅ Mis Finanzas', body: 'Las notificaciones funcionan correctamente.', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
    return true;
  }
};
