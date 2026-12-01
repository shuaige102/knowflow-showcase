/* Original A7 concourse. World metres, +Y up, driving direction -Z. */
(function () {
  'use strict';

  window.buildTerminal = function buildTerminal(scene, route, obstacles, vista) {
    const T = THREE;
    const root = new T.Group();
    root.name = 'A7 concourse';
    scene.add(root);
    const start = -32, end = 552, hall = 17.5;
    const center = s => route.center(s);
    const color = new T.Color();
    const dummy = new T.Object3D();
    const up = new T.Vector3(0, 1, 0);
    let seed = 617;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const shapes = {
      box: new T.BoxGeometry(1, 1, 1),
      round: new T.SphereGeometry(0.5, 12, 9),
      tube: new T.CylinderGeometry(0.5, 0.5, 1, 12),
      pot: new T.CylinderGeometry(0.50, 0.40, 1, 14),
      canopy: new T.SphereGeometry(0.5, 8, 6)
    };
    const surfaces = {
      finish: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.64, metalness: 0.06 }),
      alloy: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.33, metalness: 0.22 }),
      glazing: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.19, metalness: 0.12,
        transparent: true, opacity: 0.14, depthWrite: false }),
      light: new T.MeshBasicMaterial({ color: 0xffffff })
    };
    ApronWorks.shade(surfaces.finish);
    ApronWorks.shade(surfaces.alloy);
    const blocks = new Map();
    let localFrame = null;
    function install(x, z, yaw, scale, build) {
      const previous = localFrame;
      localFrame = new T.Matrix4().compose(new T.Vector3(x,0,z),
        new T.Quaternion().setFromAxisAngle(up,yaw),new T.Vector3(scale,scale,scale));
      if (previous) localFrame.premultiply(previous);
      build();
      localFrame = previous;
    }
    function block(s) {
      const key = Math.floor(s / 56);
      if (!blocks.has(key)) {
        const group = new T.Group();
        root.add(group);
        blocks.set(key, { key, group, batches: new Map() });
      }
      return blocks.get(key);
    }
    function pushMatrix(s, geo, surface, tint, matrix) {
      const owner = block(s), key = geo + '/' + surface;
      let batch = owner.batches.get(key);
      if (!batch) owner.batches.set(key, batch = { geo, surface, matrices: [], colors: [] });
      const world = matrix.clone();
      if (localFrame) world.premultiply(localFrame);
      batch.matrices.push(world);
      batch.colors.push(tint);
    }
    function piece(s, geo, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, surface = 'finish') {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      pushMatrix(s, geo, surface, tint, dummy.matrix);
    }
    function beam(s, a, b, width, depth, tint, surface = 'alloy') {
      const delta = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const length = delta.length();
      dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      dummy.quaternion.setFromUnitVectors(up, delta.normalize());
      dummy.scale.set(width, length, depth);
      dummy.updateMatrix();
      pushMatrix(s, 'box', surface, tint, dummy.matrix);
    }

    // A baked daylight pattern sits underneath the actual architecture. It stays
    // anchored to tile joints and retains readable obstacles in low-contrast light.
    function floorTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 768;
      const ctx = canvas.getContext('2d');
      const span = 768, countX = 14, countY = 8;
      const tileW = span / countX, tileH = span / countY;
      ctx.fillStyle = '#687579';
      ctx.fillRect(0, 0, span, span);
      for (let row = 0; row < countY; row++) {
        for (let col = 0; col < countX; col++) {
          const v = Math.round(random() * 11);
          ctx.fillStyle = 'rgb(' + [152 + v, 145 + v, 144 + v].join(',') + ')';
          ctx.fillRect(col * tileW + 0.9, row * tileH + 0.85, tileW - 1.5, tileH - 1.4);
          ctx.fillStyle = 'rgba(202,211,211,.31)';
          ctx.fillRect(col * tileW + 1.5, row * tileH + 1.6, tileW - 2.6, 0.65);
        }
      }
      // Low-frequency, tileable stone grain breaks up the long mirror reflection.
      // Paint at a lower resolution so the mineral clouds remain soft at wheel height.
      const grain=document.createElement('canvas');grain.width=grain.height=192;
      const grainCtx=grain.getContext('2d'),pixels=grainCtx.createImageData(192,192);
      const field=Array.from({length:32*32},()=>random());
      function stoneNoise(x,y,grid){
        const px=x*grid,py=y*grid,i=Math.floor(px),j=Math.floor(py);
        const sample=(a,b)=>field[((a%grid+grid)%grid)+32*((b%grid+grid)%grid)];
        const fx=px-i,fy=py-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
        return (sample(i,j)*(1-u)+sample(i+1,j)*u)*(1-v)+(sample(i,j+1)*(1-u)+sample(i+1,j+1)*u)*v;
      }
      for(let j=0;j<192;j++)for(let i=0;i<192;i++){
        const u=i/192,v=j/192;
        const cloud=.46*stoneNoise(u,v,4)+.32*stoneNoise(u,v,11)+.22*stoneNoise(u,v,32);
        const n=4*(i+j*192),vein=Math.max(0,1-14*Math.abs(cloud-.53));
        pixels.data[n]=168+(cloud-.5)*80-vein*15;
        pixels.data[n+1]=157+(cloud-.5)*76-vein*15;
        pixels.data[n+2]=154+(cloud-.5)*71-vein*12;pixels.data[n+3]=255;
      }
      grainCtx.putImageData(pixels,0,0);
      ctx.globalAlpha=.40;ctx.drawImage(grain,0,0,span,span);ctx.globalAlpha=1;
      for (let i = 0; i < 18500; i++) {
        ctx.fillStyle = i % 3 ? 'rgba(255,251,235,.13)' : 'rgba(68,80,84,.11)';
        ctx.fillRect(random() * span, random() * span, 0.65 + random() * 1.2, 0.7);
      }
      const sheen = ctx.createLinearGradient(0, 0, span, 0);
      [[0,'rgba(71,103,122,.32)'], [.22,'rgba(146,158,159,.12)'],
        [.47,'rgba(230,198,153,.18)'], [.70,'rgba(239,218,180,.34)'],
        [.92,'rgba(178,198,201,.29)'], [1,'rgba(112,153,166,.42)']]
        .forEach(pair => sheen.addColorStop(pair[0], pair[1]));
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, span, span);
      // Paint strips in sheared window coordinates; three full bays per repeat
      // keep the illumination continuous at the UV seam between floor sections.
      ctx.save();
      ctx.globalAlpha=.53;ctx.transform(1,-0.41,0,1,0,0);
      for (let bay = -2; bay < 7; bay++) {
        const y = bay * 256;
        const light = ctx.createLinearGradient(0, y, 0, y+256);
        [[0,'rgba(56,81,101,.49)'],[.09,'rgba(62,87,108,.45)'],
          [.125,'rgba(234,211,170,.28)'],[.39,'rgba(243,222,183,.40)'],
          [.418,'rgba(71,94,107,.40)'],[.44,'rgba(76,97,108,.36)'],
          [.458,'rgba(242,218,176,.37)'],[.73,'rgba(242,217,172,.34)'],
          [.755,'rgba(72,94,111,.29)'],[.92,'rgba(74,96,111,.25)'],
          [1,'rgba(56,81,101,.49)']].forEach(([stop,tone])=>light.addColorStop(stop,tone));
        ctx.fillStyle=light;
        ctx.fillRect(-1,y,span+2,256.5);
      }
      ctx.restore();
      const tex = new T.CanvasTexture(canvas);
      tex.wrapT = T.RepeatWrapping;
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }

    function strip(left, right, y, mat, textured) {
      const positions = [], uv = [], index = [];
      for (let s = start, i = 0; s <= end; s += 2, i++) {
        const x = center(s);
        const taper=textured ? 1-.46*Math.min(1,Math.max(0,(s-344)/18)) : 1;
        positions.push(x + left*taper, y, -s, x + right*taper, y, -s);
        uv.push(.5-.5*taper, s / 22, .5+.5*taper, s / 22);
        if (i) {
          const b = 2 * i - 2;
          index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      if (textured) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(index); geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, mat);
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    }
    const floor = strip(-hall - 0.5, hall + 0.5, 0,
      new T.MeshStandardMaterial({ map: floorTexture(), roughness: 0.50, metalness: 0.09 }), true);
    const edgeInk = new T.MeshBasicMaterial({ color: 0x59c7ba });
    for (const side of [-1, 1]) {
      strip(side * 5.7 - 0.035, side * 5.7 + 0.035, 0.012, edgeInk);
    }

    const wood = [0x8a5136,0xa86840,0xb57c4c,0x854d36,0x9b603b,0xb17444];
    function elevation(x) { return 12.4 - 3.4 * Math.pow(Math.abs(x) / hall, 1.55); }
    // Two banks of suspended timber fins leave a continuous clerestory down the spine.
    const bridgeStart = 354;
    for (let s = start; s < bridgeStart; s += 0.85) {
      if(s>=131 && s<201 || s>=221 && s<325)continue;
      const x = center(s);
      for (const side of [-1, 1]) {
        if (s > 145 && s < 317 && side < 0 && s % 18 > 10) continue;
        const tint = wood[Math.floor(random() * wood.length)];
        const points=[2.5,5.5,9,13,hall+.25];
        function ribPoint(r){
          const f=(r-2.5)/(hall-2.5),bend=Math.sin(Math.PI*f);
          return [x+side*r,elevation(r)+.52*bend,-s-bend*(1.10+.75*Math.sin(s*.034))];
        }
        for(let i=1;i<points.length;i++){
          beam(s,ribPoint(points[i-1]),ribPoint(points[i]),.18,.37,tint,'finish');
        }
      }
    }
    for (let s = start; s < bridgeStart; s += 4) {
      const next = Math.min(end, s + 4), x = center(s), nx = center(next);
      for (const sign of [-1, 1]) {
        // Continuous roof substructure gives the timber a dark recess between slats.
        const roofX = sign * (hall + 2.5) / 2;
        const roofY = (elevation(hall) + elevation(2.5)) / 2 + 1.14;
        const tilt = sign * Math.atan2(elevation(hall) - elevation(2.5), hall - 2.5);
        if((s<130 || s>=201) && (s<221 || s>=325))piece(s, 'box', 0x514539, (x + nx) / 2 + roofX, roofY, -s - 2,
          hall - 2.5 + 0.55, 0.19, 4.20, 0, 0, tilt);
        beam(s, [x + sign * hall, 8.9, -s], [nx + sign * hall, 8.9, -next], 0.18, 0.20, 0x87999e);
        beam(s, [x + sign * hall, 3.8, -s], [nx + sign * hall, 3.8, -next], 0.075, 0.085, 0x8d9fa4);
        beam(s, [x + sign * hall, 0.55, -s], [nx + sign * hall, 0.55, -next], 0.075, 0.085, 0x94a2a5);
        beam(s, [x + sign * 2.42, 12.48, -s], [nx + sign * 2.42, 12.48, -next], 0.13, 0.18, 0x87959a);
        piece(s, 'box', 0x426272, x + sign * hall, 4.55, -s, .11, 9.1, .14);
        if (s % 12 === 4 || s % 12 === 0) {
          piece(s, 'box', 0xffefcc, x + sign * 8.5, elevation(8.5) - 0.29, -s, 0.11, 0.055, 2.8, 0, 0, 0, 'light');
        }
      }
    }
    // A circular timber lightwell marks the long reversal at the coffee concourse.
    // Its open centre admits daylight, with glass and crossbars above the rim.
    const atrium=166,atriumX=center(atrium);
    // Folded birds hang in two loose flocks. Each wing has a lit upper plane
    // and a darker folded tip that remains visible from the low driving camera.
    const paper=new T.BufferGeometry(), birds=[];
    for(const side of [-1,1]){
      const beak=[0,.05,-.78],tail=[0,.14,.76],breast=[0,-.14,.05];
      const elbow=[side*.82,.30,.05],tip=[side*1.53,.18,.53];
      birds.push(...beak,...elbow,...breast,...elbow,...tail,...breast,...elbow,...tip,...tail);
    }
    paper.setAttribute('position',new T.Float32BufferAttribute(birds,3));paper.computeVertexNormals();
    const paperMats=[0xe5ad66,0x79b4ad,0xf6e3b8].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,metalness:.26,roughness:.46,flatShading:true}));
    for(const [at,count,roof] of [[33,7,12.4],[165,11,11.7]]){
      for(let j=0;j<count;j++){
        const s=at+(j-count/2)*1.65,x=center(s)+Math.sin(j*.64)*3.2;
        const y=6.15+Math.sin(j*.83)*.70+j/count*.8;
        const bird=new T.Mesh(paper,paperMats[j%3]);
        bird.position.set(x,y,-s);bird.rotation.set(.06*Math.cos(j),.58+Math.sin(j*.71)*.49,.17*Math.sin(j));
        bird.scale.setScalar(.72+(j%3)*.13);block(s).group.add(bird);
        beam(s,[x,y+.04,-s],[x,roof,-s],.013,.013,0x89988e);
      }
    }
    for(let r=0;r<16;r++){
      const outer=r/15,rx=4.7+outer*11.6,rz=10.6+outer*23.4;
      const y=9.55+1.58*(1-outer)**2;
      for(let i=0;i<64;i++){
        const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
        const at=atrium+rz*Math.sin((a+b)/2);
        const vertex=t=>[atriumX+rx*Math.cos(t),y,-atrium-rz*Math.sin(t)];
        beam(at,vertex(a),vertex(b),r===0?.20:.16,r===0?.55:.43,wood[(r+Math.floor(i/16))%wood.length],'finish');
      }
    }
    for(let dz=-9;dz<=9;dz+=3){
      const span=4.8*Math.sqrt(1-(dz/11)**2);
      piece(atrium,'box',0x65777c,atriumX,11.75,-atrium-dz,span*2,.09,.11);
      piece(atrium,'box',0xa6d1da,atriumX,11.82,-atrium-dz,span*2,.035,2.88,0,0,0,'glazing');
    }
    {
      const vertices=[],indices=[];
      for(let i=0;i<=64;i++){
        const a=i*Math.PI/32,c=Math.cos(a),sn=Math.sin(a),reach=1/Math.max(Math.abs(c),Math.abs(sn));
        const endS=atrium+35*sn*reach;
        const inner=[atriumX+16.3*c,9.75,-atrium-34*sn];
        const outer=[center(endS)+hall*c*reach,10.55,-endS];
        vertices.push(...inner,...outer);
        if(i>0){const n=2*i;indices.push(n-2,n,n-1,n-1,n,n+1);}
        if(i%4===0)beam(endS,inner,outer,.15,.20,0x72858a,'alloy');
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);geo.computeVertexNormals();
      block(atrium).group.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0xa9c9ca,metalness:.18,roughness:.32,side:T.DoubleSide})));
    }
    // A lower transfer gallery compresses the space before the glass boarding bridge.
    for(let s=221;s<325;s+=8){
      const mid=s+4,x=center(mid),yaw=-Math.atan(route.slope(mid)),shade=s%16===13?0x524036:0x634a39;
      install(x,-mid,yaw,1,()=>{
        for(let k=-2;k<=2;k++){
          piece(s,'box',shade,k*6.65,6.89,0,6.58,.26,8.15);
          piece(s,'box',0x3b3b36,k*6.65+2.52,6.72,0,.23,.075,6.20);
          piece(s,'box',0xffe7be,k*6.65+2.52,6.67,0,.105,.036,6.05,0,0,0,'light');
          piece(s,'box',0x81786b,k*6.65,6.72,3.78,6.61,.095,.09,0,0,0,'alloy');
        }
        for(const side of [-1,1]){
          piece(s,'tube',0xb4bab4,side*8.45,3.35,0,.56,6.7,.56,0,0,0,'alloy');
          for(const y of [.28,6.49])piece(s,'tube',0x6d807f,side*8.45,y,0,.70,.14,.70,0,0,0,'alloy');
        }
      });
    }
    for(const s of [220.8,325.2]){
      const x=center(s);
      piece(s,'box',0xc7c1af,x,7.7,-s,33.55,1.9,.65);
      piece(s,'box',0x606762,x,6.74,-s+.02,33.6,.12,.69,0,0,0,'alloy');
    }
    for (let s = start; s < bridgeStart; s += 16) {
      const x = center(s);
      for (const sign of [-1, 1]) {
        const base = [x + sign * (hall - 0.9), 0.04, -s];
        const fork = [base[0], 5.9, -s];
        beam(s, base, fork, 0.24, 0.34, 0xc3c9c6);
        beam(s, fork, [x + sign * (hall - 3.15), elevation(hall - 3.15) - 0.21, -s - 1.45],
          0.26, 0.24, 0xcad0cc);
        beam(s, fork, [x + sign * hall, 9.2, -s + 1.2], 0.19, 0.20, 0xcbd1cd);
      }
      beam(s, [x - 2.5, 12.52, -s], [x + 2.5, 12.52, -s], 0.09, 0.09, 0x79939c);
    }

    // Long floor arrows and two fine guide rails keep the central travel lane clear.
    const arrowPos = [], arrowIdx = [];
    for (let s = 5; s < 506; s += 12) {
      const p = arrowPos.length / 3;
      for (const [dx, ds] of [[-0.92,-0.52], [0,0.35], [0.92,-0.52], [0.92,-0.10], [0,0.81], [-0.92,-0.10]]) {
        arrowPos.push(center(s + ds) + dx, 0.025, -(s + ds));
      }
      arrowIdx.push(p, p + 1, p + 4, p, p + 4, p + 5, p + 1, p + 2, p + 3, p + 1, p + 3, p + 4);
    }
    const arrows = new T.BufferGeometry();
    arrows.setAttribute('position', new T.Float32BufferAttribute(arrowPos, 3));
    arrows.setIndex(arrowIdx);
    root.add(new T.Mesh(arrows, new T.MeshBasicMaterial({ color: 0x60d3c5, side: T.DoubleSide })));

    const furnishingContacts = [];
    shapes.jacket = new T.LatheGeometry([[.44,0],[.5,.10],[.46,.40],[.49,.71],[.50,.82],[.41,.94],[.22,1]]
      .map(([r,y])=>new T.Vector2(r,y)),12);
    shapes.fabric = new T.CylinderGeometry(.50,.39,1,10);
    function fabric(s,from,to,width,depth,tint) {
      const direction=new T.Vector3(to[0]-from[0],to[1]-from[1],to[2]-from[2]);
      const len=direction.length();
      dummy.position.set((from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2);
      dummy.quaternion.setFromUnitVectors(up,direction.normalize()); dummy.scale.set(width,len,depth);
      dummy.updateMatrix(); pushMatrix(s,'fabric','finish',tint,dummy.matrix);
    }
    function traveller(s,x,z,yaw,clothes,action,scale=1) {
      const [coat,pants,skin,hair,style]=clothes;
      const seated=action==='read'||action==='sit'||action==='coffee';
      const waist=seated?.69:.96, collar=waist+.49, head=collar+.165;
      const lean=(action==='phone'||action==='read'||action==='serve')?.08:.025;
      install(x,z,yaw,scale,()=>{
        for(const side of [-1,1]){
          const stagger=side>0?.085:-.055;
          const hip=[side*.102,waist-.005,.005];
          const knee=seated?[side*.145,.51,.34+stagger]:[side*.118,.51,-.04+stagger];
          const ankle=seated?[side*.15,.12,.37+stagger]:[side*.14,.115,.03+stagger];
          fabric(s,knee,hip,.188,.201,pants);
          piece(s,'round',pants,...knee,.145,.141,.158);
          fabric(s,ankle,knee,.146,.149,pants);
          piece(s,'round',0x39433f,ankle[0],.087,ankle[2]+.057,.158,.156,.295);
        }
        piece(s,'jacket',coat,0,waist-.04,0,.467,.538,.305,lean);
        piece(s,'round',skin,0,collar+.036,lean*.61,.12,.15,.13);
        piece(s,'round',skin,0,head,lean,.218,.281,.218,.055);
        piece(s,'round',skin,0,head-.012,lean+.102,.049,.065,.059,.08);
        for(const side of [-1,1]){
          piece(s,'round',skin,side*.103,head-.003,lean-.012,.036,.064,.042);
          piece(s,'round',hair,side*.046,head+.021,lean+.102,.026,.011,.012);
        }
        piece(s,'round',hair,0,head+.085,lean-.013,.227,.155,.222,-.12);
        piece(s,'round',hair,0,head+.007,lean-.081,.212,.201,.105);
        if(style==='bob'){
          for(const side of [-1,1])
            piece(s,'round',hair,side*.092,head-.012,lean-.019,.064,.21,.15);
        }else if(style==='bun'){
          piece(s,'round',hair,0,head+.069,lean-.155,.138,.15,.13);
        }else if(style==='cap'){
          piece(s,'round',0x536764,0,head+.093,lean,.238,.141,.242);
          piece(s,'round',0x455957,0,head+.067,lean+.104,.207,.032,.169);
        }
        if(action==='serve'){
          piece(s,'box',0x576c56,0,waist+.106,.130,.30,.55,.043,.07);
          for(const side of [-1,1])beam(s,[side*.11,waist+.31,.146],[side*.086,collar-.03,.124],.029,.029,0x52664f,'finish');
        }else if(action==='desk'){
          for(const side of [-1,1])beam(s,[side*.078,collar,.13],[0,waist+.21,.159],.013,.015,0x3b706a,'finish');
          piece(s,'box',0xe1cb98,0,waist+.187,.157,.08,.095,.012);
        }
        let hands,elbows;
        if(action==='phone'||action==='read'){
          elbows=[[-.235,waist+.15,.125],[.239,waist+.16,.11]];
          hands=[[-.090,waist+.275,.36],[.090,waist+.239,.36]];
          if(action==='phone')piece(s,'box',0x304441,-.067,waist+.314,.375,.092,.15,.021,-.39);
          else{
            piece(s,'box',0xb79163,-.065,waist+.29,.375,.124,.161,.030,-.57,.15);
            piece(s,'box',0xd8c7a8,.065,waist+.29,.375,.124,.161,.030,-.57,-.15);
          }
        }else if(action==='luggage'){
          elbows=[[-.237,waist+.11,-.045],[.264,waist+.16,-.084]];
          hands=[[-.217,waist-.12,.052],[.39,waist-.035,-.13]];
          piece(s,'box',0x8e7550,.405,.42,-.18,.39,.56,.263,.045);
          for(let k=0;k<3;k++) piece(s,'box',0xad8a5c,.29+.11*k,.42,-.038,.028,.44,.025,.045);
          for(const side of [-1,1]){
            piece(s,'tube',0x748780,.405+side*.099,.805,-.13,.021,.27,.021);
            piece(s,'round',0x394741,.405+side*.13,.108,-.169,.084,.11,.084);
          }
          piece(s,'box',0x475650,.405,.932,-.13,.245,.043,.045);
        }else if(action==='desk'||action==='serve'){
          elbows=[[-.25,waist+.16,.09],[.246,waist+.18,.025]];
          hands=[[-.14,waist+.235,.29],[.082,waist+.248,.335]];
        }else if(action==='coffee'){
          elbows=[[-.24,waist+.12,.06],[.25,waist+.17,.15]];
          hands=[[-.15,waist-.015,.29],[.09,waist+.33,.28]];
          piece(s,'pot',0xc8ae81,.07,waist+.365,.313,.114,.144,.114);
        }else{
          elbows=[[-.23,waist+.14,-.07],[.23,waist+.17,.031]];
          hands=[[-.17,waist-.10,.045],[.15,waist-.04,.18]];
        }
        for(let i=0;i<2;i++){
          const side=i?1:-1,shoulder=[side*.186,collar-.061,lean*.54];
          piece(s,'round',coat,...shoulder,.165,.166,.165);
          fabric(s,elbows[i],shoulder,.15,.162,coat);
          fabric(s,hands[i],elbows[i],.101,.109,coat);
          piece(s,'round',skin,...hands[i],.083,.105,.081);
        }
        const at =new T.Vector3(0,0,seated?.18:.03).applyMatrix4(localFrame);
        furnishingContacts.push({s,x:at.x,z:at.z,w:.95*scale,d:.73*scale});
      });
    }
    const wardrobe={
      agent:[0x536f73,0x465152,0xc48e70,0x483e38,'bun'],
      visitor:[0xa67551,0x4f5d66,0xbf8b6a,0x403931,'short'],
      reader:[0x627f76,0x666158,0xd0a183,0x4c4239,'bob'],
      barista:[0xd4c7a8,0x59584f,0x9b7058,0x393530,'bun'],
      walker:[0x7a6964,0x475d60,0xd0a387,0x6d6052,'short'],
      crew:[0x65837c,0x555c58,0xb68969,0x48403a,'cap']
    };
    function bench(s, side, count, upholstery) {
      const x = center(s) + side * 10.7, z = -s;
      const length = count * 0.79;
      furnishingContacts.push({ s, x: x + side*0.1, z, w: 1.78, d: length + 0.75 });
      piece(s, 'box', 0x82959a, x, 0.39, z, 0.24, 0.13, length, 0,0,0,'alloy');
      for (const oz of [-0.35, 0.35]) {
        piece(s, 'box', 0x788e94, x, 0.20, z + oz * length, 0.13, 0.42, 0.13, 0,0,0,'alloy');
        piece(s, 'box', 0x98a3a1, x, 0.055, z + oz * length, 0.93, 0.08, 0.16);
      }
      for (let i = 0; i < count; i++) {
        const cz = z + (i - (count - 1) / 2) * 0.79;
        piece(s, 'box', upholstery, x - side * 0.05, 0.54, cz, 0.70, 0.15, 0.70, 0,0,side*0.035);
        piece(s, 'box', upholstery, x + side * 0.29, 0.91, cz, 0.13, 0.79, 0.70, 0,0,-side*0.18);
        piece(s, 'box', 0xb7bfbd, x, 0.74, cz + 0.375, 0.53, 0.045, 0.045, 0,0,0,'alloy');
        piece(s, 'box', 0xa5b0af, x + side * 0.13, 0.62, cz + 0.375, 0.045, 0.26, 0.045);
      }
    }
    function plant(s, side) {
      const x = center(s) + side * 11.0, z = -s;
      furnishingContacts.push({ s, x, z, w: 1.75, d: 1.25 });
      piece(s, 'pot', 0xd5cec1, x, 0.34, z, 0.85, 0.68, 0.85);
      piece(s, 'tube', 0x66594c, x, 0.688, z, 0.74, 0.025, 0.74);
      for (let i = 0; i < 15; i++) {
        const angle = i * 2.39996, spring = 0.32 + random() * 0.30;
        const top = 0.95 + random() * 0.8;
        const dx = Math.cos(angle) * spring, dz = Math.sin(angle) * spring;
        beam(s, [x,0.68,z], [x+dx,top,z+dz], 0.024,0.024,0x65765a,'finish');
        piece(s, 'canopy', [0x61785d,0x798760,0x476d58,0x889265][i % 4],
          x+dx,top,z+dz,0.22,0.70,0.25,Math.sin(angle)*0.70,angle,-Math.cos(angle)*0.58);
      }
    }
    [[13,1,4],[50,-1,5],[86,1,4],[109,1,3],[126,-1,5],
      [142,1,5],[147,1,4],[186,1,4],[210,-1,5],[215,-1,4],[252,-1,3],
      [275,-1,4],[283,-1,3],[298,1,5],[314,1,4],[333,-1,5]]
      .forEach(([s,side,n],i)=>bench(s,side,n,[0x41696b,0xa76c43,0x647d72][i%3]));
    [[18,1],[57,-1],[112,1],[136,1],[191,1],[207,-1],[269,-1],[320,1],[344,-1]]
      .forEach(([s,side])=>plant(s,side));
    for(const [s,side,seat,profile,pose,size] of [[50,-1,0,'reader','read',1.02],[142,1,-.8,'visitor','sit',1.06],
      [142,1,.82,'reader','read',.97],[210,-1,.80,'walker','read',1.03],[298,1,0,'crew','sit',1.02],
      [314,1,-.81,'reader','read',.98]]){
      traveller(s,center(s)+side*10.65,-s+seat,-side*Math.PI/2,wardrobe[profile],pose,size);
    }

    // All signage is rasterized once at creation. Faces remain crisp and readable
    // from a chase camera even though the world is lit for soft natural daylight.
    function signFace(s, x, y, z, w, h, paint, rotation = 0, pixelWidth = 1024, pixelHeight = 200) {
      const c = document.createElement('canvas'); c.width = pixelWidth; c.height = pixelHeight;
      const g = c.getContext('2d'); paint(g, c.width, c.height);
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      const face = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({ map: tex }));
      face.position.set(x,y,z); face.rotation.y = rotation;
      if (localFrame) face.applyMatrix4(localFrame);
      block(s).group.add(face);
    }
    function directionSign(s, gate, title, subtitle) {
      const x = center(s), z = -s, height = 5.8, w = 7.3, h = 1.30;
      for (const off of [-2.8,2.8]) {
        piece(s, 'tube', 0x525d5c, x+off, (height + 12.34) / 2, z, 0.055, 12.34-height, 0.055);
      }
      piece(s, 'box', 0x333f40, x, height, z, w+0.09,h+0.10,0.19);
      signFace(s,x,height,z+0.105,w,h,(g,cw,ch) => {
        g.fillStyle='#202c2e'; g.fillRect(0,0,cw,ch);
        g.fillStyle='#f3cb77'; g.fillRect(0,0,162,ch);
        g.fillStyle='#263334'; g.font='bold 74px Arial'; g.fillText(gate,21,122);
        g.fillStyle='#fff6d6'; g.font='bold 61px Arial'; g.fillText(title,193,91);
        g.fillStyle='#c4d0c8'; g.font='33px "Microsoft YaHei", Arial'; g.fillText(subtitle,194,151);
        g.strokeStyle='#ffe3a1'; g.lineWidth=12; g.lineCap='square';
        g.beginPath(); g.moveTo(932,143); g.lineTo(932,59); g.moveTo(895,95);
        g.lineTo(932,56); g.lineTo(970,95); g.stroke();
      });
    }
    // The departure board is readable from the start and gives the glazing a dark silhouette.
    {
      const s=30,x=center(s)-7.4,z=-s;
      for(const dx of [-1.98,1.98])beam(s,[x+dx,4.47,z],[x+dx,11.54,z],.052,.049,0x3f5158);
      piece(s,'box',0x283133,x,4.14,z,5.35,2.14,.18);
      signFace(s,x,4.14,z+.10,5.24,2.05,(g,w,h)=>{
        g.fillStyle='#242725';g.fillRect(0,0,w,h);
        g.fillStyle='#f3ddb5';g.fillRect(0,0,w,39);g.fillStyle='#25312d';g.font='bold 24px Arial';g.fillText('DEPARTURES    /    出港航班',22,29);
        const flights=[['16:40','KOBE','A4'],['16:45','XIAMEN','A2'],['16:48','LAST CALL','A7'],['16:55','SEOUL','A5']];
        flights.forEach(([time,city,gate],i)=>{const y=72+i*39;g.fillStyle=i===2?'#a26c36':'#49483d';g.fillRect(14,y-23,w-28,30);g.fillStyle=i===2?'#fff1ca':'#e0bf90';g.font='bold 21px monospace';g.fillText(time,26,y);g.fillText(city,168,y);g.fillText(gate,470,y);});
      },0,580,218);
    }
    [[26,'A','Departures','出发大厅'],[115,'A','Gates A1–A7','候机区'],
      [218,'A','Transfers','航班中转'],[330,'A7','Boarding','登机长廊']]
      .forEach(args => directionSign(...args));
    // Freestanding departure monitors and small gate desks break up the long hall.
    for (const [s,side] of [[54,1],[126,1],[199,-1],[287,1],[339,-1]]) {
      const x = center(s)+side*8.9, z=-s;
      piece(s,'box',0x879593,x,0.12,z,0.9,0.21,0.58);
      piece(s,'box',0x354648,x,1.01,z,0.21,1.9,0.20);
      piece(s,'box',0x24393b,x,2.1,z,1.02,1.82,0.17);
      signFace(s,x,2.1,z+0.095,0.92,1.68,(g,cw,ch) => {
        g.fillStyle='#162c32'; g.fillRect(0,0,cw,ch);
        g.fillStyle='#f2c56d'; g.fillRect(0,0,cw,77);
        g.fillStyle='#253638'; g.font='bold 32px Arial'; g.fillText('DEPARTURES',15,51);
        g.fillStyle='#a6d9c9'; g.font='18px Arial'; g.fillText('FLIGHT     TIME     GATE',15,120);
        for(let j=0;j<9;j++){
          g.fillStyle=j===4?'#436362':'#233c41'; g.fillRect(12,139+j*38,cw-24,33);
          g.fillStyle=j===4?'#f5d894':'#c3d3cc'; g.font='18px monospace';
          g.fillText('LC '+(240+j*7)+'  '+(11+Math.floor(j/6))+':'+String((j*10)%60).padStart(2,'0')+'  A'+(1+j%7),20,164+j*38);
        }
      },0,280,520);
    }

    // Signage built from solid, bevelled letterforms casts a proper silhouette
    // when the driver sees the side of a check-in island or the final gate.
    function solidGlyph(key, outline, holes = []) {
      function path(points, form) {
        form.moveTo(...points[0]);
        points.slice(1).forEach(point => form.lineTo(...point));
        form.closePath();
        return form;
      }
      const face = path(outline, new T.Shape());
      face.holes = holes.map(points => path(points, new T.Path()));
      shapes['letter'+key] = new T.ExtrudeGeometry(face, {depth:.07, bevelEnabled:true,
        bevelSegments:1, bevelThickness:.012, bevelSize:.012, curveSegments:3});
    }
    solidGlyph('A',[[0,0],[.34,1],[.56,1],[.91,0],[.70,0],[.626,.23],[.28,.23],[.20,0]],
      [[[.33,.40],[.58,.40],[.45,.80]]]);
    solidGlyph('7',[[0,1],[.72,1],[.72,.86],[.34,0],[.12,0],[.51,.81],[0,.81]]);
    solidGlyph('0',[[0,.15],[0,.85],[.13,1],[.55,1],[.68,.85],[.68,.15],[.55,0],[.13,0]],
      [[[.18,.21],[.22,.17],[.46,.17],[.50,.21],[.50,.79],[.46,.83],[.22,.83],[.18,.79]]]);
    solidGlyph('1',[[.08,.76],[.31,1],[.49,1],[.49,.16],[.64,.16],[.64,0],[.13,0],[.13,.16],[.31,.16],[.31,.79],[.19,.67]]);
    solidGlyph('2',[[0,.82],[.13,1],[.54,1],[.68,.86],[.68,.58],[.57,.45],[.20,.30],[.17,.18],[.68,.18],[.68,0],[0,0],[0,.29],[.12,.44],[.47,.59],[.50,.64],[.50,.77],[.46,.82],[.21,.82],[.17,.76],[.17,.69],[0,.69]]);
    solidGlyph('3',[[0,.79],[.13,1],[.55,1],[.68,.84],[.68,.61],[.57,.51],[.68,.41],[.68,.15],[.54,0],[.12,0],[0,.15],[0,.26],[.17,.26],[.2,.18],[.46,.18],[.50,.24],[.50,.38],[.43,.43],[.21,.43],[.21,.60],[.43,.60],[.50,.66],[.50,.77],[.45,.82],[.21,.82],[.17,.76],[0,.76]]);
    function twoGlyphs(s,word,x,y,z,size,tint) {
      let dx=0;
      for (const char of word) {
        piece(s,'letter'+char,tint,x+dx,y,z,size,size,size,0,0,0,'alloy');
        dx+=(char==='A'?1.05:.80)*size;
      }
    }
    function fascia(s,x,y,z,w,h,label,bg,ink) {
      signFace(s,x,y,z,w,h,(g,cw,ch)=>{
        g.fillStyle=bg; g.fillRect(0,0,cw,ch); g.fillStyle=ink;
        g.textAlign='center'; g.textBaseline='middle';
        g.font='600 '+Math.floor(ch*.63)+'px Arial, "Microsoft YaHei"';
        g.fillText(label,cw*.5,ch*.54,cw*.91);
      },0,768,100);
    }
    function island(s,side,num) {
      const originX=center(s)+side*12.5;
      install(originX,-s,-side*.17,1,()=>{
        // Counter front, bag belt and overhead flight monitor are at human scale.
        piece(s,'box',0x355959,0,.09,0,7.3,.18,4.8);
        for(let i=-1;i<=1;i++){
          const x=i*2.22;
          piece(s,'box',0x778d86,x,.64,.32,2.07,1.1,1.44);
          piece(s,'box',0xb7a585,x,.40,1.045,1.94,.47,.048);
          piece(s,'box',0xe2c98a,x,.84,1.06,1.98,.05,.05);
          piece(s,'box',0xd5d9c8,x,1.24,.32,2.16,.12,1.58);
          piece(s,'box',0x556461,x+.45,1.45,.27,.07,.42,.09);
          piece(s,'box',0x283e40,x+.45,1.63,.27,.61,.40,.08,-.12);
          piece(s,'box',0x92c2bc,x+.45,1.64,.319,.53,.29,.016,-.12);
          piece(s,'box',0x8a9d98,x-.36,.31,1.56,.87,.34,1.20);
          piece(s,'box',0x37484a,x-.36,.50,1.55,.78,.045,1.13);
          for(let j=0;j<7;j++) piece(s,'box',0x778782,x-.36,.527,1.09+j*.15,.71,.016,.017);
        }
        for(const x of [-3.2,3.2]) {
          piece(s,'box',0x71867d,x,2.05,-.89,.13,3.9,.14);
        }
        piece(s,'box',0x505f58,0,3.99,-.30,7.55,.25,2.65);
        piece(s,'box',0xccb78b,0,4.17,-.30,7.75,.14,2.8);
        piece(s,'box',0xffdf9c,0,3.84,.77,7.23,.075,.12,0,0,0,'light');
        piece(s,'box',0x263f3e,0,3.22,-.44,6.80,1.14,.16);
        fascia(s,0,3.22,-.35,6.72,.98,'CHECK-IN   /   值机','#243c3d','#f0e3ba');
        // The freestanding number is wide enough to read before passing the desks.
        const marker=-side*2.45;
        piece(s,'box',0x9a7657,marker,4.46,-.46,2.45,.38,.74);
        twoGlyphs(s,num,marker-.98,4.63,-.43,1.33,0xf0d39a);
        for(const x of [-2.7,0,2.7]){
          for(const z of [2.65,4.1]){
            piece(s,'tube',0x536865,x,.055,z,.39,.09,.39);
            piece(s,'tube',0x7e8c86,x,.54,z,.065,.98,.065);
            piece(s,'tube',0x3e514e,x,1.01,z,.125,.16,.125);
          }
          beam(s,[x,.94,2.65],[x,.94,4.1],.065,.09,0x4e6260,'finish');
        }
        traveller(s,.13,-.70,0,wardrobe.agent,'desk',1.04);
        traveller(s,-1.3,2.58,Math.PI-.20,wardrobe.visitor,'luggage',1.04);
        if(num!=='02')traveller(s,1.22,3.75,Math.PI-.26,wardrobe.reader,'phone',.98);
      });
      furnishingContacts.push({s,x:originX,z:-s,w:9.2,d:5.8});
    }
    island(19,-1,'01'); island(59,1,'02'); island(96,-1,'03');

    // The baggage-drop return belt sits outside the driving lane. Shell, slats and
    // cases share the same two straight runs and semicircular end drums.
    function baggageBelt(s){
      const group=new T.Group(), half=3.6, radius=1.24, arc=Math.PI*radius;
      const loop=4*half+2*arc, segments=96, bags=5;
      group.position.set(center(s)+10.5,0,-s);group.rotation.y=-.30;
      block(s).group.add(group);
      function point(along,r){
        let u=(along%loop+loop)%loop;
        if(u<2*half)return [r,-half+u,0];
        u-=2*half;
        if(u<arc){const a=u/radius;return [r*Math.cos(a),half+r*Math.sin(a),-a];}
        u-=arc;
        if(u<2*half)return [-r,half-u,-Math.PI];
        const a=(u-2*half)/radius;
        return [-r*Math.cos(a),-half-r*Math.sin(a),-Math.PI-a];
      }
      function band(inner,outer,heightA,heightB,tint,metal){
        const pos=[],indices=[];
        for(let i=0;i<=segments;i++){
          const u=i*loop/segments,a=point(u,inner),b=point(u,outer);
          pos.push(a[0],heightA,a[1],b[0],heightB,b[1]);
          if(i){const n=i*2;indices.push(n-2,n,n-1,n-1,n,n+1);}
        }
        const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
        geo.setIndex(indices);geo.computeVertexNormals();
        group.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:tint,metalness:metal,roughness:.42,side:T.DoubleSide})));
      }
      band(1.83,1.83,.12,.72,0x677c77,.57);
      band(1.83,1.75,.72,.8,0xc9c9ad,.64);
      band(.70,1.75,.91,.80,0x353f41,.16);
      band(.02,.70,.94,.94,0x7d938b,.47);
      const slats=new T.InstancedMesh(shapes.box,surfaces.alloy,segments);
      for(let i=0;i<segments;i++)slats.setColorAt(i,color.setHex(i%8===0?0xa19d83:0x59645f));
      const cargo=new T.InstancedMesh(shapes.box,surfaces.finish,bags*8);
      const shades=[0xa95035,0x547c80,0xcd943e,0x534955,0x698567];
      const bagParts=[[0,.32,0,.69,.49,1.06], [0,.56,0,.71,.035,1.02],
        [0,.575,-.28,.705,.027,.075],[0,.575,.28,.705,.027,.075],
        [0,.604,.04,.22,.035,.10],[.23,.602,.18,.16,.018,.25],
        [-.24,.075,-.34,.10,.12,.15],[.24,.075,.34,.10,.12,.15]];
      for(let i=0;i<bags;i++)[shades[i],shades[i],0xd8c599,0xd8c599,0x333d3b,0xf0e8cd,0x39413f,0x39413f]
        .forEach((tint,j)=>cargo.setColorAt(i*8+j,color.setHex(tint)));
      for(const mesh of [slats,cargo]){
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.7,0),6);
        group.add(mesh);
      }
      const bx=group.position.x;
      piece(s,'box',0x53655f,bx,2.14,-s,.13,2.6,.13);
      piece(s,'box',0x263c3b,bx,3.28,-s,3.85,.87,.16);
      signFace(s,bx,3.28,-s+.087,3.79,.81,(g,w,h)=>{
        g.fillStyle='#233b3a';g.fillRect(0,0,w,h);g.fillStyle='#ebbc62';g.fillRect(0,0,92,h);
        g.fillStyle='#253c39';g.font='bold 51px Arial';g.fillText('04',15,70);
        g.fillStyle='#fff4d9';g.font='bold 34px Arial';g.fillText('Bag drop',111,49);
        g.fillStyle='#d1ded4';g.font='23px Microsoft YaHei';g.fillText('行李托运',113,84);
      },0,480,104);
      const base=new T.Object3D(),matrix=new T.Matrix4();
      furnishingContacts.push({s,x:bx,z:-s,w:4.3,d:11,yaw:-.30});
      let sampled=-1;
      return function(time,carS){
        if(carS>s+26 || Math.abs(time-sampled)<1/30)return;
        sampled=time;
        for(let i=0;i<segments;i++){
          const [x,z,yaw]=point(i*loop/segments+time*.88,radius);
          dummy.position.set(x,.865,z);dummy.rotation.set(0,yaw,-.10,"YXZ");dummy.scale.set(1.01,.012,.021);
          dummy.updateMatrix();slats.setMatrixAt(i,dummy.matrix);
        }
        for(let i=0;i<bags;i++){
          const [x,z,yaw]=point(i*loop/bags+time*.88,radius);
          base.position.set(x,.876,z);base.rotation.y=yaw+(i%2?.12:-.09);base.updateMatrix();
          bagParts.forEach(([dx,y,dz,w,h,d],j)=>{
            dummy.position.set(dx,y,dz);dummy.rotation.set(0,0,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
            cargo.setMatrixAt(i*8+j,matrix.multiplyMatrices(base.matrix,dummy.matrix));
          });
        }
        slats.instanceMatrix.needsUpdate=cargo.instanceMatrix.needsUpdate=true;
      };
    }
    const moveBelt=baggageBelt(35);

    function cafe(s,side) {
      const x=center(s)+side*12.25;
      install(x,-s,-side*.30,1,()=>{
        piece(s,'box',0x998f7f,0,.095,0,7.7,.19,6.0);
        piece(s,'box',0x675345,0,1.66,-2.4,7.35,3.31,.28);
        for(let k=0;k<22;k++) {
          piece(s,'box',[0x916542,0xaa7950,0x865e44][k%3],-3.44+k*.327,1.88,-2.23,.15,3.25,.12);
        }
        for(const edge of [-1,1]){
          piece(s,'box',0x826344,edge*3.43,1.97,.46,.18,3.76,5.2);
          piece(s,'box',0x426858,edge*3.55,2.05,.47,.10,3.9,5.28);
        }
        piece(s,'box',0x5d604b,0,4.04,.28,7.72,.36,6.27);
        piece(s,'box',0x304c43,0,3.77,3.11,7.56,.76,.22);
        fascia(s,0,3.76,3.232,7.44,.66,'SORA  COFFEE','#344f44','#ffedd3');
        piece(s,'box',0xf3d29b,0,3.35,3.07,7.35,.045,.1,0,0,0,'light');
        piece(s,'box',0xbca57e,0,.65,1.85,6.98,1.11,1.00);
        for(let k=0;k<33;k++) {
          piece(s,'box',[0x986b47,0xb98e62,0xa27951][k%3],-3.30+k*.207,.66,2.38,.135,1.03,.07);
        }
        piece(s,'box',0xe6dcc4,0,1.24,1.87,7.10,.15,1.18);
        // Open pastry case with rails, two trays, individual baked goods.
        for(const dx of [-.91,.91]) for(const dz of [-.35,.35])
          piece(s,'box',0xa2a89a,-1.8+dx,1.63,1.76+dz,.042,.64,.04);
        piece(s,'box',0x9badaa,-1.8,1.57,1.76,1.86,.045,.73);
        piece(s,'box',0x83b2aa,-1.8,1.65,2.105,1.85,.67,.023,0,0,0,'glazing');
        piece(s,'box',0x738b84,-1.8,1.99,1.76,1.94,.05,.79);
        for(let i=0;i<6;i++) piece(s,'round',i%2?0xc18a4a:0xd59c5b,-2.36+(i%3)*.54,1.65,1.60+Math.floor(i/3)*.31,.4,.17,.27);
        piece(s,'box',0xc5ba9e,.60,1.58,1.50,1.13,.67,.65);
        piece(s,'box',0x455b54,.60,1.53,1.84,.96,.33,.04);
        for(const dx of [-.25,.25]){
          piece(s,'tube',0xe3d3b3,.60+dx,1.38,1.92,.16,.21,.16);
          piece(s,'tube',0xd2a872,.60+dx,1.70,1.89,.065,.14,.065);
        }
        for(const sx of [-2.25,0,2.25]) {
          piece(s,'tube',0x4c4b3e,sx,3.09,.72,.029,1.18,.029);
          piece(s,'pot',0xb08d55,sx,2.57,.72,.55,.25,.55);
          piece(s,'tube',0xffde9a,sx,2.43,.72,.40,.04,.40,0,0,0,'light');
        }
        for(const dx of [1.66,2.12,2.60]) piece(s,'pot',0xe9d9bc,dx,1.44,1.94,.22,.24,.22);
        traveller(s,.25,1.05,.18,wardrobe.barista,'serve',1.06);
        traveller(s,2.2,3.10,Math.PI+.16,wardrobe.walker,'phone',1.04);
      });
      furnishingContacts.push({s,x,z:-s,w:9,d:7.2});
      // Side-by-side bistro tables and split backs instead of more terminal chairs.
      for(const [offset,depth] of [[9,11.7],[14,13.3],[18,11.1]]){
        const bay=s+offset,bx=center(bay)+side*depth;
        piece(bay,'tube',0xb5986e,bx,.86,-bay,1.22,.09,1.22);
        piece(bay,'tube',0x536661,bx,.44,-bay,.09,.82,.09);
        piece(bay,'tube',0x71817c,bx,.065,-bay,.56,.08,.56);
        for(const dz of [-.88,.88]){
          piece(bay,'pot',0xa9794e,bx,.48,-bay+dz,.55,.12,.52);
          piece(bay,'box',0xa07652,bx,.77,-bay+dz*1.16,.48,.52,.07);
          for(const dx of [-.16,.16]) piece(bay,'box',0x5f6359,bx+dx,.25,-bay+dz,.055,.42,.052);
        }
        if(offset!==14)traveller(bay,bx,-bay+.88,Math.PI,offset===9?wardrobe.visitor:wardrobe.reader,'coffee',1);
      }
    }
    cafe(171,-1);

    function bookstall(s) {
      const side=1,x=center(s)+12;
      install(x,-s,-.24,1,()=>{
        piece(s,'box',0x735c49,0,.08,0,7.7,.16,5.5);
        piece(s,'box',0x713f36,0,1.65,-2.25,7.45,3.3,.25);
        piece(s,'box',0x835244,0,3.47,-.05,7.77,.26,5.52);
        piece(s,'box',0x6b4439,0,3.22,2.68,7.75,.65,.19);
        fascia(s,0,3.22,2.79,7.58,.53,'PAPERBACK   /   书刊','#724c40','#f4e5cb');
        const cover=[0xb17e4f,0xbc9a71,0x5f834f,0xbd805c,0x668b95,0xcdac66,0x986954];
        for(let tier=0;tier<3;tier++){
          for(let shelf=0;shelf<3;shelf++){
            const cx=(shelf-1)*2.27,y=.52+tier*.76;
            piece(s,'box',0xb7956b,cx,y,-1.63,2.17,.10,.76);
            for(let j=0;j<7;j++){
              const bx=cx-.85+j*.277, bh=.31+(j%3)*.073;
              piece(s,'box',cover[(j*3+tier+shelf)%cover.length],bx,y+bh*.5+.06,-1.51,.20,bh,.28,0,0,(j%3-1)*.035);
            }
          }
        }
        for(const cx of [-2.4,.05,2.5]){
          piece(s,'box',0x92684c,cx,.57,.88,1.95,1.03,1.36);
          piece(s,'box',0xd4b387,cx,1.13,.89,2.07,.09,1.45);
          for(let j=0;j<4;j++){
            const px=cx+(j%2-.5)*.72,pz=.59+Math.floor(j/2)*.57;
            piece(s,'box',0xdccfb3,px,1.22,pz,.58,.10,.41);
            piece(s,'box',cover[(j+Math.round(cx*4)+16)%7],px,1.285,pz,.58,.025,.41);
          }
        }
        for(const cx of [-3.62,3.62]) piece(s,'box',0xb5926b,cx,1.65,.53,.14,3.2,4.15);
        traveller(s,-1.58,2.23,Math.PI+.29,wardrobe.reader,'phone',.98);
      });
      furnishingContacts.push({s,x,z:-s,w:9,d:6.3});
    }
    bookstall(246);
    // Hanging oval timber soffits give the retail concourse a lower, warmer scale.
    for(const [s,side,span] of [[160,-1,19],[234,1,21],[298,-1,15]]) {
      const x=center(s)+side*6.5;
      for(let i=0;i<23;i++){
        const a=(i-11)/11, half=2.4+5.4*Math.sqrt(Math.max(0,1-a*a));
        piece(s,'box',wood[i%wood.length],x+a*4.7,6.75+.18*a*a,-s,.19,.49,half*span/8);
      }
      for(const dx of [-2.6,2.6]) for(const dz of [-4.3,4.3])
        beam(s,[x+dx,6.88,-s+dz],[x+dx,elevation(Math.abs(side*6.5+dx)),-s+dz],.039,.039,0x657270);
    }
    // Bend boards are placed on the outside approach and face arriving traffic.
    for(const [s,direction] of [[44,-1],[143,1],[252,-1],[354,1]]) {
      const x=center(s)-direction*7.8,z=-s;
      piece(s,'box',0x68817b,x,.77,z,.085,1.50,.095);
      piece(s,'box',0x294947,x,1.56,z,2.1,.86,.10);
      for(let k=-1;k<=1;k++){
        const cx=x+k*.52;
        beam(s,[cx-direction*.12,1.83,z+.062],[cx+direction*.16,1.55,z+.062],.079,.053,0x96e2c5,'light');
        beam(s,[cx+direction*.16,1.55,z+.062],[cx-direction*.12,1.28,z+.062],.079,.053,0x96e2c5,'light');
      }
    }
    // The last concourse has its own shell. Lighter trussed portals, close glazing
    // and the visible apron give a genuinely different horizon after the bend.
    const bayLength=9, halfBridge=8.8, eave=5.85;
    for(const s of route.bridgeJoints.filter(s=>s<510)){
      piece(s,'box',0x616f6c,center(s),.015,-s,halfBridge*2,.018,.115);
      for(const ds of [-.088,.088])piece(s,'box',0xb8c3b6,center(s),.015,-s+ds,halfBridge*2,.014,.038,0,0,0,'alloy');
    }
    function glassSpan(s,next,side,offset,y,height,tint,surface,thickness) {
      const ax=center(s)+side*offset, bx=center(next)+side*offset;
      const ds=next-s, dx=bx-ax, length=Math.hypot(ds,dx);
      piece(s,'box',tint,(ax+bx)/2,y,-(s+next)/2,thickness,height,length,
        0,-Math.atan2(dx,ds),0,surface);
    }
    for(let s=bridgeStart,i=0; s<546; s+=bayLength,i++){
      const next=Math.min(546,s+bayLength),mid=(s+next)/2, ax=center(s), bx=center(next), mx=(ax+bx)/2;
      for(const side of [-1,1]){
        const x=ax+side*halfBridge,nx=bx+side*halfBridge;
        glassSpan(s,next,side,halfBridge,.19,.38,0x849993,'alloy',.32);
        glassSpan(s,next,side,halfBridge,3.0,5.3,i%3===0?0x87b2b5:0xc0dace,'glazing',.034);
        glassSpan(s,next,side,halfBridge-.09,1.06,.065,0xb2c3b8,'alloy',.07);
        glassSpan(s,next,side,halfBridge,eave,.30,0x879d98,'alloy',.31);
        piece(s,'box',0x829992,x,2.97,-s,.24,5.62,.25,0,0,0,'alloy');
        const low=[x,.4,-s],apex=[mx+side*halfBridge,eave-.22,-mid],lowEnd=[nx,.4,-next];
        beam(s,low,apex,.18,.20,0xd2dacf);
        beam(s,apex,lowEnd,.18,.20,0xd2dacf);
        piece(s,'box',0x728c88,apex[0],apex[1],apex[2],.28,.38,.38,0,0,0,'alloy');
        beam(s,[x,eave-.12,-s],[ax+side*3.0,6.84,-s],.26,.25,0xb1c0b5);
        const roofX=mx+side*5.56;
        piece(s,'box',i%3===0?0xbac9c3:0xcad3c8,roofX,6.4,-mid,
          6.62,.14,next-s+.1,0,0,-side*.17);
        beam(s,[ax+side*2.76,6.94,-s],[bx+side*2.76,6.94,-next],.13,.18,0x819996);
        beam(s,[ax+side*5.97,6.11,-s-.7],[bx+side*5.97,6.11,-next+.7],.065,.07,0xffe7b4,'light');
      }
      beam(s,[ax-2.9,6.91,-s],[ax+2.9,6.91,-s],.12,.13,0x91a79f);
      for(const side of [-1,1]) for(const j of [-1,1]){
        const x=ax+side*halfBridge-side*.16;
        piece(s,'round',0x627a77,x,eave-.28,-s+j*.085,.12,.085,.085,0,0,0,'alloy');
      }
    }
    for(const s of [354,429]){
      const x=center(s);
      for(const side of [-1,1]){
        beam(s,[x+side*8.2,.06,-s],[x+side*8.2,5.12,-s],.34,.53,0x55736e);
        beam(s,[x+side*8.2,5.12,-s],[x+side*5.95,6.29,-s],.35,.50,0x57736d);
      }
      piece(s,'box',0x65817a,x,6.22,-s,12.15,.44,.55);
    }
    function boardingPortal(s) {
      const x=center(s);
      install(x,-s,0,1,()=>{
        // Two full-height jambs and a deep lintel frame the actual finish line.
        for(const side of [-1,1]) {
          piece(s,'box',0x315851,side*7.74,2.60,-.32,1.48,5.20,2.18,0,0,0,'alloy');
          piece(s,'box',0xa8b8a7,side*7.74,.19,.15,1.64,.38,2.47,0,0,0,'alloy');
          piece(s,'box',0xd8bd79,side*7.01,2.28,.75,.095,4.30,.080,0,0,0,'light');
          for(let k=0;k<5;k++)
            piece(s,'box',0x729287,side*(7.23+k*.20),2.38,.809,.055,4.05,.04);
        }
        piece(s,'box',0x2d4d49,0,5.15,-.02,16.95,1.61,2.9,0,0,0,'alloy');
        piece(s,'box',0x759086,0,6.04,-.01,17.20,.19,3.15,0,0,0,'alloy');
        piece(s,'box',0xf5d590,0,4.29,1.26,15.47,.065,.13,0,0,0,'light');
        twoGlyphs(s,'A7',-4.13,4.51,1.45,1.25,0xf2d18b);
        piece(s,'box',0x8b9e87,-1.18,5.15,1.459,.043,1.14,.026);
        fascia(s,2.32,5.20,1.45,5.93,.80,'BOARDING   /   登机口','#294b45','#e9e4c9');
        for(const side of [-1,1]){
          piece(s,'box',0x758b7f,side*7.52,1.36,1.37,.77,.37,.39);
          piece(s,'box',0x90d8b5,side*7.52,1.55,1.39,.54,.039,.21,0,0,0,'light');
        }
      });
    }
    boardingPortal(510);
    // The transfer building opens onto the apron service road.
    {
      const s=537,x=center(s),z=-s;
      for(const side of [-1,1]){
        piece(s,'box',0x9db0a6,x+side*8.05,2.68,z,1.36,5.35,.23);
        piece(s,'box',0x66837d,x+side*8.05,3.01,z+.13,1.14,2.82,.047);
      }
      piece(s,'box',0x8b9f94,x,4.78,z,17.1,1.18,.38);
      piece(s,'box',0xbed9c5,x,4.22,z+.16,3.70,.08,.19,0,0,0,'light');
    }
    for (const side of [-1,1]) {
      const x = center(510) + side*6.7;
      piece(510,'box',0xf6d48e,x,2.5,-510,0.23,5.0,0.30);
    }
    for (let i=0;i<22;i++) for(let j=0;j<2;j++){
      piece(510,'box',(i+j)%2?0xc0d5c7:0x49665f,center(510)+(i-10.5)*0.60,0.022,-510+j*0.45,0.60,0.03,0.45);
    }

    // Beyond the glass: a layered apron, aircraft with swept wings and tail fins.
    const apron = new T.Mesh(new T.PlaneGeometry(1000,800), new T.MeshStandardMaterial({color:0x899c9f,roughness:0.89}));
    apron.rotation.x=-Math.PI/2; apron.position.set(0,-0.13,-164); root.add(apron);
    for (let s=-30; s<end; s+=14) {
      for (const side of [-1,1]) {
        piece(s,'box',0xedc36e,center(s)+side*28,-0.10,-s,0.16,0.024,9);
      }
    }
    const airframeMaterials = new Map();
    const fuselageProfile=[[-12.6,.02],[-12.25,.56],[-11.55,1.02],[-10.55,1.39],
      [-8.7,1.55],[-6.8,1.60],[4.9,1.60],[7.5,1.47],[9.20,1.16],[11,.65],[12.2,.19],[12.6,.025]];
    shapes.fuselage=new T.LatheGeometry(fuselageProfile.map(([d,r])=>new T.Vector2(r,d)),40);
    // Three panes on each side follow the curved nose. The gaps expose the actual fuselage mullions.
    const glassPos=[],glassNormals=[];
    function windscreenPoint(side,u,v){
      const z=-12.04+2.52*u**1.34+v*(.86+.19*u);
      const t=(.024+1.27*u)*(1-v)+(.024+1.01*u)*v;
      const i=fuselageProfile.findIndex(p=>p[0]>z),[z0,r0]=fuselageProfile[i-1],[z1,r1]=fuselageProfile[i];
      const slope=(r1-r0)/(z1-z0),r=r0+slope*(z-z0)+.017;
      const n=new T.Vector3(side*Math.sin(t),Math.cos(t),-slope).normalize();
      return {p:[r*side*Math.sin(t),r*Math.cos(t),z],n:n.toArray()};
    }
    for(const side of [-1,1])for(const [lo,hi] of [[.015,.376],[.394,.711],[.734,.987]]){
      for(let k=0;k<5;k++)for(let row=0;row<4;row++){
        const a=lo+(hi-lo)*k/5,b=lo+(hi-lo)*(k+1)/5;
        const v=row/4,next=(row+1)/4;
        const points=[windscreenPoint(side,a,v),windscreenPoint(side,b,v),windscreenPoint(side,b,next),windscreenPoint(side,a,next)];
        for(const j of (side===1?[0,2,1,0,3,2]:[0,1,2,0,2,3])){
          glassPos.push(...points[j].p);glassNormals.push(...points[j].n);
        }
      }
    }
    shapes.windscreen=new T.BufferGeometry();shapes.windscreen.setAttribute('position',new T.Float32BufferAttribute(glassPos,3));
    shapes.windscreen.setAttribute('normal',new T.Float32BufferAttribute(glassNormals,3));
    const tailProfile=new T.Shape();
    tailProfile.moveTo(0,0); tailProfile.lineTo(3.35,.33); tailProfile.lineTo(3.47,5.05);
    tailProfile.lineTo(2.52,5.22); tailProfile.lineTo(.03,.63); tailProfile.closePath();
    shapes.tailFin=new T.ExtrudeGeometry(tailProfile,{depth:.19,bevelEnabled:true,bevelSize:.045,bevelThickness:.045,bevelSegments:1});
    function polygonSolid(s, outline, low, high, tint) {
      const pos=[], idx=[], n=outline.length;
      for(const y of [low,high]) for(const [x,z] of outline) pos.push(x,y,z);
      for(let i=1;i<n-1;i++) idx.push(0,i,i+1,n,n+i+1,n+i);
      for(let i=0;i<n;i++){const j=(i+1)%n; idx.push(i,j,j+n,i,j+n,i+n);}
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
      if(!airframeMaterials.has(tint))
        airframeMaterials.set(tint,new T.MeshStandardMaterial({color:tint,roughness:0.43,side:T.DoubleSide}));
      const mesh = new T.Mesh(geo,airframeMaterials.get(tint));
      if(localFrame) mesh.applyMatrix4(localFrame);
      block(s).group.add(mesh);
    }
    function aircraft(s, side, tailColor, distance=42, yaw=0, scale=1) {
      install(center(s)+side*distance,-s,yaw,scale,()=>{
      // The apron is 0.13 m below the concourse; settle the undercarriage onto it.
      localFrame.elements[13]=-.13-.035*scale;
      const x=0,z=0,y=3.1;
      piece(s,'fuselage',0xe7e9de,x,y,z,1,1,1,Math.PI/2,0,0,'alloy');
      piece(s,'windscreen',0x304c5b,x,y,z,1,1,1,0,0,0,'alloy');
      for(const sg of [-1,1]){
        // Wing leads sweep back from the cabin, tapering towards the tips.
        const extent=sg*11;
        polygonSolid(s,[[x+sg*0.85,z-2],[x+extent,z+3.8],[x+extent,z+4.5],[x+sg*1.15,z+2.9]],y-0.61,y-0.42,0xd3dcda);
        polygonSolid(s,[[x+sg*0.36,z+8.1],[x+sg*4.45,z+10.55],[x+sg*4.20,z+11.12],[x+sg*0.2,z+10.12]],y+0.06,y+0.20,0xd2dddc);
        const ex=x+sg*5.0, ez=z+0.23;
        piece(s,'round',0xdfebe7,ex,y-1.16,ez,1.54,1.56,3.1,0,0,0,'alloy');
        piece(s,'tube',0x35494e,ex,y-1.17,ez-1.03,1.16,0.22,1.16,Math.PI/2,0,0);
        piece(s,'tube',0x24343a,x+sg*1.35,0.38,z+2.0,0.65,0.27,0.65,0,0,Math.PI/2);
        piece(s,'tube',0x7c8a87,x+sg*1.496,0.38,z+2.0,.36,.045,.36,0,0,Math.PI/2,'alloy');
        piece(s,'box',0x9badaa,x+sg*1.35,1.06,z+2.0,0.15,1.25,0.15);
        for(let j=0;j<22;j++){
          const dz=-7.9+j*0.69;
          const radius=1.57-Math.pow(Math.max(0,Math.abs(dz)-6.5),2)*.015;
          piece(s,'round',0x4d686e,x+sg*radius,y+0.34,z+dz,0.11,0.26,0.20);
        }
        piece(s,'box',0x6d8c8a,x+sg*1.5,y+.17,z-7.12,.036,1.21,.60,0,0,0,'alloy');
        piece(s,'box',0xd0dacf,x+sg*1.53,y+.12,z-7.12,.042,1.03,.48,0,0,0,'alloy');
      }
      piece(s,'tailFin',tailColor,.095,y+.57,z+7.58,1,1,1,0,-Math.PI/2);
      for(const sg of [-1,1])
        beam(s,[x+sg*.14,y+1.9,z+9.04],[x+sg*.14,y+2.75,z+10.52],.105,.105,0xe7dab1,'finish');
      for(const side of [-1,1]){
        piece(s,'tube',0x324348,x+side*.16,.31,z-7.5,.55,.19,.55,0,0,Math.PI/2);
        piece(s,'tube',0x98a39b,x+side*.263,.31,z-7.5,.27,.032,.27,0,0,Math.PI/2,'alloy');
        beam(s,[x,.98,z-7.68],[x+side*.16,.31,z-7.5],.075,.09,0xa0a8a1);
      }
      piece(s,'box',0xacb7b9,x,1.06,z-7.5,0.14,1.65,0.15);
      const at=new T.Vector3(.66,0,.45).applyMatrix4(localFrame);
      furnishingContacts.push({s,x:at.x,z:at.z,w:6.6*scale,d:25.2*scale,y:-.114,yaw});
      furnishingContacts.push({s,x:at.x,z:at.z+1.3*scale,w:20.3*scale,d:5.4*scale,y:-.111,yaw});
      for(const [dx,dz] of [[-1.35,2],[1.35,2],[0,-7.5]]){
        const p=new T.Vector3(dx,0,dz).applyMatrix4(localFrame);
        furnishingContacts.push({s,x:p.x,z:p.z,w:1.7*scale,d:1.6*scale,y:-.10});
      }
      });
    }
    [[26,1,0x50849a],[91,-1,0xcb934d],[184,1,0x497c8d],[279,-1,0x608d87],
      [402,-1,0x388479,26,-.90,1.24],[478,1,0x98634b,25,.87,1.48]].forEach(a=>aircraft(...a));
    // The telescopic arm meets the aircraft beside the glass boarding passage.
    for(const [s,side] of [[397,-1],[471,1]]){
      const x=center(s),z=-s;
      for(const [offset,length,w] of [[12.0,6.5,3.0],[16.8,3.6,2.75]]){
        piece(s,'box',0x9aaea9,x+offset*side,2.38,z,length,.27,w);
        piece(s,'box',0xb3c4bd,x+offset*side,4.58,z,length,.23,w+.12);
        for(const ed of [-1,1]){
          piece(s,'box',0x8aadae,x+offset*side,3.51,z+ed*w*.46,length,1.92,.045,0,0,0,'glazing');
          for(let j=0;j<=3;j++){
            const bx=x+side*(offset+(j/3-.5)*length);
            piece(s,'box',0x829b96,bx,3.48,z+ed*w*.46,.11,2.08,.10,0,0,0,'alloy');
          }
        }
      }
      piece(s,'box',0x647c77,x+side*17.6,1.35,z,.29,1.9,.33);
      for(const ed of [-1,1])
        piece(s,'tube',0x435653,x+side*17.6,.36,z+ed*.42,.68,.24,.68,Math.PI/2);
      // Ground service tug and its pair of hitched luggage dollies.
      install(x+side*17.0,z+8,-side*.42,1,()=>{
        piece(s,'box',0xc99c50,0,.67,0,1.25,.74,2.1);
        piece(s,'box',0xd0c9ac,0,1.39,-.38,1.08,.93,1.03);
        piece(s,'box',0x5b7c7c,0,1.56,.15,.96,.49,.025);
        piece(s,'box',0xe1dabb,0,1.89,-.38,1.21,.12,1.13);
        for(const ox of [-.61,.61]) for(const oz of [-.68,.69])
          piece(s,'tube',0x394647,ox,.33,oz,.55,.18,.55,0,0,Math.PI/2);
        for(const dz of [3.56,6.72]){
          piece(s,'box',0x697d76,0,.58,dz,1.45,.23,2.39);
          piece(s,'box',0x8d9c8f,0,.44,dz-1.40,.09,.11,1.02);
          for(const ox of [-.64,.64]) for(const oz of [-.62,.62])
            piece(s,'tube',0x45504f,ox,.28,dz+oz,.43,.16,.43,0,0,Math.PI/2);
          for(const [ox,oz,tint] of [[-.27,-.38,0xa47d52],[.25,-.31,0x66877f],[0,.45,0x9f6954]])
            piece(s,'box',tint,ox,.99,dz+oz,.54,.62,.71);
        }
      });
    }
    for (let s=-24; s<end; s+=68) {
      for(const side of [-1,1]){
        const x=center(s)+side*103,z=-s;
        piece(s,'box',0xc4d2d1,x,2.7,z,14,5.5,43);
        piece(s,'box',0x8fa4aa,x,4.0,z,14.15,1.25,42.4);
        piece(s,'box',0xd0d9d7,x,5.62,z,15.5,0.38,44.6);
      }
    }

    // Low blue hills behind the apron separate the pale aircraft from the sky.
    for (const side of [-1,1]) {
      const vertices=[], triangles=[];
      for(let s=-140,i=0;s<=680;s+=10,i++){
        const x=side*(112+Math.sin(s*.041)*3);
        const y=11+Math.sin(s*.027)*3.0+Math.sin(s*.076+0.3)*1.6+Math.cos(s*.13)*.9;
        vertices.push(x,-1,-s,x,y,-s);
        if(i){const p=2*i-2;triangles.push(p,p+1,p+2,p+1,p+3,p+2);}
      }
      const ridge=new T.BufferGeometry(); ridge.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      ridge.setIndex(triangles);
      root.add(new T.Mesh(ridge,new T.MeshBasicMaterial({color:0x819fa4,side:T.DoubleSide})));
    }
    const cloudCanvas=document.createElement('canvas');
    cloudCanvas.width=256; cloudCanvas.height=64;
    const clouds=cloudCanvas.getContext('2d');
    clouds.scale(1,0.54);
    for(const [x,y,r] of [[39,70,27],[69,62,33],[104,48,40],[136,50,34],[167,63,32],[201,69,23]]){
      const mist=clouds.createRadialGradient(x,y,r*0.12,x,y,r);
      mist.addColorStop(0,'rgba(245,248,237,.68)'); mist.addColorStop(.57,'rgba(243,246,238,.41)');
      mist.addColorStop(1,'rgba(240,246,240,0)');
      clouds.fillStyle=mist; clouds.fillRect(x-r,y-r,r*2,r*2);
    }
    const cloudMaterial=new T.SpriteMaterial({map:new T.CanvasTexture(cloudCanvas),transparent:true,depthWrite:false,opacity:.70});
    for(let s=-38,i=0;s<end+55;s+=75,i++){
      const cloud=new T.Sprite(cloudMaterial), side=i%2?1:-1;
      cloud.position.set(side*(84+i%3*7),17+i%3*3.2,-s);
      cloud.scale.set(36+i%3*5,8.2,1); block(s).group.add(cloud);
    }

    const outside=buildOutdoorRoute({root,route,block,piece,beam,install,aircraft,fascia,shapes,vista,contacts:furnishingContacts});
    // Soft contact imprints, including a small one beneath every obstacle.
    const shadowCanvas=document.createElement('canvas');
    shadowCanvas.width=shadowCanvas.height=64;
    const ctx=shadowCanvas.getContext('2d'), shade=ctx.createRadialGradient(32,32,1,32,32,32);
    shade.addColorStop(0,'rgba(28,39,42,.58)'); shade.addColorStop(0.53,'rgba(38,47,49,.31)'); shade.addColorStop(1,'rgba(49,53,51,0)');
    ctx.fillStyle=shade; ctx.fillRect(0,0,64,64);
    const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
    const shadowGeometry=new T.PlaneGeometry(1,1);
    const contactBatches=new Map();
    for(const contact of furnishingContacts){
      const owner=block(contact.s);
      if(!contactBatches.has(owner)) contactBatches.set(owner,[]);
      contactBatches.get(owner).push(contact);
    }
    for(const [owner,contacts] of contactBatches){
      const imprints=new T.InstancedMesh(shadowGeometry,shadowMaterial,contacts.length);
      contacts.forEach((contact,i)=>{
        dummy.position.set(contact.x,contact.y ?? 0.019,contact.z);
        dummy.rotation.set(-Math.PI/2,contact.yaw || 0,0,'YXZ');
        dummy.scale.set(contact.w,contact.d,1); dummy.updateMatrix();
        imprints.setMatrixAt(i,dummy.matrix);
      });
      imprints.computeBoundingSphere(); owner.group.add(imprints);
    }
    const hazardPieces=[],matCache=new Map(),geoCache=new Map();
    function hazardPart(group,geo,tint,x,y,z,w,h,d,rz=0,rx=0){
      if(!matCache.has(tint)) matCache.set(tint,ApronWorks.shade(new T.MeshStandardMaterial({color:tint,roughness:0.52,metalness:0.055})));
      const m=new T.Mesh(geo,matCache.get(tint)); m.position.set(x,y,z); m.scale.set(w,h,d); m.rotation.set(rx,0,rz); group.add(m);
      return m;
    }
    function coneSegment(r1,r2,h) {
      const key=[r1,r2,h].join('/');
      if(!geoCache.has(key)) geoCache.set(key,new T.CylinderGeometry(r1,r2,h,16));
      return geoCache.get(key);
    }
    // A shallow bevel catches the overhead strip lights as the case tumbles.
    const shellOutline=new T.Shape();
    shellOutline.moveTo(-.40,-.46);shellOutline.lineTo(.40,-.46);shellOutline.quadraticCurveTo(.48,-.46,.48,-.37);
    shellOutline.lineTo(.48,.37);shellOutline.quadraticCurveTo(.48,.46,.40,.46);shellOutline.lineTo(-.40,.46);
    shellOutline.quadraticCurveTo(-.48,.46,-.48,.37);shellOutline.lineTo(-.48,-.37);
    shellOutline.quadraticCurveTo(-.48,-.46,-.40,-.46);
    const caseShell=new T.ExtrudeGeometry(shellOutline,{depth:.85,bevelEnabled:true,bevelSegments:2,bevelSize:.028,bevelThickness:.039,curveSegments:4});
    caseShell.center();
    for(const obstacle of obstacles){
      const g=new T.Group(), s=obstacle.s, r=obstacle.radius||0.52;
      g.position.set(center(s)+(obstacle.x||0),0.036,-s); block(s).group.add(g);
      let beacon=null;
      if(obstacle.type==='trolley'){
        const bed=0.44;
        hazardPart(g,shapes.box,0x687e77,0,bed,0,2.16,.17,1.08);
        hazardPart(g,shapes.box,0xb99252,0,bed+.12,.005,2.12,.105,1.01);
        for(const dx of [-.77,.77])for(const dz of [-.50,.50]){
          hazardPart(g,shapes.tube,0x374343,dx,.22,dz,.43,.16,.43,0,Math.PI/2);
          hazardPart(g,shapes.tube,0xa3afa3,dx,.22,dz*1.17,.22,.023,.22,0,Math.PI/2);
        }
        for(const dx of [-.97,.97]) for(const dz of [-.43,.43])
          hazardPart(g,shapes.box,0x566e66,dx,.84,dz,.049,.70,.049);
        for(const dx of [-.97,.97])
          hazardPart(g,shapes.box,0x788d81,dx,1.18,0,.053,.06,.91);
        for(const dz of [-.44,.44]) {
          hazardPart(g,shapes.box,0x80988b,0,.76,dz,1.98,.035,.039);
          hazardPart(g,shapes.box,0xd6a04d,0,.48,dz*1.24,1.35,.074,.027);
        }
        for(const [dx,h,tint] of [[-.47,.70,0x976143],[.40,.89,0x49736e]]){
          hazardPart(g,shapes.box,tint,dx,.63+h*.5,0,.74,h,.70);
          hazardPart(g,shapes.box,0xceb983,dx,.63+h*.5,.356,.088,h+.015,.020);
          hazardPart(g,shapes.box,0xceb983,dx,.64+h,0,.089,.024,.72);
          hazardPart(g,shapes.box,0x495652,dx,.70+h,0,.28,.08,.10);
        }
        hazardPart(g,shapes.tube,0x56645b,.97,1.28,-.34,.06,.76,.06);
        hazardPart(g,shapes.tube,0x39453f,.97,1.69,-.34,.205,.09,.205);
        beacon=hazardPart(g,shapes.round,0xff9d2e,.97,1.79,-.34,.20,.20,.20);
        // A broken service line and open yield triangle announce the crossing.
        for(let i=-6;i<=6;i++) for(const ds of [-1.35,1.35])
          piece(s,'box',0xd5ba79,center(s+ds)+i,.036,-s-ds,.55,.012,.12,0,0,0,'light');
        const before=s-8, cx=center(before),z=-before;
        for(const sg of [-1,1]){
          beam(s,[cx+sg*.85,.031,z-.87],[cx,.031,z+1.04],.079,.035,0xf1dfaa,'light');
        }
        piece(s,'box',0xf1dfaa,cx,.032,z-.87,1.78,.013,.078,0,0,0,'light');
      } else if(obstacle.type==='case'){
        const w=r*1.68,h=w*1.37,d=w*0.74;
        const caseTint=s%3===0?0xaf6742:s%3===1?0xca8b4d:0xa85e4e;
        hazardPart(g,caseShell,caseTint,0,0.20+h/2,0,w,h,d);
        hazardPart(g,shapes.box,0x475354,-w*0.32,0.12,0,w*0.15,0.21,d*0.74);
        hazardPart(g,shapes.box,0x475354,w*0.32,0.12,0,w*0.15,0.21,d*0.74);
        for(let j=-1;j<=1;j++) hazardPart(g,shapes.box,0xde9d62,j*w*0.18,0.20+h*0.5,d*.465,w*.035,h*.73,.03);
        for(const dx of [-.34,.34]){
          hazardPart(g,shapes.box,0x795c43,dx*w,.2+h*.5,d*.47,.075,h*.89,.033);
          hazardPart(g,shapes.box,0xbcb797,dx*w,.2+h*.64,d*.49,.105,.12,.028);
        }
        hazardPart(g,shapes.box,0xf8e8b9,w*.19,.20+h*.8,d*.514,.245,.36,.026,-.22);
        hazardPart(g,shapes.box,0x485b58,w*.18,.20+h*.78,d*.533,.17,.062,.014,-.22);
        for(const side of [-1,1]) hazardPart(g,shapes.box,0x748184,side*w*0.20,0.30+h,0,0.05,0.25,0.06);
        hazardPart(g,shapes.box,0x374c4e,0,0.43+h,0,w*0.48,0.08,0.10);
      } else {
        const r0=r*0.80,h=r*2.2;
        hazardPart(g,shapes.box,0x3d4745,0,0.055,0,r*1.94,0.11,r*1.94);
        for(const [a,b,tint] of [[0,.28,0xe97820],[.28,.47,0xffedcf],[.47,.66,0xe97820],[.66,.79,0xffedcf],[.79,1,0xe97820]]){
          hazardPart(g,coneSegment((1-b)*.91+.09,(1-a)*.91+.09,b-a),tint,0,0.1+(a+b)*h/2,0,r0,h,r0);
        }
      }
      const contact=new T.Mesh(shadowGeometry,shadowMaterial);
      contact.rotation.x=-Math.PI/2; contact.scale.set(r*3.15,r*2.8,1);
      contact.position.set(g.position.x,0.030,g.position.z); block(s).group.add(contact);
      hazardPieces.push({ obstacle, g, contact, beacon });
    }
    for(const section of blocks.values()){
      for(const batch of section.batches.values()){
        const mesh=new T.InstancedMesh(shapes[batch.geo],surfaces[batch.surface],batch.matrices.length);
        for(let i=0;i<batch.matrices.length;i++){
          mesh.setMatrixAt(i,batch.matrices[i]); mesh.setColorAt(i,color.setHex(batch.colors[i]));
        }
        mesh.computeBoundingSphere(); section.group.add(mesh);
      }
      section.batches.clear();
    }
    function update(state){
      const s=state.s||0;
      const time=state.time||0;
      outside.update(s,time,state.course);
      moveBelt(time,s);
      for(const section of blocks.values()) {
        section.group.visible=(section.key+1)*56>=s-31 && section.key*56<=s+185;
      }
      for(const h of hazardPieces){
        const {obstacle}=h;
        if(obstacle.s<s-32 || obstacle.s>s+185)continue;
        const touch=state.contacts?.get(obstacle.id);
        const pose=touch && LastCall.impactPose(touch,time);
        const ox=LastCall.obstacleX(obstacle,time);
        h.g.position.set(center(obstacle.s)+ox+(pose?.x||0),.036+(pose?.y||0),-obstacle.s-(pose?.forward||0));
        h.g.rotation.set(pose?.pitch||0,pose?.yaw||0,pose?.roll||0);
        h.contact.position.set(h.g.position.x,.030,h.g.position.z);
        if(h.beacon)h.beacon.visible=Math.cos(time*8)>-.55;
      }
    }
    update({s:0});
    return { update, floor };
  };
})();
