#!/bin/bash
# Position du SOS sur téléphone virtuel : version 1.1.0 (en panne), puis la nouvelle. Aucune alerte n'est lancée.
P=ch.nauticonnect.app; mkdir -p vues
vue() { adb exec-out screencap -p > vues/pos-$1.png; }
ouvrir() { adb shell am force-stop com.android.chrome; adb shell am force-stop $P; sleep 2; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep ${1:-22}; adb forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null; }
pos() { python3 android/essai-position.py "$@"; }
toucher() { adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep "$1" | head -1 | grep -o 'bounds="[^"]*"' | tr -c '0-9\n' ' '); echo "    bouton $1 : [$B]"; [ -n "$B" ] && { set -- $B; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); }; }
bouge() { for i in $(seq 1 ${1:-8}); do adb emu geo fix 6.85$((60+i)) 46.38$((60+i)) >/dev/null; sleep 1; done; }
adb root; sleep 3; adb shell settings put global hide_error_dialogs 1; pip install -q --break-system-packages websocket-client 2>&1 | tail -1
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"; adb shell am set-debug-app --persistent com.android.chrome
adb shell dumpsys package com.android.chrome | grep -m1 versionName
adb install avant.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
for x in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant $P android.permission.$x; adb shell pm grant com.android.chrome android.permission.$x; done
adb emu geo fix 6.8560 46.3860; sleep 5; ouvrir; echo "== 1.1.0, tout autorisé"; (sleep 3; bouge) & pos 12; wait
echo "== MISE A JOUR"; adb install -r nouveau.apk; adb shell dumpsys package $P | grep -m1 versionName; for x in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm revoke $P android.permission.$x; done
ouvrir; echo "== nouvelle, pas encore autorisée, code de la page"; python3 android/essai-position.py 25 page & sleep 7; vue 1-question; toucher 'permission_allow_foreground_only_button'; sleep 3; vue 2-apres; bouge 10; wait
echo "== nouvelle, autorisée"; (sleep 2; bouge) & pos 12; wait
echo "== position approximative"; pos 6 large
echo "== coupure de la localisation"; adb shell cmd location set-location-enabled false; sleep 2; pos 5; echo "== rallumée pendant l'attente"; (sleep 4; adb shell cmd location set-location-enabled true; sleep 2; bouge 8) & pos 18; wait
echo "== MODE AVION"; adb shell cmd connectivity airplane-mode enable; adb shell svc wifi disable; sleep 6; adb forward tcp:9222 localabstract:chrome_devtools_remote >/dev/null; (sleep 3; bouge 10) & pos 16; wait; vue 3-avion
echo "== MODE AVION, appli fermée puis rouverte"; ouvrir 18; (sleep 3; bouge 10) & pos 16; wait; vue 4-avion-froid
adb shell cmd connectivity airplane-mode disable; adb shell svc wifi enable; sleep 12
echo "== GPS arrêté après usage (rien attendu ci-dessous)"; sleep 3; adb shell dumpsys location | grep -A25 -i "gps provider" | grep -i "$P" | head -4
echo "== refus"; for x in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm revoke $P android.permission.$x; done; ouvrir; python3 android/essai-position.py 16 page & sleep 7; toucher 'permission_deny_button'; wait; vue 5-refus
adb logcat -d | grep -E "FATAL|AndroidRuntime: (java|Process|Caused)|Background activity" | tail -10
adb uninstall $P; adb shell am force-stop com.android.chrome; true
