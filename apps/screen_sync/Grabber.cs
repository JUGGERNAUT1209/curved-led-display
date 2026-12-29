// The PC screen averaged down to 16 x 9. Used by Screen Sync and LED Studio.
using System;
using System.Runtime.InteropServices;

// Copies the screen to a small bitmap, then averages it down to one colour per LED.
class Grabber : IDisposable {
  public const int W = 16, H = 9, S = 20, BW = W * S, BH = H * S;      // 20 x 20 samples per LED
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr w);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr w, IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr dc, int mode);
  [DllImport("gdi32.dll", SetLastError = true)] static extern bool StretchBlt(IntPtr d, int x, int y, int w, int h, IntPtr s, int sx, int sy, int sw, int sh, int rop);
  [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, int[] bmi, int usage, out IntPtr bits, IntPtr sec, int off);
  [DllImport("gdi32.dll")] static extern bool GdiFlush();
  IntPtr mem, bmp, old, bits;
  public byte[] Pix = new byte[BW * BH * 4];
  public float[] Led = new float[W * H * 3];      // smoothed, linear light, 0-1
  public float Boost = 1.25f;                     // colour strength
  float[] lin = new float[256];
  public Grabber() {
    for (int i = 0; i < 256; i++) lin[i] = (float)Math.Pow(i / 255.0, 2.2);   // screens are gamma coded, LEDs are not
    mem = CreateCompatibleDC(IntPtr.Zero);
    bmp = CreateDIBSection(mem, new int[] { 40, BW, -BH, 1 | 32 << 16, 0, 0, 0, 0, 0, 0 }, 0, out bits, IntPtr.Zero, 0);
    if (bmp == IntPtr.Zero) throw new Exception("cannot make the bitmap");
    old = SelectObject(mem, bmp); SetStretchBltMode(mem, 3);
  }
  public void Grab(System.Drawing.Rectangle r) {
    int w = r.Width, h = r.Height;                 // the middle 16:9 part of screens with another shape
    if (w * H > h * W) w = h * W / H; else h = w * H / W;
    IntPtr dc = GetDC(IntPtr.Zero);
    bool ok = StretchBlt(mem, 0, 0, BW, BH, dc, r.X + (r.Width - w) / 2, r.Y + (r.Height - h) / 2, w, h, 0x00CC0020);
    ReleaseDC(IntPtr.Zero, dc);
    if (!ok) throw new Exception("Windows won't let me see the screen right now (locked or an admin prompt?).");
    GdiFlush(); Marshal.Copy(bits, Pix, 0, Pix.Length);
  }
  public void Reduce(float follow) {
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float r = 0, g = 0, b = 0;
      for (int j = 0; j < S; j++) {
        int p = ((y * S + j) * BW + x * S) * 4;
        for (int i = 0; i < S; i++, p += 4) { b += lin[Pix[p]]; g += lin[Pix[p + 1]]; r += lin[Pix[p + 2]]; }
      }
      const float k = 1f / (S * S); r *= k; g *= k; b *= k;
      float l = 0.3f * r + 0.6f * g + 0.1f * b;    // averaging dulls colours: give some back
      int o = (y * W + x) * 3; Mix(o, r, l, follow); Mix(o + 1, g, l, follow); Mix(o + 2, b, l, follow);
    }
  }
  void Mix(int o, float v, float l, float follow) {
    v = Math.Max(0, Math.Min(1, l + (v - l) * Boost)); Led[o] += (v - Led[o]) * follow;
  }
  public void Fill(byte[] f) {                     // header, 432 colour bytes, sum
    f[0] = 0xA5; f[1] = 0x5A; f[2] = 0xC3; int sum = 0;
    for (int i = 0; i < Led.Length; i++) { f[3 + i] = (byte)(Led[i] * 255 + 0.5f); sum += f[3 + i]; }
    f[3 + Led.Length] = (byte)sum; f[4 + Led.Length] = (byte)(sum >> 8);
  }
  public void Dispose() { SelectObject(mem, old); DeleteObject(bmp); DeleteDC(mem); }
}
