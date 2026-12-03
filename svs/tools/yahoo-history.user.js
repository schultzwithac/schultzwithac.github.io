// ==UserScript==
// @name         SvS Yahoo History Exporter
// @namespace    https://schultzwithac.com/svs/
// @version      0.3.0
// @description  Export one authenticated Yahoo league season as a local JSON file.
// @match        https://football.fantasysports.yahoo.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
(function(){
'use strict';
if(document.getElementById('svs-export-history'))return;
const origin=location.origin;
const match=location.pathname.match(/^\/(?:([0-9]{4})\/)?f1\/(\d+)(?:\/|$)/);
if(!match)return;
const button=document.createElement('button');
button.id='svs-export-history';button.textContent='SvS • Export season';
Object.assign(button.style,{position:'fixed',bottom:'18px',right:'18px',zIndex:'2147483647',padding:'12px 16px',background:'#f6c75b',color:'#111b26',border:'1px solid #927121',borderRadius:'8px',font:'bold 14px system-ui',cursor:'pointer',boxShadow:'0 3px 16px #0006'});
document.body.append(button);
const redact=s=>s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email redacted]');
function snapshot(doc,url){
 const main=doc.querySelector('main,[role="main"],#bd,#content')||doc.body;
 if(!main)throw new Error('No page content');
 const root=main.cloneNode(true);
 root.querySelectorAll('script,style,noscript,iframe,svg,input,textarea,select,button,nav,header,footer,[hidden]').forEach(n=>n.remove());
 const clean=s=>redact((s||'').replace(/\s+/g,' ').trim());
 const tables=Array.from(root.querySelectorAll('table')).map(t=>Array.from(t.rows).map(r=>Array.from(r.cells).map(c=>clean(c.textContent))));
 const links=Array.from(root.querySelectorAll('a[href]')).flatMap(a=>{try{const u=new URL(a.getAttribute('href'),url);if(u.origin!==origin||!/^\/(?:\d{4}\/)?f1\/\d+(?:\/|$)/.test(u.pathname))return [];return [{text:clean(a.textContent),path:u.pathname}]}catch{return []}});
 const lines=[];
 const walk=n=>{if(n.nodeType===3){lines.push(n.nodeValue);return}if(n.nodeType!==1)return;const block=/^(DIV|P|LI|TR|TD|TH|H[1-6]|SECTION|ARTICLE|BR|DT|DD)$/.test(n.tagName);if(block)lines.push('\n');for(const c of n.childNodes)walk(c);if(block)lines.push('\n')};
 walk(root);
 const content=redact(lines.join('').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'));
 return {title:doc.title,text:content,tables,links};
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function save(data){
 const json=JSON.stringify(data,null,2);
 const filename='svs-yahoo-'+data.season+'-'+data.leagueId+'.json';
 const previous=document.getElementById('svs-export-result');if(previous)previous.remove();
 const panel=document.createElement('section');panel.id='svs-export-result';Object.assign(panel.style,{position:'fixed',bottom:'65px',right:'18px',width:'min(420px,calc(100vw - 36px))',zIndex:'2147483647',padding:'18px',background:'#142334',color:'#fff',border:'2px solid #f6c75b',borderRadius:'10px',font:'14px/1.5 system-ui',boxShadow:'0 3px 16px #0009'});
 const heading=document.createElement('strong');heading.textContent='Export ready: '+(data.games?.length||0)+' matchups, '+data.pages.length+' page captures';panel.append(heading);
 const info=document.createElement('p');info.textContent=filename+' · '+Math.round(json.length/1024)+' KB. Click Save JSON below. If your browser blocks downloads, use Copy JSON and save the text in Notepad. Review before sharing.';panel.append(info);
 const href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
 const link=document.createElement('a');link.href=href;link.download=filename;link.textContent='Save JSON';Object.assign(link.style,{display:'inline-block',background:'#f6c75b',color:'#111b26',padding:'10px',borderRadius:'6px',fontWeight:'bold',marginRight:'8px'});panel.append(link);
 const copy=document.createElement('button');copy.textContent='Copy JSON';copy.onclick=async()=>{try{await navigator.clipboard.writeText(json);copy.textContent='Copied!'}catch{const box=document.createElement('textarea');box.value=json;box.style.width='100%';box.rows=6;panel.append(box);box.focus();box.select();copy.textContent='Press Ctrl+C'}};panel.append(copy);
 const close=document.createElement('button');close.textContent='Close';close.style.marginLeft='8px';close.onclick=()=>{URL.revokeObjectURL(href);panel.remove()};panel.append(close);document.body.append(panel);
}
button.addEventListener('click',async()=>{
 if(button.disabled)return;
 const season=match[1]||prompt('Season year for this league page:',String(new Date().getFullYear()));
 if(!season||!/^\d{4}$/.test(season))return;
 const last=Number(prompt('Last week to export (include playoffs for completed seasons):',Number(season)<=2020?'16':'17'));
 if(!Number.isInteger(last)||last<1||last>18)return;
 const leagueId=match[2],base=origin+'/'+(match[1]?match[1]+'/':'')+'f1/'+leagueId;
 const detail=confirm('Include full player-level matchup detail? Cancel = compact team scores (recommended).');
 const data={schema:'svs-yahoo-capture-v2',season:Number(season),leagueId,exportedAt:new Date().toISOString(),pages:[],games:[],coverage:[]};
 button.disabled=true;
 let stopped=false;
 async function get(kind,url,extra={}){
  if(stopped)return null;
  let item={kind,url,...extra};
  try{
   const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(r.status===429){stopped=true;throw new Error('Yahoo rate limit; stopped')}
   if(!r.ok)throw new Error('HTTP '+r.status);
   const final=new URL(r.url);
   if(final.origin!==origin||!final.pathname.includes('/f1/'+leagueId))throw new Error('Unexpected redirect');
   const doc=new DOMParser().parseFromString(await r.text(),'text/html');
   const snap=snapshot(doc,r.url);
   if(snap.text.length<120||/^(sign in|login|error)$/i.test(snap.title.trim()))throw new Error('No usable page');
   return {...item,finalPath:final.pathname,...snap};
  }catch(e){data.pages.push({...item,error:String(e.message||e)});return null}
  finally{await delay(650)}
 }
 const teamId=path=>{const m=path.match(/\/f1\/\d+\/(\d+)\/?$/);return m?Number(m[1]):null};
 try{
  button.textContent='SvS • discovering teams';
  const standings=await get('standings',base+'?lhst=stand');
  if(!standings)throw new Error('Could not load standings');
  data.pages.push(standings);
  const standingTable=standings.tables.find(t=>t[0]?.includes('W-L-T')&&t[0]?.includes('PF'));
  if(!standingTable)throw new Error('Could not find standings table');
  const cleanName=x=>x.replace(/[\uE000-\uF8FF]/g,'').trim();
  const ids=new Map();
  for(const r of standingTable.slice(1)){const n=cleanName(r[1]||'');const l=standings.links.find(l=>cleanName(l.text)===n&&teamId(l.path)!==null);if(l)ids.set(teamId(l.path),n)}
  if(ids.size!==standingTable.length-1||ids.size<2)throw new Error('Could not identify all teams: '+ids.size+' of '+(standingTable.length-1));
  data.teams=Array.from(ids,([id,name])=>({id,name}));
  for(const [kind,suffix] of [['managers','/teams'],['recordbook','/recordbook'],['rosters','/starters'],['settings','/settings'],['draft','/draftresults']]){
   button.textContent='SvS • '+kind;
   const page=await get(kind,base+suffix);if(page)data.pages.push(page);
  }
  for(let week=1;week<=last&&!stopped;week++){
   const seen=new Set(),attempted=new Set(),pairs=new Set(),unresolved=[];
   for(const id of ids.keys()){
    if(stopped)break;
    if(seen.has(id))continue;
    attempted.add(id);button.textContent='SvS • Week '+week+'/'+last+' · '+seen.size+'/'+ids.size+' teams';
    const u=new URL(base+'/matchup');u.searchParams.set('week',String(week));u.searchParams.set('module','matchup');u.searchParams.set('mid1',String(id));
    const active=new URL(location.href);for(const k of ['pspid','activity'])if(active.searchParams.has(k))u.searchParams.set(k,active.searchParams.get(k));
    const page=await get('matchup',u.href,{week,requestedTeamId:id});
    if(!page){unresolved.push({id,reason:'Fetch failed'});continue}
    if(detail)data.pages.push(page);
    const scoreRow=page.tables.flat().find(r=>r.length===3&&r[1]==='Points'&&r[0]!==''&&r[2]!==''&&Number.isFinite(Number(r[0]))&&Number.isFinite(Number(r[2])));
    const projRow=page.tables.flat().find(r=>r.length===3&&r[1]==='Orig Proj');
    const header=page.text.split('Viewing Info for League:').pop().split('\n').slice(1,18);
    const record=/^\d+-\d+-\d+(?:\s*\|.*)?$/;
    const ri=header.map((x,i)=>record.test(x)?i:-1).filter(i=>i>=2);
    const pi=header.indexOf('Points');
    const a=ri.length>=2?header[ri[0]-2]:null,b=ri.length>=2?header[ri[1]-2]:null;
    const aId=Array.from(ids).find(([,n])=>n===a)?.[0],bId=Array.from(ids).find(([,n])=>n===b)?.[0];
    const result=header.includes('Winner')&&header.includes('Loser')?'final':header.includes('Tie')||header.includes('Tied')?'tie':'unknown';
    if(!scoreRow||pi<0||!aId||!bId||aId===bId||![aId,bId].includes(id)){
     unresolved.push({id,reason:'No recognizable matchup (possible bye or format change)',header});
     if(!detail)data.pages.push({kind:'unparsed-matchup',week,requestedTeamId:id,header,scoreRow:scoreRow||null});
     continue;
    }
    const key=[aId,bId].sort((x,y)=>x-y).join(':');
    if(!pairs.has(key)){
     pairs.add(key);
     data.games.push({week,teamA:{id:aId,name:a,manager:header[ri[0]-1],points:Number(scoreRow[0]),projection:projRow?Number(projRow[0]):null},teamB:{id:bId,name:b,manager:header[ri[1]-1],points:Number(scoreRow[2]),projection:projRow?Number(projRow[2]):null},result,source:u.pathname+u.search});
    }
    seen.add(aId);seen.add(bId);
   }
   data.coverage.push({week,matchups:pairs.size,teamsCovered:seen.size,teamCount:ids.size,unresolved:unresolved.filter(x=>!seen.has(x.id))});
  }
  save(data);button.textContent='SvS • Export ready';
 }catch(e){alert('Export stopped: '+e.message);if(data.pages.length||data.games.length)save(data)}
 finally{button.disabled=false;setTimeout(()=>button.textContent='SvS • Export season',3000)}
});
})();