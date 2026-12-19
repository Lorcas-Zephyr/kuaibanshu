'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const main = $('#main');
const page = document.body.dataset.page;
const params = new URLSearchParams(location.search);
const pad = n => String(n).padStart(2,'0');
const clock = t => `${pad(Math.floor(t/60))}:${pad(Math.floor(t%60))}`;
const text = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconPaths = {
  arrow:'M4 12h16m-7-7 7 7-7 7', external:'M5 19 19 5M6 5h13v13',
  play:'M7 4 20 12 7 20Z', pause:'M7 4h3v16H7zM14 4h3v16h-3z',
  qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v5M14 21h7',
  list:'M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12',
  replay:'M4 11a8 8 0 1 1 2 7M4 4v7h7', pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  sound:'M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4', calendar:'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18',
  copy:'M8 8h13v13H8zM4 15H3V3h12v1', book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
};
const icon = key => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" fill="${['play','pause'].includes(key)?'currentColor':'none'}" stroke-linejoin="round" stroke-linecap="round"><path d="${iconPaths[key]}"/></svg>`;
const proof = name => `<span class="proof">${name?`已校：${text(name)} 传承人`:'待校'}</span>`;
const url = (w,s) => s ? `seg.html?w=${w.id}&s=${s.number}` : `work.html?w=${w.id}`;
const moveUrl = m => `move.html?m=${m.id}`;
const external = (link,label) => `<a class="out" href="${text(link)}" target="_blank" rel="noopener noreferrer">${label} ${icon('external')}</a>`;
const titles = ['竹韵斋陕西曲艺传承中心','陕西省文化馆（曲江馆区）','易俗社','人民剧院'];
const get = (key,def=null) => {try{return JSON.parse(localStorage.getItem('qin.'+key))??def;}catch{return def;}};
function save(key,value){try{localStorage.setItem('qin.'+key,JSON.stringify(value));return true;}catch{return false;}}
function flash(msg){
  let el=$('#notice');
  if(!el){el=document.createElement('div');el.id='notice';el.role='status';document.body.append(el);}
  el.textContent=msg;el.hidden=false;clearTimeout(flash.timer);flash.timer=setTimeout(()=>el.hidden=true,3800);
}
async function copy(value){
  try{await navigator.clipboard.writeText(value);flash('已复制');}
  catch{window.prompt('请复制下方内容',value);}
}
const nav=[['index','首页'],['listen','听快板'],['learn','学快板'],['map','走西安'],['practice','打板陪练'],['book','约体验']];
const active = ['move','work','seg','annotate'].includes(page)?'learn':page==='report'?'practice':page;
$('.topbar').innerHTML=`<div class="wrap bar"><a class="brand" href="index.html"><img src="assets/art/seal.svg" alt="">一码传秦声</a>
  <nav aria-label="主导航">${nav.map(([key,name])=>`<a href="${key}.html" ${active===key?'aria-current="page"':''}>${name}</a>`).join('')}</nav>
  <div class="tools"><a class="avatar" href="digital-human.html"><img src="assets/art/face.webp" alt="">数字人小板</a><a href="codes.html" aria-label="查看二维码" title="查看二维码">${icon('qr')}</a></div></div>`;
$('.footer').innerHTML=`<div class="wrap"><div class="footrow"><b>一码传秦声 · 陕西快板书</b><a href="codes.html">${icon('qr')} 扫码直达</a><span>更新于 ${site.updated}</span></div>
  <details><summary>听、学、走分别指什么？</summary><p>听是播放快板片段，学是跟练作品，走是参访点位。打开页面或扫点位码不等于完成一次现场参访。</p></details></div>`;
function head(title,desc='',side=''){
  document.title=title+'｜一码传秦声';
  return `<div class="sectionhead"><div><h1>${title}</h1>${desc?`<p>${desc}</p>`:''}</div>${side}</div>`;
}
function crumbs(items){return `<nav class="crumbs" aria-label="当前位置">${items.map(([href,title])=>href?`<a href="${href}">${title}</a>`:`<span aria-current="page">${title}</span>`).join('<i>›</i>')}</nav>`;}
function missing(type){main.innerHTML=head(`没找到这个${type}`,'请核对链接，或从作品目录重新选择。')+'<a class="btn" href="learn.html">返回作品目录</a>';}
function resume(){
  const id=get('last'), w=works.find(item=>item.id===id),s=w?.segments[get('where.'+id)-1];
  return s?`<a class="resume" href="${url(w,s)}">${icon('replay')} 继续学《${w.name}》第 ${s.number} 段 ${icon('arrow')}</a>`:'';
}
function home(){
  const entries=[['listen','听快板','原声全曲与分段试听'],['learn','学快板','基础动作与分段跟练'],['map','走西安','四处场馆，三条路线'],['book','约体验','预约曲艺课堂与参访']];
  main.innerHTML=`<section class="cover"><div class="wrap stage">
    <div class="lead"><div class="kicker">陕西快板书<span></span>西安</div>
    <h1><img src="assets/art/title.webp" fetchpriority="high" alt="一码传秦声"></h1>
    <p>听一段快板书，跟着小板学两手。</p>
    <div class="actions"><button id="quick" class="btn">${icon('play')} 试听《三打白骨精》</button><a href="learn.html" class="btn outline">开始跟练 ${icon('arrow')}</a></div>
    <div id="quick-line" hidden></div></div>
    <div class="portrait"><img src="assets/art/sun.webp" class="sun" alt=""><img class="actor" fetchpriority="high" src="assets/art/xiaoban.webp" alt="手持快板的数字人小板"></div>
    <a class="signature" href="digital-human.html">数字人<span>小板</span></a>
  </div></section>
  <div class="wrap"><div class="entries">${entries.map(([id,title,note],i)=>`<a href="${id}.html"><img class="art" src="assets/art/${id}.webp" alt=""><img class="symbol" src="assets/art/symbol${i}.webp" alt=""><h2>${title}</h2><span>${note}</span><i>${icon('arrow')}</i></a>`).join('')}</div>
  ${resume()}<a class="out home-records" href="records.html">${icon('list')} 查看本机学习记录 ${icon('arrow')}</a></div>`;
  const audio=document.createElement('audio');
  audio.preload='none';
  audio.src='data/audio/baigujing.mp3';
  const button=$('#quick'),line=$('#quick-line');
  line.innerHTML='<span></span> · <a href="listen.html?r=baigujing">听完整录音 →</a>';
  button.onclick=()=>audio.paused?play(audio):audio.pause();
  audio.onplay=()=>{button.innerHTML=icon('pause')+' 暂停试听';line.hidden=false;};
  audio.onpause=()=>{button.innerHTML=icon('play')+' 试听《三打白骨精》';};
  audio.ontimeupdate=()=>{
    line.firstElementChild.textContent=clock(audio.currentTime)+' / 00:30';
    if(audio.currentTime>=30&&!audio.paused){audio.pause();audio.currentTime=0;}
  };
  window.addEventListener('pagehide',()=>audio.pause());
}
function lineAt(s,t){return s.cues?s.cues.findLastIndex(start=>t>=start):Math.min(s.lyrics.length-1,Math.floor(t*s.lyrics.length/s.seconds));}
async function play(media){try{await media.play();}catch(e){if(e.name!=='AbortError')flash('无法播放，请重试或查看文字稿。');}}
function player(source, poster, label, captions=''){
  return `<div class="player"><video aria-label="${text(label)}" controls playsinline preload="none" poster="${poster}" src="${source}">${captions?`<track kind="captions" src="${captions}" label="中文" srclang="zh" default>`:''}</video>
  <div class="speeds"><button data-speed="1" aria-pressed="true">原速</button><button data-speed="0.5" aria-pressed="false">0.5 倍速</button><button data-freeze>定格</button><button data-replay>${icon('replay')} 重播</button></div></div>`;
}
function controls(freeze){
  const v=$('video');
  all('[data-speed]').forEach(b=>b.onclick=()=>{v.defaultPlaybackRate=v.playbackRate=Number(b.dataset.speed);play(v);});
  v.onratechange=()=>all('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(v.playbackRate===Number(b.dataset.speed))));
  $('[data-freeze]').onclick=()=>{v.pause();if(freeze!=null||v.currentTime===0)v.currentTime=freeze??.1;};
  $('[data-replay]').onclick=()=>{v.currentTime=0;play(v);};
  v.onerror=()=>flash('视频加载失败，请查看下方文字稿。');
  return v;
}
function transcript(s){return `<div class="lines">${s.lyrics.map((line,i)=>`<button data-line="${i}"><small>${clock(s.cues?.[i]??i*s.seconds/s.lyrics.length)}</small>${line}</button>`).join('')}</div>`;}
function follow(media,s,limit){
  const lines=all('[data-line]');
  lines.forEach((btn,i)=>btn.onclick=()=>{media.currentTime=s.cues?.[i]??i*s.seconds/lines.length;play(media);});
  media.ontimeupdate=()=>{
    if(limit&&media.currentTime>=limit&&!media.paused){media.pause();media.currentTime=0;}
    const index=lineAt(s,media.currentTime);lines.forEach((btn,i)=>btn.classList.toggle('on',i===index));
  };
}
async function recordingIndex(){
  const response=await fetch('data/templates/index.json?v=audio1219');
  if(!response.ok)throw Error('录音目录加载失败');
  return response.json();
}
async function listen(){
  main.innerHTML=head('听快板','选一首听原声，或挑一段跟着打。',`<div class="links">${external(site.album||'https://www.ximalaya.com/search/陕西快板书',site.album?'喜马拉雅专辑':'喜马拉雅搜快板')}${external(site.bilibili||'https://search.bilibili.com/all?keyword=陕西快板书%20杨锦龙',site.bilibili?'哔哩哔哩视频':'去 B 站找演出')}</div>`)+`
  <div class="split listen"><section id="now" class="panel"></section><section><div class="tabs" id="filters"><button data-set="live" aria-pressed="true">原声录音</button><button data-set="red" aria-pressed="false">红色题材</button><button data-set="demo" aria-pressed="false">跟练示例</button></div><div id="playlist"></div></section></div>`;
  const tracks=works.flatMap(w=>w.segments.map(s=>({w,s})));
  let releaseRecording=()=>{};
  window.addEventListener('pagehide',event=>{if(!event.persisted)releaseRecording();});
  function choose(i,start){
    releaseRecording();
    const {w,s}=tracks[i];$('audio')?.pause();
    all('[data-recording]').forEach(b=>{b.setAttribute('aria-pressed','false');b.querySelector('.round').innerHTML=icon('play');});
    if(location.protocol!=='file:')window.history.replaceState(null,'',location.pathname);
    all('[data-track]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.track===i)));
    const length=Math.min(30,s.seconds);const idx=lineAt(s,length-.001)+1;
    const clip={...s,lyrics:s.lyrics.slice(0,idx),cues:s.lyrics.map((_,i)=>s.cues?.[i]??i*s.seconds/s.lyrics.length)};
    $('#now').innerHTML=`<div class="song"><img src="assets/art/listen.webp" alt=""><div><h2>${w.name}</h2><p>第 ${s.number} 段 · ${s.practice?'新编词，合成跟练音':'演出选段'}</p></div></div>
      <audio controls preload="metadata" aria-label="${w.name}第${s.number}段" src="${s.clip||s.video}"></audio>
      <p class="about">《${w.name}》 · ${w.meter} · ${s.rhyme} ${proof(s.reviewer)}</p>
      <p>听听「${s.lyrics[0].slice(-1)}」和「${s.lyrics[1]?.slice(-1)||s.lyrics[0].slice(-1)}」的尾音。</p>
      <a class="btn" href="${url(w,s)}">跟练这一段 ${icon('arrow')}</a><details open><summary>文字稿 · 点句回听</summary>${transcript(clip)}</details>`;
    const audio=$('audio');follow(audio,clip,length); if(start)play(audio);
  }
  let library;
  try{
    library=await recordingIndex();
  }catch{library={recordings:[],templates:[]};}
  const recordings=library.recordings||[];
  const chunks=rec=>library.templates.filter(c=>c.recording===rec.id);
  const filters=all('#filters button');
  const stamp=ms=>clock(ms/1000);
  function selectRecording(rec,start){
    releaseRecording();
    $('#now audio')?.pause();
    const parts=chunks(rec);
    all('[data-recording]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.recording===rec.id)));
    all('[data-track]').forEach(b=>b.setAttribute('aria-pressed','false'));
    $('#now').innerHTML=`<div class="song"><img src="assets/art/listen.webp" alt=""><div><h2>${text(rec.title)}</h2><p>原声录音 · ${stamp(rec.duration_ms)}</p></div></div>
      <audio controls preload="metadata" aria-label="${text(rec.title)}原声" src="${text(rec.audio)}"></audio>
      <p>${text(rec.summary)}</p>
      <div class="cut-heading"><h3>分段听练</h3><button type="button" id="loopPart" aria-pressed="false">${icon('replay')} 单段循环</button></div>
      <div class="cut-list">${parts.map(c=>`<div class="cut"><button type="button" data-start="${c.start_ms}" aria-pressed="false"><time>${stamp(c.start_ms)}</time>${text(c.label)}</button><a href="practice.html?id=${encodeURIComponent(c.id)}" aria-label="陪练第 ${c.number} 段">陪练 ${icon('arrow')}</a></div>`).join('')}</div>`;
    const audio=$('#now audio'),rows=all('[data-start]'),loop=$('#loopPart');
    let selected=0;
    function highlight(i){
      selected=i;
      rows.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    function rememberPart(){
      if(location.protocol==='file:')return;
      const query=new URLSearchParams({r:rec.id,part:parts[selected].number});
      window.history.replaceState(null,'','?'+query);
    }
    let version=0,pending=null;
    const blobs=new Map(),controller=new AbortController();
    releaseRecording=()=>{
      version++;
      controller.abort();
      audio.pause();
      for(const url of blobs.values())URL.revokeObjectURL(url);
      releaseRecording=()=>{};
    };
    async function useSource(src,seconds,resume){
      const request=++version,speed=audio.playbackRate;
      pending=seconds;
      let source=blobs.get(src)||src;
      // A static server without byte ranges can expose only 0:00 as seekable.
      // Buffer the chosen file on demand so a nonzero jump still works there.
      const available=audio.getAttribute('src')===source&&audio.seekable.length&&
        audio.seekable.end(audio.seekable.length-1)>=seconds;
      if(seconds>0&&!available&&!blobs.has(src)){
        audio.pause();
        try{
          const res=await fetch(src,{signal:controller.signal});
          if(!res.ok)throw Error('audio');
          const blob=await res.blob();
          if(request!==version)return;
          source=URL.createObjectURL(blob);
          blobs.set(src,source);
        }catch{
          if(request!==version)return;
          pending=null;flash('选段加载失败，请重试。');return;
        }
      }
      if(audio.getAttribute('src')!==source)audio.src=source;
      audio.currentTime=seconds;
      audio.playbackRate=speed;
      pending=null;
      if(resume)play(audio);
    }
    rows.forEach((btn,i)=>btn.onclick=()=>{
      highlight(i);rememberPart();
      if(audio.loop)useSource(parts[i].audio,0,true);
      else useSource(rec.audio,parts[i].start_ms/1000,true);
    });
    loop.onclick=()=>{
      const part=parts[selected],startAt=part.start_ms/1000;
      const resume=!audio.paused;
      const at=pending??audio.currentTime;
      const position=audio.loop?startAt+at:Math.max(0,at-startAt);
      audio.loop=!audio.loop;
      loop.setAttribute('aria-pressed',String(audio.loop));
      rememberPart();
      useSource(audio.loop?part.audio:rec.audio,position,resume);
    };
    audio.onseeking=audio.ontimeupdate=()=>{
      if(audio.loop||pending!==null||!audio.isConnected||!audio.readyState)return;
      const i=Math.max(0,parts.findLastIndex(p=>audio.currentTime*1000+1>=p.start_ms));
      if(selected!==i){highlight(i);rememberPart();}
    };
    const update=()=>{
      const b=$('[data-recording][aria-pressed="true"]');
      if(b)b.querySelector('.round').innerHTML=icon(audio.paused?'play':'pause');
    };
    audio.onplay=audio.onpause=()=>{if(audio.isConnected)update();};
    all('[data-recording] .round').forEach(s=>s.innerHTML=icon('play'));
    const part=rec.id===params.get('r')&&!start?parts.findIndex(c=>c.number===Number(params.get('part'))):-1;
    highlight(Math.max(0,part));
    if(part>0)useSource(rec.audio,parts[part].start_ms/1000,false);
    if(start)play(audio);
    if(location.protocol!=='file:')window.history.replaceState(null,'','?r='+encodeURIComponent(rec.id)+(part>0?'&part='+parts[part].number:''));
  }
  function list(kind,requested){
    const red=kind==='red',showLive=kind!=='demo',showDemo=kind!=='live';
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.set===kind)));
    const originals=showLive?recordings.filter(r=>!red||r.red):[];
    const liveRows=originals.map(rec=>`<button data-recording="${text(rec.id)}" class="row"><span class="round">${icon('play')}</span><span><strong>${text(rec.title)}</strong><small>原声 · ${chunks(rec).length} 段</small></span><time>${stamp(rec.duration_ms)}</time></button>`).join('');
    const demos=showDemo?tracks.map(({w,s},i)=>red&&!w.red?'':`<button data-track="${i}" class="row"><span class="round">${icon('play')}</span><span><strong>${w.name} · 第 ${s.number} 段</strong><small>示例 · ${w.meter} · ${s.rhyme} ${proof(s.reviewer)}</small></span><time>${clock(Math.min(s.seconds,30))}</time></button>`).join(''):'';
    $('#playlist').innerHTML=liveRows+demos;
    function showPlayer(){if(innerWidth<800)$('#now').scrollIntoView({block:'start'});}
    all('[data-recording]').forEach((b,i)=>b.onclick=()=>{
      const audio=$('#now audio');
      if(b.getAttribute('aria-pressed')==='true'&&audio)audio.paused?play(audio):audio.pause();
      else selectRecording(originals[i],true);
      showPlayer();
    });
    const examples=all('[data-track]');
    examples.forEach(b=>b.onclick=()=>{choose(+b.dataset.track,true);showPlayer();});
    if(originals.length)selectRecording(originals.find(r=>r.id===requested)||originals[0],false);
    else if(examples.length)choose(+examples[0].dataset.track,false);
  }
  filters.forEach(b=>b.onclick=()=>list(b.dataset.set));
  if(!recordings.length)filters[0].disabled=true;
  list(recordings.length?'live':'demo',params.get('r'));
}
function movementTabs(current){return `<div class="moves">${moves.map((m,i)=>`<a href="${moveUrl(m)}" ${m===current?'aria-current="page"':''}><small>${pad(i+1)}</small>${m.name}${icon('arrow')}</a>`).join('')}</div>`;}
function learn(){
  main.innerHTML=head('学快板','先练三个基础动作，再选一部作品逐段跟练。',`${resume()} <a class="out" href="records.html">${icon('list')} 我的学习记录</a> <a class="btn" href="practice.html">开始打板陪练 ${icon('arrow')}</a>`)+movementTabs()+`
    <div class="subhead"><h2>作品目录</h2><span>${works.length} 部 · ${works.reduce((a,w)=>a+w.count,0)} 段</span></div>
    <a class="out" href="listen.html">听原声 · 分段打板陪练 →</a>
    <p class="muted">新编练习词与合成示范音仅供跟练。板式、辙韵与动作判据均待传承人校正。</p>
    <div class="catalog">${works.map((w,i)=>`<a class="row" href="${url(w)}"><small class="num">${pad(i+1)}</small><span class="workname"><strong>${w.name}</strong>${w.red?'<small class="red">红色题材</small>':''}</span><span>${w.difficulty} · ${w.meter} ${proof(w.reviewer)}</span><span>${w.count} 个练习段</span><time>每段 30 秒</time>${icon('arrow')}</a>`).join('')}</div>`;
}
function workPage(w){
  if(!w)return missing('作品');const at=get('where.'+w.id);
  main.innerHTML=crumbs([['learn.html','作品目录'],['',w.name]])+head(w.name,`${w.difficulty} · ${w.meter} ${proof(w.reviewer)}　${w.count} 段练习 · 每段 30 秒${w.red?' · 红色题材':''}<br>传承人：${w.teacher||'待确认'}`,`<a class="btn" href="${url(w,w.segments[at-1]||w.segments[0])}">${w.segments[at-1]?'继续跟练':'从第一段开始'} ${icon('arrow')}</a>`)+`
  ${w.id==='baigujing'?'<a class="out" href="listen.html?r=baigujing">听《三打白骨精》原声 →</a>':''}
  <div class="subhead"><h2>分段唱词</h2><span>${w.segments.some(s=>s.practice)?'新编跟练稿 · 待校':'点击进入跟练'}</span></div>
  ${w.segments.map(s=>`<a class="row chapter" href="${url(w,s)}"><span>第 ${s.number} 段</span><time>${clock(s.start)}–${clock(s.end)}</time><strong>${s.lyrics[0]}</strong>${at===s.number?'<small class="red">上次学到</small>':''}${icon('arrow')}</a>`).join('')}`;
}
function movement(){
  const m=moves.find(x=>x.id===(params.get('m')??'chi-ban'));if(!m)return missing('动作');
  const next=moves[moves.indexOf(m)+1];
  main.innerHTML=crumbs([['learn.html','学快板'],['','基础动作']])+movementTabs(m)+head(m.name,'动作示意 · 点「定格」看关键一帧')+`
  <div class="split"><section>${player(`assets/media/${m.id}.mp4`,`assets/media/${m.id}.webp`,m.name,m.captions)}<h2>动作文字稿</h2><p>${m.cue}</p></section>
  <section class="panel"><h2>动作判据 ${proof(m.reviewer)}</h2><p class="criterion">${m.check}</p><h3>常见错误</h3><p>${m.error}</p><h3>试着这样改</h3><p>${m.fix}</p>
  <a class="btn" href="${next?moveUrl(next):'learn.html'}">${next?'下一动作 · '+next.name:'去选作品'} ${icon('arrow')}</a></section></div>`;
  controls(m.freeze);
}
function segment(w,s){
  if(!w||!s)return missing('段落');
  const m=moves[s.focus];const prev=w.segments[s.number-2], next=w.segments[s.number];
  const stored=save('where.'+w.id,s.number)&&save('last',w.id);
  main.innerHTML=crumbs([['learn.html','作品目录'],[url(w),w.name],['',`第 ${s.number} 段`]])+head(`${w.name} · 第 ${s.number} 段`,`${clock(s.start)}–${clock(s.end)}　${w.meter} · ${s.rhyme} ${proof(s.reviewer)}`,`<button class="out" id="copy">${icon('copy')} 复制本段链接</button>`)+`
  <div class="split"><section>${player(s.video,s.poster||s.video.replace(/\.mp4$/,'.webp'),`${w.name}第${s.number}段`,s.captions)}
  <p class="muted">${s.practice?'新编跟练词 · 合成示范音，非传承人演出录音。':''}${stored?'进度已记在本机。':'本次无法保存进度。'}</p></section>
  <section class="panel"><h2>唱词 <small>点一句，从这里跟读</small></h2>${transcript(s)}</section></div>
  <div class="notes"><section><h2>本段要点</h2><p>${s.tip}</p><a href="${moveUrl(m)}">${m.name} ${icon('external')}</a> ${proof(m.reviewer)}<p class="criterion">${m.check}</p></section>
  <section><h2>常见错误</h2><p>${s.error}</p><h3>这样改</h3><p>${s.fix}</p></section></div>
  <section id="submission" class="panel"><h2>提交 15 秒练习</h2><p>请用手机拍摄约 15 秒练习视频，再使用机构登记表上传；平台不会收取或自动上传录像。</p>${site.videoForm?`<a class="btn" href="${text(site.videoForm)}" target="_blank" rel="noopener noreferrer">打开机构练习表单 ${icon('external')}</a>`:`<div class="warning">练习录像收件表尚未配置。请在 config.js 填入机构提供的表单链接，再开放录像提交。</div>`}<p class="muted">不需账号。学习进度保存在本机，不做自动评分；通过与待练由传承人判定。</p></section><div class="pager">${prev?`<a class="btn outline" href="${url(w,prev)}">← 上一段</a>`:'<span></span>'}<a href="${url(w)}">段落目录</a>${next?`<a class="btn" href="${url(w,next)}">下一段 →</a>`:'<a class="btn" href="learn.html">另选作品</a>'}</div>`;
  $('#copy').onclick=()=>copy(new URL(url(w,s),location.protocol==='file:'?site.base:location.href).href);
  follow(controls(),s);
}
function codes(){
  main.innerHTML=head('扫码直达','总码打开首页，点位码直接打开对应场馆。',`<button id="print" class="btn">打印二维码</button>`)+`<div class="qrgrid">${['一码传秦声',...titles].map((name,i)=>{
    const id=i?'XA-P'+i:'XA';return `<article class="panel"><a href="${i?'map.html?p=p'+i:'index.html'}"><img src="assets/qr/${id}.png" alt="${name}二维码"><h2>${name}</h2></a><p>${id}${i?'':' · 总码'}</p><a class="out" download href="assets/qr/${id}.png">下载 PNG ↓</a></article>`;
  }).join('')}</div>`;$('#print').onclick=()=>print();
}
const chatRoutes={
  listen:{href:'listen.html',label:'听快板',reply:'走，听一段陕西快板书。'},
  learn:{href:'learn.html',label:'学快板',reply:'来，我带你从基础动作开始学。'},
  walk:{href:'map.html',label:'走西安',reply:'走，看看西安的快板书传承点。'},
  book:{href:'book.html',label:'约体验',reply:'好呀，选个时间来体验快板书。'},
};
function guessIntent(value){
  const q=value.replace(/[\s，。！？、,.!?]/g,'');
  if(/预约|约体验|约一下|报名|体验|参加.*(课|活动|参访)|想约|约.*(老师|课堂)/.test(q))return 'book';
  if(/地图|路线|参访|参观|去哪里|场馆|传承点|走一走|走走|西安.*(看看|逛|玩)|易俗社|文化馆|人民剧院|剧院在哪里/.test(q))return 'walk';
  if(/学习|初学|学快板|学.*动作|练习|练一练|跟练|持板|击板|合节奏|怎么打|教程|入门/.test(q))return 'learn';
  if(/听快板|我想听|想听|听一段|听一听|来一段|放一段|播放|试听|唱一段/.test(q))return 'listen';
  return '';
}
function digital(){
  main.innerHTML=head('和小板聊聊','')+`<div class="companion"><section class="companion-video">
    ${player('assets/media/xiaoban.mp4','assets/digital-human-poster.jpg','数字人小板','assets/media/xiaoban.vtt')}
    <div class="companion-caption"><img src="assets/art/face.webp" alt=""><div><strong>小板</strong><span>陕西快板书数字人</span></div></div>
    <details class="transcript-fold"><summary>影像文字稿</summary><p id="speech"></p></details>
  </section><section class="companion-chat panel" aria-label="与小板对话">
    <header class="chat-heading"><div><span class="chat-live"></span><strong>小板</strong></div><span>听 · 学 · 走 · 约</span></header>
    <div id="chatMessages" class="chat-messages" role="log" aria-live="polite" aria-relevant="additions text"></div>
    <div class="chat-suggestions" aria-label="快捷体验">${Object.entries(chatRoutes).map(([intent,item])=>`<button type="button" data-intent="${intent}">${item.label}</button>`).join('')}</div>
    <form id="chatForm" class="chat-form"><input id="chatInput" name="message" maxlength="500" autocomplete="off" placeholder="跟小板说说你想做什么" aria-label="输入你想做什么"><button type="submit" aria-label="发送消息">${icon('arrow')}</button></form>
  </section></div>`;
  controls();$('#speech').textContent=site.speech;
  const messages=$('#chatMessages'),form=$('#chatForm'),input=$('#chatInput');
  const history=[];
  const tracks=recordingIndex().then(x=>x.recordings||[]).catch(()=>[]);
  function say(content,role='assistant'){
    const bubble=document.createElement('p');bubble.className=`chat-bubble ${role}`;bubble.textContent=content;messages.append(bubble);messages.scrollTop=messages.scrollHeight;
  }
  function go(intent,reply){
    const destination=chatRoutes[intent];if(!destination)return false;
    if(form.hidden)return false;
    form.hidden=true;
    const last=history.findLast(m=>m.role==='user')?.content||'';
    const requested=intent==='listen'&&last?tracks.then(list=>list.find(r=>last.includes(r.title))):null;
    say(reply||destination.reply);
    window.setTimeout(async()=>{
      const song=requested&&await Promise.race([requested,new Promise(resolve=>setTimeout(resolve,400))]);
      location.href=destination.href+(song?'?r='+encodeURIComponent(song.id):'');
    },1150);
    return true;
  }
  function respond(reply,intent){
    if(intent&&chatRoutes[intent]){go(intent,reply);return;}
    say(reply||'想听一段快板，学个动作，走访场馆，还是约体验？');
  }
  function localReply(value){
    const q=value.replace(/[\s，。！？、,.!?]/g,'');
    if(/你好|您好|嗨|哈喽|早上好|下午好/.test(q))return '你好呀！我是小板，陪你一起听、学、走或约体验。';
    if(/你是谁|介绍一下你|你叫什么/.test(q))return '我是小板，一个陕西快板书数字人，可以陪你听快板、学动作、看地图和约体验。';
    if(/快板书是什么|什么是快板|介绍.*快板/.test(q))return '快板书一边说唱故事，一边用竹板击节。要不要先听一段？';
    return '我在这儿陪你聊快板。你可以说“听一段”“教我持板”“带我看路线”或“约体验”。';
  }
  say('你好，我是小板。今天想听、学、走，还是约体验？');
  all('.chat-suggestions [data-intent]').forEach(button=>button.addEventListener('click',()=>go(button.dataset.intent)));
  form.addEventListener('submit',async event=>{
    event.preventDefault();const value=input.value.trim();if(!value||form.dataset.busy)return;
    say(value,'user');history.push({role:'user',content:value});input.value='';form.dataset.busy='true';
    const direct=guessIntent(value);
    if(direct){delete form.dataset.busy;go(direct);return;}
    const send=form.querySelector('button[type="submit"]');send.disabled=true;
    try{
      const response=await fetch(new URL('./api/chat',location.href),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:history.slice(-8)})});
      if(!response.ok)throw new Error('chat unavailable');
      const result=await response.json();const reply=String(result.reply||'').slice(0,240);history.push({role:'assistant',content:reply});respond(reply,result.intent);
    }catch{
      const intent=guessIntent(value);
      if(intent)go(intent);
      else say(localReply(value));
    }finally{
      delete form.dataset.busy;if(send.isConnected)send.disabled=false;if(!form.hidden)input.focus();
    }
  });
}
const currentWork=works.find(w=>w.id===params.get('w'));
const currentSegment=currentWork?.segments.find(s=>String(s.number)===params.get('s'));
({index:home,listen,learn,work:()=>workPage(currentWork),move:movement,seg:()=>segment(currentWork,currentSegment),book:appointment,'digital-human':digital,codes,records})[page]?.();
function records(){
  main.innerHTML=head('我的学习记录','进度只保存于此浏览器，不登录、不上传。')+`<div class="panel"><h2>最近学到</h2><div id="ledger"></div></div>`;const out=$('#ledger');out.innerHTML=works.map(w=>{const n=get('where.'+w.id,0);return `<div class="ledger"><strong>《${w.name}》</strong><span>${n?`已学到第 ${n} 段 / 共 ${w.count} 段`:'还没有记录'}</span><a class="out" href="${url(w,w.segments[Math.min(Math.max(n,1),w.count)-1])}">${n?'继续学习':'从第一段开始'} ${icon('arrow')}</a></div>`}).join('')+`<p class="muted">网站只在本机记录学到的段落。传承人的学习评定在线下完成，网站不自动评分。</p>`;
}

function appointment(){
  main.innerHTML=head('约体验','预约陕西快板书课堂与参访体验。')+`<section class="panel booking-panel"><form id="bookingForm" class="booking-form">
    <label>单位<input name="unit" required maxlength="80" placeholder="请输入单位或团队名称"></label>
    <label>区县<select name="district" required><option value="" disabled selected>请选择区县</option>${['新城区','碑林区','莲湖区','雁塔区','未央区','灞桥区','阎良区','临潼区','长安区','高陵区','鄠邑区','蓝田县','周至县'].map(x=>`<option>${x}</option>`).join('')}</select></label>
    <label>人数<input name="people" required type="number" min="1" max="9999" inputmode="numeric" placeholder="请输入参加人数"></label>
    <label>时间<input name="date" required type="date"></label>
    <label>联系人<input name="contact" required maxlength="30" placeholder="请输入联系人姓名"></label>
    <button class="btn booking-submit" type="submit">提交预约 ${icon('arrow')}</button>
  </form><div class="booking-success" role="status" aria-live="polite" hidden><span class="success-mark" aria-hidden="true">✓</span><h2>提交成功</h2></div></section>`;
  const form=$('#bookingForm');
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;form.hidden=true;$('.booking-success').hidden=false;});
}
