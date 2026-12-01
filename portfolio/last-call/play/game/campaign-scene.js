/* Three rally destinations, plus the timed stages' visible line markers. */
(function(){
  "use strict";
  window.buildCareerScenery=function({root,route,block,part,span,beam,fascia,shapes,ribbon,grit}){
    const T=THREE,stages=LastCall.stages,center=s=>route.center(s);
    const cream=0xe4debe,ink=0x344957,orange=0xd48c52,steel=0x667884;
    const pine=0x375d59,reed=0x8f9c68;
    shapes.pine=new T.ConeGeometry(.5,1,8);
    shapes.granite=new T.DodecahedronGeometry(.50,0);
    function crossbeam(s,x1,y1,z1,x2,y2,z2,width,color){
      beam(s,[center(s)+x1,y1,-s+z1],[center(s)+x2,y2,-s+z2],width,width,color);
    }
    // A tapered blade points up in its local frame, ready to rotate about the hub.
    const bladeShape=new T.Shape();
    bladeShape.moveTo(-.20,.28);bladeShape.lineTo(-.52,2.4);bladeShape.lineTo(-.20,6.6);
    bladeShape.lineTo(.37,10.5);bladeShape.lineTo(.58,10.6);bladeShape.lineTo(.47,5.4);
    bladeShape.lineTo(.34,1.6);bladeShape.lineTo(.20,.28);bladeShape.closePath();
    const bladeGeo=new T.ExtrudeGeometry(bladeShape,{depth:.13,bevelEnabled:false});
    const bladeMat=new T.MeshStandardMaterial({color:0xf0eddb,roughness:.56});
    const hubGeo=new T.SphereGeometry(.68,12,9),rotors=[];
    const flagScenes=[];
    const postGeo=new T.BoxGeometry(1,1,1);
    const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.5});
    const postMat=mat(0x244955),frameMat=mat(0xf4e6b4);
    const lit=new T.MeshBasicMaterial({color:0x73ffe2}),finishMat=new T.MeshBasicMaterial({color:0xffce84});
    function markBox(group,m,x,y,z,w,h,d,rz=0){
      const mesh=new T.Mesh(postGeo,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=rz;group.add(mesh);
    }
    function banner(label,finish){
      const c=document.createElement("canvas");c.width=512;c.height=96;const g=c.getContext("2d");
      g.fillStyle=finish?"#493b38":"#194947";g.fillRect(0,0,512,96);
      g.fillStyle=finish?"#ffdda2":"#9affdc";g.fillRect(0,0,512,5);g.textAlign="center";
      g.font="bold 58px Arial, Microsoft YaHei";g.fillText(label,256,70);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
    }
    const finishFace=banner("FINISH  /  终点",true),gateFaces=[];
    function marker(stage,s,offset,width,index,finish=false){
      const g=new T.Group();g.position.set(center(s)+offset,0,-s);
      const h=finish?4.65:2.8,light=finish?finishMat:lit;
      for(const side of [-1,1]){
        const x=side*width/2;
        markBox(g,postMat,x,h/2,0,.14,h,.18);
        markBox(g,light,x,h*.63,.106,.086,h*.66,.025);
        markBox(g,frameMat,x,.14,0,.34,.28,.38);
        if(!finish)markBox(g,light,x-side*.21,2.53,.05,.53,.14,.13,side*.36);
      }
      markBox(g,light,0,.034,0,width,.026,.16);
      if(finish){
        markBox(g,postMat,0,h,0,width+.12,.13,.23);
      }else{
        // Direction chevrons repeat before the posts so a near gate remains legible.
        for(const dz of [3.4,6.2])for(const side of [-1,1]){
          const dash=new T.Mesh(postGeo,lit);dash.position.set(side*.31,.026,dz);
          dash.scale.set(.09,.024,.86);dash.rotation.y=side*.79;g.add(dash);
        }
      }
      if(!finish && !gateFaces[index])gateFaces[index]=banner("GATE   "+String(index+1).padStart(2,"0"),false);
      const face=new T.Mesh(new T.PlaneGeometry(finish?5:2.05,finish?.74:.36),finish?finishFace:gateFaces[index]);
      face.position.set(finish?0:-width/2,h+.12,.13);g.add(face);
      root.add(g);g.visible=false;flagScenes.push({g,stage,s});
    }
    stages.forEach(stage=>{
      stage.gates.forEach(([s,x],i)=>marker(stage,s,x,stage.width,i));
      if(stage.end!==2040)marker(stage,stage.end,0,13.4,0,true);
    });
    function roadside(stage,base,shoulder,paint){
      const lo=stage.start-24,hi=stage.end+56;
      ribbon(lo,hi,116,-.50,base,grit);ribbon(lo,hi,8.7,-.10,shoulder,grit);
      ribbon(lo,hi,7.05,0,stage.theme==="cargo"?0x545e6d:stage.theme==="wind"?0x898e80:0x667080,grit);
      for(let s=lo;s<hi;s+=7){
        for(const side of [-1,1]){
          span(s,s,side*5.72,Math.min(hi,s+7),side*5.72,.085,.022,paint,.018,"light");
          if((s-lo)%21===0){
            part(s,"box",stage.theme==="cargo"?orange:cream,side*7.38,.38,0,.13,.76,.15);
            part(s,"box",paint,side*7.38,.59,.09,.14,.13,.04,0,0,0,"light");
          }
        }
        if((s-lo)%21===0)span(s,s,0,s+3.5,0,.10,.016,paint,.018);
      }
    }
    // The night sorting yard. Corrugated boxes sit beneath braced travelling cranes.
    const cargo=stages[3];roadside(cargo,0x677782,0x81827f,0xf3c079);
    function container(s,x,z,y,color){
      part(s,"box",color,x,y+1.44,z,4.8,2.87,10.3);
      // Hinged double doors, name plate, rubber centre seal and corner castings.
      part(s,"box",0x35434c,x,y+1.40,z+5.16,.075,2.73,.045);
      part(s,"box",cream,x-1.42,y+1.91,z+5.20,.63,.36,.045);
      for(let i=-4;i<=4;i++){
        for(const side of [-1,1])part(s,"box",color,x+side*2.43,y+1.45,z+i*1.06,.13,2.53,.12);
      }
      for(const side of [-1,1]){
        part(s,"box",steel,x+side*1.02,y+1.41,z+5.22,.075,2.45,.095);
        part(s,"box",cream,x+side*1.98,y+2.64,z+5.18,.33,.13,.08);
        part(s,"box",steel,x+side*.82,y+1.08,z+5.28,.48,.075,.08);
        for(const h of [.26,1.48,2.55])part(s,"box",ink,x+side*2.23,y+h,z+5.17,.26,.15,.085);
      }
    }
    const boxTints=[0x975843,0x47726e,0xab7947,0x586c83,0x88979a];
    for(let s=2294,i=0;s<2990;s+=24,i++){
      for(const side of [-1,1]){
        const off=side*(13.7+(i%5)*1.1);
        if((i+(side>0?1:0))%4!==0)container(s,off,0,-.49,boxTints[(i+(side>0?2:0))%5]);
        container(s,off+side*6.3,3,-.49,boxTints[(i+1)%5]);
        if(i%3!==1)container(s,off+side*6.3,3,2.38,boxTints[(i+4)%5]);
      }
    }
    const poolCanvas=document.createElement("canvas");poolCanvas.width=poolCanvas.height=96;
    const pg=poolCanvas.getContext("2d"),gradient=pg.createRadialGradient(48,48,1,48,48,48);
    gradient.addColorStop(0,"rgba(255,219,151,.54)");gradient.addColorStop(.44,"rgba(255,202,116,.27)");
    gradient.addColorStop(1,"rgba(255,200,114,0)");pg.fillStyle=gradient;pg.fillRect(0,0,96,96);
    const spill=new T.MeshBasicMaterial({map:new T.CanvasTexture(poolCanvas),transparent:true,depthWrite:false});
    const poolGeo=new T.PlaneGeometry(1,1);
    for(const s of [2374,2520,2665,2830,2925]){
      for(const side of [-1,1]){
        const x=12.5*side;
        for(const z of [-3.9,3.9]){
          crossbeam(s,x*1.15,0,z,x,11.7,z*.55,.48,orange);
          part(s,"box",ink,x*1.15,.13,z,1.3,.32,1.55);
        }
        crossbeam(s,x*.97,11.65,-2.3,x*.97,11.65,2.3,.40,orange);
      }
      for(const z of [-2.2,2.2]){
        part(s,"box",orange,0,12.25,z,26.4,.46,.43);
        part(s,"box",orange,0,10.79,z,26.4,.32,.36);
        for(let n=-6;n<6;n++)crossbeam(s,n*2.13,10.84,z,(n+1)*2.13,12.16,z,.16,cream);
      }
      part(s,"box",steel,8.7,9.78,1,2.35,1.89,2.48);
      part(s,"box",0x8dbcc4,8.7,10.07,2.26,2.04,.75,.065,0,0,0,"light");
      for(const off of [-7,0,7]){
        part(s,"box",0xffdea1,off,10.49,2,1.7,.10,.58,0,0,0,"light");
        const pool=new T.Mesh(poolGeo,spill);pool.rotation.x=-Math.PI/2;pool.scale.set(8.4,13.8,1);
        pool.position.set(center(s)+off,.014,-s+2);block(s).group.add(pool);
      }
      fascia(s,center(s)-9.1,11.42,-s+2.47,3,.79,"NIGHT  /  04","#575647","#fce6ae");
    }
    function station(s,x,label){
      part(s,"box",0xa2aaa0,x,2.41,0,12.9,4.92,9.5);
      part(s,"box",0x4b6769,x,4.93,0,13.55,.31,10.2);
      for(const dx of [-3.8,1.0]){
        part(s,"box",ink,x+dx,1.72,4.8,3.4,3.48,.16);
        for(let i=0;i<5;i++)part(s,"box",steel,x+dx,.58+i*.52,4.92,3.14,.12,.07);
      }
      for(const dx of [-4,0,4])part(s,"box",0xf3d7a0,x+dx,4.45,4.86,.72,.12,.18,0,0,0,"light");
      fascia(s,center(s)+x,3.92,-s+4.89,6.8,.70,label,"#355155","#f6e1b2");
    }
    station(2922,-17,"04  /  FREIGHT");station(3938,18,"TIDAL  /  PUMP");
    // Pale tidal flats, reed beds and rotors all share the paused race clock.
    const wind=stages[4];roadside(wind,0x85a59c,0xb8b090,0xf1ddad);
    const tide=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock:{value:0}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
      fragmentShader:`varying vec3 wp;uniform float clock;void main(){
        vec2 p=wp.xz;float d=distance(wp,cameraPosition);
        float ripple=sin(p.y*1.6+p.x*.52+clock*.91+1.7*sin(p.x*.43))+sin(p.y*2.7-p.x*.91+clock*1.4);
        float shimmer=smoothstep(1.45,1.95,ripple)*(1.-smoothstep(25.,105.,d));
        vec3 water=mix(vec3(.36,.55,.56),vec3(.72,.78,.70),smoothstep(5.,135.,d));
        gl_FragColor=vec4(water+vec3(.27,.23,.15)*shimmer,1.);}`});
    for(const side of [-1,1]){
      const positions=[],indices=[];
      for(let s=3176,i=0;s<=4004;s+=6,i++){
        const edge=15+3.1*Math.sin(s*.045+side)+1.7*Math.sin(s*.091);
        const outer=47+6*Math.cos(s*.025-side);
        positions.push(center(s)+side*edge,-.43,-s,center(s)+side*outer,-.43,-s);
        if(i){const k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
      root.add(new T.Mesh(geo,tide));
    }
    for(let s=3181,i=0;s<4000;s+=15,i++){
      for(const side of [-1,1]){
        const dist=side*(13.2+3*Math.sin(i*1.4+side));
        part(s,"canopy",i%2?0x839568:0x94a177,dist,-.59,0,6.5,1.18,12);
        for(let j=0;j<9;j++){
          const x=dist+side*Math.sin(i*6.7+j)*2.2,z=j*.75-2.8;
          const tilt=Math.sin(j+1)*.23;
          part(s,"tube",j%2?reed:0xa9a46c,x,.37,z,.055,.92+(j%3)*.15,.055,0,0,tilt);
          part(s,"round",0xa28c60,x-.50*Math.sin(tilt),.86+(j%3)*.07,z,.088,.27,.09,0,0,tilt);
          part(s,"pine",reed,x+.11,.20,z,.11,.78,.21,.11,0,-.29);
        }
        if((i+side)%3===0){
          for(let j=0;j<6;j++){
            const off=side*(21+j*1.36+Math.sin(i*.6)*3);
            part(s,"round",j%2?0xb2c5b5:0xa4bcb0,off,-.47,i%6-j*.7,2.65,.05,.21,0,j*.14);
          }
        }
      }
    }
    for(const s of [3338,3500,3669,3805]){
      for(let j=0;j<4;j++){
        const x=17+j*1.7,y=3.2+Math.sin(j)*.65,z=j*1.1;
        for(const side of [-1,1]){
          crossbeam(s,x,y,z,x+side*.31,y+.14,z+.11,.065,cream);
          crossbeam(s,x+side*.31,y+.14,z+.11,x+side*.72,y+.025,z+.22,.043,cream);
        }
      }
    }
    for(let s=3208,i=0;s<3990;s+=64,i++){
      const side=i%2?1:-1,x=center(s)+side*(20+(i%3)*5),h=18+i%3*1.8;
      part(s,"tube",cream,x-center(s),h*.5,0,1.1,h,1.1);
      part(s,"box",cream,x-center(s),h,.58,2.1,1.55,3.1);
      const g=new T.Group();g.position.set(x,h,-s+2.1);g.rotation.y=side*.22;
      for(let n=0;n<3;n++){
        const blade=new T.Mesh(bladeGeo,bladeMat);blade.rotation.z=n*Math.PI*2/3;g.add(blade);
      }
      g.add(new T.Mesh(hubGeo,bladeMat));block(s).group.add(g);rotors.push({g,phase:i*1.71,s});
    }
    // Faceted ridgelines with independent silhouettes, plus spruce near the turns.
    const summit=stages[5];roadside(summit,0x4d615f,0x798481,0xc6e4db);
    function ridge(side,distance,baseHeight,color,seed){
      const vertices=[],indices=[];
      for(let s=4080,i=0;s<=5296;s+=16,i++){
        const x=center(s)+side*distance,z=-s;
        const height=baseHeight*(.92+.30*Math.sin(s*.011+seed)+.19*Math.sin(s*.037+seed)+.13*Math.cos(s*.063));
        vertices.push(x-side*23,-.6,z,x-side*6,height*.51,z+1.7,x+side*4,height,z);
        if(i){const k=3*i-3;indices.push(k,k+1,k+3,k+1,k+4,k+3,k+1,k+2,k+4,k+2,k+5,k+4);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);geo.computeVertexNormals();root.add(new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide,flatShading:true})));
    }
    for(const side of [-1,1]){ridge(side,91,12,0x53647d,side*5);ridge(side,58,6,0x455e68,side*3);}
    // Uneven hanging boughs, with gaps between tiers to break the silhouette.
    const needles=[];
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
      const skirt=(n,angle)=>{
        const radius=n%2?.29:.48+.035*Math.sin(n*2.7);
        return [Math.cos(angle)*radius,n%2?-.24:-.47+.06*Math.cos(n*1.4),Math.sin(angle)*radius];
      };
      needles.push(0,.49,0,...skirt(i+1,b),...skirt(i,a));
    }
    shapes.boughs=new T.BufferGeometry();shapes.boughs.setAttribute("position",new T.Float32BufferAttribute(needles,3));shapes.boughs.computeVertexNormals();
    for(let s=4188,i=0;s<5152;s+=11,i++){
      for(const side of [-1,1]){
        const x=side*(12+(i*17%21)),h=3.7+(i*13%11)*.43;
        part(s,"box",0x615a50,x,.64,0,.31,1.8,.31);
        for(let n=0;n<5;n++){
          const width=h*(.65-.103*n);
          part(s,"boughs",n>2?0x4a6869:pine,x,1+h*(.19+n*.16),0,width,h*(.60-.058*n),width,0,i*.91+n*.72);
        }
        if(i%3===1)part(s,"granite",0x80867e,side*9.5,.12,2,1.6,.99,1.1,0,i*.32);
        if((i+side)%3!==0){
          const off=x+side*(2.3+2*Math.cos(i*.61)),z=2.8*Math.sin(i*1.14);
          for(let n=0;n<3;n++)part(s,"boughs",0x375952,off,.7+h*(n*.15+.16),z,h*(.39-.09*n),h*(.43-.06*n),h*(.39-.09*n),0,i+n*.51);
          for(let k=0;k<3;k++)part(s,"granite",k===0?0x677b77:0x5b716d,side*(10+k*1.8),-.33,3.9*Math.sin(i+k),2.4-k*.33,1.1+k*.32,2.65,0,i*.41+k);
        }
      }
    }
    function dome(s,x,scale){
      part(s,"tube",0xa6acb0,x,1.53*scale,0,10.2*scale,3.06*scale,10.2*scale);
      part(s,"round",0xb4c5cb,x,3.12*scale,0,10.6*scale,8.6*scale,10.6*scale,0,0,0,"alloy");
      part(s,"tube",ink,x,3.07*scale,0,10.8*scale,.31*scale,10.8*scale);
      part(s,"tube",steel,x,.26*scale,0,10.65*scale,.49*scale,10.65*scale);
      for(let j=-3;j<=3;j++){
        const angle=j*.35;
        const px=x+Math.sin(angle)*5.14*scale,pz=Math.cos(angle)*5.14*scale;
        if(j)part(s,"box",0x557381,px,1.65*scale,pz,.80*scale,.90*scale,.13*scale,0,angle);
      }
      for(let n=0;n<8;n++){
        const a=n*Math.PI/16,b=(n+1)*Math.PI/16;
        crossbeam(s,x+.35*scale,(3.12+4.34*Math.sin(a))*scale,5.31*Math.cos(a)*scale,
          x+.35*scale,(3.12+4.34*Math.sin(b))*scale,5.31*Math.cos(b)*scale,.35*scale,ink);
      }
      part(s,"box",0xf3dba5,x,1.45*scale,5.15*scale,1.27*scale,2.3*scale,.075,0,0,0,"light");
    }
    dome(4908,-20,.9);dome(5039,20,1.65);dome(5081,-18,1.23);
    station(5067,20,"STAR RIDGE  /  06");
    for(const [s,label] of [[2325,"C04 • TRANSFER"],[2582,"NIGHT FREIGHT"],[3226,"TIDAL MARSH"],[3742,"WIND STATION"],[4232,"STAR RIDGE"],[4935,"OBSERVATORY"]]){
      part(s,"box",ink,8.7,1.03,0,.17,2.06,.19);
      fascia(s,center(s)+8.7,1.89,-s+.14,4.05,.88,label,"#344e55","#f3dab0");
    }
    return {update(s,time,course){
      tide.uniforms.clock.value=time;
      for(const f of flagScenes)f.g.visible=f.stage===course && f.s>=s-10 && f.s<s+148;
      if(course===wind)for(const rotor of rotors)if(Math.abs(rotor.s-s)<195)rotor.g.rotation.z=rotor.phase+time*.49;
    }};
  };
})();
