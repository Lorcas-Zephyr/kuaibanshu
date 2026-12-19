import {detectOnsets,buildReport,formatDuration} from './studio-core.js?v=audio1219';
const main=document.querySelector('#main');const $=s=>document.querySelector(s);const all=s=>[...document.querySelectorAll(s)];
let templates=[],recordings=[],current=null,mediaRecorder=null,recordStart=0,timer=null,recordedBlob=null,recordedUrl='',sampleBuffer=null;
let phase='ready',generation=0,selection=0;
const params=new URLSearchParams(location.search);
const groups=()=>recordings.map(r=>[r.id,r.title]).concat([['demo','跟练示例']]);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
main.innerHTML=`<div class="studio-head"><div><span class="eyebrow">B / 打板陪练</span><h1>跟着模板打一段，听见自己的节奏。</h1><p>录音只在浏览器本地处理，完成后查看三项辅助反馈。</p></div><a class="out" id="annotateLink" href="annotate.html">去做板式标注 →</a></div>
<section class="practice-layout"><aside class="panel practice-list"><div class="studio-section-title"><h2>选择练习段</h2><span id="templateCount">读取中…</span></div><select id="recordingSelect" aria-label="选择曲目" class="track-select"></select><div class="filter-row"><select id="filterBansi"><option value="">全部板式</option></select><select id="filterZhe"><option value="">全部辙韵</option></select></div><div id="templateList" class="template-list"></div><div class="history-box"><div class="studio-section-title"><h3>最近 10 次</h3><button id="clearHistory" class="out" type="button">清空</button></div><div id="historyList" class="history-list"></div></div></aside>
<section class="practice-work"><div class="panel practice-player"><div class="studio-section-title"><div><h2 id="practiceTitle">选择一段开始</h2><p id="practiceMeta" class="muted">模板拍点会在报告中作为对齐基准。</p></div><span id="practiceBadge" class="proof">未开始</span></div><div class="part-controls"><a id="originalLink" class="out" href="listen.html">听完整录音 →</a><button type="button" id="repeatDemo" aria-pressed="false">循环示范</button></div><audio id="templateAudio" controls preload="metadata"></audio><div class="beat-strip" id="beatStrip"></div><div class="record-controls"><button id="recordButton" class="btn" disabled>● 开始录音</button><span id="timer">00:00 / 00:30</span><label class="upload-record"><input id="recordFile" type="file" accept="audio/*,video/*">导入录音</label></div><audio id="recordedAudio" controls hidden></audio><button type="button" id="removeTake" class="out" hidden>删除录音</button><div id="practiceStatus" class="studio-status" role="status"></div><button id="makeReport" class="btn" disabled>分析并生成报告 →</button></div><div class="panel tips-panel"><h2>练习提示</h2><div id="practiceTips"><p>先选择左侧的一段模板。</p></div></div></section></section>`;
function setStatus(text,kind=''){const el=$('#practiceStatus');el.textContent=text;el.className=`studio-status ${kind}`;}
function history(){try{const stored=JSON.parse(localStorage.getItem('kb.history')||'[]');const list=Array.isArray(stored)?stored.slice(0,10):[];if(Array.isArray(stored)&&stored.length>10)localStorage.setItem('kb.history',JSON.stringify(list));return list;}catch{return [];}}
function saveHistory(report){const list=[report,...history()].slice(0,10);localStorage.setItem('kb.history',JSON.stringify(list));localStorage.setItem('kb.lastReport',JSON.stringify(report));}
function renderHistory(){const list=history();$('#historyList').innerHTML=list.length?list.map((item,i)=>`<button class="history-row" data-history="${i}" type="button"><span>${esc(item.template?.title||item.segment_id)}</span><small>${new Date(item.created_at).toLocaleDateString()} · ${Math.round((item.report?.completeness||0)*100)}%</small></button>`).join(''):'<p class="muted">还没有练习记录</p>';all('[data-history]').forEach(b=>b.onclick=()=>{localStorage.setItem('kb.lastReport',JSON.stringify(list[Number(b.dataset.history)]));location.href='report.html';});}
const player=$('#templateAudio'), replay=$('#recordedAudio'), group=$('#recordingSelect');
const filterB=$('#filterBansi'), filterZ=$('#filterZhe');
function choices(el,first,values){
  el.replaceChildren(new Option(first,''),...values.map(([v,t])=>new Option(t,v)));
}
function fillFilters(){
  choices(group,'全部曲目',groups());
  choices(filterB,'全部板式',[...new Set(templates.flatMap(t=>t.bansi))].map(x=>[x,x]));
  choices(filterZ,'全部辙韵',[...new Set(templates.map(t=>t.zhe).filter(Boolean))].map(x=>[x,x]));
  filterB.setAttribute('aria-label','按板式筛选');
  filterZ.setAttribute('aria-label','按辙韵筛选');
}
function visible(){
  return templates.filter(t=>(!group.value||(t.recording||'demo')===group.value)&&
    (!filterB.value||t.bansi.includes(filterB.value))&&(!filterZ.value||t.zhe===filterZ.value));
}
function renderList(){
  const list=visible();
  $('#templateCount').textContent=list.length+' 段';
  $('#templateList').innerHTML=list.map(t=>{
    const label=t.recording?`${t.label} · ${formatDuration(t.duration_ms)}`:[...t.bansi,t.zhe,'示例'].filter(Boolean).join(' · ');
    return `<button class="template-row ${current?.id===t.id?'selected':''}" aria-pressed="${current?.id===t.id}" data-template="${esc(t.id)}" type="button"><span><strong>${esc(t.title)}</strong><small>${esc(label)}</small></span><em>${t.beat_count?`${t.beat_count} 拍`:formatDuration(t.duration_ms)}</em></button>`;
  }).join('')||'<p class="muted">没有匹配的段落</p>';
  all('[data-template]').forEach(b=>b.onclick=()=>selectTemplate(b.dataset.template));
}
function setPhase(next){
  phase=next;
  const busy=phase!=='ready';
  for(const el of [group,filterB,filterZ,$('#recordFile'),...all('[data-template]')])el.disabled=busy;
  $('#recordButton').disabled=!current?.beats_ms||(busy&&phase!=='recording');
  $('#recordButton').textContent=phase==='recording'?'■ 停止录音':'● 开始录音';
  $('#makeReport').disabled=busy||!sampleBuffer||!current?.beats_ms;
  $('#removeTake').hidden=!recordedBlob&&phase!=='recording';
  $('#removeTake').disabled=phase==='analyzing';
}
function resetTake(){
  generation++;
  clearInterval(timer);
  if(mediaRecorder){
    const recorder=mediaRecorder;mediaRecorder=null;
    recorder.onstop=null;
    if(recorder.state!=='inactive')recorder.stop();
    recorder.stream.getTracks().forEach(track=>track.stop());
  }
  replay.pause();replay.removeAttribute('src');replay.load();replay.hidden=true;
  if(recordedUrl)URL.revokeObjectURL(recordedUrl);
  recordedUrl='';recordedBlob=null;sampleBuffer=null;
  $('#timer').textContent='00:00 / '+formatDuration(current?.duration_ms||30000);
  setPhase('ready');
}
async function selectTemplate(id){
  const next=templates.find(t=>t.id===id);
  if(!next||phase!=='ready')return;
  if(current===next&&current.beats_ms){renderList();return;}
  const version=++selection;
  current=next;player.pause();resetTake();
  const rec=recordings.find(t=>t.id===current.recording);
  $('#practiceTitle').textContent=current.title;
  $('#practiceMeta').textContent=[rec?current.label:'跟练示例',...current.bansi,current.zhe,formatDuration(current.duration_ms)].filter(Boolean).join(' · ');
  $('#practiceBadge').textContent=current.verified?'已校模板':rec?'拍点待校':'演示模板 · 待校';
  $('#originalLink').hidden=!rec;
  $('#originalLink').href='listen.html?r='+encodeURIComponent(current.recording||'')+'&part='+current.number;
  $('#annotateLink').href='annotate.html'+(rec?'?id='+encodeURIComponent(id):'');
  player.src=current.audio;
  $('#beatStrip').replaceChildren();
  $('#practiceTips').textContent='正在读取拍点…';
  window.history.replaceState(null,'','?id='+encodeURIComponent(id));
  renderList();setStatus('');
  if(!next.beats_ms){
    try{
      const res=await fetch('data/templates/'+next.file);
      if(!res.ok)throw Error('template');
      const template=await res.json();
      if(template.id!==next.id||!Array.isArray(template.beats_ms)||!template.beats_ms.length)throw Error('beats');
      if(version!==selection)return;
      next.beats_ms=template.beats_ms;
    }catch{
      if(version===selection)$('#practiceTips').textContent='拍点未加载，请再点一次该段。';
      return;
    }
  }
  setPhase(phase);
  $('#beatStrip').innerHTML=current.beats_ms.map((x,i)=>`<i style="left:${x/current.duration_ms*100}%" title="第 ${i+1} 拍 · ${x}ms"></i>`).join('');
  $('#practiceTips').innerHTML=`<p>先听示范，再跟着节奏打 ${formatDuration(current.duration_ms)}。本段有 ${current.beats_ms.length} 个参考拍点。</p>`;
}
group.onchange=()=>{filterB.value=filterZ.value='';renderList();if(visible().length)selectTemplate(visible()[0].id);};
filterB.onchange=filterZ.onchange=()=>{group.value='';renderList();if(visible().length&&!visible().includes(current))selectTemplate(visible()[0].id);};
$('#repeatDemo').onclick=event=>{player.loop=!player.loop;event.currentTarget.setAttribute('aria-pressed',String(player.loop));};
player.ontimeupdate=()=>{
  const n=current?.beats_ms?.findLastIndex(x=>x<=player.currentTime*1000);
  all('#beatStrip i').forEach((el,i)=>el.classList.toggle('playing',i===n));
};
player.onplay=()=>replay.pause();replay.onplay=()=>player.pause();
$('#clearHistory').onclick=()=>{localStorage.removeItem('kb.history');localStorage.removeItem('kb.lastReport');renderHistory();};
$('#removeTake').onclick=()=>{resetTake();setStatus('录音已删除');};
window.addEventListener('pagehide',resetTake);
async function loadTake(blob,fromMic=false){
  const version=generation;
  setPhase('decoding');
  try{
    const ctx=new OfflineAudioContext(1,1,48000);
    const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
    if(version!==generation)return;
    if(audio.duration<(fromMic?14.8:14.99)||audio.duration>(fromMic?31:30.08)){
      setStatus('请选择 15–30 秒的录音。','error');return;
    }
    recordedBlob=blob;recordedUrl=URL.createObjectURL(blob);sampleBuffer=audio;
    replay.src=recordedUrl;replay.hidden=false;
    setStatus('录音已就绪，可以回放。','success');
  }catch{if(version===generation)setStatus('录音无法读取，请换一个文件。','error');}
  finally{if(version===generation)setPhase('ready');}
}
function stopRecording(){
  const recorder=mediaRecorder;
  if(!recorder||recorder.state==='inactive')return;
  clearInterval(timer);setPhase('finishing');recorder.stop();
  recorder.stream.getTracks().forEach(t=>t.stop());
}
async function startRecording(){
  if(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)return setStatus('当前浏览器不能录音，可以导入录音。','error');
  const version=generation;
  let stream;
  setPhase('asking');player.pause();replay.pause();
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(version!==generation){stream.getTracks().forEach(t=>t.stop());return;}
    const recorder=new MediaRecorder(stream),chunks=[];
    resetTake();const take=generation;mediaRecorder=recorder;
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      if(take!==generation)return;
      clearInterval(timer);mediaRecorder=null;
      loadTake(new Blob(chunks,{type:recorder.mimeType}),true);
    };
    recorder.start();recordStart=performance.now();setPhase('recording');setStatus('正在录音…');
    const length=Math.min(30000,Math.max(15000,current.duration_ms));
    timer=setInterval(()=>{
      const elapsed=performance.now()-recordStart;
      $('#timer').textContent=formatDuration(Math.min(length,elapsed))+' / '+formatDuration(length);
      if(elapsed>=length)stopRecording();
    },40);
  }catch{
    stream?.getTracks().forEach(t=>t.stop());
    mediaRecorder=null;setPhase('ready');setStatus('未取得麦克风权限，可以导入录音。','error');
  }
}
$('#recordButton').onclick=()=>{
  if(phase==='ready')return startRecording();
  if(phase==='recording'){
    if(performance.now()-recordStart<15000)return setStatus('录满 15 秒后可停止，或点击删除录音。');
    stopRecording();
  }
};
$('#recordFile').onchange=e=>{
  const file=e.target.files[0];if(!file||phase!=='ready')return;
  e.target.value='';resetTake();loadTake(file);
};
$('#makeReport').onclick=()=>{
  if(!current?.beats_ms||!sampleBuffer||phase!=='ready')return;
  setPhase('analyzing');setStatus('正在对齐拍点…');
  try{
    const sample=detectOnsets(sampleBuffer).filter(t=>t<current.duration_ms);
    if(!sample.length){setStatus('没有检测到拍点，请重新录音。','error');return;}
    const result=buildReport(current,sample);
    saveHistory({...result,template:current,created_at:new Date().toISOString(),record_id:crypto.randomUUID()});
    resetTake();location.href='report.html';
  }catch{setStatus('未能生成报告，请检查浏览器存储权限。','error');}
  finally{setPhase('ready');}
};
async function load(){
  renderHistory();
  try{
    const index=await recordingIndex();
    recordings=index.recordings||[];
    templates=index.templates;
    const chosen=templates.find(t=>t.id===params.get('id'))||templates[0];
    if(!chosen)throw Error('empty');
    fillFilters();group.value=chosen.recording||'demo';
    await selectTemplate(chosen.id);
  }catch{setStatus('模板读取失败，请刷新重试。','error');}
}
load();
