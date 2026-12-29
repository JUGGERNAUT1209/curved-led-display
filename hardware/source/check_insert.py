"""Can the joining plates be put in? Moves a plate step by step from the hollow back into place and looks for contact.
Uses the real cross-section from build_clamp.py, drawn at 0.05 mm per dot.   python check_insert.py   (needs numpy, pillow)"""
import os, re, sys
import numpy as np
from PIL import Image, ImageDraw
Q, YA, ZA, W, HH = 20, -90, 40, 60, 80                 # dots per mm; corner and size of the drawn area
here = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(here, "build_clamp.py"), encoding="utf8").read()
ns = {"__file__": os.path.join(here, "build_clamp.py")}; exec(src.split("def sector(")[0], ns)
im = Image.new("1", (W * Q, HH * Q)); ImageDraw.Draw(im).polygon([((y - YA) * Q, (z - ZA) * Q) for y, z in ns["section"]()], fill=1); base = np.array(im)
def hit(solid, y0, y1, z0, z1):
    i = lambda v, o: int(round((v - o) * Q)); return solid[i(z0, ZA):i(z1, ZA), i(y0, YA):i(y1, YA)].any()
y1 = ns["Y_BACK"] - ns["FL"] - .1; y0 = y1 - ns["SPL_T"]; fz = ns["FZ"]
peg = eval(re.search(r'for x in SPL_PEG: ycyl\(S, 3\.1, .*?, (Y_BACK - [\d.]+), "join"\)', src).group(1), ns)
holed = base.copy(); i = lambda v, o: int(round((v - o) * Q)); holed[i(fz - 1.75, ZA):i(fz + 1.75, ZA), i(ns["Y_BACK"] - 5, YA):] = False      # the peg's hole in the edge
def touch(d, dz):                                      # plate moved d away from the edge and dz sideways
    return hit(base, y0 + d, y1 + d, fz - 7.8 + dz, fz + 7.8 + dz) or hit(holed if abs(dz) < .1 else base, y1 + d, peg + d, fz - 1.55 + dz, fz + 1.55 + dz)
ways = []
for k in range(0, 80):
    d = -k * .05
    path = [(d, -35 + j * .25) for j in range(141)] + [(d * (1 - j / 40), 0) for j in range(41)]
    if not any(touch(*p) for p in path): ways.append(-d)
print(f"plate {ns['SPL_T']} mm, pegs {peg - y1:.2f} mm:", f"goes in, {max(ways) - min(ways):.2f} mm to spare" if ways else "DOES NOT GO IN")
sys.exit(not ways)
