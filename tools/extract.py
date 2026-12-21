"""Pull the songs out of a saved copy of the live page back into songs/*.cho.

Songs edited, added or deleted in the app's editor live only inside the
published page. To bring those changes into the repo, save the page's
HTML (for example as live.html) and run:

    python3 tools/extract.py live.html

This rewrites songs/ to match the page exactly (files are renumbered in
the page's order). Review the result with `git diff` before committing.
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    html = open(sys.argv[1], encoding='utf-8').read()
    m = re.search(r'<script[^>]*id="songs-data"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise SystemExit('no <script id="songs-data"> found in that file')
    songs = json.loads(m.group(1))
    for old in glob.glob(os.path.join(ROOT, 'songs', '*.cho')):
        os.remove(old)
    for i, s in enumerate(songs, 1):
        lines = [f"{{title: {s['title']}}}"]
        if s.get('key'):
            lines.append(f"{{key: {s['key']}}}")
        lines.append(f"{{slug: {s['slug']}}}")
        if s.get('src'):
            lines.append('{source: wywrota}')
        if s.get('note'):
            lines.append(f"{{note: {s['note']}}}")
        path = os.path.join(ROOT, 'songs', f"{i:02d}-{s['slug']}.cho")
        with open(path, 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines) + '\n\n' + s['text'].strip() + '\n')
    print(f'{len(songs)} songs written to songs/')


if __name__ == '__main__':
    main()
