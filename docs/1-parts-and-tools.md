# 1. Parts and tools

Buy these before you start. The design is made for **one kind of LED strip**, so match that line exactly.

## Electronics

| Part | What to look for | Why |
|---|---|---|
| **LED strip** | WS2812B, **5 V**, **30 LEDs per metre**, 5 m roll, bare strip (IP30, no silicone sleeve), 3 contacts marked 5V, DIN, GND. Width 9.0 to 10.3 mm | You use 144 LEDs. A "150 LED" roll can be a few short; ours had 148. 60 or 144 LEDs per metre will not line up with the printed grid. 12 V strip (WS2811, WS2815) will not work |
| **ESP32 board** | "ESP32 DevKit", 30 or 38 pins, with **ESP32-WROOM-32** on the metal can | Buy it **with the pins already soldered on**. ESP32-C3, S2 and S3 boards have different pins and are not tested |
| **USB cable** | Must carry **data**, not only charging | A charge-only cable is the most common reason a PC cannot see the board |
| **5 V power supply** | 5 V, 8 A or more (we use 10 A) | The sketches limit the lights to about 6 A. For a smaller supply see [below](#a-smaller-power-supply) |
| **Wire**, flexible, stranded | Supply cable: 1 m red and 1 m black, 1.0 mm² (18 AWG). Between the rows: 1 m each of red, black and a third colour, 0.5 mm² (20 AWG). Data wire to the ESP32: 1 m, any thickness | The first row carries the current of all nine |
| **Jumper wires**, female to male | A few | They fit on the pins of the ESP32 |
| **Lever connectors** (Wago 221 or similar) | One for 3 wires, three for 2 wires | Join the supply, the strip and the ESP32 without soldering |
| Phone charger, 5 V USB | Any | Powers the ESP32 once it runs over Wi-Fi |

Good to have, not a must: a 330 ohm resistor in the data wire and a 1000 µF 10 V capacitor across + and − where the wires meet the strip (its stripe goes to −).

> **Mains voltage can kill.** Many 5 V 10 A supplies are metal boxes with open screw terminals for the mains wires. If you have never wired one, buy a **closed 5 V adapter** (a plastic block with a mains plug) and a screw-terminal plug for its output, or ask an electrician. Never touch the terminals while it is plugged in, and close the cover first.

## Printing

| Part | Amount |
|---|---|
| 3D printer | At least 240 × 240 mm of usable bed and 215 mm of height. A 220 × 220 mm printer is too small |
| Dark PLA or PETG | 1.2 kg to be safe, so two 1 kg rolls. Test pieces and dark parts weigh about 1.15 kg if they come out fully solid, less with normal infill |
| White or natural **PETG** for the front | About 230 g with the test piece |

## Fixings

| Part | Amount |
|---|---|
| **M3 screws, 10 or 12 mm** | 28. Any M3 head up to 7 mm across. Other lengths: see the [screw table](3-print-the-parts.md#screws-any-m3) |
| M3 nuts | 16, only if you want them |
| Small cable tie | 1, at most 3.5 mm wide |
| For a pegboard: IKEA SKÅDIS | One 56 cm wide board holds it, but the display is 63 cm wide and sticks out about 4 cm on each side. Two boards side by side also work |
| For a wall: 4 mm screws with plugs | 2. Shaft 4 to 4.5 mm, head 8 to 10 mm |

## Tools

Soldering iron and thin solder, wire stripper, sharp scissors, a small driver that fits your M3 screws, multimeter, insulating tape. For a wall also a drill, a 6 mm bit and a spirit level.

Never soldered? There are 51 small joints here and they are friendly ones. Practise on the LEDs left over at the end of the roll.

## A smaller power supply

The supply must give at least 4 A. In `firmware/led_effects/config.h` change `MAX_MILLIAMPS` **before** you upload it. (In the Arduino IDE that file is the second tab.) Take 600 for every amp of your supply: 5 A gives 3000. The picture gets a little dimmer when a lot of white is on. FastLED's estimate runs about a third low, and this rule allows for it. The two test programs are already set to 2000, about 3 A.

**Next: [2. Set up the ESP32](2-set-up-the-esp32.md)**
