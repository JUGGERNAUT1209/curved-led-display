// Music Sync: listens to whatever this PC is playing (WASAPI loopback, no microphone), splits it into
// 16 bands and sends the levels to the ESP32 running led_effects, about 50 times a second over USB or Wi-Fi.
// Nothing is recorded or saved. Build with build.bat (the C# compiler that ships with Windows).
//   MusicSync.exe                 run until the window is closed
//   MusicSync.exe --wifi / --usb  choose the connection (default: the cable if plugged in)
//   MusicSync.exe --seconds 10    stop by itself      --dry  do not open the port
//   MusicSync.exe --selftest      check the band maths with made-up tones, no sound, no port
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class Program {
  [DllImport("winmm.dll")] static extern int timeBeginPeriod(int ms);
  static int SelfTest() {
    int bad = 0; var b = new Bands(48000);
    for (int i = 0; i < Bands.COUNT; i++) {
      double f = (b.Edge[i] + b.Edge[i + 1] - 1) / 2.0 * 48000 / Bands.N; var t = new Bands(48000); var r = new float[Loopback.SIZE];
      for (int n = 0; n < r.Length; n++) r[n] = (float)(0.5 * Math.Sin(2 * Math.PI * f * n / 48000));
      t.Run(r, 0); int best = 0; for (int k = 1; k < 16; k++) if (t.Out[k] > t.Out[best]) best = k;
      if (best != i) bad++;
      Console.WriteLine("{0,7:0} Hz -> bar {1,2} (expected {2,2}) level {3:0.00} {4}", f, best + 1, i + 1, t.Out[best], best == i ? "ok" : "WRONG");
    }
    var z = new Bands(48000); z.Run(new float[Loopback.SIZE], 0); double sum = 0; foreach (var v in z.Out) sum += v;
    Console.WriteLine("silence -> total level {0:0.00} {1}", sum, sum == 0 ? "ok" : "WRONG"); if (sum != 0) bad++;
    return bad;
  }
  [MTAThread] static int Main(string[] args) {
    double seconds = 0; bool dry = false;
    for (int i = 0; i < args.Length; i++) {
      if (args[i] == "--selftest") return SelfTest();
      if (args[i] == "--dry") dry = true;
      int used = LedLink.Arg(args, i); if (used > 0) { i += used - 1; continue; }
      if (args[i] == "--seconds" && i + 1 < args.Length) seconds = double.Parse(args[++i]);
    }
    timeBeginPeriod(1); bool live = !Console.IsOutputRedirected;
    Console.WriteLine("Music Sync: play anything on this PC. Close this window to stop.");
    Loopback cap = null; Bands bands = null; LedLink sp = null; string said = "";
    var clock = Stopwatch.StartNew(); long next = 0, check = 0, frames = 0; double loudest = 0;
    while (seconds <= 0 || clock.Elapsed.TotalSeconds < seconds) {
      try {
        if (!dry && sp == null) sp = new LedLink(false);
        if (cap == null) { cap = new Loopback(); bands = new Bands(cap.Rate); check = clock.ElapsedMilliseconds + 2000; }
        if (clock.ElapsedMilliseconds > check) {       // follow a switch to headphones or other speakers
          check = clock.ElapsedMilliseconds + 2000;
          if (Loopback.DefaultId() != cap.Id) { cap.Dispose(); cap = null; continue; }
        }
        cap.Pump(); bands.Run(cap.Ring, cap.Pos);
        var line = new StringBuilder("a"); var view = new StringBuilder("\r  ");
        foreach (double v in bands.Out) { line.Append(((int)(v * 255)).ToString("X2")); view.Append(" .:-=+*#%@"[(int)(v * 9.99)]).Append(' '); loudest = Math.Max(loudest, v); }
        if (sp != null) { sp.Send(Encoding.ASCII.GetBytes(sp.Wireless ? line.ToString() : line.Append('\n').ToString())); }
        if (live && frames % 3 == 0) Console.Write(view);
        frames++; said = "";
        next = Math.Max(next + 20, clock.ElapsedMilliseconds - 20);
        int wait = (int)(next - clock.ElapsedMilliseconds); if (wait > 0) Thread.Sleep(wait);
      } catch (Exception e) {                          // cable pulled, device changed: say so once, keep trying
        if (e.Message != said) Console.WriteLine("\r" + e.Message + " Trying again...          "); said = e.Message;
        if (cap != null) { try { cap.Dispose(); } catch { } cap = null; }
        if (sp != null) { try { sp.Dispose(); } catch { } sp = null; }
        Thread.Sleep(1500);
      }
    }
    Console.WriteLine("\r{0} updates in {1:0.0} s, loudest bar {2:0.00}", frames, clock.Elapsed.TotalSeconds, loudest);
    if (sp != null && sp.LastReply != "") Console.WriteLine("Display says: " + sp.LastReply.Substring(5));
    if (sp != null) sp.Dispose(); return 0;
  }
}
