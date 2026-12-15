(()=>{
 const q=s=>document.querySelector(s);
 const stages=[{"speed": 100, "phase": "滑行", "elapsed": 0.0}, {"speed": 100, "phase": "滑行", "elapsed": 0.1}, {"speed": 100, "phase": "滑行", "elapsed": 0.2}, {"speed": 100, "phase": "滑行", "elapsed": 0.3}, {"speed": 101, "phase": "滑行", "elapsed": 0.4}, {"speed": 99, "phase": "入弯蓄力", "elapsed": 0.5}, {"speed": 95, "phase": "入弯蓄力", "elapsed": 0.6}, {"speed": 91, "phase": "入弯蓄力", "elapsed": 0.7}, {"speed": 87, "phase": "入弯蓄力", "elapsed": 0.8}, {"speed": 84, "phase": "入弯蓄力", "elapsed": 0.9}, {"speed": 80, "phase": "入弯蓄力", "elapsed": 1.0}, {"speed": 79, "phase": "出弯小喷", "elapsed": 1.1}, {"speed": 89, "phase": "出弯小喷", "elapsed": 1.2}, {"speed": 97, "phase": "出弯小喷", "elapsed": 1.3}, {"speed": 104, "phase": "出弯小喷", "elapsed": 1.4}, {"speed": 109, "phase": "出弯小喷", "elapsed": 1.5}, {"speed": 112, "phase": "入弯蓄力", "elapsed": 1.6}, {"speed": 115, "phase": "释放氮气", "elapsed": 1.7}, {"speed": 119, "phase": "释放氮气", "elapsed": 1.8}, {"speed": 124, "phase": "释放氮气", "elapsed": 1.9}, {"speed": 128, "phase": "释放氮气", "elapsed": 2.0}, {"speed": 133, "phase": "释放氮气", "elapsed": 2.1}, {"speed": 137, "phase": "释放氮气", "elapsed": 2.2}, {"speed": 141, "phase": "释放氮气", "elapsed": 2.3}, {"speed": 146, "phase": "释放氮气", "elapsed": 2.4}, {"speed": 150, "phase": "释放氮气", "elapsed": 2.5}],slider=q("#shuttle"),photo=q("#freeze"),phase=q("#phase"),speed=q("#speed");
 const buttons=[...document.querySelectorAll("[data-id]")],cache=[];
 const url=i=>"media/drift/"+String(i).padStart(2,"0")+".webp";
 function show(i){
   const d=stages[i];
   slider.value=i;photo.src=url(i);phase.textContent=d.phase;
   speed.textContent=d.speed+" km/h";
   slider.setAttribute("aria-valuetext",d.elapsed.toFixed(1)+" 秒，"+d.phase+"，时速 "+d.speed+" 公里");
   buttons.forEach(b=>b.setAttribute("aria-pressed",String(stages[b.dataset.id].phase===d.phase)));
 }
 function open(name){
   if(name==="drift"){
     show(Number(slider.value));
     if(!cache.length)stages.forEach((d,i)=>{const img=new Image();img.src=url(i);cache.push(img)});
   }
   document.getElementById(name).showModal();
   document.dispatchEvent(new Event("open-panel"));
 }
 for(const link of document.querySelectorAll("[data-open]")){
   link.hidden=false;
   link.addEventListener("click",()=>open(link.dataset.open));
 }
 for(const panel of document.querySelectorAll("dialog")){
    panel.querySelector(".dismiss").addEventListener("click",()=>panel.close());
    panel.addEventListener("click",e=>{if(e.target===panel)panel.close()});
    panel.addEventListener("close",()=>document.dispatchEvent(new Event("close-panel")));
 }
 slider.addEventListener("input",()=>show(Number(slider.value)));
 for(const b of buttons)b.addEventListener("click",()=>show(Number(b.dataset.id)));
 const touch=matchMedia("(pointer:coarse)");
 const entries=[...document.querySelectorAll("main .launch")];
 const copy=q(".copy-game"),notice=q(".copy-state"),field=q(".game-url");
 // A copied link must also work when the portfolio is opened from a ZIP.
 const publicPage=document.querySelector('link[rel="canonical"]')?.href||
   "https://shuaige102.github.io/knowflow-showcase/portfolio/last-call/";
 const gameUrl=new URL(q("#guide .launch").getAttribute("href"),publicPage).href;
 function device(){
   copy.hidden=!touch.matches;
   for(const a of entries){
     a.lastChild.textContent=touch.matches?"电脑试玩":"开始试玩";
     a.setAttribute("aria-label",touch.matches?"电脑试玩，查看键盘操作说明":"开始试玩，在新标签页打开桌面游戏");
   }
 }
 for(const a of entries)a.addEventListener("click",e=>{
   if(touch.matches){e.preventDefault();open("guide")}
 });
 copy.addEventListener("click",async()=>{
   field.hidden=true;
   try{
     await navigator.clipboard.writeText(gameUrl);
     notice.textContent="链接已复制，可在电脑浏览器中打开。";
   }catch{
     field.value=gameUrl;field.hidden=false;field.focus();field.select();
     notice.textContent="长按下方链接复制，在电脑浏览器中打开。";
   }
   notice.hidden=false;
 });
 q("#guide").addEventListener("close",()=>{field.hidden=notice.hidden=true});
 device();touch.addEventListener("change",device);
 if(location.hash==="#drift")open("drift");
})();
