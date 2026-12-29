// Types used by led_effects.ino. They live here so Arduino's generated
// function prototypes can see them.
#pragma once
struct Ripple { float cx, cy, r; uint8_t h; };
struct Comet { float x, vx; int y; uint8_t h; };
