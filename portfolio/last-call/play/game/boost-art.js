/* The same optical layers are mapped to articulated emitters by both race renderers. */
(function(){
  "use strict";
  const plates=new Map(),TAU=Math.PI*2;
  const flowGLSL=window.LastCallBoostGLSL=`
    vec2 flowUV(vec2 p,vec2 flow){
      float w=smoothstep(.04,.77,p.x)*flow.y;
      p.y+=w*(.048*sin(18.*p.x-11.*flow.x)+.017*sin(39.*p.x-17.*flow.x));
      return p;
    }
    float flowRadiance(vec2 p,vec2 flow){
      float wave=.5+.5*cos(16.*p.x-10.*flow.x+2.*sin(8.*p.y));
      return 1.+flow.y*(.6*pow(wave,5.)-.11);
    }`;
  function palette(car){
    if(car.exhaust)return [...car.exhaust.colors,"#fff9ec"];
    if(car.effect==="inferno")return ["#c71239","#ff4a08","#ffc23e","#fff8cf"];
    if(car.effect==="arc")return ["#7020ed","#426aff","#34efff","#eaffff"];
    if(car.effect==="wing")return ["#ae4076","#ef912f","#ffdc75","#ffffde"];
    return ["#"+car.paint.toString(16).padStart(6,"0"),"#"+car.trim.toString(16).padStart(6,"0"),"#a7efff","#fff7ec"];
  }
  function brush(car,kind){
    const key=car.id+kind;if(plates.has(key))return plates.get(key);
    const c=document.createElement("canvas");c.width=768;c.height=240;
    const g=c.getContext("2d"),colors=palette(car);
    if(kind==="spill"){
      g.save();g.translate(384,120);g.scale(3.15,1);
      const glow=g.createRadialGradient(0,0,1,0,0,119);
      glow.addColorStop(0,colors[2]+"99");glow.addColorStop(.42,colors[1]+"69");glow.addColorStop(1,colors[0]+"00");
      g.fillStyle=glow;g.fillRect(-121,-120,242,240);g.restore();
    }else if(kind==="flare"){
      const grad=g.createRadialGradient(384,120,0,384,120,116);
      grad.addColorStop(0,"#ffffff");grad.addColorStop(.08,colors[3]);grad.addColorStop(.22,colors[2]+"ee");
      grad.addColorStop(.48,colors[1]+"99");grad.addColorStop(1,colors[0]+"00");
      g.fillStyle=grad;g.fillRect(0,0,c.width,c.height);
      g.save();g.translate(384,120);g.scale(1,.035);
      const diffraction=g.createRadialGradient(0,0,0,0,0,175);
      diffraction.addColorStop(0,colors[3]+"c2");diffraction.addColorStop(.35,colors[2]+"55");diffraction.addColorStop(1,colors[1]+"00");
      g.fillStyle=diffraction;g.fillRect(-176,-176,352,352);g.restore();
    }
    plates.set(key,c);return c;
  }
  window.attachBoostPlumes=function(T,car,parent,tail){
    const arc=car.effect==="arc";
    const volume=window.buildBoostVolume(T,car,parent,tail);
    function ink(kind){
      const tex=new T.CanvasTexture(brush(car,kind));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
      return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false,
        blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true});
    }
    const flare=ink("flare"),ground=ink("spill");
    ground.opacity=.43;
    function sheet(mat,point){
      const pos=[],uv=[],idx=[];const n=18;
      for(let i=0;i<=n;i++){const u=i/n;for(const v of [-1,1]){pos.push(...point(u,v));uv.push(u,(v+1)/2);}
        if(i<n){const j=i*2;idx.push(j,j+1,j+2,j+2,j+1,j+3);}}
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      const m=new T.Mesh(g,mat);m.renderOrder=10;parent.add(m);return m;
    }
    const stars=[],throats=window.RaceWake.jets(car);
    for(const [x,y,z,width] of throats){
      const star=sheet(flare,(u,v)=>[(u-.5)*6.6*width,v*.86*width,0]);star.renderOrder=12;
      star.position.set(x,y,tail*z+.032);star.userData.mainArc=arc && x===0;stars.push(star);
    }
    // Depth-tested colour spilling across the road ties the emitters to the pavement.
    const spill=sheet(ground,(u,v)=>[(u-.5)*5.4,.032,(v+1)*1.83-.48]);spill.position.z=tail*.52;
    spill.matrixAutoUpdate=false;
    const inverseSprings=new T.Matrix4();

    return function(state,stage,t,age,open,reduced){
      const boost=stage==="nitro",mini=stage==="spray",firing=boost||mini;
      const travel=boost?1:mini?.61:.22;
      const attack=reduced?1:1+Math.exp(-age*8)*.47;
      volume(stage,t,age,open,state.slipAngle||0,reduced);
      for(const m of stars){
        m.visible=firing;
        if(arc){
          const flash=reduced?0:Math.exp(-age*11),scale=(firing?1.05:.62)*(1+flash*.88);
          m.scale.set(scale*(m.userData.mainArc?.69+.31*flash:1),scale*(m.userData.mainArc?.71+.29*flash:1),scale);
        }else m.scale.setScalar((mini?.57:.73)*(1+(reduced?0:Math.exp(-age*13)*.87)));
      }
      spill.scale.set(.47+travel*.68,1,.36+travel*.75);
      // Keep the projected light on the road when the sprung chassis leans.
      const body=parent.parent;
      body.updateMatrix();body.parent.updateMatrix();
      inverseSprings.multiplyMatrices(body.parent.matrix,body.matrix).invert();
      spill.updateMatrix();spill.matrix.premultiply(inverseSprings);spill.matrixWorldNeedsUpdate=true;
      spill.visible=firing||stage==="charge";
      ground.opacity=firing?(mini?.16:.23)+(attack-1)*.40:.052;
      flare.opacity=firing?.39+(reduced?0:.21*Math.exp(-age*12)):.16;
      if(arc){
        ground.opacity=firing?(mini?.23:.30)+(attack-1)*.59:(stage==="idle"?0:.075);
        flare.opacity=firing?.43+(reduced?0:.36*Math.exp(-age*9)):.24;
      }
    };
  };
  window.createCanvasBoost=function(g){
    const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let id="",previous=-1,start=0,lastMode=0,open=0,lastArc=-Infinity,lastSpan=0;
    let lastGas=-Infinity,lastPower=0,lastOpening=0;
    function line(points,ink,width){
      g.beginPath();g.moveTo(points[0][0],points[0][1]);
      for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);
      g.strokeStyle=ink;g.lineWidth=width;g.stroke();
    }
    function arcJet(x,main,mode,age,clock){
      const flash=calm?0:Math.exp(-age*10),small=mode===1;
      const len=(main?1.47:1.18)*(small?.44:1)*(1+.30*flash);
      const w=(main?.16:.089)*(small?.73:1)*(1+.5*flash);
      g.save();g.translate(x,main?-.21:-.28);g.rotate(-x*.21);
      const glow=g.createLinearGradient(0,0,0,len);
      glow.addColorStop(0,main?"#d8ffff":"#f1e7ff");glow.addColorStop(.17,main?"#79e7ff":"#c2acff");
      glow.addColorStop(.53,main?"#24acffb0":"#9472eeae");glow.addColorStop(1,main?"#287ee300":"#655dde00");
      g.fillStyle=glow;g.beginPath();g.moveTo(-w*.38,0);g.quadraticCurveTo(-w,len*.39,-w*.85,len);
      g.lineTo(w*.71,len);g.quadraticCurveTo(w,len*.41,w*.38,0);g.closePath();g.fill();
      for(let j=0;j<2;j++){
        const s=j?1:-1,offset=s*.34*w;
        line([[0,.015],[offset,.18*len],[offset+w*.17*Math.sin(clock*6+j),.47*len],[offset*.62,.88*len]],
          glow,w*(j?.12:.22));
      }
      const r=(main?.104:.076)*(1+.62*flash),light=g.createRadialGradient(0,0,0,0,0,r);
      light.addColorStop(0,"#ffffff");light.addColorStop(.23,main?"#cdffff":"#f1e2ff");
      light.addColorStop(1,main?"#55daff00":"#9e7bff00");g.fillStyle=light;g.fillRect(-r,-r,r*2,r*2);g.restore();
    }
    function fleetPlumes(model,mode,age,time,opening,alpha,slip){
      const d=model.exhaust,[edge,baseColor,hot]=d.colors,mini=mode===1;
      const kick=calm?0:Math.exp(-Math.max(age,0)*12);
      const clock=calm?.26:time*d.frequency;
      function stream(x,y,dx,dy,width,seed,gain,mid){
        const length=Math.hypot(dx,dy);
        if(length<.002 || gain<.006)return;
        g.save();g.translate(x,y);g.rotate(-Math.atan2(dx,dy));g.globalAlpha=alpha*gain;
        const offset=u=>width*u*.24*Math.sin(u*11.-clock*5.+seed);
        // A cross-section brightens locally. The tail thins and goes transparent.
        for(let i=12;i>=0;i--){
          const u=(i+.22)/13,r=width*(.38+.56*Math.sin(Math.PI*u)+.12*u);
          g.save();g.translate(offset(u),length*u);g.scale(r,r*.60+length*.09);
          const glow=g.createRadialGradient(0,0,0,0,0,1);
          glow.addColorStop(0,hot+"78");glow.addColorStop(.37,mid+"82");glow.addColorStop(.76,edge+"63");glow.addColorStop(1,edge+"00");
          g.globalAlpha=alpha*gain*(1-u*.9);g.fillStyle=glow;g.fillRect(-1,-1,2,2);g.restore();
        }
        const fil=g.createLinearGradient(0,0,0,length);
        fil.addColorStop(0,"#fff6dd");fil.addColorStop(.26,hot+"e8");fil.addColorStop(.64,mid+"a0");fil.addColorStop(1,edge+"00");
        const coil=d.flow==="coil",ripple=d.flow==="curtain"||d.flow==="ripple";
        for(const sign of [-1,1]){
          const points=[];
          for(let i=0;i<18;i++){
            const u=i/17,phase=coil?18:ripple?10:19;
            const swirl=coil||ripple?Math.sin(u*phase-clock*4.+seed):Math.abs(2*((u*3.8)%1)-1);
            points.push([offset(u)+sign*width*(.11+.32*swirl)*Math.sin(Math.PI*u),length*u]);
          }
          line(points,fil,width*(coil?.20:ripple?.13:.16));
        }
        g.restore();
      }
      for(let i=0;i<d.ports.length;i++){
        if(!calm&&age<i*d.stagger)continue;
        const x=d.ports[i]*1.39,y=-d.height*.81,s=Math.sign(x),mid=i===d.accentPort?d.accent:baseColor;
        const len=d.length*(mini?.39:.74)*(1+.28*kick),width=d.width*(mini?.56:.80)*(1+.40*kick);
        stream(x,y,len*(s*d.spread-slip*.19),len*(.98-d.lift),width,i,1,mid);
        if(!mini && d.fans){
          for(let k=0;k<d.fans.length;k++){
            const fan=d.fans[k],f=calm?1:Math.max(0,Math.min(1,(opening-2*fan.delay)/(1-2*fan.delay)));
            const [reach,lift,aft]=fan.reach;
            stream(x,y,(s*reach-slip*.18)*f,(aft*.76-lift*.68)*f,fan.radius*.60*(.6+.4*f),i+1.6+k,.86*f,mid);
          }
        }
        const r=width*(.58+.34*kick),spark=g.createRadialGradient(x,y,0,x,y,r);
        spark.addColorStop(0,"#fffdf5");spark.addColorStop(.22,hot);spark.addColorStop(.53,mid+"a8");spark.addColorStop(1,edge+"00");
        g.save();g.globalAlpha=alpha;g.fillStyle=spark;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
      }
    }
    function arcBranches(colors,time,opening,side){
      g.save();g.scale(opening,opening);g.lineCap="round";g.lineJoin="round";
        for(let lane=0;lane<2;lane++){
          const nodes=[[0,0]];
          for(let i=1;i<=10;i++){
            const u=i/10,pin=Math.sin(Math.PI*u),j=Math.sin(i*31.7+side+lane*13.3);
            nodes.push([u*(1.95-.41*lane)+.092*pin*j,-u*(.61-.72*lane)-.30*pin+.16*pin*j+.045*pin*Math.sin(time*5.4+i)]);
          }
          line(nodes,colors[0]+"43",.14);line(nodes,colors[1]+"c4",.060);line(nodes,colors[2],.022);
          for(const j of [3,6,8]){
            const [x,y]=nodes[j],fall=j%2?.20:-.17;
            line([[x,y],[x+.10,y+fall*.69],[x+.18,y+fall*.41],[x+.33,y+fall]],colors[2]+"bc",.013);
          }
        }
      g.restore();
    }
    return function(state,model,front){
      if(!model)return;
      const time=state.time||0,mode=state.boost>0?2:state.miniBoost>0?1:0;
      if(id!==model.id||time<previous||time-previous>.22){id=model.id;open=0;lastMode=0;start=time;previous=time;lastArc=-Infinity;lastSpan=0;lastGas=-Infinity;lastPower=0;}
      const dt=Math.max(0,time-previous);previous=time;
      if(mode!==lastMode){start=time;lastMode=mode;}
      const rate=mode===2?(model.effect==="wing"?3.4:model.effect==="arc"?7.8:5.5):(model.effect==="wing"?4.6:6.5);
      open=calm?Number(mode===2):Math.max(0,Math.min(1,open+(mode===2?rate:-rate)*dt));
      const electric=model.id==="ONE";
      if(electric && mode===2){lastArc=time;lastSpan=open;}
      const ember=electric&&!calm&&mode!==2?Math.max(0,1-(time-lastArc)/AmgBoost.afterglowSeconds)**2:0;
      const age=time-start,clock=calm?.28:time,load=state.miniWindow>0?1:state.miniCharge||0;
      if(mode){lastGas=time;lastPower=mode;lastOpening=open;}
      const residual=mode||calm?0:Math.max(0,1-(time-lastGas)/(lastPower===2?.17:.093))**2;
      if(!(mode||open||ember||residual||load||state.drifting))return;
      const colors=palette(model);
      if(!front&&model.exhaust&&(mode||residual>.008))
        fleetPlumes(model,mode||lastPower,mode?age:1,clock,mode?open:lastOpening,mode?1:residual,state.slipAngle||0);
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        if(!front&&(state.drifting||load)){
          for(let i=0;i<(calm?2:7);i++){
            const t=(clock*(2.3+i*.13)+.381*i)%1,x=.76+t*(.15+.047*(i%3)),y=-.08+.39*t-.15*Math.sin(3.14*t);
            line([[x,y],[x+.025,y+.04+.055*t]],i%3?colors[2]+"d4":"#fff0bb",.011+.008*(1-t));
          }
        }
        const span=electric && mode!==2?(ember>.008?lastSpan:0):open;
        if(electric&&span>.015){g.save();g.translate(.64,-.38);g.globalAlpha=mode!==2?ember:Math.min(1,open*2);arcBranches(colors,clock,span,side);g.restore();}
        if(!front&&mode&&electric){
          arcJet(.59,false,mode,age,clock+side*.10);
          if(side===1)arcJet(0,true,mode,age,clock);
        }
        g.restore();
      }
    };
  };
  window.createBoostLens=function(surface){
    const c=surface.ownerDocument.createElement("canvas"),g=c.getContext("2d");
    c.setAttribute("aria-hidden","true");c.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none";
    surface.after(c);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lastMode="",start=0,lastTime=0;
    return function(state,car,inspection=false){
      const mode=state.boost>0?"nitro":state.miniBoost>0?"mini":"";
      const time=state.time||0;
      if(mode!==lastMode||time<lastTime)start=time;lastMode=mode;lastTime=time;
      if(!mode||inspection||reduced||!car){c.style.display="none";return;}
      c.style.display="block";
      const w=Math.max(1,surface.clientWidth),h=Math.max(1,surface.clientHeight);
      if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
      g.clearRect(0,0,w,h);
      const colors=palette(car),age=Math.max(0,time-start),kick=Math.exp(-9*age),nitro=mode==="nitro";
      const ox=w*(.50+(state.slipAngle||0)*.09),oy=h*.43;
      const shade=g.createRadialGradient(ox,oy,h*.38,ox,oy,Math.max(w*.59,h*.78));
      shade.addColorStop(0,colors[0]+"00");shade.addColorStop(.76,colors[0]+"04");shade.addColorStop(1,colors[0]+"5a");
      g.fillStyle=shade;g.fillRect(0,0,w,h);
      const total=nitro?48:23;
      for(let i=0;i<total;i++){
        const a=i*2.39996+.11*Math.sin(i),dx=Math.cos(a),dy=Math.sin(a);
        const t=(time*(.70+(i%5)*.12)+i*.381966)%1;
        const reach=1/Math.max(Math.abs(dx)/(w*.58),Math.abs(dy)/(h*.62));
        const r=reach*(.71+t*t*.84),length=reach*(.025+.17*t+.14*kick);
        const thick=(.55+t*2.3)*(nitro?1:.72);
        g.fillStyle=colors[i%4];g.globalAlpha=Math.min(.8,(.12+.30*t+.32*kick)*(nitro?1:.85));
        g.beginPath();g.moveTo(ox+dx*r,oy+dy*r);g.lineTo(ox+dx*(r+length)-dy*thick,oy+dy*(r+length)+dx*thick);
        g.lineTo(ox+dx*(r+length)+dy*thick,oy+dy*(r+length)-dx*thick);g.closePath();g.fill();
      }
      g.globalAlpha=1;
    };
  };
})();
