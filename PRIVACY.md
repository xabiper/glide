# Privacy

Glide has no ads and no tracking, and you don't need an account. The people who make Glide don't receive anything from your copy of it: there is no Glide server.

## What stays on your computer

Your tabs, spaces, bookmarks, history, settings, notes, assistant chats and cookies are kept on your computer. Pictures and files the assistant makes are kept with its chats, and go when you delete the chat. Glide also keeps the address, name and picture of the Google accounts you sign in to, so it can list them.

**If you sign in to a Glide account**, what you chose to sync (music, bookmarks, look and settings, notes, and history if you switch it on) is also kept in one file in *your own* Google Drive, in the hidden folder Google gives each app. Glide can see that folder and nothing else in your Drive. We never receive it. Passwords, open tabs, cookies, assistant chats and incognito are never in it. *Erase from Google* in *Settings > Account* deletes the file; you can also remove Glide at [myaccount.google.com/connections](https://myaccount.google.com/connections).

Passwords are only saved if you say yes when Glide asks, or add them yourself. They are encrypted, together with their usernames and websites, in a file on your computer. They are never sent anywhere except to the website you fill them in on, and the assistant can't read them. While you sign in, what you typed is kept in memory for up to 90 seconds so Glide can ask to save it, and up to 10 minutes while that question is open. The websites you choose "Never here" for are kept as scrambled codes.

Keyboard sounds never record what you type. Every key has its own sound, so the part that plays them hears which key it was, plays the sound and forgets it. In password boxes it only hears that a key was pressed. Nothing is saved, and nothing leaves your computer.

The songs you like, the albums you make, what you played lately and the volume are kept in a file on your computer (`music.json`), and which YouTube video goes with a song in another (`music-videos.json`). If you add your own song files, Glide remembers where they are (`music-files.json`) and their names and covers. The files themselves are never copied or sent anywhere. Music in an incognito window saves none of that.

Incognito windows don't save history, and their cookies are removed when you close them. Websites, and whoever runs the network or the computer, can still see what you do.

## What Glide sends, and to whom

| When | What is sent | To | How to turn it off |
| --- | --- | --- | --- |
| You open a website | What any browser sends | That website | |
| You type in the address bar or in the bar on Glide's search page (not in incognito) | The words you type, to get search suggestions | DuckDuckGo, even if you search with another engine | Settings > Search suggestions |
| You open a new tab | Requests for the small icons of your bookmarks and your Google picture | The websites they belong to | Remove the bookmark or account |
| A video or song plays in another tab | A request for its cover picture | The website it comes from | |
| You open or search in Music | What you search for, and requests for the charts, albums, covers and 30 second previews | Apple (its public music catalogue) and Audius | Only happens if you use Music |
| You sign in to a Glide account, and when something you sync changes | Your name, address and picture come from Google; the synced file goes to your Drive | Google | Sign out in *Settings > Account* |
| You play a song in Music, or it is next in line | The song and artist, to find it on YouTube Music's search page, and what YouTube Music's page sends when a song plays, as in any browser. Music has its own cookies, so YouTube doesn't see who you are signed in as in your tabs. Only if you sign Music in to YouTube yourself (for Premium) does that account see what you play there; finding songs stays signed out. When your songs are over, Glide also asks YouTube Music, signed out, which songs are like the ones you just played (you can switch that off in the queue). Songs from Audius are played straight from Audius | YouTube (Google) or Audius | Only happens if you use Music |
| Glide starts, then every 30 minutes | A request for the newest version number, and the download if there is one | GitHub | |
| Glide starts, if its lists are over 3 days old | A request for the ad-block lists | GitHub | |
| You use the assistant or Notes | What you write, files you add, and what it needs for the job, such as the text or a picture of a page, your tab names and addresses, or a video's words. When a message is about the page in front of you, that page goes along with it | Anthropic, through the Claude Code app and account on your computer, or OpenAI, through the Codex app and account on your computer. If you have both, Glide picks one for each request, may pass it to the other, and passes along what was said before in that chat | Don't use them. They do nothing until you ask. You can switch Claude or Codex off in the assistant's + menu |
| The assistant draws or changes a picture | The description, and the picture if you gave it one | OpenAI, through the Codex app and account on your computer | Don't ask for one, or switch Codex off in the + menu |
| The assistant looks for photos | The search words, without cookies or your account | Openverse and Wikimedia Commons, and the websites that host the photos it shows | Don't ask for one |
| You use Dot (off until you switch it on) | What you ask, and what it needs from your screen for the job: the names of buttons and the text in the window in front, sometimes a picture of the whole screen. While it works, and for two minutes after, Dot keeps watching the screen on your own computer so it doesn't have to start over for every step. Those pictures stay in memory and are only sent when a step needs one. Your voice stays on your computer. Only the words are sent, and with sharper hearing also a note like “they laughed”. If you set it to “Always”, that is everything said near it, also by other people | Anthropic or OpenAI, through the same apps as the assistant | Leave Dot off, and close private things before you use it |
| Notes or Dot has to listen for the first time | A request to download the speech model (about 100 MB) | Hugging Face | Only happens if you start it |
| You get Dot’s sharper hearing or its voices in Settings | A request to download them (712 MB and 401 MB). After that both work without the internet | Hugging Face | Only happens if you press the button |

As with any request on the internet, these services can see your IP address. When Notes listens to a page, the sound is turned into text on your computer and is not sent anywhere. Only the words are. The same goes for Dot. If you start Dot by voice, its microphone stays open until it has finished, plus up to 25 seconds after it asks you something, so you can add to what you said. What it hears in that time, also from other people nearby, can go to Claude or Codex as text. You can switch this off in Dot's settings, under Hearing.

Their own policies: [Apple](https://www.apple.com/legal/privacy/), [Google and YouTube](https://policies.google.com/privacy), [Audius](https://audius.co/legal/privacy-policy), [DuckDuckGo](https://duckduckgo.com/privacy), [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [Anthropic](https://www.anthropic.com/legal/privacy), [Hugging Face](https://huggingface.co/privacy).

## Removing your data

*Settings* in Glide can clear cookies and site data. Uninstalling Glide leaves your data behind in case you come back. To remove that too, delete the `Glide` folder in `~/Library/Application Support` (Mac) or `%APPDATA%` (Windows).

Questions? [Open an issue](https://github.com/xabiper/glide/issues).
