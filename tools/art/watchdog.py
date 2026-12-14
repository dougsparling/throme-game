"""Keep ComfyUI healthy while make.py runs, for long unattended batches.

  watchdog.py [--comfy DIR]      (DIR defaults to ~/Programming/diffusion/ComfyUI)

Every 30 seconds, while a make.py is running, it restarts ComfyUI (kills
whatever listens on port 8188 and starts DIR/go.sh) when:
  - it has not answered for 3 minutes (crashed or hung),
  - one render has been running for over 15 minutes (the longest normal one is
    about 8), or
  - swap use is over 16 GB and has grown 3 GB since the last restart (its
    memory has grown; macOS is slow to shrink swap after, so growth is the sign).
At most once every 10 minutes. make.py waits for ComfyUI to come back and
renders again whatever was lost. Logs to art/raw/watchdog.log; exits when make.py does.
"""
import argparse, json, os, re, signal, subprocess, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOG = ROOT / "art" / "raw" / "watchdog.log"
URL = "http://127.0.0.1:8188"
UNREACHABLE, STUCK, SWAP_GB, GAP = 180, 15 * 60, 16, 10 * 60


def log(msg):
    with open(LOG, "a") as f:
        f.write(time.strftime("%H:%M:%S ") + msg + "\n")


def running_prompt():
    """The id of the prompt ComfyUI is working on ('' if idle), or None if it does not answer."""
    try:
        with urllib.request.urlopen(URL + "/queue", timeout=20) as r:
            q = json.load(r)
        return q["queue_running"][0][1] if q["queue_running"] else ""
    except Exception:
        return None


def swap_gb():
    out = subprocess.run(["sysctl", "vm.swapusage"], capture_output=True, text=True).stdout
    m = re.search(r"used = ([\d.]+)M", out)
    return float(m.group(1)) / 1024 if m else 0


def batch_running():
    return subprocess.run(["pgrep", "-f", "tools/art/make.py"], capture_output=True).returncode == 0


def restart(comfy, why):
    log(f"restarting ComfyUI: {why}")
    pids = subprocess.run(["lsof", "-tiTCP:8188", "-sTCP:LISTEN"], capture_output=True, text=True).stdout.split()
    for pid in pids:
        os.kill(int(pid), signal.SIGTERM)
    for _ in range(20):
        time.sleep(1)
        if not subprocess.run(["lsof", "-tiTCP:8188", "-sTCP:LISTEN"], capture_output=True).stdout:
            break
    else:
        for pid in pids:
            try:
                os.kill(int(pid), signal.SIGKILL)
            except ProcessLookupError:
                pass
        time.sleep(2)
    out = open(ROOT / "art" / "raw" / "comfy.log", "a")
    subprocess.Popen(["/bin/zsh", "go.sh"], cwd=comfy, stdout=out, stderr=subprocess.STDOUT, start_new_session=True)
    log(f"started {comfy}/go.sh; swap {swap_gb():.1f} GB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--comfy", default=str(Path.home() / "Programming/diffusion/ComfyUI"))
    a = ap.parse_args()
    log("watching")
    last_restart = 0
    swap_at_restart = swap_gb()
    down_since = None
    prompt, prompt_since = None, time.time()
    while batch_running():
        now = time.time()
        p = running_prompt()
        why = None
        if p is None:
            down_since = down_since or now
            if now - down_since > UNREACHABLE:
                why = f"no answer for {now - down_since:.0f}s"
        else:
            down_since = None
            if p != prompt:
                prompt, prompt_since = p, now
            elif p and now - prompt_since > STUCK:
                why = f"one render running for {(now - prompt_since) / 60:.0f} minutes"
            elif swap_gb() > max(SWAP_GB, swap_at_restart + 3):
                why = f"swap at {swap_gb():.1f} GB"
        if why and now - last_restart > GAP:
            restart(a.comfy, why)
            last_restart, down_since, prompt, prompt_since = time.time(), None, None, time.time()
            swap_at_restart = swap_gb()
        time.sleep(30)
    log("make.py has finished; stopping")


if __name__ == "__main__":
    main()
