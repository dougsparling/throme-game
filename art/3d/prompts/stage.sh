#!/bin/zsh
# stage.sh NAME SEED [MESHSEED] [TAG]: split the chosen turnaround, mesh, peek, paint, list colours.
# Outputs art/raw/3d/NAME.glb/.blend and a peek in art/raw/NAME3d/peek_TAG.png
set -e
cd "${0:A:h}/../../.."
PY=${COMFY_DIR:-~/Programming/diffusion/ComfyUI}/.venv/bin/python
n=$1; seed=$2; ms=${3:-1}; tag=${4:-$seed.$ms}
$PY tools/art/split_turn.py art/raw/${n}3d/$seed.png art/raw/${n}3d
python3 tools/art/mesh3d.py $n art/raw/${n}3d/front.png --left art/raw/${n}3d/left.png --seed $ms
blender -b -P tools/art/blender_peek.py -- art/raw/3d/$n.glb art/raw/${n}3d/peek_$tag.png 2>&1 | grep -E "^size"
blender -b -P tools/art/blender_paint.py -- art/raw/3d/$n.glb art/raw/${n}3d/front.png art/raw/3d/$n.blend --side art/raw/${n}3d/left.png 2>&1 | grep -iE "error|Traceback" || true
blender -b -P tools/art/blender_peek.py -- art/raw/3d/$n.blend art/raw/${n}3d/paint_$tag.png 2>&1 | grep -E "^size"
blender -b -P tools/art/blender_colours.py -- art/raw/3d/$n.blend 10 2>&1 | grep "^#"
echo STAGED $n $tag
