(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const mode = byId("scenario-mode");
  if (!mode) return;
  const { names, wins, scores, schedule } = window.SVS;
  const games = schedule[scores.length];
  if (!games || schedule.length !== scores.length + 1) {
    mode.value = "scores";
    mode.disabled = true;
    byId("winner-mode").hidden = true;
    byId("score-mode").hidden = false;
    return;
  }
  const pf = names.map((_, i) => scores.reduce((total, row) => total + Math.round(row[i] * 100), 0));
  const selects = games.map(([a,b], i) => {
    const card = document.createElement("div");
    card.className = "card winner-game";
    const label = document.createElement("label");
    label.htmlFor = "winner-game-" + i;
    label.textContent = names[a] + " vs. " + names[b];
    const select = document.createElement("select");
    select.id = label.htmlFor;
    ["Not picked", names[a] + " wins", names[b] + " wins", "Tie"].forEach((s,k) => select.add(new Option(s, String(k))));
    card.append(label, select);
    byId("winner-games").append(card);
    return select;
  });

  function outlook() {
    const selected = selects.map(el => Number(el.value));
    const report = names.map(() => ({ min: 13, max: 0, possible: 0, guaranteed: 0 }));
    let branches = 0;
    function evaluate(records, ahead) {
      branches++;
      records.forEach((record, i) => {
        let above = 0, contested = 0;
        records.forEach((r,j) => {
          if (j === i) return;
          if (r > record || (r === record && ahead[j] === i)) above++;
          else if (r === record && ahead[i] !== j) contested++;
        });
        const best = above + 1, worst = best + contested, item = report[i];
        item.min = Math.min(item.min, best);
        item.max = Math.max(item.max, worst);
        item.possible += Number(best <= 6);
        item.guaranteed += Number(worst <= 6);
      });
    }
    function visit(k, records, ahead) {
      if (k === games.length) { evaluate(records, ahead); return; }
      const [a,b] = games[k];
      for (const result of selected[k] ? [selected[k]] : [1,2,3]) {
        const r = records.slice(), known = ahead.slice();
        r[a] += result === 1 ? 2 : result === 3 ? 1 : 0;
        r[b] += result === 2 ? 2 : result === 3 ? 1 : 0;
        // A winner already even or ahead in season points must finish ahead of their opponent.
        if ((result === 1 && pf[a] >= pf[b]) || (result === 3 && pf[a] > pf[b])) known[a] = b;
        if ((result === 2 && pf[b] >= pf[a]) || (result === 3 && pf[b] > pf[a])) known[b] = a;
        visit(k + 1, r, known);
      }
    }
    visit(0, wins.map(w => w * 2), []);
    const n = selected.filter(Boolean).length;
    byId("winner-summary").textContent = n + " of " + games.length + " games picked. " +
      (n === games.length ? "Enter exact scores to resolve any remaining points tiebreakers." : "Outlook includes every result in the unpicked games.");
    const table = document.createElement("table");
    table.innerHTML = '<thead><tr><th scope="col">Owner</th><th scope="col">Seed range</th><th scope="col">Outlook</th></tr></thead>';
    const body = table.createTBody();
    report.forEach(({min,max,possible,guaranteed},i) => {
      const row = body.insertRow();
      [names[i], min === max ? String(min) : min + "–" + max,
        guaranteed === branches ? (max <= 2 ? "Bye" : "In") :
          possible === 0 ? "Out" : n === games.length ? "Points decide" : "Still in play"
      ].forEach(value => { row.insertCell().textContent = value; });
    });
    byId("winner-results").replaceChildren(table);
  }
  mode.addEventListener("change", () => {
    byId("winner-mode").hidden = mode.value !== "picks";
    byId("score-mode").hidden = mode.value !== "scores";
  });
  selects.forEach(el => el.addEventListener("change", outlook));
  byId("clear-picks").addEventListener("click", () => { selects.forEach(el => { el.value = "0"; }); outlook(); });
  outlook();
})();
