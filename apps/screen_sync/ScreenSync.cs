// Screen Sync: shows this PC's screen on the 16 x 9 LED display, live over USB or Wi-Fi (led_effects, effect 16).
// The picture goes only to the ESP32; nothing is saved. Build with build.bat.
//   ScreenSync.exe                 main screen, until the window is closed
//   ScreenSync.exe --screen 2      another screen        --wifi / --usb   choose the connection
//   ScreenSync.exe --seconds 10    stop by itself        --dry         do not open the port
//   ScreenSync.exe --selftest      check the picture maths with a made-up picture
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

static class Program {
  [DllImport("winmm.dll")] static extern int timeBeginPeriod(int ms);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  static int SelfTest() {
    int bad = 0; var g = new Grabber(); var f = new byte[Grabber.W * Grabber.H * 3 + 5];
    for (int y = 0; y < Grabber.BH; y++) for (int x = 0; x < Grabber.BW; x++) {
      int p = (y * Grabber.BW + x) * 4, n = y / Grabber.S * Grabber.W + x / Grabber.S;   // one grey per LED: value = LED number
      g.Pix[p] = g.Pix[p + 1] = g.Pix[p + 2] = (byte)(100 + n);
    }
    g.Reduce(1); g.Fill(f);
    for (int n = 0; n < 144; n++) for (int c = 0; c < 3; c++)
      if (Math.Abs(f[3 + n * 3 + c] - 255 * Math.Pow((100 + n) / 255.0, 2.2)) > 1) bad++;
    Console.WriteLine("every LED gets its own part of the picture: " + (bad == 0 ? "ok" : bad + " WRONG"));
    for (int i = 0; i < g.Pix.Length; i += 4) { g.Pix[i] = 0; g.Pix[i + 1] = 0; g.Pix[i + 2] = 255; }
    g.Reduce(1); g.Fill(f); bool red = f[3] == 255 && f[4] == 0 && f[5] == 0;
    Console.WriteLine("red stays red: " + (red ? "ok" : "WRONG")); if (!red) bad++;
    return bad;
  }
  static int Main(string[] args) {
    SetProcessDPIAware(); double seconds = 0; bool dry = false; int screen = 0;
    for (int i = 0; i < args.Length; i++) {
      if (args[i] == "--selftest") return SelfTest();
      if (args[i] == "--dry") dry = true;
      int used = LedLink.Arg(args, i); if (used > 0) { i += used - 1; continue; }
      if (args[i] == "--screen" && i + 1 < args.Length) screen = int.Parse(args[++i]);
      if (args[i] == "--seconds" && i + 1 < args.Length) seconds = double.Parse(args[++i]);
    }
    timeBeginPeriod(1); bool live = !Console.IsOutputRedirected;
    Console.WriteLine("Screen Sync: the LEDs show your screen. Close this window to stop.");
    var all = Screen.AllScreens;
    for (int i = 0; i < all.Length; i++) Console.WriteLine("  screen {0}: {1} x {2}{3}", i + 1, all[i].Bounds.Width, all[i].Bounds.Height, all[i].Primary ? " (main)" : "");
    var g = new Grabber(); var f = new byte[Grabber.W * Grabber.H * 3 + 5]; LedLink sp = null; string said = "";
    var clock = Stopwatch.StartNew(); long next = 0, frames = 0; double work = 0, t0 = 0, mark = 0; long markFrames = 0;
    while (seconds <= 0 || clock.Elapsed.TotalSeconds < seconds) {
      try {
        if (!dry && sp == null) { sp = new LedLink(true); next = clock.ElapsedMilliseconds; }
        t0 = clock.Elapsed.TotalMilliseconds;
        var s = screen > 0 && screen <= Screen.AllScreens.Length ? Screen.AllScreens[screen - 1] : Screen.PrimaryScreen;
        g.Grab(s.Bounds); g.Reduce(0.65f); g.Fill(f); work += clock.Elapsed.TotalMilliseconds - t0;
        if (sp != null) { sp.Send(f); }
        frames++; said = "";
        if (live && clock.Elapsed.TotalSeconds - mark > 1) {
          Console.Write("\r  {0:0} pictures a second   ", (frames - markFrames) / (clock.Elapsed.TotalSeconds - mark)); mark = clock.Elapsed.TotalSeconds; markFrames = frames;
        }
        next = Math.Max(next + 20, clock.ElapsedMilliseconds - 20);
        int wait = (int)(next - clock.ElapsedMilliseconds); if (wait > 0) Thread.Sleep(wait);
      } catch (Exception e) {                      // cable pulled, screen locked: say so once, keep trying
        if (e.Message != said) Console.WriteLine("\r" + e.Message + " Trying again...          "); said = e.Message;
        if (sp != null) { try { sp.Dispose(); } catch { } sp = null; }
        Thread.Sleep(1500);
      }
    }
    Console.WriteLine("\r{0} pictures in {1:0.0} s, {2:0.0} ms each to capture", frames, clock.Elapsed.TotalSeconds, work / Math.Max(1, frames));
    if (sp != null && sp.LastReply != "") Console.WriteLine("Display says: " + sp.LastReply.Substring(5));
    if (sp != null) sp.Dispose(); g.Dispose(); return 0;
  }
}
