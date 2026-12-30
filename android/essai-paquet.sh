#!/bin/bash
# Paquet du Play Store sur téléphone virtuel : mise à jour depuis la version actuelle, GPS écran éteint, raccourci, corne. Aucun membre n'est contacté.
P=ch.nauticonnect.app; mkdir -p vues
vue() { adb exec-out screencap -p > vues/$1.png; echo "== $1 : $(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity')"; }
ou() { python3 - <<'PY'
import json,urllib.request
print("page:",[x["url"][:160] for x in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json")) if "nauticonnect.ch" in x["url"] and x.get("type")=="page"])
PY
}
ver() { adb shell dumpsys package $P | grep -m2 -E "versionName|versionCode"; }
corne() { python3 android-natif/essai-corne.py; sleep 2; adb shell dumpsys notification --noredact | grep -E "^ +NotificationRecord" | grep -oE "tag=[^ ]*(sos-essai|meteo)[^ ]*|channel=[a-z_]+" | grep -A1 "tag=p#"; }
adb root; sleep 3; adb shell settings put global hide_error_dialogs 1; pip install -q --break-system-packages websocket-client 2>&1 | tail -1
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"; adb shell am set-debug-app --persistent com.android.chrome
adb install ancien.apk; ver; adb shell pm grant $P android.permission.POST_NOTIFICATIONS; sleep 5
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 25; vue 1-version-actuelle; adb forward tcp:9222 localabstract:chrome_devtools_remote; ou
echo "== MISE A JOUR"; adb install -r nouveau.apk; ver; sleep 6; adb shell pm get-app-links $P | grep nauticonnect.ch
adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER | grep nauticonnect
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 25; vue 2-nouvelle; ou
echo "== GPS sans autorisation encore"; adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/demarrer?k=ABCDEFGHJKLM'" -p $P >/dev/null; sleep 4; vue 3-demande-position; adb shell input keyevent 4; sleep 2
for x in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant $P android.permission.$x; done
adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/demarrer?k=ABCDEFGHJKLM'" -p $P >/dev/null; sleep 4; vue 4-sortie
adb emu geo fix 6.8561 46.3864; sleep 4; adb shell input keyevent 26; sleep 2
for i in $(seq 1 12); do adb emu geo fix 6.85$((61+i*4)) 46.38$((64+i*3)) >/dev/null; sleep 4; done
adb shell dumpsys activity services $P | grep -E "ServiceRecord|isForeground" | cut -c1-160 | head -4
adb shell cat /data/data/$P/no_backup/sortie.csv | awk -F, '{n++; e+=$6} END {print "points", n, "ecran eteint", e}'
echo "== coupure puis reprise"; PID=$(adb shell pidof $P); adb shell kill -9 $PID; adb shell input keyevent 224; adb shell wm dismiss-keyguard; sleep 2
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 8; adb emu geo fix 6.8650 46.3930 >/dev/null; sleep 5; adb emu geo fix 6.8660 46.3940 >/dev/null; sleep 5
adb shell dumpsys activity services $P | grep -c "isForeground=true"; adb shell cat /data/data/$P/no_backup/sortie.csv | wc -l
adb logcat -c; adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/terminer?k=MAUVAISCODE'" -p $P >/dev/null; sleep 3; echo "mauvais code, service encore la : $(adb shell dumpsys activity services $P | grep -c 'isForeground=true')"
adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/terminer?k=ABCDEFGHJKLM'" -p $P >/dev/null; sleep 12; vue 5-terminee; ou
echo "service arrete : $(adb shell dumpsys activity services $P | grep -c 'isForeground=true')"; adb shell dumpsys activity activities | grep -E "Hist " | grep -i "nauti\|chrome" | head
echo "== raccourci SOS"; adb shell am force-stop $P; adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -d "'https://nauticonnect.ch/#panne'" -n $P/.LauncherActivity >/dev/null; sleep 15; vue 6-raccourci-sos; ou
echo "== corne"; corne; adb shell cmd statusbar expand-notifications; sleep 3; vue 7-alertes; adb shell cmd statusbar collapse
echo "== demarrage a froid par l'icone"; adb shell am force-stop com.android.chrome; adb shell am force-stop $P; sleep 2; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 20; ou; vue 7-froid
echo "== corne coupee"; adb shell am start -a android.settings.CHANNEL_NOTIFICATION_SETTINGS --es android.provider.extra.APP_PACKAGE $P --es android.provider.extra.CHANNEL_ID sos_corne >/dev/null; sleep 4; vue 8-reglage
adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | grep -o 'class="android.widget.Switch"[^>]*bounds="[^"]*"' | head -1 | grep -o '\[.*' | tr -c '0-9\n' ' '); echo "interrupteur: [$B]"
[ -n "$B" ] && { set -- $B; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); sleep 2; }
adb shell dumpsys notification | grep -oE "mId='sos_corne'.{0,140}mImportance=[0-9]" | head -1
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 6; corne
adb logcat -d | grep -E "FATAL|AndroidRuntime: (java|Process|Caused)" | tail -10; true
