/* AMG ONE. The airport and mountain renderers share the gas field and the
   current travelling through the four forked arcs above the rear arches. */
(function () {
  "use strict";
  const afterglowSeconds = .14;
  const filamentVertex = `
    vec3 arcPosition(vec3 p,float clock){
      float bend=sin(p.z*14.2-clock*5.8+p.y*2.1);
      p.xy+=vec2(bend,.6*sin(p.z*10.5-clock*4.1))*smoothstep(.10,.70,p.z)*.027;
      return p;
    }`;
  const filamentFragment = `
    vec4 arcInk(vec4 color,float z,float clock){
      float dist=fract(clock*1.34-z*.83+.5)-.5;
      float current=exp(-86.*dist*dist),tip=smoothstep(.25,.96,z);
      color.rgb=mix(color.rgb,vec3(.37,.20,.91),tip*(.43-.24*current));
      color.rgb=mix(color.rgb,vec3(.88,.96,1.),current*.56);
      color.a*=.74+.26*current;
      return color;
    }`;
  const volume = `
    uniform vec3 fxEye;uniform vec4 fxDrive;uniform float fxIgnition,fxMain,fxAfter;
    float plasmaNoise(vec3 p){
      vec3 a=sin(p+vec3(1.1,2.7,.6)*sin(p.yzx*1.33+p.zxy*.64));
      return dot(a,vec3(.32,.34,.34));
    }
    vec4 arcGas(vec3 p){
      float z=p.z,t=fxDrive.x,wing=fxDrive.z,seed=fxDrive.w;
      float inlet=smoothstep(-.01,.035,z),finish=smoothstep(0.,.25,1.-z);
      vec2 centre=vec2(sin(8.*z-t*3.+seed),cos(9.*z-t*3.7+seed))*.105*z;
      float spread=mix(.51,.96,smoothstep(0.,.49,z))*mix(1.,.59,smoothstep(.62,1.,z));
      float rad=length((p.xy-centre)/spread);
      if(rad>1.65 || inlet*finish<.001)return vec4(0.);
      vec3 q=vec3((p.xy-centre)/spread,z);
      float turb=plasmaNoise(vec3(q.xy*3.,z*14.-t*5.5)+seed);
      float detail=plasmaNoise(vec3(q.xy*7.+turb,z*25.-t*8.));
      float d=max(0.,rad+.16*turb+.052*detail),broad=exp(-2.6*d*d),spine=exp(-12.*d*d);
      float theta=6.2831*z-t*4.+seed;
      vec2 cable=vec2(sin(theta*1.8),cos(theta*1.8))*.38;
      float fork1=exp(-10.*length(q.xy-cable-vec2(.12*turb,-.08*detail)));
      float fork2=exp(-12.*length(q.xy+cable+vec2(.18*detail,.08*turb)));
      float pulse=pow(.5+.5*cos(25.*z-t*12.),4.);
      float density=.34*broad+.66*spine+2.3*fork1+1.8*fork2;
      float hot=clamp(.45*spine+2.2*(fork1+fork2)+.35*pulse*spine,0.,1.);
      if(wing>.5){
        float f=sin(q.x*9.+q.y*3.4+z*4.2+turb*.77),gap=mix(.35,1.,smoothstep(-.43,.52,f));
        density*=gap*(.76+.35*abs(f));hot*=.76+.22*gap;
      }
      float throat=(1.-smoothstep(.03,.40,z))*exp(-rad*rad*2.4);
      hot=pow(clamp(hot+.83*throat,0.,1.),1.14);
      vec3 emission=mix(vec3(.20,.015,.88),vec3(.025,.67,1.75),smoothstep(.04,.65,hot));
      emission=mix(emission,vec3(1.6,2.45,2.75),smoothstep(.42,.95,hot));
      emission=mix(emission,vec3(2.9,2.8,2.5),throat*.86);
      if(wing>.5){
        float wave=fract(t*1.34+.12*seed-z*.72+.5)-.5,charge=exp(-76.*wave*wave);
        emission=mix(emission,vec3(.20,.069,.84),smoothstep(.17,.77,d)*(.40+.22*z));
        density*=(.82+.19*charge)*fxAfter;
        if(fxAfter<.995)density*=smoothstep(.81-fxAfter,1.06-fxAfter,z);
      }else{
        float hotRoot=exp(-11.*d*d-4.*z);
        float colorReturn=(1.-fxIgnition)*(.15+.47*smoothstep(.09,.94,z))*(1.-.65*hotRoot);
        emission=mix(emission,mix(vec3(.10,.18,.89),vec3(.045,.67,.99),spine*.65+broad*.32),colorReturn);
        float core=exp(-22.*rad*rad-3.8*z);
        emission=mix(emission,min(emission,vec3(.22,.98,1.28)),fxMain*(1.-fxIgnition)*(.85-.80*core));
        density*=.89+.11*fxIgnition;
      }
      return vec4(emission,(density+throat*1.75)*inlet*finish*(1.-.52*z));
    }
    vec4 integrateExhaust(vec3 surface){
      vec3 dir=normalize(surface-fxEye),inv=sign(dir+vec3(.0000001))/max(abs(dir),vec3(.00001));
      vec3 u=(vec3(-1.,-1.,0.)-fxEye)*inv,v=(vec3(1.)-fxEye)*inv,lo=min(u,v),hi=max(u,v);
      float a=max(0.,max(lo.x,max(lo.y,lo.z))),b=min(hi.x,min(hi.y,hi.z));
      bool inside=all(lessThanEqual(abs(fxEye.xy),vec2(1.)))&&fxEye.z>=0.&&fxEye.z<=1.;
      if(b<=a || gl_FrontFacing==inside)discard;
      float ds=(b-a)/20.,trans=1.;vec3 radiance=vec3(0.);
      for(int i=0;i<20;i++){
        vec4 gas=arcGas(fxEye+dir*(a+(float(i)+.5)*ds));
        float absorb=1.-exp(-gas.a*ds*3.25);
        radiance+=trans*absorb*gas.rgb;trans*=1.-absorb;
      }
      float alpha=1.-trans;if(alpha<.009)discard;
      return vec4(radiance/max(.001,alpha),alpha);
    }`;

  function filaments(T, seed) {
    const positions=[],colors=[],indices=[],tone=new T.Color();
    const cool=new T.Color(0x4353ff),middle=new T.Color(0x35dcff),white=new T.Color(0xeaffff);
    const tau=2*Math.PI;
    let random=(seed*1003+15293)>>>0;
    function rand(){random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;}
    function tube(path,radius,luminous){
      const base=positions.length/3;
      for(let i=0;i<path.length;i++){
        const t=i/(path.length-1),p=path[i],r=radius*(.07+.93*Math.sqrt(Math.sin(Math.PI*t)));
        tone.copy(middle).lerp(cool,.68*t).lerp(white,luminous*(.40+.55*Math.sin(t*Math.PI)**2));
        for(let j=0;j<5;j++){
          const a=j*tau/5;
          positions.push(p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,p[2]);colors.push(tone.r,tone.g,tone.b);
          if(i<path.length-1){const n=base+i*5+j,b=base+i*5+(j+1)%5;indices.push(n,b,n+5,b,b+5,n+5);}
        }
      }
    }
    for(let k=0;k<3;k++){
      const path=[],phase=rand()*tau;
      for(let j=0;j<19;j++){
        const z=j/18,r=.16+z*.50,spin=phase+z*6,jag=Math.sin(Math.PI*z*.87)*.30;
        path.push([Math.cos(spin)*r+(rand()-.5)*jag,Math.sin(spin)*r*.81+(rand()-.5)*jag,z]);
      }
      tube(path,k===0?.039:.022,k===0?.96:.49);
      const sign=k%2?1:-1;
      for(let j=4;j<14;j+=5){
        const [x,y,z]=path[j];
        tube([path[j],[x+.15*sign,y+.11,z+.05],[x+.04*sign,y+.18,z+.08],[x+.48*sign,y+.29,z+.11]],.015,.76);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    const clock={value:0};
    const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
    mat.userData.arcTime=clock;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.arcTime=clock;
      shader.vertexShader="uniform float arcTime;varying float arcTravel;\n"+filamentVertex+"\n"+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","vec3 transformed=arcPosition(position,arcTime);arcTravel=position.z;");
      shader.fragmentShader="uniform float arcTime;varying float arcTravel;\n"+filamentFragment+"\n"+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor=arcInk(diffuseColor,arcTravel,arcTime);");
    };
    const mesh=new T.Mesh(g,mat);mesh.renderOrder=11;return mesh;
  }

  function create(T,car,group,tail){
    const box=new T.BoxGeometry(2,2,1);box.translate(0,0,.5);
    const axis=new T.Vector3(0,0,1),dir=new T.Vector3(),parts=[];
    function add(side,slot,jet){
      const wing=!jet,uniforms={fxEye:{value:new T.Vector3()},fxDrive:{value:new T.Vector4(0,1,Number(wing),slot+.7+side*.86)},
        fxIgnition:{value:0},fxMain:{value:!wing && side===0?1:0},fxAfter:{value:1}};
      const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,uniforms,
        vertexShader:"varying vec3 samplePos;void main(){samplePos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:volume+"\nvarying vec3 samplePos;void main(){gl_FragColor=integrateExhaust(samplePos);\n#include <colorspace_fragment>\n}"});
      mat.userData.volume=uniforms;mat.userData.volumeSource=volume;
      const m=new T.Mesh(box,mat);m.renderOrder=9;m.visible=false;group.add(m);
      const wire=wing?filaments(T,18+slot*13+side*3):null;
      if(wing){m.name="AMG electric branch";m.position.set(side*.58,.43,tail*.62);m.add(wire);}
      else{m.name="Exhaust nozzle "+(slot+1);m.position.set(jet[0],jet[1],tail*jet[2]);}
      m.onBeforeRender=(_r,_s,camera)=>{camera.getWorldPosition(uniforms.fxEye.value);m.worldToLocal(uniforms.fxEye.value);};
      parts.push({m,side,slot,uniforms,wire,jet});
    }
    for(const side of [-1,1])for(let slot=0;slot<2;slot++)add(side,slot,null);
    RaceWake.jets(car.effect).forEach((jet,i)=>add(Math.sign(jet[0]),i,jet));
    let lastArc=-Infinity,previous=-1;
    return function(stage,time,age,open,slip,reduced){
      const nitro=stage==="nitro",mini=stage==="spray",clock=reduced?0:time;
      const power=nitro?1:mini?.74:.24,attack=reduced?0:Math.exp(-age*9);
      if(time<previous || time-previous>.25)lastArc=-Infinity;
      if(nitro)lastArc=time;
      const ember=reduced?0:Math.max(0,1-(time-lastArc)/afterglowSeconds)**2;
      previous=time;
      for(const {m,side,slot,uniforms,wire,jet} of parts){
        uniforms.fxDrive.value.x=clock;uniforms.fxIgnition.value=attack;uniforms.fxAfter.value=nitro||jet?1:ember;
        m.visible=jet?(nitro||mini):(nitro||ember>.008);
        if(!m.visible)continue;
        if(wire){
          wire.material.userData.arcTime.value=clock+.067*slot+.029*side;
          if(!nitro){wire.material.opacity=.74*ember;continue;}
          wire.rotation.z=.20*Math.sin(clock*6+slot+side);
          wire.material.opacity=.85*(.89+.11*Math.sin(clock*6+slot));
          const deploy=reduced?1:Math.min(1,Math.max(0,(age-.025-slot*.037)*8.4)),out=1-(1-deploy)**3;
          dir.set(side*(.86-slot*.44+.47*attack)*out-slip*.31,(.31-slot*.31)*out+.04*Math.sin(clock*3.3+slot*3),1.15+.54*slot).normalize();
          m.scale.set(.17*open,.18*open,Math.max(.012,1.89*(1-.22*slot)*out*open));
        }else{
          const radius=jet[3]*((!side?.67:.96)+attack*.81)*power;
          dir.set(side*.16-slip*.22,.012,1).normalize();
          m.scale.set(radius,radius*.75,(side?.90:.92)*power*(1+attack*.64));
        }
        m.quaternion.setFromUnitVectors(axis,dir);
      }
    };
  }
  window.AmgBoost={create,afterglowSeconds,filamentVertex,filamentFragment};
})();
