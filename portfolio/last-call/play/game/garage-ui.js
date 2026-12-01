"use strict";
window.setupGarage=function(store,{preview,drive,sound,activate}){
  const $=id=>document.getElementById(id),{cars,find}=LastCallFleet;
  const wheel=$("wheel"),stage=$("pack-stage"),packet=$("packet"),list=$("collection");
  document.documentElement.style.setProperty("--fleet-size",100*cars.length+"%");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let selected=store.load().equipped,prize=null,phase="idle",revision=0,receipt=[];
  const stripes={初始:"#bad5d2",精选:"#a4efd1",稀有:"#b9b6ff",典藏:"#f9cf76"};
  function part(tag,cls,value){
    const el=document.createElement(tag);if(cls)el.className=cls;if(value)el.textContent=value;return el;
  }
  function thumb(car){
    const el=part("span","fleet-thumb");
    el.style.setProperty("--slot",(cars.indexOf(car)*100/(cars.length-1))+"%");el.setAttribute("aria-hidden","true");return el;
  }
  for(const car of [...cars.slice(-3),...cars.slice(0,-3)]){
    const row=part("button","fleet-row"),label=part("span");
    label.append(part("small","",car.id+" · "+(car.id===LastCallFleet.starterCar?"建档赠礼":car.tier)),part("b","",car.name));
    row.dataset.id=car.id;row.append(thumb(car),label,part("em"));
    row.onclick=()=>select(car.id);list.append(row);
  }
  function select(id){
    selected=id;preview(id);refresh();
  }
  function refresh(){
    const s=store.load(),full=s.owned.length===cars.length,car=find(selected);
    $("home-tickets").textContent=s.tickets+" 张券";
    $("garage-tickets").textContent=s.tickets+" 张券";
    $("garage-claim").hidden=s.welcome100;
    $("collection-count").textContent="已收藏 "+s.owned.length+" / "+cars.length;
    $("garage-storage").hidden=!store.temporary;
    for(const row of list.children){
      const id=row.dataset.id;
      row.setAttribute("aria-pressed",String(id===selected));
      row.lastChild.textContent=id===s.equipped?"出战中":s.owned.includes(id)?"已收藏":"待收藏";
    }
    $("inspect-code").textContent=car.id+"  /  "+car.tier+(car.id===LastCallFleet.starterCar?"  ·  建档赠礼":"");
    $("inspect-name").textContent=car.name;$("inspect-type").textContent=car.type;
    const t=car.tune;
    $("inspect-tune").textContent=car.role+"　·　平路极速 "+Math.round(40.5*t.top*3.6)+" km/h　·　满氮 "+(98*t.endurance/28).toFixed(1)+" 秒";
    const owned=s.owned.includes(selected),equipped=s.equipped===selected;
    $("inspect-equip").disabled=!owned || equipped;
    $("inspect-equip").textContent=equipped?"当前座驾":owned?"设为座驾":"待抽取";
    $("inspect-start").hidden=!owned;
    $("inspect-start").textContent=equipped?"开始驾驶":"换上并发车";
    if(!wheel.open)return;
    $("wheel-balance").textContent="抽车券 × "+s.tickets+"　 /　收藏 "+s.owned.length+" / "+cars.length;
    const choices=store.pool(s),sum=choices.reduce((n,v)=>n+v.weight,0);
    const odds=choices.map(v=>v.name+" "+Number((100*v.weight/sum).toFixed(1))+"%").join("　·　");
    $("odds").textContent=full?"全部车型已入库。":(s.duplicates===2?"下次必得新车。":"下次抽取概率　")+odds;
    $("wheel-draw").hidden=(phase!=="idle" && phase!=="won") || (phase==="won" && (full || !s.tickets));
    $("wheel-draw").className=phase==="won"?"secondary":"primary";
    $("prize-drive").className="primary";
    $("wheel-draw").disabled=full || !s.tickets;
    hit.disabled=full || !s.tickets || phase!=="idle";
    $("wheel-draw").textContent=full?"全部已集齐":s.tickets?"单抽 · 1 券":"抽车券不足";
    $("wheel-ten").hidden=!["idle","won"].includes(phase)||full;
    $("wheel-ten").disabled=s.tickets<10;
    $("pack-history").hidden=phase!=="idle" || !s.lastPack.length;
    $("wheel-skip").hidden=phase!=="rolling";
    $("prize-drive").hidden=phase!=="won";
    if(phase==="idle"){
      $("prize-title").textContent=full?"车库已集齐":s.duplicates===2?"这包必得新车":"撕开赛车卡包";
      $("prize-copy").textContent=full?"回车库挑选座驾，带它上赛道。":
        !s.tickets?"限时赛完赛得 4 张券，无尽模式手动通过检查点得 2 张。":
        "横向撕开封边可单抽，也可以一次拆十包。";
    }
  }
  const strip=packet.querySelector(".packet-strip"),pouch=packet.querySelector(".packet-body"),hit=$("tear-hit");
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const crimp=Array.from({length:81},(_,i)=>(i*1.25)+"% "+(i%2?.72:0)+"%");
  const bottom=Array.from({length:81},(_,i)=>(100-i*1.25)+"% "+(i%2?99.28:100)+"%");
  packet.style.setProperty("--crimp","polygon("+crimp.concat(bottom).join(",")+")");
  let drag=null,timer=0,autoFrame=0,springFrame=0,studioFrame=0,studio=null,cardPress=null;
  const cut=Array(33).fill(0);
  for(let i=0;i<18;i++){
    const flake=part("i");const angle=(i*.618+.09)*Math.PI*2;
    flake.style.setProperty("--dx",Math.cos(angle)*(95+(i%4)*25)+"px");
    flake.style.setProperty("--dy",Math.sin(angle)*(70+(i%5)*19)-54+"px");
    flake.style.setProperty("--delay",.17+i%5*.045+"s");
    flake.style.setProperty("--turn",(i*53)+"deg");stage.querySelector(".foil-flecks").append(flake);
  }
  function setTear(progress,fromRight=false){
    const line=cut.map((v,i)=>(100*i/32)+"% "+(14+v+Math.sin(i*2.4)*.31).toFixed(2)+"%");
    strip.style.clipPath="polygon(0 0,100% 0,"+line.slice().reverse().join(",")+")";
    pouch.style.clipPath="polygon("+line.join(",")+",100% 100%,0 100%)";
    const sign=fromRight?-1:1;
    const peel="translate("+sign*progress*3+"%,"+(-3.8*progress)+"%) rotate("+sign*progress*8+"deg)";
    strip.style.transformOrigin=fromRight?"left 14%":"right 14%";
    strip.style.transform=peel;packet.style.setProperty("--peel",peel);
    packet.style.setProperty("--tear",progress*100+"%");
  }
  function resetPose(){
    stage.style.setProperty("--rx","0deg");stage.style.setProperty("--ry","0deg");
    stage.style.setProperty("--gx","50%");stage.style.setProperty("--gy","38%");
    studio?.pose(0,0);
  }
  function releasePointer(){
    const held=drag;drag=null;
    if(held && hit.hasPointerCapture(held.id))hit.releasePointerCapture(held.id);
  }
  function resetPack(){
    cancelAnimationFrame(studioFrame);studio?.hide();
    cancelAnimationFrame(springFrame);releasePointer();cut.fill(0);setTear(0);resetPose();cardPress=null;
    delete $("motor-card").dataset.back;delete $("card-live").dataset.ready;
    $("motor-card").tabIndex=-1;
    $("pack-results").hidden=true;$("pack-results").replaceChildren();
  }
  function showWheel(){
    if(wheel.open)return;
    prize=null;receipt=[];phase="idle";wheel.dataset.phase=phase;$("wheel-rules").open=false;
    resetPack();wheel.showModal();refresh();
  }
  function paintCard(car){
    $("card-art").style.setProperty("--slot",cars.indexOf(car)*100/(cars.length-1)+"%");
    $("card-id").textContent=car.id;$("card-name").textContent=car.name;$("card-type").textContent=car.type;
    if(window.LastCallBodies?.[car.id]){
      const split=car.name.indexOf(" ");
      $("card-name").replaceChildren(part("small","",car.name.slice(0,split)),document.createTextNode(car.name.slice(split+1)));
    }
    $("card-tier").textContent=car.tier;$("card-count").textContent=String(cars.indexOf(car)).padStart(2,"0")+" / "+(cars.length-1);
    $("back-serial").textContent="LC / S01 / "+car.id;
    $("motor-card").setAttribute("aria-label",car.name+"，"+car.tier+"赛车卡。点击或按回车翻面，左右键倾斜。");
    stage.dataset.tier=car.tier;
    stage.style.setProperty("--tier",stripes[car.tier]);stage.dataset.scene=["R5","B4","S8"].includes(car.id)?"mountain":
      ["M6","P3","G12","T2"].includes(car.id)?"coast":"night";
  }
  function inspectPrize(index){
    prize=receipt[index];
    const car=find(prize.id),s=store.load();paintCard(car);resetPose();
    delete $("motor-card").dataset.back;
    for(const [i,btn] of [...$("pack-results").children].entries())btn.setAttribute("aria-pressed",String(i===index));
    $("prize-title").replaceChildren(part("small","prize-status",prize.duplicate?"已收藏":"新车入库"),document.createTextNode(car.name));
    $("prize-copy").textContent=receipt.length>1?"本次开出 "+receipt.length+" 辆，"+receipt.filter(p=>!p.duplicate).length+" 辆新入库。点车卡下方的车型即可检视或发车。":prize.duplicate?(s.duplicates===2?"连续两次重复，下次必得新车。":"这辆已收藏。"):
      (s.owned.length===cars.length?"全车系收集完成。":"移动指针看车漆与箔光，点一下翻看卡背。");
    $("motor-card").tabIndex=0;select(prize.id);cancelAnimationFrame(studioFrame);
    studioFrame=requestAnimationFrame(()=>{
      if(!wheel.open || phase!=="won")return;
      try{studio??=createCardStudio($("card-live"));studio.show(car.id);}
      catch{studio?.dispose();studio=null;}
    });
  }
  function reveal(){
    if(!receipt.length || phase!=="rolling")return;
    clearTimeout(timer);phase="won";wheel.dataset.phase=phase;
    const grid=$("pack-results");grid.replaceChildren();grid.hidden=receipt.length<2;
    if(receipt.length>1)receipt.forEach((p,i)=>{
      const car=find(p.id),btn=part("button");
      btn.append(thumb(car),part("b","",car.name),part("small","",p.duplicate?"已收藏":"新入库"));
      btn.onclick=()=>inspectPrize(i);grid.append(btn);
    });
    let best=receipt.findIndex(p=>!p.duplicate && ["FXX","ONE","WR"].includes(p.id));
    if(best<0)best=receipt.findIndex(p=>!p.duplicate);
    inspectPrize(Math.max(0,best));sound.garageWin(!prize.duplicate);$("prize-drive").focus({preventScroll:true});
  }
  async function spendAndOpen(token,count=1){
    if(token!==revision || !wheel.open)return;
    phase="saving";wheel.dataset.phase=phase;releasePointer();refresh();
    const result=await store.drawMany(count);
    if(token!==revision || !wheel.open)return;
    if(!result.length){phase="idle";wheel.dataset.phase=phase;resetPack();refresh();return;}
    receipt=result;prize=receipt.find(p=>!p.duplicate && ["FXX","ONE","WR"].includes(p.id)) || receipt.find(p=>!p.duplicate) || receipt[0];
    paintCard(find(prize.id));resetPose();phase="rolling";wheel.dataset.phase=phase;
    $("prize-title").textContent="封边已撕开";$("prize-copy").textContent="";
    sound.packRip(1);refresh();
    if(reduced.matches)reveal();
    else {timer=setTimeout(reveal,1430);$("wheel-skip").focus({preventScroll:true});}
  }
  function autoOpen(count=1){
    if(phase!=="idle" && phase!=="won")return;
    const token=++revision;activate();resetPack();phase="tearing";wheel.dataset.phase=phase;
    $("prize-title").textContent="正在拆封";$("prize-copy").textContent="";refresh();
    const start=performance.now();
    function tick(t){
      if(token!==revision)return;
      const f=reduced.matches?1:clamp((t-start)/440,0,1);setTear(f);
      if(f<1)autoFrame=requestAnimationFrame(tick);else spendAndOpen(token,count);
    }
    tick(start);
  }
  function tilt(x,y){
    const amount=reduced.matches?0:1;
    stage.style.setProperty("--rx",(-y*12*amount)+"deg");stage.style.setProperty("--ry",(x*18*amount)+"deg");
    stage.style.setProperty("--gx",(50+40*x)+"%");stage.style.setProperty("--gy",(50+40*y)+"%");
    if(phase==="won")studio?.pose(x*amount,y*amount);
  }
  stage.addEventListener("pointermove",e=>{
    const rect=(phase==="won"?$("motor-card"):packet).getBoundingClientRect();
    tilt(clamp((e.clientX-rect.left)/rect.width*2-1,-1,1),clamp((e.clientY-rect.top)/rect.height*2-1,-1,1));
  });
  stage.addEventListener("pointerleave",()=>{if(!drag)resetPose();});
  $("motor-card").onkeydown=e=>{
    if(e.key==="ArrowLeft" || e.key==="ArrowRight"){e.preventDefault();tilt(e.key==="ArrowLeft"?-.85:.85,-.26);}
    else if(e.key==="Enter" || e.key===" "){e.preventDefault();if(!e.repeat)flip();}
  };
  function flip(){
    if(phase!=="won")return;
    const card=$("motor-card");card.dataset.back=String(card.dataset.back!=="true");
    sound.packRip(.22);
  }
  $("motor-card").onpointerdown=e=>{cardPress={id:e.pointerId,x:e.clientX,y:e.clientY};};
  $("motor-card").onpointerup=e=>{
    if(cardPress?.id===e.pointerId && Math.hypot(e.clientX-cardPress.x,e.clientY-cardPress.y)<8)flip();
    cardPress=null;
  };
  $("motor-card").onpointercancel=()=>{cardPress=null;};
  hit.onpointerdown=e=>{
    if(phase!=="idle" || hit.disabled || drag || e.button!==0)return;
    const r=hit.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    if(y>.31 || (x>.29 && x<.71))return;
    activate();cancelAnimationFrame(springFrame);cut.fill(0);drag={id:e.pointerId,right:x>.5,x:e.clientX,y:e.clientY,r,progress:0,step:0};
    hit.setPointerCapture(e.pointerId);e.preventDefault();
  };
  hit.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id)return;
    const d=drag,delta=(e.clientX-d.x)*(d.right?-1:1)/d.r.width;
    const p=clamp(delta/.64,0,1);
    if(p<=d.progress)return;
    const idx=Math.round(p*32),dy=clamp((e.clientY-d.y)/d.r.height*45,-3.7,5.5);
    for(let i=Math.round(d.progress*32);i<=idx;i++)cut[d.right?32-i:i]=dy;
    d.progress=p;setTear(p,d.right);
    if(Math.floor(p*7)>d.step){d.step=Math.floor(p*7);sound.packRip(.28+p*.30);}
    if(p===1)spendAndOpen(++revision);
  };
  function cancelDrag(){
    if(!drag)return;
    const {progress,right}=drag;releasePointer();resetPose();
    const start=performance.now(),shape=cut.slice();
    function spring(now){
      const t=(now-start)/1000;
      if(t>.40 || reduced.matches){cut.fill(0);setTear(0);return;}
      const decay=Math.exp(-11*t)*Math.cos(17*t);
      for(let i=0;i<cut.length;i++)cut[i]=shape[i]*decay;
      setTear(progress*decay,right);springFrame=requestAnimationFrame(spring);
    }
    spring(start);
  }
  hit.onpointerup=hit.onpointercancel=hit.onlostpointercapture=cancelDrag;
  hit.onclick=e=>{if(e.detail===0 && phase==="idle")autoOpen();};
  $("wheel-open").onclick=()=>{activate();showWheel();};
  $("wheel-draw").onclick=()=>autoOpen(1);$("wheel-ten").onclick=()=>autoOpen(10);
  $("pack-history").onclick=()=>{receipt=store.load().lastPack;if(receipt.length){phase="rolling";reveal();}};
  $("wheel-close").onclick=()=>wheel.close();$("wheel-skip").onclick=reveal;
  wheel.addEventListener("close",()=>{
    revision++;cancelAnimationFrame(autoFrame);cancelAnimationFrame(studioFrame);clearTimeout(timer);
    studio?.dispose();studio=null;resetPack();phase="idle";
  });
  window.addEventListener("resize",()=>{if(wheel.open && phase==="won")studio?.pose(0,0);});
  $("garage-claim").onclick=()=>store.claimWelcome();
  $("garage-export").onclick=()=>{
    const text=JSON.stringify({game:"last-call",garage:store.load()},null,2);
    const url=URL.createObjectURL(new Blob([text],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="末班登机-车库存档.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $("garage-import").onclick=()=>$("garage-file").click();
  $("garage-file").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>32768)throw Error("文件过大");
      const count=await store.restore(JSON.parse(await file.text()));
      select(store.load().equipped);$("garage-file-status").textContent="已恢复，共收藏 "+count+" 辆。";
    }catch(_){$("garage-file-status").textContent="读取失败，请选择《末班登机》导出的车库 JSON 文件。";}
    e.target.value="";
  };
  window.addEventListener("storage",e=>{if(e.key===LastCallFleet.storageKey || e.key===LastCallFleet.backupKey)refresh();});
  $("inspect-equip").onclick=()=>store.equip(selected);
  $("inspect-start").onclick=async()=>{await store.equip(selected);drive();};
  $("prize-drive").onclick=async()=>{
    if(phase!=="won" || !prize)return;
    const id=prize.id;await store.equip(id);wheel.close();drive();
  };
  refresh();
  return {refresh,showWheel,open(id){select(find(id)?id:store.load().equipped);}};
};
