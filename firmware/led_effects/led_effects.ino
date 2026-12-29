// ---------------------------------------------------------------------------
// led_effects: 16 light effects for the curved 16 x 9 WS2812B display.
// The LED display simulator page runs the same effects with the same maths,
// so what you see there is what this shows.
//
// Controls
//   BOOT button      next effect
//   Serial Monitor   115200 baud, "Newline" line ending:
//     0 .. 15        pick an effect
//     t HELLO        text for effect 12
//     b 128          brightness 0-255
//     s 5            speed 1-10
//     h 40           colour shift 0-255
//     a + 32 hex     live music levels for effect 14, sent by music_sync\MusicSync.exe
//     V              start live pictures (effect 16), sent by screen_sync\ScreenSync.exe
//     w / W / X      Wi-Fi: list networks / join (sent by wifi_setup\WifiSetup.exe) / forget
//     ?              list effects and settings
//
// Needs the FastLED library (Library Manager: "FastLED").
// ---------------------------------------------------------------------------
#include <FastLED.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include <Preferences.h>
#include <time.h>
#include <sys/time.h>
#include "config.h"
#include "font5x7.h"
#include "image.h"
#include "types.h"

#define W MATRIX_WIDTH
#define H MATRIX_HEIGHT
#define N (W * H)

#define STRIP_LEDS (LEDS_PER_ROW * H + LED_OFFSET + LED_SPARE)

CRGB leds[STRIP_LEDS];
CRGB px[H][W];              // what an effect draws: x left to right, y top to bottom

uint8_t brightness = DEFAULT_BRIGHTNESS;
uint8_t speed = DEFAULT_SPEED;
uint8_t hueShift = 0;
uint8_t effect = START_EFFECT;
String text = DEFAULT_TEXT;

// --- mapping (same as led_matrix_test) --------------------------------------
// LED i of row y, counted from the left as seen from the front -> its number along the strip
uint16_t ledAt(uint16_t i, uint8_t y) {
  uint16_t row = FIRST_ROW_AT_BOTTOM ? (H - 1 - y) : y;
  uint16_t col = FIRST_LED_AT_RIGHT ? (LEDS_PER_ROW - 1 - i) : i;
  if (SERPENTINE && (row & 1)) col = LEDS_PER_ROW - 1 - col;
  return LED_OFFSET + row * LEDS_PER_ROW + col;
}
// the pixel (column) that LED i of a row belongs to
uint8_t colOf(uint16_t i) { return (2 * i + 1) * W / (2 * LEDS_PER_ROW); }

// --- helpers, the same as the simulator's ------------------------------------
float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }

CRGB hsv(float h, float s, float v) {          // h 0-255 wraps, s and v 0-255
  h = fmodf(h, 256.0f); if (h < 0) h += 256.0f;
  s = clampf(s, 0, 255) / 255.0f; v = clampf(v, 0, 255) / 255.0f;
  float hh = h / 256.0f * 6.0f; int i = (int)hh; float f = hh - i;
  float p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f)), r, g, b;
  switch (i) { case 0: r = v; g = t; b = p; break; case 1: r = q; g = v; b = p; break;
               case 2: r = p; g = v; b = t; break; case 3: r = p; g = q; b = v; break;
               case 4: r = t; g = p; b = v; break; default: r = v; g = p; b = q; }
  return CRGB(r * 255, g * 255, b * 255);
}

CRGB heatColor(uint8_t t) {
  uint8_t t192 = (t * 192) >> 8, ramp = (t192 & 63) << 2;
  if (t192 & 128) return CRGB(255, 255, ramp);
  if (t192 & 64) return CRGB(255, ramp, 0);
  return CRGB(ramp, 0, 0);
}

float hash3(int i, int j, int k) {
  int32_t v = (int32_t)((uint32_t)i * 73856093u) ^ (int32_t)((uint32_t)j * 19349663u) ^ (int32_t)((uint32_t)k * 83492791u);
  return (v & 1023) / 1023.0f;
}
float smooth(float a) { return a * a * (3 - 2 * a); }
float lerpf(float a, float b, float t) { return a + (b - a) * t; }
float noise3(float x, float y, float z) {
  int xi = floorf(x), yi = floorf(y), zi = floorf(z);
  float u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi);
  #define C(dx, dy, dz) hash3(xi + dx, yi + dy, zi + dz)
  return lerpf(lerpf(lerpf(C(0,0,0), C(1,0,0), u), lerpf(C(0,1,0), C(1,1,0), u), v),
               lerpf(lerpf(C(0,0,1), C(1,0,1), u), lerpf(C(0,1,1), C(1,1,1), u), v), w);
  #undef C
}
int rnd(int n) { return random(n); }
float frand() { return random(100000) / 100000.0f; }

void setPx(int x, int y, CRGB c) { if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c; }
void addPx(int x, int y, CRGB c) { px[y][x] += c; }     // saturating add
void fadeAll(uint8_t keep) { for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) px[y][x].nscale8(keep); }
void clearAll() { for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) px[y][x] = CRGB::Black; }

// time, scaled by the speed setting, in ms
float tt = 0, dtS = 0, acc = 0;
int ticks(float ms) {
  acc += dtS; int n = 0;
  while (acc >= ms && n < 4) { acc -= ms; n++; }
  if (acc > ms) acc = 0;
  return n;
}

// --- effect state --------------------------------------------------------------
uint8_t heat[W][H];
int rainPos[W], rainPer[W], rainCnt[W];
Ripple ripples[3];
Comet comets[5];
uint8_t life[N], lifeAge[N]; int lifeGen, lifeSame, lifeLast;
float barLvl[W], barPk[W];
float liveLvl[16]; uint32_t liveAt = 0, liveCount = 0, liveBad = 0;   // music levels from the PC, and when they last came
int textOff; String textShown = "\x01";
int imgFrame; float imgAcc;

void spawnComet(Comet &c, bool anywhere) {
  c.y = rnd(H); c.vx = (0.25f + frand() * 0.45f) * (rnd(2) ? 1 : -1);
  c.x = anywhere ? rnd(W) : (c.vx > 0 ? -1 : W); c.h = rnd(96);
}
void seedLife() {
  for (int i = 0; i < N; i++) { life[i] = frand() < 0.35f; lifeAge[i] = 0; }
  lifeGen = 0; lifeSame = 0; lifeLast = -1;
}

const char *NAMES[] = {"Rainbow", "Plasma", "Fire", "Aurora", "Matrix rain", "Twinkle", "Ripples", "Comets",
                       "Game of Life", "Lava lamp", "Mood lamp", "Warm white", "Scrolling text", "Clock", "Audio bars", "Your image", "PC screen"};
const uint8_t BASE[] = {0, 0, 0, 96, 96, 140, 150, 0, 80, 0, 16, 0, 20, 140, 96, 0, 0};
const bool NO_SPEED[] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1};
#define NUM_EFFECTS 17

// --- live pictures from the PC ------------------------------------------------
// "V" at 115200 switches the port to VIDEO_BAUD. Then each frame is A5 5A C3, W*H RGB bytes
// (row by row from the top left, already linear), and a 16-bit sum of those bytes, low byte first.
// Header A5 5A C4 instead: one brightness byte comes before the colours and is part of the sum (LED Studio).
// 1.5 s without a good frame: back to 115200 and to the effect that was on before.
#define VIDEO_BAUD 460800
bool video = false;
bool vExt = false;                   // this frame carries a brightness byte
uint8_t vBuf[N * 3 + 3], effectBefore = START_EFFECT;
CRGB vFrame[N];
int vPos = -3;                       // -3..-1 = waiting for the header bytes
uint32_t vAt = 0, vCount = 0, vBad = 0;
// The same frames, and the "a..." music lines, also come as single UDP packets over Wi-Fi.
#define NET_PORT 7777
WiFiUDP udp;
Preferences prefs;
String wifiName;
bool netOpen = false, netVideo = false;
uint32_t netAt = 0;

void initEffect() {
  acc = 0; clearAll();
  switch (effect) {
    case 2: memset(heat, 0, sizeof heat); break;
    case 4: for (int x = 0; x < W; x++) { rainPos[x] = -rnd(12); rainPer[x] = 1 + rnd(2); rainCnt[x] = 0; } break;
    case 6: for (int i = 0; i < 3; i++) ripples[i] = {(float)rnd(W), (float)rnd(H), i * 4.0f, (uint8_t)rnd(256)}; break;
    case 7: for (auto &c : comets) spawnComet(c, true); break;
    case 8: seedLife(); break;
    case 12: textShown = "\x01"; break;
    case 14: for (int i = 0; i < W; i++) { barLvl[i] = 0; barPk[i] = 0; } break;
    case 15: imgFrame = 0; imgAcc = 0; break;
  }
}

const uint8_t DIG[10][5] = {{7,5,5,5,7},{2,6,2,2,7},{7,1,7,4,7},{7,1,7,1,7},{5,5,7,1,1},{7,4,7,1,7},{7,4,7,5,7},{7,1,1,1,1},{7,5,7,5,7},{7,5,7,1,7}};
uint32_t clockBase = 0;   // seconds since midnight at millis() == 0, used without Wi-Fi

void runEffect(float b) {
  switch (effect) {
  case 0:  // Rainbow
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) setPx(x, y, hsv(b + x * 12 + y * 6 - tt * 0.06f, 255, 255));
    break;
  case 1: { // Plasma
    float t = tt * 0.0012f;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float v = (sinf(x * 0.45f + t) + sinf(y * 0.65f - 2 * t) + sinf((x + y) * 0.3f + t / 2)) / 3;
      setPx(x, y, hsv(b + (v * 0.5f + 0.5f) * 255 + tt * 0.01f, 255, 255));
    }
  } break;
  case 2:  // Fire
    for (int n = ticks(30); n > 0; n--) for (int x = 0; x < W; x++) {
      uint8_t *h = heat[x];
      for (int k = 0; k < H; k++) h[k] = max(0, h[k] - rnd(550 / H + 2));
      for (int k = H - 1; k >= 2; k--) h[k] = (h[k - 1] + 2 * h[k - 2]) / 3;
      if (rnd(256) < 120) { int k = rnd(3); h[k] = min(255, h[k] + 160 + rnd(96)); }
    }
    for (int x = 0; x < W; x++) for (int k = 0; k < H; k++) setPx(x, H - 1 - k, heatColor(heat[x][k]));
    break;
  case 3: { // Aurora
    float t = tt * 0.00025f;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float n = noise3(x * 0.16f + t * 2, y * 0.28f, t), band = max(0.0f, 1 - fabsf(n - 0.5f) * 4);
      setPx(x, y, hsv(b + n * 70 - 20, 220, powf(band, 1.5f) * 255));
    }
  } break;
  case 4:  // Matrix rain
    for (int n = ticks(60); n > 0; n--) {
      fadeAll(204);
      for (int x = 0; x < W; x++) {
        if (++rainCnt[x] >= rainPer[x]) { rainCnt[x] = 0; if (++rainPos[x] >= H + 4) { rainPos[x] = -rnd(10); rainPer[x] = 1 + rnd(2); } }
        if (rainPos[x] >= 0 && rainPos[x] < H) setPx(x, rainPos[x], hsv(b, 140, 255));
      }
    }
    break;
  case 5:  // Twinkle
    for (int n = ticks(40); n > 0; n--) { fadeAll(230); if (frand() < 0.7f) setPx(rnd(W), rnd(H), hsv(b + rnd(64), 170, 255)); }
    break;
  case 6:  // Ripples
    for (int n = ticks(30); n > 0; n--) for (auto &q : ripples) { q.r += 0.15f; if (q.r > 12) q = {(float)rnd(W), (float)rnd(H), 0, (uint8_t)rnd(256)}; }
    clearAll();
    for (auto &q : ripples) for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float d = hypotf(x - q.cx, (y - q.cy) * 1.1f), v = max(0.0f, 1 - fabsf(d - q.r) / 1.3f) * max(0.0f, 1 - q.r / 12);
      if (v > 0) addPx(x, y, hsv(b + q.h, 255, v * 255));
    }
    break;
  case 7:  // Comets
    for (int n = ticks(30); n > 0; n--) {
      fadeAll(200);
      for (auto &c : comets) {
        c.x += c.vx;
        if (c.x < -3 || c.x > W + 2) spawnComet(c, false);
        int xi = lroundf(c.x);
        if (xi >= 0 && xi < W) setPx(xi, c.y, hsv(b + c.h, 200, 255));
      }
    }
    break;
  case 8:  // Game of Life
    for (int n = ticks(220); n > 0; n--) {
      static uint8_t nx[N]; int count = 0;
      for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
        int k = 0;
        for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) if (dx || dy) k += life[((y + dy + H) % H) * W + (x + dx + W) % W];
        int i = y * W + x; bool live = life[i] ? (k == 2 || k == 3) : k == 3;
        nx[i] = live; lifeAge[i] = live ? min(30, lifeAge[i] + 1) : 0; count += live;
      }
      memcpy(life, nx, N); lifeGen++;
      lifeSame = count == lifeLast ? lifeSame + 1 : 0; lifeLast = count;
      if (lifeSame > 10 || lifeGen > 160 || count == 0) seedLife();
      for (int i = 0; i < N; i++) { int x = i % W, y = i / W; if (life[i]) setPx(x, y, hsv(b + lifeAge[i] * 5, 200, 255)); else px[y][x].nscale8(128); }
    }
    break;
  case 9: { // Lava lamp
    const float A[] = {0.9f, 1.3f, 0.7f, 1.1f}, P[] = {0, 1.7f, 3.1f, 4.4f}, B[] = {1.1f, 0.8f, 1.4f, 0.6f}, Q[] = {0.5f, 2.2f, 1.1f, 3.7f};
    float t = tt * 0.0006f, cx[4], cy[4];
    for (int i = 0; i < 4; i++) { cx[i] = 7.5f + 6.5f * sinf(t * A[i] + P[i]); cy[i] = 4 + 3.6f * sinf(t * B[i] + Q[i]); }
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float f = 0;
      for (int i = 0; i < 4; i++) f += 5.3f / ((x - cx[i]) * (x - cx[i]) + (y - cy[i]) * (y - cy[i]) + 0.5f);
      float v = clampf((f - 0.7f) * 1.5f, 0, 1);
      setPx(x, y, hsv(b + min(f, 3.0f) * 12, 255, 40 + v * 215));
    }
  } break;
  case 10: { // Mood lamp
    float v = 0.75f + 0.25f * sinf(tt * 0.0015f), h = b + 12 * sinf(tt * 0.0003f);
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) setPx(x, y, hsv(h, 200, v * 255 * (1 - 0.25f * y / (H - 1))));
  } break;
  case 11: // Warm white
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) px[y][x] = CRGB(255, 170, 90);
    break;
  case 12: { // Scrolling text
    int len = text.length() * 6;
    if (textShown != text) { textShown = text; textOff = 0; }
    for (int n = ticks(80); n > 0; n--) if (++textOff >= len + W) textOff = 0;
    clearAll();
    for (int x = 0; x < W; x++) {
      int i = textOff + x - W; if (i < 0 || i >= len) continue;
      int ch = i / 6, k = i % 6; if (k == 5) continue;
      int c = (uint8_t)text[ch] - 32; if (c < 0 || c > 94) c = 31;
      uint8_t col = pgm_read_byte(&FONT5X7[c * 5 + k]);
      for (int r = 0; r < 7; r++) if ((col >> r) & 1) setPx(x, r + 1, hsv(b + i * 3, 220, 255));
    }
  } break;
  case 13: { // Clock
    int hh, mm, ss; struct tm ti;
    if (strlen(WIFI_SSID) && getLocalTime(&ti, 0)) { hh = ti.tm_hour; mm = ti.tm_min; ss = ti.tm_sec; }
    else { uint32_t s = (clockBase + millis() / 1000) % 86400; hh = s / 3600; mm = s / 60 % 60; ss = s % 60; }
    clearAll();
    CRGB c = hsv(b, 180, 255);
    auto dig = [&](int n, int x0) { for (int r = 0; r < 5; r++) for (int k = 0; k < 3; k++) if ((DIG[n][r] >> (2 - k)) & 1) setPx(x0 + k, r + 2, c); };
    dig(hh / 10, 0); dig(hh % 10, 4); dig(mm / 10, 8); dig(mm % 10, 12);
    if (millis() % 1000 < 500) { setPx(7, 3, c); setPx(7, 5, c); }
    for (int x = 0; x <= ss * W / 60; x++) setPx(x, 8, hsv(b, 180, 60));
  } break;
  case 14: { // Audio bars: live music from MusicSync.exe on the PC, or a made-up beat without it
    bool live = liveAt && millis() - liveAt < 1000;
    for (int n = ticks(live ? 20 : 40); n > 0; n--) {
      float beat = powf(max(0.0f, sinf(tt * 0.0075f)), 8);
      for (int i = 0; i < W; i++) {
        float target = (0.35f + 0.3f * sinf(tt * 0.004f + i * 0.7f) + 0.25f * sinf(tt * 0.0023f - i * 1.3f)) * (0.55f + 0.45f * beat) + frand() * 0.15f;
        if (live) target = liveLvl[i * 16 / W];
        target = clampf(target, 0, 1);
        barLvl[i] += (target - barLvl[i]) * (live ? 0.8f : 0.45f);
        barPk[i] = barLvl[i] * H > barPk[i] ? barLvl[i] * H : max(0.0f, barPk[i] - (live ? 0.08f : 0.15f));
      }
    }
    clearAll();
    for (int i = 0; i < W; i++) {
      int h = lroundf(barLvl[i] * H);
      for (int k = 0; k < h; k++) setPx(i, H - 1 - k, hsv(b - k * 11, 255, 255));
      if (!live || barPk[i] > 0.2f) setPx(i, H - 1 - min(H - 1, (int)barPk[i]), CRGB(200, 200, 200));
    }
  } break;
  case 15: { // Your image
    imgAcc += dtS;
    while (imgAcc >= IMAGE_MS[imgFrame]) { imgAcc -= IMAGE_MS[imgFrame]; imgFrame = (imgFrame + 1) % IMAGE_FRAMES; }
    const uint8_t *d = IMAGE_RGB[imgFrame];
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      int i = (y * W + x) * 3;
      px[y][x] = CRGB(pgm_read_byte(d + i), pgm_read_byte(d + i + 1), pgm_read_byte(d + i + 2));
    }
  } break;
  case 16: // PC screen
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) px[y][x] = vFrame[y * W + x];
    break;
  }
}

// --- controls -----------------------------------------------------------------
void setEffect(int e) {
  effect = (e % NUM_EFFECTS + NUM_EFFECTS) % NUM_EFFECTS;
  if (effect == 16 && !video && !netVideo) effect = e < 0 ? 15 : 0;     // nothing to show without ScreenSync.exe
  initEffect();
  setBright(brightness);
  Serial.printf("Effect %d: %s\n", effect, NAMES[effect]);
}
void help() {
  Serial.println(F("\nEffects:"));
  for (int i = 0; i < NUM_EFFECTS; i++) Serial.printf("  %2d  %s%s\n", i, NAMES[i], i == effect ? "   <- now" : "");
  Serial.printf("Brightness %d (b 0-255), speed %d (s 1-10), colour shift %d (h 0-255)\n", brightness, speed, hueShift);
  Serial.printf("Text: \"%s\" (t your text)\nPower cap: %d mA in config.h\n", text.c_str(), MAX_MILLIAMPS);
  Serial.printf("Music from the PC: %lu updates, %lu damaged, last %ld ms ago\n", (unsigned long)liveCount, (unsigned long)liveBad, liveAt ? (long)(millis() - liveAt) : -1L);
  Serial.printf("Wi-Fi: %s%s%s\n", wifiName.length() ? wifiName.c_str() : "not set up (run WifiSetup.exe)", WiFi.status() == WL_CONNECTED ? ", address " : wifiName.length() ? ", not connected" : "", WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString().c_str() : "");
  Serial.printf("Screen from the PC: %lu pictures, %lu damaged\n", (unsigned long)vCount, (unsigned long)vBad);
}
void setBright(uint8_t b) { static int was = -1; if (b != was) { was = b; FastLED.setBrightness(b); } }
bool takeFrame(const uint8_t *b, bool ext) {   // [brightness], W*H RGB bytes, 16-bit sum
  int n = N * 3 + ext; uint16_t sum = 0; for (int i = 0; i < n; i++) sum += b[i];
  if (sum != (b[n] | b[n + 1] << 8)) { vBad++; return false; }
  memcpy((void *)vFrame, b + ext, N * 3); vCount++;
  setBright(ext && effect == 16 ? b[0] : brightness);
  return true;
}
bool takeMusic(const char *s, int len) {  // "a" + 32 hex digits
  if (len != 33) { liveBad++; return false; }
  for (int i = 0; i < 16; i++) { char h[3] = {s[1 + i * 2], s[2 + i * 2], 0}; liveLvl[i] = strtol(h, NULL, 16) / 255.0f; }
  liveAt = millis(); liveCount++;
  return true;
}
void wifiBegin(const String &name, const String &pass) {
  wifiName = name;
  WiFi.mode(WIFI_STA); WiFi.setSleep(false);         // no sleep: short delays matter here
  WiFi.setAutoReconnect(true);
  WiFi.begin(name.c_str(), pass.length() ? pass.c_str() : NULL);   // connects in the background
  configTzTime(TIMEZONE, "pool.ntp.org", "time.google.com");
}
void wifiScan() {
  WiFi.mode(WIFI_STA); WiFi.disconnect(); delay(100);
  int n = WiFi.scanNetworks();
  for (int i = 0; i < n; i++) {
    bool seen = !WiFi.SSID(i).length();
    for (int k = 0; k < i; k++) if (WiFi.SSID(k) == WiFi.SSID(i)) seen = true;
    if (!seen) Serial.printf("NET\t%s\t%d\t%d\n", WiFi.SSID(i).c_str(), (int)WiFi.RSSI(i), WiFi.encryptionType(i) == WIFI_AUTH_OPEN ? 0 : 1);
  }
  WiFi.scanDelete(); Serial.println("NET END");
  wifiStart();
}
void wifiStart() {                        // the network saved by Wi-Fi Setup, or the one in config.h
  prefs.begin("wifi", true); String n = prefs.getString("name", WIFI_SSID), p = prefs.getString("pass", WIFI_PASSWORD); prefs.end();
  if (n.length()) wifiBegin(n, p);
}
void wifiJoin(const String &name, const String &pass) {
  WiFi.disconnect(); delay(100); wifiBegin(name, pass);
  for (int i = 0; i < 200 && WiFi.status() != WL_CONNECTED; i++) delay(100);
  if (WiFi.status() == WL_CONNECTED) {
    prefs.begin("wifi", false); prefs.putString("name", name); prefs.putString("pass", pass); prefs.end();
    Serial.printf("WIFI OK %s\n", WiFi.localIP().toString().c_str());
  } else { Serial.println("WIFI FAIL"); WiFi.disconnect(); wifiStart(); }
}
void handleNet() {
  static uint8_t buf[N * 3 + 8];
  bool up = WiFi.status() == WL_CONNECTED;
  if (up && !netOpen) { netOpen = udp.begin(NET_PORT); if (!video) Serial.printf("Wi-Fi: on %s, address %s\n", wifiName.c_str(), WiFi.localIP().toString().c_str()); }
  if (!up && netOpen) { udp.stop(); netOpen = false; }
  for (int k = 0; netOpen && k < 8 && udp.parsePacket() > 0; k++) {
    int len = udp.read(buf, sizeof buf);
    if (len > 3 && buf[0] == 0xA5 && buf[1] == 0x5A && ((buf[2] == 0xC3 && len == N * 3 + 5) || (buf[2] == 0xC4 && len == N * 3 + 6))) {
      if (video || !takeFrame(buf + 3, buf[2] == 0xC4)) continue;    // the cable wins
      netAt = millis();
      if (!netVideo) { netVideo = true; if (effect != 16) effectBefore = effect; effect = 16; initEffect(); }
    } else if (len > 0 && buf[0] == 'a') {
      bool fresh = !liveAt || millis() - liveAt > 4000;
      if (takeMusic((char *)buf, len) && fresh && effect != 14) setEffect(14);
    } else if (len == 4 && !memcmp(buf, "LED?", 4)) {
      udp.beginPacket(udp.remoteIP(), udp.remotePort());
      udp.printf("LED! pictures %lu damaged %lu music %lu signal %d v2", (unsigned long)vCount, (unsigned long)(vBad + liveBad), (unsigned long)liveCount, (int)WiFi.RSSI());
      udp.endPacket();
    }
  }
  if (netVideo && millis() - netAt > 4000) { netVideo = false; if (effect == 16 && !video) setEffect(effectBefore); }
}
void startVideo() {
  Serial.println("VIDEO OK v2"); Serial.flush();   // v2 = understands frames with a brightness byte
  if (effect != 16) effectBefore = effect;
  memset(vFrame, 0, sizeof vFrame);
  video = true; vPos = -3; vAt = millis(); vCount = vBad = 0;
  Serial.updateBaudRate(VIDEO_BAUD);
  effect = 16; initEffect();
}
void handleVideo() {
  static const uint8_t HEAD[3] = {0xA5, 0x5A, 0xC3};
  while (Serial.available()) {
    uint8_t c = Serial.read();
    if (vPos == -1 && (c == 0xC3 || c == 0xC4)) { vPos = 0; vExt = c == 0xC4; continue; }
    if (vPos < 0) { vPos = c == HEAD[vPos + 3] ? vPos + 1 : c == HEAD[0] ? -2 : -3; continue; }
    vBuf[vPos++] = c;
    if (vPos < N * 3 + 2 + vExt) continue;
    vPos = -3;
    if (takeFrame(vBuf, vExt)) vAt = millis();
  }
  if (millis() - vAt > 1500) {
    video = false; Serial.updateBaudRate(115200);
    if (effect == 16) setEffect(effectBefore);
  }
}
void handleSerial() {
  if (video) { handleVideo(); return; }
  static String line;
  while (Serial.available()) {
    char c = Serial.read();
    if (c != '\n' && c != '\r') { if (line.length() < 110) line += c; continue; }
    line.trim();
    if (!line.length()) continue;
    char k = line[0]; String arg = line.substring(1); arg.trim();
    if (k == 'a') takeMusic(line.c_str(), line.length());   // no reply: this arrives 50 times a second
    else if (isdigit(k)) setEffect(line.toInt());
    else if (k == 't') { text = arg.length() ? arg : String(" "); Serial.printf("Text: \"%s\"\n", text.c_str()); }
    else if (k == 'b') { brightness = constrain(arg.toInt(), 0, 255); setBright(brightness); Serial.printf("Brightness %d\n", brightness); }
    else if (k == 's') { speed = constrain(arg.toInt(), 1, 10); Serial.printf("Speed %d\n", speed); }
    else if (k == 'h') { hueShift = constrain(arg.toInt(), 0, 255); Serial.printf("Colour shift %d\n", hueShift); }
    else if (k == 'V') { line = ""; startVideo(); return; }
    else if (k == 'w') wifiScan();
    else if (k == 'W') { int t = line.indexOf('\t'); if (t > 1) wifiJoin(line.substring(1, t), line.substring(t + 1)); else Serial.println("WIFI FAIL"); }
    else if (k == 'X') { prefs.begin("wifi", false); prefs.clear(); prefs.end(); WiFi.disconnect(); wifiName = ""; Serial.println("Wi-Fi forgotten"); }
    else if (k == 'n') setEffect(effect + 1);
    else if (k == 'p') setEffect(effect - 1);
    else help();
    line = "";
  }
}
void handleButton() {
  static bool was = HIGH; static uint32_t at = 0;
  bool now = digitalRead(BUTTON_PIN);
  if (now != was && millis() - at > 40) { at = millis(); was = now; if (now == LOW) setEffect(effect + 1); }
}

// --- setup and loop ---------------------------------------------------------------
void setup() {
  Serial.setRxBufferSize(2048);
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  randomSeed(esp_random());
  FastLED.addLeds<LED_CHIPSET, DATA_PIN, COLOR_ORDER>(leds, STRIP_LEDS).setCorrection(LED_CORRECTION);
  FastLED.setMaxPowerInVoltsAndMilliamps(SUPPLY_VOLTS, MAX_MILLIAMPS);
  setBright(brightness);
  FastLED.clear(true);

  // clock: compile time to start with, Wi-Fi time if configured
  const char *t = __TIME__;   // "hh:mm:ss"
  clockBase = ((t[0] - '0') * 10 + t[1] - '0') * 3600 + ((t[3] - '0') * 10 + t[4] - '0') * 60 + (t[6] - '0') * 10 + t[7] - '0';
  wifiStart();

  Serial.printf("\nled_effects: %d x %d, %d LEDs, cap %d mA. Type ? for help.\n", W, H, LEDS_PER_ROW * H, MAX_MILLIAMPS);
  setEffect(effect);
}

void loop() {
  static uint32_t last = millis(), cycleAt = millis();
  uint32_t now = millis();
  float dt = min<uint32_t>(100, now - last); last = now;
  handleSerial();
  handleNet();
  handleButton();
  if (AUTO_CYCLE_SECONDS && !video && !netVideo && now - cycleAt > AUTO_CYCLE_SECONDS * 1000UL) { cycleAt = now; setEffect(effect + 1); }

  dtS = dt * (NO_SPEED[effect] ? 5 : speed) / 5.0f;
  tt += dtS;
  runEffect(BASE[effect] + hueShift);
  for (int y = 0; y < H; y++) for (int i = 0; i < LEDS_PER_ROW; i++) leds[ledAt(i, y)] = px[y][colOf(i)];
  FastLED.show();
  delay(video || netVideo ? 1 : 8);
}
