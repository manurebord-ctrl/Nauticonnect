#!/bin/bash
# Essai sur téléphone virtuel : la bonne fenêtre s'ouvre-t-elle, l'enregistreur tourne-t-il, revient-on sur la page ?
P=ch.nauticonnect.essai; mkdir -p vues
haut() { adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"; }
vue() { adb exec-out screencap -p > vues/$1.png; echo "== $1 : $(haut)"; }
adb root; sleep 3; adb shell settings put global hide_error_dialogs 1
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"; adb shell am set-debug-app --persistent com.android.chrome
adb shell dumpsys package com.android.chrome | grep -m1 versionName
[ -f ancienne.apk ] && { adb install -r ancienne.apk; adb shell am start -W -n $P/.MainActivity; sleep 2; vue 0-ancienne; }
adb install -r Nauticonnect-Essai.apk
for x in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $P android.permission.$x; done
echo "icones :"; adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER | grep nauticonnect
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 25; vue 1-ouverture
adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/demarrer?k=ABCDEFGHJKLM'"; sleep 4; vue 2-demarrer
adb emu geo fix 6.8561 46.3864; sleep 4; adb shell input keyevent 26; sleep 2
for i in $(seq 1 12); do adb emu geo fix 6.85$((61+i*4)) 46.38$((64+i*3)); sleep 4; done
adb shell dumpsys activity services $P | grep -E "ServiceRecord|isForeground" | head -4
adb shell cat /data/data/$P/files/sortie.csv | awk -F, '{n++; e+=$6} END {print "points", n, "ecran eteint", e}'
adb shell input keyevent 224; adb shell wm dismiss-keyguard; sleep 2; vue 3-rallume
adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'nauticonnect://sortie/terminer?k=ABCDEFGHJKLM'"; sleep 14; vue 4-terminer
adb shell dumpsys activity services $P | grep -c ServiceRecord
adb shell dumpsys activity activities | grep -E "Task\{|Hist " | grep -i "nauti\|chrome" | head -12
# corne : appui sur le vrai bouton, écran éteint
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 2
adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | grep -o 'text="Sonner dans 10 secondes"[^>]*bounds="[^"]*"' | grep -o '\[.*' | tr -c '0-9\n' ' ')
echo "bouton: $B"; set -- $B; vue 5-corne; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); sleep 1; adb shell input keyevent 3; sleep 1; echo "avant: $(adb shell pidof $P)"; adb shell am kill $P; sleep 1; echo "fermee: [$(adb shell pidof $P)]"; adb shell input keyevent 26; sleep 13
adb shell dumpsys notification --noredact | grep -E "TEST : bateau|sos_corne" | head -5
adb shell dumpsys audio | grep -iE "nauticonnect|USAGE_NOTIFICATION" | tail -4
adb shell input keyevent 224; sleep 2; vue 6-alerte
# corne sur les notifications du site : service allumé ici seulement
echo "== delegation"; adb shell dumpsys package $P | grep -A3 -i "disabledComponents\|enabledComponents"
adb shell pm enable $P/.AlerteService; adb shell pm enable $P/.SiteAlias; adb shell pm set-app-links --package $P 1 nauticonnect.ch; adb shell pm get-app-links $P
adb shell cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.DEFAULT -d https://nauticonnect.ch/ | tail -3
 adb shell am force-stop com.android.chrome; adb shell am force-stop $P; sleep 2
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 25
adb forward tcp:9222 localabstract:chrome_devtools_remote
pip install -q --break-system-packages websocket-client 2>&1 | tail -1
python3 android-natif/essai-corne.py & C=$!
sleep 6; vue 7-demande; adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | grep -o 'text="Allow"[^>]*bounds="[^"]*"' | grep -o '\[.*' | tr -c '0-9\n' ' ')
echo "autoriser: [$B]"; [ -n "$B" ] && { set -- $B; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }
wait $C; sleep 2; adb logcat -d | grep -iE "TWAConnection|TrustedWeb|cr_.*(TWA|Notif|Verif|Webapp|Client)" | tail -12
adb shell dumpsys notification --noredact | grep -E "^ +NotificationRecord|android.title=" | grep -E -B1 "ESSAI" | cut -c1-260
adb shell dumpsys audio | grep "new AudioAttributes" | tail -3
adb shell cmd statusbar expand-notifications; sleep 3; vue 7-alertes; adb shell cmd statusbar collapse
adb logcat -d | grep -E "AndroidRuntime|FATAL|digital_asset|OriginVerifier" | tail -15
true
