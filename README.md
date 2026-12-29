# Curved LED display

A 16 × 9 picture made of 144 LEDs, curved like a wave and small enough for a shelf wall. An ESP32 runs it. It shows text, pictures, a clock, music, your screen, water you can stir with your hand, Tetris and Snake.

[![The display on a pegboard, with its power supply and ESP32 below](docs/images/display.jpg)](film/curved-led-display.mp4)

*Rendered from the design files.* **[Watch the film](film/curved-led-display.mp4)** (2 minutes 26 seconds, upright, with sound)

## Try it before you build it

Download this project (green **Code** button → **Download ZIP**), unpack it, and double-click:

- **[viewer/simulator.html](viewer/simulator.html)**: every light effect, on your screen
- **[viewer/assembly.html](viewer/assembly.html)**: the whole thing in 3D, step by step, with wiring

Both work without internet and without installing anything. On GitHub itself they only show as code.

## Build it

Go through these in order. Each page ends with a test, so you find a mistake where it is still easy to fix. No experience needed. You will solder 51 small joints.

| | Page | You end up with |
|---|---|---|
| 1 | [Parts and tools](docs/1-parts-and-tools.md) | Everything on the table |
| 2 | [Set up the ESP32](docs/2-set-up-the-esp32.md) | The uncut strip lights up |
| 3 | [Print the parts](docs/3-print-the-parts.md) | The enclosure, in pieces |
| 4 | [Cut, solder and test](docs/4-cut-solder-and-test.md) | Nine rows that light up in the right order |
| 5 | [Assemble and hang it](docs/5-assemble-and-hang.md) | A display on your pegboard or wall |
| 6 | [Connect your PC](docs/6-connect-your-pc.md) | LED Studio running it by cable or Wi-Fi |
| 7 | [Troubleshooting](docs/7-troubleshooting.md) | Answers |

## The circuit

![Wiring](viewer/wiring.svg)

Three wires go to the display. The power supply and the ESP32 stay outside, so any size fits.

## What has been tested, and what has not

| Part | State |
|---|---|
| Electronics, ESP32 programs, Windows apps, Wi-Fi | Built and running on a real 144 LED display |
| This enclosure (clamp-on front, wall and pegboard brackets) | Designed and checked on the computer. **Not printed yet.** See [hardware/TESTS.md](hardware/TESTS.md) |
| Other ESP32 types, other LED strips, Mac and Linux | Not tested |

If you print it, please open an issue and say what fitted and what did not.

## What is in the folders

| Folder | Contents |
|---|---|
| `docs` | The guide |
| `firmware` | Three Arduino programs: `strip_test`, `led_matrix_test`, `led_effects` |
| `apps` | Windows apps and their source. `BUILD_APPS.bat` makes them |
| `hardware` | STL files to print, the CAD model and its source |
| `viewer` | 3D assembly guide, light simulator, drawings |
| `simulator` | Source of the simulator page |
| `film` | The film and its cover |

## Safety

The 5 V side is safe to touch, but it can deliver enough current to melt a thin wire, so check for short circuits before you switch on. Mains voltage is dangerous: use a closed supply, or have someone qualified wire it. Do not leave a new build running alone.

## Licence

- **Programs, apps, web pages and guide:** [MIT](LICENSE). Use them for anything, keep the licence note.
- **3D design** (everything in `hardware`, and its copy in `viewer/assembly_model.js`): [CC BY 4.0](hardware/LICENSE.txt). Print it, change it, sell it, and credit JUGGERNAUT1209 with a link to this project.
- **Film** (`film`): not covered by these licences. Please ask first.

## Thanks

[FastLED](https://github.com/FastLED/FastLED) drives the LEDs and [three.js](https://github.com/mrdoob/three.js) draws the 3D pages. Both use the MIT licence.
