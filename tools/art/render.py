"""Render with Krea 2 Turbo through a running ComfyUI (http://127.0.0.1:8188).

  render.py NAME "prompt" [--seeds 1,2,3,4] [--lora FILE:STRENGTH]... [--ref IMAGE[:STRENGTH]]
            [--size 1024x1024] [--shift 4.0] [--scheduler beta]

Saves art/raw/NAME/<seed>.png and art/raw/NAME/meta.json. --ref wires the style-reference
route (krea2_style_reference + TextEncodeQwenImageEditPlus), as in
krea2-prompting/assets/krea2-turbo-reference-style.json.
"""
import argparse, json, shutil, time, urllib.request, uuid
from pathlib import Path

COMFY = "http://127.0.0.1:8188"
COMFY_DIR = Path.home() / "Programming/diffusion/ComfyUI"
OUT = Path(__file__).resolve().parents[2] / "art" / "raw"


def graph(prompt, seed, loras, ref, size, shift, scheduler, steps):
    w, h = size
    g = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "krea2_turbo_fp8_scaled.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_fp8_scaled.safetensors", "type": "krea2"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
    }
    if ref:
        loras = [("krea2_style_reference.safetensors", ref[1])] + loras
    model, clip = ["1", 0], ["2", 0]
    for i, (name, s) in enumerate(loras):
        g[f"2{i}"] = {"class_type": "LoraLoaderModelOnly", "inputs": {"lora_name": name, "strength_model": s, "model": model}}
        g[f"5{i}"] = {"class_type": "LoraLoader", "inputs": {"lora_name": name, "strength_model": 0.0, "strength_clip": s, "model": ["1", 0], "clip": clip}}
        model, clip = [f"2{i}", 0], [f"5{i}", 1]
    g["4"] = {"class_type": "ModelSamplingAuraFlow", "inputs": {"shift": shift, "model": model}}
    if ref:
        g["30"] = {"class_type": "LoadImage", "inputs": {"image": ref[0]}}
        g["5"] = {"class_type": "TextEncodeQwenImageEditPlus", "inputs": {"clip": clip, "prompt": prompt, "vae": ["3", 0], "image1": ["30", 0]}}
        g["45"] = {"class_type": "FluxKontextMultiReferenceLatentMethod", "inputs": {"conditioning": ["5", 0], "reference_latents_method": "index_timestep_zero"}}
        pos = ["45", 0]
    else:
        g["5"] = {"class_type": "CLIPTextEncode", "inputs": {"clip": clip, "text": prompt}}
        pos = ["5", 0]
    g["6"] = {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": pos}}
    g["7"] = {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}}
    g["8"] = {"class_type": "KSampler", "inputs": {"seed": seed, "steps": steps, "cfg": 1.0, "sampler_name": "euler", "scheduler": scheduler,
                                                   "denoise": 1.0, "model": ["4", 0], "positive": pos, "negative": ["6", 0], "latent_image": ["7", 0]}}
    g["9"] = {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}}
    g["10"] = {"class_type": "SaveImage", "inputs": {"filename_prefix": "throme-art", "images": ["9", 0]}}
    return g


def call(path, body=None):
    req = urllib.request.Request(COMFY + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def run(g):
    try:
        pid = json.loads(call("/prompt", {"prompt": g, "client_id": str(uuid.uuid4())}))["prompt_id"]
    except urllib.error.HTTPError as e:
        raise SystemExit(e.read().decode())
    while True:
        h = json.loads(call(f"/history/{pid}"))
        if pid in h:
            st = h[pid].get("status", {})
            if st.get("status_str") == "error":
                raise SystemExit(json.dumps(st.get("messages"), indent=1)[-3000:])
            img = h[pid]["outputs"]["10"]["images"][0]
            return call(f"/view?filename={img['filename']}&subfolder={img['subfolder']}&type=output")
        time.sleep(1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name"); ap.add_argument("prompt")
    ap.add_argument("--seeds", default="1,2,3,4")
    ap.add_argument("--lora", action="append", default=[])
    ap.add_argument("--ref")
    ap.add_argument("--size", default="1024x1024")
    ap.add_argument("--shift", type=float, default=4.0)
    ap.add_argument("--scheduler", default="beta")
    ap.add_argument("--steps", type=int, default=8)
    a = ap.parse_args()
    loras = [(l.rsplit(":", 1)[0], float(l.rsplit(":", 1)[1])) if ":" in l else (l, 1.0) for l in a.lora]
    ref = None
    if a.ref:
        p, s = (a.ref.rsplit(":", 1) if a.ref.rsplit(":", 1)[-1].replace(".", "").isdigit() else (a.ref, "1.0"))
        dest = COMFY_DIR / "input" / f"throme_{Path(p).name}"
        shutil.copy(p, dest)
        ref = (dest.name, float(s))
    size = tuple(int(x) for x in a.size.split("x"))
    out = OUT / a.name
    out.mkdir(parents=True, exist_ok=True)
    (out / "meta.json").write_text(json.dumps(vars(a), indent=1))
    for seed in [int(s) for s in a.seeds.split(",")]:
        t = time.time()
        (out / f"{seed}.png").write_bytes(run(graph(a.prompt, seed, loras, ref, size, a.shift, a.scheduler, a.steps)))
        print(f"{out / f'{seed}.png'}  {time.time() - t:.0f}s", flush=True)


if __name__ == "__main__":
    main()
