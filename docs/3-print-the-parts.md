# 3. Print the parts

All files are in [`hardware/print`](../hardware/print). The number at the end of a name is how many you need. The parts fit a 240 × 240 × 240 mm printer and need **no supports and no glue**.

> **This enclosure has not been printed yet.** It passed the calculations in [TESTS.md](../hardware/TESTS.md), but you may be the first to build it. Print the three test pieces first. They take little plastic and tell you if everything will fit.

## Which way up

**The files are already turned the best way. Do not rotate them.** Each position was compared with five others; the supplied one needs the least overhang and puts the layer lines where the part is strongest.

![How each part stands on the bed](images/print_orientations.png)

| Part | Position | Why |
|---|---|---|
| Base sections, front panels | Standing on end | The curve is drawn in one clean line per layer, and the clips and ledges need no supports |
| Ribs | Flat | They only carry themselves, and print in minutes |
| Pegboard brackets | On their side | The layers run along the hooks. Printed flat, the hooks would snap off |
| Wall brackets | Flat | The pull is spread over the whole plate |
| End covers | Flat outer face down | Smooth outside, no supports |
| Drill guide | Flat, corner to corner | It is longer than the bed is wide |

## Settings

0.4 mm nozzle, 0.2 mm layers, 3 walls, 20 % infill, supports **off**. Tall parts get a brim of 5 to 8 mm.

## Print in this order

| # | File | Copies | Material | Notes |
|---|---|---|---|---|
| 1 | `strip_gauge` | 1 | any | Brim. Press your LED strip in: it should click under both clips and still slide with light force |
| 2 | `fit_test_base`, `fit_test_diffuser` and one `splice_x4` | 1 each | as the real parts | Brim on the first two. The white piece should snap onto the dark one and stay there. Then try one of your screws in the hole. Last, slide the joining plate in behind the edge from the hollow side: it must go in and its peg must find a hole |
| 3 | `base_middle_x1` | 1 | dark PLA or PETG | 200 mm tall, brim |
| 4 | `base_end_x2` | 2 | same | 213 mm tall, brim. The same part fits left and right |
| 5 | `splice_x4` | 4 | same | One is already done if the test fitted |
| 6 | `rib_x17` | 17 | same | |
| 7 | `diffuser_middle_x1` and `diffuser_end_x2` | 1 and 2 | **white or natural PETG** | Brim, print slowly. PLA slowly loses its grip when it is held bent |
| 8 | `end_cover_x2` | 2 | as the base | |
| 9 | `pegboard_bracket_x2` **or** `wall_bracket_x2` | 2 | PETG if you can | 100 % infill |
| 10 | `wall_drill_guide` | 1 | any | Only for a wall |
| | `screw_spacer_if_needed` | | any | Only for screws longer than 12 mm |

**Test piece too tight or too loose?** Calibrate your printer's flow and print the test piece again until it fits. Do not scale the real parts: the LEDs have a fixed spacing. If only the strip does not fit, measure its width with a caliper. The clips hold 9.0 to 10.3 mm. For another width see [Change the design](../hardware/README.md#change-the-design).

## Screws: any M3

28 in total: 8 for the joining plates, 4 for the brackets, 4 for the end covers and 12 for the front.

| Your screw | Works? |
|---|---|
| Machine screw, no nut | Yes. It cuts its own thread in the plastic. Drive it slowly and stop when snug |
| Machine screw with M3 nut | Yes, strongest. The 16 points at the back have a pocket for the nut. The 12 front screws need none |
| Self-tapping, about 3 mm | Yes |
| Any head up to 7 mm across | Yes |
| 8 mm long | Yes, except at the 4 bracket points |
| 10 or 12 mm | Everywhere. Use 12 mm at the brackets if you add nuts |
| 16 mm | In the front as they are. Elsewhere with one printed spacer under the head |

**Next: [4. Cut, solder and test](4-cut-solder-and-test.md)**
