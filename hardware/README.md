# The enclosure

632 × 231 × 100 mm, measured from the pegboard. Fits a 240 × 240 × 240 mm printer. No supports, no glue. Hangs on an IKEA SKÅDIS pegboard or on a wall.

> **Not printed yet.** The model has passed the checks in [TESTS.md](TESTS.md), but nobody has built one. Print the test pieces first.

![Cut through the display](../viewer/clamp_section.svg)

- **To print it:** [docs/3-print-the-parts.md](../docs/3-print-the-parts.md) has the order, settings, print positions and screws.
- **To build it:** [docs/5-assemble-and-hang.md](../docs/5-assemble-and-hang.md), or the 3D guide [viewer/assembly.html](../viewer/assembly.html).

## What is in here

| | |
|---|---|
| `print/` | One STL per part, already turned the right way up. `_x2` means print two |
| `curved_display.step` | The whole model, for any CAD program |
| `source/` | The Python that makes the model, and the checks |

## How it holds together

The white front is shaped like an omega. It is printed curled a little tighter than its final shape, so it grips the ledges at the top and bottom of the base by itself. Four M3 screws per panel then lock it. Three base sections are joined by four plates with pegs. Each LED strip sits in its own channel under small clips, because LED strips do not stick well to plastic.

## LED strip

30 LEDs per metre (33.3 mm apart), bare strip without a silicone sleeve, **9.0 to 10.3 mm wide**.

## Change the design

`source/build_clamp.py` holds every size at the top. The strip width is `STRIP_W`. The files are made with the SolidCraft command-line tool, which is not part of this project. Without it, open `curved_display.step` in any CAD program and change it there.

The checks need Python with numpy, scipy and pillow.

| Script | Does |
|---|---|
| `build_clamp.py` | Writes the model |
| `export_print.py` | Writes the STLs |
| `check_stl.py` | Checks that an STL is closed, in one piece and prints without supports. Give it one file: `python check_stl.py ../print/rib_x17.stl` |
| `compare_orientations.py` | Compares six print positions for each part |
| `check_insert.py` | Moves a joining plate into place step by step and looks for contact |
| `clamp_sim.py` | Bends the front panel on the computer and measures the grip |
| `make_viewer.py`, `draw_wiring.py`, `draw_section.py` | Make the 3D guide and the drawings |

## Licence

The design is under [CC BY 4.0](LICENSE.txt): free to use, print, change and sell, with credit to JUGGERNAUT1209.
