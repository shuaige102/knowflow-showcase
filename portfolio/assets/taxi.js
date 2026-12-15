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

// Follow the original A7 through a bend. Distance is in metres, shared by
// the wheels, painted track, steering and the sprung case on its chassis.
(()=>{
  const art=document.querySelector(".track-art"),c=art.querySelector("canvas");
  const T=window.THREE;
  if(!T||!window.buildSuitcase)return;
  const road={
    uniforms:{bend:{value:0},push:{value:0},move:{value:0}},
    shader:`varying vec2 ground;
    uniform vec2 viewport;
    uniform float roll,compact,bend,push,move;
    float band(float x,float w){
      float aa=clamp(fwidth(x)*.66,.0008,.21);
      return 1.-smoothstep(w-aa,w+aa,abs(x));
    }
    float dash(float s,float gap,float len) {
      float edge=min(.36,.018+.35*push)+min(.15,fwidth(s));
      return 1.-smoothstep(len*.5-edge,len*.5+edge,abs(mod(s,gap)-gap*.5));
    }
    float grain(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    void main(){
      vec2 uv=gl_FragCoord.xy/viewport;
      float warm=1.-smoothstep(.08,.88,length((uv-vec2(.83,.68))*vec2(.93,1.18)));
      vec3 pigment=mix(vec3(1.,.333,.105),vec3(1.,.585,.246),.96*warm);
      pigment=mix(pigment,vec3(.934,.214,.055),.62*smoothstep(.34,1.,1.-uv.y));
      float grit=(grain(floor(gl_FragCoord.xy))-.5)*(.013+.023*smoothstep(-7.,2.5,ground.y));
      if(ground.y <= -8.){
        gl_FragColor=vec4(pigment+grit,1.);
        return;
      }
      float s=dot(ground,vec2(-.7846,.62));
      float x=dot(ground,vec2(.62,.7846));
      x+=move+(bend*.105)*s+.028*s*s;
      float p=s-roll;
      vec3 ivory=vec3(1.,.968,.824);
      vec3 tangerine=vec3(1.,.735,.193);
      vec3 cobalt=vec3(.038,.216,.931);
      float mask=smoothstep(-8.,-2.5,ground.y)*(1.-smoothstep(3.6,9.,abs(s)));
      mask*=mix(smoothstep(.27,.60,uv.x+uv.y*.27),1.,compact);
      vec3 ink=pigment;
      // The far kerb carries the A7 stripe in perspective. The long gates
      // and the small timing bars have different repeats to avoid a strobe.
      float farSide=x+1.56;
      ink=mix(ink,ivory,band(farSide,.47));
      ink=mix(ink,cobalt,band(farSide-.04,.29));
      float gate=dash(p+.40*farSide,6.,2.08)*band(farSide-.04,.291);
      ink=mix(ink,mix(tangerine,ivory,.35),gate);
      ink=mix(ink,tangerine,.92*band(farSide+.73,.088));
      ink=mix(ink,ivory,.66*band(farSide+1.02,.016));
      ink=mix(ink,ivory,.57*band(farSide+1.36,.032)*dash(p-1.16,5.,3.45));
      ink=mix(ink,ivory,.86*band(farSide-.69,.026));
      ink=mix(ink,ivory,.80*band(x+.06,.077)*dash(p+.14,4.,2.32));
      ink=mix(ink,ivory,.9*band(x-1.10,.088));
      ink=mix(ink,tangerine,.99*band(x-1.29,.033));
      ink=mix(ink,ivory,.68*band(x-1.56,.122)*dash(p-1.,5.,2.45));
      ink=mix(ink,ivory,.63*band(x-2.1,.026)*dash(p,3.,1.8));
      // Slim scuffs travel under the tyres, with longer streaks at speed.
      float lane=floor((x+.014)*27.);
      float bright=fract(sin(lane*78.43)*42.77);
      float scuff=band(fract((x+.014)*27.)-.5,.06)*dash(p+5.*bright,5.,.25+1.25*bright);
      ink=mix(ink,ivory,scuff*(.10+.16*push));
      pigment=mix(pigment,ink,mask);
      pigment+=grit;
      gl_FragColor=vec4(pigment,1.);
    }`
  };
  const deck=studioForLastCall(T,c,road);
  if(!deck)return;
  const {r,scene,camera,track,prepare}=deck,car=prepare("A7"),uni=track.uniforms;
  const tall=matchMedia("(max-aspect-ratio:1/1)");
  const reduced=matchMedia("(prefers-reduced-motion:reduce)");
  let visible=true,paused=reduced.matches,heading=0,zoom=0,pitch=0,aim=0,interest=0,y=0;
  let dt0=0,frame=0,time=0,distance=0,speed=2.9,punch=0,throttle=0;
  let w=0,h=0,stage=0,cx=0,cy=0;
  function draw(dt){
    const beat=time%7.6;
    const surge=Math.max(0,Math.sin(Math.PI*Math.min(1,beat/2.25)));
    throttle+=(Math.max(surge,punch,zoom*.47)-throttle)*(1-Math.exp(-10*dt));
    const sweep=time*.96;
    const bend=.83*Math.sin(sweep)+.18*Math.sin(sweep*2.14);
    const steer=bend*.55-heading*.54+zoom*.17;
    const drift=.155*Math.sin(sweep-.26)+.052*Math.sin(sweep*1.66)+heading*.31-.10*throttle;
    const lens=5.74-.42*zoom,tilt=(tall.matches ? .244 : .26)+pitch*.043-.029*zoom+.023*Math.sin(sweep*.89)-.032*throttle;
    const size=1.03+.036*zoom+.015*Math.sin(sweep*.95);
    const pan=Math.sin(sweep)*.064+heading*.075+.046*throttle;
    car.group.rotation.y=deck.project({
      x:cx+pan*h/(stage*w),y:cy-.042*zoom/stage,span:stage/size,lens,pitch:tilt,yaw:-.90+drift
    });
    const old=speed;
    const goal=2.8+.55*Math.sin(time*1.45)+1.7*zoom+2.6*throttle;
    speed+=(goal-speed)*(1-Math.exp(-dt*5.6));
    const acceleration=dt>0 ? (speed-old)/dt : 0;
    distance+=speed*dt;
    car.update({s:distance,speed,steerAxis:steer,cornerLoad:steer,acceleration,
      slipAngle:steer*.19,time},dt);
    uni.roll.value=distance%60;
    uni.bend.value=bend;
    uni.move.value=.18*Math.sin(sweep-.28)+heading*.15;
    uni.push.value=zoom*.37+throttle*.63;
    r.render(scene,camera);
  }
  function resize(){
    w=c.clientWidth;h=c.clientHeight;
    if(!w||!h)return;
    const compact=tall.matches, aspect=w/h;
    const dpr=Math.min(devicePixelRatio,1.7,1470/w,1400/h);
    r.setPixelRatio(dpr);r.setSize(w,h,false);
    uni.viewport.value.set(c.width,c.height);
    uni.compact.value=compact ? 0 : 1;
    stage=compact ? Math.max(3.87,5.34/aspect) : Math.max(4.44,4.19/aspect);
    cx=compact ? .688 : .572;
    cy=compact ? .501 : .609;
    draw(0);
  }
  function step(t){
    frame=0;
    if(!visible||document.hidden||paused||r.getContext().isContextLost()){dt0=0;return}
    const dt=dt0 ? Math.min(.065,(t-dt0)*.001) : .016;
    time+=dt;dt0=t;
    const a=1-Math.exp(-7.8*dt);
    heading+=(aim-heading)*a;pitch+=(y-pitch)*a;zoom+=(interest-zoom)*a;
    punch*=Math.exp(-dt*1.8);
    draw(dt);
    request();
  }
  function request(){if(!frame&&!paused)frame=requestAnimationFrame(step)}
  window.addEventListener("gallery-pose",e=>{
    if(!e.detail.still&&e.detail.interest&&!interest)punch=1;
    ({aim,interest,y,still:paused}=e.detail);
    if(paused){cancelAnimationFrame(frame);frame=0;dt0=0;return}
    request();
  });
  c.addEventListener("webglcontextlost",e=>{e.preventDefault();art.classList.remove("is-live")});
  c.addEventListener("webglcontextrestored",()=>{resize();art.classList.add("is-live");request()});
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)request()}).observe(art);
  new ResizeObserver(resize).observe(art);
  document.addEventListener("visibilitychange",request);
  resize();art.classList.add("is-live");request();
})();
