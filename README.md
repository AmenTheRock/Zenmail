<div align="center">
  <img src="icon.svg" width="112" alt="Zenmail logo" />
  <img src="mascot.svg" width="112" alt="Zenmail Agetha mascot" />
  <h1>Zenmail</h1>
  <p><strong>Legacy-HTML Gmail behavior with a modern design, plus privacy tools and power commands. One file, nothing leaves your browser.</strong></p>
  <p>
    <a href="https://raw.githubusercontent.com/AmenTheRock/zenmail/main/zenmail.user.js">Install from GitHub</a>
    &middot;
    <a href="https://github.com/AmenTheRock/zenmail/issues">Report a problem</a>
  </p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/platform-Gmail-EA4335" alt="Platform: Gmail" />
  </p>
</div>

Gmail's web app got heavier every year. Zenmail takes it back to the
legacy-HTML era (dense rows, a text toolbar, instant reactions) and keeps
the parts of a modern client worth keeping: dark mode, keyboard everything,
tracker blocking. It runs entirely inside your browser, with no accounts, no
servers and no telemetry.

## The inbox

- **Dense list** with compact rows, back to fitting real amounts of mail on
  screen
- **Text toolbar** with labels, plus always-visible Archive / Delete buttons
  on rows
- Full sender email addresses and full dates on rows, if you want them
- Hide what you don't use: category tabs, importance markers, star column,
  sponsored rows, Promotions, the apps grid, Chat & Meet, the Gemini bits,
  the side rail, the storage footer, the oversized Reply / Forward pills
- Dark mode with no white flash while loading, and dark-friendly email bodies

## Privacy

- **Tracker blocking**: tracking pixels are stopped before they load, with a
  per-message "N trackers blocked" banner
- **Clean links**: `utm_*`, `fbclid` and friends stripped from links
- **Redirect unwrapping**: `google.com/url?q=…` and click-trackers resolve to
  the real destination before you land
- Copying text auto-cleans URLs in the clipboard
- **Anti-phishing**: hover warnings for spoofed, punycode and shortened links
  that don't match their displayed text
- One-click **unsubscribe pill** on mailing lists (Alt+U)

## Reading and writing

Maximum message and list widths you set; system, serif or mono fonts and a
font-size control; monospace-only for plain-text mail; attachments moved
above the body; quoted text auto-collapsed with a toggle; newest-first
threads; conversations open at the top; a clean print layout for
`?view=pt`-style pages.

## Power commands

- **OTP quick-copy chips**: 2FA codes in a message become one-click copy
  chips on the inbox row
- **Command palette** (Ctrl+K): every Zenmail action, searchable
- **Copy thread as Markdown** (Alt+M)
- **Filter from sender** (Alt+G) straight from a message
- **Zen mode** (Alt+H): hide the inbox list entirely
- Favicon unread badge, optional PWA app badge, tab title without "(N)"
- Settings panel with import / export (Ctrl+S), `?` for the shortcut overlay

| Key | Action |
| --- | --- |
| `Ctrl+K` / `⌘K` | Command palette |
| `Ctrl+S` / `⌘S` | Settings |
| `?` | Shortcut overlay |
| `Alt+S` | Toggle Zenmail on/off |
| `Alt+H` | Zen mode (hide inbox) |
| `Alt+G` | Filter from sender |
| `Alt+M` | Copy thread as Markdown |
| `Alt+U` | Unsubscribe |
| `Alt+L` | Copy conversation link |
| `Alt+B` | Toggle favicon badge |

## Flash preview & Atom-Equal (experimental)

Gmail's own boot payload, read passively as the page loads, becomes an
instant inbox shell while the full app loads behind it, with zero extra
network requests. If boot data isn't there yet, a cached snapshot (up to 35 rows
from your last visit) fills in, and the live Atom feed
(`/mail/u/N/feed/atom`, same-origin with your existing login) tops it up.
The shell is read-only: the feed only exposes the ~20 most recent unread
messages, and it hands off automatically once Gmail's real inbox renders,
15 seconds at most. Atom-Equal goes one step further and restyles the live
inbox to match the preview's look.

## Mascot mode

v2.6.2: open your userscript manager's menu and toggle **Mascot mode**, and
Agetha (the sleepy, paperclip-haired face up top) takes over the header
button, the preview gear and the settings panel logo. Toggle it off and the
classic icon comes back. The setting is remembered.

## Installation

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/)
   (recommended), [Violentmonkey](https://violentmonkey.github.io/), or
   Greasemonkey 4+
2. Open [zenmail.user.js](https://raw.githubusercontent.com/AmenTheRock/zenmail/main/zenmail.user.js)
   and confirm the install
3. Reload Gmail (mail.google.com). A small circular button appears next to
   the settings gear; it opens the panel

The script runs at document-start on `mail.google.com` only, in the top
frame. It reads Gmail's own data as the page loads and never sends anything
anywhere: no Google Cloud project, no API keys, no OAuth.

## FAQ

**Which browsers?** Anything with a userscript manager. The Flash preview
picks up whatever your browser supports; everything else is plain DOM and
CSS.

**Multiple accounts?** Yes. The Atom feed and badge follow the account
index of the tab you're in (`/mail/u/0/`, `/u/1/`, …).

**Does it change how mail is sent or stored?** No. Zenmail only changes what
you see. Nothing is archived, deleted or marked without you clicking the
button for it.

## License

[MIT](LICENSE) © Zenmail contributors
