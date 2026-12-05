'use strict';
/* =====================  EXPORTAR / IMPORTAR EXCEL  ===================== */
const SCHEMA = {
  tx: { sheet: 'Movimientos', cols: [['date', 'Fecha', 's'], ['type', 'Tipo', 's'], ['desc', 'Descripción', 's'], ['cat', 'Categoría', 's'], ['amount', 'Monto', 'n'], ['tag', 'Etiqueta', 's'], ['note', 'Nota', 's'], ['fixedId', 'ID Fijo', 's'], ['src', 'Origen', 's'], ['oblId', 'ID Obligación', 's'], ['id', 'ID', 's']] },
  fixed: { sheet: 'Fijos', cols: [['type', 'Tipo', 's'], ['desc', 'Descripción', 's'], ['amount', 'Monto', 'n'], ['day', 'Día del mes', 'n'], ['start', 'Desde', 's'], ['cat', 'Categoría', 's'], ['active', 'Activo', 'b'], ['applied', 'Meses aplicados', 'a'], ['id', 'ID', 's']] },
  cards: { sheet: 'Tarjetas', cols: [['name', 'Tarjeta', 's'], ['limit', 'Línea', 'n'], ['closeDay', 'Día de cierre', 'n'], ['dueDay', 'Día de pago', 'n'], ['id', 'ID', 's']] },
  cardMov: { sheet: 'MovTarjetas', cols: [['date', 'Fecha', 's'], ['cardId', 'ID Tarjeta', 's'], ['kind', 'Tipo', 's'], ['desc', 'Descripción', 's'], ['amount', 'Monto', 'n'], ['txId', 'ID Mov', 's'], ['id', 'ID', 's']] },
  oblig: { sheet: 'Casa_Celular', cols: [['kind', 'Módulo', 's'], ['name', 'Nombre', 's'], ['amount', 'Monto', 'n'], ['start', 'Primer vencimiento', 's'], ['day', 'Día de pago', 'n'], ['total', 'Total pagos (0=sin fin)', 'n'], ['paid', 'Pagos realizados', 'n'], ['id', 'ID', 's']] },
  obligPay: { sheet: 'PagosCasa_Celular', cols: [['date', 'Fecha', 's'], ['oblId', 'ID Obligación', 's'], ['n', 'N° pago', 'n'], ['amount', 'Monto', 'n'], ['txId', 'ID Mov', 's'], ['id', 'ID', 's']] },
  loans: { sheet: 'Prestamos', cols: [['person', 'Persona', 's'], ['amount', 'Monto prestado', 'n'], ['date', 'Fecha', 's'], ['due', 'Fecha de pago', 's'], ['note', 'Nota', 's'], ['txId', 'ID Mov', 's'], ['id', 'ID', 's']] },
  loanPay: { sheet: 'CobrosPrestamos', cols: [['date', 'Fecha', 's'], ['loanId', 'ID Préstamo', 's'], ['amount', 'Monto', 'n'], ['txId', 'ID Mov', 's'], ['id', 'ID', 's']] }
};

const Excel = {
  build() {
    const db = Store.db, wb = XLSX.utils.book_new();
    /* Hoja resumen (solo lectura) */
    const rows = [['MIS FINANZAS — RESPALDO'], ['Generado', U.fdate(U.today())], ['Saldo actual', Store.balance()], [], ['Mes', 'Ingresos', 'Egresos', 'Neto']];
    Store.monthKeys().reverse().forEach(k => { const t = Store.monthTotals(k); rows.push([U.mlabel(k), t.ing, t.egr, t.net]); });
    const wsR = XLSX.utils.aoa_to_sheet(rows); wsR['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsR, 'Resumen');
    /* Hojas de datos */
    Object.keys(SCHEMA).forEach(k => {
      const sc = SCHEMA[k];
      let data = db[k].slice();
      if (k === 'tx' || k === 'cardMov' || k === 'obligPay' || k === 'loanPay') data.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const aoa = [sc.cols.map(c => c[1])];
      data.forEach(o => aoa.push(sc.cols.map(([key, , t]) => {
        const v = o[key];
        if (t === 'b') return v ? 'Sí' : 'No';
        if (t === 'a') return (v || []).join(',');
        if (t === 'n') return Number(v) || 0;
        return v == null ? '' : String(v);
      })));
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = sc.cols.map(c => ({ wch: c[0] === 'desc' || c[0] === 'name' || c[0] === 'person' || c[0] === 'note' ? 30 : c[0] === 'id' || /Id$/.test(c[0]) ? 14 : 16 }));
      XLSX.utils.book_append_sheet(wb, ws, sc.sheet);
    });
    const cfg = [['Clave', 'Valor']]; Object.entries(db.settings).forEach(([k, v]) => cfg.push([k, v]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cfg), 'Config');
    return wb;
  },
  async export() {
    const wb = Excel.build(), name = 'MisFinanzas_Backup_' + U.today() + '.xlsx';
    const FS = Plug('Filesystem'), SH = Plug('Share');
    if (isNative() && FS && SH) {
      const b64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
      const r = await FS.writeFile({ path: name, data: b64, directory: 'CACHE' });
      await SH.share({ title: name, files: [r.uri], dialogTitle: 'Guardar backup (Drive, Archivos, WhatsApp…)' });
    } else { XLSX.writeFile(wb, name); }
  },
  async import(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    if (!wb.Sheets['Movimientos']) throw new Error('Este archivo no es un backup de Mis Finanzas.');
    const db = Store.empty();
    Object.keys(SCHEMA).forEach(k => {
      const sc = SCHEMA[k], ws = wb.Sheets[sc.sheet]; if (!ws) return;
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      db[k] = rows.map(r => {
        const o = {};
        sc.cols.forEach(([key, head, t]) => {
          const v = r[head];
          if (t === 'n') o[key] = Number(v) || 0;
          else if (t === 'b') o[key] = (v === true || String(v).toLowerCase() === 'sí' || String(v).toLowerCase() === 'si');
          else if (t === 'a') o[key] = String(v || '').split(',').map(s => s.trim()).filter(Boolean);
          else o[key] = v == null ? '' : String(v).trim();
        });
        if (!o.id) o.id = U.uid();
        return o;
      }).filter(o => k === 'tx' ? (o.date && o.type) : true);
    });
    if (wb.Sheets['Config']) {
      XLSX.utils.sheet_to_json(wb.Sheets['Config'], { defval: '' }).forEach(r => {
        const k = r['Clave']; if (k in db.settings) { const cur = db.settings[k]; db.settings[k] = typeof cur === 'number' ? Number(r['Valor']) || 0 : String(r['Valor']); }
      });
    }
    await Store.replaceAll(db);
  }
};
