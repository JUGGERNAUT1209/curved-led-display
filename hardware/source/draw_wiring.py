"""Draw viewer/wiring.svg: the whole circuit, seen from the front of the display."""
import os
V, D, G, INK, MUTE = "#ff5a4d", "#4fd07a", "#f0f0ee", "#f4f2ee", "#a9afb8"
X0, X1, Y0, DY, o = 350, 900, 74, 42, []
def t(x, y, s, size=17, col=INK, anchor="start", w=400): o.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{col}" text-anchor="{anchor}" font-weight="{w}">{s}</text>')
def line(pts, col, w=4): o.append(f'<path d="{pts}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>')
t(X0, 34, "The display, seen from the front", 20, w=700)
for r in range(9):
    y, right = Y0 + r * DY, r % 2 == 0
    o.append(f'<rect x="{X0}" y="{y - 12}" width="{X1 - X0}" height="24" rx="3" fill="#0d0e11" stroke="#444a54"/>')
    for i in range(16): o.append(f'<rect x="{X0 + 17 + i * 34.4 - 5:.1f}" y="{y - 5}" width="10" height="10" rx="2" fill="#fff6d8"/>')
    for i in (3, 11):
        x = X0 + 17 + (i + .5) * 34.4; s = 1 if right else -1
        o.append(f'<path d="M{x - 6 * s:.1f} {y - 6}L{x + 6 * s:.1f} {y}L{x - 6 * s:.1f} {y + 6}z" fill="{D}"/>')
    if r < 8:
        x, s, up = (X1, 1, -1) if right else (X0, -1, 1)
        for col, k in ((V, up), (D, 0), (G, -up)):
            a, b = y + 7 * k, y + DY - 7 * k; q = (b - a) / 2
            o.append(f'<path d="M{x} {a}h{6 * s}a{q * .8:.1f} {q} 0 0 {1 if s > 0 else 0} 0 {b - a}h{-6 * s}" fill="none" stroke="{col}" stroke-width="3"/>')
for r in range(9): t(X1 - 8 if r % 2 == 0 else X0 + 8, Y0 + r * DY + 5, "", 12)
line(f"M{X0} {Y0 - 7}H70V520", V); line(f"M{X0} {Y0}H110V466H500V520", D)
line(f"M{X0} {Y0 + 7}H146V459", G); line("M146 473V520", G); line("M146 496H430V520", G); o.append(f'<circle cx="146" cy="496" r="6" fill="{G}"/>')
for x, y, w, h, a in ((40, 520, 230, 96, "5 V power supply"), (380, 520, 220, 96, "ESP32")):
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#2b2f37" stroke="#59606c" stroke-width="1.5"/>'); t(x + w / 2, y + 74, a, 20, anchor="middle", w=700)
t(70, 545, "V+", 18, V, "middle", 700); t(146, 545, "V-", 18, G, "middle", 700); t(430, 545, "GND", 18, G, "middle", 700); t(500, 545, "18", 18, D, "middle", 700)
t(82, Y0 + 40, "", 16); t(162, 110, "+5V, red", 17, V); t(162, 134, "DIN (data), green", 17, D); t(162, 158, "GND, white", 17, G); t(162, 182, "at the start of the top row", 15, MUTE)
line("M600 568H640", MUTE, 6); t(652, 562, "USB: your PC, or any", 17); t(652, 584, "USB phone charger", 17)
t(40, 652, "Both GNDs must be joined.", 17, w=700); t(40, 676, "Never wire V+ to the ESP32. It gets its power from USB.", 17, w=700)
t(520, 652, "Follow the labels on your strip, not the position:", 17); t(520, 676, "every second row is turned round, so its pads swap.", 17)
o = [q for q in o if "></text>" not in q]
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 700" font-family="Archivo, Segoe UI, Arial, sans-serif"><rect width="960" height="700" fill="#1b1d21"/>{"".join(o)}</svg>'
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "viewer", "wiring.svg"); open(dst, "w", encoding="utf8").write(svg); print("viewer/wiring.svg", len(svg))
