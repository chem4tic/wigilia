"""Build master.html (the host's iPad page) and index.html (the guests' phone page).

Usage:  python3 tools/build.py

src/common.css and src/common.js are inlined into both pages; the songs are
inlined into master.html only (guests get each drawn song over the live session).

Songs are taken in file-name order (01-..., 02-...), which is the order
they get on the wheel and in the songbook. Each .cho file starts with
directive lines, then the lyrics with chords:

    {title: Cicha noc}
    {key: G}
    {slug: cicha-noc}
    {source: wywrota}        optional: shows a link to spiewnik.wywrota.pl
    {note: ...}              optional: note shown under the title
    {transpose: 2}           optional: host's preferred key, in semitones from {key}
    {url: https://...}       optional: page with the text; a song with no lyrics
                             shows a big button to it (placeholder)

    [G]Cicha noc, święta noc,
    ...
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = re.compile(r'^\{(title|key|slug|note|source|url|transpose):\s*(.*)\}$')


def read_song(path):
    meta, body = {}, []
    for line in open(path, encoding='utf-8').read().strip().split('\n'):
        m = META.match(line.strip())
        if m and not body:
            meta[m.group(1)] = m.group(2).strip()
        else:
            body.append(line.rstrip())
    for need in ('title', 'slug'):
        if need not in meta:
            raise SystemExit(f'{path}: missing {{{need}: ...}}')
    return {
        'slug': meta['slug'],
        'title': meta['title'],
        'key': meta.get('key', ''),
        'note': meta.get('note', ''),
        'text': '\n'.join(body).strip(),
        'src': meta.get('source') == 'wywrota',
        'url': meta.get('url', ''),
        't': int(meta.get('transpose', 0) or 0),
    }


def main():
    paths = sorted(glob.glob(os.path.join(ROOT, 'songs', '*.cho')))
    songs = [read_song(p) for p in paths]
    slugs = [s['slug'] for s in songs]
    dupes = {s for s in slugs if slugs.count(s) > 1}
    if dupes:
        raise SystemExit(f'duplicate slugs: {", ".join(sorted(dupes))}')
    data = json.dumps(songs, ensure_ascii=False).replace('<', '\\u003c')
    src = lambda n: open(os.path.join(ROOT, 'src', n), encoding='utf-8').read()
    css, js = src('common.css'), src('common.js')
    for name, out, songs_in in (('master.html', 'master.html', True), ('client.html', 'index.html', False)):
        tpl = src(name)
        for mark in ('/*@COMMON_CSS@*/', '//@COMMON_JS@') + (('__DATA__',) if songs_in else ()):
            if tpl.count(mark) != 1:
                raise SystemExit(f'src/{name} must contain {mark} exactly once')
        html = tpl.replace('/*@COMMON_CSS@*/', css).replace('//@COMMON_JS@', js)
        if songs_in:
            html = html.replace('__DATA__', data)
        open(os.path.join(ROOT, out), 'w', encoding='utf-8').write(html)
    print(f'{len(songs)} songs -> master.html; guest page -> index.html')


if __name__ == '__main__':
    main()
