/* Each exhaust parcel retains the nozzle pose at emission. Both tracks render the
   same short flight history; changing the steering cannot swivel an old trail. */
(function () {
  "use strict";
  const step = 1 / 80, samples = 32, stride = 11;
  const palettes = {
    inferno: [0xb01428, 0xff6412, 0xffec95],
    arc: [0x7433cf, 0x27aaff, 0xacffff],
    wing: [0xb95578, 0xf3ac45, 0xffefaa]
  };
  function jets(effect) {
    // x, height, longitudinal fraction of rear bumper, width, outward velocity.
    if(typeof effect==="object"){
      const d=effect.exhaust;
      if(!d)return jets(effect.effect);
      const tail=window.coachProfile?.(effect.id)?.outletZ;
      return d.ports.map(x=>[x,d.height,tail?1+.025/tail:d.z,d.width,Math.sign(x)*d.spread*11]);
    }
    if (effect === "arc") return [[0,.33,1.045,.50,0],[-.56,.35,.91,.21,-2.9],[.56,.35,.91,.21,2.9]];
    const hot = effect === "inferno", gold = effect === "wing";
    const x = hot ? .34 : gold ? .49 : .33;
    return [-1,1].map(side => [side*x,hot?.35:gold?.26:.36,1.03,hot?.37:gold?.32:.25,side*(gold?2.1:1.45)]);
  }
  const vertex = `
    vec3 puffOffset(vec3 centre, vec3 tangent, vec3 eye, vec2 section, float width) {
      vec3 face = cross(tangent, eye-centre);
      if(dot(face,face)<.00001) face=vec3(1.,0.,0.);
      return centre + normalize(face)*section.x*width;
    }`;
  const fragment = `
    uniform vec3 wakeShell,wakeMid,wakeHot,wakeAccent;
    uniform float wakeTime,wakeFamily,wakeAccentSeed;
    vec4 shadeArcWake(vec2 section, float life,float power,float seed){
      float bend=sin(life*11.-wakeTime*4.8+seed)+.46*sin(life*24.-wakeTime*7.+seed);
      float x=section.x+.10*bend*smoothstep(.015,.45,life),r=abs(x);
      float edge=1.-smoothstep(.25,1.,r),core=exp(-x*x*17.);
      float strand=pow(.5+.5*cos(23.*x+life*19.-wakeTime*3.+1.7*bend),4.);
      float band=(r-.42)*2.9,streak=smoothstep(.40,.92,strand)*exp(-band*band);
      float heat=clamp((1.07*core+.42)*exp(-life*8.)+.10*streak,0.,1.);
      vec3 middle=seed>1.?vec3(.32,.055,.96):wakeMid,hot=seed>1.?vec3(.80,.66,1.):wakeHot;
      vec3 color=mix(wakeShell,middle,clamp(.18+.76*core+.36*streak-1.7*life,0.,1.));
      color=mix(mix(color,hot,heat),vec3(1.55),smoothstep(.72,1.,heat)*(.95-.42*life));
      float outside=smoothstep(.18,.90,r);
      float secondary=exp(-20.*abs(x-(.38+.069*sin(life*21.-wakeTime*3.4+seed))));
      vec3 tint=seed>1.?vec3(.41,.14,.90):vec3(.019,.52,.93);
      color=mix(color,tint,.12+.40*outside+.13*smoothstep(.08,.36,life));
      color+=secondary*(seed>1.?vec3(.08,.014,.13):vec3(.012,.08,.14));
      float density=clamp(edge*(.50+.63*core)+.18*streak,0.,1.)*(1.-.38*outside);
      float a=power*density*(1.-smoothstep(.20,1.,life));
      if(a<.005)discard;
      return vec4(color,a);
    }
    vec4 shadeWake(vec2 section, vec2 strengthSeed) {
      float life=clamp(section.y,0.,1.), power=strengthSeed.x,seed=strengthSeed.y;
      if(power<=.001)discard;
      if(wakeFamily>.5 && wakeFamily<1.5)return shadeArcWake(section,life,power,seed);
      if(seed<0.){
        float r=abs(section.x),fil=exp(-r*r*11.);
        vec3 ember=seed< -4.5 && seed> -5.5?vec3(.98,.39,.072):wakeMid;
        if(seed< -5.5)ember=mix(wakeShell,wakeMid,.49);
        float tip=seed> -1.5?.78:mix(.27,1.,life);
        float a=power*tip*(.37*exp(-r*r*2.)+.63*fil);
        if(a<.006)discard;
        return vec4(mix(ember,vec3(1.,.96,.81),fil*tip*(seed< -5.5?.23:.74)),a);
      }
      float t=wakeTime,u=life;
      float wave=sin(15.*u-4.3*t+seed)+.45*sin(29.*u-6.7*t+seed);
      float x=section.x+.12*wave*smoothstep(.015,.43,u),r=abs(x);
      float spine=exp(-x*x*29.),edge=1.-smoothstep(.70,1.,r);
      float strand,under,heat;
      vec3 shell=wakeShell,mid=abs(wakeAccentSeed-seed)<.05?wakeAccent:wakeMid;
      if(wakeFamily<.5){
        float curl=.37+.17*sin(14.*u-4.8*t+seed)+.095*sin(38.*u-6.*t);
        strand=exp(-10.*abs(r-curl));under=.18+.33*spine;
        heat=.36*strand+.77*spine*exp(-u*8.);
      }else if(wakeFamily>2.5 && wakeFamily<3.5){
        float cell=.14+.56*abs(fract(4.3*u-.16*t+.07*seed)*2.-1.);
        strand=exp(-14.*abs(r-cell));under=.09+.34*spine;
        heat=.39*strand*(1.-u)+.86*spine*exp(-5.*u);
      }else if(wakeFamily>3.5 && wakeFamily<4.5){
        float spin=13.*u-3.9*t+seed;
        strand=exp(-14.*abs(x-.48*sin(spin)))+.58*exp(-15.*abs(x+.48*sin(spin)));
        under=.10+.24*spine;heat=.35*strand+.80*spine*exp(-7.*u);
      }else{
        float rib=.52+.15*sin(17.*u-2.*t+seed);
        strand=exp(-12.*abs(r-rib))+.58*exp(-16.*abs(x+.18*sin(u*25.)));
        under=.13+.24*spine;heat=.2*strand+.71*spine*exp(-u*7.);
      }
      vec3 color=mix(shell,mid,clamp(.12+.58*strand+.46*spine-.31*u,0.,1.));
      color=mix(color,wakeHot,clamp(heat,0.,.91));
      float a=power*edge*(under+.79*strand+.40*spine)*(1.-smoothstep(.19,1.,u));
      if(a<.005) discard;
      return vec4(color,min(1.,a));
    }`;

  function create(T,car) {
    const nozzles=jets(car), sections=samples+1, count=sections*2*nozzles.length;
    const d=car.exhaust,colors=d?.colors || palettes[car.effect] || [car.paint,car.trim,0xfeffdc];
    const tail=(window.LastCallBodies?.[car.id]?.length*.94) || window.coachProfile?.(car.id)?.outletZ || .80;
    const indices=[];
    for(let lane=0;lane<nozzles.length;lane++){
      for(let i=0;i<sections-1;i++) {
        const n=(lane*sections+i)*2; indices.push(n,n+1,n+2,n+2,n+1,n+3);
      }
    }
    const arc=car.effect==="arc";
    // The electric rig carries its sparks at the contact patches and nozzles.
    const debris=arc?null:window.buildBoostDebris(car,tail,count,indices,stride);
    const data=new Float32Array((count+(debris?.vertices||0))*stride);
    const buffer=new T.InterleavedBuffer(data,stride).setUsage(T.DynamicDrawUsage);
    const geom=new T.BufferGeometry();
    for(const [name,n,off] of [["position",3,0],["normal",3,3],["uv",2,6],["wakeData",3,8]]) {
      geom.setAttribute(name,new T.InterleavedBufferAttribute(buffer,n,off));
    }
    geom.setIndex(indices);
    const uni={
      wakeShell:{value:new T.Color(colors[0])},wakeMid:{value:new T.Color(colors[1])},
      wakeHot:{value:new T.Color(colors[2])},wakeTime:{value:0},
      wakeAccent:{value:new T.Color(d?.accent||colors[1])},wakeAccentSeed:{value:d?.accent?d.accentPort*2.4+.36:-100},
      wakeFamily:{value:car.effect==="arc"?1:({curtain:2,cells:3,coil:4,ripple:5})[d?.flow]||0}
    };
    const mat=new T.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
      vertexShader:`attribute vec3 wakeData; varying vec2 vSection,vSignal;
        ${vertex}
        void main(){vSection=uv;vSignal=wakeData.yz;
        gl_Position=projectionMatrix*viewMatrix*vec4(puffOffset(position,normal,cameraPosition,uv,wakeData.x),1.);}`,
      fragmentShader:`varying vec2 vSection,vSignal;
        ${fragment}
        void main(){gl_FragColor=shadeWake(vSection,vSignal);
        #include <colorspace_fragment>
        }`});
    const mesh=new T.Mesh(geom,mat);mesh.name="Exhaust flight path";mesh.frustumCulled=false;mesh.renderOrder=8;
    const history=Array.from({length:samples},()=>({matrix:new Float32Array(16),time:0,power:0}));
    const previous=new Float32Array(16),head={matrix:null,time:0,power:0};
    let cursor=0,used=0,lastTime=-1,nextTime=0,lastPower=0,lastFire=-10;
    const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
    function reset(){used=0;cursor=0;lastTime=-1;lastFire=-10;lastPower=0;mesh.visible=false;data.fill(0);debris?.reset();}
    function update(time,pose,nitro,mini,state){
      const m=pose.elements,power=nitro?1:mini?(arc?.72:.66):0;
      if(time<lastTime || time-lastTime>.22 || Math.hypot(m[12]-previous[12],m[13]-previous[13],m[14]-previous[14])>18)reset();
      const particles=debris?.update(data,time,m,nitro,mini,state,calm)||false;
      if(lastTime<0){lastTime=time;nextTime=time;previous.set(m);lastPower=power;}
      const life=calm?.20:(d?.life??.37);
      if(power)lastFire=time;
      if(!power && time-lastFire>life){
        if(arc){if(used)reset();else lastTime=-1;return;}
        if(used){data.fill(0,0,count*stride);used=0;cursor=0;}
        lastTime=time;lastPower=0;previous.set(m);nextTime=time+step;
        mesh.visible=particles;if(particles)buffer.needsUpdate=true;return;
      }
      while(nextTime<=time+.000001){
        const stored=history[cursor],t=Math.min(1,Math.max(0,(nextTime-lastTime)/Math.max(.00001,time-lastTime)));
        for(let j=0;j<16;j++)stored.matrix[j]=previous[j]+(m[j]-previous[j])*t;
        stored.time=nextTime;stored.power=nextTime>=time-.00001?power:lastPower;
        nextTime+=step;cursor=(cursor+1)%samples;used=Math.min(samples,used+1);
      }
      lastTime=time;previous.set(m);lastPower=power;
      head.matrix=m;head.time=time;head.power=power;
      const clock=calm?0:time;uni.wakeTime.value=clock;
      for(let lane=0;lane<nozzles.length;lane++) {
        const [x,y,z,width,spread]=nozzles[lane],start=lane*sections*2*stride;
        const seed=lane*2.4+.36;
        for(let i=0;i<sections;i++) {
          const sample=i===0||!used?head:history[(cursor+samples-Math.min(used,i))%samples];
          const age=Math.max(0,time-sample.time),small=sample.power>0 && sample.power<.9;
          const u=Math.min(1,age/(small&&!arc?life*.41:life)),v=sample.matrix;
          const px=x+age*spread,py=y+(.16+(d?.lift||0)*5)*age,pz=z*tail+age*(7+sample.power*6);
          const index=start+i*2*stride;
          data[index]=v[0]*px+v[4]*py+v[8]*pz+v[12];
          data[index+1]=v[1]*px+v[5]*py+v[9]*pz+v[13];
          data[index+2]=v[2]*px+v[6]*py+v[10]*pz+v[14];
          data[index+7]=u;
          data[index+8]=arc?width*(.35+1.40*Math.sqrt(u))*(.62+.38*sample.power):width*(.28+1.27*Math.sqrt(u))*(small?.66:1);
          data[index+9]=i>used?0:sample.power;data[index+10]=seed;
        }
        for(let i=0;i<sections;i++) {
          const index=start+i*2*stride;
          // Skip the coincident live head / newest fixed sample when differentiating.
          const a=start+Math.max(0,i-2)*2*stride,b=start+Math.min(used,i+2)*2*stride;
          for(let j=0;j<3;j++)data[index+3+j]=data[b+j]-data[a+j];
          if(Math.abs(data[index+3])+Math.abs(data[index+4])+Math.abs(data[index+5])<.0001)
            for(let j=0;j<3;j++)data[index+3+j]=m[8+j];
          data[index+6]=-1;data.copyWithin(index+stride,index,index+stride);data[index+stride+6]=1;
        }
      }
      buffer.needsUpdate=true;mesh.visible=particles||used>=2;
    }
    function shift(dx,dy,dz) {
      debris?.shift(dx,dy,dz);
      if(lastTime<0)return;
      for(const row of history){row.matrix[12]-=dx;row.matrix[13]-=dy;row.matrix[14]-=dz;}
      previous[12]-=dx;previous[13]-=dy;previous[14]-=dz;
    }
    reset();
    return {mesh,uniforms:uni,update,reset,shift,dispose(){geom.dispose();mat.dispose();}};
  }
  function ignitionPulse() {
    let last=0,start=0,previous=-1;
    return (time,nitro,mini) => {
      const next=nitro?2:mini?1:0;
      if(next!==last || time<previous)start=time;
      last=next;previous=time;
      const age=Math.max(0,time-start);
      return next?(next===2?1:.62)*(1-Math.exp(-48*age))*Math.exp(-7.2*age):0;
    };
  }
  window.RaceWake={create,jets,vertex,fragment,stride,ignitionPulse};
})();
