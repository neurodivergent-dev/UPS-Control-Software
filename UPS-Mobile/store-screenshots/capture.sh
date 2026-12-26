#!/usr/bin/env bash
# Captures the raw screens for the store images at twice the size of a 1080x2400 phone, in English.
# Usage: capture.sh <x86_64 release apk>. Needs a rooted emulator and the fake ViewPower server running (node fake-ups.mjs, 127.0.0.1:25178)
# that takes its readings through /set?s=<json>. Replaces the app's data on the emulator. Never point it at a real UPS.
set -u; cd "$(dirname "$0")"; export MSYS_NO_PATHCONV=1 ANDROID_SERIAL=emulator-5554
P=com.metaframe.upscore; DB=/data/data/$P/databases/RKStorage
until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
adb root >/dev/null; sleep 2; adb wait-for-device; adb uninstall $P >/dev/null; adb install "$1" | tail -1
adb reverse tcp:15178 tcp:25178 >/dev/null
adb shell wm size 2160x4800; adb shell wm density 840; adb shell settings put global sysui_demo_allowed 1
demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
demo enter; demo clock -e hhmm 0941; demo battery -e level 100 -e plugged false; demo network -e wifi show -e level 4 -e fully true -e mobile hide; demo notifications -e visible false
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 6; adb shell am force-stop $P
sql() { echo "$1" | adb shell sqlite3 $DB; }
put() { sql "INSERT OR REPLACE INTO catalystLocalStorage VALUES('$1','$2');"; }
put HAS_COMPLETED_ONBOARDING true; put @ups_app_language en; put @ups_pro_owned true
REPORT='STATUS: OK\nSUMMARY: The UPS is healthy and ready for an outage\n- Battery: Full, about 42 minutes at this load\n- Load: 23%, plenty of room left\n- Temperature: 29°C, normal\n- Advice: Run a battery test once a month'
set_ups() { curl -s -G --data-urlencode "s=$1" http://127.0.0.1:25178/set >/dev/null; }
body() { adb shell am force-stop $P; put UPS_CORE_CONFIG "{\"serverIp\":\"127.0.0.1\",\"scheme\":\"$1\",\"aiProvider\":\"ollama\"}"; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 4; }
go() { adb shell am start -W -a android.intent.action.VIEW -d "upsmobile://$1" $P >/dev/null 2>&1; sleep "${2:-2.5}"; }
shot() { adb exec-out screencap -p > raw/$1.png; echo "$1"; }
set_ups '{}'
for c in orange black white blue green yellow pink purple; do body $c; shot home-$c; done
body white; go logs 3; shot log-white
body blue; go hardware; shot device-blue
body yellow; go hardware-details; shot details-yellow
body green; go ai-audit; shot ai-green
adb shell am force-stop $P; put @ups_ai_analysis_cache "{\"text\":\"$REPORT\",\"at\":$(date +%s)000,\"provider\":\"Ollama Local\"}"
body green; go ai-audit; shot report-green
set_ups '{"workMode":"Battery mode","inputVoltage":"0","inputFrequency":"0","batteryCapacity":"71","batteryRemainTime":27,"outputLoadPercent":"031"}'
body orange; sleep 2; shot outage-orange; set_ups '{}'
adb logcat -d | grep -c "FATAL EXCEPTION"
