#!/usr/bin/env python3
"""Stamp the same static league navigation onto every SvS HTML page."""
import argparse
import html
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
SVS = ROOT / 'svs'
VERSION = 'jumps1'
ASSET_VERSION = 'jumps1'
DIRECT = [
    ('Dispatch', '/svs/#dispatches'),
    ('Standings', '/svs/#standings'),
    ('Owners', '/svs/owners/'),
    ('Record Book', '/svs/records/'),
]
GROUPS = [
    ('Competition', [
        ('Playoff Machine', '/svs/playoff-machine/'),
        ('Champions', '/svs/champions/'),
        ('Weekly High Scores', '/svs/weekly-high-scores/'),
        ('Rivalry Central', '/svs/rivalries/'),
        ('Season Archives', '/svs/records/#season-archives'),
        ('Alternate Universe', '/svs/alternate/'),
        ('League Rules', '/svs/settings/'),
    ]),
    ('Traditions', [
        ('Draftravaganza', '/svs/draftravaganza/'),
        ('Thunderdome', '/svs/thunderdome/'),
        ('Seat of Shame', '/svs/seat-of-shame/'),
        ('League Lore', '/svs/lore/'),
    ]),
]
NAV = re.compile(r'<nav\b[^>]*>.*?</nav>', re.S)
CSS = re.compile(r'(href="/svs/style-crest2\.css)(?:\?[^"]*)?(")')
NAVJS = re.compile(r'<script src="/svs/league-nav\.js(?:\?[^"]*)?" defer></script>')
DISPATCH = re.compile(r'<h2(?: id="dispatches")?>Dispatches</h2>')

def markup(current):
    def link(label, href):
        target = urlsplit(href)
        active = target.path == current and not target.fragment
        return f'<a href="{href}"' + (' aria-current="page"' if active else '') + f'>{html.escape(label)}</a>'

    def group(label, items):
        color = ' class="svs-nav-section"' if any(
            not urlsplit(h).fragment and urlsplit(h).path == current for _, h in items
        ) else ''
        links = ''.join(link(l, h) for l, h in items)
        return f'<details{color}><summary>{label}</summary><div class="svs-nav-panel">{links}</div></details>'

    here = ' aria-current="page"' if current == '/svs/' else ''
    crest = '<a class="brand" href="/svs/" aria-label="SvS League HQ"' + here + (
        '><img src="/svs/brand-crest.svg?v=2" width="124" height="48" alt="SvS · EST. 2012"></a>'
    )
    return ('<nav class="svs-nav" aria-label="League navigation">' + crest
            + '<div class="svs-nav-links">' + ''.join(link(l, h) for l, h in DIRECT)
            + ''.join(group(l, h) for l, h in GROUPS) + '</div></nav>')

def update(path):
    raw = path.read_text()
    current = '/' + path.relative_to(ROOT).as_posix().removesuffix('index.html')
    script = f'<script src="/svs/league-nav.js?v={ASSET_VERSION}" defer></script>'
    nxt, n = NAV.subn(lambda _: markup(current), raw, count=1)
    if n != 1 or len(NAV.findall(raw)) != 1:
        raise SystemExit(f'{path}: expected exactly one navigation element')
    nxt, n = CSS.subn(lambda m: m[1] + '?v=' + VERSION + m[2], nxt, count=1)
    if n != 1:
        raise SystemExit(f'{path}: expected canonical stylesheet link')
    if NAVJS.search(nxt):
        nxt = NAVJS.sub(script, nxt, count=1)
    else:
        nxt = nxt.replace('</head>', script + '</head>', 1)
    if current == '/svs/':
        nxt, n = DISPATCH.subn('<h2 id="dispatches">Dispatches</h2>', nxt, count=1)
        if n != 1:
            raise SystemExit('League HQ is missing its Dispatches heading')
    return raw, nxt

def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    pages = sorted(SVS.rglob('*.html'))
    stale = []
    for path in pages:
        raw, nxt = update(path)
        if raw != nxt:
            stale.append(path.relative_to(ROOT).as_posix())
            if not args.check:
                path.write_text(nxt)
    if args.check and stale:
        raise SystemExit('Stale navigation: ' + ', '.join(stale))
    print(f'{len(pages)} pages checked; {len(stale)} needed updates.')

if __name__ == '__main__':
    run()
