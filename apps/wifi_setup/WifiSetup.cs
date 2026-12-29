// Wi-Fi Setup: puts the display on your Wi-Fi. Needs the USB cable, once.
// The password goes down the cable to the ESP32, which keeps it. It is not shown or saved on this PC.
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Text;
using System.Threading;

static class Program {
  static string Wait(SerialPort p, string end1, string end2, int ms) {
    var sb = new StringBuilder();
    for (int t = 0; t < ms; t += 50) {
      Thread.Sleep(50); sb.Append(p.ReadExisting()); string s = sb.ToString();
      foreach (var e in new[] { end1, end2 }) if (e != null) { int i = s.IndexOf(e); if (i >= 0 && s.IndexOf('\n', i) >= 0) return s; }
    }
    return sb.ToString();
  }
  static string Password() {
    var sb = new StringBuilder();
    while (true) {
      var k = Console.ReadKey(true);
      if (k.Key == ConsoleKey.Enter) { Console.WriteLine(); return sb.ToString(); }
      if (k.Key == ConsoleKey.Backspace) { if (sb.Length > 0) { sb.Length--; Console.Write("\b \b"); } }
      else if (k.KeyChar >= ' ') { sb.Append(k.KeyChar); Console.Write("*"); }
    }
  }
  static List<string[]> Scan(SerialPort p) {
    p.ReadExisting(); p.Write("\nw\n"); var list = new List<string[]>();
    foreach (var l in Wait(p, "NET END", null, 15000).Split('\n')) {
      var f = l.TrimEnd('\r').Split('\t'); if (f.Length == 4 && f[0] == "NET") list.Add(f);
    }
    return list;
  }
  static int Main(string[] args) {
    Console.OutputEncoding = Encoding.UTF8;
    Console.WriteLine("Wi-Fi Setup for the LED display\n"); int code = 1;
    try {
      using (var p = LedLink.OpenSerial(null)) {
        p.Encoding = Encoding.UTF8; Thread.Sleep(1700);   // let the board leave a Screen Sync session
        Console.WriteLine("The display is looking for networks (about 5 seconds)...\n");
        var nets = Scan(p);
        if (nets.Count == 0) throw new Exception("No networks found. It needs 2.4 GHz Wi-Fi and the led_effects sketch.");
        for (int i = 0; i < nets.Count; i++) Console.WriteLine("  {0,2}  {1}  ({2} dBm)", i + 1, nets[i][1], nets[i][2]);
        if (args.Length > 0 && args[0] == "--list") return 0;
        Console.WriteLine("\nChoose the network this PC uses. 5 GHz networks are not listed: the ESP32 only has 2.4 GHz.");
        while (true) {
          int n; Console.Write("\nNetwork number: ");
          if (!int.TryParse(Console.ReadLine(), out n) || n < 1 || n > nets.Count) { Console.WriteLine("Type a number from the list."); continue; }
          string pass = ""; if (nets[n - 1][3] == "1") { Console.Write("Wi-Fi password (hidden): "); pass = Password(); }
          Console.WriteLine("Connecting..."); p.ReadExisting(); p.Write("\nW" + nets[n - 1][1] + "\t" + pass + "\n");
          string r = Wait(p, "WIFI OK", "WIFI FAIL", 25000); int at = r.IndexOf("WIFI OK ");
          if (at >= 0) {
            string ip = r.Substring(at + 8).Split('\r', '\n')[0].Trim();
            File.WriteAllText(LedLink.AddressFile, ip);
            Console.WriteLine("\nConnected. The display's address is " + ip + ".\nIt will join by itself from now on."); code = 0; break;
          }
          Console.WriteLine("That did not work. Check the password and try again, or close this window.");
        }
      }
    } catch (Exception e) { Console.WriteLine("\n" + e.Message); }
    if (!Console.IsInputRedirected) { Console.WriteLine("\nPress any key to close."); Console.ReadKey(true); }
    return code;
  }
}
