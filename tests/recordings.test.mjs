import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import {MIN_BEAT_GAP_MS} from '../studio-core.js';

const file = name => new URL('../'+name, import.meta.url);
const json = async name => JSON.parse(await readFile(file(name), 'utf8'));
const {recordings, templates} = await json('data/templates/index.json');

test('originals have unique IDs and every practice clip has a parent',()=>{
  assert.equal(new Set(recordings.map(x=>x.id)).size,recordings.length);
  assert.equal(new Set(templates.map(x=>x.id)).size,templates.length);
  for(const clip of templates.filter(t=>t.recording)){
    assert.ok(recordings.some(r=>r.id===clip.recording));
  }
});
for(const track of recordings){
  test(track.title+' covers the whole recording with consecutive playable sections',async()=>{
    assert.ok((await stat(file(track.audio))).size>0);
    let offset=0;
    const clips=templates.filter(c=>c.recording===track.id);
    for(const [i,clip] of clips.entries()){
      assert.equal(clip.number,i+1);
      assert.equal(clip.start_ms,offset);
      assert.ok(clip.duration_ms>=15000 && clip.duration_ms<=30000);
      assert.ok((await stat(file(clip.audio))).size>0);
      const template=await json('data/templates/'+clip.file);
      assert.deepEqual(Object.keys(template).sort(),['beats_ms','id','title']);
      assert.equal(template.id,clip.id);
      assert.equal(template.title,clip.title);
      const beats=template.beats_ms;
      assert.ok(beats.length>0);
      assert.equal(clip.beat_count,beats.length);
      for(const [j,t] of beats.entries()){
        assert.ok(Number.isInteger(t)&&t>=0&&t<clip.duration_ms);
        if(j)assert.ok(t-beats[j-1]>=MIN_BEAT_GAP_MS);
      }
      offset+=clip.duration_ms;
    }
    assert.equal(offset,track.duration_ms);
  });
}
