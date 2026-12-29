# 4. Cut, solder and test

You turn one long strip into nine rows. **Everything is switched off and unplugged** for this whole page.

## A. Cut nine rows of 16

1. From the start of the strip count **16 LEDs** and cut in the middle of the copper contacts after the 16th, on the printed line. Each row is about 53 cm long.
2. Do this nine times. Write 1 to 9 on the back of each row with a pen.
3. Keep the leftover LEDs for soldering practice.

Some rolls have a soldered joint every half metre. If one lands on your cut, melt it apart instead of cutting.

Leave the backing paper on. The base holds the strips with clips.

## B. Put them in a zigzag

Lay the rows on a table, lights up, row 1 at the top. The rows are 26 mm apart.

- Rows **1, 3, 5, 7, 9**: arrows point **right**
- Rows **2, 4, 6, 8**: turned round, arrows point **left**

Follow the arrows with a finger: right along row 1, down, left along row 2, down, and so on.

![Wiring](../viewer/wiring.svg)

The drawing shows GND in white, as on most rolls. If your GND wire is black, that is fine.

## C. Join the rows

Each join has **three wires**: 5V to 5V, GND to GND, and data from **DOUT** (often printed DO) of one row to **DIN** of the next.

| Side, seen from the front | Joins |
|---|---|
| Right | 1→2, 3→4, 5→6, 7→8 |
| Left | 2→3, 4→5, 6→7, 8→9 |

Open a window, do not breathe the smoke, put the iron back in its stand after every joint, and wash your hands when you finish.

1. Cut 24 wires, 8 of each colour, **about 80 mm** long. Strip 3 mm at both ends.
2. Put a little solder on every contact and every wire end first. Then hold them together and touch them with the iron for a second.
3. Because every second row is turned round, 5V and GND swap places top and bottom. **Read the letters at each contact. Do not go by position.**
4. Set the iron to about 350 °C and touch each contact for 1 to 2 seconds. Longer lifts the copper off the strip. Tug each wire gently, then put tape over the joint so the three contacts can never touch.
5. The wires make a U beside the strip. There is 43 mm of open space at each end of the base for them.

**The supply cable:** solder three wires to the **left end of row 1**: 5V, GND and DIN. Use the thicker wire for 5V and GND. Make them long enough to reach your supply and ESP32, up to about 1 m for the data wire.

## D. Check before you switch on

- [ ] No solder bridge between two contacts, at all 18 strip ends
- [ ] With a multimeter on the beep setting: 5V and GND are **not** joined
- [ ] 5V at the start of row 1 beeps with 5V at the end of row 9. GND the same
- [ ] The arrows make one long zigzag

## E. Test the nine rows

1. Open and upload `firmware/led_matrix_test/led_matrix_test.ino`, the same way as before.
2. Unplug the USB cable. Connect the wires as in [step 2](2-set-up-the-esp32.md#d-wire-the-strip-for-a-test). Switch on the supply, then plug in the USB cable.
3. The BOOT button goes to the next test. In the Serial Monitor you can also type the number.

| Test | You should see |
|---|---|
| `0` | One dot zigzags from the top left to the end of row 9 |
| `1` | A red column moves left to right, then a green row moves top to bottom |
| `2` | Corners: top left **red**, top right **green**, bottom left **blue**, bottom right **white** |
| `3` | Everything red, green, blue, then white |

If the dot stops, the fault is at the join where it stopped: the data wire there, or a DIN and DOUT swapped.

Pull out the USB cable, switch off the supply, and take the three wires off the supply and the ESP32.

**Next: [5. Assemble and hang it](5-assemble-and-hang.md)**
