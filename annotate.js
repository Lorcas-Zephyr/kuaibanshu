import {BANSI,ZHE,detectOnsets,templateFrom,validateSegment,formatDuration} from './studio-core.js?v=audio1219';

const main=document.querySelector('#main');
const $=s=>document.querySelector(s);const all=s=>[...document.querySelectorAll(s)];
let files=[],activeIndex=-1,buffer=null,objectUrl='',beats=[],selectedBeat=-1,selectionVersion=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shell=`<div class="studio-head"><div><span class="eyebrow">A / 板式基因库</span><h1>把一段快板，标成可复用的拍点。</h1><p>导入音频，自动生成起音初稿，再人工校对并导出段 JSON 与陪练模板。</p></div><a class="out" href="practice.html">去打板陪练 →</a></div>
<section class="studio-grid annotate-grid"><aside class="studio-sidebar panel"><div class="studio-section-title"><h2>音频入库</h2><span id="fileCount">0 段</span></div><label class="cut-label" for="recordingCut">原声选段</label><select id="recordingCut" class="track-select"><option value="">选择曲目与段落</option></select><a id="practiceCut" class="out" href="practice.html" hidden>陪练这一段 →</a><label class="dropzone" id="dropzone"><input id="audioFiles" type="file" accept="audio/wav,audio/mpeg,.wav,.mp3" multiple><strong>拖入 wav / mp3</strong><small>也可以点击选择音频</small></label><div id="fileList" class="file-list"></div><a class="out" href="data-segment.schema.json" target="_blank" rel="noopener">查看 JSON Schema ↗</a></aside>
<section class="annotate-workspace"><div class="panel waveform-panel"><div class="studio-section-title"><div><h2 id="audioTitle">还没有选择音频</h2><p id="audioMeta" class="muted">先导入一个音频文件</p></div><audio id="annotateAudio" controls preload="metadata"></audio></div><div class="wave-wrap"><canvas id="waveform" width="1200" height="260"></canvas><div id="waveHint" class="wave-hint">点击波形添加拍点 · 选中拍点后按 Delete 删除、←/→ 微调 10ms</div></div><div class="tool-row"><button class="btn" id="autoDetect">自动检测起音</button><button class="btn outline" id="addBeat">在当前时间加拍</button><button class="btn outline" id="clearBeats">清空拍点</button><span id="beatSummary" class="tool-status">0 个拍点</span></div><div id="beatTable" class="beat-table"></div></div>
<div class="panel"><div class="studio-section-title"><h2>结构标注</h2><span id="verifiedBadge" class="proof">待校</span></div><div class="form-grid"><label>段 ID<input id="segmentId" placeholder="KB-001"></label><label>标题<input id="segmentTitle" placeholder="武松打虎"></label><label>辙韵<select id="zheSelect"><option value="">选择辙韵</option>${ZHE.map(x=>`<option>${x}</option>`).join('')}</select></label><label>气口（0 起始拍点序号）<input id="qikouInput" placeholder="7, 17, 27"></label></div><fieldset><legend>板式（可多选）</legend><div class="check-grid">${BANSI.map(x=>`<label><input type="checkbox" name="bansi" value="${x}">${x}</label>`).join('')}</div></fieldset><div class="studio-section-title sub-title"><h3>句式区间</h3><button class="out" id="addJushi" type="button">+ 添加一句</button></div><div id="jushiRows" class="jushi-rows"></div><label class="verify-check"><input type="checkbox" id="verified"> 我已人工校对拍点</label><div class="tool-row"><button class="btn" id="validateJson">校验 JSON</button><button class="btn outline" id="exportSegment">导出段 JSON</button><button class="btn outline" id="exportTemplate">导出陪练模板</button></div><p id="validationMessage" class="studio-status" role="status"></p></div>
<div class="panel compare-panel"><div class="studio-section-title"><h2>一致性对比</h2><span>±40ms</span></div><p class="muted">上传另一份标注 JSON，比较两份拍点是否一致。</p><input id="compareFile" type="file" accept="application/json,.json"><button class="btn outline" id="compareBtn" type="button">计算一致率</button><p id="compareResult" class="studio-status"></p></div></section></section>`;
main.innerHTML=shell;

function status(message,kind=''){const el=$('#validationMessage');el.textContent=message;el.className=`studio-status ${kind}`;}
function currentFile(){return files[activeIndex];}
function defaultId(file){return `KB-${String(files.filter(item=>!item.cutId).findIndex(item=>item.file===file)+1).padStart(3,'0')}`;}
function probeDuration(item){return new Promise(resolve=>{const audio=new Audio(),url=URL.createObjectURL(item.file);audio.preload='metadata';audio.onloadedmetadata=()=>{item.duration=audio.duration;URL.revokeObjectURL(url);renderFiles();resolve();};audio.onerror=()=>{URL.revokeObjectURL(url);item.duration=0;resolve();};audio.src=url;});}
async function decode(file){const ctx=new OfflineAudioContext(1,1,48000);const buf=await ctx.decodeAudioData(await file.arrayBuffer());return buf;}
function drawWave(){
 const canvas=$('#waveform'),ctx=canvas.getContext('2d'),dpr=devicePixelRatio||1,w=canvas.clientWidth||900,h=canvas.clientHeight||260;canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);ctx.fillStyle='#f8f1e3';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d8cbb2';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
 if(!buffer){return;}
 const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/w));ctx.strokeStyle='#31554c';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<w;x++){let min=1,max=-1;const start=x*step;for(let i=0;i<step&&start+i<data.length;i++){const v=data[start+i];min=Math.min(min,v);max=Math.max(max,v);}ctx.moveTo(x,h/2+min*h*.38);ctx.lineTo(x,h/2+max*h*.38);}ctx.stroke();
 beats.forEach((ms,i)=>{const x=(ms/(buffer.duration*1000))*w;ctx.strokeStyle=i===selectedBeat?'#b63825':'#d26c47';ctx.lineWidth=i===selectedBeat?3:1.5;ctx.beginPath();ctx.moveTo(x,18);ctx.lineTo(x,h-18);ctx.stroke();ctx.fillStyle=i===selectedBeat?'#b63825':'#d26c47';ctx.beginPath();ctx.arc(x,18,4,0,Math.PI*2);ctx.fill();});
}
function renderBeats(){
 $('#beatSummary').textContent=`${beats.length} 个拍点`;
 $('#beatTable').innerHTML=beats.length?beats.map((ms,i)=>`<button class="beat-chip ${i===selectedBeat?'selected':''}" data-beat="${i}" type="button"><b>${i+1}</b><span>${ms} ms</span></button>`).join(''):'<span class="muted">还没有拍点</span>';
 all('[data-beat]').forEach(b=>b.onclick=()=>{selectedBeat=Number(b.dataset.beat);drawWave();renderBeats();});drawWave();
}
function renderFiles(){
 $('#fileCount').textContent=`${files.length} 段`;
 $('#fileList').innerHTML=files.map((item,i)=>`<button class="file-row ${i===activeIndex?'selected':''}" data-file="${i}" type="button"><span>${esc(item.segment?.title||item.file.name)}</span><small>${item.duration?formatDuration(item.duration*1000):'读取中…'}</small></button>`).join('');
 all('[data-file]').forEach(b=>b.onclick=()=>selectFile(Number(b.dataset.file)));
}
const cuts=$('#recordingCut');
const player=$('#annotateAudio');
let cutRequest=0;
function saveDraft(){
  if(currentFile()&&buffer)currentFile().segment=metadata();
}
async function selectFile(index){
  if(!files[index])return;
  cutRequest++;
  if(index===activeIndex&&buffer)return;
  saveDraft();
  const version=++selectionVersion;
  activeIndex=index;
  const item=currentFile();
  buffer=null;beats=[];selectedBeat=-1;
  cuts.value=item.cutId||'';
  $('#practiceCut').hidden=!item.cutId;
  $('#practiceCut').href='practice.html?id='+encodeURIComponent(item.cutId||'');
  if(location.protocol!=='file:')window.history.replaceState(null,'',location.pathname+(item.cutId?'?id='+encodeURIComponent(item.cutId):''));
  player.pause();
  if(objectUrl)URL.revokeObjectURL(objectUrl);
  objectUrl=URL.createObjectURL(item.file);
  player.src=objectUrl;
  $('#audioTitle').textContent=item.segment?.title||item.file.name;
  $('#audioMeta').textContent='正在读取音频…';
  status('');renderFiles();renderBeats();setMeta(item);
  try{
    const decoded=await decode(item.file);
    if(version!==selectionVersion)return;
    buffer=decoded;item.duration=buffer.duration;
    $('#audioMeta').textContent=`${formatDuration(buffer.duration*1000)} · ${buffer.sampleRate} Hz`;
    beats=[...(item.segment?.beats_ms||[])];
    setMeta(item);renderFiles();renderBeats();
  }catch{
    if(version!==selectionVersion)return;
    $('#audioMeta').textContent='该文件无法解码，请换 wav / mp3 文件。';
  }
}
async function openCut(meta){
  const request=++cutRequest;
  if(!meta)return;
  const index=files.findIndex(item=>item.cutId===meta.id);
  if(index!==-1)return selectFile(index);
  status('正在读取选段…');
  try{
    const [audioRes,beatsRes]=await Promise.all([fetch(meta.audio),fetch('data/templates/'+meta.file)]);
    if(!audioRes.ok||!beatsRes.ok)throw Error('clip');
    const [audio,template]=await Promise.all([audioRes.blob(),beatsRes.json()]);
    if(request!==cutRequest)return;
    if(template.id!==meta.id||!template.beats_ms?.length)throw Error('beats');
    const segment={id:meta.id,title:meta.title,audio:meta.audio,duration_ms:meta.duration_ms,
      bansi:meta.bansi,zhe:meta.zhe,verified:false,beats_ms:template.beats_ms,qikou:[],jushi:[]};
    files.push({cutId:meta.id,file:new File([audio],meta.id+'.mp3',{type:'audio/mpeg'}),duration:meta.duration_ms/1000,segment});
    await selectFile(files.length-1);
  }catch{
    if(request===cutRequest){cuts.value=currentFile()?.cutId||'';status('选段加载失败，请重试。','error');}
  }
}
async function loadCuts(){
  const requested=new URLSearchParams(location.search).get('id');
  try{
    const {recordings,templates}=await recordingIndex();
    const available=templates.filter(t=>t.recording);
    for(const rec of recordings){
      const group=document.createElement('optgroup');group.label=rec.title;
      for(const cut of available.filter(t=>t.recording===rec.id))group.append(new Option(cut.title+' · '+cut.label,cut.id));
      cuts.append(group);
    }
    cuts.onchange=()=>openCut(available.find(t=>t.id===cuts.value));
    if(requested&&activeIndex===-1){cuts.value=requested;await cuts.onchange();}
  }catch{cuts.disabled=true;cuts.options[0].textContent='原声目录暂不可用';}
}
loadCuts();
function updateVerified(){const ok=$('#verified').checked;$('#verifiedBadge').textContent=ok?'已校':'待校';$('#verifiedBadge').classList.toggle('is-verified',ok);}
function setMeta(item){$('#segmentId').value=item.segment?.id||defaultId(item.file);$('#segmentTitle').value=item.segment?.title||item.file.name.replace(/\.[^.]+$/,'');$('#zheSelect').value=item.segment?.zhe??'';$('#qikouInput').value=(item.segment?.qikou||[]).join(', ');all('[name=bansi]').forEach(x=>x.checked=(item.segment?.bansi||[]).includes(x.value));$('#verified').checked=Boolean(item.segment?.verified);updateVerified();renderJushi(item.segment?.jushi||[{idx:1,start_ms:0,end_ms:Math.round((buffer?.duration||0)*1000)}]);}
$('#verified').addEventListener('change',updateVerified);
function markDraft(){$('#verified').checked=false;updateVerified();}
function renderJushi(rows){$('#jushiRows').innerHTML=rows.map((row,i)=>`<div class="jushi-row"><input data-jushi="idx" value="${row.idx??i+1}" type="number" min="1"><input data-jushi="start_ms" value="${row.start_ms??0}" type="number" min="0"><input data-jushi="end_ms" value="${row.end_ms??0}" type="number" min="0"><button data-remove-jushi="${i}" type="button" aria-label="删除句式">×</button></div>`).join('');all('[data-remove-jushi]').forEach(b=>b.onclick=()=>{b.parentElement.remove();});}
function metadata(){return {id:$('#segmentId').value.trim(),title:$('#segmentTitle').value.trim(),audio:currentFile()?.segment?.audio||(currentFile()?`audio/${currentFile().file.name}`:''),duration_ms:Math.round((buffer?.duration||0)*1000),bansi:all('[name=bansi]:checked').map(x=>x.value),zhe:$('#zheSelect').value,jushi:all('.jushi-row').map(row=>{const inputs=row.querySelectorAll('[data-jushi]');return Object.fromEntries([...inputs].map(x=>[x.dataset.jushi,Number(x.value)]));}),qikou:$('#qikouInput').value.split(/[，,]/).map(x=>x.trim()).filter(Boolean).map(Number),beats_ms:beats,verified:$('#verified').checked};}
function download(name,data){const blob=new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);}
async function addFiles(list){const added=list.filter(file=>/\.(wav|mp3)$/i.test(file.name)||['audio/wav','audio/mpeg','audio/mp3'].includes(file.type));const start=files.length;files.push(...added.map(file=>({file})));renderFiles();await Promise.all(files.slice(start).map(probeDuration));if(activeIndex<0&&files.length)await selectFile(0);}
$('#audioFiles').addEventListener('change',async e=>{await addFiles([...e.target.files]);e.target.value='';});
$('#dropzone').addEventListener('dragover',e=>{e.preventDefault();$('#dropzone').classList.add('dragging');});$('#dropzone').addEventListener('dragleave',()=>$('#dropzone').classList.remove('dragging'));$('#dropzone').addEventListener('drop',async e=>{e.preventDefault();$('#dropzone').classList.remove('dragging');await addFiles([...e.dataTransfer.files]);});
$('#autoDetect').onclick=async()=>{if(!buffer)return status('请先选择音频','error');$('#autoDetect').disabled=true;status('正在检测起音…');await new Promise(r=>setTimeout(r,10));markDraft();beats=detectOnsets(buffer);selectedBeat=-1;renderBeats();status(`检测到 ${beats.length} 个起音，请人工校对。`,'success');$('#autoDetect').disabled=false;};
$('#addBeat').onclick=()=>{if(!buffer)return;const now=Math.round($('#annotateAudio').currentTime*1000);if(now<Math.round(buffer.duration*1000)&&!beats.some(x=>Math.abs(x-now)<120)){markDraft();beats.push(now);beats.sort((a,b)=>a-b);selectedBeat=beats.indexOf(now);renderBeats();}};
$('#clearBeats').onclick=()=>{markDraft();beats=[];selectedBeat=-1;renderBeats();};
$('#waveform').addEventListener('click',e=>{if(!buffer)return;const r=e.currentTarget.getBoundingClientRect(),ms=Math.round(((e.clientX-r.left)/r.width)*buffer.duration*1000);const near=beats.findIndex(x=>Math.abs(x-ms)<16);if(near>=0)selectedBeat=near;else if(ms<Math.round(buffer.duration*1000)&&!beats.some(x=>Math.abs(x-ms)<120)){markDraft();beats.push(ms);beats.sort((a,b)=>a-b);selectedBeat=beats.indexOf(ms);}renderBeats();});
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select')||(e.target.closest('button')&&!e.target.closest('.beat-chip')))return;if(selectedBeat<0)return;if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();markDraft();beats.splice(selectedBeat,1);selectedBeat=Math.min(selectedBeat,beats.length-1);renderBeats();}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const delta=e.key==='ArrowLeft'?-10:10;const next=Math.max(0,beats[selectedBeat]+delta);const prev=beats[selectedBeat-1],following=beats[selectedBeat+1];if((prev===undefined||next-prev>=120)&&(following===undefined||following-next>=120)){if(!buffer||next>=Math.round(buffer.duration*1000))return;markDraft();beats[selectedBeat]=next;renderBeats();}}});
$('#annotateAudio').addEventListener('timeupdate',drawWave);window.addEventListener('resize',drawWave);
$('#addJushi').onclick=()=>{const rows=all('.jushi-row');const last=rows.at(-1);const end=last?Number(last.querySelector('[data-jushi=end_ms]').value):Math.round((buffer?.duration||0)*1000);renderJushi([...metadata().jushi,{idx:rows.length+1,start_ms:end,end_ms:Math.round((buffer?.duration||0)*1000)}]);};
$('#validateJson').onclick=()=>{const result=validateSegment(metadata());status(result.valid?'JSON 校验通过。':result.errors.join('；'),result.valid?'success':'error');};
$('#exportSegment').onclick=()=>{const data=metadata(),result=validateSegment(data);if(!result.valid)return status(result.errors.join('；'),'error');download(`${data.id}.json`,data);status('段 JSON 已导出。','success');};
$('#exportTemplate').onclick=()=>{const data=metadata();if(!buffer||!data.id||!data.title||!beats.length||beats.at(-1)>=data.duration_ms)return status('请检查段 ID、标题和拍点。','error');download(`${data.id}-template.json`,templateFrom(data));status('陪练模板已导出。','success');};
$('#compareBtn').onclick=async()=>{const file=$('#compareFile').files[0];if(!file)return;try{const {compareBeats}=await import('./studio-core.js?v=audio1219');const other=JSON.parse(await file.text());const result=compareBeats(metadata().beats_ms,other.beats_ms||[]);const rows=[...result.unmatchedA.map(x=>`本段第 ${x.index+1} 拍 ${x.ms}ms 无对应拍`),...result.unmatchedB.map(x=>`对照第 ${x.index+1} 拍 ${x.otherMs}ms 无对应拍`),...result.outsideTolerance.map(x=>`本段第 ${x.index+1} 拍与对照相差 ${x.deltaMs}ms`)];$('#compareResult').textContent=`一致率 ${Math.round(result.consistency*100)}% · 容差内 ${result.matched} 拍 · ${rows.slice(0,8).join('；')||'未发现超出容差的拍点'}`;}catch{$('#compareResult').textContent='JSON 读取失败。';}};
renderFiles();renderBeats();
