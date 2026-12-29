// LED Studio host: serves the control page on this PC only, and carries its pictures to the display
// (USB or Wi-Fi, see ..\pc_link\LedLink.cs). Also listens to the PC's sound and looks at its screen
// when a mode needs that. Build with build.bat (the C# compiler that ships with Windows).
//   LedStudio.exe --no-window    do not open the window (for testing)
// Page -> host: binary [1, brightness, 16 x 9 x RGB]; text "need audio|screen N|none", "link auto|wifi|usb", "wifisetup", "closerival"
// Host -> page: binary [2, 16 band levels] and [3, 16 x 9 x RGB of the screen]; text = status as JSON
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.WebSockets;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

static class LedStudio {
  const int PORT = 7878, PIX = 432; const string ROOT = "http://localhost:7878";
  static readonly string[] Rivals = { "ScreenSync", "MusicSync" };       // they would fight over the display
  static WebSocket client; static readonly object sendLock = new object();
  static long lastClient = Environment.TickCount; static volatile bool quit;
  static readonly byte[] frame = new byte[PIX + 6]; static readonly object frameLock = new object();
  static readonly AutoResetEvent fresh = new AutoResetEvent(false); static bool haveFrame;
  static volatile string need = "none", linkState = "search", linkMsg = "Looking for the display", via = "", signal = "", sourceErr = "";
  static volatile bool relink, setupOpen, oldSketch; static int sent, rate;
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [System.Runtime.InteropServices.DllImport("winmm.dll")] static extern int timeBeginPeriod(int ms);

  [MTAThread] static void Main(string[] args) {
    SetProcessDPIAware(); bool window = !args.Contains("--no-window");
    var web = new HttpListener(); web.Prefixes.Add(ROOT + "/");
    try { web.Start(); } catch (HttpListenerException) {                  // already running: just show its window
      if (window) OpenWindow(); return;
    }
    timeBeginPeriod(1);
    foreach (ThreadStart t in new ThreadStart[] { LinkLoop, SourceLoop, StatusLoop }) new Thread(t) { IsBackground = true }.Start();
    if (window) OpenWindow();
    new Thread(() => { while (!quit) { Thread.Sleep(500); if (window && client == null && Environment.TickCount - lastClient > 12000) { quit = true; fresh.Set(); Thread.Sleep(400); web.Stop(); } } }) { IsBackground = true }.Start();
    lastClient = Environment.TickCount + 30000;                           // the first start of the window can be slow
    while (!quit) { try { var c = web.GetContext(); ThreadPool.QueueUserWorkItem(o => Handle((HttpListenerContext)o), c); } catch { if (!quit) Thread.Sleep(100); } }
  }

  static void OpenWindow() {
    string pf = Environment.GetEnvironmentVariable("ProgramFiles(x86)"), pw = Environment.GetEnvironmentVariable("ProgramW6432") ?? pf, profile = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "window_data");
    string exe = new[] { pf + @"\Microsoft\Edge\Application\msedge.exe", pw + @"\Microsoft\Edge\Application\msedge.exe", pw + @"\Google\Chrome\Application\chrome.exe" }.FirstOrDefault(File.Exists);
    try {
      if (exe == null) { Process.Start(ROOT + "/"); return; }
      Process.Start(new ProcessStartInfo(exe, "--app=" + ROOT + "/ --user-data-dir=\"" + profile + "\" --window-size=1240,860 --no-first-run --no-default-browser-check --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows") { UseShellExecute = false });
    } catch (Exception e) { MessageBox.Show("Could not open the window. Open " + ROOT + " in your browser.\n\n" + e.Message, "LED Studio"); }
  }

  // ---- the page ----
  static void Handle(HttpListenerContext c) {
    try {
      string p = c.Request.Url.AbsolutePath.TrimStart('/'); if (p == "") p = "index.html";
      if (c.Request.IsWebSocketRequest) {
        if (c.Request.Headers["Origin"] != ROOT) { c.Response.StatusCode = 403; c.Response.Close(); return; }   // only our own page, no other website
        Talk(c.AcceptWebSocketAsync(null).Result.WebSocket); return;
      }
      using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(p)) {
        if (s == null) { c.Response.StatusCode = 404; c.Response.Close(); return; }
        c.Response.ContentType = p.EndsWith(".js") ? "text/javascript; charset=utf-8" : p.EndsWith(".svg") ? "image/svg+xml" : "text/html; charset=utf-8";
        c.Response.Headers["Cache-Control"] = "no-cache"; s.CopyTo(c.Response.OutputStream); c.Response.Close();
      }
    } catch { }
  }
  static void Talk(WebSocket ws) {
    var old = Interlocked.Exchange(ref client, ws); if (old != null) Text(old, "{\"replaced\":true}");         // the newest window is in charge
    var buf = new byte[2048];
    try {
      while (ws.State == WebSocketState.Open) {
        int n = 0; WebSocketReceiveResult r;
        do { r = ws.ReceiveAsync(new ArraySegment<byte>(buf, n, buf.Length - n), CancellationToken.None).Result; n += r.Count; } while (!r.EndOfMessage && n < buf.Length);
        if (r.MessageType == WebSocketMessageType.Close) break;
        if (client != ws) continue;
        if (r.MessageType == WebSocketMessageType.Binary) {
          if (n != PIX + 2 || buf[0] != 1) continue;
          lock (frameLock) {                       // header, brightness, colours, 16-bit sum: see led_effects.ino
            frame[0] = 0xA5; frame[1] = 0x5A; frame[2] = 0xC4; Buffer.BlockCopy(buf, 1, frame, 3, PIX + 1);
            int sum = 0; for (int i = 0; i < PIX + 1; i++) sum += frame[3 + i]; frame[PIX + 4] = (byte)sum; frame[PIX + 5] = (byte)(sum >> 8); haveFrame = true;
          }
          fresh.Set();
        } else Command(Encoding.UTF8.GetString(buf, 0, n));
      }
    } catch { }
    if (Interlocked.CompareExchange(ref client, null, ws) == ws) { need = "none"; haveFrame = false; lastClient = Environment.TickCount; }
    try { ws.Dispose(); } catch { }
  }
  static void Command(string s) {
    if (s.StartsWith("need ")) { need = s.Substring(5); sourceErr = ""; }
    else if (s == "link auto" || s == "link wifi" || s == "link usb") { string m = s.Substring(5); if (LedLink.Mode != m) { LedLink.Mode = m; relink = true; } }
    else if (s == "closerival") foreach (var n in Rivals) foreach (var p in Process.GetProcessesByName(n)) try { p.Kill(); } catch { }
    else if (s == "wifisetup" && !setupOpen) {
      string exe = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\wifi_setup\WifiSetup.exe"));
      if (!File.Exists(exe)) return;
      setupOpen = relink = true;                   // it needs the USB port to itself
      new Thread(() => { try { Thread.Sleep(1200); using (var p = Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = Path.GetDirectoryName(exe) })) p.WaitForExit(); } catch { } setupOpen = false; }) { IsBackground = true }.Start();
    }
  }
  static void Out(WebSocket ws, byte[] b, WebSocketMessageType t) {
    if (ws == null || ws.State != WebSocketState.Open) return;
    lock (sendLock) try { ws.SendAsync(new ArraySegment<byte>(b), t, true, CancellationToken.None).Wait(1000); } catch { }
  }
  static void Text(WebSocket ws, string s) { Out(ws, Encoding.UTF8.GetBytes(s), WebSocketMessageType.Text); }
  static string Q(string s) { return "\"" + s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ") + "\""; }
  static void StatusLoop() {
    while (!quit) {
      Thread.Sleep(1000); rate = Interlocked.Exchange(ref sent, 0);
      string rival = string.Join(", ", Rivals.Where(n => { var ps = Process.GetProcessesByName(n); foreach (var p in ps) p.Dispose(); return ps.Length > 0; }));
      Text(client, "{\"link\":" + Q(setupOpen ? "setup" : linkState) + ",\"msg\":" + Q(linkMsg) + ",\"via\":" + Q(via) + ",\"signal\":" + Q(signal) + ",\"rate\":" + rate + ",\"rival\":" + Q(rival) + ",\"source\":" + Q(sourceErr) + ",\"old\":" + (oldSketch && linkState == "ok" ? "true" : "false") + ",\"screens\":" + Screen.AllScreens.Length + "}");
    }
  }

  // ---- to the display ----
  // Sketches from before LED Studio run at their own brightness, 128 of 255: put ours into the colours instead
  static byte[] Old(byte[] f) {
    var o = new byte[PIX + 5]; o[0] = 0xA5; o[1] = 0x5A; o[2] = 0xC3; int sum = 0;
    for (int i = 0; i < PIX; i++) { o[3 + i] = (byte)Math.Min(255, f[4 + i] * f[3] / 128); sum += o[3 + i]; }
    o[PIX + 3] = (byte)sum; o[PIX + 4] = (byte)(sum >> 8); return o;
  }
  static void LinkLoop() {
    LedLink link = null; var copy = new byte[frame.Length];
    while (!quit) {
      try {
        if (relink) { relink = false; if (link != null) link.Dispose(); link = null; linkState = "search"; linkMsg = "Looking for the display"; via = signal = ""; }
        if (client == null || setupOpen || !haveFrame) { if (link != null) { link.Dispose(); link = null; linkState = "search"; } Thread.Sleep(100); continue; }
        if (link == null) { link = new LedLink(true); via = link.Wireless ? "wifi" : "usb"; linkState = "ok"; linkMsg = ""; }
        fresh.WaitOne(400);                        // no new picture: repeat the last one, so the display stays on it
        lock (frameLock) Buffer.BlockCopy(frame, 0, copy, 0, frame.Length);
        oldSketch = !link.V2; link.Send(link.V2 ? copy : Old(copy)); sent++;
        var m = Regex.Match(link.LastReply, @"signal (-?\d+)"); if (m.Success) signal = m.Groups[1].Value;
      } catch (Exception e) {
        linkState = "error"; linkMsg = (e is AggregateException ? e.InnerException : e).Message; via = signal = "";
        if (link != null) { try { link.Dispose(); } catch { } link = null; }
        for (int i = 0; i < 15 && !relink && !quit; i++) Thread.Sleep(100);
      }
    }
    if (link != null) link.Dispose();
  }

  // ---- sound and screen, only while a mode asks for them ----
  static void SourceLoop() {
    Loopback cap = null; Bands bands = null; Grabber grab = null; long check = 0; var clock = Stopwatch.StartNew(); long next = 0;
    while (!quit) {
      string n = need;
      try {
        if (n != "audio" && cap != null) { cap.Dispose(); cap = null; }
        if (n == "audio") {
          if (cap == null) { cap = new Loopback(); bands = new Bands(cap.Rate); check = clock.ElapsedMilliseconds + 2000; }
          if (clock.ElapsedMilliseconds > check) { check = clock.ElapsedMilliseconds + 2000; if (Loopback.DefaultId() != cap.Id) { cap.Dispose(); cap = null; continue; } }
          cap.Pump(); bands.Run(cap.Ring, cap.Pos); var b = new byte[17]; b[0] = 2; for (int i = 0; i < 16; i++) b[i + 1] = (byte)(bands.Out[i] * 255);
          Out(client, b, WebSocketMessageType.Binary); sourceErr = "";
        } else if (n.StartsWith("screen")) {
          if (grab == null) grab = new Grabber { Boost = 1 };
          int want; int.TryParse(n.Substring(6), out want); var all = Screen.AllScreens.OrderBy(s => !s.Primary).ToArray();
          grab.Grab(all[want >= 1 && want <= all.Length ? want - 1 : 0].Bounds); grab.Reduce(1);
          var b = new byte[PIX + 1]; b[0] = 3; for (int i = 0; i < PIX; i++) b[i + 1] = (byte)(grab.Led[i] * 255 + .5f);
          Out(client, b, WebSocketMessageType.Binary); sourceErr = "";
        } else { Thread.Sleep(50); continue; }
        next = Math.Max(next + (n == "audio" ? 20 : 25), clock.ElapsedMilliseconds - 20); int wait = (int)(next - clock.ElapsedMilliseconds); if (wait > 0) Thread.Sleep(wait);
      } catch (Exception e) { sourceErr = e.Message; if (cap != null) { try { cap.Dispose(); } catch { } cap = null; } Thread.Sleep(1000); }
    }
  }
}
