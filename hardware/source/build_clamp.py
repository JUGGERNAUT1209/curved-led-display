"""Generate the curved 16 x 9 LED display, version 2: clamp-on diffuser, strips held without glue,
and wiring room at both ends.

X = along the display, Z = up, Y = depth. The FRONT faces -Y, the arc's axis is the X axis.
Everything long is one cross-section pushed along X and printed standing on end, so nothing needs supports.

  BASE      3 sections. Thin shell, 9 channels the LED strips press into (clips on both edges hold them down),
            8 walls between the rows, and a flank with a shoulder that the clamps hook behind.
  RIBS      17, snap in between the columns
  DIFFUSER  3 white panels. Printed as a tighter omega; spring open, they grip the base.
  COVERS    2 end covers over the wiring bays. They slide on and also hold the panel ends.
  SPLICES   4 plates that join the sections; 2 BRACKETS hang it on a SKADIS pegboard.
  SPACERS   optional rings for screws that are too long.
  16 screws hold it together from behind; 12 more go through the diffuser's legs, from above and below. Any M3 screw works: machine or self-tapping, any head, 10 or 12 mm long
  (8 mm too, except in the brackets; 16 mm with one spacer). Every hole has a pocket for a normal M3 nut, but needs none.

Run:  python build_clamp.py                                   (writes clamp.json and scripts/*.json)
Then: solidcraft-cli run clamp.json --out ../curved_display.step   (the whole model)
      python export_print.py [path to solidcraft-cli]         (every print file)
"""
import json, math, os

# --- MEASURE AND EDIT ---------------------------------------------------------
P = 100 / 3            # LED pitch: distance over 10 LED gaps, divided by 10
STRIP_W = 10.0         # width of the LED strip. 10 suits real widths of 9.0 to 10.3 mm; print strip_gauge first
STRIP_H = 1.0          # room under the lips: strip + its tape (leave the backing paper on)
SLOT_W, SLOT_H, BOARD_T, HOLE_PITCH = 5.0, 15.0, 5.0, 40.0   # SKADIS
BAY = 46.0             # from the last pixel to the end of the base: room for the wires to turn
# --- layout -------------------------------------------------------------------
COLS, ROWS, H = 16, 9, 60.0
STEP = 2 * H / ROWS
STRIP_T = [(i - (ROWS - 1) / 2) * STEP for i in range(ROWS)]
WALL_T = [(i - ROWS / 2) * STEP for i in range(1, ROWS)]
SEAM, LIT = 3 * P, COLS / 2 * P
END = LIT + BAY
R_S, SH = 113.0, 1.2                 # strip floor, shell thickness (3 lines of 0.4)
R_TIP, WALL, RIB = 128.6, 1.2, 1.6   # tips of walls and ribs, their thickness
R_MID, SLOT = 121.0, RIB + 0.2       # ribs and walls each give way to the other up to here
CH, LIP, LIP_T, LIP_IN = STRIP_W / 2 + .3, 1.2, .8, 1.6      # channel half width; clip: side, thickness, reach over the strip
CLIP_AT, CLIP_L = 8.3, 4.0           # clips sit this far either side of each LED (one edge, then the other); length at full reach
ZB, ZR = 111.4, 109.2                # flank face; recess behind its shoulder
Y_BACK, FL, GAP = -42.0, 4.0, 10.0
PEG_Y = Y_BACK + GAP
FZ = 97.5                            # height of every screw line
R_FACE, FACE = 129.6, 0.8            # diffuser: middle of the sheet as fitted, thickness
R_REST = 95.0                        # diffuser: the same as printed. Tighter = grips harder (see TESTS.md)

# screws: any M3. Snug bore that a screw cuts its own thread in, then a pocket for an optional M3 nut
BORE, CLEAR, HEAD = 2.7, 3.4, 7.4
NUT_W, NUT_H = 5.7, 3.2              # across the flats, depth
SPL_T, BOSS = 7.0, 4.0               # joining plate; extra thickness behind the cover screws
EDGE_Y, EDGE_X = -53.5, (45, 170, 250)   # screws down through the diffuser's legs: depth, and distance from the middle

cmds, n = [], [0]
def c(cmd, **p): cmds.append({"command": cmd, "params": p})
def uid(s): n[0] += 1; return f"{s}{n[0]}"
def pt(th, t, r):
    """t mm along the tangent (up) and r mm out from the axis, at angle th from the front -> [y, z]"""
    a = math.radians(th)
    return [round(-r * math.cos(a) + t * math.sin(a), 5), round(r * math.sin(a) + t * math.cos(a), 5)]
def prism(body, pts, x0, x1, op="join", name=None):
    s = uid("Sk")
    c("sketch.create", plane={"origin": [x0, 0, 0], "x_dir": [0, 1, 0], "y_dir": [0, 0, 1]}, name=s)
    c("sketch.line", points=[[round(a, 5), round(b, 5)] for a, b in pts], closed=True); c("sketch.finish")
    p = dict(distance=x1 - x0, operation=op, sketch=s, name=name or uid("E"))
    if op == "new": p["body_name"] = body
    else: p["targets"] = [body]
    c("solid.extrude", **p)
def rect(th, t0, t1, r0, r1): return [pt(th, t0, r0), pt(th, t1, r0), pt(th, t1, r1), pt(th, t0, r1)]
def mirror(pts): return [[y, -z] for y, z in reversed(pts)]
def arc(r, a0, a1, k=48): return [pt(a0 + (a1 - a0) * i / k, 0, r) for i in range(k + 1)]
def ycyl(body, d, x, z, y0, y1, op="cut"):
    p = dict(diameter=d, height=y1 - y0, base=[x, y0, z], axis="Y", operation=op, name=uid("Y"))
    if op == "new": p["body_name"] = body
    else: p["targets"] = [body]
    c("solid.cylinder", **p)
def rprism(body, th, pts, r0, r1, op="cut"):
    """[x, t] outline at angle th, pushed outwards from r0 to r1"""
    a = math.radians(th); o = pt(th, 0, r0); s = uid("Sk")
    c("sketch.create", plane={"origin": [0, o[0], o[1]], "x_dir": [1, 0, 0], "y_dir": [0, round(math.sin(a), 8), round(math.cos(a), 8)]}, name=s)
    c("sketch.line", points=[[round(x, 5), round(t, 5)] for x, t in pts], closed=True); c("sketch.finish")
    c("solid.extrude", distance=r1 - r0, operation=op, sketch=s, name=uid("E"), targets=[body])
def tear_y(body, d, x, z, y0, y1, up):
    """Screw hole along Y with a 45 degree roof towards `up` (the build direction), so it prints cleanly."""
    ycyl(body, d, x, z, y0, y1)
    r = d / 2 + .05; k = r * math.sqrt(.5); h = r * math.sqrt(2); s = uid("Sk")
    pts = [(x, z - k), (x + up * k, z - k), (x + up * h, z), (x + up * k, z + k), (x, z + k)]
    c("sketch.create", plane={"origin": [0, y0, 0], "x_dir": [0, 0, 1], "y_dir": [1, 0, 0]}, name=s)
    c("sketch.line", points=[[round(b, 5), round(a, 5)] for a, b in pts], closed=True); c("sketch.finish")
    c("solid.extrude", distance=y1 - y0, operation="cut", sketch=s, name=uid("E"), targets=[body])

def cone_y(body, x, z, y, d=4.6):
    """Small 90 degree countersink on a face that looks towards +Y: seats countersunk heads, still leaves a rim for flat ones."""
    s = uid("Sk"); h = (d - CLEAR) / 2
    c("sketch.create", plane={"origin": [x, y, z], "x_dir": [1, 0, 0], "y_dir": [0, 1, 0]}, name=s)
    c("sketch.line", points=[[0, .5], [d / 2 + .5, .5], [CLEAR / 2 - .2, -h - .2], [0, -h - .2]], closed=True); c("sketch.finish")
    c("solid.revolve", sketch=s, axis={"origin": [x, y, z], "dir": [0, 1, 0]}, angle=360, operation="cut", targets=[body], name=uid("R"))
def nut_y(body, x, z, y, bridge):
    """Nut pocket opening at height y towards -Y. bridge: two thin steps so its roof prints cleanly when that face is on the bed."""
    s = uid("Sk"); q = NUT_W / math.sqrt(3)
    c("sketch.create", plane={"origin": [0, y - 2, 0], "x_dir": [0, 0, 1], "y_dir": [1, 0, 0]}, name=s)
    c("sketch.line", points=[[round(z + q * math.sin(math.radians(60 * i + 30)), 5), round(x + q * math.cos(math.radians(60 * i + 30)), 5)] for i in range(6)], closed=True); c("sketch.finish")
    c("solid.extrude", distance=2 + NUT_H, operation="cut", sketch=s, name=uid("E"), targets=[body])
    if bridge:
        for w, l, k in ((NUT_W - .1, BORE, .25), (BORE, BORE, .5)):
            c("solid.box", length=w, width=k + .5, height=l, center=[x, y + NUT_H + k - (k + .5) / 2, z], operation="cut", name=uid("B"), targets=[body])

def along(body, x, p, d, pts, L, op="cut"):
    """[x, s] outline on the plane through p = (y, z) square to d = (y, z), pushed L mm along d. s runs sideways to d."""
    s = uid("Sk")
    c("sketch.create", plane={"origin": [x, round(p[0], 5), round(p[1], 5)], "x_dir": [1, 0, 0], "y_dir": [0, round(d[1], 8), round(-d[0], 8)]}, name=s)
    c("sketch.line", points=[[round(a, 5), round(b, 5)] for a, b in pts], closed=True); c("sketch.finish")
    c("solid.extrude", distance=L, operation=op, sketch=s, name=uid("E"), targets=[body])
def ring(d, k=24): return [(d / 2 * math.cos(2 * math.pi * i / k), d / 2 * math.sin(2 * math.pi * i / k)) for i in range(k)]
def edge_block(B, x, sz, up):
    """Solid block behind the base's edge for a diffuser screw, with a 45 degree underside, and the bore down through it."""
    pts = [[-62.5, 110], [-56.5, 99], [-49.5, 99], [-49.5, 107], [-51, 110]]
    a, b = sorted((x - up * (5 + 17), x + up * 5))
    N = uid("Block"); prism(N, pts if sz > 0 else mirror(pts), a, b, "new")
    n = (.690, .724)                                              # across the slope, in y and z
    x0 = x - up * (5 + 17); tri = [(x0 - up, -1), (x0 - up, 30), (x0 + up * 28.5, 30), (x0 - up * 2.5, -1)]
    k = (-62.5, 110 * sz); d = (n[0], n[1] * sz)                    # s then runs from the corner of the edge down into the block
    along(N, 0, (k[0] - 20 * d[0], k[1] - 20 * d[1]), d, [(u, v * sz) for u, v in tri], 40)
    c("solid.combine", target=B, tools=[N], operation="join", name=uid("J"))
    along(B, x, (EDGE_Y, sz * 112), (0, -sz), ring(BORE), 14)

# ---- the base's cross-section, one outline ------------------------------------
KNEE = R_S / math.cos(math.radians(STEP / 2))                  # where two flat strip floors meet
def section():
    foot = lambda t: KNEE - abs(t) * math.tan(math.radians(STEP / 2))
    out = []
    for i, th in enumerate(STRIP_T):
        o, top, under = CH + LIP, R_S + STRIP_H + LIP_T, R_S + STRIP_H
        out += [pt(th, t, r) for t, r in [(-o, R_S), (-o, top), (-CH + LIP_IN, top), (-CH + LIP_IN, under), (-CH, under), (-CH, R_S),
                                          (CH, R_S), (CH, under), (CH - LIP_IN, under), (CH - LIP_IN, top), (o, top), (o, R_S)]]
        if i < ROWS - 1:
            w = WALL_T[i]; out += [pt(w, t, r) for t, r in [(-WALL / 2, foot(WALL / 2)), (-WALL / 2, R_TIP), (WALL / 2, R_TIP), (WALL / 2, foot(WALL / 2))]]
    side = [pt(H, -.6, foot(.6)), pt(H, -.6, R_TIP - .1),                       # fin, front face
            [-62.9, ZB],                                                        # front corner, eased
            [-49.6, ZB], [-50.2, ZR], [Y_BACK, ZR],                             # shoulder the clamps hook behind
            [Y_BACK, 88], [Y_BACK - FL, 88], [Y_BACK - FL, 106.6], [-52.6, 106.6], [-55, 109.0]]
    b = 1.6                                                                   # fin, back face
    r109 = (109.0 - b * math.cos(math.radians(H))) / math.sin(math.radians(H))
    side += [pt(H, b, r109), pt(H, b, R_S)]
    k_in = (R_S - SH) / math.cos(math.radians(STEP / 2))
    inner = [pt(w, 0, k_in) for w in reversed([-H] + WALL_T + [H])]
    return mirror(side) + out + side + [pt(H, .3, k_in)] + inner[1:-1] + [pt(-H, -.3, k_in)]
def sector(r0, r1, a, k=40): return arc(r1, -a, a, k) + arc(r0, a, -a, k)

def clips(B, th, x0, x1):
    """Cut the two lips along a channel into short clips, staggered so a strip can be pressed in from the front.
    One comb-shaped cut per row; 45 degree flanks, so every clip prints without support."""
    a, b = CH - LIP_IN - .6, CH + .02; d = b - (CH - LIP_IN)
    def side(s, off):
        edge = [(x0 - 1, s * b)]
        for k in range(-1, COLS + 1):
            x = -LIT + (k + .5) * P + off
            if x - 6 < x0 or x + 6 > x1: continue
            edge += [(x - CLIP_L / 2 - d, s * b), (x - CLIP_L / 2, s * (b - d)), (x + CLIP_L / 2, s * (b - d)), (x + CLIP_L / 2 + d, s * b)]
        return edge + [(x1 + 1, s * b)]
    rprism(B, th, side(-1, -CLIP_AT) + side(1, CLIP_AT)[::-1], R_S + STRIP_H - .01, R_S + STRIP_H + LIP_T + 1)

secs = {"Base L": (-END, -SEAM), "Base M": (-SEAM, SEAM), "Base R": (SEAM, END)}
SPL_SCREW, SPL_PEG, BRK = (88, 112), (72, 128), 140
COVER_X = END - 8
def base(B, x0, x1):
    outer = -1 if x0 < -SEAM - 1 else 1 if x1 > SEAM + 1 else 0
    up = -1 if outer < 0 else 1                                   # build direction
    prism(B, section(), x0, x1, "new")
    for k in range(COLS + 1):                                     # slots for the ribs, and pockets for their snap ends
        x = -LIT + k * P
        if x < x0 - 1e-6 or x > x1 + 1e-6: continue
        prism(B, sector(R_MID, R_TIP + 2, 56), x - SLOT / 2, x + SLOT / 2, "cut")
        for s in (1, -1): prism(B, rect(s * H, *sorted((s * -1.5, s * 2.5)), 117.2, 121.2), x - SLOT / 2, x + SLOT / 2, "cut")
    for th in STRIP_T: clips(B, th, x0, x1)
    for e in (x0, x1):                                            # wider mouths where a strip crosses a joint
        if abs(abs(e) - SEAM) < 1e-6:
            for th in STRIP_T: prism(B, rect(th, -CH - .35, CH + .35, R_S + .25, R_S + STRIP_H + .3), e - 1.5, e + 1.5, "cut")
    if outer:
        def cut(pts, a, b): prism(B, pts, *sorted((outer * a, outer * b)), "cut")
        for th in STRIP_T: cut(rect(th, -CH - LIP - .4, CH + LIP + .4, R_S + .3, R_S + 4), LIT - 4.5, LIT + 3.5)   # no lips over the solder pads
        edge = [pt(w, 0, (R_S + .3) / math.cos(math.radians(STEP / 2))) for w in WALL_T]
        cut([pt(-H, .9, KNEE + .3)] + edge + [pt(H, -.9, KNEE + .3), pt(H, -.9, R_TIP + 3)] + arc(R_TIP + 4, H - 1, 1 - H) + [pt(-H, .9, R_TIP + 3)], LIT + 3, END + 1)   # wiring bay
        for th in STRIP_T:                                        # strips cannot slide out over these
            prism(B, rect(th, -2.5, 2.5, R_S - .5, R_S + .9), *sorted((outer * (LIT + 1.4), outer * (LIT + 2.9))))
        for th in (STRIP_T[1], STRIP_T[4], STRIP_T[7]):           # wire openings to the back, pointed so they print cleanly
            a, b = outer * (LIT + 6), outer * (LIT + 22)
            rprism(B, th, [(a, 0), (a + outer * 4, -6), (b - outer * 7, -6), (b, 0), (b - outer * 7, 6), (a + outer * 4, 6)], R_S - 4, R_S + 3)
        for th in (WALL_T[0], WALL_T[2], WALL_T[5], WALL_T[7]):   # cable-tie slots either side of the power wires
            for x in (LIT + 25, LIT + 37): rprism(B, th, [(outer * x, -1.8), (outer * (x + 1.8), -1.8), (outer * (x + 1.8), 1.8), (outer * x, 1.8)][::outer], R_S - 4, R_S + 3)
        for z in (FZ, -FZ):                                       # cover screws: a thicker spot, a bore and a nut pocket
            y = Y_BACK - FL; s = uid("Sk"); a, b, e = (outer * v for v in (COVER_X - 7 - BOSS, COVER_X - 7, END))
            c("sketch.create", plane={"origin": [0, 0, z - 6], "x_dir": [1, 0, 0], "y_dir": [0, 1, 0]}, name=s)
            c("sketch.line", points=[[a, y + .5], [a, y], [b, y - BOSS], [e, y - BOSS], [e, y + .5]], closed=True); c("sketch.finish")
            c("solid.extrude", distance=12, operation="join", sketch=s, name=uid("E"), targets=[B])
            tear_y(B, BORE, outer * COVER_X, z, y - BOSS - 1, Y_BACK + 1, up)
            nut_y(B, outer * COVER_X, z, y - BOSS, False)
    for sx in (1, -1):
        for x in SPL_SCREW + SPL_PEG + (BRK,):
            if x0 < sx * x < x1:
                for z in (FZ, -FZ):
                    tear_y(B, CLEAR, sx * x, z, Y_BACK - FL - 1, Y_BACK + 1, up)
                    if x in SPL_SCREW: cone_y(B, sx * x, z, Y_BACK)
    for sx in (1, -1):
        for x in EDGE_X:
            if x0 < sx * x - 25 and sx * x + 25 < x1:
                for sz in (1, -1): edge_block(B, sx * x, sz, up)
for B, (x0, x1) in secs.items(): base(B, x0, x1)

# ---- ribs ----------------------------------------------------------------------
def rib_outline():
    """One comb. Feet stand on the base between the rows; slots drop over the walls; both ends snap into the fins."""
    edge = [pt(-H, .8, 116.0)]
    for i, th in enumerate(STRIP_T):
        q, lift = CH + LIP + .5, R_S + 2.6
        a = [pt(th, -q, R_S + .15), pt(th, -q, lift), pt(th, q, lift), pt(th, q, R_S + .15)]
        if i == 0: a = a[2:]; edge = [pt(-H, .8, 116.0), pt(th, -q, 116.0)]
        if i == ROWS - 1: a = a[:2] + [pt(th, q, 116.0)]
        edge += a
        if i < ROWS - 1:
            w, k, f = WALL_T[i], WALL / 2 + .15, KNEE + .12
            edge += [pt(w, t, r) for t, r in [(-k, f), (-k, R_MID + .1), (k, R_MID + .1), (k, f)]]
    snap = [pt(H, t, r) for t, r in [(-.8, 116.0), (-.8, 117.9), (.1, 119.6), (.1, 120.3), (-.95, 121.35), (-.95, 125)]]
    return edge[1:] + snap + arc(R_TIP, H - .55, .55 - H, 60) + mirror(snap)
prism("Rib", rib_outline(), -LIT - RIB / 2, -LIT + RIB / 2, "new")
c("solid.pattern.rectangular", bodies=["Rib"], dir1=[1, 0, 0], count1=COLS + 1, spacing1=P, name="Ribs")

# ---- diffuser panels -------------------------------------------------------------
def panel(rest):
    """rest = R_FACE gives the fitted shape; a smaller radius the shape to print (same length round the face, same corners)."""
    leg = [[-62.95, 113.6], [-44.3, 113.6], [-44.3, 112.4], [-46.4, 111.6], [-48.3, 109.7], [-49.9, 109.7], [-49.4, 111.6]]
    a = math.radians(H); h = H * R_FACE / rest; ah = 58.6 * R_FACE / rest
    def move(y, z):                                              # into the frame at the face's edge, and out again at the printed angle
        t, r = y * math.sin(a) + z * math.cos(a), -y * math.cos(a) + z * math.sin(a)
        return pt(h, t, r - R_FACE + rest)
    top = [move(*q) for q in leg]; inner = [move(-math.sqrt(129.2 ** 2 - 111.6 ** 2) + .15, 111.6)]
    k = 90
    return arc(rest + FACE / 2, -ah, ah, k) + top + inner + arc(rest - FACE / 2, ah, -ah, k) + mirror(top + inner)
def leg_holes(D, rest, xs):
    """Clearance holes through both legs, square to them, in the fitted or the as-printed shape."""
    a = math.radians(H); h = H * R_FACE / rest
    def move(y, z):
        t, r = y * math.sin(a) + z * math.cos(a), -y * math.cos(a) + z * math.sin(a); return pt(h, t, r - R_FACE + rest)
    p, q = move(EDGE_Y, 115), move(EDGE_Y, 110.8); L = math.dist(p, q); d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
    for x in xs:
        for sz in (1, -1): along(D, x, (p[0], p[1] * sz), (d[0], d[1] * sz), ring(CLEAR + .2), L)
D_END = LIT + 5.3                                                 # panels end under the covers
panels = {"Diffuser L": (-D_END, -SEAM - .1), "Diffuser M": (-SEAM + .1, SEAM - .1), "Diffuser R": (SEAM + .1, D_END)}
for D, (x0, x1) in panels.items(): 
    prism(D, panel(R_FACE), x0, x1, "new")
    leg_holes(D, R_FACE, [s * x for s in (1, -1) for x in EDGE_X if x0 < s * x < x1])

# ---- end covers ----------------------------------------------------------------------
def cover(C, s):
    X = lambda a, b: sorted((s * a, s * b))
    z1, r1 = 115.4, 131.4
    lim = math.degrees(math.asin(z1 / r1))
    prism(C, [[-39, -z1]] + arc(r1, -lim, lim, 60) + [[-39, z1]], *X(LIT + 1.4, END + 3.3), "new")
    half = [[-math.sqrt(129.4 ** 2 - 111.7 ** 2), 111.7], [-49.3, 111.7], [-49.8, 109.8], [-47.4, 109.8], [-45.5, 111.7], [-30, 111.7]]
    lim2 = math.degrees(math.asin(111.7 / 129.4))
    prism(C, mirror(half) + arc(129.4, -lim2, lim2, 60)[1:-1] + half, *X(LIT, END + .3), "cut")          # room for the base
    z3 = 113.9; lim3 = math.degrees(math.asin(z3 / 130.4))
    prism(C, [[-30, -z3]] + arc(130.4, -lim3, lim3, 60) + [[-30, z3]], *X(LIT, D_END + .4), "cut")            # lip over the panel's end
    for z in (1, -1): prism(C, [[-44.3, z * 108], [-30, z * 108], [-30, z * 120], [-44.3, z * 120]][::z], *X(LIT, END + .3), "cut")
    for z in (1, -1):
        prism(C, [[-41.7, z * 90.5], [-39.3, z * 90.5], [-39.3, z * 104.5], [-41.7, z * 104.5]][::z], *X(END - 14, END + 1.5))      # screw tab
        tear_y(C, CLEAR, s * COVER_X, z * FZ, -43, -38, -s); cone_y(C, s * COVER_X, z * FZ, -39.3)
cover("Cover L", -1); cover("Cover R", 1)

# ---- splices and brackets --------------------------------------------------------------
splices = []
for sx in (1, -1):
    for sz in (1, -1):
        S = f"Splice {len(splices) + 1}"; splices.append(S)
        c("solid.box", length=88, width=SPL_T, height=15.6, center=[sx * 106, Y_BACK - FL - .1 - SPL_T / 2, sz * FZ], operation="new", name=uid("B"), body_name=S)
        for x in SPL_PEG: ycyl(S, 3.1, sx * x, sz * FZ, Y_BACK - FL - 1.5, Y_BACK - 2.4, "join")   # short pegs: longer ones do not fit through the gap (check_insert.py)
        for x in SPL_SCREW + (BRK,): 
            ycyl(S, BORE, sx * x, sz * FZ, Y_BACK - FL - SPL_T - 2, Y_BACK - FL + 1)
            nut_y(S, sx * x, sz * FZ, Y_BACK - FL - .1 - SPL_T, True)
TAB, ARM_H, LEG_H, LEG_T = SLOT_W - .6, 5.0, 11.0, 3.0
HOOK_Z = (82.5, -77.5)
for i, x0 in enumerate((-145, 135)):
    K = f"Bracket {i + 1}"
    prism(K, [[PEG_Y, 107], [Y_BACK, 107], [Y_BACK, 88], [-52, 80], [-52, -80], [Y_BACK, -88], [Y_BACK, -107], [PEG_Y, -107]], x0, x0 + 10, "new")
    back = PEG_Y + BOARD_T + .6
    for z in HOOK_Z:
        prism(K, [[PEG_Y - 1, z], [back + LEG_T, z], [back + LEG_T, z - LEG_H], [back, z - LEG_H], [back, z - ARM_H], [PEG_Y - 1, z - ARM_H]], x0, x0 + TAB)
    for z in (FZ, -FZ):
        ycyl(K, HEAD, x0 + 5, z, Y_BACK + 2.2, PEG_Y + 1)
        tear_y(K, CLEAR, x0 + 5, z, Y_BACK - 1, Y_BACK + 3, 1); cone_y(K, x0 + 5, z, Y_BACK + 2.2)

# ---- wall brackets, instead of the pegboard ones ------------------------------------------
WALL_Y, WB_W, WB_T, KEY_Z = Y_BACK + 14, 26.0, 4.0, 62.0        # wall face, width, plate thickness, height of the wall screws
def wall_bracket(W, xm):
    """Bolts to the same two points as a pegboard bracket. A keyhole with a sideways slot drops over one wall screw."""
    a, b = xm - WB_W / 2, xm + WB_W / 2; f = WALL_Y - WB_T
    prism(W, [[WALL_Y, 107], [Y_BACK, 107], [Y_BACK, 89], [f, 81], [f, -81], [Y_BACK, -89], [Y_BACK, -107], [WALL_Y, -107]], a, b, "new")
    for x0 in (a, b - 3): prism(W, [[f + 1, 84], [f - 5, 84], [f - 5, -84], [f + 1, -84]], x0, x0 + 3)          # stiffening edges
    ycyl(W, 10.5, xm, KEY_Z - 14, f - 1, WALL_Y + 1)                                                          # the head goes in here
    for w, h, z in ((5.4, 14, KEY_Z - 7), (13.4, 5.4, KEY_Z)):                                                # then up, with 4 mm of play either way
        c("solid.box", length=w, width=WB_T + 2, height=h, center=[xm, WALL_Y - WB_T / 2, z], operation="cut", name=uid("B"), targets=[W])
    for z in (FZ, -FZ):
        ycyl(W, CLEAR, xm, z, Y_BACK - 1, WALL_Y + 1); ycyl(W, HEAD, xm, z, Y_BACK + 2.2, WALL_Y + 1)
        for w, l, k in ((HEAD - .1, CLEAR, .25), (CLEAR, CLEAR, .5)):                                           # two thin steps, so the hole's roof prints cleanly
            c("solid.box", length=w, width=k + .5, height=l, center=[xm, Y_BACK + 2.2 - k + (k + .5) / 2, z], operation="cut", name=uid("B"), targets=[W])
for i, xm in enumerate((-BRK, BRK)): wall_bracket(f"Wall bracket {i + 1}", xm)
def drill_guide(G):
    """A bar with the two wall holes in the right places: 280 mm apart. Hold it level, mark through the holes."""
    c("solid.box", length=2 * BRK + 18, width=3, height=16, center=[0, 0, 0], operation="new", name=uid("B"), body_name=G)
    for x in (-BRK, BRK): ycyl(G, 4.0, x, 0, -3, 3)
c("solid.box", name="Wall", body_name="House wall", length=760, width=8, height=420, operation="new", center=[0, WALL_Y + 4, 0])
for i, x in enumerate((-BRK, BRK)):
    S = f"Wall screw {i + 1}"; ycyl(S, 4.5, x, KEY_Z, WALL_Y - WB_T - 1, WALL_Y + 7, "new"); ycyl(S, 8.5, x, KEY_Z, WALL_Y - WB_T - 3.6, WALL_Y - WB_T - .5, "join")

# ---- reference only: the 12 diffuser screws
tops = []
for sx in (1, -1):
    for x in EDGE_X:
        for sz in (1, -1):
            S = f"Diffuser screw {len(tops) + 1}"; tops.append(S)
            for d, a, b in ((2.6, 103.6, 114), (5.6, 113.65, 115.6)):
                c("solid.cylinder", diameter=d, height=b - a, base=[sx * x, EDGE_Y, a if sz > 0 else -b], axis="Z", name=uid("Z"),
                  **(dict(operation="new", body_name=S) if d < 3 else dict(operation="join", targets=[S])))
# ---- reference only: strips, LEDs, pegboards ----------------------------------------------
strips, leds = [], []
def many(b, k): return [b] + [f"{b} ({i})" for i in range(2, k + 1)]
for i, th in enumerate(STRIP_T):
    S, L = f"Strip {i + 1}", f"LED {i + 1}"
    prism(S, rect(th, -STRIP_W / 2, STRIP_W / 2, R_S + .05, R_S + .55), -LIT, LIT, "new"); strips.append(S)
    prism(L, rect(th, -2.5, 2.5, R_S + .6, R_S + 2.2), -LIT + P / 2 - 2.5, -LIT + P / 2 + 2.5, "new")
    c("solid.pattern.rectangular", bodies=[L], dir1=[1, 0, 0], count1=COLS, spacing1=P, name=uid("LP")); leds += many(L, COLS)
hx, hz = -145 + TAB / 2, HOOK_Z[0] - ARM_H + SLOT_H / 2
SX, TOP = hx + 3.5 * HOLE_PITCH, hz + 5 * HOLE_PITCH
for name, x0 in (("Pegboard L", SX - 560), ("Pegboard R", SX)):
    c("solid.box", name=name, body_name=name, length=560, width=BOARD_T, height=560, operation="new", center=[x0 + 280, PEG_Y + BOARD_T / 2, TOP - 280])
for tag, o, nx in (("A", 0, 28), ("B", HOLE_PITCH / 2, 27)):
    c("solid.box", name=f"Slot{tag}", length=SLOT_W, width=BOARD_T + 2, height=SLOT_H, operation="cut", targets=["Pegboard L", "Pegboard R"],
      center=[hx - 10 * HOLE_PITCH + o, PEG_Y + BOARD_T / 2, hz - 8 * HOLE_PITCH + o])
    c("solid.pattern.rectangular", features=[f"Slot{tag}"], dir1=[1, 0, 0], count1=nx, spacing1=HOLE_PITCH, dir2=[0, 0, 1], count2=13, spacing2=HOLE_PITCH, name=f"Slots{tag}")
for col, bodies in {"#34363b": list(secs) + splices, "#26282c": ["Cover L", "Cover R"], "#55585f": many("Rib", COLS + 1), "#e08a1e": ["Bracket 1", "Bracket 2"],
                    "#e28c20": ["Wall bracket 1", "Wall bracket 2"], "#e9e4da": ["House wall"], "#b9bec6": ["Wall screw 1", "Wall screw 2"], "#1c1c1c": strips, "#c9ced6": tops, "#fff6d8": leds, "#202022": ["Pegboard L", "Pegboard R"], "#f1f0ea": list(panels)}.items():
    c("appearance.assign", bodies=bodies, color=col)

here = os.path.dirname(os.path.abspath(__file__))
def save(name, commands): json.dump({"commands": commands}, open(os.path.join(here, name), "w"), indent=1)
if __name__ == "__main__":
    save("clamp.json", cmds); whole = len(cmds)
    os.makedirs(os.path.join(here, "scripts"), exist_ok=True)
    def part(fname, build, body, point):
        """Each print file comes from its own small model."""
        global cmds
        cmds = []; build()
        c("body.print_face", body=body, point=point)
        c("file.export", path=f"../../print/{fname}.stl", bodies=[body], lay_on_print_faces=True, quality="fine")
        save(os.path.join("scripts", fname + ".json"), cmds)
    yq = Y_BACK - 2                                                  # a point in the flange, on the bed face
    part("base_end_x2", lambda: base("Base R", *secs["Base R"]), "Base R", [SEAM, yq, 92])
    part("base_middle_x1", lambda: base("Base M", *secs["Base M"]), "Base M", [-SEAM, yq, 92])
    def slab(B, x0, x1, keep):
        base(B, x0, x1); [edge_block(B, x0 + keep - 14, sz, 1) for sz in (1, -1)]; c("solid.box", length=400, width=400, height=400, center=[x0 + keep + 200, -80, 0], operation="cut", name="Trim", targets=[B])
    part("fit_test_base", lambda: slab("Base M", *secs["Base M"], 44), "Base M", [-SEAM, yq, 92])
    def gauge():
        o, top, under = CH + LIP, R_S + STRIP_H + LIP_T, R_S + STRIP_H; z = 0
        prism("Gauge", [pt(z, t, r) for t, r in [(-9, R_S - 4), (-9, R_S), (-o, R_S), (-o, top), (-CH + LIP_IN, top), (-CH + LIP_IN, under), (-CH, under), (-CH, R_S),
              (CH, R_S), (CH, under), (CH - LIP_IN, under), (CH - LIP_IN, top), (o, top), (o, R_S), (9, R_S), (9, R_S - 4)]], 0, P, "new")
        clips("Gauge", z, 0, P)
    part("strip_gauge", gauge, "Gauge", [0] + pt(0, 0, R_S - 1))
    part("rib_x17", lambda: prism("Rib", rib_outline(), 0, RIB, "new"), "Rib", [0] + pt(0, 0, 125))
    leg = panel(R_REST)[95]                                          # a point well inside the thick leg
    for f, L in (("diffuser_end_x2", D_END - SEAM - .1), ("diffuser_middle_x1", 2 * SEAM - .2), ("fit_test_diffuser", 44)):
        pl = panel(R_REST); a, b = pl[92], pl[97]                      # leg corners
        xs = [x - SEAM - .1 for x in EDGE_X[1:]] if f[9:12] == "end" else [L / 2 - EDGE_X[0], L / 2 + EDGE_X[0]] if L > 50 else [L - 14]
        part(f, lambda: (prism("Panel", pl, 0, L, "new"), leg_holes("Panel", R_REST, xs)), "Panel", [0] + pt(0, 0, R_REST))
    part("end_cover_x2", lambda: cover("Cover R", 1), "Cover R", [END + 3.3, -70, 0])
    def keep(names, start):                                          # commands that build one small part, copied from the full model
        return [x for x in full if x["params"].get("body_name") == start or start in x["params"].get("targets", [])]
    full = json.load(open(os.path.join(here, "clamp.json")))["commands"]
    def grab(body):
        out, pend = [], []
        for x in full:
            if x["command"].startswith("sketch."): pend.append(x); continue
            if x["params"].get("body_name") == body or x["params"].get("targets") == [body]: out += pend + [x]
            pend = []
        cmds.extend(out)
    part("splice_x4", lambda: grab("Splice 1"), "Splice 1", [100, Y_BACK - FL - .1 - SPL_T, FZ + 6])
    def spacer(): ycyl("Spacer", 7.0, 0, 0, 0, 4, "new"); ycyl("Spacer", CLEAR, 0, 0, -1, 5)
    part("screw_spacer_if_needed", spacer, "Spacer", [2.6, 0, 0])
    part("pegboard_bracket_x2", lambda: grab("Bracket 1"), "Bracket 1", [-145, -40, 0])
    part("wall_bracket_x2", lambda: wall_bracket("Wall bracket 1", 0), "Wall bracket 1", [10, WALL_Y, 30])
    part("wall_drill_guide", lambda: drill_guide("Guide"), "Guide", [20, -1.5, 0])
    print(whole, "commands; overall", round(2 * END + 6.6, 1), "x 230.8 x", round(131.4 + PEG_Y, 1), "mm to the pegboard")
