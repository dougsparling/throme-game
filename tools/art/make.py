"""Render candidates for the hi-res art.

  make.py [JOB ...] [--candidates 4] [--max-seeds 10]

Needs ComfyUI with Krea 2 Turbo running on 127.0.0.1:8188 (see README.md).
For each job (all of jobs.JOBS by default), renders seeds 1, 2, ... until it has
the wanted number of good candidates: a seed is good when the render splits
into exactly the number of figures asked for. Works round-robin, so every job
gets its first candidate before any gets its second.

Writes, for each asset a job makes:
  art/candidates/<asset>/<n>.png   the hi-res sheet, ready for assets/hd/
  art/review/<asset>.png           the old sheet and every candidate, to compare
and keeps the renders in art/raw/<job>/<seed>-<prompt hash>.png (not committed).
"""
import argparse, hashlib, json, sys, time, urllib.error, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from jobs import JOBS, LORA
from render import graph, run
import sprites

ROOT = Path(__file__).resolve().parents[2]
REACH = 5  # pixels further forward an attack pose must reach than its plain one
RAW, CAND, REVIEW = ROOT / "art" / "raw", ROOT / "art" / "candidates", ROOT / "art" / "review"


def patiently(fn):
    """fn(), and if ComfyUI goes away (restarted, or out of memory), wait for it
    to come back and try again: the render it was doing is lost with it."""
    while True:
        try:
            return fn()
        except (urllib.error.URLError, ConnectionError, TimeoutError) as e:
            print(f"  ComfyUI unreachable ({e}); waiting for it", flush=True)
            while True:
                time.sleep(15)
                try:
                    urllib.request.urlopen("http://127.0.0.1:8188/system_stats", timeout=5)
                    break
                except (urllib.error.URLError, ConnectionError, TimeoutError):
                    pass


def render(job, name, seed):
    # keyed on the prompt and size too, so a changed job never reuses an old render
    key = hashlib.sha1(f"{job['prompt']}|{job['size']}".encode()).hexdigest()[:8]
    out = RAW / name / f"{seed}-{key}.png"
    if not out.exists():
        out.parent.mkdir(parents=True, exist_ok=True)
        t = time.time()
        out.write_bytes(patiently(lambda: run(graph(job["prompt"], seed, [LORA], None, job["size"], 4.0, "beta", 8))))
        # let ComfyUI drop its models and caches after each render: left alone over
        # hours of big renders its memory grows into swap (reloading costs seconds)
        try:
            urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8188/free", data=b'{"unload_models": true, "free_memory": true}',
                                                          headers={"Content-Type": "application/json"}), timeout=10)
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            pass
        print(f"  rendered {name} seed {seed} in {time.time() - t:.0f}s", flush=True)
    return out


def attempt(name, seed, path=None):
    """The candidate sheets from one seed (or an existing render), or None if it did not come out right."""
    job = JOBS[name]
    figs = sprites.figures(path or render(job, name, seed), job["rows"], tails=job["anchor"] == "bottom")
    if len(figs) != job["count"]:
        print(f"  {name} seed {seed}: {len(figs)} figures, wanted {job['count']}", flush=True)
        return None
    if job["attack"]:
        # figures 0-4 are the five poses, 5-9 the same attacking. The model puts
        # the attack on the middle of a row and drifts back to the plain pose at
        # its ends, so: the three walking attacks must reach further forward than
        # their plain poses; a standing attack without it is replaced by the
        # walk's passing attack (feet nearly together), and a jumping one by the
        # plain jump.
        missing = [i for i in range(5) if sprites.reach(figs[5 + i]) - sprites.reach(figs[i]) < job.get("reach", REACH)]
        if any(i in missing for i in (1, 2, 3)):
            print(f"  {name} seed {seed}: attack missing in walking poses {missing}", flush=True)
            return None
        figs = list(figs)
        if 0 in missing:
            figs[5] = figs[7]
        if 4 in missing:
            figs[9] = figs[4]
        if missing:
            print(f"  {name} seed {seed}: stood in for attack poses {missing}", flush=True)
    sheets = {}
    for asset, idx in job["outputs"].items():
        img, s = sprites.assemble([figs[i] for i in idx], job["frames"][asset], job["anchor"])
        if job.get("dim_lamp"):
            img = sprites.dim_lamp(img, job["frames"][asset][0])
        if job.get("dim_thrusters"):
            img = sprites.dim_thrusters(img, job["frames"][asset][0])
        sheets[asset] = img
        if s < 1:
            print(f"  {asset} seed {seed}: scaled by {s:.2f} to fit", flush=True)
    return sheets


def review(asset):
    """The old sheet (drawn at 2x) above each candidate, at 3x, numbered."""
    paths = sorted((CAND / asset).glob("*.png"), key=lambda p: int(p.stem))
    old = Image.open(ROOT / "assets" / f"{asset}.png").convert("RGBA")
    rows = [("old", old.resize((old.width * 2, old.height * 2), Image.NEAREST))]
    rows += [(p.stem, Image.open(p).convert("RGBA")) for p in paths]
    S, pad = 3, 24
    W = max(r.width for _, r in rows) * S + 2 * pad
    H = sum(r.height * S + pad for _, r in rows) + pad
    canvas = Image.new("RGBA", (W, H), (150, 152, 160, 255))
    d, y = ImageDraw.Draw(canvas), pad
    for label, r in rows:
        d.text((4, y), label, fill=(0, 0, 0, 255))
        big = r.resize((r.width * S, r.height * S), Image.NEAREST)
        canvas.alpha_composite(big, (pad, y))
        y += big.height + pad
    REVIEW.mkdir(parents=True, exist_ok=True)
    canvas.save(REVIEW / f"{asset}.png")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("jobs", nargs="*")
    ap.add_argument("--candidates", type=int, default=4)
    ap.add_argument("--max-seeds", type=int, default=14)
    ap.add_argument("--reassemble", action="store_true",
                    help="rebuild the candidates from the renders already made (after a change to sprites.py), rendering nothing")
    a = ap.parse_args()
    names = a.jobs or list(JOBS)
    state_file = ROOT / "art" / "raw" / "state.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    if a.reassemble:
        for name in names:
            if name not in state:
                continue
            for asset in JOBS[name]["outputs"]:
                for old in (CAND / asset).glob("*.png"):
                    old.unlink()
            made = 0
            # every render the job has, whatever prompt made it, oldest seed first
            renders = sorted((RAW / name).glob("*-*.png"), key=lambda p: (int(p.stem.split("-")[0]), p.stat().st_mtime))
            for path in renders:
                seed = int(path.stem.split("-")[0])
                sheets = attempt(name, seed, path)
                if sheets and made < a.candidates:
                    made += 1
                    for asset, img in sheets.items():
                        (CAND / asset).mkdir(parents=True, exist_ok=True)
                        img.save(CAND / asset / f"{made}.png")
                        review(asset)
                    print(f"{name}: candidate {made} from {path.name}", flush=True)
            state[name]["made"] = made
        state_file.write_text(json.dumps(state, indent=1))
        return
    for k in range(1, a.candidates + 1):
        for name in names:
            st = state.setdefault(name, {"next_seed": 1, "made": 0})
            while st["made"] < k and st["next_seed"] <= a.max_seeds:
                seed = st["next_seed"]; st["next_seed"] += 1
                sheets = attempt(name, seed)
                if sheets:
                    st["made"] += 1
                    for asset, img in sheets.items():
                        (CAND / asset).mkdir(parents=True, exist_ok=True)
                        img.save(CAND / asset / f"{st['made']}.png")
                        review(asset)
                    print(f"{name}: candidate {st['made']} from seed {seed}", flush=True)
                state_file.parent.mkdir(parents=True, exist_ok=True)
                state_file.write_text(json.dumps(state, indent=1))


if __name__ == "__main__":
    main()
