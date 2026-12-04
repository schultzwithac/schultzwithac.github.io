(()=>{"use strict";
const $=id=>document.getElementById(id),medianEl=$("career-median"),allEl=$("career-allplay");if(!medianEl||!allEl)return;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const table=(h,rows)=>'<div class="table"><table><thead><tr>'+h.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const rec=()=>[0,0,0],add=(r,x,y)=>r[x>y?0:x<y?1:2]++,sum=r=>r.reduce((a,b)=>a+b,0),equiv=r=>r[0]+r[2]/2,rate=r=>equiv(r)/sum(r),pct=r=>(100*rate(r)).toFixed(1)+"%",fmt=r=>r[0]+"–"+r[1]+(r[2]?"–"+r[2]:""),combine=(a,b)=>a.map((x,i)=>x+b[i]),signed=x=>(x>0?"+":"")+x.toFixed(2);
try{
const {seasons}=window.SVSHistory.build(window),stats=new Map();
for(const s of seasons){
if(new Set(s.owners).size!==s.owners.length)throw Error("Duplicate owner in "+s.year);
for(let w=1;w<=s.regularWeeks;w++){
const entries=s.games.filter(g=>g.phase==="regular"&&g.week===w).flatMap(g=>[[g.a,g.x,g.y],[g.b,g.y,g.x]]);
if(entries.length!==s.owners.length||new Set(entries.map(r=>r[0])).size!==s.owners.length||entries.some(r=>!s.owners.includes(r[0])||!Number.isFinite(r[1])||!Number.isFinite(r[2])))throw Error("Incomplete weekly scores: "+s.year+" W"+w);
const scores=entries.map(r=>r[1]).sort((a,b)=>a-b),m=Math.floor(scores.length/2),med=scores.length%2?scores[m]:(scores[m-1]+scores[m])/2;
for(const [name,x,y] of entries){
if(!stats.has(name))stats.set(name,{name,years:new Set(),weeks:0,h:rec(),m:rec(),all:rec(),expected:0});
const t=stats.get(name);t.years.add(s.year);t.weeks++;add(t.h,x,y);add(t.m,x,med);
const week=rec();for(const [other,z] of entries)if(other!==name)add(week,x,z);
t.all=combine(t.all,week);t.expected+=equiv(week)/(entries.length-1);
}
}}
const rows=[...stats.values()].map(t=>({...t,combined:combine(t.h,t.m)}));
const tie=(a,b)=>b.weeks-a.weeks||a.name.localeCompare(b.name);
const actual=[...rows].sort((a,b)=>rate(b.h)-rate(a.h)||tie(a,b));
const rank=(a,b,key,mode)=>mode==="wins"?b[key][0]-a[key][0]||rate(b[key])-rate(a[key])||tie(a,b):rate(b[key])-rate(a[key])||tie(a,b);
const medianSort=$("career-median-sort"),allSort=$("career-allplay-sort");
function renderMedian(){const list=[...rows].sort((a,b)=>rank(a,b,"combined",medianSort.value));medianEl.innerHTML=table(["Rank","Owner","Seasons","Weeks","Actual H2H","vs. median","Combined W–L–T","Win %","Actual win %"],list.map((t,i)=>[i+1,t.name,t.years.size,t.weeks,fmt(t.h),fmt(t.m),fmt(t.combined),pct(t.combined),pct(t.h)]))}
function renderAll(){const list=[...rows].sort((a,b)=>rank(a,b,"all",allSort.value));allEl.innerHTML=table(["Rank","Owner","Seasons","Weeks","All-play W–L–T","Win %","Expected H2H wins","Actual H2H wins*","Schedule luck"],list.map((t,i)=>[i+1,t.name,t.years.size,t.weeks,fmt(t.all),pct(t.all),t.expected.toFixed(2),equiv(t.h),signed(equiv(t.h)-t.expected)]))}
medianSort.onchange=renderMedian;allSort.onchange=renderAll;renderMedian();renderAll();
}catch(e){medianEl.textContent=allEl.textContent="Career rankings unavailable: "+e.message;console.error(e)}
})();