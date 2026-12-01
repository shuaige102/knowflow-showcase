/* Ribbon cross-sections for the three collector cars. Each silhouette is drawn in
   one depth-tested batch. The chase camera and Rainridge share the same paths. */
(function(){
  "use strict";
  const layout=`
    uniform vec3 sigEye; uniform vec4 sigDrive; uniform float sigTail;
    float crown(float u){return max(0.,4.*u*(1.-u));}
    float easeOpen(float x){return 1.-(1.-x)*(1.-x);}
    float hashK(float i){return fract(sin(i*38.731+9.713)*19341.73);}
    float signedKnot(float u,float count,float phase){
      float a=floor(u*count),f=fract(u*count);
      return mix(hashK(a+phase),hashK(a+1.+phase),f)*2.-1.;
    }`;
  const paths={
    inferno:`
      vec3 strokePath(float u,float lane,float side,float part,vec2 detail){
        float t=sigDrive.x,angle=lane*.83+side*.47;
        float k=lane/2.,wave=sin(9.*u-5.8*t+angle)*crown(u);
        float x=.34+u*(.28+1.00*k)+(.065+.060*k)*sin(3.14159*u)+.059*wave;
        float y=.35+(.035+.32*k)*u+.067*sin(3.14159*u)+.045*wave;
        float z=sigTail*1.03+(1.97-.71*k)*u+.046*sin(6.*u+angle)*crown(u);
        return vec3(side*x-sigDrive.z*u*.25,y,z);
      }
      float halfStroke(float u,float lane,float part,vec2 detail){
        return (.052+.019*lane)*pow(crown(u),.62)*(1.-.35*u)+.001;
      }`,
    arc:`
      vec3 leader(float u,float k,float side){
        float t=sigDrive.x,seed=19.+side*7.+k*12.;
        float sweep=.5+.5*sin(t*4.2+u*3.);
        float j=mix(signedKnot(u,10.,seed),signedKnot(u,10.,seed+17.),.34*sweep);
        float v=mix(signedKnot(u,10.,seed+31.),signedKnot(u,10.,seed+56.),.34*sweep);
        float move=crown(u)*(.218+.037*sin(t*6.1+side));
        float x=.58+u*(1.69-.37*k)+j*move*.63;
        float y=.41+u*(.67-.61*k)+sin(u*3.14159)*(.54-.15*k)+v*move;
        float z=sigTail*.80+u*(.52+.83*k)+j*move*1.19;
        return vec3(side*x-sigDrive.z*u*.28,y,z);
      }
      vec3 strokePath(float u,float lane,float side,float part,vec2 detail){
        if(part<.5)return leader(u,lane,side);
        if(part>1.5){
          float at=.41+detail.x*.32;
          vec3 a=leader(at,0.,side),b=leader(at+.11,1.,side);
          return mix(a,b,u)+vec3(side*.12,.14,.08)*signedKnot(u,5.,detail.x+9.)*crown(u);
        }
        float fork=.24+detail.x*.173,seed=detail.y;
        vec3 root=leader(fork,lane,side);
        float rise=mod(detail.x,2.)<.5?.31:-.34;
        vec3 delta=vec3(side*(.40+.19*seed),rise-.13*lane,.17+.49*seed);
        float zig=signedKnot(u,5.,13.+detail.x+side*4.+lane*9.)*crown(u);
        return root+delta*u+vec3(side*.073,.11,.078)*zig;
      }
      float halfStroke(float u,float lane,float part,vec2 detail){
        return (part<.5?mix(.137,.079,lane):part>1.5?.055:.046)*(.24+.76*pow(crown(u),.37))*(1.-.34*u);
      }`,
    wing:`
      vec3 strokePath(float u,float lane,float side,float part,vec2 detail){
        float k=lane*.5,t=sigDrive.x,phase=side*.42+lane*.81;
        float twist=sin(11.*u-3.8*t+phase)*crown(u);
        float spread=mix(.34,1.92,k),aft=mix(2.19,1.40,k);
        float x=.49+spread*u+.077*k*sin(3.14159*u)+.065*twist;
        float y=.26+(.032+.74*k)*u+.10*sin(3.14159*u)+.069*cos(9.*u-3.8*t+phase)*crown(u);
        float z=sigTail*1.03+aft*u+.042*twist;
        return vec3(side*x-sigDrive.z*.22*u,y,z);
      }
      float halfStroke(float u,float lane,float part,vec2 detail){
        return (.046+.019*lane)*pow(crown(u),.62)*(1.-.37*u)+.001;
      }`
  };
  const inks={
    inferno:`
      float coal(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 seeds=dot(i,vec2(47.13,83.49))+vec4(0.,47.13,83.49,130.62);
        vec4 h=fract(sin(seeds)*19469.7);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
      vec4 pigment(float u,float e,float k,float part,float t){
        float r=abs(e);
        
        vec2 flow=vec2(5.8*u-3.2*t+k*2.1,2.3*e+k*.91);
        float billow=coal(flow),grain=coal(2.61*flow+vec2(2.*billow,1.7*u));
        float shear=e+.43*(billow-.5)+.12*sin(11.*u-3.7*t+k);
        float body=1.-abs(shear)*(.78+.25*u);
        float flame=body+.53*(billow-.5)+.27*(grain-.5)-.32*u;
        float pressure=.5+.5*cos(23.*u-6.8*t+1.9*k+2.7*grain);
        float core=exp(-9.*shear*shear)*(.30+.70*pressure);
        float heat=core*smoothstep(.20,.90,flame);
        vec3 c=mix(vec3(.54,.004,.036),vec3(1.,.095,.008),.23+.65*grain);
        c=mix(c,vec3(1.,.61,.095),heat);
        c=mix(c,vec3(1.,.91,.58),heat*(1.-smoothstep(.0,.25,u)));
        float breaks=smoothstep(.26,.67,billow+.33*grain+.64*(1.-u));
        float taper=1.-smoothstep(.43,1.,u);
        return vec4(c,(.21+.71*core)*taper*(1.-smoothstep(.52,1.,r))*breaks);
      }`,
    arc:`
      vec4 pigment(float u,float e,float k,float part,float t){
        float r=abs(e),core=exp(-r*r*(part>.5?14.:17.));
        float packet=exp(-12.*abs(fract(1.19*u-1.94*t+k*.23)-.45));
        vec3 edge=mix(vec3(.22,.009,.76),vec3(.08,.035,.98),1.-k);
        vec3 center=mix(vec3(.055,.67,1.),vec3(.58,.91,1.),.30+.70*packet);
        vec3 c=mix(edge,center,core);
        c=mix(c,vec3(.90,1.,1.),packet*core*.86);
        float halo=exp(-r*r*3.8);
        return vec4(c,(.57*halo+.50*core)*(.87+.13*packet)*(part>1.5?.29+.70*packet:part>.5?.84:1.));
      }`,
    wing:`
      vec4 pigment(float u,float e,float k,float part,float t){
        float seam=e+.27*sin(12.*u-4.2*t+k*.9);
        float core=exp(-seam*seam*16.),haze=exp(-e*e*4.8);
        float packet=.5+.5*cos(18.*u-6.0*t+k*1.43);
        float gaps=smoothstep(.08,.69,packet+.53*(1.-u));
        vec3 gold=mix(vec3(.79,.35,.074),vec3(1.,.91,.59),core*(.66+.34*packet));
        return vec4(gold,(.26*haze+.68*core)*gaps*(1.-smoothstep(.60,1.,u)));
      }`
  };
  const project=`
    vec3 placeStroke(vec3 desc,vec3 detail,vec2 style,out vec4 attr){
      float u=desc.x,e=desc.y,lane=desc.z,side=style.x,part=style.y;
      float delay=detail.z;
      float reveal=easeOpen(clamp((sigDrive.y-delay)/(1.-delay),0.,1.));
      float t=u*reveal;
      vec3 p=strokePath(t,lane,side,part,detail.xy);
      vec3 tangent=strokePath(min(1.,t+.004),lane,side,part,detail.xy)-strokePath(max(0.,t-.004),lane,side,part,detail.xy);
      vec3 n=cross(tangent,sigEye-p);n*=inversesqrt(max(dot(n,n),.000000001));
      attr=vec4(u,e,lane,part);
      return p+n*e*halfStroke(u,lane,part,detail.xy)*reveal;
    }`;
  function build(T,car,parent,tail){
    const family=car.effect;
    if(!paths[family])return null;
    const vs=layout+paths[family]+project,fs=inks[family];
    const pos=[],normal=[],uv=[],index=[];
    function ribbon(side,lane,part,sub,seed,delay,segments){
      const first=pos.length/3;
      for(let i=0;i<=segments;i++)for(const edge of [-1,1]){
        pos.push(i/segments,edge,lane);normal.push(sub,seed,delay);uv.push(side,part);
      }
      for(let i=0;i<segments;i++){const j=first+i*2;index.push(j,j+1,j+2,j+2,j+1,j+3);}
    }
    for(const side of [-1,1]){
      if(family==="inferno"){
        for(let k=2;k>=0;k--)ribbon(side,k,0,0,0,k*.034,38);
      }else if(family==="arc"){
        for(let j=0;j<2;j++)ribbon(side,0,2,j,0,.21,18);
        for(let k=1;k>=0;k--){
          for(let j=0;j<4;j++)ribbon(side,k,1,j,(j*.37+k*.21) % 1,.06+.036*j,15);
          ribbon(side,k,0,0,0,k*.10,55);
        }
      }else{
        for(let k=2;k>=0;k--)ribbon(side,k,0,0,0,k*.057,46);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    const uniforms={sigEye:{value:new T.Vector3()},sigDrive:{value:new T.Vector4()},sigTail:{value:tail}};
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,uniforms,
      vertexShader:vs+`varying vec4 sigSection;void main(){
        vec3 p=placeStroke(position,normal,uv,sigSection);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:fs+`uniform vec4 sigDrive;varying vec4 sigSection;void main(){
        vec4 ink=pigment(sigSection.x,sigSection.y,sigSection.z,sigSection.w,sigDrive.x);
        ink.a*=sigDrive.w;if(ink.a<.005)discard;gl_FragColor=ink;
        #include <colorspace_fragment>
        }`});
    mat.userData.signature={vs,fs,uniforms};
    const mesh=new T.Mesh(g,mat);mesh.name="Nitro silhouette "+car.id;mesh.frustumCulled=false;mesh.renderOrder=11;
    mesh.onBeforeRender=(_r,_s,camera)=>{camera.getWorldPosition(uniforms.sigEye.value);mesh.worldToLocal(uniforms.sigEye.value);};
    mesh.visible=false;parent.add(mesh);
    return function(time,op,slip,reduced,firing){
      mesh.visible=op>.012;
      uniforms.sigDrive.value.set(reduced?.18:time,op,slip,Math.min(1,op*(firing?2.8:1.46)));
    };
  }
  window.buildBoostSignature=build;
})();
