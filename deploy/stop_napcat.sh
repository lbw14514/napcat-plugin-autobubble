#!/bin/bash
NAPCAT_HOME="${NAPCAT_HOME:-/root/Napcat/opt/QQ}"
screen -S napcat -X quit >/dev/null 2>&1
pkill -f "$NAPCAT_HOME/qq --no-sandbox" >/dev/null 2>&1
sleep 2
screen -wipe >/dev/null 2>&1
echo "stopped"
