#!/bin/zsh
# Start (or restart) a batch to run unattended: make.py, caffeinate so the Mac
# stays awake while it runs, and watchdog.py to restart ComfyUI if it acts up.
# Logs: art/raw/make.log, art/raw/watchdog.log, art/raw/comfy.log.
cd "${0:A:h}/../.."
PY=${PY:-~/Programming/diffusion/ComfyUI/.venv/bin/python}
pkill -f tools/art/make.py; pkill -f tools/art/watchdog.py; sleep 1
nohup $PY tools/art/make.py "$@" >> art/raw/make.log 2>&1 &
MAKE=$!
nohup caffeinate -i -w $MAKE >/dev/null 2>&1 &
nohup python3 tools/art/watchdog.py >/dev/null 2>&1 &
echo "make.py $MAKE, with caffeinate and the watchdog"
