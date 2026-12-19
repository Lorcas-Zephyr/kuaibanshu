const BANSI = ['流水板','垛板','顶板','散板'];
const ZHE = ['中东辙','人辰辙','江阳辙','由求辙','言前辙','遥条辙','梭波辙','发花辙','怀来辙','乜斜辙','一七辙','姑苏辙','灰堆辙'];
const MIN_BEAT_GAP_MS = 120;

function median(values){
  if(!values.length)return 0;
  const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function mean(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:0;}
function std(values){if(values.length<2)return 0;const m=mean(values);return Math.sqrt(mean(values.map(v=>(v-m)**2)));}
function cleanBeats(values){
  const out=[];
  for(const value of values.map(Number).filter(Number.isFinite).map(Math.round).sort((a,b)=>a-b)){
    if(value<0)continue;
    if(!out.length||value-out[out.length-1]>=MIN_BEAT_GAP_MS)out.push(value);
  }
  return out;
}
function signalEnergy(signal, frameSize, hop){
  const result=[];
  for(let start=0;start+frameSize<=signal.length;start+=hop){
    let sum=0;for(let i=0;i<frameSize;i++){const v=signal[start+i];sum+=v*v;}
    result.push(Math.sqrt(sum/frameSize));
  }
  return result;
}
// Emphasize brief attacks over the sustained vowels in a spoken performance.
// Each frame is 2 ms; the local median covers 70 ms around a candidate.
function boardAttacks(signal,sampleRate,spacing){
  const step=Math.max(1,Math.round(sampleRate*.002));
  const levels=[],peaks=[];
  for(let start=0;start<signal.length;start+=step){
    let peak=0,at=start,power=0;
    const end=Math.min(start+step,signal.length);
    for(let i=Math.max(start,2);i<end;i++){
      const v=Math.abs(signal[i]-2*signal[i-1]+signal[i-2]);
      power+=v*v;
      if(v>peak){peak=v;at=i;}
    }
    levels.push(.55*Math.sqrt(power/step)+.12*peak);
    peaks.push(Math.round(at*1000/sampleRate));
  }
  const ordered=[...levels].sort((a,b)=>a-b);
  const reference=ordered[Math.floor(ordered.length*.999)]||ordered.at(-1)||0;
  const threshold=Math.max(1e-6,reference*.195);
  const candidates=[];
  for(let i=0;i<levels.length;i++){
    if(levels[i]<threshold)continue;
    const local=levels.slice(Math.max(0,i-17),i+18);
    if(levels[i]<Math.max(...levels.slice(Math.max(0,i-8),i+9)))continue;
    if(levels[i]>2.65*median(local))candidates.push(i);
  }
  // Suppress weaker echoes without moving the surviving beat to the start of a window.
  const selected=[],blocked=new Uint8Array(Math.ceil(signal.length*1000/sampleRate));
  const gap=Math.max(MIN_BEAT_GAP_MS,Math.round(spacing));
  candidates.sort((a,b)=>levels[b]-levels[a]);
  for(const i of candidates){
    const ms=peaks[i];
    if(ms>=blocked.length||blocked[ms])continue;
    selected.push(ms);
    blocked.fill(1,Math.max(0,ms-gap+1),ms+gap);
  }
  return selected.sort((a,b)=>a-b);
}
export function detectOnsetsFromSignal(signal,sampleRate,{minIntervalMs=MIN_BEAT_GAP_MS}={}){
  if(sampleRate>=16000)return boardAttacks(signal,sampleRate,minIntervalMs);
  const frameSize=1024,hop=256,energy=signalEnergy(signal,frameSize,hop);
  if(energy.length<3)return [];
  const base=median(energy), spread=std(energy), threshold=Math.max(base*0.04,spread*0.32);
  const novelty=energy.map((v,i)=>i?Math.max(0,v-energy[i-1]):0);
  const candidates=[];
  for(let i=1;i<novelty.length-1;i++){
    if(novelty[i]>=novelty[i-1]&&novelty[i]>=novelty[i+1]&&novelty[i]>threshold){
      candidates.push({ms:(i*hop/sampleRate)*1000,score:novelty[i]});
    }
  }
  const selected=[];
  for(const item of candidates){
    const previous=selected[selected.length-1];
    if(!previous||item.ms-previous.ms>=minIntervalMs)selected.push(item);
    else if(item.score>previous.score)selected[selected.length-1]=item;
  }
  return cleanBeats(selected.map(x=>x.ms));
}
export function audioBufferToMono(buffer){
  const length=buffer.length,channels=buffer.numberOfChannels;
  const mono=new Float32Array(length);
  for(let c=0;c<channels;c++){const data=buffer.getChannelData(c);for(let i=0;i<length;i++)mono[i]+=data[i]/channels;}
  return mono;
}
export function detectOnsets(buffer,options={}){return detectOnsetsFromSignal(audioBufferToMono(buffer),buffer.sampleRate,options);}

export function alignBeats(templateBeats,sampleBeats,{band=2,skipCost=180}={}){
  const t=cleanBeats(templateBeats),s=cleanBeats(sampleBeats);
  if(!t.length||!s.length)return {templateBeats:t,sampleBeats:s,matches:[],missing:t.map((_,i)=>i),extra:s.map((_,i)=>i)};
  const tr=t,sr=s,n=t.length,m=s.length,bandAllows=(i,j)=>Math.abs(i/Math.max(1,n)-j/Math.max(1,m))<=(band/Math.max(n,m))+(1/Math.max(n,m));
  const dp=Array.from({length:n+1},()=>Array(m+1).fill(Infinity));
  const from=Array.from({length:n+1},()=>Array(m+1).fill(null));dp[0][0]=0;
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    if(i===0&&j===0)continue;
    if(i>0&&j>0&&bandAllows(i,j)){
      const cost=dp[i-1][j-1]+Math.abs(tr[i-1]-sr[j-1]);
      if(cost<dp[i][j]){dp[i][j]=cost;from[i][j]=['match',i-1,j-1];}
    }
    if(i>0&&dp[i-1][j]+skipCost<dp[i][j]){dp[i][j]=dp[i-1][j]+skipCost;from[i][j]=['missing',i-1,null];}
    if(j>0&&dp[i][j-1]+skipCost<dp[i][j]){dp[i][j]=dp[i][j-1]+skipCost;from[i][j]=['extra',null,j-1];}
  }
  const matches=[],missing=[],extra=[];let i=n,j=m;
  while(i||j){const step=from[i][j];if(!step)break;const [type,ti,sj]=step;if(type==='match')matches.push({templateIndex:ti,sampleIndex:sj,offsetMs:sr[sj]-tr[ti]});else if(type==='missing')missing.push(ti);else extra.push(sj);i-=type==='extra'?0:1;j-=type==='missing'?0:1;}
  matches.reverse();missing.reverse();extra.reverse();
  return {templateBeats:t,sampleBeats:s,matches,missing,extra,cost:dp[n][m]};
}
export function buildReport(template,sampleBeats){
  const alignment=alignBeats(template.beats_ms,sampleBeats);
  const offsets=alignment.matches.map(m=>m.offsetMs);
  const adjacentMatches=alignment.matches.slice(1).map((m,i)=>({previous:alignment.matches[i],current:m})).filter(pair=>pair.current.templateIndex===pair.previous.templateIndex+1&&pair.current.sampleIndex===pair.previous.sampleIndex+1);
  const iois=adjacentMatches.map(({previous,current})=>{
    const t1=alignment.templateBeats[current.templateIndex],t0=alignment.templateBeats[previous.templateIndex];
    const s1=alignment.sampleBeats[current.sampleIndex],s0=alignment.sampleBeats[previous.sampleIndex];
    return (s1-s0)-(t1-t0);
  });
  const report={segment_id:template.id,report:{offset_mean_ms:Number(mean(offsets.map(x=>Math.abs(x))).toFixed(1)),offset_max_ms:offsets.length?Math.max(...offsets.map(x=>Math.abs(x))):0,jitter_ms:Number(std(iois).toFixed(1)),completeness:Number((alignment.matches.length/Math.max(1,alignment.templateBeats.length)).toFixed(2)),missing:alignment.missing.length,extra:alignment.extra.length,next_step:''},alignment};
  report.report.next_step=adviceFor(report.report);
  return report;
}
export function adviceFor(metrics){
  if(metrics.completeness<0.7)return '先慢速 0.5x 练习，优先补齐漏掉的拍点。';
  if(metrics.jitter_ms>70)return '先练合节奏，保持每拍间隔均匀，不要越打越快。';
  if(metrics.offset_mean_ms>60)return '从第一拍重新起板，先把落点放在拍点上。';
  if(metrics.offset_max_ms>100)return '找出偏差最大的拍，单独慢练这一拍再连回整段。';
  return '保持现在的速度，再练一遍并尝试让每拍更稳。';
}
export function validateSegment(segment){
  const errors=[];const need=(key,condition,message)=>{if(!condition)errors.push(message||`${key} 无效`);};
  need('id',typeof segment?.id==='string'&&segment.id.length>0,'缺少 id');
  need('title',typeof segment?.title==='string'&&segment.title.length>0,'缺少 title');
  need('audio',typeof segment?.audio==='string'&&segment.audio.length>0,'缺少 audio');
  need('duration_ms',Number.isInteger(segment?.duration_ms)&&segment.duration_ms>=0,'duration_ms 必须是非负整数');
  need('bansi',Array.isArray(segment?.bansi)&&segment.bansi.length>0&&segment.bansi.every(x=>BANSI.includes(x)),'板式只能从枚举中选择');
  need('zhe',ZHE.includes(segment?.zhe),'辙韵只能从十三辙中选择');
  need('jushi',Array.isArray(segment?.jushi)&&segment.jushi.every(x=>Number.isInteger(x.idx)&&Number.isInteger(x.start_ms)&&Number.isInteger(x.end_ms)&&x.start_ms>=0&&x.start_ms<=x.end_ms&&x.end_ms<=segment.duration_ms),'句式区间无效');
  need('qikou',Array.isArray(segment?.qikou)&&segment.qikou.every(x=>Number.isInteger(x)&&x>=0&&x<segment.beats_ms?.length),'气口必须是有效的拍点序号');
  need('beats_ms',Array.isArray(segment?.beats_ms)&&segment.beats_ms.length>0&&segment.beats_ms.every(x=>Number.isInteger(x)&&x<segment.duration_ms)&&JSON.stringify(segment.beats_ms)===JSON.stringify(cleanBeats(segment.beats_ms)),'beats_ms 必须是音频范围内、升序且间隔不小于 120ms 的整数数组');
  need('verified',typeof segment?.verified==='boolean','verified 必须是布尔值');
  return {valid:errors.length===0,errors};
}
export function templateFrom(segment){return {id:segment.id,title:segment.title,beats_ms:cleanBeats(segment.beats_ms)};}
export function compareBeats(first,second,toleranceMs=40){
  const a=cleanBeats(first),b=cleanBeats(second),alignment=alignBeats(a,b),paired=alignment.matches.map(m=>({...m,deltaMs:Math.abs(m.offsetMs)}));
  const accepted=paired.filter(x=>x.deltaMs<=toleranceMs),denominator=Math.max(a.length,b.length);
  return {consistency:Number((accepted.length/Math.max(1,denominator)).toFixed(4)),matched:accepted.length,unmatchedA:alignment.missing.map(i=>({index:i,ms:a[i],otherMs:null,deltaMs:null})),unmatchedB:alignment.extra.map(i=>({index:i,ms:null,otherMs:b[i],deltaMs:null})),outsideTolerance:paired.filter(x=>x.deltaMs>toleranceMs).map(x=>({index:x.templateIndex,ms:a[x.templateIndex],otherMs:b[x.sampleIndex],deltaMs:x.deltaMs})),matches:paired};
}
export function formatDuration(ms){const sec=Math.max(0,Math.floor(ms/1000));return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;}
export {BANSI,ZHE,MIN_BEAT_GAP_MS,cleanBeats};
