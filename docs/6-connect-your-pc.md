# 6. Connect your PC, by cable or Wi-Fi

## A. Put the main program on the ESP32

1. In the Arduino IDE open `firmware/led_effects/led_effects.ino`.
2. Upload it, as in [step 2](2-set-up-the-esp32.md#c-put-the-first-program-on-it). `HELLO WORLD` runs across the display.
3. **Close the Serial Monitor and the IDE.** Only one program can use the cable at a time.

The display now works on its own. The **BOOT** button goes through 16 effects.

**On a Mac or Linux** this is where the desktop apps stop, they are for Windows. You can still control everything from the Serial Monitor (115200, New Line):

| Type | Does |
|---|---|
| `0` to `15` | Pick an effect |
| `t HELLO` | Your own text |
| `b 128` | Brightness, 0 to 255 |
| `s 5` | Speed, 1 to 10 |
| `h 40` | Shift the colours, 0 to 255 |
| `?` | List everything |

To try the effects before you build, open [`viewer/simulator.html`](../viewer/simulator.html).

## B. Make the Windows apps

Windows 10 or 11, nothing to install.

1. Open the `apps` folder and double-click **`BUILD_APPS.bat`**. It makes the four programs from the source in this project, with a compiler that is already part of Windows.
2. Wait for `All four apps are ready`.

Windows may show a blue box, *Windows protected your PC*, because the file came from the internet. It is a short text file: right-click it, choose **Edit** and read what it does. If you are happy with it, start it again, click **More info**, then **Run anyway**.

| App | What it does |
|---|---|
| `led_studio\LedStudio.exe` | **The main one.** 10 effects, text, pictures and GIFs, clock, music, your screen, water you stir through the webcam, Tetris and Snake. Also colour calibration |
| `wifi_setup\WifiSetup.exe` | Puts the display on your Wi-Fi, once |
| `music_sync\MusicSync.exe` | Only the music mode, in a small window |
| `screen_sync\ScreenSync.exe` | Only the screen mode, in a small window |

## C. Use it by USB cable

1. 5 V supply on, then the USB cable into the PC.
2. Start `LedStudio.exe`. The top of its window says **Connected by USB**.
3. Pick a mode.

## D. Go wireless

You need the USB cable one last time.

1. The PC must be on the **same network** the display will use. The ESP32 only knows **2.4 GHz** Wi-Fi. Most routers offer 2.4 and 5 GHz together, which is fine.
2. Close LED Studio. Plug in the USB cable and start **`WifiSetup.exe`**.
3. After five seconds it lists the networks. Type the number of yours, then your Wi-Fi password. The password stays hidden. It goes down the cable to the ESP32, which remembers it. It is not saved on the PC.
4. Wait for `Connected`.
5. Unplug the USB cable from the PC and put it in a **phone charger**. The ESP32 still needs its own power.
6. Start LED Studio. It says **Connected by Wi-Fi**.

If Windows Firewall asks, allow the app on **private** networks.

LED Studio picks the cable when one is plugged in, otherwise Wi-Fi. Click the connection text at the top to choose yourself. The same box has a **Set up Wi-Fi** button, for example to move to another network.

Guest and office networks often stop devices from talking to each other. A phone hotspot set to 2.4 GHz works for a try.

## E. Get the white right

Cheap strips make a bluish white. In LED Studio open **Calibrate**, show white, and move the red, green and blue sliders until it looks neutral beside a sheet of paper in daylight. Every colour in every mode follows.

## F. Every day

- **On:** 5 V supply and the ESP32's charger. One socket strip with a switch does both. It joins the Wi-Fi by itself.
- **Off:** switch the socket off.
- Leave `MAX_MILLIAMPS` in `config.h` at 4000 for a 10 A supply: the display then takes about 6 A at most. **Power limit** in LED Studio can only lower it further.

**Something not right? [7. Troubleshooting](7-troubleshooting.md)**
