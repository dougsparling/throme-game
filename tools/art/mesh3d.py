"""Image to mesh with Hunyuan3D-2mv through a running ComfyUI.

  mesh3d.py NAME FRONT.png [--left LEFT.png] [--seed 1] [--steps 30] [--octree 256]

Copies the views into ComfyUI's input folder and saves art/raw/3d/NAME.glb (shape
only, no texture: colour comes later, by projecting the reference in Blender).
"""
import argparse, json, shutil, time, uuid
from pathlib import Path
from render import COMFY_DIR, call

OUT = Path(__file__).resolve().parents[2] / "art" / "raw" / "3d"


def graph(views, seed, steps, octree, name):
    g = {"1": {"class_type": "ImageOnlyCheckpointLoader", "inputs": {"ckpt_name": "hunyuan3d-dit-v2-mv.safetensors"}}}
    cond = {}
    for i, (side, file) in enumerate(views.items()):
        g[f"l{i}"] = {"class_type": "LoadImage", "inputs": {"image": file}}
        g[f"e{i}"] = {"class_type": "CLIPVisionEncode", "inputs": {"clip_vision": ["1", 1], "image": [f"l{i}", 0], "crop": "center"}}
        cond[side] = [f"e{i}", 0]
    if list(cond) == ["front"]:  # the multi-view node mixes CPU and GPU tensors on a Mac
        g["2"] = {"class_type": "Hunyuan3Dv2Conditioning", "inputs": {"clip_vision_output": cond["front"]}}
    else:
        g["2"] = {"class_type": "Hunyuan3Dv2ConditioningMultiView", "inputs": cond}
    g["3"] = {"class_type": "EmptyLatentHunyuan3Dv2", "inputs": {"resolution": 4096, "batch_size": 1}}
    g["4"] = {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 1.0}}
    g["5"] = {"class_type": "KSampler", "inputs": {"seed": seed, "steps": steps, "cfg": 5.0, "sampler_name": "euler", "scheduler": "normal",
                                                   "denoise": 1.0, "model": ["4", 0], "positive": ["2", 0], "negative": ["2", 1], "latent_image": ["3", 0]}}
    g["6"] = {"class_type": "VAEDecodeHunyuan3D", "inputs": {"samples": ["5", 0], "vae": ["1", 2], "num_chunks": 8000, "octree_resolution": octree}}
    g["7"] = {"class_type": "VoxelToMesh", "inputs": {"voxel": ["6", 0], "algorithm": "surface net", "threshold": 0.6}}
    g["10"] = {"class_type": "SaveGLB", "inputs": {"mesh": ["7", 0], "filename_prefix": f"3d/{name}"}}
    return g


def run_graph(g, node):
    """Queue the graph, wait, and return the first file the node saved."""
    pid = json.loads(call("/prompt", {"prompt": g, "client_id": str(uuid.uuid4())}))["prompt_id"]
    while True:
        h = json.loads(call(f"/history/{pid}"))
        if pid in h:
            st = h[pid].get("status", {})
            if st.get("status_str") == "error":
                raise SystemExit(json.dumps(st.get("messages"), indent=1)[-3000:])
            for files in h[pid]["outputs"][node].values():
                f = files[0]
                return call(f"/view?filename={f['filename']}&subfolder={f['subfolder']}&type={f.get('type', 'output')}")
        time.sleep(2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name"); ap.add_argument("front")
    ap.add_argument("--left"); ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--steps", type=int, default=30); ap.add_argument("--octree", type=int, default=256)
    a = ap.parse_args()
    views = {}
    for side, path in (("front", a.front), ("left", a.left)):
        if path:
            file = f"{a.name}_{side}.png"
            shutil.copy(path, COMFY_DIR / "input" / file)
            views[side] = file
    out = run_graph(graph(views, a.seed, a.steps, a.octree, a.name), "10")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{a.name}.glb").write_bytes(out)
    print(OUT / f"{a.name}.glb")


if __name__ == "__main__":
    main()
