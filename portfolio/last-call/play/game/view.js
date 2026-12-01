/* A track-space camera lets the driver read the next gate before entering the bend. */
(function(){
  "use strict";
  const {route, obstacles} = LastCall;
  function vistaBand(s,course){
    if(course?.level)return course.level-1;
    if(course===LastCall.courses.apron)return 1;
    if(course===LastCall.courses.coast)return 2;
    if(course!==LastCall.courses.tour)return 0;
    const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
    return ease((s-510)/75)+ease((s-1210)/70);
  }
  // Emit a short, translucent wake at each rear contact patch. Particles are
  // anchored in world coordinates and age on the paused simulation clock.
  function tyreMist(scene){
    const count=112,p=new Float32Array(count*3),born=new Float32Array(count).fill(-100),phase=new Float32Array(count);
    for(let i=0;i<count;i++)phase[i]=(i*.61803399)%1;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("born",new THREE.BufferAttribute(born,1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("variation",new THREE.BufferAttribute(phase,1));
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{now:{value:0},scale:{value:500}},
      vertexShader:`attribute float born,variation; uniform float now,scale; varying float opacity,seed;
        void main(){float t=clamp(now-born,0.0,.72); seed=variation;
          vec3 loc=position+vec3((variation-.5)*t*.64,t*(.24+variation*.21),t*.19);
          vec4 mv=modelViewMatrix*vec4(loc,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=min(92.,scale*(.16+t*.9)/max(.5,-mv.z));
          opacity=(1.-smoothstep(.06,.72,t))*smoothstep(0.,.065,t)*.19;}`,
      fragmentShader:`varying float opacity,seed; void main(){vec2 q=gl_PointCoord-.5;
        float r=length(q)*(1.0+.13*sin(atan(q.y,q.x)*3.+seed*11.));
        gl_FragColor=vec4(.86,.84,.79,opacity*(1.-smoothstep(.10,.48,r)));}`});
    const points=new THREE.Points(geo,mat);points.frustumCulled=false;scene.add(points);
    let last=-1,cursor=0;
    return {reset(){born.fill(-100);geo.attributes.born.needsUpdate=true;last=-1;},draw(car,x,z,pixels){
      const time=car.time;mat.uniforms.now.value=time;mat.uniforms.scale.value=pixels;
      if(car.speed<8 || Math.abs(car.slipAngle)<.18 || time-last<.043)return;
      last=time;const sin=Math.sin(car.heading),cos=Math.cos(car.heading);
      for(const sign of [-1,1]){
        p.set([x-.55*sin+sign*.64*cos,.075,z+.55*cos+sign*.64*sin],cursor*3);
        born[cursor]=time;cursor=(cursor+1)%count;
      }
      geo.attributes.born.needsUpdate=geo.attributes.position.needsUpdate=true;
    }};
  }
  function daylightSky(){
    const canvas=document.createElement("canvas");
    canvas.width=1024;canvas.height=512;
    const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(canvas.width,canvas.height);
    // Periodic noise keeps the sky seamless at the back of the panorama.
    function lattice(x,y){
      let n=Math.imul(x,374761393)+Math.imul(y,668265263);
      n=Math.imul(n^(n>>>13),1274126177);
      return ((n^(n>>>16))>>>0)/4294967295;
    }
    function noise(u,v,n){
      const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);
      const mod=k=>((k%n)+n)%n;
      const fx=x-ix,fy=y-iy,a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy);
      const p=lattice(mod(ix),iy)*(1-a)+lattice(mod(ix+1),iy)*a;
      const q=lattice(mod(ix),iy+1)*(1-a)+lattice(mod(ix+1),iy+1)*a;
      return p+(q-p)*b;
    }
    for(let y=0;y<canvas.height;y++){
      const v=y/canvas.height,angle=(.5-v)*Math.PI,height=Math.max(0,Math.sin(angle));
      const blue=Math.sqrt(height);
      for(let x=0;x<canvas.width;x++){
        const u=x/canvas.width;
        const field=noise(u,v*3.2,7)*.55+noise(u,v*3.2,17)*.28+noise(u,v*3.2,43)*.13+noise(u,v*3.2,111)*.04;
        const cloud=v<.5 ? Math.min(1,Math.max(0,(field-.54)*5)) * Math.min(1,height*12) : 0;
        const p=4*(y*canvas.width+x);
        const tones=[220-130*blue,233-65*blue,231-20*blue];
        for(let k=0;k<3;k++)pixels.data[p+k]=tones[k]+(249-tones[k])*cloud;
        pixels.data[p+3]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.EquirectangularReflectionMapping;
    return texture;
  }
  function makeTyreMarks(scene) {
    const capacity = 320;
    const vertices = new Float32Array(capacity * 18);
    const born = new Float32Array(capacity * 6).fill(-100);
    const edge = new Float32Array(capacity * 6);
    for (let i = 0; i < capacity; i++) edge.set([-1,1,-1,1,1,-1],i*6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("birth",new THREE.BufferAttribute(born,1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("edge",new THREE.BufferAttribute(edge,1));
    const material = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, side:THREE.DoubleSide, uniforms:{now:{value:0}},
      vertexShader:"attribute float birth,edge; varying float t,e; void main(){t=birth;e=edge;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader:"uniform float now; varying float t,e; void main(){float a=(1.0-smoothstep(1.2,4.2,now-t))*(1.0-smoothstep(0.45,1.0,abs(e))); gl_FragColor=vec4(0.052,0.066,0.072,0.36*a);}"
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    scene.add(mesh);
    let cursor=0, previous=null;
    function reset(){born.fill(-100);geometry.attributes.birth.needsUpdate=true;previous=null;cursor=0;}
    return {reset,update(car,x,z){
      material.uniforms.now.value=car.time;
      if(!(car.speed>8 && (Math.abs(car.slipAngle)>.115 || car.braking))) {previous=null;return;}
      const yaw=car.heading, rightX=Math.cos(yaw), rightZ=Math.sin(yaw);
      const axleX=x-.58*Math.sin(yaw),axleZ=z+.58*Math.cos(yaw);
      if(previous && Math.hypot(axleX-previous.x,axleZ-previous.z)<.22)return;
      const current={x:axleX,z:axleZ,rx:rightX,rz:rightZ};
      function point(p,offset){return [p.x+p.rx*offset,.034,p.z+p.rz*offset];}
      if(previous){
        for(const side of [-1,1]){
          const left=.66*side-.085,right=.66*side+.085;
          const a=point(previous,left),b=point(previous,right),c=point(current,left),d=point(current,right);
          vertices.set([...a,...b,...c,...b,...d,...c],cursor*18);
          born.fill(car.time,cursor*6,cursor*6+6);cursor=(cursor+1)%capacity;
        }
        geometry.attributes.position.needsUpdate=true;geometry.attributes.birth.needsUpdate=true;
      }
      previous=current;
    }};
  }
  function makeEnvironment(renderer, scene) {
    const sky = document.createElement("canvas");
    sky.width = 512; sky.height = 256;
    const g = sky.getContext("2d");
    const light = g.createLinearGradient(0, 0, 0, 256);
    light.addColorStop(0, "#dcebea"); light.addColorStop(.42, "#9bcbdc");
    light.addColorStop(.5, "#edf5eb"); light.addColorStop(.55, "#a6987d"); light.addColorStop(1, "#5c6864");
    g.fillStyle = light; g.fillRect(0,0,512,256);
    for(let x = 0; x < 512; x += 36) {
      g.fillStyle = x % 72 ? "#fff2cd" : "#9bc7da"; g.fillRect(x,55,27,68);
    }
    const source = new THREE.CanvasTexture(sky);
    source.colorSpace = THREE.SRGBColorSpace;
    source.mapping = THREE.EquirectangularReflectionMapping;
    const filter = new THREE.PMREMGenerator(renderer);
    const env = filter.fromEquirectangular(source);
    scene.environment = env.texture;
    source.dispose(); filter.dispose();
    return env;
  }
  function create3D(host, modelId) {
    const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene = new THREE.Scene();
    scene.background = daylightSky();
    scene.fog = new THREE.Fog(0xcadede, 67, 190);
    const environment = makeEnvironment(renderer, scene);
    const hemi=new THREE.HemisphereLight(0xe9f8ff,0xb0997a,1.15);scene.add(hemi);
    const atlas=document.getElementById("vista-atlas"), vistaTexture=new THREE.Texture();
    const vistaReady={value:0};
    function loadVistas(){
      if(!atlas?.naturalWidth)return;
      vistaTexture.image=atlas;vistaTexture.needsUpdate=true;vistaReady.value=1;
    }
    if(atlas?.complete)loadVistas();else atlas?.addEventListener("load",loadVistas,{once:true});
    const dusk=new THREE.Mesh(new THREE.SphereGeometry(215,44,24),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,transparent:true,uniforms:{blend:{value:0},weather:{value:0},band:{value:0},vista:{value:vistaTexture},vistaReady},
      vertexShader:"varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:`varying vec3 v;uniform float blend,weather,band,vistaReady;uniform sampler2D vista;
        float waterline(float b){return b<1.5?.959:b<2.5?.847:b<3.5?.888:b<4.5?.805:.888;}
        vec3 horizonArt(float b,float elevation,float u){
          float row=clamp(waterline(b)-elevation/.65,.006,.994);
          return texture2D(vista,vec2(clamp(u,.001,.999),1.-(b+row)/6.)).rgb;
        }
        float rnd(vec2 v){return fract(sin(dot(v,vec2(27.17,91.93)))*42791.7);}
        float haze(vec2 p){vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(rnd(c),rnd(c+vec2(1.,0.)),f.x),mix(rnd(c+vec2(0.,1.)),rnd(c+1.),f.x),f.y);}
        void main(){vec3 dir=normalize(v);
        vec3 sky=mix(vec3(.98,.77,.64),vec3(.32,.58,.72),smoothstep(-.04,.69,dir.y));
        vec2 p=dir.xz/(max(.02,dir.y)+.08)*vec2(1.65,3.7)+vec2(4.3,9.6);
        float vapor=haze(p)*.54+haze(p*2.1)*.30+haze(p*4.3)*.16;
        float cloud=smoothstep(.46,.76,vapor)*smoothstep(.025,.17,dir.y)*(1.-smoothstep(.6,1.,dir.y));
        sky=mix(sky,vec3(.99,.88,.79),.66*cloud);
        float rays=distance(dir,normalize(vec3(.39,.125,-1.)));
        sky+=vec3(.18,.125,.025)*exp(-rays*5.)+vec3(.38,.31,.19)*(1.-smoothstep(.037,.042,rays));
        if(weather>0.5){
          if(weather<1.5){
            sky=mix(vec3(.57,.49,.52),vec3(.12,.20,.34),smoothstep(-.06,.53,dir.y));
            sky+=vec3(.19,.14,.11)*cloud;
          }else if(weather<2.5){
            sky=mix(vec3(.83,.88,.77),vec3(.35,.67,.75),smoothstep(.0,.67,dir.y));
            sky=mix(sky,vec3(.95,.95,.83),cloud*.80);
          }else{
            sky=mix(vec3(.44,.49,.57),vec3(.065,.105,.23),smoothstep(-.08,.45,dir.y));
            vec2 star=vec2(atan(dir.x,dir.z)*.16+.5,asin(dir.y)*.32)*vec2(720.,380.);
            float seed=rnd(floor(star));
            sky+=vec3(.78,.85,.91)*step(.985,seed)*(1.-smoothstep(.04,.38,length(fract(star)-.5)))*smoothstep(.02,.20,dir.y);
            float moon=distance(dir,normalize(vec3(-.33,.255,-1.)));
            sky+=vec3(.83,.80,.64)*(1.-smoothstep(.020,.024,moon))+.06*exp(-moon*8.);
            sky+=vec3(.11,.13,.18)*cloud;
          }
        }
        float alpha=blend;
        if(vistaReady>.5){
          float u=.5+atan(dir.x,-dir.z)/2.55;
          float low=floor(band),high=min(5.,low+1.),elevation=asin(clamp(dir.y,-1.,1.));
          float row=mix(waterline(low),waterline(high),fract(band))-elevation/.65;
          float weight=smoothstep(0.,.085,u)*(1.-smoothstep(.915,1.,u));
          weight*=smoothstep(.005,.16,row)*(1.-smoothstep(.975,1.035,row));
          if(band<1.)sky=mix(vec3(.55,.76,.88),sky,band);
          vec3 artwork=horizonArt(low,elevation,u);
          if(fract(band)>.001)artwork=mix(artwork,horizonArt(high,elevation,u),fract(band));
          sky=mix(sky,artwork,weight);alpha=max(alpha,weight);
        }
        gl_FragColor=vec4(sky,alpha);}`
    }));dusk.renderOrder=-100;dusk.frustumCulled=false;scene.add(dusk);
    const dayFog=new THREE.Color(0xcadede),sunFog=new THREE.Color(0xf4c9ab);
    const daySun=new THREE.Color(0xffecd1),lowSun=new THREE.Color(0xffcca0);
    const sun = new THREE.DirectionalLight(0xffecd1, 1.9);
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:70});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.015;sun.shadow.bias=-.0003;
    sun.position.set(24,35,-12); scene.add(sun,sun.target);
    const terminal = buildTerminal(scene, route, obstacles,{atlas:{value:vistaTexture},ready:vistaReady});
    let vehicle = buildSuitcase(modelId); scene.add(vehicle.group);
    function lightVehicle(rig){
      rig.group.traverse(node=>{
        const mat=node.material;
        if(mat?.userData.collectorView)ApronWorks.shade(mat,true);
        else if(mat?.isMeshStandardMaterial && !mat.transparent)ApronWorks.shade(mat);
      });
    }
    lightVehicle(vehicle);
    // Two overlapping low beams taper at the front axle and fall off down-road.
    const beamCanvas=document.createElement("canvas");beamCanvas.width=256;beamCanvas.height=384;
    const beamCtx=beamCanvas.getContext("2d"),pixels=beamCtx.createImageData(256,384);
    for(let y=0;y<384;y++)for(let x=0;x<256;x++){
      const ahead=(383-y)/383,m=(x+.5)/256*7-3.5,radius=.19+ahead*2.2;
      let lit=0;
      for(const side of [-1,1]){
        const lateral=(m-side*(.47+ahead*.36))/radius;
        lit+=Math.exp(-lateral*lateral);
      }
      const i=(y*256+x)*4;
      pixels.data[i]=255;pixels.data[i+1]=235;pixels.data[i+2]=179;
      pixels.data[i+3]=Math.round(Math.min(1,lit)*210*(1-ahead)**1.35*Math.min(1,(1-ahead)*6)*Math.min(1,ahead*15));
    }
    beamCtx.putImageData(pixels,0,0);
    const lightTexture=new THREE.CanvasTexture(beamCanvas);lightTexture.colorSpace=THREE.SRGBColorSpace;
    const headlights=new THREE.Mesh(new THREE.PlaneGeometry(7,14),new THREE.MeshBasicMaterial({map:lightTexture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    headlights.rotation.x=-Math.PI/2;headlights.position.set(0,.017,-7.58);
    vehicle.group.add(headlights);
    vehicle.group.traverse(part=>{
      if(part.isMesh && !part.material.transparent){
        part.castShadow=true;part.receiveShadow=true;
      }
    });
    const marks=makeTyreMarks(scene);
    const mist=tyreMist(scene);
    const camera = new THREE.PerspectiveCamera(58, 1, .13, 245);
    const target = new THREE.Vector3(), desired = new THREE.Vector3(), focus = new THREE.Vector3();
    const mirror = terminal.floor ? makeFloorReflection(renderer, scene, terminal.floor) : null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let snap = true, previousS = -1, previousSceneS=0, previousX=0, lastW = 0, lastH = 0;
    let renderTime=0, renderFrames=0,wasMounted=false,slowFrames=false;
    host.replaceChildren(renderer.domElement);
    const boostLens=window.createBoostLens?.(renderer.domElement);
    const speedExposure=peripheralExposure(renderer);
    const impulse=RaceWake.ignitionPulse();
    const makeWake=id=>RaceWake.create(THREE,window.LastCallFleet.find(id));
    let wake=makeWake(modelId),lightExhaust=ApronWorks.exhaustFor(modelId);
    scene.add(wake.mesh);
    let gridPrepared=false;
    function prepareGrid(car){
      if(gridPrepared || !renderer.extensions.has("KHR_parallel_shader_compile"))return;
      gridPrepared=true;
      terminal.update(car);
      // Compile only the opening sector. Borrow the renderables for traversal
      // without moving them out of the live scene or uploading distant sectors.
      const opening=new THREE.Group();
      scene.traverseVisible(node=>{if(node.material)opening.children.push(node);});
      if(mirror && car.s<554)mirror.prepare(opening,camera);
      renderer.compile(opening,camera,scene);
    }
    function setVehicle(id){
      if(id===modelId)return;
      const next=buildSuitcase(id);
      lightVehicle(next);
      lightExhaust=ApronWorks.exhaustFor(id);
      scene.remove(wake.mesh);wake.dispose();wake=makeWake(id);scene.add(wake.mesh);
      vehicle.group.remove(headlights);scene.remove(vehicle.group);
      const materials=new Set();
      vehicle.group.traverse(mesh=>{
        if(!mesh.isMesh)return;
        mesh.geometry.dispose();if(mesh.isInstancedMesh)mesh.dispose?.();
        materials.add(mesh.material);
      });
      for(const m of materials){m.map?.dispose();m.dispose();}
      vehicle=next;modelId=id;scene.add(vehicle.group);vehicle.group.add(headlights);
    }
    function draw(car, dt, shot={}) {
      const w = host.clientWidth, h = host.clientHeight;
      const inspecting=Number.isFinite(shot.inspect);
      boostLens?.(car,window.LastCallFleet?.find(car.modelId),inspecting||shot.arrival>0);
      if(inspecting){
        const studioRatio=Math.min(2,Math.max(1.25,window.devicePixelRatio||1));
        if(renderer.getPixelRatio()!==studioRatio)renderer.setPixelRatio(studioRatio);
      }else if(dt>0){
        renderTime+=dt;renderFrames++;
        if(renderTime>1.5){
          const average=renderTime/renderFrames,ratio=renderer.getPixelRatio();
          slowFrames=average>.028;
          const maxRatio=Math.min(1.4,window.devicePixelRatio||1);
          if(average>.028 && ratio>1)renderer.setPixelRatio(Math.max(1,ratio-.2));
          else if(average<.0175 && ratio<maxRatio)renderer.setPixelRatio(Math.min(maxRatio,ratio+.08));
          renderTime=renderFrames=0;
        }
      }
      if (w !== lastW || h !== lastH) {
        renderer.setSize(w,h,false); camera.aspect = w / Math.max(1,h); camera.updateProjectionMatrix();
        lastW = w; lastH = h;
      }
      const arrival=shot.arrival || 0;
      const coast=arrival ? car.speed*.52*(1-Math.exp(-1.65*arrival)) : 0;
      const s=car.s+coast;
      const slope = route.slope(s);
      const pathAngle = Math.atan(slope)+car.slipAngle*.22;
      const wx = route.center(s) + car.x;
      vehicle.group.position.set(wx, 0, -s);
      vehicle.group.rotation.y = -car.heading;
      vehicle.update(arrival ? {...car,s,speed:car.speed*Math.exp(-1.65*arrival),steer:0,steerAxis:0,
        slipAngle:0,drifting:false,boost:0,miniBoost:0,miniWindow:0,miniCharge:0,acceleration:-5,braking:true,time:car.time+arrival} : car,dt);
      const chassis=vehicle.body;
      chassis.updateWorldMatrix(true,false);
      lightExhaust(car,chassis.matrixWorld,!arrival&&!inspecting,dt);
      wake.update((car.time||0)+arrival,chassis.matrixWorld,!arrival&&car.boost>0,!arrival&&car.miniBoost>0,arrival?null:car);
      if(shot.mounted && !inspecting)wake.mesh.visible=false;
      sun.target.position.set(wx,0,-s);sun.position.set(wx+24,35,-s-12);
      marks.update(car,wx,-car.s);
      if(!reduced)mist.draw(car,wx,-car.s,h*renderer.getPixelRatio());
      terminal.update(car);
      const speedRatio=Math.min(1,car.speed/38);
      const place=shot.countdown===undefined || reduced ? 0 : Math.max(0,shot.countdown/3)**1.35;
      const finish=reduced ? 0 : 1-Math.exp(-2.2*arrival);
      const yaw=pathAngle-.98*place-.85*finish;
      const boostCamera=reduced?0:car.boost>0?1:car.miniBoost>0?.38:0;
      const kick=reduced?0:impulse(car.time,car.boost>0,car.miniBoost>0);
      const suitcase = modelId === "A7";
      const chaseDistance = suitcase ? 7.2 : 5.9;
      const chaseHeight = suitcase ? 3.05 : 2.45;
      const distance=chaseDistance + speedRatio*.32 + Math.abs(car.slipAngle)*.32 + boostCamera*.36 + kick*.39 + 2.65*finish;
      const shoulder=reduced?0:Math.sin(car.slipAngle)*.34*(1-place)*(1-finish);
      desired.set(wx-Math.sin(yaw)*distance+shoulder,chaseHeight+.19*speedRatio+.11*boostCamera-.27*place+.10*finish,-s+Math.cos(yaw)*distance);
      const lookAhead=(7.5+speedRatio*1.2-.90*boostCamera)*(1-place)*(1-finish);
      target.set(wx+(route.center(s+lookAhead)-route.center(s))*.78+Math.sin(car.travelHeading)*.4,
        .70-.12*boostCamera+.36*Math.max(place,finish),-s-lookAhead);
      if(inspecting){
        const angle=shot.inspect,dist=w>700?5.55:Math.max(5.6,5.4*h/w);
        desired.set(wx+Math.sin(angle)*dist,1.42,-s+Math.cos(angle)*dist);
        target.set(wx,w>700?.66:.74,-s);
        camera.setViewOffset(w,h,w>700?-Math.min(w*.32,405)*.5:0,0,w,h);
      }else if(camera.view?.enabled)camera.clearViewOffset();
      const mounted=!!shot.mounted && !inspecting;
      vehicle.group.visible=!mounted;
      if(mounted){
        const sine=Math.sin(car.heading),cosine=Math.cos(car.heading);
        desired.set(wx+.54*sine,1.81,-s-.54*cosine);
        target.set(wx+12*sine,1.02,-s-12*cosine);
      }
      const jump = snap || car.s < previousS - 1 || inspecting || mounted!==wasMounted;
      wasMounted=mounted;
      const k = jump ? 1 : 1-Math.exp(-9 * dt);
      if(!jump){
        // Carry forward motion exactly. Smooth the framing change around the car
        // so acceleration and a fast drift never pull it away from the lens.
        const dz=previousSceneS-s,dx=.55*(wx-previousX);
        camera.position.z+=dz;focus.z+=dz;camera.position.x+=dx;focus.x+=dx;
      }
      camera.position.lerp(desired,k); focus.lerp(target,k);
      camera.lookAt(focus);
      if(!mounted&&!inspecting&&!reduced)camera.rotateZ(-car.slipAngle*.080);
      const band=vistaBand(s,car.course),daylightChange=Math.min(1,band);
      const theme=car.course?.theme;
      const weather=theme==="cargo"?1:theme==="wind"?2:theme==="summit"?3:0;
      const hangarLight=route.hangarCover(s)*.29;
      headlights.material.opacity=weather===3?.65:weather===1?.41:hangarLight;
      headlights.visible=headlights.material.opacity>.004;
      renderer.toneMappingExposure=weather===3?.72:weather===1?.86:1.03;
      dusk.visible=daylightChange>0 || vistaReady.value>0;dusk.material.uniforms.blend.value=daylightChange;
      dusk.material.uniforms.band.value=band;
      dusk.material.uniforms.weather.value=weather;
      dusk.position.copy(camera.position);
      scene.fog.color.copy(dayFog).lerp(sunFog,daylightChange);
      sun.color.copy(daySun).lerp(lowSun,daylightChange);
      if(weather){
        scene.fog.color.setHex([0,0x646783,0xb7c9c0,0x364d6d][weather]);
        sun.color.setHex([0,0xa5b9e4,0xffe6bd,0xb4c8e4][weather]);
      }
      hemi.color.setHex(weather===3?0x9eb6e1:weather===1?0xc1b5d5:0xe9f8ff);
      hemi.intensity=weather===1?.71:weather===3?.52:1.15;
      sun.intensity=weather===1?1.04:weather===3?.90:1.9;
      sun.position.set(wx+24+14*daylightChange,35-15*daylightChange,-s-12-11*daylightChange);
      const fov = inspecting?34:(mounted?70:53) + (reduced ? 0 : speedRatio*3.8 + boostCamera*3.9 + kick*4.8);
      if(Math.abs(camera.fov-fov) > .03) { camera.fov += (fov-camera.fov) * (jump ? 1 : 1-Math.exp(-5*dt)); camera.updateProjectionMatrix(); }
      previousS=car.s;previousSceneS=s;previousX=wx;snap=false;
      if(mirror && s<554) mirror.draw(camera,focus,dt,jump,slowFrames);
      renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera);
      if(boostCamera && !inspecting && !arrival && (!slowFrames || w*h<1500000)){
        speedExposure(boostCamera*(.45+.55*speedRatio)+kick*.45,car.slipAngle);
      }
    }
    return {draw,setVehicle,prepareGrid, reset(){snap = true;marks.reset();mist.reset();wake.reset();vehicle.reset?.();}, environment, renderer};
  }

  // Sample the already rendered sRGB back buffer. Only scenery at the screen edges
  // streaks towards the vanishing point; the body, instrument panel and bend apex stay sharp.
  function peripheralExposure(renderer){
    const T=THREE, scene=new T.Scene(),camera=new T.Camera(),origin=new T.Vector2();
    const uniforms={roadFrame:{value:null},amount:{value:0},horizon:{value:new T.Vector2()}};
    const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,toneMapped:false,
      vertexShader:"varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader:`uniform sampler2D roadFrame;uniform float amount;uniform vec2 horizon;varying vec2 st;
        void main(){
          vec3 sceneColor=texture2D(roadFrame,st).rgb;
          float side=smoothstep(.27,.51,abs(st.x-.5));
          if(side<.001){gl_FragColor=vec4(sceneColor,1.);return;}
          vec2 sweep=(st-horizon)*side*amount*.070;
          vec3 col=sceneColor*.29;
          col+=texture2D(roadFrame,st-sweep*.14).rgb*.23;
          col+=texture2D(roadFrame,st-sweep*.33).rgb*.19;
          col+=texture2D(roadFrame,st-sweep*.55).rgb*.14;
          col+=texture2D(roadFrame,st-sweep*.77).rgb*.10;
          col+=texture2D(roadFrame,st-sweep).rgb*.05;
          gl_FragColor=vec4(col,1.);
        }`});
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
    return (amount,slip)=>{
      const canvas=renderer.domElement,w=canvas.width,h=canvas.height;
      let source=uniforms.roadFrame.value;
      if(!source || source.image.width!==w || source.image.height!==h){
        source?.dispose();
        source=new T.FramebufferTexture(w,h);
        source.minFilter=T.LinearFilter;source.magFilter=T.LinearFilter;
        uniforms.roadFrame.value=source;
      }
      uniforms.amount.value=amount;uniforms.horizon.value.set(.5+slip*.11,.65);
      renderer.copyFramebufferToTexture(origin,source);
      renderer.render(scene,camera);
    };
  }

  // A low-resolution reflected camera keeps the broad shapes of the windows and
  // roof visible in the stone. A five-tap filter softens the reflected silhouette.
  function makeFloorReflection(renderer, scene, floor) {
    const reflection = new THREE.WebGLRenderTarget(448,252,{depthBuffer:true});
    const mirrored = new THREE.PerspectiveCamera(), reflectedFocus = new THREE.Vector3();
    mirrored.up.set(0,-1,0);
    const projection = new THREE.Matrix4();
    let elapsed = 1;
    floor.material.envMapIntensity = .38;
    floor.material.onBeforeCompile = shader => {
      shader.uniforms.mirrorImage = {value:reflection.texture};
      shader.uniforms.mirrorProject = {value:projection};
      shader.vertexShader = 'uniform mat4 mirrorProject; varying vec4 mirrorClip; varying vec2 floorWorld;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvec4 floorPoint=modelMatrix*vec4(transformed,1.); floorWorld=floorPoint.xz; mirrorClip=mirrorProject*floorPoint;');
      shader.fragmentShader = 'uniform sampler2D mirrorImage; varying vec4 mirrorClip; varying vec2 floorWorld;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', [
        'vec2 uvMirror = mirrorClip.xy / mirrorClip.w * 0.5 + 0.5;',
        'vec2 spread = vec2(0.0026,0.0050) * (0.55 + 0.75*roughnessFactor);',
        'vec3 gleam = texture2D(mirrorImage,uvMirror).rgb * 0.40;',
        'gleam += 0.15 * (texture2D(mirrorImage,uvMirror+spread).rgb + texture2D(mirrorImage,uvMirror-spread).rgb);',
        'spread.x = -spread.x;',
        'gleam += 0.15 * (texture2D(mirrorImage,uvMirror+spread).rgb + texture2D(mirrorImage,uvMirror-spread).rgb);',
        'float grazing = 1.0 - abs(dot(normalize(vNormal),normalize(vViewPosition)));',
        'float s=-floorWorld.y;',
        'float bay=abs(fract((s+.53*floorWorld.x)/4.)-.5);',
        'float bars=1.-smoothstep(.453,.49,bay);',
        'float row=1.-smoothstep(.44,.49,abs(fract(floorWorld.x/5.5)-.5));',
        'float court=1.-smoothstep(.78,1.04,length((floorWorld-vec2(-12.,-167.))/vec2(6.3,12.3)));',
        'float windows=smoothstep(-10.,6.0,floorWorld.x)*(1.-smoothstep(122.,138.,s)+smoothstep(350.,365.,s));',
        'float warmth=clamp(bars*row*(.47*windows+.8*court),0.,1.);',
        'outgoingLight *= mix(vec3(.94,.97,1.),vec3(1.54,1.28,.99),warmth);',
        'outgoingLight = mix(outgoingLight, gleam, 0.12 + 0.27*grazing*grazing);',
        '#include <opaque_fragment>'
      ].join('\n'));
    };
    floor.material.needsUpdate = true;
    return {prepare(objects,camera) {
      const prior=renderer.getRenderTarget();
      renderer.setRenderTarget(reflection);
      try {renderer.compile(objects,camera,scene);}
      finally {renderer.setRenderTarget(prior);}
    },draw(camera,focus,dt,force,lowResolution) {
      elapsed+=dt;
      if(!force && elapsed<1/(lowResolution?12:24))return;
      elapsed=0;
      mirrored.projectionMatrix.copy(camera.projectionMatrix);
      mirrored.position.copy(camera.position);mirrored.position.y *= -1;
      reflectedFocus.copy(focus);reflectedFocus.y *= -1;
      mirrored.lookAt(reflectedFocus);mirrored.updateMatrixWorld();
      projection.multiplyMatrices(mirrored.projectionMatrix,mirrored.matrixWorldInverse);
      floor.visible=false;
      renderer.setRenderTarget(reflection);renderer.render(scene,mirrored);
      renderer.setRenderTarget(null);floor.visible=true;
    }};
  }

  // Canvas perspective mode also works on desktops with WebGL disabled.
  function createCanvas(host) {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    const farToNear=obstacles.slice().sort((a,b)=>b.s-a.s);
    host.replaceChildren(canvas);
    const boostLens=window.createBoostLens?.(canvas);
    const drawBoost=window.createCanvasBoost(ctx);
    let lastCar,lastShot;
    function atlas(className){
      const marker=document.createElement("i");marker.className=className;marker.hidden=true;host.append(marker);
      const url=getComputedStyle(marker).backgroundImage.slice(4,-1).replace(/^["']|["']$/g,"");
      marker.remove();const img=new Image();img.onload=()=>{if(lastCar && host.clientWidth)draw(lastCar,0,lastShot);};img.src=url;return img;
    }
    const frontAtlas=atlas("fleet-thumb"),rearAtlas=atlas("fleet-tail");
    function draw(car,dt,shot={}) {
      lastCar=car;lastShot=shot;
      boostLens?.(car,window.LastCallFleet?.find(car.modelId),Number.isFinite(shot.inspect)||shot.arrival>0);
      const w = host.clientWidth, h = host.clientHeight;
      if(canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
      const chaseDistance = car.modelId === "A7" ? 7.2 : 5.9;
      const focal = h*(shot.mounted?.72:.82), horizon = h*.43, eye = shot.mounted?1.81:2.85, carZ = car.s+(shot.mounted?.54:-chaseDistance);
      const camX = route.center(car.s)+car.x;
      function project(s, x, y) {
        const depth = Math.max(.28,s-carZ);
        return [w*.5 + focal * (route.center(s)+x-camX - route.slope(car.s)*(s-car.s)) / depth, horizon + focal*(eye-y)/depth];
      }
      function polygon(points,fill) {
        ctx.fillStyle=fill; ctx.beginPath(); ctx.moveTo(...points[0]); points.slice(1).forEach(p=>ctx.lineTo(...p)); ctx.closePath(); ctx.fill();
      }
      function quad(s1,s2,x1,x2,y,color) { polygon([project(s1,x1,y),project(s2,x1,y),project(s2,x2,y),project(s1,x2,y)],color); }
      function rectWorld(s,x,y,wid,ht,color) {
        const a=project(s,x-wid/2,y+ht), b=project(s,x+wid/2,y);
        ctx.fillStyle=color;ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);
      }
      const outside=car.s>=546, coast=car.s>=1240,theme=car.course?.theme;
      const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,outside?"#8cb9ca":"#87bfd2");sky.addColorStop(.43,outside?"#ffd9b4":"#e3efec");sky.addColorStop(.44,coast?"#91b9b5":"#bcc8c3");sky.addColorStop(1,coast?"#558e92":"#a1a299");ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      if(outside){ctx.fillStyle="#fff1c9";ctx.beginPath();ctx.arc(w*.77,h*.30,h*.038,0,Math.PI*2);ctx.fill();}
      if(car.course?.level>=4){
        const colors=theme==="cargo"?["#354765","#aa8b8c","#707983"]:theme==="wind"?["#6db5c4","#dbdfca","#88a49b"]:["#1b284b","#788697","#526562"];
        const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,colors[0]);bg.addColorStop(.43,colors[1]);bg.addColorStop(.44,colors[2]);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      }
      const atlas=document.getElementById("vista-atlas");
      if(atlas?.naturalWidth){
        const band=vistaBand(car.s,car.course),sh=atlas.naturalHeight/6;
        const paint=(i,alpha)=>{
          const waterline=[.959,.959,.847,.888,.805,.888][i];
          const height=horizon/waterline,width=Math.max(w*1.55,height*atlas.naturalWidth/sh);
          const shift=Math.atan(route.slope(car.s))*width/2.55;
          ctx.globalAlpha=alpha;ctx.drawImage(atlas,0,Math.ceil(i*sh)+1,atlas.naturalWidth,Math.floor(sh)-3,(w-width)*.5-shift,0,width,height);
        };
        paint(Math.floor(band),1);
        if(band%1>.001)paint(Math.ceil(band),band%1);
        ctx.globalAlpha=1;
      }
      const nearest=Math.floor((carZ+.4)/4)*4;
      for(let s=nearest+136;s>=Math.max(nearest,carZ+.3);s-=4) {
        const i=Math.round(s/4);
        if(s>=546){
          const bay=s>=1240;
          quad(s,s+4,bay?-8.4:-64,bay?8.4:64,-.13,bay?"#c9b69c":"#b4a798");
          quad(s,s+4,-7.4,7.4,0,bay?"#727978":"#786f67");
          for(const side of [-1,1]){
            quad(s,s+4,side*5.7-.052,side*5.7+.052,.015,bay?"#e8e0c9":"#f5c46c");
            if(bay){quad(s,s+4,side*8.05-.12,side*8.05+.12,.82,"#a6b6ac");rectWorld(s,side*8.05,0,.19,1,"#778a84");}
            else if(i%5===0)rectWorld(s,side*6.9,0,.19,.23,"#8dedff");
          }
          if(!bay && i%23===0){rectWorld(s,-29,0,24,7,"#9ea69a");rectWorld(s,-29,.25,16,5.5,"#647d79");}
          const hangar=route.apronHangar;
          if(s>=hangar.start-2 && s<hangar.end){
            quad(s,s+4,-23,12,0,"#49515b");
            polygon([project(s,-23,0),project(s+4,-23,0),project(s+4,-23,7.8),project(s,-23,7.8)],"#546871");
            if(i%3===0)polygon([project(s,-3,.009),project(s+3,-3,.009),project(s+5,11,.009),project(s+2,11,.009)],"#928675");
            for(const side of [-1,1])quad(s,s+4,side*5.7-.052,side*5.7+.052,.018,"#dab675");
            quad(s,s+4,-23,12,8.25,i%3===0?"#9aacae":"#647782");
            if(i%3===0){rectWorld(s,12,0,.5,8.3,"#9ea8a5");rectWorld(s,-5.45,6.62,35,.22,"#455965");}
            if(s<hangar.start+2){
              rectWorld(s,-5.45,6.67,35,1.5,"#304951");
              const p=project(s,-6,6.95);ctx.fillStyle="#f7e1b8";ctx.textAlign="center";
              ctx.font="bold "+Math.max(2,Math.round(focal*.89/(s-carZ)))+"px Arial";ctx.fillText("04   AIRSIDE ENGINEERING",...p);
            }
          }
          if(Math.abs(s-route.apronBridge)<2.1){
            for(const side of [-1,1])rectWorld(s,side*17,0,.94,6.3,"#c5c0ae");
            rectWorld(s,0,6.1,55,3.2,"#72929a");rectWorld(s,0,6.1,55,.37,"#4b5e64");
            for(let x=-25;x<26;x+=3)rectWorld(s,x,6.49,.13,2.6,"#c3c9bd");
          }
          if(!bay && s>=818 && s<822){rectWorld(s,-22,0,4,16,"#d9cfb9");rectWorld(s,-22,15,8,3,"#587a80");}
          if(bay && s>=1500 && s<1760 && i%26===15){for(const side of [-1,1])rectWorld(s,side*7.9,0,.85,16,"#e7d8bc");rectWorld(s,0,15.4,16,.7,"#e7d8bc");}
          if(s>=2016 && s<2020){for(let j=0;j<6;j++)rectWorld(s,18,3*j,4.7-j*.37,3,j%2?"#ae614d":"#f1e2cb");rectWorld(s,18,18,3.1,1.6,"#f5c877");}
          if(theme==="cargo" && i%4===0){for(const side of [-1,1])rectWorld(s,side*(14+i%3),0,4.8,3+i%2*2.8,i%3?"#896755":"#617e80");}
          if(theme==="wind" && i%14===0){
            const x=(i%28?1:-1)*22;rectWorld(s,x,0,.9,17,"#e9e3c9");
            const a=car.time*.49+i;
            for(let j=0;j<3;j++){const b=a+j*Math.PI*2/3;polygon([project(s,x-.30,17),project(s,x+.30,17.4),project(s,x+Math.sin(b)*7,17+Math.cos(b)*7)],"#f4efdf");}
          }
          if(theme==="summit" && i%2===0){for(const side of [-1,1]){const x=side*(13+i%7);polygon([project(s,x-2,0),project(s,x,4+i%5),project(s,x+2,0)],"#3e5b57");}}
          continue;
        }
        quad(s,s+4,-18,18,0,i%2 ? "#c8c9bd":"#cdd0c7");
        quad(s,s+.12,-18,18,.005,"#a7b2aa");
        quad(s,s+4,-5.75,-5.65,.01,"#77b8af");quad(s,s+4,5.65,5.75,.01,"#77b8af");
        quad(s,s+4,-17,17,9,i%2 ? "#b98656":"#c38f5f");
        quad(s,s+.42,-17,17,8.92,"#8e6846");quad(s,s+.11,-14,14,8.89,"#fff3ce");
        for(const side of [-1,1]) {
          rectWorld(s,side*16,0,.24,9,"#667f82");
          if(i%3===0){rectWorld(s,side*9.4,.1,2.2,.75,"#a86f40");rectWorld(s,side*9.4,0,2.5,.15,"#526964");}
        }
        if(i%4===0){const mark=project(s,0,.02);polygon([mark,project(s-1,.46,.02),project(s-.6,0,.02),project(s-1,-.46,.02)],"#6cc8bb");}
        if(i%19===0 && s<500){rectWorld(s,0,5.1,5.5,.8,"#293c3a");const a=project(s,0,5.35);ctx.fillStyle="#ffe4a0";ctx.textAlign="center";ctx.font="bold "+Math.max(2,Math.round(focal*.47/(s-carZ)))+"px Arial";ctx.fillText("A7   DEPARTURES",...a);}
      }
      if(car.course?.gates)for(const [s,x] of car.course.gates){
        if(s<=carZ+.6 || s>car.s+108)continue;
        for(const side of [-1,1])rectWorld(s,x+side*car.course.width/2,0,.16,2.8,"#7affe1");
        quad(s-.11,s+.11,x-car.course.width/2,x+car.course.width/2,.025,"#73efdb");
      }
      const portals=[[510,"GATE A7"],[1240,"COAST ROAD"],[2040,"PIER 03"]];
      if(car.course?.level && car.course.end!==2040)portals.push([car.course.end,"FINISH"]);
      for(const [gate,label] of portals){
        if(gate<=carZ+.5 || gate>car.s+140)continue;
        rectWorld(gate,0,4,14,1.5,"#1c4c46");const p=project(gate,0,4.3);ctx.fillStyle="white";ctx.textAlign="center";ctx.font="bold "+Math.min(140,focal/(gate-carZ))+"px Arial";ctx.fillText(label,...p);quad(gate-.4,gate+.4,-7,7,.03,"#76debf");
      }
      for(const joint of route.bridgeJoints)if(joint>carZ+.5 && joint<carZ+110)quad(joint-.08,joint+.08,-8.8,8.8,.025,"#657570");
      for(const o of farToNear){
        if(o.s < car.s-2 || o.s > car.s+110)continue;
        const touch=car.contacts.get(o.id),pose=touch && LastCall.impactPose(touch,car.time);
        const x=LastCall.obstacleX(o,car.time)+(pose?.x||0),s=o.s+(pose?.forward||0);
        const lift=pose?.y||0,tilt=pose?.roll||0;
        if(o.type==="trolley"){
          rectWorld(s,x,.18,2.3,.41,"#58676a");
          rectWorld(s,x-.45,.59,.8,.75,"#ce8640");rectWorld(s,x+.42,.59,.73,.63,"#427986");
          rectWorld(s,x+.82,.98,.15,.19,"#ffb52d");
        }
        else{
          const pivot=project(s,x,lift);
          ctx.save();ctx.translate(...pivot);ctx.rotate(tilt);ctx.translate(-pivot[0],-pivot[1]);
          if(o.type==="cone"){polygon([project(s,x-.42,lift),project(s,x,lift+.92),project(s,x+.42,lift)],"#ed8931");rectWorld(s,x,lift+.35,.45,.12,"#fff1cf");}
          else{rectWorld(s,x,lift,1.35,1.1,"#b85e35");rectWorld(s,x,lift+.2,1.38,.1,"#f4c98b");}
          ctx.restore();
        }
      }
      const inspecting=Number.isFinite(shot.inspect);
      if(shot.mounted && !inspecting)return;
      const scale=inspecting?h*.32:focal/chaseDistance, cx=w*(inspecting?.66:.5), bottom=inspecting?h*.83:horizon+focal*eye/chaseDistance;
      ctx.save();ctx.translate(cx,bottom);ctx.scale(scale,scale);
      ctx.fillStyle="#45565170";ctx.beginPath();ctx.ellipse(0,0,1,.21,0,0,Math.PI*2);ctx.fill();
      ctx.rotate(car.slipAngle*.2+car.steerAxis*.018);
      const model=window.LastCallFleet?.find(car.modelId);
      const sprite=inspecting && Math.cos(shot.inspect)<0?frontAtlas:rearAtlas;
      if(!model || model.id==="A7" || !sprite.naturalWidth){
        for(const side of [-1,1]) {ctx.fillStyle="#263234";ctx.fillRect(side*.73-.14,-.78,.3,.74);ctx.fillStyle="#738584";ctx.fillRect(side*.73-.08,-.54,.16,.26);}
        ctx.fillStyle="#415958";ctx.fillRect(-.75,-.36,1.5,.18);
      }
      if(model && model.id!=="A7" && sprite.naturalWidth){
        const n=LastCallFleet.cars.length,sw=sprite.naturalWidth/n,sh=sprite.naturalHeight;
        const width=inspecting?2.95:3.34,height=width*sh/sw;
        ctx.drawImage(sprite,LastCallFleet.cars.indexOf(model)*sw,0,sw,sh,-width/2,-height*.85,width,height);
      }else if(model && model.id!=="A7"){
        const tall=model.id==="C4"?1.45:model.id==="T2"?1.2:model.id==="S8"?1.1:.89;
        const paint="#"+model.paint.toString(16).padStart(6,"0");
        polygon([[-.77,-.30],[-.79,-.62],[-.61,-.78],[.61,-.78],[.79,-.62],[.77,-.30]],paint);
        polygon([[-.58,-.72],[-.43,-tall],[.43,-tall],[.58,-.72]],"#28454e");
        ctx.fillStyle=paint;ctx.fillRect(-.44,-tall-.035,.88,.05);
        if(model.id==="S8" || model.id==="L9"){ctx.fillStyle="#253138";ctx.fillRect(-.80,-.88,1.60,.08);}
        ctx.fillStyle="#ff8b67";for(const side of [-1,1])ctx.fillRect(side*.50-.10,-.57,.20,.048);
      }else{
      const turn=Math.sin(inspecting?shot.inspect:car.heading),sideWidth=turn*.66;
      ctx.fillStyle="#1852af";ctx.beginPath();ctx.roundRect(-.29,-1.85,.58,1.50,.10);ctx.fill();
      const edge=turn<0?-.28:.28;
      polygon([[edge,-1.79],[edge+sideWidth,-1.70],[edge+sideWidth,-.39],[edge,-.35]],"#18469e");
      polygon([[edge,-.77],[edge+sideWidth*.95,-1.52],[edge+sideWidth*.60,-1.12],[edge,-.68]],"#ff7650");
      ctx.fillStyle="#354459";ctx.fillRect(-.016,-1.80,.032,1.38);
      ctx.fillStyle="#b8c8c8";for(const y of [-1.56,-.66])ctx.fillRect(-.081,y,.162,.12);
      ctx.fillStyle="#233638";ctx.fillRect(-.14,-1.94,.28,.10);
      }
      drawBoost(car,model,inspecting && Math.cos(shot.inspect)<0);
      ctx.restore();
    }
    return {draw,reset(){}};
  }
  window.createRaceView = function(host, modelId="A7"){
    try { return create3D(host,modelId); }
    catch(error) { console.warn("使用兼容绘制模式",error); return createCanvas(host); }
  };
})();
