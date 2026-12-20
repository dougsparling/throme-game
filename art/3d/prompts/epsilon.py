# Shared palette builder for the red-robed Epsilon (carrier, scout, gan, redman).
import json, sys
def build(name, reds, darks, extra_pal, regions, props, skin="#6c727c", red="#9a1c1a", dark="#6e1216",
          robe_bottom=0.12, base="tools/art/chars/michael.json", extra=None):
    j = json.load(open(base))
    J = {k: v for k, v in j.items() if k not in ("palette", "regions", "props", "attack")}
    pal = {}
    for i, m in enumerate(reds):
        pal[f"robe{i}"] = {"match": m, "show": red, "z": [0.1, 1.9]}
    for i, m in enumerate(darks):
        pal[f"dark{i}"] = {"match": m, "show": dark, "z": [0.25, 1.9]}
        pal[f"boot{i}"] = {"match": m, "show": "#3a1a1a", "z": [0.0, 0.25]}
    pal["skin"] = {"show": skin}
    pal.update(extra_pal)
    J["palette"] = pal
    reg = {"skin": [[-0.1, 0.1, -0.3, -0.04, 1.5, 1.7], [0.78, 1.4, -0.3, 0.3, 1.0, 1.6], [-1.4, -0.78, -0.3, 0.3, 1.0, 1.6]]}
    reg.update(regions)
    J["regions"] = reg
    J["props"] = {"robe": {"type": "skirt", "top": 1.0, "bottom": robe_bottom, "flare": 1.4, "open": 45,
                           "material": "robe0", "stiff": 0.55}, **props}
    J["skirt"] = [0.5, 1.0]; J["skirt_material"] = [k for k in pal if k.startswith(("robe", "dark"))]; J["skirt_stiff"] = 0.6
    J["arm_radius"] = 0.3
    J.update(extra or {})
    json.dump(J, open(f"tools/art/chars/{name}.json", "w"), indent=1)
