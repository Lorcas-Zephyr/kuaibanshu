const ALLOWED_INTENTS = new Set(['none', 'listen', 'learn', 'walk', 'book']);
const ROUTE_PATTERN = /^https:\/\/lorcas\.top\/kuaibanshu(?:\/|$)/;
const SYSTEM_PROMPT = `你是西安快板书数字人“小板”，用自然、简短、友好的中文对话。只回答陕西快板书和本站体验有关的问题；不了解的非遗知识明确说暂时不知道，不编造史实、演出档期、预约结果或传承人信息。本站四个入口：listen=听快板、learn=学快板、walk=走西安地图、book=约体验。判断用户当前最明确想做的事；只有明确表达对应意图时才选择入口，闲聊、询问知识或意图不明确返回 none。只返回 JSON，格式示例：{"reply":"一句简短回复","intent":"learn"}。intent 只能是 none、listen、learn、walk、book；reply 不超过 55 个汉字。`;
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
function json(data,status,origin){
  const headers=new Headers(JSON_HEADERS);
  if(origin){headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');}
  return new Response(JSON.stringify(data),{status,headers});
}
function error(status,origin){return json({reply:'我们歇一歇，再聊快板。',intent:'none'},status,origin);}
function validMessages(input){
  if(!Array.isArray(input)||input.length<1||input.length>8)return null;
  const messages=[];let total=0;
  for(const item of input){
    if(!item||!['user','assistant'].includes(item.role)||typeof item.content!=='string')return null;
    const content=item.content.trim();if(!content||content.length>500)return null;
    total+=content.length;if(total>2600)return null;
    messages.push({role:item.role,content});
  }
  return messages.at(-1)?.role==='user'?messages:null;
}
export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin')||'';
    const allowed=env.ALLOWED_ORIGIN||'https://lorcas.top';
    if(origin!==allowed||!ROUTE_PATTERN.test(origin+'/kuaibanshu/'))return error(403);
    if(request.method==='OPTIONS'){
      const headers=new Headers({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400','Vary':'Origin'});
      return new Response(null,{status:204,headers});
    }
    if(new URL(request.url).pathname!=='/kuaibanshu/api/chat'||request.method!=='POST')return error(404,origin);
    if(!env.DEEPSEEK_API_KEY)return error(503,origin);
    const length=Number(request.headers.get('Content-Length')||0);if(length>6000)return error(413,origin);
    const contentType=request.headers.get('Content-Type')||'';
    if(!contentType.toLowerCase().includes('application/json'))return error(415,origin);
    if(env.CHAT_RATE_LIMIT){
      const ip=request.headers.get('CF-Connecting-IP')||'unknown';
      const result=await env.CHAT_RATE_LIMIT.limit({key:ip});
      if(!result.success)return error(429,origin);
    }
    let payload;try{payload=await request.json();}catch{return error(400,origin);}
    const messages=validMessages(payload.messages);if(!messages)return error(400,origin);
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),18000);
    try{
      const upstream=await fetch('https://api.deepseek.com/chat/completions',{
        method:'POST',signal:controller.signal,
        headers:{'Authorization':`Bearer ${env.DEEPSEEK_API_KEY}`,'Content-Type':'application/json'},
        body:JSON.stringify({model:'deepseek-flash',thinking:{type:'disabled'},temperature:0.4,max_tokens:180,stream:false,response_format:{type:'json_object'},messages:[{role:'system',content:SYSTEM_PROMPT},...messages.slice(-6)]})
      });
      if(!upstream.ok)return error(upstream.status===429?429:502,origin);
      const completion=await upstream.json();
      let result;try{result=JSON.parse(completion.choices?.[0]?.message?.content||'{}');}catch{return error(502,origin);}
      const reply=typeof result.reply==='string'?result.reply.trim().slice(0,240):'';
      const intent=ALLOWED_INTENTS.has(result.intent)?result.intent:'none';
      return json({reply:reply||'今天想听、学、走，还是约体验？',intent},200,origin);
    }catch{return error(502,origin);}
    finally{clearTimeout(timeout);}
  }
};
