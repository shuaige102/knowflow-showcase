/* Airside structures in surveyed world coordinates. Daylight is evaluated at the
   receiving surface so looking through a doorway never dims the runway beyond it. */
(function(){
  "use strict";
  const route=LastCall.route,{start,end,bays}=route.apronHangar;
  const x0=route.center(start),dx=route.center(end)-x0,dz=start-end;
  const length=Math.hypot(dx,dz),pitch=length/bays;
  const fx=dx/length,fz=dz/length,rx=-fz,rz=fx;
  const yaw=Math.atan2(-fx,-fz),bridgeYaw=.29,bx=route.center(route.apronBridge);
  const f=n=>n.toFixed(6);
  const lighting=`
    varying vec3 apronWorld;
    float apronBand(float p,float lo,float hi,float edge){
      return smoothstep(lo-edge,lo+edge,p)*(1.-smoothstep(hi-edge,hi+edge,p));
    }
    vec3 apronLight(vec3 w){
      if(w.z > -${start-19}. || w.z < -${route.apronBridge+23}. || w.y > 12.5)return vec3(1.);
      if(w.z < -${end+18}.) {
        vec2 off=w.xz-vec2(${f(bx)},-${route.apronBridge}.);
        float across=dot(off,vec2(${f(Math.cos(bridgeYaw))},${f(-Math.sin(bridgeYaw))}));
        float depth=dot(off,vec2(${f(Math.sin(bridgeYaw))},${f(Math.cos(bridgeYaw))}));
        float bridge=apronBand(across,-26.,25.,.8)*apronBand(depth-(6.15-w.y)*.96,-2.65,2.65,.72)*(1.-smoothstep(5.8,6.4,w.y));
        return mix(vec3(1.),vec3(.38,.46,.56),bridge);
      }
      vec2 off=w.xz-vec2(${f(x0)},-${start}.);
      float x=dot(off,vec2(${f(rx)},${f(rz)}));
      float d=dot(off,vec2(${f(fx)},${f(fz)}));
      float roof=7.8+2.1*(1.-abs(x+5.8)/18.);
      float cover=apronBand(d,-.3,${f(length)},1.70)*apronBand(x,-24.,12.4,.72)*(1.-smoothstep(roof-.32,roof+.03,w.y));
      if(cover<=0.)return vec3(1.);
      // Trace the evening light to the open right wall and to the roof lanterns.
      float reach=max(0.,12.2-x);
      float pane=mod(d+reach*.53,${f(pitch)});
      float side=apronBand(w.y+.455*reach,1.18,6.72,.62)*apronBand(pane,1.05,${f(pitch-1.05)},.38);
      float louvre=apronBand(w.y+.455*reach,4.95,5.25,.10);
      side*=1.-.70*louvre;
      float ridgeLight=mod(d+max(0.,roof-w.y)*1.17,${f(pitch)});
      float glass=apronBand(ridgeLight,${f(pitch*.62)},${f(pitch*.80)},.54);
      float sun=max(.89*side,.84*glass);
      vec3 illumination=mix(vec3(.25,.34,.46),vec3(1.25,1.10,.83),sun);
      return mix(vec3(1.),illumination,cover);
    }`;
  const treated=new WeakSet();
  const jets=[new THREE.Vector4(),new THREE.Vector4(),new THREE.Vector4()];
  const jetTint=new THREE.Color(),jetAxis=new THREE.Vector2(),arcReflection={value:0};
  const poolGLSL=`
    uniform vec4 apronJets[3];
    uniform vec3 apronTint;uniform float apronArc;
    uniform vec2 apronAxis;
    vec3 apronSpill(vec3 p,vec3 albedo){
      if(apronJets[0].w<.001 || dot(p.xz-apronJets[0].xy,p.xz-apronJets[0].xy)>27.)return vec3(0.);
      float energy=0.,sideEnergy=0.;
      for(int i=0;i<3;i++){
        vec4 jet=apronJets[i];vec2 v=p.xz-jet.xy;
        float y=dot(v,apronAxis);
        float x=dot(v,vec2(-apronAxis.y,apronAxis.x));
        float height=max(.16,jet.z-p.y);
        float width=.28+height*.68+clamp(y,0.,2.)*.22;
        float along=(y-.40)/1.38;
        float strip=exp(-x*x/(width*width)-along*along);
        float received=jet.w*strip/(.64+height*height+.33*abs(y));
        energy+=received;if(i>0)sideEnergy+=received;
      }
      vec3 tint=mix(apronTint,vec3(.29,.15,.84),apronArc*.58*sideEnergy/max(.001,energy));
      return tint*min(1.5,energy)*(.089+1.2*albedo);
    }`;
  function exhaustFor(id){
    const model=LastCallFleet.find(id),sources=RaceWake.jets(model);
    const tail=window.LastCallBodies?.[id]?.length*.94 || window.coachProfile?.(id)?.outletZ || .8;
    const point=new THREE.Vector3(),tint=model.exhaust?parseInt(model.exhaust.colors[1].slice(1),16):{arc:0x61b9ff,inferno:0xff722b,wing:0xffc460}[model.effect] || model.trim;
    let gain=0,lastTime=-1,lastStage=0,litAt=0;
    return (car,matrix,enabled,dt)=>{
      if(car.time<lastTime || !enabled)gain=0;
      const stage=!enabled?0:car.boost>0?2:car.miniBoost>0?1:0;
      if(stage>lastStage || car.time<lastTime)litAt=car.time;
      lastStage=stage;
      const tailLight=id==="ONE"?.63+.31*Math.exp(-12*Math.max(0,car.time-litAt)):.61+.44*Math.exp(-13*Math.max(0,car.time-litAt));
      const power=(stage===2?1:stage===1?.75:0)*tailLight;
      gain+=(power-gain)*(1-Math.exp(-Math.max(0,dt)*(power>gain?36:16)));
      lastTime=car.time;
      jetTint.setHex(tint);arcReflection.value=id==="ONE"?1:0;
      jetAxis.set(matrix.elements[8],matrix.elements[10]).normalize();
      for(let i=0;i<jets.length;i++){
        const source=sources[i];
        if(!source || gain<.002){jets[i].w=0;continue;}
        point.set(source[0],source[1],source[2]*tail+.19).applyMatrix4(matrix);
        jets[i].set(point.x,point.z,point.y,gain*source[3]*2.65);
      }
    };
  }
  function shade(material,captured=false,pavement=false){
    if(treated.has(material))return material;
    treated.add(material);
    const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>previousKey+"|apron-light-"+(captured?"paint":pavement?"pavement":"surface");
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.vertexShader="varying vec3 apronWorld;\n"+shader.vertexShader.replace("#include <project_vertex>",`
        #include <project_vertex>
        vec4 apronPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          apronPoint=instanceMatrix*apronPoint;
        #endif
        apronWorld=(modelMatrix*apronPoint).xyz;`);
      shader.fragmentShader=lighting+"\n"+shader.fragmentShader;
      if(captured){
        // Put the changing roof reflection into photographed paint before the
        // exhaust is added. Tail lamps and the jet keep their own light.
        shader.fragmentShader=shader.fragmentShader.replace("diffuseColor.rgb=exhaustBounce",`
          vec3 roomLight=apronLight(apronWorld);
          float clearcoat=pow(1.-max(dot(normalize(lcNormal),lcLook),0.),2.);
          float glint=max(roomLight.r-1.,0.)*(.14+.43*clearcoat)*smoothstep(-.24,.63,normalize(lcNormal).y);
          diffuseColor.rgb=diffuseColor.rgb*roomLight+vec3(1.,.81,.54)*glint;
          diffuseColor.rgb=exhaustBounce`);
      }else if(pavement){
        Object.assign(shader.uniforms,{apronJets:{value:jets},apronTint:{value:jetTint},apronAxis:{value:jetAxis},apronArc:arcReflection});
        shader.fragmentShader=poolGLSL+"\n"+shader.fragmentShader.replace("#include <opaque_fragment>",
          "outgoingLight=outgoingLight*apronLight(apronWorld)+apronSpill(apronWorld,diffuseColor.rgb);\n#include <opaque_fragment>");
      }else{
        shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",
          "outgoingLight*=apronLight(apronWorld);\n#include <opaque_fragment>");
      }
    };
    material.needsUpdate=true;
    return material;
  }

  function build({block,piece,beam,install,shapes,vista,contacts}){
    const T=THREE,ink=0x263941,steel=0x586a6d,zinc=0xa4adaa,chalk=0xeadcc2,oxide=0xb85a39;
    const safety=0xe6aa47,lamp=0xffe6b4;
    let frame;
    function locate(x,y,d){
      const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
      return [frame.x+c*x-s*d,y,-frame.s-s*x-c*d];
    }
    function shape(kind,color,x,y,d,w,h,l,ax=0,ay=0,az=0,surface="finish"){
      piece(-locate(x,y,d)[2],kind,color,x,y,-d,w,h,l,ax,ay,az,surface);
    }
    const box=(color,x,y,d,w,h,l,ax=0,ay=0,az=0,surface="finish")=>shape("box",color,x,y,d,w,h,l,ax,ay,az,surface);
    function contactAt(x,d,w,depth,y){
      const [wx,,wz]=locate(x,y,d);
      contacts.push({s:-wz,x:wx,z:wz,w,d:depth,y,yaw:frame.yaw});
    }
    function bar(a,b,w,l,color,surface="alloy"){
      const mid=(locate(...a)[2]+locate(...b)[2])*.5;
      beam(-mid,[a[0],a[1],-a[2]],[b[0],b[1],-b[2]],w,l,color,surface);
    }
    function surface(x,y,d,w,h,material,angle=0){
      const face=new T.Mesh(new T.PlaneGeometry(w,h),material);
      const pos=locate(x,y,d);face.position.set(...pos);face.rotation.y=frame.yaw+angle;
      block(-pos[2]).group.add(face);
    }
    // The glazing looks back into the same sunset as the sky. Fresnel at the
    // runway-facing end gradually reveals the lit waiting room behind it.
    const airportGlass=new T.ShaderMaterial({side:T.DoubleSide,forceSinglePass:true,
      transparent:true,depthWrite:false,toneMapped:false,uniforms:vista,vertexShader:`
        varying vec3 p,n;varying vec2 st;
        void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D atlas;uniform float ready;varying vec3 p,n;varying vec2 st;
        void main(){
          vec3 eye=normalize(cameraPosition-p),normal=normalize(n);
          normal.xz+=.009*sin(6.283*st.x*15.+st.y)*vec2(normal.z,-normal.x);
          normal=normalize(normal);
          vec3 r=reflect(-eye,normal);float angle=atan(r.x,-r.z);
          float u=.5+.46*sin(angle),row=clamp(.959-asin(clamp(r.y,-1.,1.))/.65,.06,.965);
          vec3 sky=mix(vec3(.73,.64,.55),texture2D(atlas,vec2(u,1.-(1.+row)/6.)).rgb,ready);
          float fres=pow(1.-abs(dot(eye,normal)),2.);
          vec3 color=mix(vec3(.075,.18,.22),sky,.35+.56*fres);
          color=mix(color,vec3(.80,.70,.61),.66*smoothstep(70.,182.,distance(cameraPosition,p)));
          gl_FragColor=vec4(color,.48+.33*fres);
        }`});
    function panel(w,h,paint){
      const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");
      paint(g,w,h);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
      return new T.MeshBasicMaterial({map:tex,toneMapped:false});
    }
    // Number and type are laid out on real cladding, including fixing points and seams.
    const header=panel(1536,192,(g,w,h)=>{
      g.fillStyle="#253941";g.fillRect(0,0,w,h);
      g.fillStyle="#c96c46";g.fillRect(0,0,246,h);
      g.fillStyle="#f4e5c6";g.font="bold 151px Arial";g.fillText("04",32,148);
      g.font="bold 78px Arial";g.fillText("AIRSIDE  ENGINEERING",292,100);
      g.fillStyle="#e5ac63";g.font="bold 35px Arial";g.fillText("LINE  MAINTENANCE      /      机务通道",296,158);
      for(let i=0;i<3;i++){const x=1325+i*54;g.fillStyle="#efcf96";g.beginPath();g.moveTo(x,64);g.lineTo(x+16,64);g.lineTo(x+40,99);g.lineTo(x+16,134);g.lineTo(x,134);g.lineTo(x+23,99);g.fill();}
      for(let x=12;x<w;x+=248){g.fillStyle="#b4b9ab";g.fillRect(x,8,4,4);g.fillRect(x,h-12,4,4);}
    });
    const baySign=panel(400,480,(g,w,h)=>{
      g.fillStyle="#334b52";g.fillRect(0,0,w,h);g.fillStyle="#d38b53";g.fillRect(0,0,19,h);
      g.fillStyle="#d8dbcc";g.font="bold 34px Arial";g.fillText("HANGAR",49,88);
      g.font="bold 228px Arial";g.fillText("04",35,297);
      g.fillRect(49,331,290,4);g.font="bold 27px Arial";g.fillText("ENGINE  SHOP",50,384);
    });
    const bridgeSign=panel(448,192,(g,w,h)=>{
      g.fillStyle="#28505a";g.fillRect(0,0,w,h);g.fillStyle="#efb967";g.fillRect(0,0,13,h);
      g.fillStyle="#f5e6c9";g.font="bold 128px Arial";g.fillText("C8",26,145);
      g.font="bold 28px Arial";g.fillText("GATE",243,82);g.fillText("登机桥",243,133);
    });
    function roofHeight(x){return 7.8+2.1*(1-Math.abs(x+5.8)/18);}
    function roofSheet(a,b,from,to,color,kind="finish"){
      const ya=roofHeight(a),yb=roofHeight(b);
      box(color,(a+b)*.5,(ya+yb)*.5,(from+to)*.5,Math.hypot(b-a,yb-ya),.22,to-from,0,0,Math.atan2(yb-ya,b-a),kind);
    }
    function truss(d){
      const legs=[-23.8,12.2];
      for(const x of legs){
        box(steel,x,3.75,d,.42,7.5,.47,0,0,0,"alloy");
        for(const dz of [-.25,.25])box(zinc,x,3.75,d+dz,.67,7.5,.095);
        box(chalk,x,.48,d,.94,.96,1.02);
        box(oxide,x,1.04,d,.64,.17,.76);
      }
      bar([-23.8,6.66,d],[12.2,6.66,d],.19,.24,ink);
      const nodes=8,step=36/nodes;
      for(let i=0;i<nodes;i++){
        const a=-23.8+i*step,b=a+step,m=(a+b)*.5;
        bar([a,roofHeight(a)-.15,d],[b,roofHeight(b)-.15,d],.22,.31,steel);
        bar([a,6.68,d],[m,roofHeight(m)-.22,d],.12,.15,zinc);
        bar([m,roofHeight(m)-.22,d],[b,6.68,d],.12,.15,zinc);
      }
    }
    // A turbofan on a wheeled maintenance cradle. The hollow nacelle and swept
    // fan blades are separate silhouettes even when seen from the entrance.
    function engineBay(){
      const x=-14.0,d=22.2,y=2.68;
      contactAt(x,d,5.69,6.25,.010);
      contactAt(-18.73,22,3.54,5.47,.010);
      shapes.hangarDuct=new T.LatheGeometry([[.72,-.98],[.83,-.92],[.91,-.60],[.98,-.18],[1,.45],
        [.99,.87],[.95,.99],[.91,1.02],[.867,.97],[.854,.81],[.85,.69]].map(([r,z])=>new T.Vector2(r,z)),48);
      shapes.hangarLip=new T.TorusGeometry(1,.068,8,48);
      if(!shapes.hangarBlade){
        const b=new T.Shape();b.moveTo(.14,-.06);b.quadraticCurveTo(.72,-.20,.97,.06);
        b.lineTo(.92,.22);b.quadraticCurveTo(.66,.045,.13,.115);
        shapes.hangarBlade=new T.ShapeGeometry(b,9);
      }
      box(steel,x,.57,d,3.98,.32,4.4);
      for(const side of [-1,1])for(const dz of [-1.4,1.5]){
        contactAt(x+side*1.85,d+dz,.65,1.03,.013);
        shape("tube",ink,x+side*1.85,.285,d+dz,.56,.23,.56,0,0,Math.PI/2);
        bar([x+side*1.8,.72,d+dz],[x+side*1.08,1.81,d+dz],.17,.21,safety);
      }
      shape("hangarDuct",0xc5c9be,x,y,d,1.99,1.83,1.99,Math.PI/2,0,0,"alloy");
      shape("tube",0x1e2c32,x,y,d-1.23,3.49,.14,3.49,Math.PI/2);
      shape("hangarLip",0xacb5b4,x,y,d-1.82,1.84,1.84,.81,0,0,0,"alloy");
      for(let i=0;i<24;i++)shape("hangarBlade",i%2?0x62767b:0x91a19e,x,y,d-1.39,1.70,1.70,1,0,0,i*Math.PI/12,"alloy");
      shape("round",0x48585d,x,y,d-1.51,.81,.81,.85,0,0,0,"alloy");
      shape("hangarLip",0xb8bdad,x,y,d-1.87,.158,.158,.23,0,0,0,"alloy");
      // Workshop platform, access steps and sockets beside the fan.
      box(ink,-18.73,2.1,22,2.30,.22,4.06);
      for(const side of [-1,1])for(const dz of [-1.8,1.8]){
        const px=-18.73+side*.98,pd=22+dz;
        box(steel,px,1.06,pd,.16,2.12,.16);box(safety,px,2.66,pd,.075,1.08,.075);
      }
      for(const px of [-19.71,-17.75])bar([px,3.19,20.2],[px,3.19,23.8],.074,.074,safety);
      for(let j=0;j<7;j++)box(zinc,-18.73,.17+j*.294,17.30+j*.42,1.31,.105,.48);
      for(let q=0;q<3;q++){
        box(q===1?oxide:steel,-16+q*2.22,.86,45,1.94,1.45,.96);
        for(let dy=0;dy<4;dy++)box(zinc,-16+q*2.22,.51+.24*dy,44.49,1.36,.045,.037);
      }
    }
    frame={x:x0,s:start,yaw};
    install(x0,-start,yaw,1,()=>{
      const left=-23.8,right=12.2;
      for(let j=0;j<=bays;j++)truss(j*pitch);
      for(let j=0;j<bays;j++){
        const d=j*pitch,m=d+pitch*.5;
        box(0x91938a,-17.98,-.071,m,12,.146,pitch-.035);
        box(0x8d9189,11.48,-.071,m,2.7,.146,pitch-.035);
        box(0xcba665,-12.34,.012,m,.085,.014,pitch-.04);
        if(j===1 || j===2 || j===4){
          for(let n=0;n<4;n++)bar([-20.8,.016,d+n*2.04],[-16.8,.016,d+n*2.04+2.65],.10,.018,0xc5ac75,"finish");
        }
        for(const [a,b] of [[left-.65,-5.8],[-5.8,right+.65]]){
          roofSheet(a,b,d,d+pitch*.62,j%3===1?0x899595:0x97a29f);
          roofSheet(a,b,d+pitch*.80,d+pitch,0x8d9997);
          roofSheet(a,b,d+pitch*.62,d+pitch*.80,0xb4dfde,"glazing");
        }
        box(j%2?0x667c80:0x60757a,left,3.62,m,.22,7.22,pitch);
        for(let n=0;n<8;n++)box(zinc,left+.13,3.64,d+pitch*n/8,.09,6.95,.09);
        box(ink,left+.15,1.02,m,.26,.40,pitch);
        box(steel,right,.62,m,.44,1.22,pitch-.4);
        box(chalk,right,.97,m,.50,.22,pitch-.4);
        for(const h of [5.13,6.84])box(steel,right,h,m,.18,.19,pitch,0,0,0,"alloy");
        // Narrow wind baffles leave full-height views between the piers.
        for(const sign of [-1,1])box(zinc,right,3.98,m+sign*pitch*.44,.25,5.64,.82);
        if(j%2===0){
          bar([right,1.38,d+.56],[right,6.77,d+pitch-.53],.13,.14,steel);
          box(ink,-9.5,6.54,m,3.73,.25,.62);
          box(lamp,-9.5,6.40,m,3.27,.041,.31,0,0,0,"light");
        }
        for(const x of [-18.9,-9.1,-.1,8.4])
          box(steel,x,roofHeight(x)-.36,m,.13,.25,pitch,0,0,0,"alloy");
        for(const x of [-12.52,10.64]){
          contactAt(x,d+1.11,.67,.79,.012);
          box(ink,x,.39,d+1.11,.27,.78,.43);
          box(safety,x,.62,d+1.11,.29,.15,.45);
        }
      }
      // Tall moving-door pocket, portal beam and ribbed fascia face the approaching car.
      for(const d of [-.13,length+.12]){
        box(steel,-5.8,7.39,d,37.2,1.48,.62);
        box(chalk,-5.8,8.01,d-.04,37.7,.19,.87);
        box(safety,-5.8,6.68,d-.16,36.8,.075,.76,0,0,0,"light");
        for(const [x,w] of [[-18.4,10.4],[11.08,2.3]]){
          box(0x526a70,x,3.34,d,w,6.64,.68);
          for(let j=0;j<Math.floor(w/.46);j++)box(0x83928e,x-w*.5+.27+j*.46,3.34,d-.38,.093,6.58,.105);
        }
      }
      box(ink,-13.8,3.25,-.73,.52,6.5,.61);
      box(oxide,-13.8,2.81,-1.07,.58,5.61,.12);
      box(steel,-4.10,7.55,-.53,13.0,1.62,.15);
      surface(-4.10,7.55,-.62,12.83,1.60,header);
      box(ink,-17.24,4.04,-.66,4.50,5.38,.16);
      surface(-17.24,4.04,-.75,4.47,5.36,baySign);
      for(const x of [-13.1,9.63]){box(steel,x,4.95,-.53,.43,1.13,.38);box(lamp,x,4.95,-.74,.21,.82,.045,0,0,0,"light");}
      // The overhead crane has running rails, a trolley, a block and a folded hook.
      for(const x of [-21.4,8.9])box(oxide,x,6.10,length*.5,.22,.34,length);
      for(const d of [45.2,46.65])box(safety,-6.25,6.01,d,30.85,.54,.28);
      box(ink,-14.6,5.72,46,2.13,.48,2.22);
      for(const x of [-14.79,-14.42])bar([x,5.55,46],[x,3.94,46],.044,.044,ink);
      shape("round",safety,-14.6,3.79,46,.52,.64,.36);
      engineBay();
    });
    frame={x:bx,s:route.apronBridge,yaw:bridgeYaw};
    install(bx,-frame.s,bridgeYaw,1,()=>{
      const span=54;
      box(ink,-.8,6.20,0,span,.38,5.36);
      box(chalk,-.8,9.55,0,span+.35,.27,5.56);
      for(const d of [-2.62,2.62]){
        box(zinc,-.8,6.57,d,span,.57,.15);
        box(steel,-.8,9.21,d,span,.43,.16);
        surface(-.8,7.91,d,span,2.38,airportGlass);
        for(let i=0;i<19;i++){
          const x=-27.15+i*2.92;
          box(ink,x,7.92,d,.092,2.71,.15);
          if(i<18 && i%3!==1)bar([x,6.85,d],[x+2.92,9.00,d],.076,.09,zinc);
        }
      }
      for(let x=-23;x<=25;x+=6){
        box(ink,x,6.03,0,.24,.22,5.35);
        box(lamp,x,6.095,-2.20,3.46,.042,.14,0,0,0,"light");
        box(chalk,x,9.32,0,3.8,.065,.24,0,0,0,"light");
        box(steel,x,7.0,1.03,2.00,.11,.59);
      }
      for(const x of [-18.8,18.1]){
        contactAt(x,0,5.47,6.13,-.132);
        box(chalk,x,2.86,0,1.04,5.72,2.74);
        bar([x,3.68,0],[x-2.25,6.03,0],.34,.72,steel);
        bar([x,3.68,0],[x+2.25,6.03,0],.34,.72,steel);
        box(steel,x,.37,0,2.62,.74,3.67);
      }
      box(0x7d9091,-29.5,4.85,0,4.1,9.70,6.06);
      box(chalk,-29.5,9.79,0,4.48,.25,6.43);
      box(ink,11.42,8.0,-2.75,4.68,2.05,.18);
      surface(11.42,8.0,-2.86,4.63,1.99,bridgeSign);
      // The gangway meets an actual terminal pier at its floor height.
      // The apron undercroft and the warm, glazed passenger deck remain distinct.
      const near=-7.6,bayDepth=8,facade=26.06;
      box(0x61757a,36.1,2.92,24.4,14.2,5.90,64);
      box(chalk,34.55,6.14,24.4,17.25,.43,64.6);
      box(ink,42.9,8.70,24.4,.30,5.25,64);
      box(steel,34.65,8.65,56.32,17.3,5.07,.22);
      surface(34.55,8.58,near,17.03,4.55,airportGlass);
      for(let i=0;i<8;i++){
        const at=near+i*bayDepth,m=at+bayDepth*.5;
        const soffit=10.94+.34*Math.cos(i*Math.PI/4);
        box(0xb1ae9b,34.1,soffit+.30,m,19.03,.43,bayDepth+.04);
        box(chalk,25.0,soffit+.18,m,.44,.37,bayDepth);
        bar([25.32,soffit+.03,at+.15],[28.8,9.48,at+.15],.22,.22,steel);
        box(0x576c72,28.80,5.0,at+.17,.46,9.97,.42);
        box(0xcab690,40.2,8.47,m,.35,4.4,bayDepth-.28);
        box(0xffe8b2,39.92,9.88,m,.07,.091,6.52,0,0,0,"light");
        if(i>1)surface(facade,8.61,m,7.98,4.55,airportGlass,-Math.PI/2);
        for(let k=0;k<4;k++)box(zinc,facade,8.56,at+k*2,.12,4.73,.073);
        box(steel,facade,7.66,m,.12,.089,bayDepth);
        box(0x758281,30.2,6.90,m,1.15,.17,3.54);
        box(steel,30.71,7.14,m,.13,.57,3.54);
        box(0x889392,30.15,6.61,m,.46,.50,1.95);
        // Recessed service shutters, loading kerb and a light at each bay door.
        box(ink,28.90,2.28,m,.18,4.42,5.90);
        box(0x88989a,28.76,2.20,m,.14,4.06,5.58);
        for(let k=0;k<12;k++)box(0x67767a,28.67,.38+k*.325,m,.045,.058,5.55);
        box(chalk,27.94,4.70,m,1.74,.16,6.04);
        box(lamp,27.50,4.59,m,.14,.045,2.22,0,0,0,"light");
        for(const dz of [-3.14,3.14])box(safety,28.14,.46,m+dz,.19,.92,.21);
        if(i%3===0){
          box(zinc,36.6,soffit+1.15,m,3.0,1.15,3.68);
          for(let j=0;j<5;j++)box(ink,35.08,soffit+1.13,m-1.44+j*.71,.07,.56,.19);
        }
      }
      // Glaze up to the bridge jambs while leaving the actual passage open.
      surface(facade,8.61,-5.18,4.80,4.55,airportGlass,-Math.PI/2);
      surface(facade,8.61,5.60,5.65,4.55,airportGlass,-Math.PI/2);
      for(let x=26.1;x<43;x+=2.86)box(zinc,x,8.61,near,.098,4.67,.14);
      box(chalk,34.55,11.16,near,17.49,.44,.55);
    });
  }
  window.ApronWorks={build,shade,exhaustFor};
})();
