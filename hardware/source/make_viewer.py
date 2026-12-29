"""Build the 3D model for viewer/assembly.html (viewer/assembly_model.js). The model is split into groups that build side by side.
Run after build_clamp.py:   python make_viewer.py [path to solidcraft-cli]"""
import base64, json, os, struct, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
CLI = sys.argv[1] if len(sys.argv) > 1 else "solidcraft-cli"
here = os.path.dirname(os.path.abspath(__file__)); tmp = tempfile.mkdtemp()
full = json.load(open(os.path.join(here, "clamp.json")))["commands"]
blocks = {t: x["params"]["target"] for x in full if x["command"] == "solid.combine" for t in x["params"]["tools"]}   # helper bodies
def owner(x):
    p = x["params"]
    b = p.get("target") or p.get("body_name") or (p.get("targets") or p.get("bodies") or p.get("features") or [""])[0]
    b = blocks.get(b, b)
    if b.startswith("Slot"): b = "Pegboard L"
    return b if b.startswith("Base") else "boards" if b.startswith("Pegboard") else "lights" if b.startswith(("LED", "Strip")) else "rest"
groups, pend = {}, []
for x in full:
    if x["command"].startswith("sketch."): pend.append(x); continue
    if x["command"] == "appearance.assign":                     # share the colours out to the groups
        by = {}
        for b in x["params"]["bodies"]: by.setdefault(owner({"params": {"body_name": b}}), []).append(b)
        for g, bs in by.items(): groups[g].append({"command": x["command"], "params": {**x["params"], "bodies": bs}})
    else: groups.setdefault(owner(x), []).extend(pend + [x])
    pend = []
def build(g):
    f = os.path.join(tmp, g.replace(" ", "_")); json.dump({"commands": groups[g]}, open(f + ".json", "w"))
    r = subprocess.run([CLI, "run", f + ".json", "--out", f + ".glb", "--quiet", "--validation", "off"], capture_output=True, text=True)
    if r.returncode: sys.exit(f"{g}: {r.stderr[-400:]}")
    b = open(f + ".glb", "rb").read(); n = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:28 + n + struct.unpack("<I", b[20 + n:24 + n])[0]]
with ThreadPoolExecutor(5) as ex: made = list(ex.map(build, groups))
out = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "materials": [], "accessors": [], "bufferViews": [], "buffers": [{}]}
blob = b""
for g, data in made:
    o = {k: len(out[k]) for k in ("nodes", "meshes", "materials", "accessors", "bufferViews")}
    for v in g["bufferViews"]: out["bufferViews"].append({**v, "buffer": 0, "byteOffset": v.get("byteOffset", 0) + len(blob)})
    for a in g["accessors"]: out["accessors"].append({**a, "bufferView": a["bufferView"] + o["bufferViews"]})
    out["materials"] += g.get("materials", [])
    for m in g["meshes"]:
        for p in m["primitives"]:
            p["attributes"] = {k: v + o["accessors"] for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] += o["accessors"]
            if "material" in p: p["material"] += o["materials"]
        out["meshes"].append(m)
    for nd in g["nodes"]:
        if "mesh" in nd: nd["mesh"] += o["meshes"]
        if "children" in nd: nd["children"] = [c + o["nodes"] for c in nd["children"]]
        out["nodes"].append(nd)
    out["scenes"][0]["nodes"] += [c + o["nodes"] for c in g["scenes"][0]["nodes"]]
    blob += data + b"\0" * (-len(data) % 4)
if not out["materials"]: del out["materials"]
out["buffers"][0] = {"byteLength": len(blob), "uri": "data:application/octet-stream;base64," + base64.b64encode(blob).decode()}
dst = os.path.join(here, "..", "..", "viewer", "assembly_model.js"); open(dst, "w").write("window.ASSEMBLY_MODEL=" + json.dumps(out, separators=(",", ":")) + ";\n")
print("viewer/assembly_model.js", round(os.path.getsize(dst) / 1e6, 1), "MB;", {g: len(m[0]["meshes"]) for g, m in zip(groups, made)})
