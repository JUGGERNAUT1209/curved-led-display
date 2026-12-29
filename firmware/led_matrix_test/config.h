// ---------------------------------------------------------------------------
// LED matrix hardware configuration. Edit this file, not the .ino.
// ---------------------------------------------------------------------------
#pragma once

// --- Wiring ---------------------------------------------------------------
#define DATA_PIN        18      // ESP32 pin 18, wired straight to DIN at the start of the top row
#define BUTTON_PIN      0       // BOOT button on the dev board: press = next test
#define LED_CHIPSET     WS2812B
#define COLOR_ORDER     GRB     // If "RED" test shows green, change to RGB
#define LED_CORRECTION  0xFF91A9 // white balance, tuned by eye on one strip. FastLED's usual value is 0xFFB0F0

// --- Matrix geometry ------------------------------------------------------
#define MATRIX_WIDTH    16
#define MATRIX_HEIGHT   9
// LEDs in each row of strip (30 LEDs per metre)
#define LEDS_PER_ROW    16
#define NUM_PIXELS      (LEDS_PER_ROW * MATRIX_HEIGHT)   // LEDs in the matrix: 144 with 30/m strip

// Layout, described as seen from the FRONT of the finished matrix.
// Default: LED 0 is top-left, row 0 runs left->right, row 1 right->left, ...
#define SERPENTINE            1   // 1 = zigzag rows, 0 = every row same direction
#define FIRST_LED_AT_RIGHT    0   // 1 if LED 0 is at the right end of its row
#define FIRST_ROW_AT_BOTTOM   0   // 1 if LED 0 is in the bottom row

// Extra LEDs wired BEFORE the matrix. They are kept dark and skipped. Normally 0.
#define LED_OFFSET      0

// --- Power safety ---------------------------------------------------------
// FastLED dims every frame so the estimated draw never exceeds this.
// 144 LEDs at full white = 144 x 60 mA = 8.64 A, so this cap matters.
// FastLED's estimate is about a third lower than what real LEDs draw.
//   Bring-up        : 2000
//   5 V 10 A supply : 4000   (about 6 A at most in reality)
#define MAX_MILLIAMPS   2000
#define SUPPLY_VOLTS    5

// Start-up brightness, 0-255. 40 is comfortable for bench work.
#define DEFAULT_BRIGHTNESS  40
