(()=>{"use strict";
const el=document.getElementById("median-standings");if(!el)return;
const season=Number(el.dataset.season);
const fail=message=>{el.textContent=message;const power=document.getElementById("alternate-power");if(power)power.textContent=message;};
const pathMatch=location.pathname.match(/\/alternate\/(\d{4})(?:\/|$)/);
if(!Number.isInteger(season)||!pathMatch||Number(pathMatch[1])!==season){fail("Season selection mismatch. Rankings not displayed.");return}
const historical=season!==2026,d=historical?window["SVS"+season]:window.SVS;
if(!d||(historical?d.season!==season:d.season!==season)){fail("Correct season data unavailable. Rankings not displayed.");return}
const owners=historical?d.owners.slice(1):d.names;
const weeks=historical?Array.from({length:d.regularWeeks},(_,i)=>{const scores=Array(owners.length).fill(null),opponents=Array(owners.length).fill(null);for(const [w,a,x,b,y] of d.rows){if(w!==i+1)continue;if(scores[a-1]!==null||scores[b-1]!==null)throw Error("Duplicate team in week");scores[a-1]=x;scores[b-1]=y;opponents[a-1]=b-1;opponents[b-1]=a-1}return{scores,opponents}}):d.scores.map((r,i)=>{const opponents=Array(owners.length).fill(null);for(const [a,b] of d.schedule[i]){opponents[a]=b;opponents[b]=a}return{scores:r.map(x=>Math.round(x*100)),opponents}});
if(weeks.some(w=>w.scores.some(x=>!Number.isFinite(x))||w.opponents.some(x=>!Number.isInteger(x)))){fail("Incomplete weekly coverage; rankings are unavailable.");return}
const medians=weeks.map(w=>{const s=[...w.scores].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2});
const score=(a,b)=>a>b?0:a<b?1:2,record=()=>[0,0,0],fmt=r=>r[0]+"–"+r[1]+(r[2]?"–"+r[2]:""),pct=r=>r[0]+r[2]/2;
const stats=owners.map((name,i)=>{const h=record(),m=record(),combined=record(),sweeps=[0,0,0],weekly=[];let pf=0,all=0;weeks.forEach((w,k)=>{const p=w.scores[i],a=score(p,w.scores[w.opponents[i]]),b=score(p,medians[k]);h[a]++;m[b]++;combined[a]++;combined[b]++;pf+=p;all+=w.scores.filter(x=>x<p).length;if(a!==2&&b!==2)sweeps[a+b]++;weekly.push({week:k+1,p,opponent:owners[w.opponents[i]],opponentPoints:w.scores[w.opponents[i]],median:medians[k],a,b})});return{name,h,m,combined,sweeps,pf,all,weekly,i}});
const tie=(a,b)=>b.pf-a.pf||weeks.slice().reverse().reduce((diff,w)=>diff||w.scores[b.i]-w.scores[a.i],0)||a.i-b.i;
const actual=[...stats].sort((a,b)=>pct(b.h)-pct(a.h)||tie(a,b)),alt=[...stats].sort((a,b)=>pct(b.combined)-pct(a.combined)||tie(a,b));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const table=(headers,rows)=>'<div class="table"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const arrow=n=>n>0?'<span class="good">↑ '+n+'</span>':n<0?'<span class="bad">↓ '+(-n)+'</span>':'—';
const formatPts=x=>(x/100).toFixed(x%1?3:2);
el.innerHTML='<p class="muted">Data: '+season+' · '+owners.length+' teams · '+weeks.length+' completed regular-season weeks</p>'+table(["Rank","Owner","Actual H2H","vs. Median","Combined","Move","2–0 weeks","1–1 weeks","0–2 weeks","PF","All-play wins"],alt.map((s,k)=>[k+1,esc(s.name),fmt(s.h),fmt(s.m),'<strong>'+fmt(s.combined)+'</strong>',arrow(actual.indexOf(s)-k),...s.sweeps,formatPts(s.pf),s.all]))+'<h3 style="margin-top:1.5em">Weekly breakdown</h3><label>Owner <select id="median-owner">'+alt.map(s=>'<option value="'+s.i+'">'+esc(s.name)+'</option>').join('')+'</select></label><div id="median-detail" style="margin-top:12px"></div>';
const power=document.getElementById("alternate-power");if(power){const opponents=weeks.length*(owners.length-1);const ranked=stats.map(s=>({...s,allTies:weeks.reduce((t,w)=>t+w.scores.filter(x=>x===w.scores[s.i]).length-1,0)})).sort((a,b)=>(b.all+b.allTies/2)-(a.all+a.allTies/2)||tie(a,b));power.innerHTML=table(["Rank","Owner","All-play W–L–T","Win %","Expected wins","Actual wins","Schedule luck"],ranked.map((s,k)=>{const expected=(s.all+s.allTies/2)/(owners.length-1),luck=pct(s.h)-expected;return[k+1,esc(s.name),fmt([s.all,opponents-s.all-s.allTies,s.allTies]),((s.all+s.allTies/2)/opponents*100).toFixed(1)+"%",expected.toFixed(2),pct(s.h),'<span class="'+(luck>=0?'good':'bad')+'">'+(luck>=0?'+':'')+luck.toFixed(2)+'</span>']}))}
const sel=document.getElementById("median-owner");sel.value=String(owners.includes("Ang")?owners.indexOf("Ang"):alt[0].i);
function render(){const s=stats[+sel.value];document.getElementById("median-detail").innerHTML=table(["Week","Points","Opponent","Opponent points","League median","H2H","Median","Combined"],s.weekly.map(w=>{const r=record();r[w.a]++;r[w.b]++;return[w.week,formatPts(w.p),esc(w.opponent),formatPts(w.opponentPoints),formatPts(w.median),["W","L","T"][w.a],["W","L","T"][w.b],fmt(r)]}))}sel.onchange=render;render();
// Replay completed postseason scores, never projections.
const bracket=document.getElementById("median-playoff-bracket");
if(bracket){
  if(season!==2026||weeks.length!==d.regularWeeks||alt.length<6){bracket.textContent="The alternate bracket will be available when the regular season is complete.";}
  else{
    const seeded=alt.slice(0,6).map((s,i)=>({...s,seed:i+1}));
    const scores=new Map();
    const put=(w,name,p)=>{if(!Number.isInteger(w)||!owners.includes(name)||!Number.isInteger(p))return;const key=w+"|"+name;if(scores.has(key)&&scores.get(key)!==p)scores.set(key,null);else scores.set(key,p)};
    for(const g of d.postseason?.games??[]){put(g.week,g.a,g.x);put(g.week,g.b,g.y)}
    for(const b of d.postseason?.byeScores??[]){put(b.week,b.owner,b.points)}
    const points=(w,s)=>s?scores.get(w+"|"+s.name):undefined;
    const tiebreak=(a,b)=>{const games=weeks.filter(w=>w.opponents[a.i]===b.i);const wins=games.reduce((n,w)=>n+(w.scores[a.i]>w.scores[b.i]?1:w.scores[a.i]===w.scores[b.i]?.5:0),0);return wins>games.length/2?a:wins<games.length/2?b:a.seed<b.seed?a:b};
    const play=(w,a,b)=>{const x=points(w,a),y=points(w,b);if(!a||!b||!Number.isInteger(x)||!Number.isInteger(y))return{a,b,x,y,winner:null};return{a,b,x,y,winner:x>y?a:x<y?b:tiebreak(a,b)}};
    const q1=play(d.regularWeeks+1,seeded[3],seeded[4]),q2=play(d.regularWeeks+1,seeded[2],seeded[5]);
    const s1=play(d.regularWeeks+2,seeded[0],q1.winner),s2=play(d.regularWeeks+2,seeded[1],q2.winner);
    const final=play(d.regularWeeks+3,s1.winner,s2.winner);
    const ownerLabel=s=>s?"No. "+s.seed+" "+esc(s.name):"TBD";
    const label=(s,p)=>ownerLabel(s)+(Number.isInteger(p)?" · "+formatPts(p):"");
    const card=(m,n)=>'<article class="card"><h4>'+n+'</h4><p>'+label(m.a,m.x)+'<br>'+label(m.b,m.y)+'</p><p>'+(m.winner?'<strong class="good">'+esc(m.winner.name)+' wins'+(m.x===m.y?' (tiebreak)':'')+'</strong>':'<span class="muted">Pending verified scores</span>')+'</p></article>';
    const champion=final.winner?'<p><strong class="good">Hypothetical champion: '+esc(final.winner.name)+'</strong></p>':'';
    bracket.innerHTML='<p><strong>First-round byes:</strong> '+ownerLabel(seeded[0])+' and '+ownerLabel(seeded[1])+'.</p><h3>Quarterfinals · Week 15</h3><div class="grid">'+card(q1,"4 vs. 5")+card(q2,"3 vs. 6")+'</div><h3>Semifinals · Week 16</h3><div class="grid">'+card(s1,"1 vs. 4/5 winner")+card(s2,"2 vs. 3/6 winner")+'</div><h3>Championship · Week 17</h3><div class="grid">'+card(final,"Semifinal winners")+'</div>'+champion;
  }
}
})();