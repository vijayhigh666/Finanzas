# Agrega permisos de notificaciones/alarmas al AndroidManifest y fija orientación vertical
import re, pathlib
p = pathlib.Path('android/app/src/main/AndroidManifest.xml')
x = p.read_text(encoding='utf-8')
perms = [
 'android.permission.POST_NOTIFICATIONS',
 'android.permission.SCHEDULE_EXACT_ALARM',
 'android.permission.USE_EXACT_ALARM',
 'android.permission.RECEIVE_BOOT_COMPLETED',
 'android.permission.VIBRATE',
]
add = ''.join(f'    <uses-permission android:name="{q}" />\n' for q in perms if q not in x)
x = x.replace('</manifest>', add + '</manifest>')
if 'screenOrientation' not in x:
    x = x.replace('<activity', '<activity\n            android:screenOrientation="portrait"', 1)
p.write_text(x, encoding='utf-8')
print('Manifest parcheado')
