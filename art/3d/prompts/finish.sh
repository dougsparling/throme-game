#!/bin/zsh
# finish.sh NAME [joints|rig]: (re)measure joints and rig, or only rig, if asked; then render the sheet and the walk gif, and a 3x preview.
set -e
cd /path/to/throme-game
PY=~/Programming/diffusion/ComfyUI/.venv/bin/python
n=$1
if [[ "$2" == joints ]]; then
  blender -b -P tools/art/blender_joints.py -- art/raw/3d/$n.blend tools/art/chars/$n.json tools/art/chars/$n.json 2>&1 | grep "^{"
fi
if [[ "$2" == joints || "$2" == rig ]]; then
  blender -b -P tools/art/blender_rig.py -- art/raw/3d/$n.blend ~/Programming/Quaternius-Standard/Unreal-Godot/UAL2_Standard.glb art/raw/3d/${n}_rig.blend tools/art/chars/$n.json 2>&1 | grep -iE "error|Traceback" || true
  blender -b -P tools/art/blender_peek.py -- art/raw/3d/${n}_rig.blend art/raw/${n}3d/rigpeek.png >/dev/null 2>&1
fi
blender -b -P tools/art/blender_sprite.py -- art/raw/3d/${n}_rig.blend tools/art/chars/$n.json art/3d/${n}48.png --w 48 --px 62 --shift 2 2>&1 | grep -E "Error|Traceback|^materials|^skirt|^saved"
$PY tools/art/walk_gif.py art/3d/${n}_walk.gif "walk=art/3d/${n}48.png:1:4:48" "attack=art/3d/${n}48.png:7:4:48" >/dev/null
$PY -c "
from PIL import Image; import sys
a=Image.open(sys.argv[1]).convert('RGBA'); o=Image.new('RGBA',a.size,(90,92,112,255)); o.alpha_composite(a)
o.resize((a.width*3,a.height*3),Image.NEAREST).save(sys.argv[2])" art/3d/${n}48.png art/raw/${n}3d/sheet3x.png
echo FINISHED $n
