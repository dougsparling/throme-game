#!/bin/zsh
# finish.sh NAME [joints|rig]: (re)measure joints and rig, or only rig, if asked; then the NES-size sheet and its GIF (nes_all.py).
set -e
cd "${0:A:h}/../../.."
PY=${COMFY_DIR:-~/Programming/diffusion/ComfyUI}/.venv/bin/python
n=$1
if [[ "$2" == joints ]]; then
  blender -b -P tools/art/blender_joints.py -- art/raw/3d/$n.blend tools/art/chars/$n.json tools/art/chars/$n.json 2>&1 | grep "^{"
fi
if [[ "$2" == joints || "$2" == rig ]]; then
  blender -b -P tools/art/blender_rig.py -- art/raw/3d/$n.blend ${QUATERNIUS_DIR:-~/Programming/Quaternius-Standard}/Unreal-Godot/UAL2_Standard.glb art/raw/3d/${n}_rig.blend tools/art/chars/$n.json 2>&1 | grep -iE "error|Traceback" || true
  blender -b -P tools/art/blender_peek.py -- art/raw/3d/${n}_rig.blend art/raw/${n}3d/rigpeek.png >/dev/null 2>&1
fi
$PY art/3d/prompts/nes_all.py $n
echo FINISHED $n
