#!/bin/bash
screen -S napcat -X quit >/dev/null 2>&1
pkill -f 'qq --no-sandbox' >/dev/null 2>&1
sleep 2
screen -wipe >/dev/null 2>&1
echo "stopped"
