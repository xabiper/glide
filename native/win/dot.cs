// Dot's eyes and hands on Windows. The same job as native/dot.swift: Glide starts this small program only while Dot is switched on, one line of JSON in, one line out.
// It uses what Windows shows to accessibility tools. It never types into password boxes, watches no keys, and refuses apps Glide tells it to stay out of.
using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using System.Windows.Automation.Text;
using J = System.Collections.Generic.Dictionary<string, object>;
using R = System.Windows.Rect;

class Oops : Exception { public Oops(string t) : base(t) { } }

static class W {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSE { public int dx, dy, data; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct KEYB { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct U { [FieldOffset(0)] public MOUSE m; [FieldOffset(0)] public KEYB k; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] public struct LAST { public uint size, time; }
  public delegate bool Each(IntPtr h, IntPtr p);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll", EntryPoint = "GetForegroundWindow")] static extern IntPtr RawForeground();
  public static IntPtr GetForegroundWindow() { var h = RawForeground(); if (h == IntPtr.Zero) return h; var top = GetAncestor(h, 2); return top == IntPtr.Zero ? h : top; } // now and then Windows names a button or checkbox inside the window: the window is what counts
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Each f, IntPtr p);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr h, Each f, IntPtr p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint how);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint how);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int how);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LAST l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern short VkKeyScan(char c);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint how);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int size);
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] public static extern int DwmRect(IntPtr h, int a, out RECT v, int size);
  [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
  [DllImport("advapi32.dll")] public static extern bool OpenProcessToken(IntPtr p, uint a, out IntPtr t);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool QueryFullProcessImageName(IntPtr p, uint f, StringBuilder s, ref int n);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern int GetApplicationUserModelId(IntPtr p, ref int n, StringBuilder s);
}

// the volume of the default speakers
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IVolume {
  int a(); int b(); int c(); int d(); int SetMasterVolumeLevelScalar(float v, ref Guid g); int e(); int GetMasterVolumeLevelScalar(out float v); int f(); int g(); int h(); int i(); int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g); int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice { int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevices { int a(); int GetDefaultAudioEndpoint(int flow, int role, out IDevice d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices { }

static class Program {
  static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 1 << 26 };
  static StreamWriter stdout; static readonly object outLock = new object();
  static void Send(J o) { var s = json.Serialize(o); lock (outLock) { stdout.Write(s); stdout.Write('\n'); stdout.Flush(); } }
  static volatile bool halted; static uint me; static HashSet<string> deny = new HashSet<string>();
  static void Nap(int ms) { Thread.Sleep(ms); }
  static T Try<T>(Func<T> f, T d) { try { return f(); } catch (Oops) { throw; } catch { return d; } }
  static string Clip(string s, int n) { s = s ?? ""; return s.Length > n ? s.Substring(0, n) + "…" : s; }
  static int[] Box(R r) { return r.IsEmpty || double.IsInfinity(r.X) || double.IsNaN(r.X) ? null : new[] { (int)r.X, (int)r.Y, (int)r.Width, (int)r.Height }; }

  /* ---------- windows and who they belong to ---------- */
  static string Text(IntPtr h) { var s = new StringBuilder(400); W.GetWindowText(h, s, 400); return s.ToString(); }
  static string Class(IntPtr h) { var s = new StringBuilder(200); W.GetClassName(h, s, 200); return s.ToString(); }
  static uint PidOf(IntPtr h) { // Store apps sit inside a frame that belongs to another program: find the real one
    uint p; W.GetWindowThreadProcessId(h, out p); if (Class(h) != "ApplicationFrameWindow") return p; uint q = 0;
    W.EnumChildWindows(h, (c, _) => { uint x; W.GetWindowThreadProcessId(c, out x); if (x != p && x != 0) { q = x; return false; } return true; }, IntPtr.Zero); return q != 0 ? q : p;
  }
  static string PathOf(uint pid) { var p = W.OpenProcess(0x1000, false, pid); if (p == IntPtr.Zero) return ""; try { int n = 1000; var s = new StringBuilder(n); return W.QueryFullProcessImageName(p, 0, s, ref n) ? s.ToString() : ""; } finally { W.CloseHandle(p); } }
  static string ModelId(uint pid) { var p = W.OpenProcess(0x1000, false, pid); if (p == IntPtr.Zero) return ""; try { int n = 400; var s = new StringBuilder(n); return W.GetApplicationUserModelId(p, ref n, s) == 0 ? s.ToString() : ""; } finally { W.CloseHandle(p); } }
  static bool Admin(uint pid) { var p = W.OpenProcess(0x1000, false, pid); if (p == IntPtr.Zero) return true; try { IntPtr t; if (!W.OpenProcessToken(p, 8, out t)) return true; W.CloseHandle(t); return false; } finally { W.CloseHandle(p); } }
  static bool RunBox(IntPtr h) { return Class(h) == "#32770" && W.GetDlgItem(h, 12298) != IntPtr.Zero && Exe(PidOf(h)) == "explorer.exe"; } // Windows key + R
  static string cpKey; static bool cpWas; // Control Panel looks like a File Explorer window, so ask which folder it shows
  static bool ControlPanel(IntPtr h) { if (Class(h) != "CabinetWClass") return false; var k = h + Text(h); if (k == cpKey) return cpWas; bool yes = Try(() => Sta(() => Folders(h).Any(f => { string p = f.Self.Path; return p.IndexOf("26EE0668-A00A-44D7-9371-BEB064C98683", StringComparison.OrdinalIgnoreCase) >= 0 || p.IndexOf("21EC2020-3AEA-1069-A2DD-08002B30309D", StringComparison.OrdinalIgnoreCase) >= 0; })), false); cpKey = k; return cpWas = yes; }
  static List<dynamic> Folders(IntPtr h) { // the folders a File Explorer window has open (one for each tab), or the desktop
    var l = new List<dynamic>(); dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")); var c = Class(h); if (c == "Progman" || c == "WorkerW") { l.Add(sh.NameSpace(0)); return l; }
    dynamic ws = sh.Windows(); int n = ws.Count; for (int i = 0; i < n; i++) try { dynamic w = ws.Item(i); if (w != null && (long)w.HWND == h.ToInt64()) l.Add(w.Document.Folder); } catch { } return l;
  }
  static void Really(J o, IntPtr h, AutomationElement e) { // Windows hides endings like .exe, so “setup” could be anything: say what it really is
    if (h == IntPtr.Zero || Exe(PidOf(h)) != "explorer.exe") return; var role = o["role"] as string; var label = o["label"] as string;
    if (role != "ListItem" && role != "DataItem" && role != "TreeItem") { var up = Item(e); role = Role(up); if (ReferenceEquals(up, e) || role != "ListItem" && role != "DataItem" && role != "TreeItem") return; o["row"] = true; label = ((Got(up, AutomationElement.NameProperty) as string) ?? "").Trim(); } // a cell of that row counts as the file too
    if (string.IsNullOrEmpty(label)) return;
    try { Sta(() => { var end = DateTime.UtcNow.AddSeconds(3); bool any = false; foreach (var f in Folders(h)) { dynamic items = f.Items(); int n = items.Count; for (int i = 0; i < n && DateTime.UtcNow < end; i++) { dynamic x = items.Item(i); string name = x.Name; if (name != label) continue; string path = x.Path; if ((bool)x.IsFolder && (path.StartsWith("::") || Directory.Exists(path))) any = true; else { o["file"] = path; return 0; } } } if (any) o["folder"] = true; return 0; }); } catch { }
  }
  static string Exe(uint pid) { return Path.GetFileName(PathOf(pid)).ToLowerInvariant(); }
  static string Bid(IntPtr h) { if (RunBox(h)) return "run.dialog"; var e = Exe(PidOf(h)); return e == "explorer.exe" && ControlPanel(h) ? "control.panel" : e; }
  static string NameOf(uint pid, IntPtr h) {
    var f = PathOf(pid); var e = Path.GetFileName(f).ToLowerInvariant(); if (e == "explorer.exe") return h != IntPtr.Zero && RunBox(h) ? "Run" : "File Explorer"; if (h != IntPtr.Zero && Class(h) == "ApplicationFrameWindow" && Text(h) != "") return Text(h);
    var d = Try(() => FileVersionInfo.GetVersionInfo(f).FileDescription, ""); return string.IsNullOrWhiteSpace(d) || d.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? Path.GetFileNameWithoutExtension(f) : d.Trim();
  }
  static bool Shut(string bid, uint pid) { return pid == me || deny.Contains((bid ?? "").ToLowerInvariant()); }
  static void Allowed(uint pid, IntPtr h) { var b = h != IntPtr.Zero ? Bid(h) : Exe(pid); if (Shut(b, pid)) throw new Oops("closed: " + (pid == me ? "Glide" : NameOf(pid, h))); if (Admin(pid)) throw new Oops("closed: apps that run as administrator"); }
  static IntPtr Fg() { var h = W.GetForegroundWindow(); return h == IntPtr.Zero ? h : W.GetAncestor(h, 3); }
  static IntPtr FrontWindow() { var h = W.GetForegroundWindow(); return h; }
  static J About(IntPtr h) { var o = new J(); if (h == IntPtr.Zero) return o; var p = PidOf(h); o["name"] = NameOf(p, h); o["bid"] = Bid(h); o["pid"] = (int)p; return o; }
  static bool Cloaked(IntPtr h) { int v; return W.DwmGetWindowAttribute(h, 14, out v, 4) == 0 && v != 0; }
  static R Frame(IntPtr h) { W.RECT r; if (W.DwmRect(h, 9, out r, 16) != 0) W.GetWindowRect(h, out r); return new R(r.L, r.T, Math.Max(0, r.R - r.L), Math.Max(0, r.B - r.T)); }
  static bool Real(IntPtr h) { // a window people would call a window
    if (!W.IsWindowVisible(h) || Cloaked(h)) return false; if ((W.GetWindowLong(h, -20) & 0x80) != 0) return false; if (W.GetWindow(h, 4) != IntPtr.Zero && (W.GetWindowLong(h, -20) & 0x40000) == 0) return false; var c = Class(h); return Text(h) != "" && c != "Progman" && c != "WorkerW" && c != "Shell_TrayWnd";
  }
  static List<IntPtr> Tops() { var l = new List<IntPtr>(); W.EnumWindows((h, _) => { l.Add(h); return true; }, IntPtr.Zero); return l; }
  static IntPtr Ready(J a) { var h = FrontWindow(); if (h == IntPtr.Zero) throw new Oops("No app is in front."); var p = PidOf(h); if (a.ContainsKey("pid") && Num(a, "pid") != p) throw new Oops("moved: " + NameOf(p, h)); Allowed(p, h); return h; }
  static void Tap(ushort vk) { Post(Key(vk, false), Key(vk, true)); }
  static bool Bring(IntPtr h) {
    if (W.IsIconic(h)) { W.ShowWindow(h, 9); Nap(200); }
    for (int i = 0; i < 5; i++) { if (W.GetForegroundWindow() == h) return true; uint x, mine = W.GetCurrentThreadId(), t = W.GetWindowThreadProcessId(W.GetForegroundWindow(), out x); if (i > 0) Post(Key(0x12, false), Key(0xE8, false), Key(0xE8, true), Key(0x12, true)); // Windows only lets the program with the last key press do this
      W.AttachThreadInput(mine, t, true); W.BringWindowToTop(h); W.SetForegroundWindow(h); W.AttachThreadInput(mine, t, false); Nap(120); }
    return W.GetForegroundWindow() == h;
  }

  /* ---------- reading ---------- */
  static readonly Dictionary<int, AutomationElement> refs = new Dictionary<int, AutomationElement>(); static readonly Queue<int> order = new Queue<int>(); static int next = 1;
  static readonly Dictionary<string, int> known = new Dictionary<string, int>(); static readonly Dictionary<int, string> named = new Dictionary<int, string>();
  static int Keep(AutomationElement e) { // the same thing keeps its number, so Glide only has to say what changed
    string id = null; try { var i = e.GetRuntimeId(); if (i != null && i.Length > 1) id = string.Join(".", i); } catch { } int r; if (id != null && known.TryGetValue(id, out r)) { refs[r] = e; return r; }
    r = next++; refs[r] = e; if (id != null) { known[id] = r; named[r] = id; } order.Enqueue(r); while (order.Count > 6000) { var o = order.Dequeue(); refs.Remove(o); string n; if (named.TryGetValue(o, out n)) { known.Remove(n); named.Remove(o); } } return r; }
  static AutomationElement El(J a) { AutomationElement e; if (!refs.TryGetValue((int)(Num(a, "ref") ?? -1), out e)) throw new Oops("That ref is gone. Use see again."); return e; }
  static readonly Dictionary<int, string> ROLE = new Dictionary<int, string>();
  static readonly HashSet<string> USE = new HashSet<string> { "Button", "TextField", "TextArea", "CheckBox", "RadioButton", "ComboBox", "Slider", "Link", "MenuItem", "Tab", "ListItem", "TreeItem", "DataItem", "Incrementor" };
  static void Names() { Action<ControlType, string> n = (t, s) => ROLE[t.Id] = s;
    n(ControlType.Button, "Button"); n(ControlType.SplitButton, "Button"); n(ControlType.Edit, "TextField"); n(ControlType.Document, "TextArea"); n(ControlType.CheckBox, "CheckBox"); n(ControlType.RadioButton, "RadioButton"); n(ControlType.ComboBox, "ComboBox"); n(ControlType.Slider, "Slider"); n(ControlType.Hyperlink, "Link"); n(ControlType.MenuItem, "MenuItem"); n(ControlType.TabItem, "Tab"); n(ControlType.ListItem, "ListItem"); n(ControlType.TreeItem, "TreeItem"); n(ControlType.DataItem, "DataItem"); n(ControlType.Spinner, "Incrementor"); n(ControlType.Text, "StaticText"); n(ControlType.Image, "Image"); n(ControlType.Window, "Window"); n(ControlType.Pane, "Group"); n(ControlType.Group, "Group"); n(ControlType.Header, "Heading"); }
  static CacheRequest Want() { var c = new CacheRequest { TreeScope = TreeScope.Element, TreeFilter = Automation.ControlViewCondition, AutomationElementMode = AutomationElementMode.Full };
    foreach (var p in new[] { AutomationElement.ControlTypeProperty, AutomationElement.NameProperty, AutomationElement.HelpTextProperty, AutomationElement.IsEnabledProperty, AutomationElement.HasKeyboardFocusProperty, AutomationElement.BoundingRectangleProperty, AutomationElement.IsPasswordProperty, AutomationElement.IsOffscreenProperty, AutomationElement.ProcessIdProperty, ValuePattern.ValueProperty, TogglePattern.ToggleStateProperty, SelectionItemPattern.IsSelectedProperty }) c.Add(p); return c; }
  static object Got(AutomationElement e, AutomationProperty p) { try { var v = e.GetCachedPropertyValue(p, true); return v == AutomationElement.NotSupported ? null : v; } catch { return null; } }
  static AutomationElement Fresh(AutomationElement e) { try { return e.GetUpdatedCache(Want()); } catch (ElementNotAvailableException) { throw new Oops("That ref is gone. Use see again."); } }
  static R Where(AutomationElement e) { var v = Got(e, AutomationElement.BoundingRectangleProperty); return v is R ? (R)v : R.Empty; }
  static bool Secret(AutomationElement e) { return true.Equals(Got(e, AutomationElement.IsPasswordProperty)); }
  static string Role(AutomationElement e) { var t = Got(e, AutomationElement.ControlTypeProperty) as ControlType; string r; if (t == null || !ROLE.TryGetValue(t.Id, out r)) r = "Group"; var b = Where(e); return r == "TextField" && !b.IsEmpty && b.Height > 70 ? "TextArea" : r; }
  static string Words(AutomationElement e, int n) { try { object p; if (e.TryGetCurrentPattern(TextPattern.Pattern, out p)) return ((TextPattern)p).DocumentRange.GetText(n) ?? ""; } catch { } return ""; }
  static J Describe(AutomationElement e) {
    var role = Role(e); var label = ((Got(e, AutomationElement.NameProperty) as string) ?? "").Trim(); if (label == "") label = ((Got(e, AutomationElement.HelpTextProperty) as string) ?? "").Trim(); var o = new J { { "role", role }, { "label", Clip(label, 160) } };
    if (Secret(e)) o["secret"] = true; else { var v = Got(e, ValuePattern.ValueProperty) as string; if (string.IsNullOrEmpty(v) && (role == "TextArea" || role == "TextField")) v = Words(e, 3000); if (!string.IsNullOrEmpty(v) && v != label) o["value"] = Clip(v.Replace("\r\n", "\n").Replace('\r', '\n'), role == "TextArea" ? 3000 : 400); }
    var t = Got(e, TogglePattern.ToggleStateProperty); if (t is ToggleState && role != "Button") o["value"] = (ToggleState)t == ToggleState.On ? "on" : "off"; var b = Box(Where(e)); if (b != null) o["at"] = b;
    if (false.Equals(Got(e, AutomationElement.IsEnabledProperty))) o["off"] = true; if (true.Equals(Got(e, AutomationElement.HasKeyboardFocusProperty))) o["focused"] = true; if (true.Equals(Got(e, SelectionItemPattern.IsSelectedProperty))) o["selected"] = true; return o;
  }
  static bool Walk(AutomationElement top, List<J> list, int max, DateTime until) {
    bool cut = false; int seen = 0; var want = Want();
    Action<AutomationElement, int, string> go = null; go = (e, depth, inside) => {
      if (cut || depth > 50) return; AutomationElementCollection kids; try { using (want.Activate()) kids = e.FindAll(TreeScope.Children, Condition.TrueCondition); } catch { return; }
      foreach (AutomationElement k in kids) {
        if (cut) return; if (list.Count >= max || DateTime.UtcNow > until || ++seen > 6000) { cut = true; return; } var role = Role(k); var kind = Got(k, AutomationElement.ControlTypeProperty) as ControlType; if (kind == ControlType.ScrollBar || kind == ControlType.TitleBar) continue; if (true.Equals(Got(k, AutomationElement.IsOffscreenProperty)) && role != "Group") continue;
        bool usable = USE.Contains(role), text = role == "StaticText" || role == "Heading" || role == "Image"; var under = inside; string val;
        if (usable || text) { var o = Describe(k); val = o.ContainsKey("value") ? (string)o["value"] : ""; var lab = (string)o["label"]; bool says = lab != "" || val != ""; if ((usable || says) && !(text && inside != "" && (lab == inside || val == inside))) { o["ref"] = Keep(k); list.Add(o); } if (usable && lab != "") under = lab; }
        if (role != "StaticText") go(k, depth + 1, under);
      } };
    go(top, 0, ""); return cut;
  }

  /* ---------- waiting for the person ---------- */
  static uint mine; // when this program last pressed something
  static uint LastInput() { var l = new W.LAST { size = 8 }; W.GetLastInputInfo(ref l); return l.time; }
  static bool Busy(int need) { uint t = LastInput(); int ago = unchecked((int)((uint)Environment.TickCount - t)); return ago < need && unchecked((int)(t - mine)) > 60; }
  static void Turn() { bool told = false; var end = DateTime.UtcNow.AddSeconds(25); while (Busy(700)) { if (!told) { told = true; Send(new J { { "ev", "waiting" } }); } if (DateTime.UtcNow > end) throw new Oops("busy: the person is using the mouse and keyboard"); Nap(80); } if (told) { Send(new J { { "ev", "going" } }); Nap(70); } }

  /* ---------- pressing ---------- */
  static readonly HashSet<ushort> FAR = new HashSet<ushort> { 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E, 0xB0, 0xB1, 0xB3 };
  static W.INPUT Key(ushort vk, bool up) { return new W.INPUT { type = 1, u = new W.U { k = new W.KEYB { vk = vk, scan = (ushort)W.MapVirtualKey(vk, 0), flags = (up ? 2u : 0) | (FAR.Contains(vk) ? 1u : 0) } } }; }
  static W.INPUT Letter(char c, bool up) { return new W.INPUT { type = 1, u = new W.U { k = new W.KEYB { scan = c, flags = 4u | (up ? 2u : 0) } } }; }
  static W.INPUT Mouse(uint f, int data = 0, int x = 0, int y = 0) { return new W.INPUT { type = 0, u = new W.U { m = new W.MOUSE { flags = f, data = data, dx = x, dy = y } } }; }
  static void Post(params W.INPUT[] i) { var n = W.SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(W.INPUT))); mine = (uint)Environment.TickCount; if (n != i.Length) throw new Oops("Windows didn't let that through. The app in front may run as administrator."); }
  static void Move(double x, double y) { int l = W.GetSystemMetrics(76), t = W.GetSystemMetrics(77), w = Math.Max(2, W.GetSystemMetrics(78)), h = Math.Max(2, W.GetSystemMetrics(79)); Post(Mouse(0x0001 | 0x8000 | 0x4000, 0, (int)Math.Round((x - l) * 65535 / (w - 1)), (int)Math.Round((y - t) * 65535 / (h - 1)))); }
  static void Borrowing(bool stay, Action f) { W.POINT p; W.GetCursorPos(out p); try { f(); } finally { if (!stay) { Nap(60); W.SetCursorPos(p.X, p.Y); mine = (uint)Environment.TickCount; } } }
  static DateTime pressed; // two single clicks in a row must never turn into a double-click
  static void Press(double x, double y, bool right, int n) { Move(x, y); Nap(50); while ((DateTime.UtcNow - pressed).TotalMilliseconds < 1000) Nap(40); for (int i = 0; i < Math.Max(1, n); i++) { Post(Mouse(right ? 8u : 2u)); Nap(35); Post(Mouse(right ? 0x10u : 4u)); Nap(50); } pressed = DateTime.UtcNow; }
  static IntPtr Owner(double x, double y) { // whose spot is it
    foreach (var h in Tops()) { if (!W.IsWindowVisible(h) || W.IsIconic(h) || Cloaked(h)) continue; var r = Frame(h); if (x < r.X || y < r.Y || x >= r.X + r.Width || y >= r.Y + r.Height || r.Width == 0) continue; if ((W.GetWindowLong(h, -20) & 0x20) != 0) continue; /* clicks go through it, like Dot itself */ var p = PidOf(h); Allowed(p, h); return h; }
    return IntPtr.Zero;
  }
  static readonly Dictionary<string, ushort> KEYS = new Dictionary<string, ushort>(StringComparer.OrdinalIgnoreCase) { { "Enter", 13 }, { "Return", 13 }, { "Tab", 9 }, { "Space", 32 }, { "Backspace", 8 }, { "Escape", 27 }, { "Esc", 27 }, { "Delete", 0x2E }, { "Insert", 0x2D }, { "Home", 0x24 }, { "End", 0x23 }, { "PageUp", 0x21 }, { "PageDown", 0x22 }, { "Left", 0x25 }, { "Up", 0x26 }, { "Right", 0x27 }, { "Down", 0x28 }, { "ArrowLeft", 0x25 }, { "ArrowUp", 0x26 }, { "ArrowRight", 0x27 }, { "ArrowDown", 0x28 } };
  static void Chord(List<ushort> mods, ushort vk) { try { foreach (var m in mods) { Post(Key(m, false)); Nap(8); } Post(Key(vk, false)); Nap(25); Post(Key(vk, true)); } finally { foreach (var m in Enumerable.Reverse(mods)) Post(Key(m, true)); } Nap(15); }
  static bool SecretNow() { try { var e = AutomationElement.FocusedElement; return e != null && e.Current.IsPassword; } catch { return false; } }
  static void Write(string t, bool soft) {
    var lines = t.Replace("\r\n", "\n").Split('\n'); for (int i = 0; i < lines.Length; i++) { if (i > 0) Chord(soft ? new List<ushort> { 0x10 } : new List<ushort>(), 13);
      for (int at = 0; at < lines[i].Length;) { if (halted) throw new Oops("stopped"); if (SecretNow()) throw new Oops("secret"); int n = Math.Min(14, lines[i].Length - at); if (at + n < lines[i].Length && char.IsHighSurrogate(lines[i][at + n - 1])) n++; if (Busy(400)) Turn(); Post(lines[i].Substring(at, n).SelectMany(c => new[] { Letter(c, false), Letter(c, true) }).ToArray()); at += n; Nap(12); } }
  }

  /* ---------- menus ---------- */
  static AutomationElementCollection Kids(AutomationElement e, Condition c, TreeScope s = TreeScope.Children) { using (Want().Activate()) return e.FindAll(s, c); }
  static readonly Condition ITEM = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.MenuItem);
  static string Same(string s) { int t = (s ?? "").IndexOf('\t'); return (t >= 0 ? s.Substring(0, t) : s ?? "").Replace("...", "").Replace("…", "").Replace("&", "").Trim().ToLowerInvariant(); }
  static List<AutomationElement> Popup(AutomationElement from, uint pid, HashSet<string> before) { // what opened after a menu was opened
    for (int i = 0; i < 12; i++) { Nap(80); var inside = Kids(from, ITEM, TreeScope.Descendants).Cast<AutomationElement>().ToList(); if (inside.Count > 0) return inside;
      foreach (AutomationElement w in Kids(AutomationElement.RootElement, new PropertyCondition(AutomationElement.ProcessIdProperty, (int)pid))) { var l = Kids(w, ITEM, TreeScope.Descendants).Cast<AutomationElement>().Where(x => !before.Contains(Id(x))).ToList(); if (l.Count > 0) return l; } } return new List<AutomationElement>();
  }
  static string Id(AutomationElement e) { try { return string.Join(".", e.GetRuntimeId()); } catch { return ""; } }
  static J Menu(J a) {
    var h = Ready(a); var pid = PidOf(h); var path = ((a.ContainsKey("path") ? a["path"] : null) as IEnumerable ?? new object[0]).Cast<object>().Select(x => x.ToString()).ToList(); var win = AutomationElement.FromHandle(h); var bar = Kids(win, new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.MenuBar), TreeScope.Descendants).Cast<AutomationElement>().OrderByDescending(m => Kids(m, ITEM).Count).FirstOrDefault(m => { var l = Kids(m, ITEM, TreeScope.Descendants); return l.Count > 1 || l.Count == 1 && (Got(l[0], AutomationElement.NameProperty) as string) != "System"; }); // every window also has a tiny one with only Move, Size and Close
    if (bar == null) throw new Oops("This app has no menu bar Dot can use. Use see, and click its buttons instead."); var now = Kids(bar, ITEM, TreeScope.Descendants).Cast<AutomationElement>().ToList(); bool press = a.ContainsKey("press") && true.Equals(a["press"]); AutomationElement at = null; bool opened = false;
    Func<AutomationElement, string> name = e => (Got(e, AutomationElement.NameProperty) as string) ?? ""; Func<AutomationElement, bool> more = e => { object p; return e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p) && ((ExpandCollapsePattern)p).Current.ExpandCollapseState != ExpandCollapseState.LeafNode; };
    try {
      for (int i = 0; i < path.Count; i++) {
        at = now.FirstOrDefault(x => Same(name(x)) == Same(path[i])) ?? now.FirstOrDefault(x => Same(path[i]) != "" && Same(name(x)).StartsWith(Same(path[i]))); if (at == null) throw new Oops("There is no “" + path[i] + "” there. It has: " + string.Join(", ", now.Select(name).Where(x => x != "").Take(60)));
        if (i == path.Count - 1 && press) { if (more(at)) throw new Oops("“" + path[i] + "” is a menu. Say which item in it."); if (!at.Current.IsEnabled) throw new Oops("“" + path[i] + "” is switched off right now."); Turn(); var n = name(at); if (!Quiet(at)) { var r = Where(Fresh(at)); if (r.IsEmpty || r.Width <= 0) throw new Oops("“" + path[i] + "” can't be pressed from here."); Borrowing(false, () => Press(r.X + r.Width / 2, r.Y + r.Height / 2, false, 1)); } opened = false; return new J { { "pressed", n } }; }
        object q; var seen = new HashSet<string>(now.Select(Id)); if (!at.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out q)) { var under = Kids(at, ITEM, TreeScope.Descendants).Cast<AutomationElement>().ToList(); if (under.Count == 0) { now = under; if (i < path.Count - 1) throw new Oops("“" + path[i] + "” has nothing in it."); break; } if (press && at.TryGetCurrentPattern(InvokePattern.Pattern, out q)) { Turn(); Soon(() => ((InvokePattern)q).Invoke()); mine = (uint)Environment.TickCount; opened = true; Nap(250); } now = Kids(at, ITEM, TreeScope.Descendants).Cast<AutomationElement>().ToList(); continue; } Turn(); Soon(() => ((ExpandCollapsePattern)q).Expand()); mine = (uint)Environment.TickCount; opened = true; now = Popup(at, pid, seen);
      }
      if (press) throw new Oops("Say which item in the menu.");
      return new J { { "title", at == null ? "" : name(at) }, { "leaf", path.Count > 0 && now.Count == 0 }, { "items", now.Where(x => name(x) != "").Select(x => { var o = new J { { "t", name(x).Split('\t')[0] } }; if (false.Equals(Got(x, AutomationElement.IsEnabledProperty))) o["off"] = true; if (more(x)) o["more"] = true; if (Got(x, TogglePattern.ToggleStateProperty) is ToggleState && (ToggleState)Got(x, TogglePattern.ToggleStateProperty) == ToggleState.On) o["on"] = true; return o; }).ToList() } };
    } finally { if (opened) for (int i = 0; i <= path.Count; i++) { if (W.GetForegroundWindow() == h) Tap(27); Nap(40); } }
  }

  /* ---------- using something without the mouse ---------- */
  static void Soon(Action f) { Exception bad = null; var t = Task.Run(() => { try { f(); } catch (Exception e) { bad = e; } }); if (t.Wait(1500) && bad != null) throw bad; } // a button that opens a question only answers once that is closed
  static bool Quiet(AutomationElement e) {
    var role = Role(e); object p; try {
      if (role == "ListItem" || role == "TreeItem" || role == "DataItem" || role == "Tab" || role == "RadioButton") { if (e.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p)) { Soon(() => ((SelectionItemPattern)p).Select()); return Done(); } return false; } // never Invoke: in File Explorer that opens the file
      if (role == "CheckBox" && e.TryGetCurrentPattern(TogglePattern.Pattern, out p)) { Soon(() => ((TogglePattern)p).Toggle()); return Done(); }
      if (e.TryGetCurrentPattern(InvokePattern.Pattern, out p)) { Soon(() => ((InvokePattern)p).Invoke()); return Done(); }
      if (e.TryGetCurrentPattern(TogglePattern.Pattern, out p)) { Soon(() => ((TogglePattern)p).Toggle()); return Done(); }
      if (e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p)) { Soon(() => { var x = (ExpandCollapsePattern)p; if (x.Current.ExpandCollapseState == ExpandCollapseState.Expanded) x.Collapse(); else x.Expand(); }); return Done(); }
    } catch (ElementNotEnabledException) { throw new Oops("That is switched off right now."); } catch (Oops) { throw; } catch { } return false;
  }
  static bool Done() { mine = (uint)Environment.TickCount; return true; }

  /* ---------- apps ---------- */
  static T Sta<T>(Func<T> f) { T v = default(T); Exception bad = null; var t = new Thread(() => { try { v = f(); } catch (Exception e) { bad = e; } }); t.SetApartmentState(ApartmentState.STA); t.Start(); if (!t.Join(20000)) throw new Oops("Windows took too long to answer."); if (bad != null) throw bad; return v; }
  static List<string[]> apps; static DateTime appsAt;
  static List<string[]> Apps() { if (apps != null && DateTime.UtcNow - appsAt < TimeSpan.FromMinutes(2)) return apps;
    apps = Sta(() => { var l = new List<string[]>(); dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")); dynamic items = sh.NameSpace("shell:AppsFolder").Items(); int n = items.Count; for (int i = 0; i < n; i++) { dynamic x = items.Item(i); string name = x.Name, id = x.Path; if (!string.IsNullOrEmpty(id) && id.IndexOf("://") < 0 && name.IndexOf("uninstall", StringComparison.OrdinalIgnoreCase) < 0) l.Add(new[] { name, id }); } return l; }); appsAt = DateTime.UtcNow; return apps; }
  static string Tail(string id) { return id.Substring(id.LastIndexOf('\\') + 1).ToLowerInvariant(); }
  static bool Is(IntPtr h, string id, string name) { var p = PidOf(h); return Exe(p) == Tail(id) || string.Equals(ModelId(p), id, StringComparison.OrdinalIgnoreCase) || string.Equals(NameOf(p, h), name, StringComparison.OrdinalIgnoreCase); }
  static IVolume Speakers() { IDevice d; if (((IDevices)new Devices()).GetDefaultAudioEndpoint(0, 1, out d) != 0 || d == null) throw new Oops("This computer has no speakers right now."); var g = typeof(IVolume).GUID; object o; if (d.Activate(ref g, 23, IntPtr.Zero, out o) != 0) throw new Oops("The speakers don't answer."); return (IVolume)o; }

  /* ---------- what Glide can ask for ---------- */
  static double? Num(J a, string k) { object v; return a.TryGetValue(k, out v) && v != null && !(v is string) && !(v is bool) ? Convert.ToDouble(v) : (double?)null; }
  static string Str(J a, string k) { object v; return a.TryGetValue(k, out v) ? v as string ?? "" : ""; }
  static bool Yes(J a, string k) { object v; return a.TryGetValue(k, out v) && true.Equals(v); }
  static double Need(J a, string k) { var n = Num(a, k); if (n == null) throw new Oops("Say where: a ref, or x and y."); return n.Value; }
  static IntPtr held;
  static AutomationElement Item(AutomationElement e) { // a spot on an icon is often just its picture or its name
    var r = Role(e); if (r != "StaticText" && r != "Image" && r != "TextField") return e; try { var p = TreeWalker.ControlViewWalker.GetParent(e, Want()); if (p != null) { var q = Role(p); if (q == "ListItem" || q == "DataItem" || q == "TreeItem" || q == "Button" || q == "Link" || q == "Tab" || q == "MenuItem") return p; } } catch { } return e;
  }
  static J With(J o, uint pid, IntPtr h) { o["app"] = NameOf(pid, h); o["bid"] = h != IntPtr.Zero ? Bid(h) : Exe(pid); return o; }
  static IntPtr Top(AutomationElement e) { try { var w = TreeWalker.RawViewWalker; for (var x = e; x != null; x = w.GetParent(x)) { var n = x.Current.NativeWindowHandle; if (n != 0) return W.GetAncestor(new IntPtr(n), 2); } } catch { } return IntPtr.Zero; }
  static J Run(string op, J a) {
    switch (op) {
      case "perms": return new J { { "access", true }, { "screen", true } };
      case "ask": return new J();
      case "deny": deny = new HashSet<string>(((IEnumerable)a["ids"]).Cast<object>().Select(x => x.ToString().ToLowerInvariant())); return new J();
      case "front": { var h = FrontWindow(); var o = About(h); if (h != IntPtr.Zero && !Shut(Bid(h), PidOf(h))) { o["title"] = Clip(Text(h), 160); var b = Box(Frame(h)); if (b != null) o["at"] = b; } return o; }
      case "hold": { var h = FrontWindow(); held = h != IntPtr.Zero && PidOf(h) != me ? h : IntPtr.Zero; return new J(); }
      case "back": { var h = held; held = IntPtr.Zero; var f = FrontWindow(); if (h != IntPtr.Zero && W.IsWindow(h) && (f == IntPtr.Zero || PidOf(f) == me)) Bring(h); return new J(); }
      case "see": { var h = Ready(a); var o = About(h); o["title"] = Clip(Text(h), 160); var b = Box(Frame(h)); if (b != null) o["at"] = b; var l = new List<J>(); var end = DateTime.UtcNow.AddSeconds(1.8); var pid = PidOf(h); bool cut = false;
          foreach (var t in Tops()) { if (t == h || !W.IsWindowVisible(t) || Cloaked(t)) continue; uint q; W.GetWindowThreadProcessId(t, out q); var c = Class(t); if (q == pid && (c == "#32768" || c.IndexOf("Popup", StringComparison.OrdinalIgnoreCase) >= 0)) cut |= Walk(AutomationElement.FromHandle(t), l, 90, end); } // a menu that is open now
          cut |= Walk(AutomationElement.FromHandle(h), l, 260, end); o["list"] = l; o["cut"] = cut; o["secure"] = SecretNow(); return o; }
      case "at": { double x = Need(a, "x"), y = Need(a, "y"); var h = Owner(x, y); if (h == IntPtr.Zero) return new J(); var o = new J(); try { var e = Fresh(AutomationElement.FromPoint(new System.Windows.Point(x, y))); if (e.Current.ProcessId != me) { e = Item(e); o = Describe(e); Really(o, h, e); } } catch (Oops) { } catch { } return With(o, PidOf(h), h); }
      case "one": { var e = Fresh(El(a)); var pid = (uint)e.Current.ProcessId; var h = Top(e); if (h != IntPtr.Zero) pid = PidOf(h); Allowed(pid, h); var o = Describe(e); Really(o, h, e); return With(o, pid, h); }
      case "focus": { var h = Ready(a); AutomationElement e = null; try { e = AutomationElement.FocusedElement; } catch { } if (e == null) return new J { { "none", true } }; e = Fresh(e); var o = Describe(e); Really(o, h, e); if ((string)o["role"] == "Window" || (string)o["role"] == "Group" && !o.ContainsKey("value")) o["none"] = true; o["secure"] = Secret(e); return o; }
      case "click": {
          bool right = Str(a, "button") == "right", stay = Yes(a, "stay"); int n = (int)(Num(a, "count") ?? 1); double x, y;
          if (a.ContainsKey("ref")) { var e = Fresh(El(a)); var h = Top(e); var pid = h != IntPtr.Zero ? PidOf(h) : (uint)e.Current.ProcessId; Allowed(pid, h); var role = Role(e); bool typing = role == "TextField" || role == "TextArea" || role == "ComboBox"; if (false.Equals(Got(e, AutomationElement.IsEnabledProperty))) throw new Oops("That is switched off right now.");
            if (!typing && !right && !stay && n == 1 && Quiet(e)) return new J { { "how", "quiet" } }; object p; if (e.TryGetCurrentPattern(ScrollItemPattern.Pattern, out p)) try { ((ScrollItemPattern)p).ScrollIntoView(); Nap(120); e = Fresh(e); } catch { }
            if (h != IntPtr.Zero && W.GetForegroundWindow() != h && !stay) Bring(h); if (typing && role != "ComboBox" && !Secret(e) && !stay && !right && n == 1) try { e.SetFocus(); Nap(60); if (e.Current.HasKeyboardFocus) return new J { { "how", "quiet" } }; } catch { }
            var r = Where(e); if (r.IsEmpty || double.IsInfinity(r.X) || r.Width <= 0) throw new Oops("That can't be clicked: it has no place on the screen."); x = r.X + r.Width / 2; y = r.Y + r.Height / 2; } else { x = Need(a, "x"); y = Need(a, "y"); }
          Owner(x, y); Turn(); Owner(x, y); Borrowing(stay, () => Press(x, y, right, n)); return new J { { "how", "mouse" } }; }
      case "drag": { double x = Need(a, "x"), y = Need(a, "y"), x2 = Need(a, "x2"), y2 = Need(a, "y2"); Owner(x, y); Owner(x2, y2); Turn(); Borrowing(false, () => { Move(x, y); Nap(60); Post(Mouse(2)); try { Nap(110); for (int i = 1; i <= 16; i++) { double k = i / 16.0, s = k * k * (3 - 2 * k); Move(x + (x2 - x) * s, y + (y2 - y) * s); Nap(12); } Nap(110); } finally { Post(Mouse(4)); } }); return new J(); }
      case "scroll": { double x = Need(a, "x"), y = Need(a, "y"), dy = Num(a, "dy") ?? 0, dx = Num(a, "dx") ?? 0; Owner(x, y); Turn(); Borrowing(false, () => { Move(x, y); Nap(30); int n = (int)Math.Max(1, Math.Round(Math.Max(Math.Abs(dx), Math.Abs(dy)) / 100)); for (int i = 0; i < n; i++) { if (dy != 0) Post(Mouse(0x800, dy > 0 ? -120 : 120)); if (dx != 0) Post(Mouse(0x1000, dx > 0 ? 120 : -120)); Nap(18); } }); return new J(); }
      case "type": { var h = Ready(a); if (SecretNow()) throw new Oops("secret"); Turn(); Ready(new J { { "pid", (int)PidOf(h) } }); if (Yes(a, "replace")) { Chord(new List<ushort> { 0x11 }, 0x41); Nap(60); } Write(Str(a, "text"), Yes(a, "soft")); return new J(); }
      case "key": {
          var h = Ready(a); var n = Str(a, "name"); if (n != "Escape" && SecretNow()) throw new Oops("secret"); var mods = new List<ushort>(); foreach (var m in ((a.ContainsKey("mods") ? a["mods"] : null) as IEnumerable ?? new object[0]).Cast<object>().Select(v => v.ToString())) { if (m == "ctrl" || m == "cmd") mods.Add(0x11); else if (m == "shift") mods.Add(0x10); else if (m == "alt") mods.Add(0x12); else throw new Oops("Dot doesn't use the Windows key."); }
          ushort vk; int f; if (KEYS.TryGetValue(n, out vk)) { } else if (n.Length > 1 && (n[0] == 'F' || n[0] == 'f') && int.TryParse(n.Substring(1), out f) && f > 0 && f < 25) vk = (ushort)(0x6F + f); else if (n.Length == 1) { var s = W.VkKeyScan(char.ToLowerInvariant(n[0])); if (s == -1) throw new Oops("There is no key called " + n + "."); vk = (ushort)(s & 0xFF); if ((s & 0x100) != 0 && !mods.Contains(0x10)) mods.Add(0x10); } else throw new Oops("There is no key called " + n + ".");
          Turn(); Ready(new J { { "pid", (int)PidOf(h) } }); int times = (int)Math.Min(40, Math.Max(1, Num(a, "times") ?? 1)); for (int i = 0; i < times; i++) { if (halted) throw new Oops("stopped"); Chord(mods, vk); Nap(20); } return new J(); }
      case "menu": return Menu(a);
      case "who": return new J { { "list", Tops().Where(h => Real(h) && !W.IsIconic(h)).Select(h => new J { { "bid", Bid(h) } }).ToList() } }; // which programs have something on the screen now. Quick, unlike windows
      case "windows": { var l = new List<J>(); var f = FrontWindow(); foreach (var h in Tops()) { if (!Real(h)) continue; var p = PidOf(h); if (p == me) continue; var r = Frame(h); if (r.Width < 60 && !W.IsIconic(h)) continue; AutomationElement e; try { e = AutomationElement.FromHandle(h); } catch { continue; } var bid = Bid(h); l.Add(new J { { "ref", Keep(e) }, { "app", NameOf(p, h) }, { "bid", bid }, { "title", Shut(bid, p) ? "" : Clip(Text(h), 120) }, { "at", Box(r) }, { "small", W.IsIconic(h) }, { "front", h == f } }); } return new J { { "list", l } }; }
      case "window": {
          var e = El(a); var h = Top(e); if (h == IntPtr.Zero || !W.IsWindow(h)) throw new Oops("That window is closed."); Allowed(PidOf(h), h); var how = Str(a, "how"); if (how == "minimise") { W.ShowWindow(h, 6); return new J(); } if (how == "close") { W.PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); return new J(); }
          if (W.IsIconic(h) || how == "place" && W.IsZoomed(h)) { W.ShowWindow(h, 9); Nap(250); }
          if (how == "place") for (int i = 0; i < 2; i++) { W.RECT o; W.GetWindowRect(h, out o); var v = Frame(h); /* windows have an invisible edge */ double l = v.X - o.L, t = v.Y - o.T, rr = o.R - (v.X + v.Width), bb = o.B - (v.Y + v.Height); W.SetWindowPos(h, IntPtr.Zero, (int)(Need(a, "x") - l), (int)(Need(a, "y") - t), (int)(Need(a, "w") + l + rr), (int)(Need(a, "h") + t + bb), 0x14); Nap(60); }
          if (how == "full") W.ShowWindow(h, 3); Bring(h); return new J { { "at", Box(Frame(h)) } }; }
      case "installed": { var open = Tops().Where(Real).Select(h => new { exe = Exe(PidOf(h)), id = ModelId(PidOf(h)).ToLowerInvariant(), name = NameOf(PidOf(h), h).ToLowerInvariant() }).ToList(); return new J { { "list", Apps().Select(x => new J { { "name", x[0] }, { "file", Path.GetFileNameWithoutExtension(Tail(x[1])) }, { "id", x[1] }, { "running", open.Any(o => o.exe == Tail(x[1]) || o.id == x[1].ToLowerInvariant() || o.name == x[0].ToLowerInvariant()) } }).ToList() } }; }
      case "open": {
          var id = Str(a, "app"); var app = Apps().FirstOrDefault(x => x[1] == id); if (app == null) throw new Oops("That app isn't on this computer."); if (deny.Contains(Tail(id))) throw new Oops("closed: " + app[0]); var there = Tops().Where(h => Real(h) && Is(h, id, app[0])).ToList(); if (there.Count > 0 && Tail(id) != "explorer.exe") { Bring(there[0]); return About(there[0]); }
          var was = new HashSet<IntPtr>(Tops().Where(Real)); Process.Start(new ProcessStartInfo("explorer.exe", "\"shell:AppsFolder\\" + id + "\"") { UseShellExecute = false }); for (int i = 0; i < 120; i++) { Nap(120); if (halted) throw new Oops("stopped"); var n = Tops().Where(h => Real(h) && !was.Contains(h) && PidOf(h) != me).ToList(); if (n.Count == 0) continue; var h2 = n.FirstOrDefault(h => Is(h, id, app[0])); if (h2 == IntPtr.Zero) { if (i < 25) continue; h2 = n[0]; } Nap(250); if (Shut(Bid(h2), PidOf(h2))) throw new Oops("closed: " + NameOf(PidOf(h2), h2)); Bring(h2); return About(h2); } throw new Oops("It didn't open in time."); }
      case "launch": { // a file or folder, in the program Windows uses for it; Glide has checked that it isn't one that runs something
          var path = Str(a, "path"); if (!File.Exists(path) && !Directory.Exists(path)) throw new Oops("There is nothing there."); var was = new HashSet<IntPtr>(Tops().Where(Real)); var name = Path.GetFileNameWithoutExtension(path.TrimEnd('\\')); Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
          for (int i = 0; i < 70; i++) { Nap(120); if (halted) throw new Oops("stopped"); var l = Tops().Where(h => Real(h) && PidOf(h) != me).ToList(); var h2 = l.FirstOrDefault(h => !was.Contains(h)); if (h2 == IntPtr.Zero && i > 12) h2 = l.FirstOrDefault(h => name != "" && Text(h).IndexOf(name, StringComparison.OrdinalIgnoreCase) >= 0); if (h2 == IntPtr.Zero) continue; Nap(250); if (!Shut(Bid(h2), PidOf(h2))) Bring(h2); return About(h2); } return new J(); }
      case "quit": { var id = Str(a, "app"); var app = Apps().FirstOrDefault(x => x[1] == id); Func<List<IntPtr>> l = () => Tops().Where(h => Real(h) && Is(h, id, app == null ? id : app[0]) && PidOf(h) != me).ToList(); var w = l(); if (w.Count == 0) throw new Oops("That app isn't open."); foreach (var h in w) { Allowed(PidOf(h), h); W.PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); } for (int i = 0; i < 12 && l().Count > 0; i++) Nap(150); return new J { { "closed", l().Count == 0 } }; }
      case "media": Tap((ushort)(Str(a, "what") == "next" ? 0xB0 : Str(a, "what") == "previous" ? 0xB1 : 0xB3)); return new J();
      case "volume": { var s = Speakers(); var g = Guid.Empty; float v; s.GetMasterVolumeLevelScalar(out v); double now = Math.Round(v * 100); if (Num(a, "set") != null) now = Num(a, "set").Value; else if (Num(a, "change") != null) now += Num(a, "change").Value; else goto say; now = Math.Max(0, Math.Min(100, Math.Round(now))); s.SetMasterVolumeLevelScalar((float)(now / 100), ref g); say: if (a.ContainsKey("mute")) s.SetMute(Yes(a, "mute"), ref g); return new J { { "volume", (int)now } }; }
      default: throw new Oops("unknown: " + op);
    }
  }

  [MTAThread] static void Main(string[] argv) {
    uint.TryParse(argv.FirstOrDefault(), out me); stdout = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); var stdin = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); Names(); var line = new BlockingCollection<J>();
    var work = new Thread(() => { foreach (var q in line.GetConsumingEnumerable()) { var op = Str(q, "op"); if (op == "halt") { halted = false; continue; } object id; q.TryGetValue("id", out id); J o; try { if (halted) throw new Oops("stopped"); o = Run(op, q); } catch (Oops e) { o = new J { { "error", e.Message } }; } catch (ElementNotAvailableException) { o = new J { { "error", "That ref is gone. Use see again." } }; } catch (Exception e) { o = new J { { "error", e.Message } }; } o["id"] = id ?? 0; Send(o); } }) { IsBackground = true }; work.SetApartmentState(ApartmentState.MTA); work.Start();
    string s; while ((s = stdin.ReadLine()) != null) { J q; try { q = json.Deserialize<J>(s); } catch { continue; } if (q == null) continue; if (Str(q, "op") == "halt") halted = true; line.Add(q); } // Glide closed when this ends
  }
}
