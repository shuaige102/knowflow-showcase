/* The apron and headland share the race's world coordinates and visibility cells. */
(function(){
  "use strict";
  window.buildOutdoorRoute=function({root,route,block,piece,beam,install,aircraft,fascia,shapes,vista,contacts}){
    const T=THREE,center=s=>route.center(s);
    const cream=0xf1e5cb,navy=0x314b55,amber=0xe9b45e,teal=0x347879,coral=0xb95944;
    function part(s,shape,color,offset,y,along,w,h,d,rx=0,ry=0,rz=0,surface="finish"){
      piece(s,shape,color,center(s)+offset,y,-s+along,w,h,d,rx,ry,rz,surface);
    }
    function span(s,a,p,b,q,width,height,color,y,surface="alloy"){
      beam(s,[center(a)+p,y,-a],[center(b)+q,y,-b],width,height,color,surface);
    }
    function pavement(){
      const canvas=document.createElement("canvas");canvas.width=canvas.height=256;
      const g=canvas.getContext("2d"),pix=g.createImageData(256,256);let seed=7321;
      const grid=new Float32Array(16*16);
      for(let i=0;i<grid.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;grid[i]=seed/4294967296;}
      function grain(x,y){
        const i=x>>4,j=y>>4,u=(x&15)/16,v=(y&15)/16;
        const a=grid[j*16+i],b=grid[j*16+(i+1)%16],c=grid[((j+1)%16)*16+i],d=grid[((j+1)%16)*16+(i+1)%16];
        return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
      }
      for(let i=0;i<pix.data.length;i+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const x=(i>>2)&255,y=i>>10;
        const c=197+(seed>>>26)*.36+grain(x,y)*23;
        pix.data[i]=c;pix.data[i+1]=c;pix.data[i+2]=c;pix.data[i+3]=255;
      }
      g.putImageData(pix,0,0);g.strokeStyle="rgba(80,76,67,.25)";g.lineWidth=1.4;
      g.beginPath();g.moveTo(0,253);g.lineTo(256,253);g.stroke();
      const tx=new T.CanvasTexture(canvas);tx.wrapS=tx.wrapT=T.RepeatWrapping;
      tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;return tx;
    }
    const grit=pavement();
    function ribbon(start,end,half,y,tint,tex){
      const apronRoad=start===552 && end===1240;
      const mat=new T.MeshStandardMaterial({color:tint,map:tex||null,roughness:.88,vertexColors:apronRoad});
      if(tex)ApronWorks.shade(mat,false,true);
      const pos=[],uv=[],index=[],color=[];
      const across=apronRoad?[-1,-.77,-.49,-.28,0,.28,.49,.77,1]:[-1,1];
      for(let s=start,i=0;;i++,s=Math.min(end,s+4)){
        for(let j=0;j<across.length;j++){
          const t=across[j];pos.push(center(s)+t*half,y,-s);uv.push((t+1)*half/6,s/6);
          if(apronRoad){
            const wear=Math.exp(-((Math.abs(t)-.29+.05*Math.sin(s*.057))**2)/.036);
            const value=1.-.27*wear+.021*Math.cos(s*.39+t);
            color.push(value*.95,value*.97,value);
          }
          if(i && j<across.length-1){const a=(i-1)*across.length+j,b=a+across.length;index.push(a,a+1,b,a+1,b+1,b);}
        }
        if(s===end)break;
      }
      const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));if(apronRoad)geo.setAttribute("color",new T.Float32BufferAttribute(color,3));
      geo.setIndex(index);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
    }
    ribbon(548,1242,125,-.15,0xa6a09b,grit);
    ribbon(552,1240,7.45,0,0x555961,grit);
    ribbon(1240,2096,7.45,0,0x777574,grit);
    ribbon(1240,2096,8.6,-.14,0xcfbda5,grit);
    // Flush blue edge lights cast a small halo over the apron asphalt.
    const lens=document.createElement("canvas");lens.width=lens.height=64;
    const lampCtx=lens.getContext("2d"),glow=lampCtx.createRadialGradient(32,32,1,32,32,32);
    glow.addColorStop(0,"rgba(145,239,255,.85)");glow.addColorStop(.22,"rgba(82,191,217,.41)");glow.addColorStop(1,"rgba(60,156,201,0)");
    lampCtx.fillStyle=glow;lampCtx.fillRect(0,0,64,64);
    const glowMap=new T.CanvasTexture(lens);glowMap.colorSpace=T.SRGBColorSpace;
    const lampMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false}),lampGeo=new T.PlaneGeometry(1.55,2.4);
    for(let s=550;s<2088;s+=6){
      const coast=s>=1240;
      for(const side of [-1,1]){
        const edge=side*5.72;
        span(s,s,edge,s+6,edge,.065,.023,coast?cream:amber,.021,"light");
        if(!coast && s%12===10)span(s,s,side*7.8,s+3.2,side*7.8,.15,.026,cream,.004);
        if(coast){
          span(s,s,side*8.04,s+6,side*8.04,.20,.18,0x647c7a,.68);
          span(s,s,side*8.04,s+6,side*8.04,.095,.11,0xb5c4b6,1.02);
          part(s,"box",0x7f928c,side*8.04,.53,0,.18,1.06,.24);
          if(s%24===22)part(s,"box",amber,side*7.92,.77,.1,.09,.15,.22,0,0,0,"light");
        }else if(s%18===10){
          part(s,"tube",navy,side*6.85,.08,0,.22,.16,.22);
          part(s,"round",0x7de9ff,side*6.85,.2,0,.16,.24,.16,0,0,0,"light");
          const halo=new T.Mesh(lampGeo,lampMat);halo.rotation.x=-Math.PI/2;
          halo.position.set(center(s)+side*6.85,.012,-s);block(s).group.add(halo);
        }
      }
      if(s%24===22)span(s,s,0,s+3.2,0,.11,.018,coast?cream:amber,.02);
    }
    function portal(s,title,sub,tint){
      const x=center(s);
      for(const side of [-1,1]){
        part(s,"box",navy,side*7.72,2.95,0,.25,5.9,.43);
        part(s,"box",tint,side*7.72,.85,.05,.42,1.7,.5);
        part(s,"box",cream,side*7.72,.98,.32,.32,.22,.04);
      }
      part(s,"box",navy,0,5.73,0,15.72,.22,.49);
      part(s,"box",tint,0,5.25,0,8.9,1.66,.31);
      fascia(s,x,5.48,-s+.167,8.52,.92,title,"#284d52","#ffefcb");
      fascia(s,x,4.85,-s+.17,8.52,.30,sub,"#284d52","#cee2cf");
      for(let i=-10;i<=10;i++)for(let j=0;j<2;j++)part(s,"box",(i+j)%2?cream:tint,i*.65,.022,j*.44,.65,.03,.44);
    }
    function hangar(s,side,number){
      const off=side*39,w=29,d=23;
      part(s,"box",0x859894,off,4.3,0,w,8.6,d);
      part(s,"box",0x5c7574,off,3.8,d/2+.035,w-3.1,7.5,.13);
      for(let i=-5;i<=5;i++)part(s,"box",0xb2b3a1,off+i*2.32,3.7,d/2+.15,.095,7.2,.13);
      const wall=off-side*(w*.5+.055);
      part(s,"box",0x667d7c,wall,5.58,0,.16,1.6,d-1);
      for(let i=-5;i<=5;i++){
        part(s,"box",0xb5c1b4,wall-side*.1,4.33,i*2.05,.16,8.38,.095);
        part(s,"box",0x809c9e,wall-side*.15,5.58,i*2.05+.54,.08,1.15,.88);
      }
      for(const r of [-1,1])part(s,"box",0xc6c5b1,off+r*7.6,9.3,0,15.5,.45,d+1.4,0,0,-r*.10);
      part(s,"box",amber,off,7.72,d/2+.20,w-2,.28,.12);
      fascia(s,center(s)+off,5.2,-s+d/2+.24,8,2.3,"HANGAR  "+number,"#526761","#fce7ba");
    }
    ApronWorks.build({block,piece,beam,install,shapes,vista,contacts});
    [[777,1,"06"],[1046,-1,"09"],[1173,1,"12"]].forEach(v=>hangar(...v));
    function groundLine(a,b,width,color,y){
      const dx=b[0]-a[0],dz=b[1]-a[1],z=(a[1]+b[1])*.5;
      piece(-z,"box",color,(a[0]+b[0])*.5,y,z,width,.009,Math.hypot(dx,dz)+.02,0,Math.atan2(dx,dz));
    }
    function paintedStand(s,side,tint,dist,yaw,scale){
      aircraft(s,side,tint,dist,yaw,scale);
      const ax=center(s)+dist*side,az=-s;
      const tx=Math.sin(yaw),tz=Math.cos(yaw);
      const mouth=s-38,a=[center(mouth)+side*8.3,-mouth],b=[a[0]+side*11,a[1]-5];
      const end=[ax-7.6*scale*tx,az-7.6*scale*tz],c=[end[0]-tx*13,end[1]-tz*13];
      let previous=a;
      for(let j=1;j<=24;j++){
        const v=j/24,u=1-v;
        const p=[0,1].map(k=>u*u*u*a[k]+3*u*u*v*b[k]+3*u*v*v*c[k]+v*v*v*end[k]);
        groundLine(previous,p,.35,0x736f62,-.135);
        groundLine(previous,p,.17,0xe4bb66,-.123);previous=p;
      }
      for(const offset of [0,2.3,4.6]){
        const x=end[0]-tx*offset,z=end[1]-tz*offset;
        groundLine([x-tz*1.25,z+tx*1.25],[x+tz*1.25,z-tx*1.25],.15,0xe1c587,-.122);
      }
    }
    [[600,1,0xb86749,28,.44,1.35],[724,-1,0x2a7880,30,-.65,1.42],
      [902,1,0xc38448,32,.85,1.55],[1110,-1,0x50879c,30,-.40,1.3]].forEach(v=>paintedStand(...v));
    function rampEquipment(s,side){
      const off=side*15.1;
      part(s,"box",0xaf894c,off,.52,0,2.2,.67,3.9);
      part(s,"box",cream,off,1.12,-.74,1.92,1.07,1.68);
      part(s,"box",0x557679,off,1.42,.12,1.76,.51,.05);
      part(s,"box",cream,off,1.73,-.74,2.06,.13,1.83);
      for(let n=0;n<3;n++){
        const z=5+n*3.4;
        part(s,"box",navy,off,.52,z,1.83,.19,2.7);
        part(s,"box",0x879591,off,.44,z-1.61,.13,.10,.71);
        for(const [dx,dz,height,tint] of [[-.4,-.55,.70,0xaf7656],[.4,-.39,.94,0x688d8c],[0,.62,.68,0xc5a16b]]){
          part(s,"box",tint,off+dx,.63+height*.5,z+dz,.73,height,.89);
          part(s,"box",cream,off+dx,.65+height,z+dz,.09,.035,.90);
        }
      }
      for(const z of [-1.1,1.21,4.23,5.77,7.63,9.17,11.03,12.57])
        for(const j of [-1,1])part(s,"tube",0x394647,off+j*.89,.23,z,.46,.23,.46,0,0,Math.PI/2);
    }
    [[612,1],[745,-1],[882,1],[1066,-1],[1179,-1]].forEach(v=>rampEquipment(...v));
    // Portable amber matrix boards mark the outside of the actual taxiway bends.
    // The boards face approaching drivers. Short guardrail sections give the bend a readable edge.
    const boardCanvas=document.createElement("canvas");boardCanvas.width=256;boardCanvas.height=72;
    const screen=boardCanvas.getContext("2d");
    screen.fillStyle="#172126";screen.fillRect(0,0,256,72);
    for(let y=6;y<68;y+=4)for(let x=6;x<252;x+=4){
      const stripe=(x+Math.abs(y-36)*.72)%70;
      const lit=stripe>40&&stripe<59;
      screen.fillStyle=lit?(x%3?"#ffe19a":"#ffd16e"):"#283538";
      screen.beginPath();screen.arc(x,y,lit?1.82:1.20,0,Math.PI*2);screen.fill();
    }
    const panelMap=new T.CanvasTexture(boardCanvas);panelMap.colorSpace=T.SRGBColorSpace;panelMap.anisotropy=4;
    const panelMat=new T.MeshBasicMaterial({map:panelMap,toneMapped:false,side:T.DoubleSide});
    const panelGeo=new T.PlaneGeometry(2.78,.76);
    for(const apex of [607,760,924,1054,1136]){
      const turn=Math.sign(route.slope(apex+10)-route.slope(apex-10)),outside=-turn;
      for(let j=-2;j<=2;j++){
        const s=apex+j*5.8,edge=outside*7.86;
        span(s,s-2.87,edge,s+2.87,edge,.18,.24,0x4d595d,.48);
        span(s,s-2.87,edge,s+.08,edge,.19,.065,0xebc46b,.62);
        span(s,s+.08,edge,s+2.87,edge,.19,.065,0x343e45,.62);
        part(s,"box",0x454d53,edge,.27,0,.22,.56,.28);
        if(j%2===0){
          const angle=-outside*.68-Math.atan(route.slope(s)),off=edge+outside*.30;
          part(s,"box",0x30393c,off,.68,0,.13,1.36,.15);
          part(s,"box",0x313b3e,off,1.30,0,2.91,.88,.16,0,angle);
          const face=new T.Mesh(panelGeo,panelMat);
          face.position.set(center(s)+off+.087*Math.sin(angle),1.30,-s+.087*Math.cos(angle));
          face.rotation.y=angle;face.scale.x=turn;block(s).group.add(face);
        }
      }
    }
    // Paired runway identifiers and turn-in paint leave an open strip for the player.
    for(const [s,side,tag] of [[588,-1,"A 4"],[712,1,"B 6"],[813,1,"C 8"],[976,-1,"D 2"],[1130,1,"E 9"]]){
      part(s,"box",navy,side*9.65,.48,0,3.02,.92,.32);
      fascia(s,center(s)+side*9.65,.50,-s+.18,2.87,.78,tag,"#efbb55","#333e3f");
      for(let n=0;n<10;n++){
        const a=n*Math.PI/20,b=(n+1)*Math.PI/20;
        span(s,s+Math.sin(a)*11,side*(7.5+11*(1-Math.cos(a))),
          s+Math.sin(b)*11,side*(7.5+11*(1-Math.cos(b))),.16,.021,amber,-.125);
      }
    }
    for(let s=578,i=0;s<1218;s+=52,i++){
      if(s>=route.apronHangar.start && s<=route.apronHangar.end)continue;
      const side=i%2?1:-1;
      part(s,"tube",0x747f78,side*16,5.0,0,.27,10,.27);
      part(s,"box",navy,side*16,10.1,0,3.8,.24,.66);
      for(const j of [-1,1])part(s,"box",0xffe4a1,side*16+j*1.07,9.92,.04,.85,.10,.57,0,0,0,"light");
      for(let i=0;i<4;i++)part(s,"box",cream,side*(13+i*2.4),-.105,-2,1.45,.018,3.4);
    }
    for(const [s,side] of [[608,-1],[773,1],[945,-1],[1102,1]]){
      const x=side*12.6;
      // A low tow tractor, glazed cab and coupled baggage dollies at the stand.
      part(s,"box",navy,x,.39,0,2.24,.52,3.45);
      part(s,"box",cream,x,.88,.61,2.18,.73,2.26);
      part(s,"box",amber,x,1.03,1.77,2.10,.18,.055);
      part(s,"box",0x648389,x,1.51,-.78,1.85,1.12,1.27);
      part(s,"box",cream,x,2.12,-.78,2.12,.13,1.52);
      for(const dir of [-1,1]){
        for(const z of [-1.18,1.12])part(s,"tube",0x374046,x+dir*1.07,.39,z,.78,.24,.78,0,0,Math.PI/2);
        for(const z of [-1.43,-.13])part(s,"box",cream,x+dir*.94,1.55,z,.07,1.05,.082);
        part(s,"round",0xffdeb0,x+dir*.74,.91,1.78,.26,.20,.06,0,0,0,"light");
      }
      for(let n=0;n<2;n++){
        const z=-4.55-3.22*n;
        part(s,"box",navy,x,.24,z+1.75,.13,.12,1.54);
        part(s,"box",0x9b9f91,x,.55,z,1.64,.18,2.47);
        for(const dir of [-1,1])for(const dz of [-.82,.82])
          part(s,"tube",0x3b4647,x+dir*.75,.25,z+dz,.48,.17,.48,0,0,Math.PI/2);
        for(const [dx,dz,w,h,tint] of [[-.32,.35,.70,.79,0x68868a],[.36,.18,.49,.61,0xb77a51],[.1,-.64,.9,.55,0x626a73]]){
          part(s,"box",tint,x+dx,.64+h/2,z+dz,w,h,.50);
          part(s,"box",cream,x+dx,.64+h/2,z+dz+.257,.07,h,.018);
        }
      }
    }
    // Glazed, flared control cab with an exterior gallery and antenna.
    for(const [s,off,k] of [[823,-22,1],[1166,-57,.67]]){
      for(const [shape,color,y,w,h] of [["tube",cream,7.4,4.0,14.8],["tube",teal,11.6,4.14,1.2],
        ["pot",navy,15.45,8.2,2.3],["tube",0x4e797f,17.36,7.9,2.1],["tube",cream,18.59,8.8,.43],
        ["tube",navy,19.0,4.5,.52],["tube",navy,21.25,.16,4.1],["round",amber,23.25,.48,.48]])
        part(s,shape,color,off,y*k,0,w*k,h*k,w*k);
      for(let n=0;n<12;n++){
        const a=n*Math.PI/6;
        part(s,"box",cream,off+Math.sin(a)*3.93*k,17.36*k,Math.cos(a)*3.93*k,.13*k,2.16*k,.14*k);
      }
    }
    // Sea surface: two intersecting wave trains and a broken band of warm glints.
    const seaMat=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:
      "varying vec3 v; void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader:`varying vec3 v;uniform float clock;
        void main(){vec2 p=v.xz;float d=distance(cameraPosition,v);
        float a=sin(p.y*.88+p.x*.12+clock*.85+sin(p.x*.24));
        float b=sin(p.y*1.64-p.x*.32+clock*1.23+sin(p.y*.18));
        float crest=smoothstep(1.23,1.9,a+b)*(1.-smoothstep(40.,175.,d));
        vec3 c=mix(vec3(.14,.38,.43),vec3(.57,.64,.68),clamp(d/174.,0.,1.));
        c+=vec3(.15,.17,.13)*crest;
        c+=vec3(.39,.24,.13)*crest*exp(-abs((p.x-cameraPosition.x)-37.)*.018);
        gl_FragColor=vec4(c,1.);}`});
    const sea=new T.Mesh(new T.PlaneGeometry(1100,1180),seaMat);
    sea.rotation.x=-Math.PI/2;sea.position.set(0,-3.35,-1610);root.add(sea);
    const headland=[];
    function islandVertex(i,upper){
      const a=i*Math.PI/7,r=.49+.06*Math.sin(a*3)+.04*Math.cos(a*5);
      return [Math.cos(a)*r*(upper?.63:1),upper?.18+.11*Math.sin(a*3)-.09*Math.cos(a):-.21,Math.sin(a)*r*(upper?.65:1)];
    }
    for(let i=0;i<14;i++){
      const a=islandVertex(i,false),b=islandVertex(i+1,false),c=islandVertex(i,true),d=islandVertex(i+1,true);
      headland.push(...a,...c,...b,...c,...d,...b,...c,.13,.48,-.11,...d);
    }
    shapes.headland=new T.BufferGeometry();shapes.headland.setAttribute("position",new T.Float32BufferAttribute(headland,3));shapes.headland.computeVertexNormals();
    for(let s=1200,i=0;s<2140;s+=28,i++){
      for(const side of [-1,1]){
        const off=side*(70+18*Math.sin(i*.82+side));
        if(i%4!==1)part(s,"headland",i%2?0x64817d:0x758b81,off,-3.7,0,28+i%4*9,7+i%5*1.4,37,0,i*.47);
      }
      if(s<1485 || s>1768){
        part(s,"canopy",0x998f7c,-11.4,-3.1,0,12,5,36);
        part(s,"canopy",0x81917c,-13.1,-1.85,-2,9,3.4,27);
      }else for(const side of [-1,1])part(s,"box",0x829893,side*6.3,-1.9,0,1.1,3.8,2.4);
    }
    // Navigational buoys give the water a near distance cue off either bridge rail.
    for(const [s,side,dist] of [[1441,-1,19],[1510,1,21],[1589,-1,26],[1670,1,19],[1741,-1,22],[1890,1,26]]){
      const off=side*dist,paint=side>0?coral:teal;
      part(s,"pot",paint,off,-3.10,0,1.68,.80,1.68);
      part(s,"tube",cream,off,-2.68,0,.91,.20,.91);
      for(const dir of [-1,1])beam(s,[center(s)+off+dir*.41,-2.57,-s],[center(s)+off+dir*.15,-1.05,-s],.085,.085,paint);
      part(s,"tube",paint,off,-.99,0,.68,.12,.68);
      part(s,"round",0xffe0a8,off,-.78,0,.24,.35,.24,0,0,0,"light");
    }
    for(const s of [1516,1620,1724]){
      for(const side of [-1,1]){
        const x=center(s)+side*8.36,z=-s;
        beam(s,[x,.2,z],[center(s)+side*6.3,17,z],.72,.96,cream);
        part(s,"box",coral,side*8.36,.58,0,1.08,1.16,1.4);
        for(const dir of [-1,1])for(let j=1;j<=4;j++){
          const anchor=s+dir*(j*7.2+3);
          beam(s,[center(s)+side*(6.4+j*.07),16.7-j*.68,z],
            [center(anchor)+side*8.04,1.12,-anchor],.06,.06,0xd9c4a4);
        }
      }
      part(s,"box",cream,0,16.88,0,13.25,.58,1.06);
    }
    for(const s of route.bridgeJoints.filter(v=>v>1240))
      part(s,"box",0xa9b3aa,0,.021,0,14.9,.03,.10);
    for(const [s,side,off,shade] of [[1326,1,28,cream],[1458,-1,44,coral],[1580,1,34,cream],[1790,-1,41,teal],[1908,1,31,cream]]){
      const x=side*off;
      part(s,"canopy",navy,x,-3.05,0,2.3,.95,5.8);
      part(s,"box",cream,x,-2.85,0,1.72,.25,4.18);
      part(s,"tube",navy,x,.28,0,.075,6.1,.075);
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute([0,0,0,0,5.8,0,2.18,.45,-.83],3));
      g.computeVertexNormals();const sail=new T.Mesh(g,new T.MeshStandardMaterial({color:shade,side:T.DoubleSide}));
      sail.position.set(center(s)+x,-2.69,-s);block(s).group.add(sail);
    }
    shapes.lanternBase=new T.CylinderGeometry(.465,.50,1,28);
    function lighthouse(s,off,k){
      part(s,"canopy",0x8d9987,off,-2.56,0,19*k,5.7*k,19*k);
      for(let i=0;i<5;i++){
        const d=(4.6-i*.32)*k;
        part(s,"lanternBase",i%2?coral:cream,off,(1.7+2.42*i)*k,0,d,2.48*k,d);
      }
      for(const [shape,color,y,w,h] of [["tube",navy,12.77,4.25,.30],["tube",0xf2cb7c,13.7,2.32,1.7],
        ["tube",navy,14.66,3.36,.24],["pot",coral,15.0,2.8,.48],["tube",navy,15.79,.12,1.38]]){
        part(s,shape,color,off,y*k,0,w*k,h*k,w*k);
      }
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        part(s,"box",navy,off+Math.sin(a)*1.16*k,13.70*k,Math.cos(a)*1.16*k,.105*k,1.79*k,.105*k);
      }
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
        const p=[center(s)+off+Math.sin(a)*1.96*k,13.35*k,-s+Math.cos(a)*1.96*k];
        const q=[center(s)+off+Math.sin(b)*1.96*k,13.35*k,-s+Math.cos(b)*1.96*k];
        beam(s,p,q,.065*k,.065*k,navy);
        part(s,"tube",navy,off+Math.sin(a)*1.96*k,13.0*k,Math.cos(a)*1.96*k,.07*k,.70*k,.07*k);
      }
      for(const y of [3.7,8.5])part(s,"box",navy,off,y*k,1.87*k,.52*k,.8*k,.19*k);
    }
    lighthouse(2019,18,1.32);
    for(let s=1823,i=0;s<2058;s+=48,i++){
      const off=-15-i%2*3;
      part(s,"box",i%2?0x9bada1:0xc2af90,off,1.65,0,6.1,3.3,8.1);
      for(const side of [-1,1])part(s,"box",i%2?0x8f604c:0x617d7e,off+side*1.6,3.89,0,3.62,.24,8.8,0,0,-side*.29);
      part(s,"box",navy,off+2.0,1.2,4.09,.95,2.4,.06);
      part(s,"box",0x667f7c,off-.76,1.76,4.09,1.9,1.12,.06);
      part(s,"box",0x8a7765,off,-.23,0,9.6,.44,13.5);
      for(const j of [-1,1])for(const d of [-5,0,5])part(s,"tube",0x725f52,off+j*4.2,-1.91,d,.46,3.42,.46);
      part(s,"box",cream,off-.76,1.76,4.145,.09,1.10,.09);
      part(s,"box",cream,off-.76,1.75,4.147,1.9,.08,.09);
      for(let i=0;i<5;i++)part(s,"box",0x9c7354,off+5.0+i*.70,-.11,-2,.69,.19,1.53);
      for(const j of [-1,1])part(s,"tube",navy,off+j*4.05,.22,5.55,.34,.44,.34);
    }
    portal(1240,"海湾公路   /   COAST ROAD","P3     •     LIGHTHOUSE PIER",teal);
    portal(2040,"灯塔码头   /   PIER 03","FINISH     •     END OF THE COAST ROAD",coral);
    for(const [s,label] of [[810,"TOWER"],[1034,"WEST APRON"],[1334,"BAY 01"],[1470,"BAY BRIDGE"],[1790,"LIGHTHOUSE"]]){
      part(s,"box",navy,7.93,1.05,0,.19,2.1,.18);
      fascia(s,center(s)+7.93,1.78,-s+.1,3.15,.77,label,s<1240?"#494940":"#315958","#ffedc0");
    }
    const career=buildCareerScenery({root,route,block,part,span,beam,fascia,shapes,ribbon,grit});
    return {update(s,time,course){sea.visible=s>1010 && s<2240;seaMat.uniforms.clock.value=time;career.update(s,time,course);}};
  };
})();
