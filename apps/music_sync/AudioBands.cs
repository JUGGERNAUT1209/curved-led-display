// Sound of this PC (WASAPI loopback) split into 16 bands. Used by Music Sync and LED Studio.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int flow, int mask, out IntPtr devices);
  [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  [PreserveSig] int OpenPropertyStore(int access, out IntPtr store);
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient {
  [PreserveSig] int Initialize(int share, int flags, long buffer, long period, IntPtr format, IntPtr session);
  [PreserveSig] int GetBufferSize(out uint frames);
  [PreserveSig] int GetStreamLatency(out long latency);
  [PreserveSig] int GetCurrentPadding(out uint frames);
  [PreserveSig] int IsFormatSupported(int share, IntPtr format, out IntPtr closest);
  [PreserveSig] int GetMixFormat(out IntPtr format);
  [PreserveSig] int GetDevicePeriod(out long def, out long min);
  [PreserveSig] int Start();
  [PreserveSig] int Stop();
  [PreserveSig] int Reset();
  [PreserveSig] int SetEventHandle(IntPtr h);
  [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioCaptureClient {
  [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong pos, out ulong qpc);
  [PreserveSig] int ReleaseBuffer(uint frames);
  [PreserveSig] int GetNextPacketSize(out uint frames);
}

// Records the default playback device's mix into a ring buffer of mono samples.
class Loopback : IDisposable {
  public const int SIZE = 8192;
  public float[] Ring = new float[SIZE];
  public int Pos, Rate;
  public string Id;
  int channels, bits, block; bool isFloat;
  IAudioClient client; IAudioCaptureClient cap;
  long lastData = Stopwatch.GetTimestamp();
  float[] tmpF = new float[0]; short[] tmpS = new short[0]; int[] tmpI = new int[0];

  static IMMDevice Default() {
    IMMDevice d; var e = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
    Check(e.GetDefaultAudioEndpoint(0, 1, out d), "no playback device"); return d;
  }
  public static string DefaultId() { string id; Default().GetId(out id); return id; }
  static void Check(int hr, string what) { if (hr < 0) throw new Exception(what + " (0x" + hr.ToString("X8") + ")"); }

  public Loopback() {
    var dev = Default(); dev.GetId(out Id);
    object o; var iid = typeof(IAudioClient).GUID;
    Check(dev.Activate(ref iid, 23, IntPtr.Zero, out o), "cannot open the playback device"); client = (IAudioClient)o;
    IntPtr f; Check(client.GetMixFormat(out f), "no mix format");
    int tag = (ushort)Marshal.ReadInt16(f, 0); channels = Marshal.ReadInt16(f, 2); Rate = Marshal.ReadInt32(f, 4);
    block = Marshal.ReadInt16(f, 12); bits = Marshal.ReadInt16(f, 14);
    isFloat = tag == 3 || (tag == 0xFFFE && Marshal.ReadInt32(f, 24) == 3);     // extensible: first part of the subformat
    int hr = client.Initialize(0, 0x00020000, 2000000, 0, f, IntPtr.Zero);      // shared, loopback, 200 ms buffer
    Marshal.FreeCoTaskMem(f); Check(hr, "cannot listen to the playback device");
    iid = typeof(IAudioCaptureClient).GUID; Check(client.GetService(ref iid, out o), "no capture service");
    cap = (IAudioCaptureClient)o; Check(client.Start(), "cannot start listening");
  }
  public void Pump() {
    uint n; Check(cap.GetNextPacketSize(out n), "playback device lost");
    while (n > 0) {
      IntPtr p; uint frames, flags; ulong a, b;
      Check(cap.GetBuffer(out p, out frames, out flags, out a, out b), "playback device lost");
      int count = (int)frames * channels; bool silent = (flags & 2) != 0;
      if (!silent) {
        if (isFloat && bits == 32) { if (tmpF.Length < count) tmpF = new float[count]; Marshal.Copy(p, tmpF, 0, count); }
        else if (bits == 16) { if (tmpS.Length < count) tmpS = new short[count]; Marshal.Copy(p, tmpS, 0, count); }
        else if (bits == 32) { if (tmpI.Length < count) tmpI = new int[count]; Marshal.Copy(p, tmpI, 0, count); }
        else silent = true;
      }
      int use = Math.Min(2, channels);                                         // front left and right
      for (int i = 0; i < frames; i++) {
        float s = 0;
        if (!silent) for (int c = 0; c < use; c++) {
          int k = i * channels + c;
          s += isFloat ? tmpF[k] : bits == 16 ? tmpS[k] / 32768f : tmpI[k] / 2147483648f;
        }
        Push(s / use);
      }
      cap.ReleaseBuffer(frames); lastData = Stopwatch.GetTimestamp();
      Check(cap.GetNextPacketSize(out n), "playback device lost");
    }
    // Windows sends nothing at all when nothing plays: feed silence so the bars fall
    if ((Stopwatch.GetTimestamp() - lastData) * 1000 / Stopwatch.Frequency > 60) for (int i = 0; i < Rate / 50; i++) Push(0);
  }
  void Push(float s) { Ring[Pos] = s; Pos = (Pos + 1) % SIZE; }
  public void Dispose() { try { client.Stop(); } catch { } Marshal.ReleaseComObject(cap); Marshal.ReleaseComObject(client); }
}

class Bands {
  public const int N = 2048, COUNT = 16;
  double[] re = new double[N], im = new double[N], win = new double[N];
  double peak = -30;                                   // recent loudest band in dB: the bars scale to it
  public double[] Out = new double[COUNT];
  public int[] Edge = new int[COUNT + 1];
  public Bands(int rate) {
    for (int i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.Cos(2 * Math.PI * i / N);
    int prev = 1;
    for (int b = 0; b <= COUNT; b++) {                 // 45 Hz to 14 kHz, evenly spaced to the ear, at least one bin each
      int bin = (int)Math.Round(45 * Math.Pow(14000.0 / 45, b / (double)COUNT) * N / rate);
      Edge[b] = prev = Math.Min(N / 2 - 1, Math.Max(bin, prev + 1));
    }
  }
  public void Run(float[] ring, int pos) {
    int L = ring.Length;
    for (int i = 0; i < N; i++) { re[i] = ring[(pos - N + i + L) % L] * win[i]; im[i] = 0; }
    Fft();
    var db = new double[COUNT]; double top = -200;
    for (int b = 0; b < COUNT; b++) {
      double e = 0;
      for (int k = Edge[b]; k < Edge[b + 1]; k++) e += re[k] * re[k] + im[k] * im[k];
      db[b] = 10 * Math.Log10(e * 16.0 / 3 / N / N / 2 + 1e-12) + b * 1.2;   // music has less treble: lift it a little
      top = Math.Max(top, db[b]);
    }
    peak = Math.Max(Math.Max(top, peak - 0.06), -55);  // falls 3 dB/s, so quiet songs still fill the display
    for (int b = 0; b < COUNT; b++) {
      double v = Math.Max(0, Math.Min(1, (db[b] - peak + 36) / 36));          // 36 dB from empty to full
      if (db[b] < -75) v = 0;
      v = v * v * (1.6 - 0.6 * v);                                            // more contrast
      Out[b] = v > Out[b] ? v : Math.Max(v, Out[b] - 0.07);                   // up at once, down smoothly
    }
  }
  void Fft() {
    for (int i = 1, j = 0; i < N; i++) {
      int bit = N >> 1; for (; (j & bit) != 0; bit >>= 1) j ^= bit; j ^= bit;
      if (i < j) { double t = re[i]; re[i] = re[j]; re[j] = t; }
    }
    for (int len = 2; len <= N; len <<= 1) {
      double a = -2 * Math.PI / len, wr = Math.Cos(a), wi = Math.Sin(a);
      for (int i = 0; i < N; i += len) {
        double cr = 1, ci = 0;
        for (int k = 0; k < len / 2; k++) {
          int p = i + k, q = p + len / 2;
          double xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr;
          re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
          double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
}
