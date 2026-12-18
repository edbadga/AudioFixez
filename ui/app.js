'use strict';
const $=id=>document.getElementById(id);
const invoke=(command,args={})=>window.__TAURI__.core.invoke(command,args);
const win=window.__TAURI__.window.getCurrentWindow();
let groups=[],selected='',busy=false,skipped=0;
const names={'msedge.exe':'Microsoft Edge','chrome.exe':'Google Chrome','firefox.exe':'Mozilla Firefox','spotify.exe':'Spotify','obs64.exe':'OBS Studio','discord.exe':'Discord','vmix64.exe':'vMix','brave.exe':'Brave','opera.exe':'Opera'};
const label=g=>names[g.key]||g.name.replace(/\.exe$/i,'');
function setIcon(el,g){el.replaceChildren();const src=g?.sessions.find(s=>s.icon)?.icon;if(src?.startsWith('data:image/png;base64,')){const img=document.createElement('img');img.src=src;img.alt='';img.width=26;img.height=26;img.draggable=false;img.onerror=()=>{el.textContent=g?label(g).slice(0,1).toUpperCase():'♪';el.classList.remove('has-icon');};el.classList.add('has-icon');el.append(img);}else{el.classList.remove('has-icon');el.textContent=g?label(g).slice(0,1).toUpperCase():'♪';}}
let modalResolve=null;
function ask(title,message,action='Continue'){closeMenu();const dlg=$('modal');if(dlg.open)return Promise.resolve(false);$('modalTitle').textContent=title;$('modalText').textContent=message;$('modalConfirm').textContent=action;return new Promise(resolve=>{modalResolve=resolve;dlg.showModal();$('modalCancel').focus();});}
$('modalConfirm').onclick=()=>$('modal').close('yes');$('modalCancel').onclick=()=>$('modal').close('no');$('modal').addEventListener('cancel',e=>{e.preventDefault();$('modal').close('no');});$('modal').addEventListener('close',()=>{const resolve=modalResolve;modalResolve=null;resolve?.($('modal').returnValue==='yes');});
const percent=v=>`${(v*100).toFixed(1).replace(/\.0$/,'')}%`;
const reduced=g=>g.sessions.reduce((n,s)=>n+s.channels.filter(v=>v<.999).length,0);
const current=()=>groups.find(g=>g.key===selected);
const setStatus=(text,kind='')=>{$('status').textContent=text;$('status').className=`status ${kind}`;};
function closeMenu(focus=false){$('apps').hidden=true;$('picker').setAttribute('aria-expanded','false');if(focus)$('picker').focus();}
function detail(g){const n=g.sessions.length;return `${n} session${n===1?'':'s'} · ${g.sessions.some(s=>s.active)?'Active':'Idle'}`;}
function makeOption(g){const b=document.createElement('button');b.className='app-option';b.type='button';b.setAttribute('aria-pressed',String(g.key===selected));const i=document.createElement('span');i.className='app-icon';setIcon(i,g);const t=document.createElement('span');t.className='app-name';const name=document.createElement('strong');name.textContent=label(g);const desc=document.createElement('small');desc.textContent=detail(g)+(reduced(g)?' · Reduced channels':'');t.append(name,desc);const check=document.createElement('span');check.className='check';check.textContent=g.key===selected?'✓':'';b.append(i,t,check);b.onclick=()=>{selected=g.key;closeMenu(true);render();};return b;}
function level(name,v,warning=false){const el=document.createElement('div');el.className='level';const line=document.createElement('div');line.className='line';const a=document.createElement('span');a.textContent=name;const b=document.createElement('span');b.className='value';b.textContent=percent(v);line.append(a,b);const track=document.createElement('div');track.className='track';const bar=document.createElement('div');bar.className='bar'+(warning?' warn':'');bar.style.width=`${Math.max(0,Math.min(100,v*100))}%`;track.append(bar);el.append(line,track);$('levels').append(el);}
function controls(){const g=current();$('picker').disabled=busy||!g;$('scan').disabled=busy;$('repair').disabled=busy||!g||!reduced(g);}
function render(){const g=current();$('levels').replaceChildren();$('apps').replaceChildren(...groups.map(makeOption));controls();if(!g){$('appName').textContent='No audio applications';$('appDetail').textContent='Play audio, then scan';setIcon($('appIcon'),null);setStatus('No audio sessions found'+(skipped?` · ${skipped} unavailable`:''));return;}
 $('appName').textContent=label(g);$('appDetail').textContent=detail(g);setIcon($('appIcon'),g);
 const count=reduced(g);setStatus(count?`${count} reduced channel${count===1?'':'s'} detected`: `Channel levels normal${g.sessions.some(s=>s.muted)?' · Some audio muted':''}`,count?'warn':'good');
 if(skipped)$('status').title=`${skipped} audio sessions or endpoints unavailable`;else $('status').removeAttribute('title');
 const multiple=g.sessions.length>1;level(multiple?'Master (lowest session)':'Master volume',Math.min(...g.sessions.map(s=>s.master)));
 const max=Math.max(...g.sessions.map(s=>s.channels.length));for(let i=0;i<max;i++){const vals=g.sessions.filter(s=>s.channels.length>i).map(s=>s.channels[i]);const v=Math.min(...vals);const n=max===2?(i===0?'Left channel':'Right channel'):`Channel ${i+1}`;level(n+(multiple?' (lowest)':''),v,v<.999);}
}
function update(data){skipped=data.skipped;const map=new Map();for(const s of data.sessions){if(s.pid===0||s.name.toLowerCase()==='audiofixez.exe')continue;const key=s.name.toLowerCase();if(!map.has(key))map.set(key,{key,name:s.name,sessions:[]});map.get(key).sessions.push(s);}groups=[...map.values()];if(!current())selected=(groups.find(g=>reduced(g))||groups[0])?.key||'';render();}
async function scan(repair=false){if(busy)return;const g=current();if(repair&&(!g||!reduced(g)))return;if(repair&&!await ask('Repair channels?',`Restore every channel in ${label(g)} to 100%. Intentional balance settings will be reset. Lower your speaker volume first.`,'Repair'))return;busy=true;closeMenu();controls();setStatus(repair?'Repairing…':'Scanning…');try{update(await invoke(repair?'repair_audio':'scan_audio',repair?{name:g.name}:{}));if(repair){const result=groups.find(x=>x.key===g.key);if(result&&!reduced(result)&&!skipped)setStatus('Channels restored to 100%','good');else if(result&&!reduced(result))setStatus('Visible channels restored · Some sessions unavailable','warn');else setStatus('Not all channels could be verified. Scan again.','warn');}}catch(e){setStatus(String(e),'error');if(!repair){groups=[];selected='';$('levels').replaceChildren();$('apps').replaceChildren();$('appName').textContent='Scan failed';$('appDetail').textContent='Try again';}}finally{busy=false;controls();}}
$('picker').onclick=()=>{if(!$('apps').hidden){closeMenu();return;} $('apps').hidden=false;$('picker').setAttribute('aria-expanded','true');($('apps').querySelector('[aria-pressed=true]')||$('apps').querySelector('button'))?.focus();};
$('apps').addEventListener('keydown',e=>{const items=[...$('apps').querySelectorAll('button')];const i=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeMenu(true);}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[j]?.focus();}});
document.addEventListener('click',e=>{if(!e.target.closest('.picker'))closeMenu();});
$('scan').onclick=()=>scan();$('repair').onclick=()=>scan(true);
for(const id of ['github','coffee'])$(id).onclick=()=>invoke('open_link',{target:id}).catch(e=>setStatus(String(e),'error'));
$('minimize').onclick=()=>win.minimize().catch(e=>setStatus(String(e),'error'));
$('close').onclick=()=>win.close().catch(e=>setStatus(String(e),'error'));
scan();
