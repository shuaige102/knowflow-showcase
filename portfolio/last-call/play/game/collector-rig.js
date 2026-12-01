/* Offline multi-view racing meshes. All wheels have distinct pivots and local geometry. */
(function(){
  const portraits=window.LastCallBodies;
  function loadImage(data){
    if(data.ready)return data.ready;
    data.image=new Image();
    data.image.src=data.tex;
    data.ready=data.image.decode().then(()=>requestAnimationFrame(()=>window.dispatchEvent(new Event("collector-ready"))));
    return data.ready;
  }
  Object.defineProperty(window,"collectorTexturesReady",{get:()=>Promise.all(Object.values(portraits).map(loadImage))});
  function values(str,kind){
    const raw=atob(str),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return new kind(bytes.buffer);
  }
  // Captured paint already contains studio reflections. Only add the local exhaust
  // light, using the surface normal so vents, wheel wells and panels react differently.
  window.exhaustBounceGLSL=`
    vec3 exhaustBounce(vec3 p, vec3 n, vec3 viewDir, vec3 base, vec4 source, vec3 tint) {
      vec3 delta=vec3(sign(p.x)*source.x,source.y,source.z+.16)-p;
      float d2=dot(delta,delta);
      vec3 light=delta*inversesqrt(max(.0001,d2));
      float lambert=max(0.,dot(n,light));
      float grazing=pow(1.-clamp(dot(n,viewDir),0.,1.),2.);
      float glint=pow(max(0.,dot(n,normalize(light+viewDir))),14.);
      float rear=smoothstep(source.z-1.05,source.z-.30,p.z);
      float attenuation=rear*source.w/(1.+7.*d2);
      return base+tint*attenuation*(.055+.52*lambert+.36*grazing+.8*glint);
    }`;
  window.mountCollectorBody=function(T,data,body,frame){
    loadImage(data);
    const texture=new T.Texture(data.image);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
    if(data.image.complete && data.image.naturalWidth)texture.needsUpdate=true;
    else data.image.addEventListener("load",()=>{texture.needsUpdate=true;},{once:true});
    const surface=new T.MeshBasicMaterial({map:texture,toneMapped:false});
    const cameras=data.cameras.map(c=>({direction:new T.Vector3(...c.d),matrix:new T.Matrix4().set(...c.m,0,0,0,1)}));
    const id=data===portraits.ONE?"ONE":data===portraits.FXX?"FXX":"WR";
    const nozzle=RaceWake.jets(LastCallFleet.find(id))[0];
    const uniforms={lcA:{value:new T.Matrix4()},lcB:{value:new T.Matrix4()},lcC:{value:new T.Matrix4()},lcBlend:{value:new T.Vector3(1,0,0)},
      lcLook:{value:new T.Vector3(0,.3,1)},lcSource:{value:new T.Vector4(Math.abs(nozzle[0]),nozzle[1],nozzle[2]*data.length*.94,0)},
      lcTint:{value:new T.Color(id==="ONE"?0x54c8ff:id==="FXX"?0xff852e:0xffc770)}};
    body.userData.exhaustLight=uniforms.lcSource.value;
    const last=new T.Vector3(5,5,5),eye=new T.Vector3();
    function selectView(dir){
      if(last.distanceToSquared(dir)<1e-8)return uniforms;
      last.copy(dir);
      uniforms.lcLook.value.copy(dir);
      let a=null,b=null,c=null;
      for(const v of cameras){
        v.score=v.direction.dot(dir);
        if(!a||v.score>a.score){c=b;b=a;a=v;}
        else if(!b||v.score>b.score){c=b;b=v;}
        else if(!c||v.score>c.score)c=v;
      }
      uniforms.lcA.value.copy(a.matrix);uniforms.lcB.value.copy(b.matrix);uniforms.lcC.value.copy(c.matrix);
      const wb=Math.exp(850*(b.score-a.score)),wc=Math.exp(850*(c.score-a.score));
      uniforms.lcBlend.value.set(1,wb,wc).multiplyScalar(1/(1+wb+wc));return uniforms;
    }
    surface.userData.collectorView=selectView;
    surface.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader="attribute vec3 lcCapture;uniform mat4 lcA,lcB,lcC;varying vec3 lcPA,lcPB,lcPC,lcPoint,lcNormal;\n"+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",
        "#include <uv_vertex>\nvec4 q=vec4(lcCapture,1.);lcPA=(lcA*q).xyz;lcPB=(lcB*q).xyz;lcPC=(lcC*q).xyz;lcPoint=lcCapture;lcNormal=normal;");
      shader.fragmentShader="uniform vec3 lcBlend,lcTint,lcLook;uniform vec4 lcSource;varying vec3 lcPA,lcPB,lcPC,lcPoint,lcNormal;\n"+window.exhaustBounceGLSL+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
        "diffuseColor*=texture2D(map,lcPA.xy/lcPA.z)*lcBlend.x+texture2D(map,lcPB.xy/lcPB.z)*lcBlend.y+texture2D(map,lcPC.xy/lcPC.z)*lcBlend.z;diffuseColor.rgb=exhaustBounce(lcPoint,normalize(lcNormal),lcLook,diffuseColor.rgb,lcSource,lcTint);");
    };
    if(!data.meshes)data.meshes=data.groups.map(g=>({
      pos:Float32Array.from(values(g.p,Int16Array),v=>v/10000),
      nor:Float32Array.from(values(g.n,Int8Array),v=>v/127),
      idx:values(g.i,g.wide?Uint32Array:Uint16Array)
    }));
    const wheels=[];
    const rubber=new T.MeshStandardMaterial({color:0x23262b,roughness:.86,metalness:0});
    const liner=new T.MeshStandardMaterial({color:0x17191c,roughness:.92,metalness:0});
    const rim=new T.MeshStandardMaterial({map:texture,roughness:.47,metalness:.19});
    const back=new T.MeshStandardMaterial({color:0x3a3c3e,roughness:.64,metalness:.45});
    data.meshes.forEach((part,i)=>{
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.BufferAttribute(part.pos,3));
      geo.setAttribute("normal",new T.BufferAttribute(part.nor,3));
      const source=i?Float32Array.from(part.pos,(n,j)=>n+data.pivots[i-1][j%3]):part.pos;
      geo.setAttribute("lcCapture",new T.BufferAttribute(source,3));
      geo.setIndex(new T.BufferAttribute(part.idx,1));geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,i?rim:surface);mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.photoOrigin=i?data.pivots[i-1]:[0,0,0];
      if(i===0)mesh.onBeforeRender=(renderer,scene,camera)=>{
        camera.getWorldPosition(eye);frame.worldToLocal(eye);eye.y-=.44;selectView(eye.normalize());
      };
      if(i===0){mesh.name="Coachwork";body.add(mesh);}
      else{
        const hub=new T.Group();hub.name="Wheel "+i;hub.position.fromArray(data.pivots[i-1]);
        const pivot=data.pivots[i-1],R=pivot[1],side=Math.sign(pivot[0]);
        // A rear camera sees the bumper in front of part of a wheel. Use the clear
        // side photograph for the original spinning rim, and close the hidden tyre shoulder.
        if(!part.rimUV){
          const sideView=cameras.reduce((best,v)=>side*v.direction.x>side*best.direction.x?v:best);
          const uv=new Float32Array(source.length/3*2),point=new T.Vector4(),indices=[];
          for(let n=0;n<uv.length/2;n++){
            point.set(source[n*3],source[n*3+1],source[n*3+2],1).applyMatrix4(sideView.matrix);
            uv[2*n]=point.x/point.z;uv[2*n+1]=point.y/point.z;
          }
          for(let k=0;k<part.idx.length;k+=3){
            const a=part.idx[k]*3,b=part.idx[k+1]*3,c=part.idx[k+2]*3;
            const y=(part.pos[a+1]+part.pos[b+1]+part.pos[c+1])/3,z=(part.pos[a+2]+part.pos[b+2]+part.pos[c+2])/3;
            if(y*y+z*z<(.87*R)**2)indices.push(part.idx[k],part.idx[k+1],part.idx[k+2]);
          }
          part.rimUV=uv;part.rimIndex=new part.idx.constructor(indices);
        }
        geo.setAttribute("uv",new T.BufferAttribute(part.rimUV,2));geo.setIndex(new T.BufferAttribute(part.rimIndex,1));
        const section=[[.79,-.089],[.91,-.097],[.975,-.083],[1,-.060],[1,-.039],[.983,-.035],
          [1,-.030],[1,.013],[.984,.018],[1,.023],[1,.060],[.974,.081],[.91,.093],[.835,.093],[.81,.081]];
        const tyreGeo=new T.LatheGeometry(section.map(([r,x])=>new T.Vector2(r*R,x)),56);
        tyreGeo.rotateZ(-Math.PI/2);
        const tyre=new T.Mesh(tyreGeo,rubber);tyre.castShadow=tyre.receiveShadow=true;mesh.add(tyre);
        const barrel=new T.Mesh(new T.CylinderGeometry(R*.835,R*.835,.105,48),back);
        barrel.rotation.z=Math.PI/2;barrel.position.x=-side*.018;mesh.add(barrel);
        const well=new T.Mesh(new T.CylinderGeometry(R*1.075,R*1.075,.045,48),liner);
        well.position.fromArray(pivot);well.position.x-=side*.13;well.rotation.z=Math.PI/2;body.add(well);
        hub.add(mesh);frame.add(hub);wheels.push({hub,mesh});
      }
    });
    // The thin mirror stalks disappear between neighbouring silhouette samples.
    // Bridge the measured mirror pods to their door mounts with solid carbon struts.
    if(data===portraits.FXX || data===portraits.ONE){
      const ferrari=data===portraits.FXX;
      const carbon=new T.MeshStandardMaterial({color:0x272b2e,roughness:.43,metalness:.38});
      for(const side of [-1,1]){
        const foot=new T.Vector3(side*.51,ferrari?.459:.474,-.32);
        const pod=new T.Vector3(side*(ferrari?.674:.692),ferrari?.631:.598,-.388);
        const axis=pod.clone().sub(foot);
        const joint=new T.Mesh(new T.CylinderGeometry(.013,.020,axis.length(),8),carbon);
        joint.position.copy(foot).lerp(pod,.5);joint.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
        joint.castShadow=true;joint.name="Carbon mirror stalk";body.add(joint);
      }
    }
    return wheels;
  };

  window.buildSignatureFX=function(T,id,body,tail){
    const car=window.LastCallFleet?.find(id),style=car?.effect || "stream";
    const familyColors={inferno:[0xfe3925,0xffa52e],arc:[0x4d55ff,0x2af6ff],wing:[0xa66531,0xffdb85]};
    const [,light]=car?.exhaust?.colors || familyColors[style] || [car?.paint??0x168794,car?.trim??0x76f5dc];
    const fx=new T.Group();fx.name="Driving signature "+id;body.add(fx);
    function material(color,opacity,add=false){
      return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,
        blending:add?T.AdditiveBlending:T.NormalBlending,side:T.DoubleSide,forceSinglePass:true});
    }
    const chargeMat=material(light,.88,true),chargeWhite=material(0xfff1cc,.94,true);
    const sparkMat=material(light,.90,true);
    function mesh(parent,geometry,mat){
      const m=new T.Mesh(geometry,mat);m.renderOrder=6;parent.add(m);return m;
    }
    const exhaust=new T.Group(),charge=new T.Group();fx.add(exhaust,charge);
    const gold=style==="wing";
    const elite=!!familyColors[style];
    const sparkGeometry=new T.OctahedronGeometry(1);
    const tyreWidth=portraits[id]?.pivots[3][0]??(window.coachProfile?.(id)?.track??.64);
    const tyreZ=portraits[id]?.pivots[3][2]??(window.coachProfile?.(id)?.axle??.52);
    const tyreSparks=[];
    for(const sign of [-1,1]){
      for(let i=0;i<(id==="ONE"?9:5);i++){
        const spark=mesh(charge,sparkGeometry,i%4===0?chargeWhite:chargeMat);
        tyreSparks.push({spark,side:sign,offset:(i*.618+(sign+1)*.16)%1,spread:.32+.62*((i*.419)%1)});
      }
    }
    const pieces=[];
    if(id==="ONE")for(let i=0;i<10;i++)pieces.push(mesh(exhaust,sparkGeometry,sparkMat));
    const silhouette=elite && id!=="ONE"?window.buildBoostSignature?.(T,car,fx,tail):null;
    const plumes=window.attachBoostPlumes?.(T,car,fx,tail);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let previous=0,unfold=0,age=0,deployment=0,last="idle",lastArc=-Infinity,lastBurn=-Infinity;
    return function(state,time){
      if(time<previous || !time){deployment=0;unfold=0;age=0;last="idle";lastArc=-Infinity;lastBurn=-Infinity;}
      const dt=Math.min(.15,Math.max(0,time-previous));previous=time;
      const drift=(state.drifting || Math.abs(state.slipAngle||0)>.13) && state.speed>5;
      const stage=state.boost>0?"nitro":state.miniBoost>0?"spray":(drift||state.miniCharge>0||state.miniWindow>0)?"charge":"idle";
      if(stage!==last || !time)age=0;else age+=dt;last=stage;
      const nitro=stage==="nitro",spray=stage==="spray",firing=nitro||spray;
      const rate=nitro?(style==="wing"?3.4:style==="arc"?7.8:5.5):(style==="wing"?4.6:6.5);
      deployment=reduced?Number(nitro):Math.min(1,Math.max(0,deployment+(nitro?1:-1)*rate*dt));
      if(id==="ONE" && nitro)lastArc=time;
      if(firing)lastBurn=time;
      const showingArc=id==="ONE" && !reduced && time-lastArc<AmgBoost.afterglowSeconds;
      fx.userData.stage=stage;fx.visible=stage!=="idle" || (id==="ONE"?showingArc:deployment>.012||(!reduced && time-lastBurn<.17));
      const launchLight=reduced?0:Math.exp(-age*10);
      if(body.userData.exhaustLight)body.userData.exhaustLight.w=
        nitro?.64+.56*launchLight:spray?.28+.65*launchLight:0;
      if(id==="ONE" && body.userData.exhaustLight)body.userData.exhaustLight.w=
        nitro?.68+.96*launchLight:spray?.45+1.27*launchLight:0;
      silhouette?.(time,deployment,state.slipAngle||0,reduced,nitro);
      if(!fx.visible){unfold=0;return;}
      const target=nitro?1:spray?.46:gold?.27:.12;
      unfold=reduced?target:Math.max(.08,unfold+(target-unfold)*(1-Math.exp(-dt*(spray?24:12))));
      const clock=reduced?.28:time,driftSide=state.slipAngle||0;
      plumes?.(state,stage,time,age,unfold,reduced,dt,deployment);
      charge.visible=stage==="charge"||(spray&&age<.13);
      if(charge.visible){
        const load=Math.max(.24,state.miniCharge||0,state.miniWindow>0?1:0);
        for(const {spark,side,offset,spread} of tyreSparks){
          const u=(clock*(2.5+.68*spread)+offset)%1;
          if(id==="ONE"){
            spark.position.set(side*(tyreWidth+.09+u*.30*spread)-driftSide*u*.53,
              .065+Math.sin(Math.PI*u)*.22*spread,tyreZ+.12+u*(.48+load*.55));
          }else spark.position.set(side*(tyreWidth+.045+u*.16*spread)-driftSide*u*.29,
            .046+Math.sin(Math.PI*u)*.095*spread,tyreZ+.05+u*(.15+load*.27));
          const width=(.014+.007*load)*(1-.78*u);
          spark.scale.set(width,width*.82,(.026+.086*spread)*(1-.64*u));
          spark.rotation.y=side*(.16+spread*.24)-driftSide*.70;
          spark.rotation.x=(2*u-1)*.32;
        }
      }
      exhaust.visible=stage!=="idle"||showingArc;const tip=nitro?2.25:spray?1.40:.73;
      for(let i=0;i<pieces.length;i++){
        const p=pieces[i],s=i%2?-1:1,t=(clock*1.5+(i+.5)/pieces.length)%1;
        const x=s*(.62+t*(firing?.86:.46)),y=.14+Math.sin(Math.PI*t)*(.17+.4*(i%3)/2);
        p.position.set(x-driftSide*t*.65,y,tail*.62+t*tip);
        const w=.012*(1-.56*t);p.scale.set(w,w*.75,w*5.6);
      }
    };
  };
})();
