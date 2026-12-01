(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const {route,courses,stages,deadline,fresh,step,STEP} = LastCall;
  const sound = makeAirportAudio();
  const keys = new Set();
  const pendingKeys=[];
  const driveCodes = ["KeyW","KeyA","KeyS","KeyD","KeyE","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","ShiftLeft","ShiftRight"];
  let course=courses.tour,recordKey,splitKey;
  const ridgeCourse={name:"雨岭山路",code:"rainridge",endless:true,target:"雨岭山脉",labels:[],
    copy:"沿山路一直开，每 400 米过一道检查门。赛段竞速按用时和走线计分，自由巡航可沿途看风景。"};
  const endlessKey=field=>"last-call.ridge."+field;
  let ridgeFrame=null;
  const muteKey = "last-call.audio.muted";
  const sessionRecords=new Map();
  function read(key){
    if(sessionRecords.has(key))return sessionRecords.get(key);
    try{return localStorage.getItem(key);}catch(_){return null;}
  }
  function write(key,value){
    try{localStorage.setItem(key,value);sessionRecords.delete(key);}catch(_){sessionRecords.set(key,value);}
  }
  let best=null,bestSplits=null;
  let finishRecord=null;
  const stageOptions=[],stageMarks=[];
  function cleared(stage){
    const t=Number(read("last-call."+stage.code+".best.v1"));
    return Number.isFinite(t) && t>0 && t<=stage.limit;
  }
  function completedCount(){
    const next=stages.findIndex(s=>!cleared(s));
    return next<0?stages.length:next;
  }
  let garageUI;
  const garage=LastCallFleet.createGarage(LastCallFleet.welcomeTickets+completedCount(),()=>garageUI?.refresh());
  function updateProgress(){
    const count=completedCount();
    stages.forEach((s,i)=>{
      const locked=i>count;
      stageOptions[i].disabled=locked;
      stageOptions[i].textContent="第 "+s.level+" 关 · "+s.name+(locked?"（待解锁）":i<count?"（已通关）":"");
      stageMarks[i].dataset.state=i<count?"done":s===course?"active":"";
    });
    $("career-caption").textContent="已通关 "+count+" / "+stages.length;
    $("career-progress").hidden=!course.level;
  }
  function loadRecord(){
    const number=Number(read(recordKey));
    const valid=t=>Number.isFinite(t) && t>0 && t<=course.limit;
    if(valid(number) && (best===null || number<best)){best=number;bestSplits=null;}
    let stamps;
    try{stamps=JSON.parse(read(splitKey));}catch(_){return;}
    if(Array.isArray(stamps) && stamps.length===3 && stamps.every(valid) &&
       stamps[0]<stamps[1] && stamps[1]<stamps[2] && (best===null||stamps[2]<=best)){
      best=stamps[2];bestSplits=stamps;
    }
  }
  let muted = read(muteKey)==="1", car = fresh(course), mode="home", beforePause="race";
  let backgroundMuted=document.hidden || !document.hasFocus();
  let view, requestId=0, previousFrame=0, accumulator=0, countdown=3, miniEdge=false;
  let mountedCamera=false;
  let effectFrame=0,previewState=null;
  let timerId=0,watchClock=false,healthyFrames=0;
  let eventUntil = 0, eventCopy = "", lastDisplayedSecond=3;
  let splits=[],arrival=0;
  let transferUntil=0;
  let inspectAngle=.89,drag=null;
  const poseFields=["time","s","x","speed","heading","travelHeading","steerAxis","slipAngle","cornerLoad"];
  const previousPose={},displayCar={};
  let havePreviousPose=false, mappedTime=-1;
  const timeText = time => time.toFixed(2);
  function setMuted(value){
    muted=value;sound.mute(muted || backgroundMuted);
    document.querySelectorAll(".sound-toggle").forEach(button=>{
      button.setAttribute("aria-label",value?"打开声音":"关闭声音");
      button.setAttribute("aria-pressed",String(!value));
      button.querySelector("use").setAttribute("href",value?"#i-muted":"#i-sound");
    });
  }
  function activateSound(){
    backgroundMuted=document.hidden || !document.hasFocus();
    sound.mute(muted || backgroundMuted);
    if(!backgroundMuted)sound.activate();
  }
  function enterBackground(){
    backgroundMuted=true;
    sound.mute(true);
    sound.silence();
    if(effectFrame)stopEffectPreview();
    pause();
  }
  function change(next){
    if(next!=="inspection" && effectFrame)stopEffectPreview();
    mode=next; document.body.dataset.mode=next;
    $("home").hidden=next!=="home";
    $("inspection").hidden=next!=="inspection";
    $("hud").hidden=next==="home"||next==="inspection"||next==="ridge";
    $("count").hidden=next!=="countdown";
    if(next!=="race")$("transfer").hidden=true;
    $("overlay").hidden=next!=="paused" && next!=="result";
    if(next!=="result")$("result-wheel").hidden=true;
    $("hud").inert=next==="paused"||next==="result";
    if(next!=="race"){sound.engine(0,false,false);sound.silence?.();}
  }
  function clearKeys(){
    keys.clear();pendingKeys.length=0;miniEdge=false;
    LastCall.stopDrivingInput(car,"input-reset");
  }
  function sampleKeys(until){
    while(pendingKeys.length && pendingKeys[0].at<=until){
      const {code,down}=pendingKeys.shift();
      if(down){
        keys.add(code);
        if(mode==="race" && (code==="KeyE" || code==="KeyW" || code==="ArrowUp"))miniEdge=true;
      }else keys.delete(code);
    }
  }
  function flash(message,seconds){eventCopy=message;eventUntil=car.time+seconds;}
  function drawMap(){
    if(mappedTime===car.time)return;
    mappedTime=car.time;
    const c=$("map"),g=c.getContext("2d");
    g.clearRect(0,0,c.width,c.height);
    const nextGate=course===courses.tour?(car.s<510?510:car.s<1240?1240:2040):course.end;
    const far=Math.min(course.end,car.s+60),near=Math.max(course.start,car.s-4);
    const baseX=route.center(car.s), y=s=>151-(s-car.s)*2.22;
    const x=(s,offset=0)=>80+Math.max(-32,Math.min(32,1.8*(route.center(s)-baseX)))+6.4*offset;
    function edge(side){
      g.moveTo(x(near,side),y(near));
      for(let s=near+4;s<far;s+=4)g.lineTo(x(s,side),y(s));
      g.lineTo(x(far,side),y(far));
    }
    g.beginPath();edge(-6.5);g.lineTo(x(far,6.5),y(far));
    for(let s=far-4;s>near;s-=4)g.lineTo(x(s,6.5),y(s));
    g.lineTo(x(near,6.5),y(near));g.closePath();g.fillStyle="#55716d";g.fill();
    for(const side of [-6.5,6.5]){g.beginPath();edge(side);g.lineWidth=2;g.strokeStyle="#c7dfd3";g.stroke();}
    for(const o of LastCall.obstacles){
      if(o.s<near || o.s>far || car.hitIds.has(o.id))continue;
      const px=x(o.s,LastCall.obstacleX(o,car.time)),py=y(o.s);
      if(o.type==="trolley"){
        const next=LastCall.obstacleX(o,car.time+.34);
        const dx=(next-LastCall.obstacleX(o,car.time))*6.4;
        g.fillStyle="#ffcd7a";g.fillRect(px-6.5,py-3,13,6);
        g.fillRect(px+Math.sign(dx)*6+Math.min(0,dx),py-1,Math.abs(dx),2);
      }else if(o.type==="case"){g.fillStyle="#f6e3ba";g.fillRect(px-4,py-4,8,8);}
      else{g.beginPath();g.moveTo(px,py-4.8);g.lineTo(px+4.5,py+3.2);g.lineTo(px-4.5,py+3.2);g.fillStyle="#ffb274";g.fill();}
    }
    if(course.gates)for(const [s,offset] of course.gates.slice(car.gateIndex)){
      if(s>far)break;
      const left=x(s,offset-course.width/2),right=x(s,offset+course.width/2),py=y(s);
      g.fillStyle="#86ffdb";g.fillRect(left,py-1,right-left,2);
      for(const px of [left,right])g.fillRect(px-1.5,py-3,3,6);
    }
    if(nextGate<=far){
      g.fillStyle="#fff1be";g.fillRect(x(nextGate,-6.5),y(nextGate)-1.5,x(nextGate,6.5)-x(nextGate,-6.5),3);
    }
    g.save();g.translate(x(car.s,car.x),y(car.s));g.rotate(car.heading);
    g.beginPath();g.moveTo(0,-7.5);g.lineTo(5.5,5.5);g.lineTo(0,3.7);g.lineTo(-5.5,5.5);g.closePath();
    g.fillStyle="#8cffe0";g.fill();g.lineWidth=1.8;g.strokeStyle="#143c38";g.stroke();g.restore();
    const crossing=LastCall.obstacles.find(o=>o.type==="trolley" && o.s>=car.s && o.s<=car.s+32);
    const gateName=course.level?course.target:nextGate===510?"A7":nextGate===1240?"海湾入口":"灯塔码头";
    $("map-distance").textContent=crossing?"横穿口 "+Math.ceil(crossing.s-car.s)+" m":gateName+" "+Math.ceil(nextGate-car.s)+" m";
    $("map-panel").classList.toggle("crossing",Boolean(crossing));
  }
  function drawStrip(){
    const c=$("route-strip"),g=c.getContext("2d");g.clearRect(0,0,c.width,c.height);
    const project=s=>5+(s-course.start)/(course.end-course.start)*312;
    g.beginPath(); g.moveTo(5,22+route.center(course.start)*.95);
    for(let s=course.start;s<=course.end;s+=2)g.lineTo(project(s),22+route.center(s)*.95);
    g.strokeStyle="#578a80";g.lineWidth=2.4;g.stroke();
    g.fillStyle="#24534d";g.fillRect(2,19+route.center(course.start)*.95,7,7);
    for(const s of course.check){g.beginPath();g.arc(project(s),22+route.center(s)*.95,3.4,0,Math.PI*2);g.fill();}
  }
  function selectCourse(id){
    const available=stages[Math.min(completedCount(),stages.length-1)];
    const requested=id==="rainridge"?ridgeCourse:courses[id]||available;
    course=requested.level>available.level?available:requested;
    if(course.level)id=course.code;
    $("course").value=id;
    document.body.dataset.course=course.theme||id;
    const mountain=course.endless;
    if(mountain){
      const savedVariant=read(endlessKey("variant"));
      $("ridge-variant").value=savedVariant==="cruise"?"cruise":"stage";
      window.prepareRainridgeTextures?.();
    }
    $("ridge-choices").hidden=!mountain;
    $("route-strip").hidden=mountain;
    $("record-caption").textContent=mountain?"路线最高分":"个人最佳";
    const prefix=id==="a7"?"last-call.a7.":"last-call."+course.code+".";
    const version=course===courses.a7?"v3":"v1";
    recordKey=prefix+"best."+version;splitKey=prefix+"splits."+version;
    best=null;bestSplits=null;if(!mountain)loadRecord();
    const objective=course.required?course.limit+" 秒内抵达，穿过 "+course.required+" / "+course.gates.length+" 道灯门。":course.limit+" 秒内抵达终点。";
    $("course-copy").textContent=course.level?objective+course.tip:course.copy;$("destination").textContent=course.target;
    $("distance").textContent=mountain?"无尽":course===courses.tour?"2.04 km":(course.end-course.start)+" m";
    $("panel-route").textContent=course.level?"第 "+course.level+" 关　"+course.name:course.name;
    $("home-best").textContent=mountain?(Number(read(endlessKey("best_score")))||"—"):best===null?"—":timeText(best)+" s";
    Array.from($("splits").children).forEach((cell,i)=>cell.querySelector("span").textContent=course.labels[i]||"");
    updateProgress();if(!mountain)drawStrip();
  }
  function hud(){
    const seconds=Math.max(0,deadline(car)-car.time);
    const leg=car.s<510?0:car.s<1240?1:2;
    $("route-name").textContent=course===courses.tour?(leg+1)+" / 3　"+course.labels[leg]:course.level?"第 "+course.level+" 关　"+course.name:course.name;
    $("gate-status").hidden=!course.required;
    if(course.required){
      const next=course.gates[car.gateIndex];
      $("gate-status").textContent="灯门 "+car.gatesHit+" / "+course.required+
        (car.gatesHit>=course.required?"　目标达成":next?"　下一门 "+Math.max(0,Math.ceil(next[0]-car.s))+" m":"　灯门已结束");
    }
    $("clock-label").textContent=course===courses.tour && leg<2?"检查点倒计时":"终点倒计时";
    $("transfer").hidden=mode!=="race" || car.time>=transferUntil;
    $("timer").textContent=timeText(seconds);$("timer-wrap").classList.toggle("urgent",seconds<=7);
    $("speed").textContent=Math.round(car.speed*3.6);
    $("energy").style.width=car.energy+"%";$("sector").textContent=route.sector(Math.min(course.end-.001,car.s));
    $("energy").classList.toggle("ready",car.energy>2);
    $("energy-label").textContent="氮气 "+Math.round(car.energy)+"%";
    $("recovery").hidden=car.recovery<=0;
    if(car.recovery>0 && car.lastImpact){
      const impact=car.lastImpact;
      const object={cone:"锥桶",case:"行李箱",trolley:"拖车"}[impact.type];
      $("contact-label").textContent=object+"碰撞  −"+Math.round(impact.speedLost*3.6)+" km/h";
      $("recovery-fill").style.width=100*car.recovery/(impact.type==="cone"?.8:1.6)+"%";
    }
    $("speed").parentElement.classList.toggle("boosting",car.boost>0 || car.miniBoost>0);
    const sliding=car.drifting && mode==="race";
    const miniReady=car.miniWindow>0 && mode==="race",firing=car.miniBoost>0 && mode==="race";
    const charge=mode==="race"?car.miniCharge:0;
    $("slip").hidden=!(sliding || miniReady || firing || charge>0);
    if(!$("slip").hidden){
      $("slip-label").textContent=firing?"出弯小喷":miniReady?"小喷就绪":charge===1?"小喷蓄满":charge>0?"小喷蓄力":"持续漂移";
      $("slip-metres").textContent=firing?"加速中":miniReady?"点 E":charge===1?"松空格":charge>0?Math.floor(charge*100)+"%":Math.floor(car.slideDistance)+" m";
    }
    let message = car.time < eventUntil ? eventCopy : "";
    if(!message && car.boost>0)message="氮气加速";
    if(!message && Math.abs(car.x)>5.7)message="缓冲带减速 · 回到青线内";
    if(!message && car.time<3.2 && mode==="race")message="按住 W 加速 · A / D 转向";
    if($("event").textContent!==message)$("event").textContent=message;
    drawMap();
  }
  function showStats(items){
    const dl=$("stats");dl.replaceChildren();
    items.forEach(([label,value])=>{const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;dl.append(dt,dd);});
    dl.hidden=!items.length;
  }
  function stopLoop(){
    cancelAnimationFrame(requestId);
    if(timerId){clearTimeout(timerId);timerId=0;}
  }
  function queueFrame(){
    requestId=requestAnimationFrame(now=>{
      if(timerId){clearTimeout(timerId);timerId=0;}
      healthyFrames=previousFrame && now-previousFrame<28?healthyFrames+1:0;
      if(healthyFrames>=5)watchClock=false;
      frame(now);
    });
    if(watchClock && !document.hidden && document.hasFocus()){
      // Some embedded views throttle RAF while their focused page remains visible.
      timerId=setTimeout(()=>{
        timerId=0;healthyFrames=0;cancelAnimationFrame(requestId);
        if(document.hidden || !document.hasFocus()){enterBackground();return;}
        frame(performance.now());
      },Math.max(2,Math.min(12,1000/60-(performance.now()-previousFrame))));
    }
  }
  function startLoop(){stopLoop();watchClock=false;healthyFrames=0;previousFrame=0;accumulator=0;havePreviousPose=false;queueFrame();}
  function render(dt){
    const shot={arrival,mounted:mountedCamera && (mode==="race" || mode==="paused" && beforePause==="race")};
    if(mode==="inspection")shot.inspect=inspectAngle;
    if(mode==="countdown" || (mode==="paused" && beforePause==="countdown"))shot.countdown=countdown;
    if(havePreviousPose && mode==="race" && !car.outcome){
      Object.assign(displayCar,car);
      const fraction=Math.max(0,Math.min(1,accumulator/STEP));
      for(const key of poseFields)displayCar[key]=previousPose[key]+(car[key]-previousPose[key])*fraction;
      view.draw(displayCar,dt,shot);
    }else view.draw(mode==="inspection" && previewState?previewState:car,dt,shot);
  }
  function start(){
    if($("help").open)$("help").close();
    if(course.endless){startRidge();return;}
    clearKeys();activateSound();car=fresh(course,garage.load().equipped);countdown=3;lastDisplayedSecond=3;eventUntil=0;eventCopy="";transferUntil=0;
    splits=[];arrival=0;mappedTime=-1;havePreviousPose=false;finishRecord=null;
    change("countdown");$("count-number").textContent="3";
    $("count").querySelector("small").textContent=course.level?(course.required?"穿过 "+course.required+" 道灯门":"入门 · 限时抵达"):"准备发车";
    if(!view)view=createRaceView($("viewport"),car.modelId);
    view.setVehicle?.(car.modelId);
    view.prepareGrid?.(car);
    view.reset();render(0);sound.countdown(false);hud();startLoop();
  }
  function pause(){
    if(mode==="arrival"){arrival=1.45;render(0);result();return;}
    if(mode!=="countdown"&&mode!=="race")return;
    beforePause=mode;clearKeys();change("paused");stopLoop();
    $("overlay-title").textContent="驾驶已暂停";$("overlay-copy").textContent="倒计时已停。准备好后继续前往"+course.target+"。";
    $("splits").hidden=true;showStats([]);$("main-action").textContent="继续驾驶";$("secondary-action").textContent="操作指南";
    $("main-action").focus({preventScroll:true});
  }
  function resume(){
    if(mode!=="paused")return;
    clearKeys();activateSound();change(beforePause);hud();startLoop();
  }
  function home(){
    stopLoop();clearKeys();change("home");
    updateProgress();
    $("home-best").textContent=course.endless?(Number(read(endlessKey("best_score")))||"—"):best===null?"—":timeText(best)+" s";$("start").focus({preventScroll:true});
  }
  function closeRidge(){
    ridgeFrame?.contentWindow?.releaseRaceGraphics?.();
    ridgeFrame?.remove();ridgeFrame=null;$("ridge-session").hidden=true;home();
  }
  function startRidge(){
    stopLoop();clearKeys();change("ridge");
    const session=$("ridge-session"),loading=$("ridge-loading");
    const status=loading.querySelector("span");
    session.hidden=false;loading.hidden=false;status.textContent="正在进入"+course.name+"…";
    const frame=document.createElement("iframe");ridgeFrame=frame;
    frame.title=course.name+" · 无尽驾驶";frame.allow="autoplay";frame.srcdoc=window.rainridgePage;
    const active=()=>ridgeFrame===frame;
    function save(score,isMuted,variant){
      if(!active())return;
      if(Number.isFinite(score)&&score>Number(read(endlessKey("best_score"))))write(endlessKey("best_score"),String(score));
      if(variant==="cruise"||variant==="stage"){$("ridge-variant").value=variant;write(endlessKey("variant"),variant);}
      setMuted(!!isMuted);write(muteKey,isMuted?"1":"0");
    }
    window.LastCallRidgeHost={active,variant:$("ridge-variant").value,muted,equipped:garage.load().equipped,
      scoreKey:endlessKey("best_score"),bestScore:Number(read(endlessKey("best_score")))||0,save,
      progress(message){if(active())status.textContent=message;},
      checkpoint(){return active()?garage.award(true):Promise.resolve(0);},
      ready(){if(active()){loading.hidden=true;if(!document.hidden&&document.hasFocus())frame.contentWindow.focus();}},
      failed(message){if(active()){loading.hidden=false;status.textContent=message;}},
      exit(...args){if(active()){save(...args);closeRidge();}}};
    session.append(frame);frame.focus();
  }
  $("ridge-cancel").onclick=closeRidge;
  $("ridge-variant").onchange=()=>write(endlessKey("variant"),$("ridge-variant").value);
  function inspect(id){
    clearKeys();car=fresh();arrival=0;inspectAngle=2.40;drag=null;change("inspection");
    if(!view)view=createRaceView($("viewport"),LastCallFleet.find(id)?id:garage.load().equipped);
    view.reset();garageUI.open(id);$("inspect-back").focus({preventScroll:true});
  }
  $("inspect-open").onclick=inspect;$("inspect-back").onclick=home;
  function stopEffectPreview(){
    cancelAnimationFrame(effectFrame);effectFrame=0;previewState=null;
    $("inspect-fx").textContent="试放特效";
    if(mode==="inspection"){view.reset();render(0);}
  }
  $("inspect-fx").onclick=()=>{
    if(effectFrame)stopEffectPreview();
    let started=performance.now(),last=started;
    const pose={...car,speed:18};
    function display(now){
      const t=(now-started)/1000;
      if(mode!=="inspection" || $("wheel").open || t>=4){stopEffectPreview();return;}
      pose.time=t;pose.drifting=t<1;pose.miniCharge=t<1?Math.min(1,t*1.8):0;
      pose.slipAngle=t<1?.24:0;pose.miniBoost=t>=1&&t<1.46?1.46-t:0;pose.boost=t>=1.60&&t<3.50?1:0;
      previewState=pose;$("inspect-fx").textContent=t<1?"漂移蓄力":t<1.60?"出弯小喷":t<3.50?"氮气全开":"收束余辉";
      render(Math.min(.1,(now-last)/1000));last=now;effectFrame=requestAnimationFrame(display);
    }
    display(started);
  };
  $("result-wheel").onclick=()=>{inspect();garageUI.showWheel();};
  const viewport=$("viewport");
  viewport.onpointerdown=e=>{
    if(mode!=="inspection" || e.button!==0)return;
    drag={x:e.clientX,angle:inspectAngle,id:e.pointerId};viewport.setPointerCapture(e.pointerId);
  };
  viewport.onpointermove=e=>{
    if(mode!=="inspection" || !drag || drag.id!==e.pointerId)return;
    inspectAngle=drag.angle-(e.clientX-drag.x)*.009;render(0);
  };
  viewport.onlostpointercapture=()=>{drag=null;};
  function recordFinish(){
    if(finishRecord)return;
    loadRecord();
    const improved=best===null||car.time<best;
    finishRecord={comparison:bestSplits,improved};
    const receipt=finishRecord;
    garage.award().then(amount=>{
      receipt.ticket=amount;
      if(mode==="result" && receipt===finishRecord)updateReward();
    });
    if(improved || (car.time===best && !bestSplits)){
      best=car.time;bestSplits=[splits[0],splits[1],car.time];
      write(splitKey,JSON.stringify(bestSplits));write(recordKey,String(best));
    }
  }
  function updateReward(){
    const earned=finishRecord?.ticket;
    $("result-wheel").hidden=!earned;
    if(earned)$("result-wheel").textContent="完赛获 "+earned+" 张抽车券 · 去抽车";
  }
  function result(){
    const win=car.outcome==="win";
    const comparison=finishRecord?finishRecord.comparison:bestSplits;
    const improved=finishRecord?.improved;
    stopLoop();clearKeys();change("result");if(!win)sound.end(false);
    updateReward();
    const a7=course===courses.a7;
    $("overlay-title").textContent=win?(a7?"赶上了！":course===courses.tour?"联程抵达！":"抵达终点！"):(a7?"登机口已关闭":"时间到了");
    const suggestion=car.hits>=3?"下次提前收油，留出绕障的宽度。":
      car.energy>10?"还有氮气，试试在出弯直道按住 Shift。":
      car.driftDistance<5?"入弯时按住空格转向，车尾甩出后可以蓄能。":"再试一次，出弯回正后给油。";
    const goal=course===courses.tour?(car.s<510?510:car.s<1240?1240:2040):course.end;
    $("overlay-copy").textContent=win?("已抵达"+course.target+"。"+(improved?"刷新了本路线的个人最佳用时。":"")):
      "距离"+(goal<course.end?"下一检查点":"终点")+"还差 "+Math.max(1,Math.ceil(goal-car.s))+" 米。"+suggestion;
    if(course.level && win){
      $("overlay-title").textContent=course.level===stages.length?"六关全部通关！":"第 "+course.level+" 关通过";
      $("overlay-copy").textContent=course.level<stages.length?"下一关是「"+stages[course.level].name+"」。"+stages[course.level].tip:"已抵达天文台。六关均可从首页重跑，挑战各关的个人最佳。";
    }else if(car.outcome==="gates"){
      $("overlay-title").textContent="还差 "+(course.required-car.gatesHit)+" 道灯门";
      $("overlay-copy").textContent="你已在限时内抵达。下次提前对准小地图上的青线，从两根灯柱中间穿过。";
    }
    const gateStat=course.required?[["灯门命中",car.gatesHit+" / "+course.gates.length+"（至少 "+course.required+"）"]]:[];
    showStats([["本局用时",timeText(car.time)+" s"],...gateStat,["碰撞 / 氮气",car.hits+" 次 / "+car.boostsUsed+" 次"],
      ["最长持续漂移",car.bestSlide.toFixed(1)+" m"],["出弯收稳",car.cleanExits+" 次"],["个人最佳",best===null?"—":timeText(best)+" s"]]);
    const panel=$("splits");panel.hidden=!splits.length;
    Array.from(panel.children).forEach((cell,index)=>{
      const elapsed=splits[index]-(splits[index-1]||0);
      cell.querySelector("b").textContent=index<splits.length?timeText(elapsed)+" s":"—";
      const delta=cell.querySelector("small");
      delta.textContent="";
      if(comparison && index<splits.length){
        const change=elapsed-(comparison[index]-(comparison[index-1]||0));
        delta.textContent=Math.abs(change)<.005?"平纪录":(change<0?"快 ":"慢 ")+timeText(Math.abs(change))+" s";
        delta.dataset.pace=change<-.005?"ahead":"";
        delta.title="与此前个人最佳完赛的同一区段比较";
      }
    });
    $("main-action").textContent=win && course.level?(course.level<stages.length?"进入下一关":"返回选关"):"再跑一局";
    $("secondary-action").textContent=win && course.level?"重跑本关":"操作指南";$("main-action").focus({preventScroll:true});
  }
  function input(){
    return {gas:keys.has("KeyW")||keys.has("ArrowUp"),brake:keys.has("KeyS")||keys.has("ArrowDown"),
      left:keys.has("KeyA")||keys.has("ArrowLeft"),right:keys.has("KeyD")||keys.has("ArrowRight"),drift:keys.has("Space"),
      boost:keys.has("ShiftLeft")||keys.has("ShiftRight"),miniTap:miniEdge};
  }
  function frame(now){
    const elapsed=previousFrame?Math.max(0,(now-previousFrame)/1000):0;
    const dt=Math.min(.25,elapsed);
    if(elapsed>.24)watchClock=true;
    previousFrame=now;
    if(mode==="arrival"){
      arrival=Math.min(1.45,arrival+elapsed);render(dt);
      if(arrival>=1.45)result();else queueFrame();
      return;
    }
    if(mode!=="countdown" && mode!=="race")return;
    // Camera damping can skip time after a stall. The foreground race clock cannot.
    accumulator+=Math.min(course.limit+3,elapsed);
    while(accumulator+1e-10>=STEP){
      accumulator-=STEP;
      sampleKeys(now-accumulator*1000);
      if(mode==="countdown"){
        countdown-=STEP;
        if(countdown<=1e-8){change("race");sound.countdown(true);}
        else if(Math.ceil(countdown)!==lastDisplayedSecond){lastDisplayedSecond=Math.ceil(countdown);$("count-number").textContent=lastDisplayedSecond;sound.countdown(false);}
      }else{
        const previousHits=car.hits,prevBoost=car.boost,prevMini=car.miniBoost,oldS=car.s,oldTime=car.time;
        const prevCharge=car.miniCharge,oldExits=car.cleanExits;
        for(const key of poseFields)previousPose[key]=car[key];
        havePreviousPose=true;
        const beforeGate=car.gateIndex;
        const state=input();step(car,state);miniEdge=false;
        if(car.hits>previousHits){
          sound.impact(car.lastImpact.type);eventUntil=car.time;
          if(car.lastImpact.type==="rail")flash("擦到边界 · 向赛道内收车",.75);
        }
        else if(car.boost>prevBoost){sound.boost(car.modelId);flash("氮气加速",.8);}
        else if(car.miniBoost>prevMini)sound.miniBoost();
        else if(car.miniCharge===1 && prevCharge<1)sound.miniCharged();
        else if(car.cleanExits>oldExits)flash("出弯收稳 · "+Math.round(car.exitLength)+" m",.85);
        if(beforeGate!==car.gateIndex){
          flash(car.lastGateHit?"穿门成功　"+car.gatesHit+" / "+course.required:"错过灯门",.95);
          if(car.lastGateHit)sound.sector?.(1);
        }
        const threshold=course.check[splits.length];
        if(oldS<threshold && car.s>=threshold){
          const cross=oldTime+(car.time-oldTime)*(threshold-oldS)/(car.s-oldS);
          splits.push(cross);
          if(!car.outcome){
            sound.sector?.(splits.length);
            if(course===courses.tour){
              $("transfer-leg").textContent="海岸联程　"+(splits.length+1)+" / 3";
              $("transfer-name").textContent=course.labels[splits.length];
              $("transfer-time").textContent="通过检查点　+"+(splits.length===1?50:55)+" 秒";
              transferUntil=cross+2.7;
            }else flash(route.sector(car.s)+" · "+timeText(cross)+" s",1.1);
          }
        }
        if(car.outcome)break;
      }
    }
    render(dt);hud();sound.engine(car.speed,mode==="race",car.drifting,car);
    if(car.outcome==="win"){
      recordFinish();
      clearKeys();change("arrival");sound.end(true);$("event").textContent="已抵达"+course.target;
      queueFrame();return;
    }
    if(car.outcome){result();return;}
    queueFrame();
  }
  function openHelp(){if(!$("help").open)$("help").showModal();}
  $("help-close").onclick=()=>$("help").close();
  document.querySelectorAll(".help-toggle").forEach(el=>el.onclick=openHelp);
  document.querySelectorAll(".sound-toggle").forEach(el=>el.onclick=()=>{setMuted(!muted);activateSound();write(muteKey,muted?"1":"0");});
  $("start").onclick=start;$("pause").onclick=pause;$("back-home").onclick=home;
  $("main-action").onclick=()=>{
    if(mode==="paused"){resume();return;}
    if(mode==="result" && car.outcome==="win" && course.level){
      if(course.level===stages.length){home();return;}
      selectCourse(stages[course.level].code);
    }
    start();
  };
  $("secondary-action").onclick=()=>mode==="result" && car.outcome==="win" && course.level?start():openHelp();
  window.addEventListener("keydown",e=>{
    if(mode==="ridge")return;
    if($("help").open || $("wheel").open || e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.code==="KeyM"&&!e.repeat){document.querySelector(".sound-toggle").click();return;}
    if(e.code==="KeyV" && (mode==="race" || mode==="countdown")){
      if(!e.repeat){mountedCamera=!mountedCamera;render(0);}
      return;
    }
    if(mode==="inspection"){
      if(e.code==="Escape"){e.preventDefault();home();}
      else if(["KeyA","KeyD","ArrowLeft","ArrowRight"].includes(e.code)){
        e.preventDefault();inspectAngle+=(e.code==="KeyA"||e.code==="ArrowLeft"?-1:1)*.16;render(0);
      }
      return;
    }
    if(e.code==="Enter"&&mode==="home"&&(document.activeElement===document.body||document.activeElement===$("start"))){
      e.preventDefault();if(!e.repeat)start();return;
    }
    if(mode==="home")return;
    if(e.code==="KeyR"){e.preventDefault();if(!e.repeat)start();return;}
    if(e.code==="Escape"||e.code==="KeyP"){e.preventDefault();if(!e.repeat){if(mode==="paused")resume();else pause();}return;}
    if((mode==="race" || mode==="countdown") && driveCodes.includes(e.code)){
      e.preventDefault();
      if(!e.repeat)pendingKeys.push({code:e.code,at:e.timeStamp,down:true});
    }
  });
  window.addEventListener("keyup",e=>{
    if((mode==="race"||mode==="countdown") && driveCodes.includes(e.code))
      pendingKeys.push({code:e.code,at:e.timeStamp,down:false});
  });
  window.addEventListener("blur",enterBackground);
  window.addEventListener("pagehide",enterBackground);
  window.addEventListener("collector-ready",()=>{if(view && mode==="inspection")render(0);});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)enterBackground();});
  window.addEventListener("resize",()=>{if(view && mode!=="home" && mode!=="ridge"){render(0);if(mode!=="inspection")drawMap();}});
  $("course").onchange=e=>selectCourse(e.target.value);
  stages.forEach(stage=>{
    const option=document.createElement("option");option.value=stage.code;$("stage-options").append(option);stageOptions.push(option);
    const mark=document.createElement("i");$("career-line").append(mark);stageMarks.push(mark);
  });
  garageUI=setupGarage(garage,{sound,activate:activateSound,drive:start,
    preview(id){if(effectFrame)stopEffectPreview();car.modelId=id;view.setVehicle?.(id);render(0);}
  });
  garage.init();
  selectCourse(location.hash==="#rainridge"?"rainridge":"tour");setMuted(muted);
  if(location.hash==="#garage")inspect(garage.load().equipped);
  const showcase=/^#garage\/([A-Z0-9]+)\/fx$/.exec(location.hash);
  if(showcase && LastCallFleet.find(showcase[1])){
    inspect(showcase[1]);inspectAngle=.53;view.reset();render(0);
    const image=window.LastCallBodies?.[showcase[1]]?.image;
    Promise.resolve(image?.decode()).then(()=>{
      if(mode==="inspection" && car.modelId===showcase[1] && !document.hidden)$("inspect-fx").click();
    }).catch(()=>{});
  }
})();
