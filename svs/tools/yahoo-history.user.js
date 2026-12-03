// ==UserScript==
// @name         SvS Yahoo History Exporter
// @namespace    https://schultzwithac.com/svs/
// @version      0.2.0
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
 const heading=document.createElement('strong');heading.textContent='Export ready: '+data.pages.length+' page captures';panel.append(heading);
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
 const items=Array.from({length:last},(_,i)=>{const u=new URL(base+'/matchup');u.searchParams.set('week',String(i+1));u.searchParams.set('module','matchup');u.searchParams.set('mid1','1');const active=new URL(location.href);for(const k of ['pspid','activity'])if(active.searchParams.has(k))u.searchParams.set(k,active.searchParams.get(k));return {kind:'matchups',week:i+1,url:u.href}});
 for(const [kind,suffix] of [['standings','?lhst=stand'],['recordbook','/recordbook'],['rosters','/starters'],['settings','/settings'],['draft','/draftresults']])items.push({kind,url:base+suffix});
 const data={schema:'svs-yahoo-capture-v1',season:Number(season),leagueId,exportedAt:new Date().toISOString(),currentPage:snapshot(document,location.href),pages:[]};
 button.disabled=true;let failures=0;
 try{for(let i=0;i<items.length;i++){const item=items[i];button.textContent='SvS • '+(i+1)+' / '+items.length;
  try{const r=await fetch(item.url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});if(r.status===429){data.pages.push({...item,error:'Yahoo rate limit; stopped'});break}if(!r.ok)throw new Error('HTTP '+r.status);
   const final=new URL(r.url);if(final.origin!==origin||!final.pathname.includes('/f1/'+leagueId))throw new Error('Unexpected redirect: '+final.origin+final.pathname);
   const doc=new DOMParser().parseFromString(await r.text(),'text/html');const snap=snapshot(doc,r.url);
   if(snap.text.length<120||/^(sign in|login|error)$/i.test(snap.title.trim()))throw new Error('No usable server-rendered page; manual capture may be necessary');
   data.pages.push({...item,finalPath:final.pathname,...snap});
  }catch(e){failures++;data.pages.push({...item,error:String(e.message||e)})}
  await delay(650);
 }save(data);button.textContent='SvS • Export ready';
 }catch(e){alert('Export stopped: '+e.message);if(data.pages.length)save(data)}finally{button.disabled=false;setTimeout(()=>button.textContent='SvS • Export season',3000)}
});
})();