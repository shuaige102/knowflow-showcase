/* Machined hardware is modelled in the wheel's local frame. +X faces the kerb.
   A wheel's radius and mounting face come from its own tyre, on both renderers. */
(function(){
  "use strict";
  const wheelDesign={
    ONE:["split",5,0x59616a,0x90989d], FXX:["blade",5,0x383a40,0x73767e], WR:["touring",15,0x3e4146,0x98999a],
    A7:["rally",5,0x718896,0xa0b3ba], T2:["rally",8,0xc3c8c3,0x8d999d], P3:["split",5,0x839299,0xd6d7c7],
    C4:["rally",6,0x5f7479,0xb5c1bc], S8:["rally",10,0x957844,0xb9a170], L9:["blade",8,0x464e55,0x93999a],
    M6:["classic",5,0x65737a,0xd4d6cc], G12:["touring",12,0x5f6665,0xbabcb0], R5:["rally",6,0x586469,0xc0ae8a],
    B4:["classic",6,0x495e69,0x95a8ac], K1:["split",6,0x605a71,0xb0a7bd], F0:["blade",9,0x47535b,0x687981],
    D8:["classic",6,0x777e78,0xd2ceaf], E6:["aero",6,0x526776,0xaec0c6]
  };
  const turn=Math.PI*2;
  function geometryOnAxle(T,shape,depth,bevel){
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel*.64,bevelSize:bevel,
      curveSegments:4,bevelSegments:1,steps:1});
    return g.applyMatrix4(new T.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
  }
  function forging(T,p,id,r,x){
    const [style,count,finish,edge]=wheelDesign[id], scale=new T.Vector3(r,r,r);
    function axial(kind,color,section){
      const g=new T.LatheGeometry(section.map(([rad,off])=>new T.Vector2(rad*r,x+off*r)),48);
      p.add(g,kind,color,[0,0,0],undefined,[0,0,-Math.PI/2]);
    }
    // Hollow barrel, raised bead seat and turned inner lip.
    axial("alloy",0x394046,[[1,-.88],[.96,-.88],[.93,-.02],[.965,.008],[1,-.015],[1,-.88]]);
    axial("alloy",edge,[[.94,-.02],[.96,.027],[.990,.034],[1.008,.005],[.992,-.024]]);
    const disc=new T.Shape(Array.from({length:64},(_,i)=>new T.Vector2(.765*Math.cos(i*turn/64),.765*Math.sin(i*turn/64))));
    const center=new T.Path();center.absarc(0,0,.273,0,turn,true);disc.holes.push(center);
    for(let i=0;i<18;i++)for(let j=0;j<2;j++){
      const a=i*turn/18+j*.11,d=.58+j*.094,hole=new T.Path();
      hole.absarc(d*Math.cos(a),d*Math.sin(a),.025,0,turn,true);disc.holes.push(hole);
    }
    p.add(geometryOnAxle(T,disc,.045,0),"alloy",0x7e8181,[x-.25*r,0,0],scale);
    axial("alloy",0x414449,[[.22,-.26],[.31,-.26],[.35,-.216],[.34,-.191],[.22,-.191]]);
    // Outline in radial / tangential coordinates; the split spokes have daylight
    // all the way through the fork. The bow meets the barrel in a shallow dish.
    const shapes={
      split:[[.17,-.10],[.48,-.092],[.94,-.21],[.963,-.14],[.58,-.005],[.954,.104],[.94,.18],[.46,.069],[.17,.073]],
      blade:[[.18,-.10],[.53,-.12],[.96,-.23],[.965,-.145],[.63,-.04],[.97,.02],[.96,.082],[.44,.025],[.18,.085]],
      touring:[[.20,-.052],[.53,-.055],[.95,-.095],[.968,-.025],[.61,.028],[.21,.059]],
      classic:[[.19,-.17],[.47,-.13],[.86,-.112],[.98,-.17],[.99,.13],[.85,.09],[.47,.10],[.19,.16]],
      rally:[[.19,-.113],[.53,-.089],[.93,-.092],[.978,-.055],[.964,.067],[.49,.085],[.19,.124]],
      aero:[[.17,-.13],[.61,-.22],[.96,-.30],[.97,.06],[.79,.145],[.50,.025],[.17,.12]]
    };
    const outline=new T.Shape(shapes[style].map(([rad,tan])=>new T.Vector2(rad,tan)));
    const spoke=geometryOnAxle(T,outline,.047,.016),a=spoke.attributes.position;
    for(let k=0;k<a.count;k++)a.setX(k,a.getX(k)+.14*(Math.hypot(a.getY(k),a.getZ(k))-.9));
    spoke.computeVertexNormals();
    for(let i=0;i<count;i++)p.add(spoke,"alloy",finish,[x-.027*r,0,0],scale,[i*turn/count,0,0]);
    axial("alloy",edge,[[.13,-.14],[.241,-.14],[.25,-.073],[.21,-.05],[.13,-.05]]);
    const nut=new T.CylinderGeometry(1,1,1,id==="ONE"||id==="FXX"||id==="F0"?6:24);
    p.add(nut,"alloy",id==="FXX"?0x9c7652:0x67747b,[x-.075*r,0,0],new T.Vector3(.145*r,.10*r,.145*r),[0,0,-Math.PI/2]);
    if(!["ONE","FXX","F0","L9"].includes(id)){
      const lug=new T.CylinderGeometry(1,1,1,6);
      for(let i=0;i<5;i++)p.add(lug,"chrome",0xb1b4b2,
        [x-.037*r,.179*r*Math.cos(i*turn/5),.179*r*Math.sin(i*turn/5)],new T.Vector3(.027*r,.045*r,.027*r),[0,0,-Math.PI/2]);
    }
  }
  function caliper(T,p,id,r,x){
    const tint=id==="FXX"||id==="D8"?0x9b3028:id==="ONE"||id==="S8"?0x9b8049:id==="WR"?0x41464d:0x626f72;
    const shell=new T.Shape([[-.22,.56],[-.12,.49],[.17,.51],[.26,.62],[.22,.78],[-.14,.81],[-.25,.73]]
      .map(v=>new T.Vector2(...v)));
    p.add(geometryOnAxle(T,shell,.13,.021),"enamel",tint,[x-.24*r,0,0],new T.Vector3(r,r,r));
  }

  // Smoothly carve the photographic shell at actual apertures. The lens
  // projection keeps its original rest coordinates as the metal moves inwards.
  function recess(T,id,part){
    if(part.recessed)return part.recessed;
    const v=part.pos.slice(),mask=new Uint8Array(v.length/3);
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    function pocket(x,y,cx,cy,rx,ry){
      const edge=Math.max(Math.abs((x-cx)/rx),Math.abs((y-cy)/ry));
      return smooth((1-edge)/.25);
    }
    for(let i=0;i<v.length;i+=3){
      const x=Math.abs(v[i]),y=v[i+1],z=v[i+2];
      if(Math.abs(z)<1.25)continue;
      let cut=0;
      if(id==="WR")cut=z<0?.055*pocket(x,y,0,.464,.325,.156):.038*pocket(x,y,.475,.218,.084,.035);
      if(id==="ONE")cut=z<0?.047*pocket(x,y,.455,.211,.18,.075):
        .055*pocket(x,y,.335,.163,.19,.096)+.038*pocket(x,y,0,.224,.10,.082);
      if(id==="FXX")cut=z<0?.055*pocket(x,y,.236,.238,.172,.09):.077*pocket(x,y,.325,.182,.215,.102);
      if(cut>0){v[i+2]-=Math.sign(z)*cut;mask[i/3]=1;}
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(v,3));g.setIndex(new T.BufferAttribute(part.idx,1));
    g.computeVertexNormals();
    const normals=part.nor.slice(),computed=g.attributes.normal.array;
    for(let i=0;i<mask.length;i++)if(mask[i])normals.set(computed.subarray(i*3,i*3+3),i*3);
    let index=part.idx;
    if(id==="FXX"){
      // The source silhouette joins the wing slots at grazing angles. Rebuild
      // the two elements and their supports with real daylight between them.
      const keep=[];
      for(let i=0;i<index.length;i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
        const x=Math.abs((v[a]+v[b]+v[c])/3),y=(v[a+1]+v[b+1]+v[c+1])/3,z=(v[a+2]+v[b+2]+v[c+2])/3;
        if(z>1.34-.15*Math.min(1,x/.62)**2 && y>.683-.038*Math.min(1,x/.62)**2)continue;
        keep.push(index[i],index[i+1],index[i+2]);
      }
      index=new part.idx.constructor(keep);
    }
    part.recessed={pos:v,nor:normals,index};return part.recessed;
  }
  function bumperDepth(part){
    if(part.depthAt)return part.depthAt;
    const cols=48,rows=54,step=.020,front=new Float32Array(cols*rows),rear=new Float32Array(cols*rows);
    for(let i=0;i<part.pos.length;i+=3){
      const [x,y,z]=part.pos.subarray(i,i+3);if(Math.abs(z)<1.25)continue;
      const col=Math.round(Math.abs(x)/step),row=Math.round(y/step);
      if(col>=cols || row<0 || row>=rows)continue;
      const n=col+row*cols;if(z<0)front[n]=Math.min(front[n],z);else rear[n]=Math.max(rear[n],z);
    }
    part.depthAt=(x,y,end)=>{
      const values=end<0?front:rear,gx=Math.abs(x)/step,gy=y/step;let sum=0,total=0;
      for(let i=Math.floor(gx)-1;i<=Math.ceil(gx)+1;i++)for(let j=Math.floor(gy)-1;j<=Math.ceil(gy)+1;j++){
        const z=values[i+j*cols];if(i<0||j<0||!z)continue;
        const w=1/(.12+(gx-i)**2+(gy-j)**2);sum+=w*z;total+=w;
      }
      return total?sum/total:end*1.55;
    };
    return part.depthAt;
  }
  function collectorTrim(T,p,id,part){
    const dark=0x272d33, steel=0x889097,carbon=0x3b4148;
    const depth=bumperDepth(part);
    function vane(points,thick){
      const shape=new T.Shape(points.map(([y,z])=>new T.Vector2(y,z)));
      return geometryOnAxle(T,shape,thick,.003);
    }
    function port(x,y,z,rx,ry){
      const ring=new T.LatheGeometry([[.70,-.049],[.77,-.013],[.85,.003],[.99,.005],[1,-.014],[.97,-.072]]
        .map(([radius,depth])=>new T.Vector2(radius,depth)),36);
      ring.rotateX(Math.PI/2);p.add(ring,"alloy",steel,[x,y,z],new T.Vector3(rx,ry,1));
      const bore=new T.CircleGeometry(1,36);p.add(bore,"rubber",0x111419,[x,y,z-.014],new T.Vector3(rx*.81,ry*.81,1));
    }
    if(id==="WR"){
      for(let i=-12;i<=12;i++){
        const x=i*.0238, inset=.061*(x/.30)**2, front=-1.804+inset;
        const shape=vane([[.331,front+.02],[.343,front-.009],[.575,front+.013],[.591,front+.033],[.571,front+.044],[.34,front+.041]],.0075);
        p.add(shape,"alloy",i%2?0x74777b:0x656b71,[x-.0038,0,0]);
      }
      for(const side of [-1,1]){
        const x=side*.475,y=.218,z=depth(x,y,1);
        const yaw=Math.atan2(depth(x-.04,y,1)-depth(x+.04,y,1),.08),rot=[0,yaw,0];
        const outer=new T.Shape([[-.073,-.024],[.061,-.024],[.077,-.010],[.077,.017],[.066,.026],[-.061,.026],[-.076,.012],[-.076,-.014]].map(a=>new T.Vector2(...a)));
        const hole=new T.Path();hole.moveTo(-.060,-.014);hole.lineTo(-.060,.015);hole.lineTo(.062,.015);hole.lineTo(.062,-.014);hole.closePath();outer.holes.push(hole);
        const g=new T.ExtrudeGeometry(outer,{depth:.055,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:1});
        p.add(g,"alloy",0x5c6266,[x-.049*Math.sin(yaw),y,z-.049*Math.cos(yaw)],undefined,rot);
      }
    }else{
      const amg=id==="ONE";
      for(const side of [-1,1])for(let n=0;n<3;n++){
        const x=side*(amg?.19+.105*n:.244+.092*n), tip=(amg?1.592:1.574)-.043*n;
        const fin=vane([[.097,tip-.27],[.069,tip-.079],[.081,tip+.012],[.196,tip+.02],[.194,tip-.065],[.145,tip-.24]],.012);
        p.add(fin,"carbon",carbon,[x-.006,0,0]);
      }
      if(amg){
        port(0,.247,1.653,.059,.057);
        for(const side of [-1,1])port(side*.046,.176,1.625,.029,.029);
      }else{
        for(const side of [-1,1])port(side*.339,.347,depth(side*.339,.347,1)-.004,.052,.049);
        for(const rear of [false,true]){
          const pos=[],idx=[],segments=24;
          for(let i=0;i<=segments;i++){
            const u=i*2/segments-1,f=u*u,x=u*.641;
            const z=1.437-.151*f+(rear?.125:0),y=.757-.075*f+(rear?.036:0);
            const chord=(rear?.100:.145)*(1-.17*f);
            for(const [l,h] of [[-.5,.008],[-.22,.018],[.50,.025],[.48,.010],[-.28,-.009],[-.5,.008]])pos.push(x,y+h,z+l*chord);
            if(i)for(let j=0;j<5;j++){const k=(i-1)*6+j;idx.push(k,k+1,k+6,k+1,k+7,k+6);}
          }
          const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
          p.add(g,"carbon",rear?0x34363a:0x25292d,[0,0,0]);
        }
        for(const s of [-1,1]){
          const end=vane([[.619,1.20],[.700,1.257],[.733,1.39],[.707,1.45],[.659,1.38],[.616,1.32]],.018);
          p.add(end,"enamel",0xa52332,[s*.621-.009,0,0]);
        }
      }
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=amg?.455:.242, y=.181+i*.034;
        const row=Array.from({length:5},(_,j)=>{const sx=side*(x-.102+j*.049),sy=y+.006*j/4;
          return [sx,sy,depth(sx,sy,-1)+.015];});
        for(let j=1;j<row.length;j++)p.rod("alloy",dark,row[j-1],row[j],.005);
      }
    }
  }
  window.LastCallHardware={forging,caliper,recess,collectorTrim};
})();
