// ==UserScript==
// @name         SvS Yahoo History Exporter
// @namespace    https://schultzwithac.com/svs/
// @version      0.4.2
// @description  Export one authenticated Yahoo league season as a local JSON file.
// @match        https://football.fantasysports.yahoo.com/*
// @grant        GM_download
// @run-at       document-idle
// ==/UserScript==
(function(){
'use strict';
if(document.getElementById('svs-export-history'))return;
const origin=location.origin;
const match=location.pathname.match(/^\/(?:([0-9]{4})\/)?f1\/(\d+)(?:\/|$)/);
if(!match)return;
const button=document.createElement('button');
button.id='svs-export-history';button.textContent='SvS • Export season (0.4.2)';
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
 const tableLinks=Array.from(root.querySelectorAll('table')).map(t=>Array.from(t.rows).map(r=>Array.from(r.cells).map(c=>Array.from(c.querySelectorAll('a[href]')).flatMap(a=>{try{const u=new URL(a.getAttribute('href'),url);return u.origin===origin?[{text:clean(a.textContent),path:u.pathname}]:[]}catch{return []}}))));
 return {title:doc.title,text:content,tables,links,tableLinks};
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
 const link=document.createElement('button');link.type='button';link.textContent='Save JSON';Object.assign(link.style,{display:'inline-block',background:'#f6c75b',color:'#111b26',padding:'10px',borderRadius:'6px',fontWeight:'bold',marginRight:'8px'});panel.append(link);
 const status=document.createElement('p');status.setAttribute('aria-live','polite');panel.append(status);
 link.onclick=async()=>{try{
  if(typeof window.showSaveFilePicker==='function'){
   const handle=await window.showSaveFilePicker({suggestedName:filename,types:[{description:'JSON file',accept:{'application/json':['.json']}}]});
   const writable=await handle.createWritable();await writable.write(json);await writable.close();status.textContent='File saved.';return;
  }
 }catch(e){if(e.name==='AbortError'){status.textContent='Save cancelled.';return}}
 try{if(typeof GM_download==='function'){GM_download({url:href,name:filename,saveAs:true,onload:()=>status.textContent='Download completed.',onerror:e=>{status.textContent='Download failed. Use Copy JSON instead. '+(e?.error||'')}});return}}catch(e){}
 const anchor=document.createElement('a');anchor.href=href;anchor.download=filename;panel.append(anchor);anchor.click();anchor.remove();status.textContent='Download requested; check Ctrl+J, or use Copy JSON.';
 };
 const copy=document.createElement('button');copy.textContent='Copy JSON';copy.onclick=async()=>{try{await navigator.clipboard.writeText(json);copy.textContent='Copied!'}catch{const box=document.createElement('textarea');box.value=json;box.style.width='100%';box.rows=6;panel.append(box);box.focus();box.select();copy.textContent='Press Ctrl+C'}};panel.append(copy);
 const close=document.createElement('button');close.textContent='Close';close.style.marginLeft='8px';close.onclick=()=>{URL.revokeObjectURL(href);panel.remove()};panel.append(close);document.body.append(panel);
}
button.addEventListener('click',async()=>{
 if(button.disabled)return;
 const season=match[1]||prompt('Season year for this league page:',String(new Date().getFullYear()));
 if(!season||!/^\d{4}$/.test(season))return;
 const last=Number(prompt('Last week to export (include playoffs for completed seasons):',Number(season)<=2020?'16':'17'));
 const first=Number(prompt('First week to export (use 1 for a new season; resume from the first incomplete week):','1'));
 if(!Number.isInteger(first)||first<1||first>last)return;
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
   if([403,429,999].includes(r.status)){stopped=true;data.stopReason='Yahoo denied access (HTTP '+r.status+'); export stopped. Do not retry until normal access returns.';throw new Error(data.stopReason)}
   if(!r.ok)throw new Error('HTTP '+r.status);
   const final=new URL(r.url);
   if(final.origin!==origin||!final.pathname.includes('/f1/'+leagueId))throw new Error('Unexpected redirect');
   const doc=new DOMParser().parseFromString(await r.text(),'text/html');
   const snap=snapshot(doc,r.url);
   if(snap.text.length<120||/^(sign in|login|error)$/i.test(snap.title.trim()))throw new Error('No usable page');
   return {...item,finalPath:final.pathname,...snap};
  }catch(e){data.pages.push({...item,error:String(e.message||e)});return null}
  finally{if(!stopped)await delay(2000)}
 }
 const teamId=path=>{const m=path.match(/\/f1\/\d+\/(\d+)\/?$/);return m?Number(m[1]):null};
 try{
  button.textContent='SvS • discovering teams';
  const standings=await get('standings',base+'?lhst=stand');
  if(!standings)throw new Error('Could not load standings');
  data.pages.push(standings);
  const managers=await get('managers',base+'/teams');
  if(managers)data.pages.push(managers);
  const cleanName=x=>String(x??'').normalize('NFKC').replace(/[\uE000-\uF8FF\u200B-\u200D\uFEFF\uFE0E\uFE0F]/g,'').replace(/\s+/g,' ').trim();
  const norm=x=>cleanName(x).toLowerCase();
  const scopedId=path=>{const p=String(path).replace(/\/$/,'');const prefix=new URL(base).pathname+'/';if(!p.startsWith(prefix))return null;const tail=p.slice(prefix.length);return /^\d+$/.test(tail)?Number(tail):null};
  function discover(page,kind){
   if(!page)return null;
   for(let ti=0;ti<page.tables.length;ti++){
    const t=page.tables[ti];
    for(let hi=0;hi<Math.min(t.length,4);hi++){
     const h=t[hi].map(norm);
     const col=h.findIndex(x=>x==='team'||x==='team name');
     const recordCol=h.findIndex(x=>/^(w\s*[-–]\s*l(?:\s*[-–]\s*t)?|record)$/.test(x));
     const managerCol=h.findIndex(x=>x==='manager'||x==='manager name');
     if(col<0||(kind==='standings'?recordCol<0:managerCol<0))continue;
     const candidates=t.slice(hi+1).map((r,k)=>({r,k:k+hi+1})).filter(({r})=>cleanName(r[col])&&(kind==='standings'?/\d+\s*[-–]\s*\d+/.test(r[recordCol]||''):cleanName(r[managerCol])));
     const found=[],unmatched=[];
     for(const {r,k} of candidates){
      const n=cleanName(r[col]);
      const local=(page.tableLinks?.[ti]?.[k]?.[col]||[]).map(l=>scopedId(l.path)).filter(x=>x!==null);
      const global=page.links.filter(l=>norm(l.text)===norm(n)).map(l=>scopedId(l.path)).filter(x=>x!==null);
      const possible=[...new Set(local.length?local:global)];
      if(possible.length===1)found.push({id:possible[0],name:n,manager:managerCol>=0?cleanName(r[managerCol]):null});
      else unmatched.push({name:n,possible});
     }
     return {kind,expected:candidates.length,found,unmatched};
    }
   }
   return null;
  }
  const st=discover(standings,'standings'),mt=discover(managers,'managers');
  data.discovery={standings:st,managers:mt};
  const ids=new Map(),aliases=new Map(),managerNames=new Map();
  for(const source of [st,mt])for(const t of source?.found||[]){
   if(!ids.has(t.id))ids.set(t.id,t.name);
   if(!aliases.has(norm(t.name)))aliases.set(norm(t.name),new Set());
   aliases.get(norm(t.name)).add(t.id);
   if(t.manager)managerNames.set(t.id,t.manager);
  }
  const expected=st?.expected||mt?.expected||0;
  const conflict=st&&mt&&st.expected!==mt.expected;
  if(conflict||ids.size!==expected||expected<2){
   data.discovery.error='Could not confirm all teams: '+ids.size+' of '+(expected||'unknown')+(conflict?' (standings and managers counts disagree)':'');
   throw new Error(data.discovery.error+' — save the diagnostic JSON to share');
  }
  const resolveName=n=>{const a=aliases.get(norm(n));return a?.size===1?[...a][0]:null};
  data.teams=Array.from(ids,([id,name])=>({id,name,manager:managerNames.get(id)||null}));
  for(const [kind,suffix] of [['recordbook','/recordbook'],['rosters','/starters'],['settings','/settings'],['draft','/draftresults']]){
   button.textContent='SvS • '+kind;
   const page=await get(kind,base+suffix);if(page)data.pages.push(page);
  }
  for(let week=first;week<=last&&!stopped;week++){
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
    const record=/^\d+\s*[-–]\s*\d+(?:\s*[-–]\s*\d+)?(?:\s*\|.*)?$/;
    const ri=header.map((x,i)=>record.test(x)?i:-1).filter(i=>i>=2);
    const pi=header.indexOf('Points');
    const a=ri.length>=2?header[ri[0]-2]:null,b=ri.length>=2?header[ri[1]-2]:null;
    const aId=resolveName(a),bId=resolveName(b);
    const result=header.includes('Winner')&&header.includes('Loser')?'final':header.includes('Tie')||header.includes('Tied')?'tie':'unknown';
    if(!scoreRow||pi<0||!aId||!bId||aId===bId||![aId,bId].includes(id)){
     unresolved.push({id,reason:'No recognizable matchup (possible bye or format change)',header});
     if(!detail)data.pages.push({kind:'unparsed-matchup',week,requestedTeamId:id,header,scoreRow:scoreRow||null,teamLinks:page.links.filter(l=>scopedId(l.path)!==null).slice(0,40)});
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
  save(data);button.textContent=stopped?'SvS • Export stopped':'SvS • Export ready';if(data.stopReason)alert(data.stopReason+' Partial JSON is available to save or copy.');
 }catch(e){alert('Export stopped: '+e.message);if(data.pages.length||data.games.length)save(data)}
 finally{button.disabled=false;setTimeout(()=>button.textContent='SvS • Export season (0.4.2)',3000)}
});
})();