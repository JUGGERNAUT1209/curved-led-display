# 2. Set up the ESP32

You will put a program on the ESP32 and light the strip while it is still **uncut on its roll**. Do this before you cut or print anything: if a part is bad, you can still send it back.

Time: about an hour, mostly downloads. Works on Windows, Mac and Linux.

## A. Install the Arduino IDE

1. Download it from [arduino.cc/en/software](https://www.arduino.cc/en/software) and install it with the normal choices.
2. Open it. In the menu choose **File → Preferences** (Mac: **Arduino IDE → Settings**).
3. In **Additional boards manager URLs** paste this line and press OK:

   ```
   https://espressif.github.io/arduino-esp32/package_esp32_index.json
   ```

4. **Tools → Board → Boards Manager**. Search `esp32`. Install **esp32 by Espressif Systems**. It is big, so this takes a while.
5. **Tools → Manage Libraries**. Search `FastLED`. Install **FastLED by Daniel Garcia**.

This project was compiled with esp32 package **3.3.12** and FastLED **3.10.8**. If a newer version gives an error, pick these in the version list.

## B. Connect the board

1. Plug the ESP32 into the computer. Nothing else is connected to it yet.
2. In the IDE choose **Tools → Board → esp32 → ESP32 Dev Module**.
3. Choose **Tools → Port**. The board is the entry that disappears when you unplug it: `COM5` or similar on Windows, `/dev/cu.usbserial…` on Mac, `/dev/ttyUSB0` on Linux.

**No port?** Try these in order:

1. Another USB cable. Many only charge.
2. Another USB socket on the computer, not a hub.
3. The driver for the small USB chip on the board. Read the name printed on the chip near the USB socket:
   - `CP2102` or similar: [Silicon Labs CP210x driver](https://www.silabs.com/software-and-tools/usb-to-uart-bridge-vcp-drivers)
   - `CH340` or similar: [WCH CH340 driver](https://www.wch-ic.com/downloads/CH341SER_EXE.html)
4. Linux only: run `sudo usermod -a -G dialout $USER`, then log out and in.

## C. Put the first program on it

1. **File → Open** and choose `firmware/strip_test/strip_test.ino` from this project.
2. Press the round **arrow button** (Upload). The first time takes a few minutes.
3. It worked when the black panel ends with `Hard resetting via RTS pin...`

If it stays at `Connecting....`, hold down the **BOOT** button on the board until the percentages start.

## D. Wire the strip for a test

Everything off: supply unplugged, USB unplugged.

Find the **start** of the strip. It has small arrows. The start is the end they point *away* from, and its data contact says **DIN** or DI. New rolls often have a plug with three wires there.

> **Look for loose extra wires.** Many rolls also have two bare wires, often red and white, at one or both ends. Inside the strip they are joined to 5V and GND. Put tape over each bare end you do not use. If they touch, the supply is short-circuited.

Join the wires with the lever connectors: lift the lever, push in the bare end, press the lever down. Three wires meet at V−, so use the 3-way one there. On the ESP32, push a jumper wire onto the pin.

| From | To |
|---|---|
| Supply **V+** (5 V) | Strip **5V** |
| Supply **V−** (also COM or GND) | Strip **GND** |
| Supply **V−** | ESP32 **GND** |
| ESP32 pin **18** (D18, G18, GPIO18) | Strip **DIN** |

![Wiring](../viewer/wiring.svg)

Three rules:

- **Do not** connect the supply's + to the ESP32 while USB is plugged in. The board gets its power from USB.
- The minus side of the supply, the strip and the ESP32 must all be joined. Without that the lights flicker or stay dark.
- Never swap + and −. It destroys the strip in a second. If you have a multimeter, first measure the supply with nothing connected: it should read 4.9 to 5.2 V.

## E. Switch on

1. Unroll the strip loosely on a table. A tight roll gets warm.
2. Switch on the 5 V supply **first**, then plug in the USB cable. The strip lights up by itself in drifting green and violet. That already means it works. When you stop, do it the other way round: USB out first, then the supply.
3. Open **Tools → Serial Monitor**. At the top right of it choose **115200 baud** and **New Line**.
4. Type these and press Enter after each:

| Type | You should see |
|---|---|
| `0` | One dot walks from the first to the last LED |
| `1` | The whole strip red, green, blue, white. If red looks green, change `COLOR_ORDER` to `RGB` in all three programs (`strip_test.ino` and both `config.h` files) |
| `3` | LEDs 1, 11, 21 and so on are white, the rest dim blue. Use it to count |
| `7` | Northern lights |
| `l 144` | Only LED 144 lights. Small letter L. **You need at least 144 working LEDs** |

The program expects 148 LEDs. If a few at the end stay dark, your strip is longer: change `NUM_LEDS` near the top of the program and upload again.

**Nothing lights?** Go to [troubleshooting](7-troubleshooting.md#the-strip-stays-dark). In our build the 5 V wire had been forgotten.

Switch everything off. The electronics are good.

**Next: [3. Print the parts](3-print-the-parts.md)**
