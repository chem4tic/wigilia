"""Build index.html from src/template.html and songs/*.cho.

Usage:  python3 tools/build.py

Songs are taken in file-name order (01-..., 02-...), which is the order
they get on the wheel and in the songbook. Each .cho file starts with
directive lines, then the lyrics with chords:

    {title: Cicha noc}
    {key: G}
    {slug: cicha-noc}
    {source: wywrota}        optional: shows a link to spiewnik.wywrota.pl
    {note: ...}              optional: note shown under the title

    [G]Cicha noc, święta noc,
    ...
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = re.compile(r'^\{(title|key|slug|note|source):\s*(.*)\}$')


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
    }


def main():
    paths = sorted(glob.glob(os.path.join(ROOT, 'songs', '*.cho')))
    songs = [read_song(p) for p in paths]
    slugs = [s['slug'] for s in songs]
    dupes = {s for s in slugs if slugs.count(s) > 1}
    if dupes:
        raise SystemExit(f'duplicate slugs: {", ".join(sorted(dupes))}')
    data = json.dumps(songs, ensure_ascii=False).replace('<', '\\u003c')
    tpl = open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf-8').read()
    if tpl.count('__DATA__') != 1:
        raise SystemExit('template must contain __DATA__ exactly once')
    out = os.path.join(ROOT, 'index.html')
    open(out, 'w', encoding='utf-8').write(tpl.replace('__DATA__', data))
    print(f'{len(songs)} songs -> index.html')


if __name__ == '__main__':
    main()
