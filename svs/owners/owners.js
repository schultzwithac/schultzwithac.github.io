(() => {
  'use strict';
  const byName = new Intl.Collator('en-US');
  const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const blank = () => ({ w: 0, l: 0, t: 0 });
  const count = (r, pf, pa) => { r[pf === pa ? 't' : pf > pa ? 'w' : 'l']++; };
  const record = r => r.w + '–' + r.l + (r.t ? '–' + r.t : '');
  const total = r => r.w + r.l + r.t;
  const points = v => (v / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = r => total(r) ? ((r.w + r.t / 2) / total(r)).toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 1 }) : '—';
  const seatNames = { Buehler: 'Rob', VonBlohn: 'Von', Sees: 'Sees', Chubb: 'Chubb', Eisenhuth: 'Jeff', Smith: 'Mike', Kaszmetskie: 'Tom' };
  const historicalPong = [[2025, ['Chubb', 'Dano']]];
  // Earlier public snapshots can preserve a name that changed within a season.
  // 2026: /svs/2026/week-13/snapshot.js.
  const pastTeamNames = [[2026, 'Ludwig', 'Fear Boners'], [2026, 'Ludwig', 'LEAVE MY BADELL SIDE']];
  function collectTeamNames(seasons, source) {
    const byOwner = new Map();
    const addLabel = (owner, label, year) => {
      if (typeof label !== 'string' || !label.trim()) return;
      if (!byOwner.has(owner)) byOwner.set(owner, new Map());
      const aliases = byOwner.get(owner), name = label.trim();
      if (!aliases.has(name)) aliases.set(name, new Set());
      aliases.get(name).add(year);
    };
    const latest = seasons.at(-1)?.year;
    for (const season of seasons) {
      const roster = source['SVS' + season.year] ?? (season.year === latest ? source.SVS : null);
      const names = roster?.owners ?? roster?.names;
      if (!Array.isArray(names) || roster?.teams?.length !== names.length) continue;
      for (const owner of season.owners) {
        const i = names.indexOf(owner);
        if (i >= 0) addLabel(owner, roster.teams[i], season.year);
      }
    }
    for (const [year, owner, label] of pastTeamNames) {
      if (seasons.some(s => s.year === year && s.owners.includes(owner))) addLabel(owner, label, year);
    }
    return byOwner;
  }
  function build(history, inscriptions, pong, source = {}) {
    const owners = new Map();
    const add = name => {
      if (!owners.has(name)) owners.set(name, { name, seasons: [], rings: [], seats: [], pongTitles: [], pong: null, regular: blank(), playoffs: blank(), pf: 0, best: null, opponents: new Map(), weekly: 0, finals: [] });
      return owners.get(name);
    };
    const current = history.seasons.at(-1);
    for (const s of history.seasons) {
      for (const name of s.owners) {
        const pos = s.finish.indexOf(name);
        add(name).seasons.push({ year: s.year, finish: pos < 0 ? null : pos + 1, regular: blank() });
      }
      const weekMax = new Map();
      for (const g of s.games) {
        if (g.phase === 'regular') weekMax.set(g.week, Math.max(weekMax.get(g.week) || 0, g.x, g.y));
      }
      for (const g of s.games) {
        for (const [name, opp, pf, pa] of [[g.a, g.b, g.x, g.y], [g.b, g.a, g.y, g.x]]) {
          const p = add(name);
          if (g.phase === 'title') {
            count(p.playoffs, pf, pa);
            if (g.round === 'Championship') p.finals.push(g.year);
          }
          if (g.phase !== 'regular') continue;
          count(p.regular, pf, pa);
          count(p.seasons.at(-1).regular, pf, pa);
          p.pf += pf;
          if (!p.best || pf > p.best.pf) p.best = { pf, year: g.year, week: g.week, opp };
          if (pf === weekMax.get(g.week)) p.weekly++;
          const r = p.opponents.get(opp) || blank();
          count(r, pf, pa);
          p.opponents.set(opp, r);
        }
      }
    }
    history.champions.forEach((n, i) => { if (n) add(n).rings.push(2012 + i); });
    for (const r of inscriptions.entries) {
      const name = seatNames[r.inscribedName];
      if (name && owners.has(name)) owners.get(name).seats.push(r.season);
    }
    for (const {season, owner} of source.SVS?.seatAwards ?? []) {
      const p = owners.get(owner);
      if (p && !p.seats.includes(season)) p.seats.push(season);
    }
    for (const [y, people] of [...historicalPong, [pong.year, pong.champions]]) {
      for (const name of people) if (owners.has(name)) owners.get(name).pongTitles.push(y);
    }
    for (const [seed, team] of pong.teams) {
      const r = blank();
      for (const [, , a, x, b, y] of pong.games) {
        if (a === team) count(r, x, y);
        if (b === team) count(r, y, x);
      }
      for (const n of team.split(' / ')) if (owners.has(n)) owners.get(n).pong = { year: pong.year, seed, team, record: r };
    }
    const byOwner = collectTeamNames(history.seasons, source);
    for (const p of owners.values()) {
      p.teamNames = [...(byOwner.get(p.name) ?? [])]
        .map(([name, years]) => ({ name, years: [...years].sort((a, b) => a - b) }))
        .sort((a, b) => b.years.at(-1) - a.years.at(-1) || byName.compare(a.name, b.name));
      p.founding = p.seasons.some(s => s.year === 2013);
      p.active = current.owners.includes(p.name);
      const finished = p.seasons.filter(season => season.finish !== null);
      p.averageFinish = finished.length ? {
        count: finished.length,
        place: finished.reduce((sum, season) => sum + season.finish, 0) / finished.length
      } : null;
      p.mostPlayed = [...p.opponents].sort((a, b) => total(b[1]) - total(a[1]) || byName.compare(a[0], b[0]))[0];
    }
    return { year: current.year, weeks: current.regularWeeks, owners: [...owners.values()].sort((a, b) => byName.compare(a.name, b.name)) };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { build };
  if (typeof document === 'undefined') return;
  const root = document.getElementById('owner-list');
  if (!root) return;
  const safe = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = id => '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><use href="/svs/tile-icons.svg#' + id + '"></use></svg>';
  const linkYear = (year, now) => '<a href="' + (year === now ? '/svs/#standings' : '/svs/' + year + '/') + '">' + year + '</a>';
  const yearsText = (years, presentYear = null) => years.reduce((out, y, i) => {
    if (i && y === years[i - 1] + 1) out.at(-1)[1] = y;
    else out.push([y, y]);
    return out;
  }, []).map(([a, b]) => b === presentYear ? a + '–' : a === b ? String(a) : a + '–' + b).join(', ');
  // Fixed colors keep today's owners recognizable when another owner joins.
  const lineupColors = {
    ang: '#c6a5f1', chubb: '#f4b655', dan: '#78c6f4', dano: '#b9d784',
    dave: '#db8aa9', doog: '#e0e59e', dove: '#b28ef0', gold: '#dcca70',
    jeff: '#e4ab85', jim: '#91d6c2', latorre: '#bee1fa', ludwig: '#fd916f',
    merl: '#8fa6e7', mike: '#ef87d2', rob: '#76d39b', sean: '#bf9d82',
    sees: '#52cbd4', shea: '#c99eb7', todd: '#e37d7b', tom: '#b5b7cf',
    von: '#8d96fa'
  };
  function renderLineup(owners, years) {
    const rows = owners
      .filter(p => p.seasons.some(s => years.includes(s.year)))
      .map(p => ({ name: p.name, active: p.active, years: p.seasons.map(s => s.year).filter(y => years.includes(y)).sort((a, b) => a - b) }))
      .sort((a, b) => a.years[0] - b.years[0] || byName.compare(a.name, b.name));
    const extraColors = new Map(rows.filter(p => !Object.hasOwn(lineupColors, slug(p.name)))
      .sort((a, b) => byName.compare(a.name, b.name))
      .map((p, i) => [p.name, 'hsl(' + (i * 137.508 % 360).toFixed(4) + ' 65% 70%)']));
    const headers = years.map(y => '<th scope="col">' + y + '</th>').join('');
    const body = rows.map(p => {
      const id = slug(p.name), color = extraColors.get(p.name) || lineupColors[id], yrs = new Set(p.years);
      const cells = years.map(y => {
        if (!yrs.has(y)) return '<td aria-label="Not on roster"></td>';
        const start = !yrs.has(y - 1), end = !yrs.has(y + 1);
        const style = (start ? ' stint-start' : '') + (end ? ' stint-end' : '');
        const left = start ? 4 : 0, right = end ? 96 : 100;
        const a = left + (start ? 5 : 0), b = right - (end ? 5 : 0);
        const rightSide = end ? 'Q' + right + ' 0 ' + right + ' 5V9Q' + right + ' 14 ' + b + ' 14' : 'V14';
        const leftSide = start ? 'Q' + left + ' 14 ' + left + ' 9V5Q' + left + ' 0 ' + a + ' 0' : 'V0';
        const shape = 'M' + a + ' 0H' + b + rightSide + 'H' + a + leftSide + 'Z';
        // Native SVG fill keeps these bars visible even when inline CSS variables
        // or decorative CSS backgrounds are removed by browser display settings.
        return '<td class="lineup-season' + style + '" aria-label="On roster" title="' + safe(p.name) + ' · ' + y + '">'
          + '<svg class="lineup-bar" width="100%" height="14" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
          + '<path fill="' + safe(color) + '" d="' + shape + '"/></svg></td>';
      }).join('');
      return '<tr><th scope="row"><a href="#' + id + '">' + safe(p.name) + '</a>'
        + '<small>' + yearsText(p.years, p.active ? years.at(-1) : null) + '</small></th>' + cells + '</tr>';
    }).join('');
    return '<div class="table lineup-scroll" tabindex="0" role="region" aria-labelledby="owner-timeline" aria-describedby="owner-timeline-help">'
      + '<table aria-label="Owner participation by season" class="lineup-table"><thead><tr><th scope="col">Owner</th>'
      + headers + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function renderTeamNames(teams) {
    if (!teams.length) return '';
    const entries = teams.map(t => '<li><strong>' + safe(t.name) + '</strong> <span class="muted">· '
      + yearsText(t.years) + '</span></li>').join('');
    return '<details class="owner-team-names"><summary>Team names (' + teams.length
      + ') <span aria-hidden="true">↗</span></summary><div class="owner-details"><ul>' + entries + '</ul></div></details>';
  }
  function render(p, current) {
    const { name, seats, rings, founding, pongTitles, active, seasons, regular, playoffs, best, mostPlayed, weekly, pong, finals } = p;
    const id = slug(name), n = safe(name), playable = total(regular);
    const hon = [
      founding ? [icon('archive') + ' Founding member', 'Inaugural Yahoo roster, 2013'] : null,
      rings.length ? [icon('belt') + ' ' + rings.length + (rings.length === 1 ? ' title' : ' titles'), 'Championship seasons: ' + rings.join(', ')] : null,
      seats.length ? [icon('seat') + ' ' + seats.length + (seats.length === 1 ? ' VonBlohnardi' : ' VonBlohnardis'), 'Seat of Shame seasons: ' + seats.join(', ')] : null,
      pongTitles.length ? [icon('cage') + ' Pong champ', 'Thunderdome titles: ' + pongTitles.join(', ')] : null
    ].filter(Boolean);
    const honorRow = hon.map(([badge, title]) => '<span class="owner-badge" title="' + safe(title) + '">' + badge + '</span>').join('');
    const honorsDetail = [
      rings.length ? '<li><a href="/svs/champions/">Fantasy titles</a>: ' + rings.join(', ') + '</li>' : '',
      seats.length ? '<li><a href="/svs/seat-of-shame/">Seat of Shame</a>: ' + seats.join(', ') + '</li>' : '',
      pongTitles.length ? '<li><a href="/svs/thunderdome/">Thunderdome titles</a>: ' + pongTitles.join(', ') + '</li>' : ''
    ].join('');
    const stats = [
      ['Regular-season record', playable ? record(regular) : '—'],
      ['Win rate', percent(regular)],
      ['Championship bracket', total(playoffs) ? record(playoffs) : '—'],
      ['Points per game', playable ? points(p.pf / playable) : '—']
    ].map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>').join('');
    const avg = p.averageFinish;
    const finish = '<p class="owner-highlight"><strong>Average final place:</strong> ' + (avg
      ? avg.place.toFixed(2) + ' across ' + avg.count + ' completed ' + (avg.count === 1 ? 'season' : 'seasons')
      : 'No completed seasons on record') + '.</p>';
    const insight = best ? '<p class="owner-highlight"><strong>High-water mark:</strong> ' + points(best.pf) + ' vs. <a href="#' + slug(best.opp) + '">' + safe(best.opp) + '</a> in Week ' + best.week + ', ' + linkYear(best.year, current) + '.</p>' : '';
    const rival = mostPlayed ? '<li>Most-played regular-season opponent: <a href="#' + slug(mostPlayed[0]) + '">' + safe(mostPlayed[0]) + '</a> (' + record(mostPlayed[1]) + ' in ' + total(mostPlayed[1]) + ').</li>' : '';
    const pongDetail = pong ? '<li><a href="/svs/thunderdome/">' + pong.year + ' Thunderdome</a>: ' + safe(pong.team) + ', seed ' + safe(pong.seed) + ', ' + record(pong.record) + ' as a team.</li>' : '';
    const rows = [...seasons].reverse().map(s => '<tr><td>' + linkYear(s.year, current) + '</td><td>' + record(s.regular) + '</td><td>' + (s.finish ?? (s.year === current ? 'In progress' : '—')) + '</td></tr>').join('');
    const activeYear = active ? 'Member' : 'Alumni';
    const yrs = yearsText(seasons.map(s => s.year));
    const older = rings.includes(2012) ? ' · plus 2012 ESPN title' : '';
    return '<article class="card owner-card" id="' + id + '"><header class="owner-head"><div><h2><a href="#' + id + '">' + n + '</a></h2><p class="muted">' + seasons.length + ' archived seasons · ' + yrs + older + '</p></div><span class="owner-status">' + activeYear + '</span></header>'
      + (honorRow ? '<div class="owner-badges">' + honorRow + '</div>' : '') + '<dl class="owner-stats">' + stats + '</dl>' + finish + insight
      + renderTeamNames(p.teamNames)
      + '<details><summary>Career details &amp; season log <span aria-hidden="true">↗</span></summary><div class="owner-details"><ul>'
      + honorsDetail + '<li>' + weekly + ' weekly high ' + (weekly === 1 ? 'score' : 'scores') + ' in the regular-season archive.</li>'
      + (finals.length ? '<li>Yahoo-era title games: ' + finals.join(', ') + '.</li>' : '') + rival + pongDetail
      + '</ul><div class="table"><table><thead><tr><th scope="col">Season</th><th scope="col">Regular season</th><th scope="col">Final place</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></details></article>';
  }
  const input = document.getElementById('owner-search'), status = document.getElementById('owner-filter'), match = document.getElementById('owner-count'), coverage = document.getElementById('owner-coverage');
  function json(url) { return fetch(url).then(r => { if (!r.ok) throw Error(url); return r.json(); }); }
  const lineup = document.getElementById('owner-lineup');
  let history;
  const showFailure = error => {
    match.textContent = 'The archive didn’t load. Try refreshing the page.';
    console.error(error);
  };
  // The lineup needs only the season rosters, not the separate trophy or pong files.
  // Keep the chart useful even if either of those requests fails.
  try {
    history = window.SVSHistory.build(window);
    if (lineup) {
      const owners = new Map();
      const active = new Set(history.seasons.at(-1).owners);
      for (const season of history.seasons) {
        for (const name of season.owners) {
          if (!owners.has(name)) owners.set(name, { name, active: active.has(name), seasons: [] });
          owners.get(name).seasons.push({ year: season.year });
        }
      }
      const years = history.seasons.map(s => s.year).filter(y => y >= 2013).sort((a, b) => a - b);
      lineup.innerHTML = renderLineup([...owners.values()], years);
    }
  } catch (error) {
    showFailure(error);
    if (lineup) lineup.textContent = 'The lineup didn’t load. Try refreshing the page.';
    return;
  }
  function jumpSection() {
    // A deep link can be resolved before asynchronously loaded bios expand the page.
    // Re-align the named section after the cards render.
    const id = location.hash.slice(1);
    if (['owner-directory', 'owner-scope', 'owner-timeline'].includes(id)) {
      document.getElementById(id)?.scrollIntoView({ block: 'start' });
    }
  }
  Promise.all([json('/svs/seat-of-shame/inscriptions.json'), json('/svs/thunderdome/2026.json')]).then(([inscriptions, pong]) => {
    const d = build(history, inscriptions, pong, window);
    root.innerHTML = d.owners.map(p => render(p, d.year)).join('');
    coverage.textContent = 'Fantasy records cover 2013–' + d.year + ' (through Week ' + d.weeks + ' for ' + d.year + '). Founding badges mark the inaugural 2013 Yahoo roster. The 2012 ESPN title counts, but 2012 games and roster aren’t archived.';
    const cards = new Map([...root.children].map(x => [x.id, x]));
    const filter = () => {
      const query = input.value.trim().toLowerCase();
      let shown = 0;
      for (const p of d.owners) {
        const selected = (status.value === 'all' || (status.value === 'current' ? p.active : !p.active)) && (!query || p.name.toLowerCase().includes(query));
        cards.get(slug(p.name)).hidden = !selected;
        if (selected) shown++;
      }
      match.textContent = shown ? shown + ' of ' + d.owners.length + ' owners' : 'No owners match that search.';
    };
    const jump = () => {
      const card = cards.get(location.hash.slice(1));
      if (!card) { jumpSection(); return; }
      if (card.hidden) { input.value = ''; status.value = 'all'; filter(); }
      card.scrollIntoView({ block: 'start' });
    };
    input.disabled = status.disabled = false;
    input.addEventListener('input', filter);
    status.addEventListener('change', filter);
    window.addEventListener('hashchange', jump);
    filter(); jump();
  }).catch(error => {
    showFailure(error);
    jumpSection();
  });
})();
