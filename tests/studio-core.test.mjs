import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BANSI,ZHE,cleanBeats,detectOnsetsFromSignal,alignBeats,buildReport,adviceFor,validateSegment,templateFrom,compareBeats} from '../studio-core.js';
test('validate segment schema enums and beat spacing',()=>{
 const good={id:'KB-001',title:'测试',audio:'a.mp3',duration_ms:30000,bansi:['流水板'],zhe:'江阳辙',jushi:[{idx:1,start_ms:0,end_ms:1000}],qikou:[1],beats_ms:[0,500,1000],verified:false};
 assert.equal(validateSegment(good).valid,true);assert.deepEqual(templateFrom(good),{id:'KB-001',title:'测试',beats_ms:[0,500,1000]});
 assert.equal(validateSegment({...good,bansi:['乱板']}).valid,false);assert.equal(validateSegment({...good,beats_ms:[0,50,500]}).valid,false);assert.equal(BANSI.length,4);assert.equal(ZHE.length,13);
});
test('onset detector finds separated synthetic attacks',()=>{
 const sr=1000,signal=new Float32Array(5000);for(const t of [500,1500,2600,3900])for(let i=0;i<30;i++)signal[t+i]=Math.sin(i)*.8;
 const found=detectOnsetsFromSignal(signal,sr,{minIntervalMs:120});assert.ok(found.length>=3);assert.ok(found.every((x,i)=>i===0||x-found[i-1]>=120));
});
test('DTW-like alignment produces metrics and advice',()=>{
 const template={id:'KB-001',beats_ms:[0,500,1000,1500,2000]};const result=buildReport(template,[0,530,1040,1530,2000]);
 assert.equal(result.report.completeness,1);assert.equal(result.report.missing,0);assert.ok(result.report.offset_mean_ms>0);assert.ok(result.alignment.matches.length===5);assert.match(adviceFor({completeness:.5,jitter_ms:0,offset_mean_ms:0,offset_max_ms:0}),/漏/);
 const aligned=alignBeats([0,500,1000],[0,500]);assert.equal(aligned.missing.length,1);
});

test('comparison is monotonic and uses the signed offset while reporting absolute mean',()=>{
 const result=buildReport({id:'KB',beats_ms:[100,600,1100,1600]},[200,700,1200,1700]);assert.equal(result.report.offset_mean_ms,100);assert.equal(result.alignment.matches[0].offsetMs,100);
 const compared=compareBeats([0,500,1000],[20,500,1200],40);assert.equal(compared.consistency,0.6667);assert.equal(compared.outsideTolerance[0].deltaMs,200);
});



test('30-second onset draft is generated within the P0 two-second budget',()=>{
 const sr=48000,signal=new Float32Array(sr*30);for(let t=sr/2;t<signal.length;t+=sr/2)for(let i=0;i<900;i++)signal[t+i]=Math.sin(i)*.9;
 const start=performance.now(),beats=detectOnsetsFromSignal(signal,sr);assert.ok(beats.length>=20);assert.ok(performance.now()-start<2000);
});
test('practice guidance has separate rules for completeness, timing stability, mean offset and a single late beat',()=>{
 assert.match(adviceFor({completeness:.5,jitter_ms:0,offset_mean_ms:0,offset_max_ms:0}),/漏/);
 assert.match(adviceFor({completeness:1,jitter_ms:80,offset_mean_ms:10,offset_max_ms:20}),/合节奏/);
 assert.match(adviceFor({completeness:1,jitter_ms:10,offset_mean_ms:70,offset_max_ms:90}),/第一拍/);
 assert.match(adviceFor({completeness:1,jitter_ms:10,offset_mean_ms:10,offset_max_ms:120}),/偏差最大的拍/);
});


test('all bundled segment examples pass the segment JSON contract',async()=>{
 for(const id of ['KB-001','KB-002','KB-003']){const data=JSON.parse(await readFile(new URL(`../data/segments/${id}.json`,import.meta.url),'utf8'));const result=validateSegment(data);assert.equal(result.valid,true,`${id}: ${result.errors.join(',')}`);}
});
