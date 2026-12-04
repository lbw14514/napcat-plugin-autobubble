#!/bin/bash
NAPCAT_HOME="${NAPCAT_HOME:-/root/Napcat/opt/QQ}"
screen -wipe >/dev/null 2>&1
if screen -ls | grep -q napcat; then
  echo "already running"
  exit 0
fi
screen -dmS napcat bash -c "xvfb-run -a '$NAPCAT_HOME/qq' --no-sandbox"
echo "started"
