(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const a = $("owner-a"), b = $("owner-b"), type = $("rivalry-type"), sort = $("rivalry-sort");
  const report = $("rivalry-report"), result = $("rivalry-result");
  const detail = $("rivalry"), sortControl = $("rivalry-sort-control"), help = $("rivalry-report-help");
  const esc = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
  const fmt = cents => (cents / 100).toFixed(2);
  const record = ({w,l,t}) => [w,l,t].join("–");
  const pct = ({w,t,n}) => n ? ((w + t/2) / n * 100).toFixed(1) + "%" : "—";
  const compareName = (x,y) => x.localeCompare(y);
  const table = (heads,rows) => '<div class="table"><table><thead><tr>' +
    heads.map(h => '<th scope="col">' + esc(h) + '</th>').join("") +
    '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div>';
  const cell = value => '<td>' + esc(value) + '</td>';

  try {
    const {games, seasons} = window.SVSHistory.build(window);
    const people = [...new Set(seasons.flatMap(s => s.owners))].sort(compareName);
    const option = name => '<option value="' + esc(name) + '">' + esc(name) + '</option>';
    a.innerHTML = people.map(option).join("");
    a.value = people.includes("Ang") ? "Ang" : people[0];
    function populateOpponents(preferred) {
      const others = people.filter(name => name !== a.value);
      b.innerHTML = '<option value="all">All opponents</option>' + others.map(option).join("");
      b.value = others.includes(preferred) ? preferred : "all";
    }
    populateOpponents("all");

    const qualifies = g => type.value === "all" ||
      (type.value === "competitive" ? ["regular","title"].includes(g.phase) : type.value === g.phase);
    function orientedGames(owner) {
      return games.filter(g => qualifies(g) && (g.a === owner || g.b === owner))
        .map(g => ({...g, opponent:g.a === owner ? g.b : g.a,
          p:g.a === owner ? g.x : g.y, q:g.a === owner ? g.y : g.x}));
    }
    function tally(rows) {
      const w = rows.filter(g => g.p > g.q).length;
      const l = rows.filter(g => g.p < g.q).length;
      return {w,l,t:rows.length-w-l,n:rows.length};
    }
    function renderReport() {
      const byOpponent = new Map();
      for (const g of orientedGames(a.value)) {
        if (!byOpponent.has(g.opponent)) byOpponent.set(g.opponent,[]);
        byOpponent.get(g.opponent).push(g);
      }
      const rows = [...byOpponent].map(([name,matches]) => ({name,...tally(matches)}));
      // Compare exact win rates with integer cross-products; don't sort rounded percentages.
      const rateCompare = (x,y) => (2*y.w+y.t)*x.n - (2*x.w+x.t)*y.n;
      const tieBreak = (x,y) => y.n-x.n || compareName(x.name,y.name);
      rows.sort((x,y) => {
        switch (sort.value) {
          case "worst": return -rateCompare(x,y) || tieBreak(x,y);
          case "meetings": return y.n-x.n || rateCompare(x,y) || compareName(x.name,y.name);
          case "name": return compareName(x.name,y.name);
          default: return rateCompare(x,y) || tieBreak(x,y);
        }
      });
      report.innerHTML = rows.length
        ? table(["Opponent","W–L–T","Win %"], rows.map(r => {
            const color = 2*r.w+r.t > r.n ? "good" : 2*r.w+r.t < r.n ? "bad" : "";
            return '<tr><td><button type="button" data-opponent="' + esc(r.name) + '">' +
              esc(r.name) + ' <span aria-hidden="true">›</span></button></td>' +
              cell(record(r)) + '<td class="' + color + '">' + pct(r) + '</td></tr>';
          }))
        : '<p class="note">No recorded matchups for this owner in the selected game type.</p>';
    }
    function renderMatchup() {
      const owner = a.value, opponent = b.value;
      const rows = orientedGames(owner).filter(g => g.opponent === opponent)
        .sort((x,y) => y.year-x.year || y.week-x.week);
      const total = tally(rows);
      const typeText = type.options[type.selectedIndex].textContent;
      result.innerHTML = '<div class="card"><small>' + esc(typeText) + '</small>' +
        '<strong class="stat">' + record(total) + '</strong>' + esc(owner) + ' vs ' +
        esc(opponent) + (total.n ? ' · ' + pct(total) : '') + '</div><h3>Completed matchups</h3>' +
        (rows.length ? table(["Year","Week","Phase",owner,opponent,"Winner"],rows.map(g => {
          const winner = g.p > g.q ? owner : g.q > g.p ? opponent : g.advance
            ? "Tie · " + g.advance + " advanced" : "Tie";
          return '<tr>' + [g.year,g.week,g.round || window.SVSHistory.labels[g.phase],
            fmt(g.p),fmt(g.q),winner].map(cell).join("") + '</tr>';
        })) : '<p>No recorded matchups for this selection.</p>');
    }
    function renderView() {
      const all = b.value === "all";
      report.hidden = !all;
      detail.hidden = all;
      sortControl.hidden = !all;
      sort.disabled = !all;
      help.hidden = !all;
      if (all) renderReport();
      else renderMatchup();
    }
    a.addEventListener("change", () => { populateOpponents(b.value); renderView(); });
    b.addEventListener("change", renderView);
    type.addEventListener("change", renderView);
    sort.addEventListener("change", renderView);
    report.addEventListener("click", event => {
      const button = event.target.closest("button[data-opponent]");
      if (!button) return;
      b.value = button.dataset.opponent;
      renderView();
      $("matchup-history").focus({preventScroll:true});
      detail.scrollIntoView({block:"start"});
    });
    for (const control of [a,b,type,sort]) control.disabled = false;
    renderView();
  } catch (err) {
    console.error("Rivalry archive failed to load",err);
    report.hidden = false; detail.hidden = true;
    report.innerHTML = '<p class="note">The rivalry archive could not load. Try refreshing the page.</p>';
    result.innerHTML = "";
  }
})();
