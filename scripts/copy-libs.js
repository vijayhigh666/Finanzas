// Copia SheetJS (Excel) a www/lib para que funcione 100% sin internet
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'node_modules', 'xlsx', 'dist', 'xlsx.full.min.js');
const dst = path.join(__dirname, '..', 'www', 'lib', 'xlsx.full.min.js');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(src, dst);
console.log('OK -> www/lib/xlsx.full.min.js');
