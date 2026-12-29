// ---------------------------------------------------------------------------
// Settings for the curved 16 x 9 display. Edit this file, not the .ino.
// Wiring and layout match led_matrix_test: run that first.
// ---------------------------------------------------------------------------
#pragma once

// --- Wiring ---------------------------------------------------------------
#define DATA_PIN        18      // ESP32 pin 18, wired straight to DIN at the start of the top row
#define BUTTON_PIN      0       // BOOT button on the dev board: press = next effect
#define LED_CHIPSET     WS2812B
#define COLOR_ORDER     GRB     // same as in led_matrix_test
#define LED_CORRECTION  0xFF91A9 // white balance, tuned by eye on one strip. FastLED's usual value is 0xFFB0F0; LED Studio can tune it too

// --- Layout, as seen from the front (same as led_matrix_test) --------------
#define MATRIX_WIDTH    16
#define MATRIX_HEIGHT   9
// LEDs in each row of strip (30 LEDs per metre)
#define LEDS_PER_ROW    16
#define SERPENTINE            1
#define FIRST_LED_AT_RIGHT    0
#define FIRST_ROW_AT_BOTTOM   0
#define LED_OFFSET      0
#define LED_SPARE       4       // extra LEDs left on the end of the last row, kept off (0 is fine if there are none)

// --- Power ----------------------------------------------------------------
// FastLED's estimate is about a third lower than what real LEDs draw.
// 4000 here means about 6 A at most from the 5 V 10 A supply.
// The Power tab in the simulator shows what each value does.
#define MAX_MILLIAMPS   4000
#define SUPPLY_VOLTS    5

// --- Start-up -------------------------------------------------------------
#define DEFAULT_BRIGHTNESS  128     // 0-255
#define START_EFFECT        12      // 0-15, numbers as in the simulator
#define DEFAULT_SPEED       5       // 1-10
#define DEFAULT_TEXT        "HELLO WORLD"
#define AUTO_CYCLE_SECONDS  0       // 0 = stay on one effect; e.g. 60 = change every minute

// --- Clock (effect 13) ----------------------------------------------------
// Fill in your Wi-Fi to get the real time. Left empty, the clock starts
// from the time the sketch was compiled and drifts.
#define WIFI_SSID       ""
#define WIFI_PASSWORD   ""
#define TIMEZONE        "IST-5:30"  // POSIX TZ string; India Standard Time
