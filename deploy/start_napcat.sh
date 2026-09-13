#!/bin/bash
screen -wipe >/dev/null 2>&1
if screen -ls | grep -q napcat; then
  echo "already running"
  exit 0
fi
screen -dmS napcat bash -c "xvfb-run -a /root/Napcat/opt/QQ/qq --no-sandbox"
echo "started"
