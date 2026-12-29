"""Write every print STL (../print/*.stl) from scripts/*.json, each part from its own small model.
Run after build_clamp.py:   python export_print.py [path to solidcraft-cli]"""
import glob, os, struct, subprocess, sys
CLI = sys.argv[1] if len(sys.argv) > 1 else "solidcraft-cli"        # on the PATH, or given
here = os.path.dirname(os.path.abspath(__file__))
bad = 0
for f in sorted(glob.glob(os.path.join(here, "scripts", "*.json"))):
    r = subprocess.run([CLI, "run", f, "--script-relative", "--quiet"], capture_output=True, text=True)
    ok = r.returncode == 0
    bad += not ok
    print(("ok    " if ok else "FAILED"), os.path.basename(f), "" if ok else r.stderr.strip()[-300:])

# the drilling guide is longer than the bed is wide: turn it corner to corner
g = os.path.join(here, "..", "print", "wall_drill_guide.stl"); b = bytearray(open(g, "rb").read()); q = .5 ** .5
if max(struct.unpack_from("<f", b, 84 + i * 50 + 12)[0] for i in range(struct.unpack_from("<I", b, 80)[0])) - min(struct.unpack_from("<f", b, 84 + i * 50 + 12)[0] for i in range(struct.unpack_from("<I", b, 80)[0])) > 290:
    for i in range(struct.unpack_from("<I", b, 80)[0]):
        for k in range(4):
            o = 84 + i * 50 + k * 12; x, y = struct.unpack_from("<2f", b, o); struct.pack_into("<2f", b, o, (x - y) * q, (x + y) * q)
    open(g, "wb").write(b); print("turned wall_drill_guide 45 degrees")
sys.exit(bad)
