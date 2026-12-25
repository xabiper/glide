// Dot's eyes and hands on a Mac. Glide starts this small program only while Dot is switched on, and talks to it over a pipe: one line of JSON in, one line out.
// It can see and use what macOS shows to accessibility tools. It never types into password boxes, and refuses apps Glide tells it to stay out of.
import AppKit
import ApplicationServices
import Carbon.HIToolbox

typealias J = [String: Any]
struct Oops: Error { let text: String; init(_ t: String) { text = t } }
let out = FileHandle.standardOutput, outLock = NSLock()
func send(_ o: J) { guard let d = try? JSONSerialization.data(withJSONObject: o) else { return }; outLock.lock(); out.write(d); out.write(Data([10])); outLock.unlock() }
func onMain<T>(_ f: () -> T) -> T { Thread.isMainThread ? f() : DispatchQueue.main.sync(execute: f) }
func nap(_ ms: Int) { usleep(useconds_t(ms * 1000)) }

// ---------- reading the screen ----------
func attr(_ e: AXUIElement, _ n: String) -> AnyObject? { var v: AnyObject?; return AXUIElementCopyAttributeValue(e, n as CFString, &v) == .success ? v : nil }
func str(_ v: AnyObject?) -> String { if let s = v as? String { return s }; if let n = v as? NSNumber { return n.stringValue }; if let a = v as? NSAttributedString { return a.string }; return "" }
func isEl(_ v: AnyObject?) -> AXUIElement? { guard let v, CFGetTypeID(v) == AXUIElementGetTypeID() else { return nil }; return (v as! AXUIElement) }
func frame(_ p: AnyObject?, _ s: AnyObject?) -> CGRect? {
  guard let p, let s, CFGetTypeID(p) == AXValueGetTypeID(), CFGetTypeID(s) == AXValueGetTypeID() else { return nil }
  var a = CGPoint.zero, b = CGSize.zero; guard AXValueGetValue(p as! AXValue, .cgPoint, &a), AXValueGetValue(s as! AXValue, .cgSize, &b) else { return nil }; return CGRect(origin: a, size: b)
}
func frameOf(_ e: AXUIElement) -> CGRect? { frame(attr(e, "AXPosition"), attr(e, "AXSize")) }
func acts(_ e: AXUIElement) -> [String] { var a: CFArray?; return AXUIElementCopyActionNames(e, &a) == .success ? (a as? [String] ?? []) : [] }
func pidOf(_ e: AXUIElement) -> pid_t { var p: pid_t = 0; AXUIElementGetPid(e, &p); return p }
func box(_ r: CGRect) -> [Int] { [r.minX, r.minY, r.width, r.height].map { $0.isFinite ? Int(max(-1e6, min(1e6, $0)).rounded()) : 0 } }
func clip(_ s: String, _ n: Int) -> String { let t = s.replacingOccurrences(of: "\u{FFFC}", with: ""); return t.count > n ? String(t.prefix(n)) + "…" : t }

var refs: [Int: AXUIElement] = [:], nextRef = 1, order: [Int] = []
var known: [CFHashCode: [Int]] = [:] // the same thing keeps its number, so Glide only has to say what changed
func keep(_ e: AXUIElement) -> Int {
  let h = CFHash(e); if let l = known[h], let r = l.first(where: { refs[$0].map { CFEqual($0, e) } ?? false }) { return r }
  let r = nextRef; nextRef += 1; refs[r] = e; known[h, default: []].append(r); order.append(r)
  if order.count > 6000 { for o in order.prefix(3000) { if let x = refs[o] { let k = CFHash(x); known[k]?.removeAll { $0 == o }; if known[k]?.isEmpty == true { known[k] = nil } }; refs[o] = nil }; order.removeFirst(3000) }; return r
}
func el(_ a: J) throws -> AXUIElement { guard let r = a["ref"] as? Int, let e = refs[r] else { throw Oops("That ref is gone. Use see again.") }; return e }

let NAMES = ["AXRole", "AXSubrole", "AXTitle", "AXDescription", "AXValue", "AXPosition", "AXSize", "AXEnabled", "AXFocused", "AXHelp", "AXPlaceholderValue", "AXSelected", "AXChildren", "AXTitleUIElement"]
let USE: Set<String> = ["AXButton", "AXTextField", "AXTextArea", "AXSearchField", "AXCheckBox", "AXRadioButton", "AXPopUpButton", "AXMenuButton", "AXComboBox", "AXSlider", "AXLink", "AXMenuItem", "AXMenuBarItem", "AXDisclosureTriangle", "AXIncrementor", "AXColorWell", "AXTab", "AXSwitch", "AXDockItem", "AXSegmentedControl"]
func many(_ e: AXUIElement) -> [String: AnyObject] {
  var v: CFArray?; guard AXUIElementCopyMultipleAttributeValues(e, NAMES as CFArray, AXCopyMultipleAttributeOptions(), &v) == .success, let l = v as? [AnyObject] else { return [:] }
  var o: [String: AnyObject] = [:]; for (i, n) in NAMES.enumerated() where i < l.count { let x = l[i]; if CFGetTypeID(x) == AXValueGetTypeID(), AXValueGetType(x as! AXValue) == .axError { continue }; if x is NSNull { continue }; o[n] = x }; return o
}
func secret(_ m: [String: AnyObject]) -> Bool { str(m["AXSubrole"]) == "AXSecureTextField" }
func describe(_ e: AXUIElement, _ m: [String: AnyObject]) -> J {
  let role = str(m["AXRole"]); var label = [str(m["AXTitle"]), str(m["AXDescription"])].first { !$0.trimmingCharacters(in: .whitespaces).isEmpty } ?? ""
  if label.isEmpty, let t = isEl(m["AXTitleUIElement"]) { label = [str(attr(t, "AXValue")), str(attr(t, "AXTitle"))].first { !$0.isEmpty } ?? "" }
  if label.isEmpty { label = [str(m["AXPlaceholderValue"]), str(m["AXHelp"])].first { !$0.isEmpty } ?? "" }
  var o: J = ["role": String(role.dropFirst(2)), "label": clip(label, 160)]; let sub = str(m["AXSubrole"]); if !sub.isEmpty { o["sub"] = String(sub.dropFirst(2)) }
  if secret(m) { o["secret"] = true } else { let v = str(m["AXValue"]); if !v.isEmpty, v != label { o["value"] = clip(v, role == "AXTextArea" ? 3000 : 400) } }
  if let r = frame(m["AXPosition"], m["AXSize"]) { o["at"] = box(r) }
  if (m["AXEnabled"] as? Bool) == false { o["off"] = true }; if (m["AXFocused"] as? Bool) == true { o["focused"] = true }; if (m["AXSelected"] as? Bool) == true { o["selected"] = true }; return o
}
func walk(_ top: AXUIElement, in area: CGRect?, max: Int, until: Date) -> (list: [J], cut: Bool) {
  var list: [J] = [], cut = false, seen = 0
  func go(_ e: AXUIElement, _ depth: Int, _ inside: String) {
    if cut || depth > 60 { return }; if list.count >= max || Date() > until || seen > 6000 { cut = true; return }; seen += 1
    let m = many(e), role = str(m["AXRole"]); if m.isEmpty { return }; let r = frame(m["AXPosition"], m["AXSize"]); var under = inside
    if let r, let area, r.width > 0, r.height > 0, !r.intersects(area), role != "AXMenuItem" { return } // scrolled away or behind something
    let usable = USE.contains(role), text = role == "AXStaticText" || role == "AXHeading", picture = role == "AXImage"
    if usable || text || picture {
      var o = describe(e, m); let says = !(o["label"] as? String ?? "").isEmpty || !(o["value"] as? String ?? "").isEmpty
      let twice = text && !inside.isEmpty && [o["value"] as? String, o["label"] as? String].contains(inside) // the words on a button, said again
      if (usable || says) && !twice && !(role == "AXMenuItem" && !says) { o["ref"] = keep(e); list.append(o) }; if usable { under = [o["label"] as? String, o["value"] as? String].compactMap { $0 }.first { !$0.isEmpty } ?? inside }
      if role == "AXPopUpButton" || role == "AXComboBox" || text { if role != "AXComboBox" { return } }
    }
    var kids = (m["AXChildren"] as? [AnyObject] ?? []).compactMap { isEl($0) }
    if ["AXTable", "AXOutline", "AXList"].contains(role), kids.count > 60, let v = attr(e, "AXVisibleRows") ?? attr(e, "AXVisibleChildren"), let l = v as? [AnyObject], !l.isEmpty { kids = l.compactMap { isEl($0) } }
    for k in kids { go(k, depth + 1, under); if cut { return } }
  }
  go(top, 0, ""); return (list, cut)
}

// ---------- apps ----------
var deny: Set<String> = [], woken: Set<pid_t> = []; let me = getppid()
func front() -> NSRunningApplication? { onMain { NSWorkspace.shared.frontmostApplication } }
func about(_ a: NSRunningApplication?) -> J { guard let a else { return [:] }; return ["name": a.localizedName ?? "", "bid": a.bundleIdentifier ?? "", "pid": Int(a.processIdentifier)] }
func bundle(_ p: pid_t) -> String { onMain { NSRunningApplication(processIdentifier: p)?.bundleIdentifier ?? "" } }
func nameOf(_ p: pid_t) -> String { onMain { NSRunningApplication(processIdentifier: p)?.localizedName ?? "" } }
func closedTo(_ p: pid_t) -> Bool { p == me || p == getpid() || deny.contains(bundle(p).lowercased()) }
func allowed(_ p: pid_t) throws { if closedTo(p) { throw Oops("closed: \(p == me ? "Glide" : nameOf(p))") } }
func appEl(_ p: pid_t) -> AXUIElement {
  let e = AXUIElementCreateApplication(p); AXUIElementSetMessagingTimeout(e, 1.5)
  if woken.insert(p).inserted { // apps made of web pages only describe themselves once somebody asks
    let a = AXUIElementSetAttributeValue(e, "AXManualAccessibility" as CFString, kCFBooleanTrue); let id = bundle(p).lowercased()
    if id.contains("chrome") || id.contains("brave") || id.contains("edgemac") || id.contains("arc") { AXUIElementSetAttributeValue(e, "AXEnhancedUserInterface" as CFString, kCFBooleanTrue); nap(500) } else if a == .success { nap(500) }
  }; return e
}
func mainWindow(_ a: AXUIElement) -> AXUIElement? { isEl(attr(a, "AXFocusedWindow")) ?? isEl(attr(a, "AXMainWindow")) ?? (attr(a, "AXWindows") as? [AnyObject])?.compactMap { isEl($0) }.first }
func ready(_ a: J) throws -> NSRunningApplication { // the app that has the keys now, if it is still the one Glide checked
  guard let f = front() else { throw Oops("No app is in front.") }; if let p = a["pid"] as? Int, Int(f.processIdentifier) != p { throw Oops("moved: \(f.localizedName ?? "another app")") }; try allowed(f.processIdentifier); return f
}
func focused(_ p: pid_t) -> AXUIElement? { isEl(attr(appEl(p), "AXFocusedUIElement")) }

// ---------- waiting for the person ----------
var mine = Date.distantPast // when this program last pressed something
func quiet() -> Double { let k: [CGEventType] = [.keyDown, .leftMouseDown, .rightMouseDown, .mouseMoved, .leftMouseDragged, .scrollWheel, .flagsChanged]; return k.map { CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: $0) }.min() ?? 99 }
func busyPerson(_ need: Double) -> Bool { let q = quiet(); return q < need && q < Date().timeIntervalSince(mine) - 0.12 }
func turn() throws { // the mouse and keyboard are theirs first
  var told = false; let end = Date().addingTimeInterval(25)
  while busyPerson(0.7) { if !told { told = true; send(["ev": "waiting"]) }; if Date() > end { throw Oops("busy: the person is using the mouse and keyboard") }; nap(80) }; if told { send(["ev": "going"]); nap(70) }
}

// ---------- pressing ----------
let src = CGEventSource(stateID: .privateState)
func post(_ e: CGEvent?) { guard let e else { return }; e.post(tap: .cghidEventTap); mine = Date() }
func mouse(_ t: CGEventType, _ p: CGPoint, _ b: CGMouseButton = .left, _ n: Int = 1) { let e = CGEvent(mouseEventSource: src, mouseType: t, mouseCursorPosition: p, mouseButton: b); e?.setIntegerValueField(.mouseEventClickState, value: Int64(n)); e?.flags = []; post(e) }
func here() -> CGPoint { CGEvent(source: nil)?.location ?? .zero }
func borrowing(_ stay: Bool = false, _ f: () -> Void) { let old = here(); f(); if !stay { nap(60); CGWarpMouseCursorPosition(old); CGAssociateMouseAndMouseCursorPosition(1); mouse(.mouseMoved, old) } }
func press(_ p: CGPoint, _ b: CGMouseButton, _ n: Int) {
  let d: CGEventType = b == .right ? .rightMouseDown : .leftMouseDown, u: CGEventType = b == .right ? .rightMouseUp : .leftMouseUp
  mouse(.mouseMoved, p); nap(40); for i in 1...max(1, n) { mouse(d, p, b, i); nap(35); mouse(u, p, b, i); nap(50) }
}
func owner(_ p: CGPoint) throws -> AXUIElement? { // whose spot is it
  let w = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [J] ?? []
  for i in w { guard let b = i["kCGWindowBounds"] as? NSDictionary, let r = CGRect(dictionaryRepresentation: b), r.contains(p), (i["kCGWindowAlpha"] as? Double ?? 1) > 0.01, let q = i["kCGWindowOwnerPID"] as? Int, let l = i["kCGWindowLayer"] as? Int else { continue }
    if pid_t(q) == me && l > 20 { continue } // Dot itself, which lets clicks through
    let n = i["kCGWindowOwnerName"] as? String ?? ""; if n == "Window Server" || n == "Dock" && l > 20 && r.height > 2000 { continue }; try allowed(pid_t(q)); break }
  var e: AXUIElement?; AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(), Float(p.x), Float(p.y), &e); if let e { let q = pidOf(e); if q != me { try allowed(q) } }; return e
}
var codes: [Character: (CGKeyCode, Bool)] = [:]
func layout() { // which key gives which letter on this person's keyboard
  guard let s = TISCopyCurrentKeyboardLayoutInputSource()?.takeRetainedValue(), let q = TISGetInputSourceProperty(s, kTISPropertyUnicodeKeyLayoutData) else { return }
  let d = Unmanaged<CFData>.fromOpaque(q).takeUnretainedValue() as Data
  d.withUnsafeBytes { b in guard let l = b.baseAddress?.assumingMemoryBound(to: UCKeyboardLayout.self) else { return }
    for shift in [false, true] { for k in 0..<127 { var dead: UInt32 = 0, n = 0, c = [UniChar](repeating: 0, count: 4)
      if UCKeyTranslate(l, UInt16(k), UInt16(kUCKeyActionDisplay), shift ? 2 : 0, UInt32(LMGetKbdType()), OptionBits(kUCKeyTranslateNoDeadKeysBit), &dead, 4, &n, &c) == noErr, n == 1, let u = UnicodeScalar(c[0]), c[0] > 32, codes[Character(u)] == nil { codes[Character(u)] = (CGKeyCode(k), shift) } } } }
}
let KEYS: [String: Int] = ["Enter": 36, "Return": 36, "Tab": 48, "Space": 49, "Backspace": 51, "Escape": 53, "Esc": 53, "Delete": 117, "Home": 115, "End": 119, "PageUp": 116, "PageDown": 121, "Left": 123, "Right": 124, "Down": 125, "Up": 126, "ArrowLeft": 123, "ArrowRight": 124, "ArrowDown": 125, "ArrowUp": 126, "F1": 122, "F2": 120, "F3": 99, "F4": 118, "F5": 96, "F6": 97, "F7": 98, "F8": 100, "F9": 101, "F10": 109, "F11": 103, "F12": 111]
func key(_ c: CGKeyCode, _ f: CGEventFlags) { for d in [true, false] { let e = CGEvent(keyboardEventSource: src, virtualKey: c, keyDown: d); e?.flags = f; post(e); nap(d ? 25 : 15) } }
func write(_ t: String, soft: Bool) throws {
  let lines = t.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n")
  for (i, l) in lines.enumerated() {
    if i > 0 { key(36, soft ? .maskShift : []) }; var run: [UniChar] = []
    func flush() { if run.isEmpty { return }; for d in [true, false] { let e = CGEvent(keyboardEventSource: src, virtualKey: 0, keyDown: d); e?.flags = []; e?.keyboardSetUnicodeString(stringLength: run.count, unicodeString: run); post(e) }; nap(10); run = [] }
    for c in l { if halted { throw Oops("stopped") }; if IsSecureEventInputEnabled() { throw Oops("secret") }; let u = Array(String(c).utf16); if run.count + u.count > 14 { flush(); if busyPerson(0.4) { try turn() } }; run += u }; flush()
  }
}
func media(_ k: Int) { for d in [true, false] { let e = NSEvent.otherEvent(with: .systemDefined, location: .zero, modifierFlags: NSEvent.ModifierFlags(rawValue: d ? 0xa00 : 0xb00), timestamp: 0, windowNumber: 0, context: nil, subtype: 8, data1: (k << 16) | ((d ? 0xa : 0xb) << 8), data2: -1); post(e?.cgEvent) } }

// ---------- windows ----------
func windows() -> [J] {
  var l: [J] = []; let f = front()?.processIdentifier
  for a in onMain({ NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular } }) { let p = a.processIdentifier; if p == me { continue }; let e = AXUIElementCreateApplication(p); AXUIElementSetMessagingTimeout(e, 0.6)
    for w in (attr(e, "AXWindows") as? [AnyObject] ?? []).compactMap({ isEl($0) }) { guard let r = frameOf(w), r.width > 60 else { continue }
      l.append(["ref": keep(w), "app": a.localizedName ?? "", "bid": a.bundleIdentifier ?? "", "title": closedTo(p) ? "" : clip(str(attr(w, "AXTitle")), 120), "at": box(r), "small": (attr(w, "AXMinimized") as? Bool) == true, "front": p == f && (attr(w, "AXMain") as? Bool) == true]) } }; return l
}
func screens() -> [J] { onMain { let h = NSScreen.screens.first?.frame.height ?? 0; return NSScreen.screens.map { s in let v = s.visibleFrame; return ["all": box(CGRect(x: s.frame.minX, y: h - s.frame.maxY, width: s.frame.width, height: s.frame.height)), "free": box(CGRect(x: v.minX, y: h - v.maxY, width: v.width, height: v.height))] } } }
func bring(_ a: NSRunningApplication) { onMain { _ = a.unhide(); _ = a.activate(options: [.activateAllWindows]) }; AXUIElementSetAttributeValue(AXUIElementCreateApplication(a.processIdentifier), "AXFrontmost" as CFString, kCFBooleanTrue); for _ in 0..<25 { if front()?.processIdentifier == a.processIdentifier { return }; nap(60) } }

// ---------- what Glide can ask for ----------
var halted = false
func run(_ op: String, _ a: J) throws -> J {
  func num(_ k: String) -> Double? { (a[k] as? NSNumber)?.doubleValue }
  func point(_ x: String = "x", _ y: String = "y") throws -> CGPoint { guard let x = num(x), let y = num(y) else { throw Oops("Say where: a ref, or x and y.") }; return CGPoint(x: x, y: y) }
  if op != "perms", op != "ask", op != "deny", op != "front", op != "installed", !AXIsProcessTrusted() { throw Oops("noaccess") }
  switch op {
  case "perms": return ["access": AXIsProcessTrusted(), "screen": CGPreflightScreenCaptureAccess()]
  case "ask": if a["what"] as? String == "screen" { return ["screen": CGRequestScreenCaptureAccess()] }; return ["access": AXIsProcessTrustedWithOptions(["AXTrustedCheckOptionPrompt": true] as CFDictionary)]
  case "deny": deny = Set((a["ids"] as? [String] ?? []).map { $0.lowercased() }); return [:]
  case "front": var o = about(front()); if AXIsProcessTrusted(), let f = front(), !closedTo(f.processIdentifier), let w = mainWindow(appEl(f.processIdentifier)) { o["title"] = clip(str(attr(w, "AXTitle")), 160); if let r = frameOf(w) { o["at"] = box(r) } }; return o
  case "see":
    let f = try ready(a), p = f.processIdentifier, e = appEl(p), end = Date().addingTimeInterval(1.5); var o = about(f), l: [J] = [], cut = false
    if let w = mainWindow(e) { o["title"] = clip(str(attr(w, "AXTitle")), 160); let r = frameOf(w); if let r { o["at"] = box(r) }; let q = walk(w, in: r, max: a["max"] as? Int ?? 260, until: end); l = q.list; cut = q.cut }
    for k in (attr(e, "AXChildren") as? [AnyObject] ?? []).compactMap({ isEl($0) }) where str(attr(k, "AXRole")) == "AXMenu" { let q = walk(k, in: nil, max: 90, until: end); l = q.list + l } // a menu that is open now
    if let b = isEl(attr(e, "AXMenuBar")) { for m in (attr(b, "AXChildren") as? [AnyObject] ?? []).compactMap({ isEl($0) }) where (attr(m, "AXSelected") as? Bool) == true { l = walk(m, in: nil, max: 90, until: end).list + l } }
    o["list"] = l; o["cut"] = cut; o["secure"] = IsSecureEventInputEnabled(); return o
  case "at": let p = try point(); guard let e = try owner(p) else { return [:] }; var o = describe(e, many(e)); o["app"] = nameOf(pidOf(e)); o["bid"] = bundle(pidOf(e)); return o
  case "one": let e = try el(a); try allowed(pidOf(e)); let m = many(e); if m.isEmpty { throw Oops("That ref is gone. Use see again.") }; var o = describe(e, m); o["app"] = nameOf(pidOf(e)); o["bid"] = bundle(pidOf(e)); return o
  case "focus": let f = try ready(a); guard let e = focused(f.processIdentifier) else { return ["none": true, "secure": IsSecureEventInputEnabled()] }; var o = describe(e, many(e)); o["secure"] = IsSecureEventInputEnabled(); return o
  case "click":
    let right = a["button"] as? String == "right", n = a["count"] as? Int ?? 1, stay = a["stay"] as? Bool ?? false; var p: CGPoint
    if a["ref"] != nil {
      let e = try el(a), pid = pidOf(e); try allowed(pid); let m = many(e), role = str(m["AXRole"]), typing = ["AXTextField", "AXTextArea", "AXComboBox", "AXSearchField"].contains(role); if m.isEmpty { throw Oops("That ref is gone. Use see again.") }; if (m["AXEnabled"] as? Bool) == false { throw Oops("That is switched off right now.") }
      if !typing, !stay, n == 1, a["real"] as? Bool != true { let l = acts(e); for w in right ? ["AXShowMenu"] : ["AXPress", "AXPick"] where l.contains(w) { let r = AXUIElementPerformAction(e, w as CFString); if r == .success || r == .cannotComplete && role.hasPrefix("AXMenu") { mine = Date(); return ["how": "quiet"] } } } // no mouse needed
      if acts(e).contains("AXScrollToVisible") { AXUIElementPerformAction(e, "AXScrollToVisible" as CFString); nap(120) }; guard let r = frameOf(e), r.width > 0 else { throw Oops("That can't be clicked: it has no place on the screen.") }
      if typing, !secret(m), AXUIElementSetAttributeValue(e, "AXFocused" as CFString, kCFBooleanTrue) == .success, front()?.processIdentifier == pid, let g = focused(pid), CFEqual(g, e), !stay { return ["how": "quiet"] }; p = CGPoint(x: r.midX, y: r.midY)
    } else { p = try point() }
    _ = try owner(p); try turn(); _ = try owner(p); borrowing(stay) { press(p, right ? .right : .left, n) }; return ["how": "mouse"]
  case "drag": let p = try point(), q = try point("x2", "y2"); _ = try owner(p); _ = try owner(q); try turn(); borrowing { mouse(.mouseMoved, p); nap(60); mouse(.leftMouseDown, p); nap(110); for i in 1...16 { let k = Double(i) / 16, s = k * k * (3 - 2 * k); mouse(.leftMouseDragged, CGPoint(x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s)); nap(12) }; nap(110); mouse(.leftMouseUp, q) }; return [:]
  case "scroll": let p = try point(); _ = try owner(p); try turn(); let dy = num("dy") ?? 0, dx = num("dx") ?? 0, n = 12; borrowing { mouse(.mouseMoved, p); nap(30); for _ in 0..<n { let e = CGEvent(scrollWheelEvent2Source: src, units: .pixel, wheelCount: 2, wheel1: Int32(-dy / Double(n)), wheel2: Int32(-dx / Double(n)), wheel3: 0); e?.location = p; post(e); nap(14) } }; return [:]
  case "type":
    let f = try ready(a); if IsSecureEventInputEnabled() { throw Oops("secret") }; if let e = focused(f.processIdentifier), secret(many(e)) { throw Oops("secret") }; try turn(); _ = try ready(["pid": Int(f.processIdentifier)])
    if a["replace"] as? Bool == true { key(codes["a"]?.0 ?? 0, .maskCommand); nap(60) }; try write(a["text"] as? String ?? "", soft: a["soft"] as? Bool ?? false); return [:]
  case "key":
    let f = try ready(a); if IsSecureEventInputEnabled(), a["name"] as? String != "Escape" { throw Oops("secret") }; let n = a["name"] as? String ?? "", mods = a["mods"] as? [String] ?? []; var fl: CGEventFlags = []; for m in mods { fl.insert(["cmd": .maskCommand, "shift": .maskShift, "alt": .maskAlternate, "ctrl": .maskControl][m] ?? []) }
    var c: CGKeyCode; if let k = KEYS[n] { c = CGKeyCode(k); if (123...126).contains(k) { fl.insert(.maskNumericPad); fl.insert(.maskSecondaryFn) } } else if n.count == 1, let k = codes[Character(n.lowercased())] ?? codes[Character(n)] { c = k.0; if k.1 { fl.insert(.maskShift) } } else { throw Oops("There is no key called \(n).") }
    try turn(); _ = try ready(["pid": Int(f.processIdentifier)]); for _ in 0..<min(40, max(1, a["times"] as? Int ?? 1)) { if halted { throw Oops("stopped") }; key(c, fl); nap(20) }; return [:]
  case "menu":
    let f = try ready(a), path = a["path"] as? [String] ?? []; guard let b = isEl(attr(appEl(f.processIdentifier), "AXMenuBar")) else { throw Oops("This app has no menus.") }
    func kids(_ e: AXUIElement) -> [AXUIElement] { let l = (attr(e, "AXChildren") as? [AnyObject] ?? []).compactMap { isEl($0) }; if l.count == 1, str(attr(l[0], "AXRole")) == "AXMenu" { return kids(l[0]) }; return l }
    func same(_ s: String) -> String { s.lowercased().replacingOccurrences(of: "...", with: "…").trimmingCharacters(in: CharacterSet(charactersIn: "… ")) }
    var at = b; for w in path { let l = kids(at); guard let n = l.first(where: { same(str(attr($0, "AXTitle"))) == same(w) }) ?? l.first(where: { !same(w).isEmpty && same(str(attr($0, "AXTitle"))).hasPrefix(same(w)) }) else { throw Oops("There is no “\(w)” there. It has: \(l.map { str(attr($0, "AXTitle")) }.filter { !$0.isEmpty }.prefix(60).joined(separator: ", "))") }; at = n }
    let l = kids(at); if a["press"] as? Bool == true { if !l.isEmpty { throw Oops("“\(path.last ?? "")” is a menu. Say which item in it.") }; if (attr(at, "AXEnabled") as? Bool) == false { throw Oops("“\(path.last ?? "")” is switched off right now.") }; AXUIElementPerformAction(at, "AXPress" as CFString); mine = Date(); return ["pressed": str(attr(at, "AXTitle"))] }
    return ["title": str(attr(at, "AXTitle")), "leaf": l.isEmpty, "items": l.compactMap { e -> J? in let t = str(attr(e, "AXTitle")); if t.isEmpty { return nil }; var o: J = ["t": t]; if (attr(e, "AXEnabled") as? Bool) == false { o["off"] = true }; if !kids(e).isEmpty { o["more"] = true }; if !str(attr(e, "AXMenuItemMarkChar")).isEmpty { o["on"] = true }; return o }]
  case "who": // which apps have something on the screen now. Quick, unlike windows
    let w = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [J] ?? []; let p = Set(w.filter { ($0["kCGWindowLayer"] as? Int ?? 0) == 0 }.compactMap { $0["kCGWindowOwnerPID"] as? Int }); return ["list": p.map { ["bid": bundle(pid_t($0))] as J }]
  case "windows": return ["list": windows(), "screens": screens()]
  case "window":
    let e = try el(a), p = pidOf(e); try allowed(p); let how = a["how"] as? String ?? "front"; guard let r = onMain({ NSRunningApplication(processIdentifier: p) }) else { throw Oops("That app closed.") }
    if how == "minimise" { AXUIElementSetAttributeValue(e, "AXMinimized" as CFString, kCFBooleanTrue); return [:] }
    if how == "close" { guard let b = isEl(attr(e, "AXCloseButton")) else { throw Oops("That window has no close button.") }; AXUIElementPerformAction(b, "AXPress" as CFString); return [:] }
    if (attr(e, "AXMinimized") as? Bool) == true { AXUIElementSetAttributeValue(e, "AXMinimized" as CFString, kCFBooleanFalse); nap(350) }
    if how == "place", let x = num("x"), let y = num("y"), let w = num("w"), let h = num("h") { if (attr(e, "AXFullScreen") as? Bool) == true { AXUIElementSetAttributeValue(e, "AXFullScreen" as CFString, kCFBooleanFalse); nap(900) }
      var q = CGPoint(x: x, y: y), s = CGSize(width: w, height: h); for _ in 0..<2 { if let v = AXValueCreate(.cgPoint, &q) { AXUIElementSetAttributeValue(e, "AXPosition" as CFString, v) }; if let v = AXValueCreate(.cgSize, &s) { AXUIElementSetAttributeValue(e, "AXSize" as CFString, v) } } }
    if how == "full" { AXUIElementSetAttributeValue(e, "AXFullScreen" as CFString, kCFBooleanTrue) }; AXUIElementPerformAction(e, "AXRaise" as CFString); if a["quietly"] as? Bool != true { bring(r) }; return frameOf(e).map { ["at": box($0)] } ?? [:]
  case "installed":
    var l: [J] = []; let m = FileManager.default; let run = Set(onMain { NSWorkspace.shared.runningApplications.compactMap { $0.activationPolicy == .regular ? $0.bundleIdentifier : nil } })
    for d in ["/Applications", "/Applications/Utilities", NSHomeDirectory() + "/Applications", "/System/Applications", "/System/Applications/Utilities", "/System/Library/CoreServices"] { for n in (try? m.contentsOfDirectory(atPath: d)) ?? [] where n.hasSuffix(".app") { if d.hasSuffix("CoreServices"), n != "Finder.app" { continue }; let f = d + "/" + n; guard let b = Bundle(path: f), let id = b.bundleIdentifier else { continue }; l.append(["name": m.displayName(atPath: f).replacingOccurrences(of: ".app", with: ""), "file": String(n.dropLast(4)), "id": id, "path": f, "running": run.contains(id)]) } }; return ["list": l]
  case "open":
    guard let id = a["app"] as? String, let u = onMain({ NSWorkspace.shared.urlForApplication(withBundleIdentifier: id) }) else { throw Oops("That app isn't on this computer.") }; if deny.contains(id.lowercased()) { throw Oops("closed: \(u.deletingPathExtension().lastPathComponent)") }
    let c = NSWorkspace.OpenConfiguration(); c.activates = true; let s = DispatchSemaphore(value: 0); nonisolated(unsafe) var got: NSRunningApplication?, bad: Error?; let done: @Sendable (NSRunningApplication?, Error?) -> Void = { r, e in got = r; bad = e; s.signal() }
    onMain { NSWorkspace.shared.openApplication(at: u, configuration: c, completionHandler: done) }; if s.wait(timeout: .now() + 20) == .timedOut { throw Oops("It didn't open in time.") }; if let bad { throw Oops(bad.localizedDescription) }
    guard let got else { return [:] }; let end = Date().addingTimeInterval(12); var again = 0
    // the first start of an app can take a while: wait for its window, and ask again if another app stayed in front
    while Date() < end { if halted { throw Oops("stopped") }; let there = got.isFinishedLaunching && mainWindow(appEl(got.processIdentifier)) != nil, first = front()?.processIdentifier == got.processIdentifier; if there && first { break }
      if got.isTerminated { throw Oops("It closed again right away.") }
      if got.isFinishedLaunching && !first && again < 5 { again += 1; if again % 2 == 1 { bring(got) } else { onMain { NSWorkspace.shared.openApplication(at: u, configuration: c, completionHandler: nil) }; nap(700) } } else if first && got.isFinishedLaunching && Date() > end.addingTimeInterval(-9) { break } else { nap(100) } }
    var r = about(got); r["there"] = front()?.processIdentifier == got.processIdentifier; return r
  case "quit": let l = onMain { NSRunningApplication.runningApplications(withBundleIdentifier: a["app"] as? String ?? "") }; if l.isEmpty { throw Oops("That app isn't open.") }; for r in l { try allowed(r.processIdentifier); onMain { _ = r.terminate() } }; nap(700); return ["closed": l.allSatisfy { $0.isTerminated }]
  case "media": media(["playpause": 16, "next": 17, "previous": 18][a["what"] as? String ?? ""] ?? 16); return [:]
  default: throw Oops("unknown: \(op)")
  }
}

setvbuf(stdout, nil, _IONBF, 0); layout()
let line = DispatchQueue(label: "line"), reader = Thread {
  while let l = readLine() { guard let d = l.data(using: .utf8), let q = try? JSONSerialization.jsonObject(with: d) as? J, let op = q["op"] as? String else { continue }; let id = q["id"] ?? 0
    if op == "halt" { halted = true; line.async { halted = false }; continue } // stop what is running now and whatever was waiting behind it
    line.async { if halted { return send(["id": id, "error": "stopped"]) }; do { var o = try run(op, q); o["id"] = id; send(o) } catch let e as Oops { send(["id": id, "error": e.text]) } catch { send(["id": id, "error": "\(error)"]) } } }
  exit(0) // Glide closed
}
reader.stackSize = 1 << 21; reader.start(); let app = NSApplication.shared; app.setActivationPolicy(.prohibited); app.run()
