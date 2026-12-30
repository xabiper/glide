# Glide

A calm, quick web browser with ten living start pages, a 3D tab wall and a built-in assistant. Made with Electron. Free and [open source](LICENSE).

## Get it

### The quick way

Paste one line and press Enter. It downloads the newest Glide from this page, checks it, and puts it with your other apps. No password needed.

**Mac with an Apple chip (M1 or newer).** Open *Terminal* and paste:

```
curl -fsSL https://raw.githubusercontent.com/xabiper/glide/main/install.sh | bash
```

**Windows 10 or 11.** Open *PowerShell* from the Start menu and paste:

```
irm https://raw.githubusercontent.com/xabiper/glide/main/install.ps1 | iex
```

Only paste commands like this from people you trust. You can read what these do first: [install.sh](install.sh), [install.ps1](install.ps1).

### Or download it

- **Windows:** [Glide-Setup.exe](https://github.com/xabiper/glide/releases/latest/download/Glide-Setup.exe)
- **Mac:** [Glide-Mac.dmg](https://github.com/xabiper/glide/releases/latest/download/Glide-Mac.dmg). Open it and drag Glide onto Applications.

**This way your computer will warn you the first time.** Glide isn't signed with a paid Apple or Windows certificate, so they can't tell who made it.

- **Windows:** *Windows protected your PC* appears. Choose *More info*, then *Run anyway*.
- **Mac:** try to open Glide once, then go to *System Settings > Privacy & Security*, scroll down and choose *Open Anyway*.

If Smart App Control is on, Windows may block Glide completely, whichever way you install it.

Only get Glide from this page. After that it updates itself: when a new version is ready, a button appears at the top of the sidebar. Click it, or just close Glide and open it again.

**To uninstall:** on Windows, go to *Settings > Apps > Installed apps*, find Glide and choose *Uninstall*. On a Mac, drag Glide from Applications to the Bin. [What stays behind](PRIVACY.md#removing-your-data).

## The assistant

Press ⌘J (Ctrl+J on Windows). It can open and read sites, search, fill things in, scroll to the part you need, sort your tabs, drag and drop things on a page, move Glide's own windows and bookmarks around, and look at photos, PDFs and text files. It needs [Claude Code](https://claude.com/product/claude-code) or [Codex](https://developers.openai.com/codex) (the ChatGPT app has it built in) installed and signed in on your computer, and uses that account.

With both, Glide picks who answers and how hard it thinks (or set the effort yourself: Quick, Balanced or Deep, under the text box): Claude for quick jobs, reading, writing and research, Codex for code, the terminal and tables of data. If one is used up or unavailable, the other takes over, and either can pass a job on when it turns out to be harder than it looked. Each answer shows who wrote it. To choose yourself, set Who answers to Claude or Codex, right above the effort. Say “use Codex” or “ask Claude” to choose for one message, or switch one off in the + menu. Codex runs without its own terminal, file access or plugins, so it can only use Glide's tools, which ask first.

It has a hand and a cursor of its own, so you can keep typing or use another tab while it works. When you say something like “click on this text box”, it puts your own typing cursor there instead.

Glide asks before it clicks anything that looks like it sends, buys, deletes or signs up, and it won't type into password or card fields. **How much it asks** is up to you, under the text box: *Safe* asks every time, *Medium* is the standard, *Full* goes ahead, and *Custom* lets you pick. Money, erasing for good, giving access and the terminal are always a question. It isn't available in incognito.

It does several steps in one go, and on games and boards it gets a new picture with every step, so it can take its turn as soon as the other side has moved.

It can write in documents too: Word, OneNote, Google Docs, Notion and other editors. It types like a person, keeps what is there, and makes headings, lists and bold text. It also fills in forms and spreadsheets, uses keyboard shortcuts, and checks whether what it did worked. For schoolwork it helps and gives feedback, but it doesn't write the assignment.

Ask for a picture and it draws one, or changes one you give it. Codex does the drawing, even when Claude is answering, so this part needs Codex. It can also find free photos on [Openverse](https://openverse.org) and [Wikimedia Commons](https://commons.wikimedia.org), with who made them written underneath, and show pictures from the page you're on. It makes files too: PDFs, text, tables, calendar events, web pages and code. Save, copy or drag them out of the chat, or tell it to add one to a page. It asks before a site gets a file.

## Dot

A small round helper with eyes that sits at the top of your screen and can use your whole computer, not just the browser. It's off until you switch it on in Settings, under Dot. Click it (or press ⌥⇧Space, on Windows Ctrl+Alt+Space, in any app) and say what you want: *open Notes and make a list for soccer*, *put these two windows side by side*, *turn the volume down*. You can type to it too. Click it again to stop it.

- **What macOS has to allow:** Accessibility so it can click and type, Screen Recording so it can see pictures and games, and the microphone so you can talk to it. The Dot page takes you to each one.
- **On Windows:** there is nothing to allow except the microphone. Dot can’t use apps that run as administrator, and it stays out of Windows Settings and Family Safety.
- **How much it asks** is up to you. *Safe* asks every time. *Medium* asks before it sends, deletes, buys, closes or quits something, and the first time it uses an app you didn't mention. *Full* just does it. *Custom* lets you choose per kind of thing. Money, erasing for good and giving access are always a question.
- **It keeps watching the screen while it works**, so it doesn't stop to look before every step, and it does several steps in one go. The Mac shows its screen recording dot during that time.
- **Its settings open right next to it:** point at Dot and press the sliders. They are in Glide's Settings too.
- **It stays out of** passwords, Screen Time, System Settings, permission windows, installers and the command line, and never opens a file that runs something. Glide checks that itself for every action.
- **You come first:** when you use the mouse or keyboard, it waits.
- **Ten looks** in Settings: the classic one, a cat, a ghost, a robot, a one-eyed monster, a frog, a slime, a planet, a flame and a penguin. Or just say “turn into a cat”.
- **When it listens** is up to you: only after a click, when someone says “Dot”, or always. With the last two the microphone stays open, a small microphone shows on Dot, and a click on that mutes it. When it’s muted, its settings show that with an Unmute button, and switching Dot on always unmutes it.
- **Talk to it while it works.** Add something or correct it (*make the title blue too*, *no, the other one*) and it takes that in and carries on from where it is. *Wait* pauses it, *go on* continues, *stop* stops it. When you started it with a click, the microphone stays open until it's done; you can switch that off in Dot's settings, under Hearing.
- **Sharper hearing** (712 MB, in Dot's settings) gets far more words right, waits when you're in the middle of a sentence, and also knows a groan, a laugh, a sigh or a shout, so Dot can react to it. It works without a special graphics chip, on computers with 8 GB of memory or more, and uses about 1.6 GB while it's awake. It runs [Parakeet TDT 0.6b v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) by NVIDIA (CC BY 4.0, in the [ONNX version by istupakov](https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx)) and an [audio classifier from MIT](https://huggingface.co/MIT/ast-finetuned-audioset-10-10-0.4593).
- **A voice** (401 MB, in Settings) if you want Dot to talk back: five female and five male ones, with a tone that fits what it says. They are computer voices made on your own computer with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), which has [rules for how it may be used](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE): not to trick, harass or harm people, for example.
- It thinks with the same Claude or Codex app as the assistant. Your voice is turned into text on your computer.

## Notes

Type `/notes` in the assistant (or press ⇧⌘Y) on a page with a video, lesson or podcast. A small window opens on top of the page. It uses the video's captions when there are some; otherwise it listens to the page and turns speech into text on your own computer with [Whisper](https://huggingface.co/onnx-community/whisper-base) (a one-time download of about 100 MB). Only the words are sent to Claude, which writes the notes. You choose the part, how deep the notes go, and how much: short, normal, lots or an exact number, like `/notes 2:00-8:30, 10 notes, focus on dates`. Record calls only if everyone on them is fine with it.

## Focus, Snip and sounds

- **Timers and alarms** (⌥⌘T, `/timer 10 min pizza` or `/timer at 4:30 pm`): when the time is up, a card pops up over whatever you're doing and rings until you press Snooze or Dismiss. You choose how long a snooze is, which sound it makes and how loud. They keep going when Glide's window is closed, but not when Glide itself is quit: then you see what you missed the next time it opens.
- **Focus** (⇧⌘F, or `/focus 25 math homework`): a timer in the sidebar. It can cover the sites that pull you away until you're done, and you choose which ones.
- **Incognito** (⇧⌘N, the button on a new tab, or `/incognito`): a window that is always dark, websites included, with a black hole behind it that bends the light of everything that passes, and forgets its history, searches and cookies when you close it. Press **Leave Incognito** in the sidebar, or ⇧⌘N again, to get out. Your normal window waits behind it and comes back with all its tabs. Right-click a link to open it there.
- **Snip** (⌥⌘S): cut out part of a page, then draw, highlight or blur something out. Copy it, save it or give it to the assistant.
- **Sounds:** closing a tab makes a sound, and typing can sound like a real keyboard: old school, creamy, thocky, clicky, tactile or smooth, with its own sound for every key. Or a typewriter, or bubbles. Nearly all of them are [real recordings](ui/media/CREDITS.txt). Choose in *Settings > Sound*. Keyboard sounds are off until you pick one.
- **Search pages:** Glide has its own search page, with its own bar and your theme behind it. Google, Bing, DuckDuckGo and Brave Search only deliver the results, AI answers included, and one click runs the same search on another of them. Point at a result to peek at it or put it side by side, walk through them with J and K, open questions in place, or ask the assistant to go on from an answer. **Original** shows the engine's own page, and *Settings > Look* can make that the standard.
- **Pepper mode:** all of Glide in blossom. Behind the new tab stands an old cherry tree by a lake at night, with a swing you can push and fireflies that come to look at your mouse. White roses and sakura grow on everything else: the search bar, the tabs, the assistant, the settings, Music and the search results. A page that closes comes loose at the left edge and drifts away as white petals, and tabs open on a gust of them. Switch it on in *Settings > Look*, with `/pepper`, or by asking the assistant.
- **Themes:** thirteen living ones behind the new tab, all drawn live. A rainy window, a village in the snow, an ocean, a galaxy, and the XP12: a black hypercar on a wet highway at night, spitting flames now and then. Click things in them.
- **Background on websites:** your theme can show behind every other site too. Glide looks at each page and leaves pictures, videos, coloured parts and apps like Google Docs alone, and keeps the words readable. In Word, Excel, PowerPoint and OneNote it shows around the page and faintly on the paper, with a switch of its own. Off until you turn it on in *Settings > Look*, where you also set opacity, blur and how much of the page it covers. You can switch it off for one site.
- **Auto optimizer:** when a page gets heavy, everything on it that you can't see rests, and Glide's theme behind it slows down. Hidden tabs that keep working hard for five minutes are paused just as they are, and go on when you open them. Tabs that play sound, can notify you, or have something you typed in them are left alone. Browser games get the computer to themselves: the theme holds still and hidden tabs pause sooner, and a game that still can't keep up draws a little less sharp, only as much as it needs (Auto, Sharp or Smooth in page controls). `/speed` shows what each tab costs. You can switch it off for one site in page controls, or everywhere in Settings.
- **Cheats for games you play alone** (⌥C while a browser game is open, the gamepad next to the address, or `/cheats`): freeze a game, slow it down or run it up to ten times as fast, see through walls or only the lines in 3D games, click automatically, and find a number like your score to change it or hold it there. In many 3D games it reaches into the game itself: fullbright takes away every shadow and dark corner by changing the game’s own light, and you can switch off its screen effects (blur, fish eye, old tape, fog, flashes), walk faster, jump higher, fly as fast as you like, go through walls, and never run out of ammo, health or lives. It also looks for what could help you, by the names the game itself uses: keys and the doors they open, monsters, hiding spots and things to pick up. Their real 3D shape lights up through walls, and you can jump to one with a press, let Auto hide take you to the nearest hiding spot when a monster comes close, and let Auto collect fetch the rest. At the top is what Glide made for this one game, from what it found inside it: with a gun and enemies there’s aimbot, silent aim, a trigger bot and seeing enemies through walls, with a car its speed and flying it, with health being invincible, and besides that the game’s own numbers and switches, like recoil, reload time, gravity, prices, double jump or your score. Nobody wrote these down for each game, so every game gets its own. Infinite ammo and instant reload also work when a game keeps those numbers to itself. Glide works out what kind of game it is too (shooter, driving, horror, platformer or clicker) and has a preset for each: one switch turns on what fits, off puts everything back, and you can save your own or let a preset load by itself in every game of that kind. The cheats you had on stay on in the next game. What a game doesn’t let Glide find isn’t offered, and there fullbright only makes the picture brighter. The panel sticks to the game, also in full screen, and can be dragged. If the game holds your mouse, it's free while the panel is open and goes back when you close it. Games with other players in them stay locked: as soon as a page opens a live connection, everything switches off. Turn it off or pick another key in Settings.
- **Sleeping tabs:** tabs you haven't used for a while rest in the background and stay how you left them. Glide may close pages you haven't typed in when many are asleep.

## Music

Press Music on a new tab or Home (it's the first bookmark there), open `glide://music`, or type `/music` in the assistant. Search any song, artist or album, like songs, make your own albums, and keep listening in the sidebar while you do something else. A tiny player sits above your spaces: it opens Music the first time, and carries on with your last song after that. The assistant can do all of it too: "play something by Coldplay", "skip", "make an album called gym with these".

Names, covers and charts come from Apple's public catalogue. Full songs play on YouTube Music's own page, out of sight, and the tiny player in the sidebar controls them. No tab opens. You get the plain song, not the music video. When you do want the video, press **Watch the music video**, search for something like "yellow official video", or ask the assistant. YouTube Music can show ads, and the tiny player says so. When YouTube lets you skip one, a **Skip ad** button shows up there, and **⌥S** (**Alt+S** on Windows) presses it from any tab. Ads play at half your music volume. If you'd rather have a small YouTube player in the sidebar, turn on **Settings > Look > YouTube's little player**. Songs artists share on Audius play from there. Glide doesn't download music.

To skip ads, press **No ads**: YouTube is then never used, and only your own songs and free ones from Audius play. Add your own song files (MP3, M4A, FLAC, WAV, AAC, OGG, Opus) under **Your songs**, or drag them in. They stay where they are and play without internet.

Music isn't signed in to YouTube, even when your tabs are, so what you play stays out of your YouTube history and suggestions. If you have YouTube Premium, press the account button in Music and sign in there: songs then play without ads, and count in that account's history. Signing out is in the same place.

When your album or song is over, Music goes on with similar songs. It picks them from what you were just playing, not from what you usually play. Switch it off in the queue, or ask the assistant.

If a song can't be played in full, Music says so and offers the 30 second preview.

## Your Glide account

Sign in with Google in *Settings > Account*, and your liked songs, albums, bookmarks, start page, themes, spaces, settings and notes are the same on every computer. You choose which parts. If you change things on two computers at once, both changes are kept.

There is no Glide server. Everything is in one file in a private folder in your own Google Drive, which only Glide can open for you. Passwords, open tabs and incognito are never part of it. The code is in [src/sync.js](src/sync.js) and [ui/merge.js](ui/merge.js).

## Google accounts

Glide lists the Google accounts you sign in to on the new tab page, so you can open Gmail, YouTube, Drive or Classroom as the right one. Only the address, name and picture are kept, on your computer. Your Google password is only saved if you say yes when Glide asks. Sites that offer Google's own "Continue as …" pop-up can show it, so you can pick an account you're already signed in to instead of typing your email.

## Passwords

Glide can remember your passwords (⇧⌘L on a Mac, Ctrl+Shift+L on Windows). When you sign in somewhere new it asks to save it, next time it offers to fill it in, and it makes a strong password when you sign up.

- **You pick the lock:** a passcode, Touch ID on a Mac, or no lock at all.
- **Everything is encrypted,** names and websites too (AES-256-GCM, with a random key that your passcode and your computer's own key store protect). It locks itself when you're away.
- **Only on the right site:** nothing is offered on look-alike addresses, inside frames, or on pages without https.
- **The assistant can't see or use them.** It can open the window for you, and that's all.
- **Write down the recovery code** you get at the start. Without it or your passcode, nobody can open them, including us.

It's new and nobody independent has checked it yet, so keep another copy of the passwords you can't afford to lose. Passwords stay on one computer; there is no sync, and no passkeys or 6-digit codes yet. The code is in [src/vault.js](src/vault.js).

## Privacy

Glide has no tracking and no server of its own. It does contact a few services, for example for updates and search suggestions. [The privacy policy](PRIVACY.md) lists them all, and which ones you can turn off.

## Code signing policy

Glide's downloads are not signed with a certificate that Windows or Apple trust. The Mac app has a home-made one (*Glide Local Signing*), only so that macOS remembers its permissions between updates.

- **Committers and reviewers:** [xabiper](https://github.com/xabiper)
- **Approvers:** [xabiper](https://github.com/xabiper)
- Changes from anyone else are reviewed by a committer before they go in, and every release is approved by hand.
- **Privacy policy:** [PRIVACY.md](PRIVACY.md)

Glide checks its own updates with a separate key, described below.

## Working on it

```
npm install
npm start
npm test                          # muted, each test gets a fresh profile
node build/release.mjs            # build both versions
node build/release.mjs --publish  # build and release (needs the signing key)
```

Glide looks for new releases by itself, downloads them in the background and shows a button at the top. Click it, or close and reopen Glide, to install. Updates are signed. The private key is not in this repository, and Glide refuses any update without a valid signature.

## Licence

Glide is under the [MIT licence](LICENSE): you can use, change and share it, as long as you keep the licence text with it. The parts below have their own licences, listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Icons by [Lucide](https://lucide.dev) (ISC). Ad blocking by [Ghostery](https://github.com/ghostery/adblocker) (MPL-2.0). Reader view by [Mozilla Readability](https://github.com/mozilla/readability) (Apache-2.0). Speech to text by [Transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0) and [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT). Dot’s voices by [Supertonic](https://github.com/supertone-inc/supertonic) (code MIT, model Open RAIL-M).
