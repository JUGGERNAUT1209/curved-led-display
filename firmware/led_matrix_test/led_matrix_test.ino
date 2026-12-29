// ---------------------------------------------------------------------------
// 16 x 9 WS2812B matrix - hardware bring-up firmware (ESP32 + FastLED)
//
// No Wi-Fi yet. This sketch only proves the hardware: data chain, power,
// colour order and the serpentine mapping.
//
// Controls
//   BOOT button ............ next test
//   Serial monitor, 115200:  n = next   p = previous   0-4 = pick a test
//                            + / - = brightness        ? = status
//
// Tests
//   0 CHASE    one LED walks the whole chain in wiring order (0 -> 143 with 30/m strip)
//   1 SWEEP    red column moves left->right, then green row moves top->bottom
//   2 CORNERS  top-left RED, top-right GREEN, bottom-left BLUE, bottom-right WHITE
//   3 COLOURS  whole panel red, green, blue, white (power / colour-order test)
//   4 PLASMA   animated demo using x,y coordinates
// ---------------------------------------------------------------------------
#include <FastLED.h>
#include "config.h"

#define TOTAL_LEDS (LED_OFFSET + NUM_PIXELS)

// One extra element is a "safety pixel": writes to off-matrix coordinates
// land there instead of corrupting memory.
CRGB leds[TOTAL_LEDS + 1];

enum TestMode { MODE_CHASE, MODE_SWEEP, MODE_CORNERS, MODE_COLOURS, MODE_PLASMA, MODE_COUNT };
const char* const MODE_NAMES[MODE_COUNT] = { "CHASE", "SWEEP", "CORNERS", "COLOURS", "PLASMA" };

uint8_t  mode = MODE_CHASE;
uint8_t  brightness = DEFAULT_BRIGHTNESS;
uint32_t modeStartMs = 0;

// --- Mapping --------------------------------------------------------------
// (i, y) with (0, 0) = top-left as seen from the front  ->  index into leds[].
// i counts LEDs along the row from the left; with 30 LEDs/m strip that is the same as x.
uint16_t ledAt(uint16_t i, uint8_t y) {
  if (i >= LEDS_PER_ROW || y >= MATRIX_HEIGHT) return TOTAL_LEDS;  // safety pixel
  uint16_t row = FIRST_ROW_AT_BOTTOM ? (MATRIX_HEIGHT - 1 - y) : y;
  uint16_t col = FIRST_LED_AT_RIGHT  ? (LEDS_PER_ROW - 1 - i) : i;
  if (SERPENTINE && (row & 1)) col = LEDS_PER_ROW - 1 - col;
  return LED_OFFSET + row * LEDS_PER_ROW + col;
}

// Light pixel (x, y): every LED that sits behind it.
void setPixel(uint8_t x, uint8_t y, const CRGB& c) {
  for (uint16_t i = 0; i < LEDS_PER_ROW; i++)
    if ((2 * i + 1) * MATRIX_WIDTH / (2 * LEDS_PER_ROW) == x) leds[ledAt(i, y)] = c;
}

void clearMatrix() { fill_solid(leds, TOTAL_LEDS + 1, CRGB::Black); }

void fillMatrix(const CRGB& c) {
  fill_solid(leds + LED_OFFSET, NUM_PIXELS, c);
}

// --- Status ---------------------------------------------------------------
void printStatus() {
  // Estimated draw of the current frame after brightness scaling.
  uint32_t mW = calculate_unscaled_power_mW(leds, TOTAL_LEDS);
  uint32_t mA = (mW * FastLED.getBrightness() / 255) / SUPPLY_VOLTS;
  Serial.printf("[test %u %s] brightness %u/255, est. %lu mA (cap %d mA)\n",
                mode, MODE_NAMES[mode], brightness, (unsigned long)mA, MAX_MILLIAMPS);
}

void setMode(uint8_t m) {
  mode = m % MODE_COUNT;
  modeStartMs = millis();
  clearMatrix();
  Serial.printf("\n=== Test %u: %s ===\n", mode, MODE_NAMES[mode]);
  switch (mode) {
    case MODE_CHASE:   Serial.println("One LED walks the whole chain. It must travel along row 0, then snake down."); break;
    case MODE_SWEEP:   Serial.println("RED column moves left->right, then GREEN row moves top->bottom. Bars must be straight."); break;
    case MODE_CORNERS: Serial.println("Top-left RED, top-right GREEN, bottom-left BLUE, bottom-right WHITE."); break;
    case MODE_COLOURS: Serial.println("Full panel: red, green, blue, white. Watch for dim/pink far end = power drop."); break;
    case MODE_PLASMA:  Serial.println("Animated demo."); break;
  }
}

void setBrightness(int b) {
  brightness = constrain(b, 1, 255);
  FastLED.setBrightness(brightness);
  Serial.printf("brightness %u/255\n", brightness);
}

// --- Tests ----------------------------------------------------------------
void drawChase(uint32_t t) {
  fadeToBlackBy(leds, TOTAL_LEDS, 90);
  uint16_t i = (t / 40) % NUM_PIXELS;
  leds[LED_OFFSET + i] = CRGB::White;
}

void drawSweep(uint32_t t) {
  clearMatrix();
  uint16_t step = (t / 120) % (MATRIX_WIDTH + MATRIX_HEIGHT);
  if (step < MATRIX_WIDTH) {
    for (uint8_t y = 0; y < MATRIX_HEIGHT; y++) setPixel(step, y, CRGB::Red);
  } else {
    uint8_t row = step - MATRIX_WIDTH;
    for (uint8_t x = 0; x < MATRIX_WIDTH; x++) setPixel(x, row, CRGB::Green);
  }
}

void drawCorners() {
  clearMatrix();
  setPixel(0, 0, CRGB::Red);
  setPixel(MATRIX_WIDTH - 1, 0, CRGB::Green);
  setPixel(0, MATRIX_HEIGHT - 1, CRGB::Blue);
  setPixel(MATRIX_WIDTH - 1, MATRIX_HEIGHT - 1, CRGB::White);
}

void drawColours(uint32_t t) {
  static const CRGB   colours[4] = { CRGB::Red, CRGB::Green, CRGB::Blue, CRGB::White };
  static const char*  names[4]   = { "RED", "GREEN", "BLUE", "WHITE" };
  static int8_t last = -1;
  uint8_t i = (t / 2500) % 4;
  fillMatrix(colours[i]);
  if (t < 50) last = -1;               // mode was just (re)entered
  if (i != last) {
    last = i;
    Serial.printf("  showing %s  ", names[i]);
    printStatus();
  }
}

void drawPlasma(uint32_t t) {
  uint8_t tt = t / 12;
  for (uint8_t y = 0; y < MATRIX_HEIGHT; y++) {
    for (uint8_t x = 0; x < MATRIX_WIDTH; x++) {
      uint8_t v = sin8(x * 18 + tt) / 3 + sin8(y * 26 - tt * 2) / 3 + sin8((x + y) * 12 + tt / 2) / 3;
      setPixel(x, y, CHSV(v + tt, 255, 255));
    }
  }
}

// --- Input ----------------------------------------------------------------
void handleSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == 'n')                    setMode(mode + 1);
    else if (c == 'p')               setMode(mode + MODE_COUNT - 1);
    else if (c >= '0' && c < '0' + MODE_COUNT) setMode(c - '0');
    else if (c == '+' || c == '=')   setBrightness(brightness + 15);
    else if (c == '-')               setBrightness(brightness - 15);
    else if (c == '?')               printStatus();
  }
}

void handleButton() {
  static bool     wasDown = false;
  static uint32_t lastChangeMs = 0;
  bool down = digitalRead(BUTTON_PIN) == LOW;
  if (down != wasDown && millis() - lastChangeMs > 40) {
    lastChangeMs = millis();
    wasDown = down;
    if (down) setMode(mode + 1);
  }
}

// --- Arduino --------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(300);                         // let the supply settle before first frame
  pinMode(BUTTON_PIN, INPUT_PULLUP);

  FastLED.addLeds<LED_CHIPSET, DATA_PIN, COLOR_ORDER>(leds, TOTAL_LEDS)
         .setCorrection(LED_CORRECTION);
  FastLED.setMaxPowerInVoltsAndMilliamps(SUPPLY_VOLTS, MAX_MILLIAMPS);
  FastLED.setBrightness(brightness);
  clearMatrix();
  FastLED.show();

  Serial.println("\n16x9 LED matrix - hardware test");
  Serial.printf("%d LEDs on GPIO %d, power cap %d mA\n", TOTAL_LEDS, DATA_PIN, MAX_MILLIAMPS);
  Serial.println("Keys: n next, p previous, 0-4 pick test, + / - brightness, ? status");
  setMode(MODE_CHASE);
}

void loop() {
  handleSerial();
  handleButton();

  uint32_t t = millis() - modeStartMs;
  switch (mode) {
    case MODE_CHASE:   drawChase(t);   break;
    case MODE_SWEEP:   drawSweep(t);   break;
    case MODE_CORNERS: drawCorners();  break;
    case MODE_COLOURS: drawColours(t); break;
    case MODE_PLASMA:  drawPlasma(t);  break;
  }
  FastLED.show();
  delay(16);                          // ~60 fps
}
