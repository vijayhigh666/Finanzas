# Mis Finanzas — Patrick Castillo (v1.0)

App Android (APK) para llevar el flujo de tu dinero. Todo se guarda **solo en tu celular**.

## Cómo obtener el APK (sin instalar nada en tu PC)
1. Crea un repositorio en GitHub y sube **todo el contenido de esta carpeta** (incluida `.github/`).
2. Entra a la pestaña **Actions** → se ejecuta solo "Compilar APK" (tarda ~6-10 min). Si no arranca: *Run workflow*.
3. Al terminar, abre la pestaña **Releases** del repo desde tu celular y descarga `MisFinanzas.apk`.
4. Instálalo (permite "instalar apps de orígenes desconocidos") y acepta el permiso de notificaciones.

## Módulos
Inicio (dashboard) · Ingresos · Egresos · Tarjetas · Pagos de casa · Pagos de celular · Préstamos · Fijos · Proyección · Ajustes (fondo, Excel, notificaciones).

## Notas
- Ícono: `resources/icon-*.png` (tu logo). Para cambiarlo, reemplaza esos archivos y vuelve a compilar.
- Backup: Ajustes → Exportar Excel / Importar Excel.
- Las notificaciones se reprograman cada vez que abres la app.
