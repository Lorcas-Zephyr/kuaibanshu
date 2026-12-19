const spots = [
  {id:'zhuyun', no:'01', name:'竹韵斋陕西曲艺传承中心', short:'竹韵斋', place:'曲艺创作 · 演出 · 传承', address:'西安市雁塔区', lng:108.955, lat:34.205, image:'assets/竹韵斋曲艺传承中心简介_image1.jpeg', intro:'竹韵斋陕西曲艺传承中心是一所以曲艺文化传播为基础及创作、编导、演出、传承、交流、创新融合发展的艺术空间平台。中心自 2013 年成立至今，培养曲艺专业演员、爱好者数千名。代表作有《武松打虎》《三打白骨精》《鲁达除霸》《猴子告状》《燃烧的音符》《长安十二茶坊》等。', highlights:['2013 年成立','牡丹奖获奖团队','代表作 8 部'], people:[['杨锦龙','陕西省曲艺家协会副主席、西安市说唱艺术团副团长，2018 年获第十届中国曲艺牡丹奖表演奖。'],['张珲','中国曲艺牡丹奖文学奖获得者，2022 年凭陕西快板《猴子告状》获第十二届中国曲艺牡丹奖文学奖。']]},
  {id:'culture', no:'02', name:'陕西省文化馆（曲江馆区）', short:'省文化馆', place:'国家一级文化馆 · 曲江馆区', address:'西安市雁塔区 · 曲江馆区', lng:108.972, lat:34.212, image:'assets/陕西省文化馆简介docx_image1.jpeg', intro:'陕西省文化馆是陕西省文化和旅游厅直属公益性事业单位，前身为 1956 年 2 月 18 日成立的陕西省群众艺术馆，2019 年更为现名。2021 年 11 月被命名为国家一级文化馆。曲江馆区于 2013 年立项，2023 年 6 月建成开放，建筑面积 4.19 万平方米，日接待能力 1 万人次。', highlights:['1956 年前身成立','国家一级文化馆','2023 年曲江馆区开放'], people:[]},
  {id:'yisu', no:'03', name:'易俗社', short:'易俗社', place:'秦腔剧社 · 西安 1912', address:'西安市新城区西一路 282 号附近', lng:108.952, lat:34.263, image:'assets/易俗社图文介绍_image1.webp', intro:'易俗社是 1912 年在西安创办的中国最古老的秦腔剧社之一，以“移风易俗，启迪民智”为宗旨，集戏曲创作、演出与教育于一体。', highlights:['1912 年创立','移风易俗 · 启迪民智','戏曲教育与创作'], people:[]},
  {id:'theatre', no:'04', name:'人民剧院', short:'人民剧院', place:'演出现场 · 城市剧场', address:'西安市北大街 41 号（钟楼以北 200 米）', lng:108.947, lat:34.270, image:'assets/人民剧院简介_image1.jpeg', intro:'西安人民剧院位于西安市北大街 41 号（钟楼以北 200 米处），1954 年建成，是陕西省文物保护单位、中国 20 世纪建筑遗产，被收录于英国《世界建筑史》。', highlights:['1954 年建成','陕西省文物保护单位','中国 20 世纪建筑遗产'], people:[]}
];
const routes = [
  {label:'半日线', ids:[0,2,3], note:'从传承中心到老剧社，最后去人民剧院看剧场建筑。'},
  {label:'一日线', ids:[0,1,2,3], note:'上午看排练与公益课堂，下午到老城探访两座剧场。'},
  {label:'红色线', ids:[0,3], note:'以《劫刑车》为线索，从曲艺讲述走到剧场，讨论故事怎样搬上舞台。'}
];
const stops = [
  {minutes:60,x:60,y:30,see:'观察手里两副板的配合，对照课堂练习找出停顿。',workName:'武松打虎',workId:'wusong'},
  {minutes:60,x:73,y:65,see:'留意公共文化空间里的曲艺活动，听不同唱法怎样讲西安。',workName:'欢迎您来西安',workId:'xian'},
  {minutes:45,x:53,y:36,see:'看看戏楼结构，比较秦腔唱段和快板说唱的节奏。',workName:'三打白骨精',workId:'baigujing'},
  {minutes:45,x:28,y:15,see:'观察舞台和观众席的距离，想想说唱怎样传到最后一排。',workName:'劫刑车',workId:'jiexingche'}
];
spots.forEach((spot,i)=>Object.assign(spot,stops[i]));
const $m = selector => document.querySelector(selector);
const allm = selector => [...document.querySelectorAll(selector)];
const pageParams = new URLSearchParams(location.search);
let routeIndex=1, selected=0, onlineMap=null, routeLine=null, onlineMarkers=[];
const direct = spots.findIndex((s,i)=>pageParams.get('p')==='p'+(i+1));
if(direct>=0) selected=direct;
function routeCheck(){
  if(!site.checkedOn)return '点位信息每半年人工核对一次，当前待核对。';
  const d=new Date(site.checkedOn+'T00:00:00+08:00');d.setUTCMonth(d.getUTCMonth()+6);
  return `上次核对 ${site.checkedOn}，${Date.now()>=d?'已到复核时间':'半年内'}。`;
}
function mapPin(i){const s=spots[i];return `<button class="pin ${selected===i?'selected':''}" data-stop="${i}" aria-label="${s.name}"><b>${i+1}</b>${s.short}</button>`;}
function mapPaint(){
  const route=routes[routeIndex];
  allm('#routes button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===routeIndex)));
  $m('#routeText').textContent=route.note+'　建议停留共 '+route.ids.reduce((sum,i)=>sum+spots[i].minutes,0)+' 分钟。';
  $m('#routePath').setAttribute('points',route.ids.map(i=>`${spots[i].x},${spots[i].y}`).join(' '));
  $m('#pins').innerHTML=route.ids.map(i=>`<div style="left:${spots[i].x}%;top:${spots[i].y}%">${mapPin(i)}</div>`).join('');
  $m('#stations').innerHTML=route.ids.map((i,pos)=>`<button class="row" data-stop="${i}" aria-pressed="${i===selected}"><span class="num">${String(pos+1).padStart(2,'0')}</span><strong>${spots[i].name}</strong><time>${spots[i].minutes} 分钟</time></button>`).join('');
  if(routeLine){routeLine.setPath(route.ids.map(i=>[spots[i].lng,spots[i].lat]));onlineMarkers.forEach((marker,i)=>{marker.setContent(mapPin(i));marker.setMap(route.ids.includes(i)?onlineMap:null);});onlineMap.setFitView([routeLine],true,[45,85,45,65],15);}
}
function mapDetail(i,focus=false){
  selected=i;mapPaint();const s=spots[i];
  const people=`<p>杨锦龙、张珲的曲艺传承人简介见下。当前只有竹韵斋的相关介绍可核对；与其他点位的驻场、授课或合作关系尚待核实。</p>`+spots[0].people.map(([name,bio])=>`<h3>${name}</h3><p>${bio}</p>`).join('');
  $m('#detail').innerHTML=`<img src="${s.image}" alt="${s.name}"><p class="red">XA-P${i+1}　·　建议停留 ${s.minutes} 分钟</p><h2>${s.name}</h2><p>${icon('pin')} ${s.address}<br>${s.place}</p><p><b>所属路线</b>　${routes.filter(r=>r.ids.includes(i)).map(r=>r.label).join(' / ')}</p><h3>看什么</h3><p>${s.see}</p><p>${s.intro}</p><h3>经典剧目试听</h3>${s.workId==='baigujing'?'<p>《三打白骨精》· 原声录音</p><audio controls class="spot-audio" preload="none" src="data/audio/baigujing.mp3" aria-label="三打白骨精原声"></audio><a class="out" href="listen.html?r=baigujing">分段听练 →</a>':`<p>《${s.workName}》· 30 秒跟练示例音；非演出录音。</p><audio class="spot-audio" controls preload="none" src="assets/media/${s.workId}-1.mp4" aria-label="试听${s.workName}合成跟练示例音"></audio>`}<a class="out" href="work.html?w=${s.workId}">学习《${s.workName}》 ${icon('arrow')}</a><h3>传承人信息 · 关系待校</h3>${people}<details><summary>查看点位照片说明</summary><p>${s.name}配图来自现有场馆介绍资料；开放时间、现场教学和具体参访安排请提前确认。</p></details>`;
  if(focus){history.replaceState(null,'',`?p=p${i+1}`);$m('#detail').focus({preventScroll:true});$m('#detail').scrollIntoView({block:'nearest'});}
}
function initOpenMap(){
  if(!window.AMap||!$m('#amapContainer'))return;
  try{
    const map=new AMap.Map('amapContainer',{zoom:12,center:[108.96,34.245],viewMode:'2D',resizeEnable:true});
    map.on('complete',()=>{
      if(onlineMap)return;
      routeLine=new AMap.Polyline({map,strokeColor:'#b53826',strokeWeight:5,strokeStyle:'dashed',showDir:true});
      onlineMarkers=spots.map((s,i)=>new AMap.Marker({position:[s.lng,s.lat],title:s.name,offset:new AMap.Pixel(-16,-18),content:mapPin(i)}));
      onlineMap=map;mapPaint();$m('.map-stage').classList.add('ready');$m('#sketch').hidden=true;
      document.addEventListener('click',event=>{const marker=event.target.closest('.amap-marker[data-stop]');if(marker)mapDetail(+marker.dataset.stop,true);});
    });
  }catch(err){console.warn('高德地图不可用，继续使用示意图',err);}
}
if(typeof main!=='undefined'&&document.body.dataset.page==='map'){
  main.innerHTML=head('走西安','选一条参访路线，点站名查看场馆和建议停留时间。',`<a class="out" href="codes.html">${icon('qr')} 点位二维码</a>`)+`<div class="tabs" id="routes">${routes.map(r=>`<button>${r.label} · ${r.ids.length} 站</button>`).join('')}</div><p id="routeText"></p><div class="tour"><div><div class="map-stage"><div id="sketch"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><pattern id="grid" width="11" height="9" patternUnits="userSpaceOnUse"><rect width="10.6" height="8.5" rx=".5" fill="#e1ddcc"/></pattern></defs><rect width="100" height="100" fill="url(#grid)"/><path d="M-5 6L75 64 110 79M-8 63Q62 45 110 15M12 0L32 100M83 0L57 101M0 25H100M0 53H100M0 73H100" fill="none" stroke="#fdf9ea" stroke-width="2"/><path d="M92 101 Q54 84 67 81T83 73T101 69" stroke="#9ec3c5" fill="none" stroke-width="4"/><path fill="#c7d8bd" d="M1 74L20 70 26 90 5 98ZM58 1H82L69 21H60Z"/><polyline id="routePath" fill="none" stroke="#b93c25" stroke-width=".8" stroke-dasharray="1.9 1.2"/></svg><span class="area north">城墙以内</span><span class="area south">曲江片区</span><div id="pins"></div></div><div id="amapContainer"></div><span class="map-label">参访顺序示意 · 非导航</span></div><div id="stations"></div></div><aside id="detail" class="panel" tabindex="-1"></aside></div><p class="muted map-note">停留时长为建议值，不含交通。地址、开放时间与活动安排请出发前向场馆确认。${routeCheck()}</p>`;
  allm('#routes button').forEach((b,i)=>b.onclick=()=>{routeIndex=i;mapDetail(routes[i].ids[0]);history.replaceState(null,'',location.pathname);});
  document.addEventListener('click',event=>{const b=event.target.closest('[data-stop]');if(b)mapDetail(+b.dataset.stop,true);});
  mapDetail(selected,direct>=0);mapPaint();
  if(window.AMap)initOpenMap();else window.addEventListener('amap-ready',initOpenMap,{once:true});
}
