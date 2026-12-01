/* The near field lives in the car's frame. A separate world-space wake is left
   behind the moving outlets. Both renderers integrate the same gas density. */
(function(){
  "use strict";
  const flows={combustion:0,cells:1,coil:2,ripple:3,curtain:4};
  const volume=window.boostVolumeGLSL=`
    uniform vec3 fxEye,fxShell,fxMiddle,fxHot;
    uniform vec4 fxDrive;
    uniform vec3 fxPulse;
    float noiseGas(vec3 p){
      vec3 a=sin(p+1.37*sin(p.yzx*1.24+p.zxy*.67));
      return dot(a,vec3(.31,.37,.32));
    }
    vec4 gas(vec3 p){
      float z=p.z,t=fxDrive.x*fxPulse.z,kind=fxDrive.y,seed=fxDrive.w;
      float entry=smoothstep(0.,.027,z),end=1.-smoothstep(.54,1.,z);
      if(entry*end<.0001)return vec4(0.);
      float beat=sin(15.*z-t*8.+seed),n=noiseGas(vec3(p.xy*4.6,19.*z-t*8.)+seed);
      vec2 drift=z*vec2(.12*sin(8.*z-4.1*t+seed),.09*beat+.055*n);
      float span=.248+.24*sin(2.80*z)+z*(.046*n+.033*beat);
      vec2 q=(p.xy-drift)/span;
      float r=length(q);if(r>1.92)return vec4(0.);
      float axis=exp(-6.*r*r),cloud=exp(-1.76*r*r),throat=exp(-4.7*r*r-12.*z);
      float heat=0.,density=0.,fringe=0.;
      if(kind<1.5){
        float count=kind<.5?3.6:5.1;
        float cell=abs(2.*fract(z*count+.058*sin(6.*z+seed)-.08*t)-1.);
        float wall=exp(-9.*abs(r-(.105+.68*cell)));
        fringe=exp(-6.*abs(r-.77-.24*n))*(.55+.44*n);
        float comb=kind<.5?(.21+.28*n):.07;
        density=.22*cloud+.82*wall+.79*axis+comb*fringe;
        heat=.66*axis+.61*wall*(1.-.51*z)+.19*fringe*(1.-z);
      }else if(kind<2.5){
        float a=15.*z-6.*t+seed;
        vec2 d=vec2(cos(a),sin(a))*(.30+.12*sin(5.*z));
        float wire=exp(-7.*length(q-d))+.72*exp(-9.*length(q+d));
        density=.17*cloud+1.78*wire+.39*axis;
        heat=.89*wire+.40*axis;
      }else{
        float wave=sin(8.4*z-3.4*t+seed);
        float flute=exp(-6.5*abs(q.y-.32*sin(3.3*q.x+2.*wave)))*cloud;
        float edge=exp(-8.*abs(q.x-.43*wave))*cloud;
        float crossflow=exp(-9.*abs(q.x+.4*sin(14.*z-4.1*t+seed)))*cloud;
        density=.13*cloud+1.25*flute+.62*edge+(kind<3.5?.56:.23)*crossflow;
        heat=.75*flute+.47*edge+.25*crossflow;
        if(fxPulse.y>.5){
          float roll=abs(length(q-vec2(.10*wave,.15*n))-.65-.10*n);
          float caustic=exp(-11.*roll)*(.42+.58*pow(.5+.5*cos(z*23.-t*7.+3.*q.y),2.));
          density+=.85*caustic;heat+=.31*caustic;
        }
      }
      float flash=fxPulse.x;
      heat=clamp(heat+.85*throat+.41*flash*exp(-3.2*z)*cloud,0.,1.);
      vec3 color=mix(fxShell,fxMiddle,smoothstep(.02,.51,heat));
      color=mix(color,fxHot,smoothstep(.42,.91,heat));
      if(kind<.5)color=mix(color,fxShell,.53*fringe*smoothstep(.065,.52,z));
      color=mix(color,vec3(1.,.99,.93),clamp(throat*(.60+.95*flash),0.,.95));
      return vec4(color,(density+.93*throat)*entry*end*(1.-.28*z));
    }
    vec4 integrateExhaust(vec3 surface){
      vec3 dir=normalize(surface-fxEye);
      vec3 inv=sign(dir+vec3(.0000001))/max(abs(dir),vec3(.00001));
      vec3 u=(vec3(-1.,-1.,0.)-fxEye)*inv,v=(vec3(1.)-fxEye)*inv;
      vec3 lo=min(u,v),hi=max(u,v);
      float a=max(0.,max(lo.x,max(lo.y,lo.z))),b=min(hi.x,min(hi.y,hi.z));
      bool inside=all(lessThanEqual(abs(fxEye.xy),vec2(1.)))&&fxEye.z>=0.&&fxEye.z<=1.;
      if(b<=a || gl_FrontFacing==inside)discard;
      float ds=(b-a)/18.,trans=1.;vec3 radiance=vec3(0.);
      for(int i=0;i<18;i++){
        vec4 g=gas(fxEye+dir*(a+(float(i)+.5)*ds));
        float alpha=1.-exp(-g.a*ds*3.45);
        radiance+=trans*alpha*g.rgb;trans*=1.-alpha;
      }
      float alpha=(1.-trans)*fxDrive.z;if(alpha<.006)discard;
      return vec4(radiance/max(.001,1.-trans),alpha);
    }`;
  window.buildBoostVolume=function(T,car,group,tail){
    if(car.id==="ONE")return AmgBoost.create(T,car,group,tail);
    const d=car.exhaust,parts=[];
    const box=new T.BoxGeometry(2,2,1);box.translate(0,0,.5);
    const forward=new T.Vector3(0,0,1),direction=new T.Vector3();
    // The extra collectors' plumes diverge from the same two physical throats.
    // Reach is measured sideways, up and aft from each outlet.
    const fans=d.fans||[];
    function add(jet,lane,fan,index){
      const uniforms={fxEye:{value:new T.Vector3()},fxDrive:{value:new T.Vector4(0,flows[d.flow],0,.41+2.17*lane+1.39*index)},
        fxPulse:{value:new T.Vector3(0,index,d.frequency)},fxShell:{value:new T.Color(d.colors[0])},
        fxMiddle:{value:new T.Color(lane===d.accentPort?d.accent:d.colors[1])},fxHot:{value:new T.Color(d.colors[2])}};
      const m=new T.Mesh(box,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
        forceSinglePass:true,toneMapped:false,uniforms,
        vertexShader:"varying vec3 samplePos;void main(){samplePos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:volume+"\nvarying vec3 samplePos;void main(){gl_FragColor=integrateExhaust(samplePos);\n#include <colorspace_fragment>\n}"}));
      m.material.userData.volume=uniforms;
      m.name=(fan?"Exhaust side plume ":"Exhaust nozzle ")+(lane+1)+(fan?"."+index:"");
      m.position.set(jet[0],jet[1],tail*jet[2]);m.renderOrder=9;m.visible=false;group.add(m);
      m.onBeforeRender=(_r,_s,camera)=>{camera.getWorldPosition(uniforms.fxEye.value);m.worldToLocal(uniforms.fxEye.value);};
      parts.push({m,jet,lane,fan,uniforms,opacity:0});
    }
    RaceWake.jets(car).forEach((jet,lane)=>{add(jet,lane,null,0);fans.forEach((fan,j)=>add(jet,lane,fan,j+1));});
    let last=-Infinity,lastFire=-Infinity,wasNitro=false;
    return function(stage,time,age,open,slip,reduced){
      const mini=stage==="spray",nitro=stage==="nitro",firing=mini||nitro;
      if(time<last || time-last>.22){lastFire=-Infinity;for(const part of parts)part.opacity=0;}
      if(firing){lastFire=time;wasNitro=nitro;}
      last=time;
      for(const part of parts){
        const {m,jet,lane,fan,uniforms}=part;
        if(!firing){
          const release=1-Math.min(1,(time-lastFire)/(wasNitro?.17:.093));
          m.visible=!reduced&&release>.018&&part.opacity>.001;
          if(m.visible){uniforms.fxDrive.value.z=part.opacity*release*release;uniforms.fxDrive.value.x=time;}
          continue;
        }
        if(fan && !nitro){m.visible=false;part.opacity=0;continue;}
        const delay=(fan?.delay||0)+lane*d.stagger;
        const t=reduced?1:Math.max(0,age-delay);
        const opening=reduced?1:1-Math.exp(-t*(fan?7.9:21));
        const strike=reduced?0:Math.exp(-t*(mini?15:10));
        const show=reduced||age>=delay;
        m.visible=show;if(!show){part.opacity=0;continue;}
        const side=Math.sign(jet[0]),seed=uniforms.fxDrive.value.w;
        const wobble=reduced?0:Math.sin(time*d.frequency*10+seed)*.032;
        const length=d.length*(mini?.51:1)*(1+.29*strike)*(.62+.38*opening);
        if(fan){
          const [x,y,z]=fan.reach;
          direction.set(side*x*(.36+.64*opening)-slip*.22,y*opening+wobble,z);
        }else direction.set(side*d.spread*length-slip*(mini?.08:.22),(d.lift+wobble*.4)*length,length);
        const extent=direction.length()*(fan?.40+.60*opening:1);
        const radius=(fan?.radius||d.width)*(mini?.72:1)*(1+.45*strike)*(.83+.17*opening);
        m.scale.set(radius,radius*(fan?.79:d.aspect),extent);
        m.quaternion.setFromUnitVectors(forward,direction.normalize());
        part.opacity=fan?opening*(car.id==="WR"?.86:.87):1;
        uniforms.fxPulse.value.x=strike;uniforms.fxDrive.value.x=reduced?.27:time;uniforms.fxDrive.value.z=part.opacity;
      }
    };
  };
})();
