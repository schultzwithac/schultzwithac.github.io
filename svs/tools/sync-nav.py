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
ICONS = re.compile(r'<!-- generated:svs-icons -->.*?<!-- /generated:svs-icons -->', re.S)
ICON_LINKS = (
    '<!-- generated:svs-icons -->'
    '<link rel="icon" href="/svs/favicon.png" type="image/png" sizes="32x32">'
    '<link rel="icon" href="/svs/favicon.svg" type="image/svg+xml" sizes="any">'
    '<link rel="apple-touch-icon" href="/svs/apple-touch-icon.png" sizes="180x180">'
    '<!-- /generated:svs-icons -->'
)
DISPATCH = re.compile(r'<h2(?: id="dispatches")?>Dispatches</h2>')
ISSUE_LINK = re.compile(r'href="(/svs/(\d{4})/week-(\d{1,2})(?:-(\d{1,2}))?/)"')
ISSUE_TITLE = re.compile(r'<h1(?:\s[^>]*)?>(.*?)</h1>', re.S)
PAST_ISSUES = re.compile(r'\n?<!-- generated:past-dispatches -->.*?<!-- /generated:past-dispatches -->\n?', re.S)

def published_dispatches():
    # Only issues listed in HQ's archive are published. Draft pages don't take over the menu.
    hq = (SVS / 'index.html').read_text()
    heading = DISPATCH.search(hq)
    if not heading:
        raise SystemExit('League HQ is missing its Dispatches heading')
    archive = hq[heading.end():].partition('</main>')[0]
    issues = {}
    for href, year, week, amendment in ISSUE_LINK.findall(archive):
        page = ROOT / href.lstrip('/') / 'index.html'
        if not page.is_file():
            raise SystemExit(f'Dispatch archive link has no page: {href}')
        title = ISSUE_TITLE.search(page.read_text())
        if not title:
            raise SystemExit(f'Dispatch missing h1: {href}')
        headline = html.unescape(re.sub(r'<[^>]+>', '', title[1])).strip()
        issues[(int(year), int(week), int(amendment or 0))] = (href, headline)
    return [(y, f"{w}.{a}" if a else str(w), *issues[y, w, a])
            for y, w, a in sorted(issues, reverse=True)]

def past_markup(issues):
    links = ''.join(
        f'<li><a href="{href}">{year} Week {week}: {html.escape(headline)}</a></li>\n'
        for year, week, href, headline in issues
    )
    if not links:
        return ''
    return ('\n<!-- generated:past-dispatches -->\n<section aria-labelledby="past-dispatches">\n'
            '<h2 id="past-dispatches">Past dispatches</h2>\n<ul>\n' + links
            + '</ul>\n<p><a href="/svs/#dispatches">Browse dispatches at League HQ</a></p>\n'
            '</section>\n<!-- /generated:past-dispatches -->\n')

def markup(current, latest):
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
            + '<div class="svs-nav-links">' + link('Dispatch', latest) + ''.join(link(l, h) for l, h in DIRECT)
            + ''.join(group(l, h) for l, h in GROUPS) + '</div></nav>')

SEASON_BROWSE = re.compile(r'\n?<!-- generated:season-browse -->.*?<!-- /generated:season-browse -->\n?', re.S)
SEASON_PATH = re.compile(r'/svs/(20\d{2})/')

def season_browse(year, archived):
    i = archived.index(year)
    links = ['<a href="/svs/records/#season-archives">All seasons</a>']
    if i:
        prev = archived[i-1]
        links.insert(0, f'<a href="/svs/{prev}/" rel="prev" aria-label="Previous season, {prev}">← {prev}</a>')
    if i+1 < len(archived):
        nxt = archived[i+1]
        links.append(f'<a href="/svs/{nxt}/" rel="next" aria-label="Next season, {nxt}">{nxt} →</a>')
    return ('\n<!-- generated:season-browse -->\n<div class="actions season-browse" role="group" aria-label="Browse seasons">'
            + ''.join(links) + '</div>\n<!-- /generated:season-browse -->\n')

def update(path, issues, archived):
    raw = path.read_text()
    current = '/' + path.relative_to(ROOT).as_posix().removesuffix('index.html')
    script = f'<script src="/svs/league-nav.js?v={ASSET_VERSION}" defer></script>'
    latest = issues[0][2] if issues else '/svs/#dispatches'
    nxt, n = NAV.subn(lambda _: markup(current, latest), raw, count=1)
    if n != 1 or len(NAV.findall(raw)) != 1:
        raise SystemExit(f'{path}: expected exactly one navigation element')
    nxt, n = CSS.subn(lambda m: m[1] + '?v=' + VERSION + m[2], nxt, count=1)
    if n != 1:
        raise SystemExit(f'{path}: expected canonical stylesheet link')
    if NAVJS.search(nxt):
        nxt = NAVJS.sub(script, nxt, count=1)
    else:
        nxt = nxt.replace('</head>', script + '</head>', 1)
    nxt = ICONS.sub('', nxt)
    nxt, n = re.subn(r'</head>', ICON_LINKS + '</head>', nxt, count=1)
    if n != 1:
        raise SystemExit(f'{path}: missing head for the site icons')
    if current == '/svs/':
        nxt, n = DISPATCH.subn('<h2 id="dispatches">Dispatches</h2>', nxt, count=1)
        if n != 1:
            raise SystemExit('League HQ is missing its Dispatches heading')
    nxt = SEASON_BROWSE.sub('', nxt)
    m = SEASON_PATH.fullmatch(current)
    if m and int(m[1]) in archived:
        hero = re.search(r'<section class="hero">.*?</section>', nxt, re.S)
        if not hero:
            raise SystemExit(f'{path}: missing archive intro')
        nxt = nxt[:hero.end()] + season_browse(int(m[1]), archived) + nxt[hero.end():]
    nxt = PAST_ISSUES.sub('', nxt)
    if current == latest and len(issues) > 1:
        nxt = nxt.replace('</main>', past_markup(issues[1:]) + '</main>', 1)
    return raw, nxt

def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    pages = sorted(SVS.rglob('*.html'))
    issues = published_dispatches()
    archived = sorted(int(p.name) for p in SVS.iterdir()
                      if p.name.isdigit() and len(p.name) == 4 and (p / 'index.html').is_file())
    stale = []
    for path in pages:
        raw, nxt = update(path, issues, archived)
        if raw != nxt:
            stale.append(path.relative_to(ROOT).as_posix())
            if not args.check:
                path.write_text(nxt)
    if args.check and stale:
        raise SystemExit('Stale navigation: ' + ', '.join(stale))
    print(f'{len(pages)} pages checked; {len(stale)} needed updates.')

if __name__ == '__main__':
    run()
