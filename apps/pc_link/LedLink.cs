// Shared by Screen Sync and Music Sync: the connection to the display, by USB cable or Wi-Fi.
// Default: the cable if an ESP32 is plugged in, otherwise Wi-Fi. --wifi or --usb forces one.
// Wi-Fi: UDP port 7777. "LED?" is answered with "LED! <counters>", which is also how the display is found.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Ports;
using System.Management;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

class LedLink : IDisposable {
  public const int PORT = 7777, VIDEO_BAUD = 460800;     // same as in led_effects.ino
  public static string Mode = "auto", ComPort, Ip;       // from the command line
  public string LastReply = ""; public bool Wireless { get { return udp != null; } }
  public bool V2;                                        // the sketch takes frames with their own brightness
  SerialPort sp; UdpClient udp; IPEndPoint to; Stopwatch clock = Stopwatch.StartNew(); long heard, asked;

  public static int Arg(string[] a, int i) {             // returns how many arguments it used
    if (a[i] == "--wifi") { Mode = "wifi"; return 1; }
    if (a[i] == "--usb") { Mode = "usb"; return 1; }
    if (a[i] == "--port" && i + 1 < a.Length) { ComPort = a[i + 1]; Mode = "usb"; return 2; }
    if (a[i] == "--ip" && i + 1 < a.Length) { Ip = a[i + 1]; Mode = "wifi"; return 2; }
    return 0;
  }
  public static string FindPort() {
    using (var s = new ManagementObjectSearcher("SELECT Name FROM Win32_PnPEntity WHERE Name LIKE '%(COM%'"))
      foreach (ManagementObject o in s.Get()) {
        string n = (string)o["Name"];
        if (Regex.IsMatch(n, "CP210|CH340|CH910|USB.?Serial", RegexOptions.IgnoreCase)) return Regex.Match(n, @"COM\d+").Value;
      }
    return null;
  }
  public static SerialPort OpenSerial(string port) {
    if (port == null) port = FindPort();
    if (port == null) throw new Exception("ESP32 not found. Plug in its USB cable.");
    var p = new SerialPort(port, 115200) { DtrEnable = false, RtsEnable = false, WriteTimeout = 500 };   // off: opening must not reset the board
    try { p.Open(); } catch (UnauthorizedAccessException) { p.Dispose(); throw new Exception(port + " is in use. Close Screen Sync, Music Sync and the Arduino Serial Monitor."); }
    return p;
  }
  // Where Wi-Fi Setup notes the display's last address, in case the search is blocked on this network
  public static string AddressFile { get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "pc_link", "display_address.txt"); } }

  public LedLink(bool video) {
    bool wifi = Mode == "wifi" || (Mode == "auto" && FindPort() == null);
    try { if (wifi) OpenWifi(); else OpenUsb(video); } catch { Dispose(); throw; }
  }
  void OpenUsb(bool video) {
    sp = OpenSerial(ComPort);
    if (!video) { sp.Write("\n14\n"); Say("Connected by USB on " + sp.PortName + "."); return; }
    string got = "";
    for (int i = 0; i < 12; i++) {                       // the board may need 1.5 s to leave an earlier session
      sp.Write("\nV\n");
      for (int k = 0; k < 15; k++) {
        Thread.Sleep(20); got += sp.ReadExisting();
        if (got.Contains("VIDEO OK") && got.IndexOf('\n', got.IndexOf("VIDEO OK")) > 0) { V2 = got.Contains("VIDEO OK v2"); sp.BaudRate = VIDEO_BAUD; Thread.Sleep(30); Say("Connected by USB on " + sp.PortName + "."); return; }
      }
    }
    throw new Exception("The ESP32 did not answer. Is led_effects on it?");
  }
  void OpenWifi() {
    udp = new UdpClient(0); udp.EnableBroadcast = true;
    udp.Client.IOControl(-1744830452, new byte[] { 0, 0, 0, 0 }, null);      // ignore "port unreachable" replies
    var ask = Encoding.ASCII.GetBytes("LED?"); var targets = new List<IPAddress>();
    if (Ip != null) targets.Add(IPAddress.Parse(Ip));
    else {
      IPAddress last; if (File.Exists(AddressFile) && IPAddress.TryParse(File.ReadAllText(AddressFile).Trim(), out last)) targets.Add(last);
      foreach (var n in NetworkInterface.GetAllNetworkInterfaces()) {        // each network this PC is on
        if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
        foreach (var u in n.GetIPProperties().UnicastAddresses) {
          if (u.Address.AddressFamily != AddressFamily.InterNetwork || u.IPv4Mask == null) continue;
          byte[] a = u.Address.GetAddressBytes(), m = u.IPv4Mask.GetAddressBytes();
          for (int i = 0; i < 4; i++) a[i] |= (byte)~m[i];
          targets.Add(new IPAddress(a));
        }
      }
    }
    for (int tries = 0; tries < 8 && to == null; tries++) {
      foreach (var t in targets) try { udp.Send(ask, ask.Length, new IPEndPoint(t, PORT)); } catch (SocketException) { }
      for (int k = 0; k < 25 && to == null; k++) { Thread.Sleep(20); Read(); }
    }
    if (to == null) throw new Exception("Display not found on Wi-Fi. Is it powered, set up with Wi-Fi Setup, and on the same network as this PC?");
    heard = clock.ElapsedMilliseconds; Say("Connected by Wi-Fi to " + to.Address + ".");
  }
  void Read() {
    while (udp.Available > 0) {
      var from = new IPEndPoint(IPAddress.Any, 0); string s = Encoding.ASCII.GetString(udp.Receive(ref from));
      if (!s.StartsWith("LED! ")) continue;
      LastReply = s; V2 = s.EndsWith(" v2"); heard = clock.ElapsedMilliseconds; if (to == null) to = from;
    }
  }
  static void Say(string s) { Console.WriteLine("\r" + s.PadRight(60)); }
  public void Send(byte[] data) {
    if (sp != null) { sp.Write(data, 0, data.Length); if (sp.BytesToRead > 0) sp.ReadExisting(); return; }
    udp.Send(data, data.Length, to); Read();
    if (clock.ElapsedMilliseconds - asked > 1000) { asked = clock.ElapsedMilliseconds; udp.Send(Encoding.ASCII.GetBytes("LED?"), 4, to); }
    if (clock.ElapsedMilliseconds - heard > 5000) throw new Exception("Lost the display on Wi-Fi.");
  }
  public void Dispose() { if (sp != null) sp.Dispose(); if (udp != null) udp.Close(); sp = null; udp = null; }
}
