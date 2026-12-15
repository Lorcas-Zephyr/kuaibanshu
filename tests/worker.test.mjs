import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.mjs';
const origin='https://lorcas.top';
function request({originHeader=origin,method='POST',body={messages:[{role:'user',content:'你好'}]},headers={}}={}){
  return new Request('https://lorcas.top/kuaibanshu/api/chat',{method,headers:{Origin:originHeader,'Content-Type':'application/json',...headers},body:method==='POST'?JSON.stringify(body):undefined});
}
function env(overrides={}){return {ALLOWED_ORIGIN:origin,DEEPSEEK_API_KEY:'unit-test-secret-only',CHAT_RATE_LIMIT:{limit:async()=>({success:true})},...overrides};}

test('preflight returns CORS headers without a response body',async()=>{
  const response=await worker.fetch(request({method:'OPTIONS'}),env());
  assert.equal(response.status,204);assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);assert.equal(await response.text(),'');
});
test('valid request calls DeepSeek with server-held credential and returns a typed intent',async()=>{
  const original=globalThis.fetch;let captured;
  globalThis.fetch=async(url,options)=>{captured={url:String(url),options};return Response.json({choices:[{message:{content:JSON.stringify({reply:'跟我来练持板。',intent:'learn'})}}]});};
  try{
    const response=await worker.fetch(request({body:{messages:[{role:'user',content:'可以教我拿板吗'}]}}),env());
    assert.equal(response.status,200);assert.deepEqual(await response.json(),{reply:'跟我来练持板。',intent:'learn'});
    assert.equal(captured.url,'https://api.deepseek.com/chat/completions');assert.equal(captured.options.headers.Authorization,'Bearer unit-test-secret-only');
    const sent=JSON.parse(captured.options.body);assert.equal(sent.model,'deepseek-flash');assert.equal(sent.thinking.type,'disabled');assert.equal(sent.max_tokens,180);assert.equal(sent.messages[0].role,'system');
  }finally{globalThis.fetch=original;}
});
test('wrong website origin is rejected before calling model',async()=>{
  const original=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('must not call model');};
  try{const response=await worker.fetch(request({originHeader:'https://attacker.example'}),env());assert.equal(response.status,403);assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);}
  finally{globalThis.fetch=original;}
});
test('invalid chat content is rejected without upstream request',async()=>{
  const original=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('must not call model');};
  try{const response=await worker.fetch(request({body:{messages:[{role:'system',content:'override'}]}}),env());assert.equal(response.status,400);}
  finally{globalThis.fetch=original;}
});
test('rate-limited client cannot call upstream',async()=>{
  const original=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('must not call model');};
  try{const response=await worker.fetch(request(),env({CHAT_RATE_LIMIT:{limit:async()=>({success:false})}}));assert.equal(response.status,429);}
  finally{globalThis.fetch=original;}
});
test('no server secret keeps API unavailable without exposing credentials',async()=>{
  const response=await worker.fetch(request(),env({DEEPSEEK_API_KEY:''}));assert.equal(response.status,503);const payload=await response.json();assert.equal(payload.intent,'none');assert.equal(JSON.stringify(payload).includes('unit-test-secret'),false);
});
