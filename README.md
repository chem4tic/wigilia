# Wigilijne śpiewanie 2026

A Christmas party game: guests pass an iPad around, spin a wheel to draw a Polish carol, and the page opens that carol's lyrics with guitar chords. It comes with a songbook of 25 traditional Polish carols, which can be edited, added to or trimmed in the app.

- **Live app:** https://claude.ai/artifact/UK3EwLmf4PJWb2bj9LpTiP (private to the owner until shared)
- **Design document:** https://claude.ai/artifact/3kW5Tts25Bx8rEs3QQxELL (features, song sources, architecture, decisions, planned work)

## What is in this repo

| Path | What it is |
| --- | --- |
| `index.html` | The built app: one self-contained page, open it in any browser |
| `src/template.html` | The page source, with a `__DATA__` placeholder where the songs go |
| `songs/NN-slug.cho` | One carol per file; `NN` sets its order on the wheel |
| `tools/build.py` | Builds `index.html` from the template and the songs |
| `tools/extract.py` | Pulls songs edited in the live app back into `songs/` |

No dependencies beyond Python 3.

## Song file format

```
{title: Cicha noc}
{key: G}
{slug: cicha-noc}
{source: wywrota}
{note: Ozdobniki septymowe można opuścić}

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
- `source: wywrota` adds a link to the carol's page on spiewnik.wywrota.pl. `key` and `note` are optional.

## Workflow

```
python3 tools/build.py          # songs/ + src/template.html -> index.html
```

Songs changed in the live app's editor are saved inside the live page, not here. To bring them in, save the live page's HTML and run:

```
python3 tools/extract.py live.html
python3 tools/build.py
git diff
```

## Song sources

Song selection and 16 of the arrangements come from [spiewnik.wywrota.pl/koledy](https://spiewnik.wywrota.pl/koledy) (the parts visible without an account). The other 9 were written from the standard traditional texts and need a play-through; the design document lists which. Only public-domain carols are included.
