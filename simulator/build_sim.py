"""Build the simulator page and the firmware's shared data from one source.

Writes:
  viewer/simulator.html          the simulator
  firmware/led_effects/font5x7.h the same 5 x 7 font the page uses
  firmware/led_effects/image.h   the default picture (a heart), same format the page exports
Run: python simulator/build_sim.py
"""
import json, os

FONT_HEX = """
00 00 00 00 00  00 00 5F 00 00  00 07 00 07 00  14 7F 14 7F 14  24 2A 7F 2A 12  23 13 08 64 62  36 49 55 22 50  00 05 03 00 00
00 1C 22 41 00  00 41 22 1C 00  08 2A 1C 2A 08  08 08 3E 08 08  00 50 30 00 00  08 08 08 08 08  00 60 60 00 00  20 10 08 04 02
3E 51 49 45 3E  00 42 7F 40 00  42 61 51 49 46  21 41 45 4B 31  18 14 12 7F 10  27 45 45 45 39  3C 4A 49 49 30  01 71 09 05 03
36 49 49 49 36  06 49 49 29 1E  00 36 36 00 00  00 56 36 00 00  08 14 22 41 00  14 14 14 14 14  00 41 22 14 08  02 01 51 09 06
32 49 79 41 3E  7E 11 11 11 7E  7F 49 49 49 36  3E 41 41 41 22  7F 41 41 22 1C  7F 49 49 49 41  7F 09 09 09 01  3E 41 49 49 7A
7F 08 08 08 7F  00 41 7F 41 00  20 40 41 3F 01  7F 08 14 22 41  7F 40 40 40 40  7F 02 0C 02 7F  7F 04 08 10 7F  3E 41 41 41 3E
7F 09 09 09 06  3E 41 51 21 5E  7F 09 19 29 46  46 49 49 49 31  01 01 7F 01 01  3F 40 40 40 3F  1F 20 40 20 1F  3F 40 38 40 3F
63 14 08 14 63  07 08 70 08 07  61 51 49 45 43  00 7F 41 41 00  02 04 08 10 20  00 41 41 7F 00  04 02 01 02 04  40 40 40 40 40
00 01 02 04 00  20 54 54 54 78  7F 48 44 44 38  38 44 44 44 20  38 44 44 48 7F  38 54 54 54 18  08 7E 09 01 02  0C 52 52 52 3E
7F 08 04 04 78  00 44 7D 40 00  20 40 44 3D 00  7F 10 28 44 00  00 41 7F 40 00  7C 04 18 04 78  7C 08 04 04 78  38 44 44 44 38
7C 14 14 14 08  08 14 14 18 7C  7C 08 04 04 08  48 54 54 54 20  04 3F 44 40 20  3C 40 40 20 7C  1C 20 40 20 1C  3C 40 30 40 3C
44 28 10 28 44  0C 50 50 50 3C  44 64 54 4C 44  00 08 36 41 00  00 00 7F 00 00  00 41 36 08 00  08 04 08 10 08
"""
FONT = [int(h, 16) for h in FONT_HEX.split()]
assert len(FONT) == 95 * 5, len(FONT)

HEART = ["...###....###...", "..#####..#####..", "..############..", "..############..", "...##########...",
         "....########....", ".....######.....", "......####......", ".......##......."]
assert all(len(r) == 16 for r in HEART) and len(HEART) == 9

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
fw = os.path.join(root, "firmware", "led_effects")
os.makedirs(fw, exist_ok=True)

src = open(os.path.join(here, "sim_src.html"), encoding="utf-8").read()
page = src.replace("%%FONT%%", "[" + ",".join(str(b) for b in FONT) + "]").replace("%%HEART%%", json.dumps(HEART))
assert "%%" not in page
open(os.path.join(root, "viewer", "simulator.html"), "w", encoding="utf-8").write(page)

rows = [", ".join(f"0x{b:02X}" for b in FONT[c * 5:c * 5 + 5]) + ",  // " + ("backslash" if c == 60 else repr(chr(32 + c))) for c in range(95)]
open(os.path.join(fw, "font5x7.h"), "w", encoding="utf-8").write(
    "// 5 x 7 font, ASCII 32..126. One byte per column, bit 0 at the top. Same as the simulator.\n#pragma once\n"
    "const uint8_t FONT5X7[95 * 5] PROGMEM = {\n" + "\n".join("  " + r for r in rows) + "\n};\n")

px = []
for y in range(9):
    for ch in HEART[y]:
        px += [255, 30, 70] if ch == "#" else [6, 10, 40]
lines = [",".join(f"0x{v:02x}" for v in px[y * 48:(y + 1) * 48]) for y in range(9)]
open(os.path.join(fw, "image.h"), "w", encoding="utf-8").write(
    "// The picture for effect 15. Make your own in the LED display simulator\n"
    "// (Effects, Your image, Get the code for the ESP32) and save it over this file.\n"
    "#pragma once\n#define IMAGE_FRAMES 1\nconst uint16_t IMAGE_MS[IMAGE_FRAMES] = {1000};\n"
    "const uint8_t IMAGE_RGB[IMAGE_FRAMES][16 * 9 * 3] PROGMEM = {\n  {" + ",\n   ".join(lines) + "}\n};\n")
print("wrote simulator.html", len(page), "bytes, font5x7.h, image.h")
