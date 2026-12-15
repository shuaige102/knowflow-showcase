// The navigation and garage share one light rig, material setup, runway and model.
function studioForLastCall(T,c,road){
 let r;
 try{
   const options={alpha:true,antialias:true,powerPreference:"high-performance"};
   const context=c.getContext("webgl2",options);
   if(!context)return;
   r=new T.WebGLRenderer({canvas:c,context,...options});
 }catch{return}
 r.outputColorSpace=T.SRGBColorSpace;
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.1;
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.08,85);
 const studio=new T.Scene();
 studio.background=new T.Color(.13,.14,.18);
 function panel(x,y,z,w,h,color){
   const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...color),side:T.DoubleSide}));
   p.position.set(x,y,z);p.lookAt(0,0,0);studio.add(p);
 }
 panel(-4,3,2,3,7,[3.9,4.1,4.5]);
 panel(4,3,-3,1.9,7,[6,5.5,4.9]);
 panel(-1,6,-2,7,2,[4,4.2,4.9]);
 panel(0,1,6,4,.6,[2.1,2.4,2.9]);
 panel(0,-5,0,12,12,[.39,.17,.085]);
 const tools=new T.PMREMGenerator(r),map=tools.fromScene(studio,.03,.1,28);
 scene.environment=map.texture;tools.dispose();
 studio.children.forEach(v=>{v.geometry.dispose();v.material.dispose()});
 scene.add(new T.HemisphereLight(0xfffdf6,0xffbaa0,.78));
 const key=new T.DirectionalLight(0xfff2de,2.2);
 key.position.set(-3.75,6.8,3.2);key.castShadow=true;
 const shadowSize=road?1024:1536;
 key.shadow.mapSize.set(shadowSize,shadowSize);key.shadow.normalBias=.009;key.shadow.bias=-.00023;
 Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:18});
 if(road)Object.assign(key.shadow.camera,{left:-2.45,right:2.45,top:2.9,bottom:-2,near:.1,far:18});
 scene.add(key);
 const edge=new T.DirectionalLight(0xc5dbff,2.25);edge.position.set(2.6,3,-4.5);scene.add(edge);
 // The runway is laid out in metres in the same coordinate system as the tyres.
 // Blend its distant end into the orange studio wall to keep a seamless horizon.
 const track=new T.ShaderMaterial({
  uniforms:{roll:{value:0},viewport:{value:new T.Vector2(1,1)},compact:{value:0},...road?.uniforms},
  vertexShader:`varying vec2 ground;void main(){vec4 pos=modelMatrix*vec4(position,1.);ground=pos.xz;gl_Position=projectionMatrix*viewMatrix*pos;}`,
  fragmentShader:road?.shader || `varying vec2 ground;uniform float roll;uniform vec2 viewport;uniform float compact;
  float line(float x,float halfWidth){float soft=clamp(fwidth(x),.001,.075);return 1.-smoothstep(halfWidth-soft,halfWidth+soft,abs(x));}
  float mark(vec2 p,vec2 a,vec2 b,float width){
    vec2 v=b-a,q=p-a;float distance=length(q-v*clamp(dot(v,q)/dot(v,v),0.,1.));
    return 1.-smoothstep(width-fwidth(distance),width+fwidth(distance),distance);
  }
  float runway(vec2 p){
    float base=line(p.y-.50,.5);
    float a=max(mark(p,vec2(.015,-.1),vec2(.254,.96),.077),
                mark(p,vec2(.493,-.10),vec2(.254,.96),.077));
    a=max(a,line(p.y-.306,.066)*line(p.x-.254,.16));
    float seven=max(line(p.y-.932,.07)*line(p.x-.924,.254),
      mark(p,vec2(1.091,.91),vec2(.803,-.10),.086));
    return base*max(a,seven);
  }
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  void main(){
    vec2 uv=gl_FragCoord.xy/viewport;
    float x=.62*ground.x+.7846*ground.y;
    float s=-.7846*ground.x+.62*ground.y-roll;
    vec3 red=vec3(1.,.364,.155),apricot=vec3(1.,.56,.255);
    float fresnel=smoothstep(-7.,2.5,ground.y);
    float warm=1.-smoothstep(.12,.87,length((uv-vec2(.82,.66))*vec2(.93,1.18)));
    vec3 pigment=mix(red,apricot,.88*warm);
    pigment=mix(pigment,vec3(.952,.252,.07),.5*smoothstep(.34,1.,1.-uv.y));
    vec3 cream=vec3(1.,.947,.815);
    float lane= line(x-1.44,.089)+line(x-1.64,.015);
    float dash=line(x+.57,.087)*line(mod(s+.58,2.35)-1.175,.68);
    float start=line(x+.99,.013);
    float treads=line(x+.81,.065)*line(mod(s,.24)-.12,.068);
    float speed=line(x-2.,.092)*line(mod(s+.45,3.9)-1.95,1.45);
    float number=runway(vec2((2.31-s)/.75,(.164-x)/.57));
    float marks=min(1.,.96*lane+.9*dash+.55*start+.52*treads+.66*speed+.85*number);
    float zone=smoothstep(-8.,-1.7,ground.y)*smoothstep(.18,.46,uv.x+.18*compact);
    float margin = mix(smoothstep(.68,.84,uv.x),1.,compact);
    zone*=1.-margin*(1.-smoothstep(.076,.215,uv.y));
    pigment=mix(pigment,cream,marks*zone);
    float grit=hash(floor(gl_FragCoord.xy));
    pigment+=(grit-.5)*(.012+.029*fresnel);
    gl_FragColor=vec4(pigment,1.);
  }`
 });
 const backdrop=new T.ShaderMaterial({uniforms:track.uniforms,vertexShader:"varying vec2 ground;void main(){ground=vec2(0.,-90.);gl_Position=vec4(position.xy,.999999,1.);}",fragmentShader:track.fragmentShader,depthWrite:false});
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),backdrop);sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);
 const floor=new T.Mesh(new T.PlaneGeometry(150,155),track);
 floor.rotation.x=-Math.PI/2;floor.position.y=-.006;floor.position.z=-50;scene.add(floor);
 const cast=new T.Mesh(new T.PlaneGeometry(24,24),new T.ShadowMaterial({opacity:.32,color:0x531509,depthWrite:false}));
 cast.rotation.x=-Math.PI/2;cast.position.y=.002;cast.renderOrder=0;cast.receiveShadow=true;scene.add(cast);
 const objects={};
 function prepare(model){
   const machine=window.buildSuitcase(model);
   machine.group.traverse(part=>{
      if(!part.isMesh||!part.material)return;
      part.frustumCulled=false;
      const m=part.material;
      if(m.isMeshPhysicalMaterial){m.envMapIntensity=.92;m.clearcoat=.74}
      if(m.isMeshStandardMaterial&&m.metalness>.6)m.envMapIntensity=1.17;
      if(m.isMeshStandardMaterial&&m.roughness>.78){m.envMapIntensity=.43;m.roughness=.76}
   });
   scene.add(machine.group);objects[model]=machine;
   return machine;
 }
 // On a same-tab cover change, project the 3D model at its previous screen
 // position, then let the new camera follow the browser's wipe. No pixels
 // from the old canvas are stretched. Both pages also work independently.
 let lensPose,from,aperture,redraw,canvasBox;
 function project({x,y,span,lens,pitch,yaw}){
   lensPose={x,y,span,lens,pitch,yaw};
   if(from&&canvasBox){
     // On the return, let the kart clear the descending mobile title first.
     const progress=aperture?.effect.getComputedTiming().progress??0;
     const u=road ? 1-(1-progress)**3 : progress;
     const blend=(old,target)=>old+(target-old)*u;
     x=blend((from.x-canvasBox.left)/canvasBox.width,x);
     y=blend((from.y-canvasBox.top)/canvasBox.height,y);
     span=blend(from.span*canvasBox.height,span);
     lens=blend(from.lens,lens);
     pitch=blend(from.pitch,pitch);
     const change=yaw-from.yaw;
     yaw=from.yaw+Math.atan2(Math.sin(change),Math.cos(change))*u;
   }
   const w=c.clientWidth,h=c.clientHeight;
   camera.position.set(0,1.08+lens*Math.sin(pitch),lens*Math.cos(pitch));
   camera.lookAt(0,1.08,0);
   camera.fov=2*Math.atan(span/(2*lens))*180/Math.PI;
   camera.setViewOffset(w,h,w*(.5-x),h*(.5-y),w,h);
   return yaw;
 }
 const keyframe="a7-camera";
 window.addEventListener("runway-pass",({detail:{opening,view}})=>{
   try {
     const panel=document.querySelector(".gallery .race");
     const cut=panel?getComputedStyle(panel).clipPath:null;
     const box=c.getBoundingClientRect();
     if(!opening){
       if(!lensPose||!box.height)return;
       const {x,y,span,lens,pitch,yaw}=lensPose;
       sessionStorage.setItem(keyframe,JSON.stringify({
         x:box.left+x*box.width,y:box.top+y*box.height,span:span/box.height,
         lens,pitch,yaw,cut,at:Date.now()
       }));
       return;
     }
     const frame=JSON.parse(sessionStorage.getItem(keyframe));
     sessionStorage.removeItem(keyframe);
     if(!frame||!box.height||Date.now()-frame.at>4000)return;
     if(cut||frame.cut)document.documentElement.style.setProperty("--cut-small",cut||frame.cut);
     canvasBox=box;from=frame;
     if(panel)panel.style.clipPath="none";
     const reset=()=>{
       panel?.style.removeProperty("clip-path");
       from=aperture=canvasBox=null;redraw?.();
     };
     view.ready.then(()=>{
       aperture=document.getAnimations({subtree:true}).find(a=>a.animationName==="open-runway");
       if(!aperture){reset();return}
       function follow(){
         if(!aperture)return;
         redraw?.();
         requestAnimationFrame(follow);
       }
       follow();
     },reset);
     view.finished.then(reset,reset);
   }catch{from=null} // Private browsing can disable tab storage.
 });
 return {r,scene,camera,track,objects,prepare,project,onTravel:fn=>{redraw=fn}};
}

/* The original A7 luggage racer and the collector car share their in-game geometry with the cover. */
(()=>{
 const T=window.THREE,el=s=>document.querySelector(s);
 const section=el(".intro"),art=el(".kinetic"),c=art.querySelector("canvas");
 const surface=el("#turntable"),toolbar=el(".car-tools"),swap=el(".change-car"),spin=el(".spin"),status=el("#car-state");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 if(!T||!window.buildSuitcase)return;
 const studio=studioForLastCall(T,c);
 if(!studio)return;
 const {r,scene,track,objects,prepare,project}=studio;
 let id="A7",car=prepare("A7");
 let dragging=false,active=false,x0=0,y0=0,when=0,dragId,turn=0,theta=0,velocity=0;
 let cursor=0,eased=0,compact=false,clock=0,previous=0,frame=0,visible=true,slide=0,stageH=0;
 let switching=false,startSwitch=-1,nextCar=null,lowAngle=0,opening=1;
 let cx=.7,cy=.46;
 const tau=Math.PI*2;
 function layout(){
   const w=c.clientWidth,h=c.clientHeight;
   compact=w<=h;
   const dpr=Math.min(2,devicePixelRatio,2160/Math.max(1,w),1680/Math.max(1,h));
   r.setPixelRatio(dpr);r.setSize(w,h,false);
   track.uniforms.viewport.value.set(c.width,c.height);
   track.uniforms.compact.value=compact?1:0;
   const aspect=w/h;
   stageH=compact?Math.max(5.18,2.60/aspect):(Math.max(3.42,5.15/aspect));
   cy=compact?(h<636?.654:.626):.461;
   cx=compact?.51:.712;
   render(0);schedule();
 }
 function describe(){
   const angle=Math.round((turn%tau+tau)%tau*360/tau);
   surface.setAttribute("aria-valuenow",String(angle));
   surface.setAttribute("aria-valuetext",angle+" 度");
 }
 function render(dt){
   const stop=reduced.matches;
   if(!stop)clock+=dt;
   if(!dragging&&Math.abs(velocity)>.003){
      turn+=velocity*dt;velocity*=Math.exp(-6.8*dt);describe();
   }else if(!dragging)velocity=0;
   const a=stop?1:1-Math.exp(-(dragging?25:10)*dt);
   theta+=(turn-theta)*a;eased+=(cursor-eased)*a;
   let entry=0;
   if(switching && nextCar){
      const elapsed=stop?1:Math.min(1,(performance.now()-startSwitch)/660);
      if(elapsed>=.5&&id!==nextCar){
         car.group.visible=false;id=nextCar;car=objects[id];car.group.visible=true;
         theta=turn=velocity=0;describe();
         const suit=id==="A7";
         swap.querySelector("span").textContent=suit?"换座驾":"登机箱";
         swap.setAttribute("aria-label",suit?"切换座驾，查看 AMG ONE":"切换座驾，查看四轮登机箱");
         status.textContent=suit?"四轮登机箱":"奔驰 AMG ONE";
         surface.setAttribute("aria-label",suit?"旋转登机箱":"旋转 AMG ONE");
      }
      entry=elapsed<.5?4*elapsed*elapsed:-4*(1-elapsed)*(1-elapsed);
      if(elapsed>=1){nextCar=null;switching=false;swap.disabled=false}
   }
   const race=id==="A7";
   if(Math.abs((race?0:1)-lowAngle)>.0001){
      lowAngle+=((race?0:1)-lowAngle)*(stop?1:1-Math.exp(-13*dt));
   }
   opening=stop?0:opening*Math.exp(-3.85*dt);
   const yaw=(race?-.877:2.31)+theta+(stop?0:eased*.22+.245*opening);
   const drive=slide*slide*7+entry*6;
   const maxWidth=c.clientWidth/c.clientHeight*stageH;
   const s=race?1:Math.min(.854,maxWidth*(compact?.245:.137));
   car.group.scale.setScalar(s);
   car.group.rotation.y=project({x:cx,y:cy-.60*lowAngle/stageH,span:stageH,lens:6.5,pitch:compact?.272:.254,yaw});
   car.group.position.set(drive*.786,0,-drive*.62);
   car.update({s:Math.max(0,drive),speed:Math.abs(entry)*18+slide*24,steerAxis:dragging?-.36:0,acceleration:slide*4.5,slipAngle:0,time:clock},dt);
   track.uniforms.roll.value=-slide*2.35;
   r.render(scene,studio.camera);
 }
 function loop(now){
    frame=0;
    if(document.hidden||!visible||slide>=1||r.getContext().isContextLost()){previous=0;return}
    const dt=previous?Math.min(.060,(now-previous)/1000):.016;previous=now;
    render(dt);
    const moving=Math.abs(turn-theta)>.0007 || Math.abs(velocity)>.004 || Math.abs(cursor-eased)>.001 ||
      Math.abs((id==="A7"?0:1)-lowAngle)>.0005 || opening>.002;
    if((!reduced.matches && moving) || (switching && nextCar))schedule();
    else previous=0;
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(loop)}
 function script(src){
    return new Promise((resolve,reject)=>{const el=document.createElement("script");el.onload=resolve;el.onerror=reject;el.src="play/game/"+src;document.head.appendChild(el)});
 }
 swap.addEventListener("click",async()=>{
   if(switching)return;
   swap.disabled=true;switching=true;
   const next=id==="A7"?"ONE":"A7";
   try{
     if(!objects[next]){
       status.textContent="正在加载 AMG ONE";
       swap.querySelector("span").textContent="加载中";
       if(!window.LastCallBodies?.ONE)await script("car-ONE.js");
       const data=window.LastCallBodies.ONE;data.tex="play/game/car-ONE.webp";
       if(!window.RaceWake)await script("drive-wake.js");
       if(!window.AmgBoost)await script("boost-arc.js");
       if(!window.mountCollectorBody)await script("collector-rig.js");
       await window.collectorTexturesReady;
       prepare(next).group.visible=false;
     }
     nextCar=next;startSwitch=performance.now();schedule();
   }catch(e){
     swap.disabled=false;switching=false;
     swap.querySelector("span").textContent="重新加载";
     status.textContent="座驾未能加载";
     console.warn("Car unavailable",e);
   }
 });
 function add(delta){
    velocity=0;turn+=delta;describe();schedule();
 }
 spin.addEventListener("click",()=>add(Math.PI*.5));
 surface.addEventListener("keydown",e=>{
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
     e.preventDefault();add(e.key==="ArrowRight"?Math.PI/12:-Math.PI/12);
   }else if(e.key==="Home"||e.key==="End"){e.preventDefault();add(-turn)}
 });
 surface.addEventListener("pointerdown",e=>{
   if(!e.isPrimary||e.button!==0||switching)return;
   x0=e.clientX;y0=e.clientY;when=e.timeStamp;velocity=0;
   active=true;dragId=e.pointerId;surface.setPointerCapture(dragId);
 });
 surface.addEventListener("pointermove",e=>{
   if(!active||e.pointerId!==dragId)return;
   const dx=e.clientX-x0;
   if(!dragging&&Math.abs(dx)<4)return;
   if(!dragging&&e.pointerType==="touch"&&Math.abs(e.clientY-y0)>Math.abs(dx))return;
   dragging=true;
   const delta=dx*4.3/surface.clientWidth;
   velocity=Math.max(-6,Math.min(6,delta*1000/Math.max(12,e.timeStamp-when)));
   turn+=delta;x0=e.clientX;when=e.timeStamp;describe();schedule();
 });
 function finish(e){
   if(e.pointerId!==dragId)return;
   if(e.timeStamp-when>90||reduced.matches||e.type==="pointercancel")velocity=0;
   active=false;dragging=false;dragId=null;schedule();
 }
 for(const type of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(type,finish);
 section.addEventListener("pointermove",e=>{
   if(e.pointerType!=="touch"&&!dragging&&!reduced.matches){cursor=(e.clientX/innerWidth-.5)*2;schedule()}
 },{passive:true});
 section.addEventListener("pointerleave",()=>{cursor=0;schedule()});
 art.addEventListener("part",e=>{slide=e.detail;if(slide<1)schedule()});
 document.addEventListener("visibilitychange",schedule);reduced.addEventListener("change",schedule);
 c.addEventListener("webglcontextlost",e=>{e.preventDefault();art.classList.remove("is-live");toolbar.hidden=surface.hidden=true});
 c.addEventListener("webglcontextrestored",()=>{layout();art.classList.add("is-live");toolbar.hidden=surface.hidden=false});
 new ResizeObserver(layout).observe(art);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule()}).observe(art);
 studio.onTravel(schedule);
 layout();
 art.classList.add("is-live");toolbar.hidden=surface.hidden=false;schedule();
})();
