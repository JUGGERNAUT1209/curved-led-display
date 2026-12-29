# 7. Troubleshooting

Switch off before you touch a wire.

## Uploading to the ESP32

| What you see | Do this |
|---|---|
| No port in **Tools → Port** | Another USB cable, another socket, then the [driver](2-set-up-the-esp32.md#b-connect-the-board) |
| Stays at `Connecting....` or `Wrong boot mode` | Hold the **BOOT** button until the percentages start |
| `Access is denied` or `port is busy` | Close LED Studio, Screen Sync, Music Sync and any other Serial Monitor |
| `FastLED.h: No such file or directory` | Install FastLED: Tools → Manage Libraries |
| `esp32` is missing from the board list | The [URL from step 2](2-set-up-the-esp32.md#a-install-the-arduino-ide) is missing, or the esp32 package is not installed |
| Errors inside FastLED or the esp32 files | Choose esp32 **3.3.12** and FastLED **3.10.8** in the version lists |
| Strange letters in the Serial Monitor | Set it to **115200 baud** |

## The strip stays dark

Go down this list and stop when it lights:

1. Is the 5 V supply on, and is its **+ wire** really on the strip's 5V? This was our own mistake.
2. Are the supply's −, the strip's GND and the ESP32's GND all joined?
3. Is the data wire on the end marked **DIN**, not DOUT? The arrows must point away from the ESP32.
4. Is it on pin **18**, and not on the pin next to it?
5. Measure 5V to GND at the strip: 4.7 to 5.2 V.
6. Is it a 5 V WS2812B strip?

## The picture

| What you see | Likely cause |
|---|---|
| First LED wrong or the whole strip flickers | GND to the ESP32 loose, or a long data wire. Shorten it to under 1 m and add the 330 ohm resistor. Still there? A 74AHCT125 level shifter in the data wire cures the last cases. Ours did not need one |
| Lights stop part of the way | The join after the last good LED: its data wire, or DIN and DOUT swapped |
| One LED dead and all after it dark | That LED has failed. Cut it out and solder in a leftover one |
| Red shows as green | Set `COLOR_ORDER` to `RGB` in all three programs (`strip_test.ino` and both `config.h` files) |
| Every second row runs backwards | Rows not laid in a zigzag. If you wired them all the same way round, set `SERPENTINE` to 0 in both `config.h` files |
| Picture mirrored or upside down | Set `FIRST_LED_AT_RIGHT` or `FIRST_ROW_AT_BOTTOM` to 1 in both `config.h` files |
| White turns yellow or pink towards the last rows | Voltage drops along the strip. Add a second pair of 5V and GND wires from the supply to the end of row 9 |
| Everything resets when it gets bright | The supply is too small. Lower `MAX_MILLIAMPS`, see [step 1](1-parts-and-tools.md#a-smaller-power-supply) |

## The apps

| Message | Do this |
|---|---|
| `ESP32 not found. Plug in its USB cable.` | Plug it in. If it is, see "No port" above |
| `Display not connected`, and you use the cable | The PC does not see the ESP32. Work through "No port?" in [step 2](2-set-up-the-esp32.md#b-connect-the-board). LED Studio then mentions Wi-Fi only because it found no cable |
| `COM5 is in use…` | Close the Arduino Serial Monitor and the other apps |
| `The ESP32 did not answer. Is led_effects on it?` | Upload `led_effects`. The two test sketches do not talk to the apps |
| `No networks found…` | The display needs 2.4 GHz Wi-Fi. Move closer to the router |
| `That did not work. Check the password…` | Passwords have capitals and small letters. Type it again |
| `Display not found on Wi-Fi…` | Is the ESP32's charger on? Is the PC on the same network, not a guest network or VPN? Allow the app in the firewall. If the router gave the display a new address, run Wi-Fi Setup again |
| `Lost the display on Wi-Fi.` | Weak signal or the ESP32 lost power. It reconnects by itself |
| LED Studio shows "In use by another window" | Two windows are open. Close one |
| Music mode shows nothing | It listens to what the PC is playing, not to a microphone. Play something |
| Water does nothing | Allow the camera when the window asks. The pictures never leave the PC |

To make the display forget your Wi-Fi, type `X` in the Serial Monitor.

## The enclosure

| Problem | Do this |
|---|---|
| Tall part tips over while printing | Wider brim, clean bed, slower outer walls |
| Strip will not click in | Check the first layer of the test piece for a thick edge and trim it. Then measure the strip: 9.0 to 10.3 mm fits |
| Front will not snap | Start with the lower leg fully behind the ledge, along the whole length |
| A screw hole is stripped | At the back: take the part off, press an M3 nut into its pocket and put it back. At the front: use a slightly longer screw |
