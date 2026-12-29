// ---------------------------------------------------------------------------
// Whole-strip test: ESP32 + one uncut WS2812B strip (5 m x 30 LEDs/m = 150 LEDs)
//
// Wiring (input end of the strip, the end the arrows point away from):
//   strip GND  -> SMPS V-  AND  ESP32 GND   (shared ground is a must)
//   strip +5V  -> SMPS V+
//   strip DIN  -> ESP32 GPIO 18
//   Good to have, not a must: 330 ohm in the DIN wire, and a 1000 uF capacitor
//   across +5V / GND at the strip input (its stripe = GND side)
//   ESP32 powered from USB. Do NOT also connect SMPS +5V to the ESP32 5V pin.
//
// Tests (BOOT button = next, or type in the Serial Monitor at 115200):
//   0 CHASE    one dot walks LED 0 -> last, printing every 10th LED number
//   1 COLOURS  whole strip red, green, blue, white, 2 s each
//   2 RAINBOW  moving rainbow
//   3 COUNT    every 10th LED white, others dim blue: count to find a dead LED
//   4 SOLID    one colour on the whole strip
//   6 SINGLE   one LED only, picked with  l 150  (LEDs counted 1..NUM_LEDS)
//   7 AURORA   northern lights: green/teal/violet curtains drifting (starts here)
//   5 RAIN     pale-blue drops falling along the strip with fading trails
//   n = next  p = previous  0-7 = pick  + / - = brightness  ? = status
//   c FF8000   set the SOLID colour (hex RGB) and switch to it
//   h 160      set the SOLID colour by hue 0-255 (0 red, 96 green, 160 blue)
//
// Power: brightness is capped by MAX_MILLIAMPS below, so even full white stays
// inside a small supply and a strip still on its roll does not overheat.
// ---------------------------------------------------------------------------
#include <FastLED.h>

#define DATA_PIN       18
#define BUTTON_PIN     0
#define NUM_LEDS       148     // set this to your strip. Use the COUNT and SINGLE tests to find out (ours was sold as 150)
#define COLOR_ORDER    GRB     // if the RED step looks green, change to RGB
#define LED_CORRECTION 0xFF91A9  // white balance, tuned by eye on one strip. FastLED's usual value is 0xFFB0F0
#define MAX_MILLIAMPS  2000    // about 3 A in reality: FastLED's estimate is a third low
#define START_BRIGHT   255

CRGB leds[NUM_LEDS];
uint8_t mode = 0, bright = START_BRIGHT;
uint32_t modeStart = 0;
const char* NAMES[] = {"CHASE", "COLOURS", "RAINBOW", "COUNT", "SOLID", "RAIN", "SINGLE", "AURORA"};
const int MODES = 8;
#define START_MODE 7         // which mode runs at power-up
int pickLed = NUM_LEDS;      // 1-based LED number for SINGLE
struct Drop { float p, v; };
Drop drops[14];
CRGB solid = CRGB(255, 120, 0);

void setMode(int m) {
  mode = (m + MODES) % MODES; modeStart = millis();
  FastLED.clear();
  Serial.printf("\n=== Test %d: %s ===\n", (int)mode, NAMES[mode]);
  if (mode == 0) Serial.println("A white dot should travel the whole strip, start to end.");
  if (mode == 1) Serial.println("Red, green, blue, white. Pink or dim far end = power drop: feed power at both ends.");
  if (mode == 3) Serial.println("Every 10th LED is white. A dark or wrong one = bad LED or joint there.");
}

void status() {
  uint32_t mW = calculate_unscaled_power_mW(leds, NUM_LEDS);
  Serial.printf("[%s] mode %d, brightness %d/255, est. %lu mA (cap %d mA), %d LEDs\n",
                mode < MODES ? NAMES[mode] : "?", (int)mode, (int)bright,
                (unsigned long)(mW * bright / 255 / 5), (int)MAX_MILLIAMPS, (int)NUM_LEDS);
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  FastLED.addLeds<WS2812B, DATA_PIN, COLOR_ORDER>(leds, NUM_LEDS).setCorrection(LED_CORRECTION);
  FastLED.setMaxPowerInVoltsAndMilliamps(5, MAX_MILLIAMPS);
  FastLED.setBrightness(bright);
  delay(300);
  Serial.println("\nWhole-strip test ready. n/p/0-7/c/h/l/+/-/? or press BOOT.");
  setMode(START_MODE);
}

void loop() {
  uint32_t t = millis() - modeStart;

  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'n') setMode(mode + 1);
    else if (c == 'p') setMode(mode - 1);
    else if (c >= '0' && c <= '7') setMode(c - '0');
    else if (c == 'c') { long v = strtol(Serial.readStringUntil('\n').c_str(), NULL, 16);
                         solid = CRGB(v >> 16, (v >> 8) & 255, v & 255); setMode(4);
                         Serial.printf("colour %02X%02X%02X\n", solid.r, solid.g, solid.b); }
    else if (c == 'h') { solid = CHSV(Serial.readStringUntil('\n').toInt(), 255, 255); setMode(4);
                         Serial.printf("colour %02X%02X%02X\n", solid.r, solid.g, solid.b); }
    else if (c == '+') { bright = min(255, bright + 20); FastLED.setBrightness(bright); status(); }
    else if (c == '-') { bright = max(5, bright - 20); FastLED.setBrightness(bright); status(); }
    else if (c == '?') status();
    else if (c == 'l') {
      String arg = Serial.readStringUntil('\n');
      arg.trim();
      int n = arg.toInt();
      if (n < 1) n = 1;
      if (n > NUM_LEDS) n = NUM_LEDS;
      pickLed = n;
      setMode(6);
      Serial.printf("got '%s' -> LED %d of %d lit (white)\n", arg.c_str(), pickLed, (int)NUM_LEDS);
    }
  }
  static bool lastBtn = HIGH;
  bool btn = digitalRead(BUTTON_PIN);
  if (lastBtn == HIGH && btn == LOW) { setMode(mode + 1); delay(30); }
  lastBtn = btn;

  switch (mode) {
    case 0: {                                   // CHASE, 40 LEDs per second
      static int last = -1;
      int i = (t / 25) % NUM_LEDS;
      if (i != last) {
        FastLED.clear(); leds[i] = CRGB::White;
        if (i % 10 == 0) Serial.printf("LED %d\n", i);
        last = i;
      }
      break;
    }
    case 1: {                                   // COLOURS
      static const CRGB C[] = {CRGB::Red, CRGB::Green, CRGB::Blue, CRGB::White};
      static int last = -1;
      int k = (t / 2000) % 4;
      fill_solid(leds, NUM_LEDS, C[k]);
      if (k != last) { Serial.println(k == 0 ? "RED" : k == 1 ? "GREEN" : k == 2 ? "BLUE" : "WHITE"); last = k; }
      break;
    }
    case 2:                                     // RAINBOW
      fill_rainbow(leds, NUM_LEDS, t / 10, 255 / 30);
      break;
    case 3:                                     // COUNT
      for (int i = 0; i < NUM_LEDS; i++) leds[i] = (i % 10 == 0) ? CRGB::White : CRGB(0, 0, 25);
      break;
    case 4:                                     // SOLID
      fill_solid(leds, NUM_LEDS, solid);
      break;
    case 6:                                     // SINGLE
      FastLED.clear();
      if (pickLed >= 1 && pickLed <= NUM_LEDS) leds[pickLed - 1] = CRGB::White;
      break;
    case 7: {                                   // AURORA
      for (int i = 0; i < NUM_LEDS; i++) {
        // two noise layers drifting opposite ways make the curtains; a third sets the colour
        uint8_t a = inoise8(i * 22, t / 9);
        uint8_t b = inoise8(i * 41 + t / 14, 9000 + t / 13);
        uint8_t h = inoise8(i * 9, 30000 + t / 22);
        uint8_t v = scale8(qadd8(qsub8(a, 70), qsub8(a, 70)), 90 + scale8(b, 165));
        uint8_t hue = 88 + scale8(qsub8(h, 50), 130);      // green -> teal -> blue/violet
        leds[i] = CHSV(hue, 235, 10 + scale8(v, 245));     // +10: never fully dark
      }
      break;
    }
    case 5: {                                   // RAIN
      static bool ready = false;
      if (!ready) { for (auto &d : drops) d.p = -1; ready = true; }
      fadeToBlackBy(leds, NUM_LEDS, 28);
      for (auto &d : drops) {
        if (d.p < 0) {                          // idle: maybe start a new drop
          if (random8() < 6) { d.p = 0; d.v = 0.25f + random8(60) / 100.0f; }
          continue;
        }
        d.v += 0.004f;                          // falls a little faster as it goes
        d.p += d.v;
        if (d.p >= NUM_LEDS) { d.p = -1; continue; }
        leds[(int)d.p] = CRGB(150, 195, 255);
      }
      break;
    }
  }
  FastLED.show();
  delay(5);
}
