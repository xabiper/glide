# Glide

A calm, quick web browser with ten living start pages, a 3D tab wall and a built-in assistant. Made with Electron.

## Get it

- **Windows 10 or 11:** [Glide-Setup.exe](https://github.com/xabiper/glide/releases/latest/download/Glide-Setup.exe)
- **Mac with an Apple chip (M1 or newer):** [Glide-Mac.dmg](https://github.com/xabiper/glide/releases/latest/download/Glide-Mac.dmg). Open it and drag Glide onto Applications.

**Your computer will warn you the first time.** Glide isn't signed with a paid Apple or Microsoft certificate yet, so they can't tell who made it. The code is all here if you want to check it or build it yourself.

- **Windows:** *Windows protected your PC* appears. Choose *More info*, then *Run anyway*. If Smart App Control is on, Windows may block it completely.
- **Mac:** try to open Glide once, then go to *System Settings > Privacy & Security*, scroll down and choose *Open Anyway*.

Only download Glide from this page.

After that Glide updates itself. When a new version is ready, a button appears at the top of the sidebar. Click it, or just close Glide and open it again.

## The assistant

Press ⌘J (Ctrl+J on Windows). It can open and read sites, search, fill things in, sort your tabs, drag and drop things on a page, move Glide's own windows and bookmarks around, and look at photos, PDFs and text files. It needs [Claude Code](https://claude.com/product/claude-code) installed and signed in on your computer, and uses that account.

Glide asks before it clicks anything that looks like it sends, buys, deletes or signs up, and it won't type into password or card fields. It isn't available in private windows.

## Notes

Type `/notes` in the assistant (or press ⇧⌘Y) on a page with a video, lesson or podcast. A small window opens on top of the page. It uses the video's captions when there are some; otherwise it listens to the page and turns speech into text on your own computer with [Whisper](https://huggingface.co/onnx-community/whisper-base) (a one-time download of about 100 MB). Only the words are sent to Claude, which writes the notes. Record calls only if everyone on them is fine with it.

## Google accounts

Glide lists the Google accounts you sign in to on the new tab page, so you can open Gmail, YouTube, Drive or Classroom as the right one. Only the address, name and picture are kept, on your computer. Passwords are never saved.

## Working on it

```
npm install
npm start
npm test                          # muted, each test gets a fresh profile
node build/release.mjs            # build both versions
node build/release.mjs --publish  # build and release (needs the signing key)
```

Glide looks for new releases by itself, downloads them in the background and shows a button at the top. Click it, or close and reopen Glide, to install. Updates are signed. The private key is not in this repository, and Glide refuses any update without a valid signature.

Icons by [Lucide](https://lucide.dev) (ISC). Ad blocking by [Ghostery](https://github.com/ghostery/adblocker) (MPL-2.0). Reader view by [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0).
