#!/bin/zsh
# Queue the turnarounds for every character in order (4 seeds each).
cd /path/to/throme-game
for n in "$@"; do
  p=$(python3 -c "import json,sys;print(json.load(open('art/3d/prompts/prompts.json'))[sys.argv[1]])" $n)
  python3 tools/art/render.py ${n}3d "$p" --seeds 1,2,3,4 --size 1536x1024
  echo "DONE $n"
done
