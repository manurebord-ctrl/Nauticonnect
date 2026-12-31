"""Nauticonnect : ajoute au paquet Bubblewrap le GPS écran éteint et la corne de brume sur les SOS proches.
Les sources communes sont dans android-natif/ (appli d'essai). Le reste du paquet (icônes, raccourcis, démarrage) ne change pas.
Usage : python3 android/natif.py build-twa"""
import pathlib, re, shutil, sys
ici = pathlib.Path(__file__).resolve().parent.parent / 'android-natif/app/src/main'
app = pathlib.Path(sys.argv[1]) / 'app/src/main'
P = 'ch.nauticonnect.app'
version = (pathlib.Path(__file__).resolve().parent / 'version.txt').read_text().split()[0]  # la page sait quelle version l'ouvre

def un(s, a, b):
    assert s.count(a) == 1, (a, s.count(a))
    return s.replace(a, b)

dest = next(app.rglob('LauncherActivity.java')).parent
for n in ('Trace', 'Codec', 'TraceService', 'SortieActivity', 'Corne', 'Position', 'PositionActivity'):
    s = (ici / f'java/ch/nauticonnect/essai/{n}.java').read_text(encoding='utf-8')
    s = s.replace('package ch.nauticonnect.essai;', f'package {P};').replace('NautiActivity', 'LauncherActivity').replace('MainActivity', 'LauncherActivity')
    s = s.replace('R.drawable.ic_notif)', 'R.drawable.ic_notification_icon)').replace('natif=essai', 'natif=app').replace('getFilesDir()', 'getNoBackupFilesDir()')
    if n == 'Corne':  # le faux SOS du bouton de test reste dans l'appli d'essai
        i = s.index('  /** Faux SOS'); s = s[:i] + '}\n'
    assert 'nauticonnect.essai' not in s and 'natif=essai' not in s, n
    (dest / f'{n}.java').write_text(s, encoding='utf-8')
(app / 'res/raw').mkdir(parents=True, exist_ok=True)
shutil.copy(ici / 'res/raw/corne.mp3', app / 'res/raw/corne.mp3')

# corne : même code que AlerteService de l'essai, posé dans le service de notifications du paquet
a = (ici / 'java/ch/nauticonnect/essai/AlerteService.java').read_text(encoding='utf-8')
corps = a[a.index('{', a.index('class AlerteService')) + 1:a.rindex('}')].replace('Notification n,', 'android.app.Notification n,')
corps = re.sub(r'(?<![\w.])(NotificationManager|NotificationChannel)(?=[ .])', r'android.app.\1', corps).replace(' Notification.Builder', ' android.app.Notification.Builder')
f = dest / 'DelegationService.java'; s = f.read_text(encoding='utf-8'); i = s.rindex('}')
f.write_text(s[:i] + corps + '}\n', encoding='utf-8')

# la page sait qu'elle est dans cette appli ; une sortie coupée en route reprend
f = dest / 'LauncherActivity.java'; s = f.read_text(encoding='utf-8')
s = un(s, 'return uri;', '''if (Build.VERSION.SDK_INT >= 26 && uri != null && uri.isHierarchical() && "nauticonnect.ch".equals(uri.getHost()) && uri.getQueryParameter("natif") == null)
            uri = uri.buildUpon().appendQueryParameter("natif", "app").appendQueryParameter("vn", "VN").build();
        return uri;'''.replace('VN', version))
s = un(s, 'super.onCreate(savedInstanceState);', '''super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 26) { Corne.canal(this); TraceService.reprendre(this); }''')
f.write_text(s, encoding='utf-8')

m = app / 'AndroidManifest.xml'; s = m.read_text(encoding='utf-8')
droits = [x for x in ('ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'POST_NOTIFICATIONS', 'WAKE_LOCK') if f'android.permission.{x}"' not in s]
s = un(s, '<application', ''.join(f'<uses-permission android:name="android.permission.{x}"/>\n    ' for x in droits) + '<uses-feature android:name="android.hardware.location.gps" android:required="false"/>\n\n    <application')
s = un(s, '</application>', '''    <activity android:name=".SortieActivity" android:exported="true" android:theme="@android:style/Theme.Translucent.NoTitleBar" android:launchMode="singleTask" android:taskAffinity="" android:excludeFromRecents="true">
            <intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="nauticonnect" android:host="sortie"/></intent-filter>
        </activity>
        <activity android:name=".PositionActivity" android:exported="false" android:theme="@android:style/Theme.Translucent.NoTitleBar" android:excludeFromRecents="true"/>
        <service android:name=".TraceService" android:exported="false" android:foregroundServiceType="location"/>
    </application>''')
m.write_text(s, encoding='utf-8')
print('Pièces natives ajoutées ; droits :', ', '.join(droits))
