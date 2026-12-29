# LED Studio

Windows app that runs the 16 x 9 display. Start `LedStudio.exe`; closing its window stops it.

- 20 modes and a Calibrate page: 10 effects, one colour, white lamp, text, image/GIF, clock, music, PC screen, Water (webcam), Tetris, Snake.
- Every mode has its own settings, a reset, and saved looks. Settings and pictures are kept in `window_data`
  beside the exe (delete that folder to start fresh).
- Brightness and a power limit (0.5 to 4 A) are always visible. The current shown is an estimate from the
  picture (20 mA per colour at full, 1 mA per idle LED), not a measurement. The ESP32 has its own limit
  too (`MAX_MILLIAMPS` 4000 in config.h, about 6 A in reality).

## Calibrate

Sets what the LEDs get for pure red, green, blue and white (0-255 per light); yellow, cyan and magenta are worked out
from those or set by hand. Every colour in every mode is blended between these points (`calibrate` and `corrected` in
`engine_core.js`). It sits on top of the sketch's own white balance (`LED_CORRECTION` in config.h).

## Water (webcam)

The page opens the webcam only while this mode is showing and the lights are on, and hands the frames to `worker.js`,
which shrinks them to 32 x 18 brightness values. `camera()` in `engine_core.js` finds what moved (ignoring sensor noise
and the camera's own brightness changes) and pushes a small wave simulation there. No video is stored or sent anywhere.
Dragging on the preview makes ripples too.

## Keys in the games

| | Tetris, falling down | Tetris, falling right | Snake |
|---|---|---|---|
| Arrows or WASD | left/right move, up turns, down faster | up/down move, left turns, right faster | steer |
| Space | drop | drop | new game after game over |
| P, R | pause, new game | same | same |

Snake's edges are always open. "If it bites itself" can be game over, lose the tail, or nothing.

## How it works

`index.html` (controls) + `worker.js` (timing) + `engine_core.js` (draws the modes) are packed inside the exe.
`LedStudio.cs` serves them at http://localhost:7878 to this PC only and forwards pictures through
`../pc_link/LedLink.cs`, by USB or Wi-Fi. Rebuild with `build.bat` after changing any of them.
Test the engine with `node test_engine.js`. `LedStudio.exe --no-window` runs it without opening the window.

Frames: `A5 5A C4`, brightness byte, 432 colour bytes, 16-bit sum. The sketch announces that it understands these
with `v2` in its replies. With an older sketch the app sends `A5 5A C3` frames instead and stops at 50 % brightness.
