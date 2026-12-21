# Wigilijne śpiewanie 2026

A Christmas party game. The host's iPad shows a wheel; anyone can spin it, from the iPad or from their own phone, and every screen then shows the same Polish carol, with guitar chords for the host. The songbook holds 23 carols and can be edited, added to or trimmed in the app.

- **Site:** https://wigilia.uljasz.eu/ (GitHub Pages, custom domain)
  - `master.html`: host page for the iPad (wheel, songbook, editor, session code and QR)
  - `index.html`: guest page for phones (name + 3-digit session code, lyrics with an optional chords toggle)
- **Design document:** https://claude.ai/artifact/3kW5Tts25Bx8rEs3QQxELL

## How a session works

1. Open `master.html` on the iPad. It shows a 3-digit session number and a "Kod QR do dołączenia" button.
2. Guests scan the QR code (or open the site and type their name and the number).
3. Anyone taps "Zakręć kołem": every device sees the same spin and lands on the same carol. Guests can spin only while the wheel is idle.
4. On the iPad, "Następne losowanie" sends everyone back to the wheel.

Sync goes through the public MQTT broker `broker.hivemq.com` over a secure WebSocket, so phones on mobile data work too. There is no security: anyone who knows the topic and the 3-digit number could join. Add `?broker=ws://host:port` to either page to use another broker (the QR code passes it on).

Each carol opens in the key you last set for it on the iPad (Tonacja −/+), marked ★ in the songbook; phones get the chords in that key. To make a preferred key permanent in the repo, add `{transpose: N}` (semitones) to the song file, or export from the iPad and run `tools/extract.py`.

Song edits made on the iPad are kept in that browser's local storage. Use "Eksportuj" in the songbook for a backup, or `tools/extract.py` to bring them into the repo.

## What is in this repo

| Path | What it is |
| --- | --- |
| `master.html`, `index.html` | Built pages (commit them: Pages serves them as they are) |
| `src/master.html`, `src/client.html` | Page sources |
| `src/common.css`, `src/common.js` | Shared styles and code (wheel, lyrics, snow, sync), inlined by the build |
| `lib/` | Vendored `mqtt.min.js` (5.10.1) and `qrcode.js` (qrcode-generator 1.4.4, MIT) |
| `songs/NN-slug.cho` | One carol per file; `NN` sets its order (alphabetical); `{url: …}` marks a placeholder linking to the text |
| `tools/build.py` | Builds both pages from `src/` and `songs/` |
| `tools/extract.py` | Pulls songs from an exported `.json` or a saved page back into `songs/` |

## Song file format

```
{title: Cicha noc}
{key: G}
{slug: cicha-noc}
{source: wywrota}
{note: Optional note shown above the lyrics}

[G]Cicha noc, święta noc,
[D]Pokój [D7]niesie [G]ludziom [G7]wszem.

{soc}
Refrain lines go between {soc} and {eoc}
{eoc}
```

- A chord in square brackets goes right before the syllable it falls on.
- Polish chord notation: lowercase is minor (`[a]` = A minor), `H` = B, `B` = B♭.
- A blank line separates verses. A trailing `|` marks a line sung twice.
- `slug` is ASCII letters, digits and hyphens; it is also the page's URL hash.

## Workflow

```
python3 tools/build.py          # songs/ + src/ -> master.html, index.html
python3 tools/extract.py export.json && python3 tools/build.py   # bring app edits back
```

## Song sources

19 of the 23 carols come with text and chords from [spiewnik.wywrota.pl/koledy](https://spiewnik.wywrota.pl/koledy) (the parts visible without an account); only public-domain texts are stored here. Four carols are still under copyright, so their files hold only the title, key and a `{url: …}` to their wywrota page: *Dziś w stajence*, *Mędrcy świata*, *O gwiazdo betlejemska* and *Teraz śpij, Dziecino mała*. They are on the wheel like any other carol; their song page shows an "Otwórz tekst i chwyty" button. To have the words in the app, paste them in on the iPad (Edytuj → Zapisz); the drawn song's text is then sent to the phones too. Those pasted texts stay on the iPad and are not committed.
