/* LAST CALL · original hard-shell luggage kart. Forward is -Z, wheel axles run along X. */
(function () {
  "use strict";

  window.buildSuitcase = function buildSuitcase(modelId="A7") {
    const T = window.THREE;
    const group = new T.Group();
    const model=window.LastCallFleet?.find(modelId);
    const collector=window.LastCallBodies?.[modelId];
    const profile=collector?{length:collector.length,radius:collector.pivots[0][1],
      outletY:modelId==="WR"?.26:modelId==="ONE"?.285:.33,outletZ:collector.length*.94}:window.coachProfile?.(modelId);
    group.name = model?model.id+" · "+model.name:"A7 · luggage kart";
    const suspension = new T.Group(), body = new T.Group();
    const rollCentre = .43;
    suspension.name = "Sprung chassis";
    suspension.position.y = rollCentre;
    body.position.y = -rollCentre;
    suspension.add(body);
    group.add(suspension);

    // Vertex colours allow a whole assembly of painted and machined parts to share a draw.
    const materials = {
      enamel: new T.MeshPhysicalMaterial({
        vertexColors: true, roughness: 0.21, metalness: 0.30, clearcoat: 0.9, clearcoatRoughness: 0.12
      }),
      alloy: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.62 }),
      carbon: new T.MeshPhongMaterial({vertexColors:true,specular:0x22262a,shininess:24}),
      glass: new T.MeshPhysicalMaterial({vertexColors:true,roughness:.19,metalness:.26,clearcoat:.48,envMapIntensity:.48}),
      chrome: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.13, metalness: 0.88 }),
      rubber: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }),
      leather: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 }),
      luminous: new T.MeshBasicMaterial({ vertexColors: true })
    };
    const blue = 0x1555bd;
    const graphite = 0x28343b, aluminum = 0xc8d4d4;
    const cube = new T.BoxGeometry(1, 1, 1);
    const cylinder = new T.CylinderGeometry(1, 1, 1, 18);
    const sphere = new T.SphereGeometry(1, 10, 8);
    const unit = new T.Vector3(1, 1, 1);
    const up = new T.Vector3(0, 1, 0);
    const vec = (x, y, z) => new T.Vector3(x, y, z);

    // Rounded cuboid with shared edge tangents and broad, planar faces.
    function roundedBox(w, h, d, r) {
      r = Math.min(r, w / 2, h / 2, d / 2);
      const points = [], normals = [], indices = [];
      const stops = [-1, -0.62, -0.3, -0.00001, 0.00001, 0.3, 0.62, 1];
      const sides = [
        [[1,0,0],[0,1,0],[0,0,1]], [[-1,0,0],[0,1,0],[0,0,-1]],
        [[0,1,0],[0,0,1],[1,0,0]], [[0,-1,0],[0,0,1],[-1,0,0]],
        [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[-1,0,0],[0,1,0]]
      ];
      for (const [normal, u, v] of sides) {
        const start = points.length / 3;
        for (const b of stops) {
          for (const a of stops) {
            const n = vec(...normal).addScaledVector(vec(...u), a).addScaledVector(vec(...v), b).normalize();
            points.push(Math.sign(n.x) * (w / 2 - r) + r * n.x,
              Math.sign(n.y) * (h / 2 - r) + r * n.y, Math.sign(n.z) * (d / 2 - r) + r * n.z);
            normals.push(n.x, n.y, n.z);
          }
        }
        const width = stops.length;
        for (let y = 0; y < width - 1; y++) for (let x = 0; x < width - 1; x++) {
          const i = start + y * width + x;
          indices.push(i, i + 1, i + width, i + 1, i + width + 1, i + width);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
      g.setIndex(indices);
      return g;
    }

    function batch() {
      const buckets = new Map();
      function add(g, kind, color, position, scale = unit, rotation) {
        if (!buckets.has(kind)) buckets.set(kind, { p: [], n: [], c: [], indices: [] });
        const bucket = buckets.get(kind);
        const offset = bucket.p.length / 3;
        const q = rotation instanceof T.Quaternion ? rotation :
          new T.Quaternion().setFromEuler(new T.Euler(...(rotation || [0, 0, 0])));
        const matrix = new T.Matrix4().compose(vec(...position), q, scale);
        const normalMatrix = new T.Matrix3().getNormalMatrix(matrix);
        const p = g.attributes.position, n = g.attributes.normal;
        const vertex = new T.Vector3(), rgb = new T.Color(color), tint = g.attributes.color;
        for (let i = 0; i < p.count; i++) {
          vertex.fromBufferAttribute(p, i).applyMatrix4(matrix);
          bucket.p.push(vertex.x, vertex.y, vertex.z);
          vertex.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
          bucket.n.push(vertex.x, vertex.y, vertex.z);
          if (tint) bucket.c.push(rgb.r*tint.getX(i), rgb.g*tint.getY(i), rgb.b*tint.getZ(i));
          else bucket.c.push(rgb.r, rgb.g, rgb.b);
        }
        if (g.index) {
          for (let i = 0; i < g.index.count; i++) bucket.indices.push(offset + g.index.getX(i));
        } else {
          for (let i = 0; i < p.count; i++) bucket.indices.push(offset + i);
        }
      }
      function box(kind, color, pos, sizes, rotation) { add(cube, kind, color, pos, vec(...sizes), rotation); }
      function rounded(kind, color, pos, sizes, radius) {
        add(roundedBox(...sizes, radius), kind, color, pos);
      }
      function rod(kind, color, a, b, radius) {
        const start = vec(...a), delta = vec(...b).sub(start);
        const len = delta.length(), midpoint = start.addScaledVector(delta, 0.5);
        add(cylinder, kind, color, midpoint.toArray(), vec(radius, len, radius),
          new T.Quaternion().setFromUnitVectors(up, delta.normalize()));
      }
      function finish(parent, instanceCount) {
        const meshes = [];
        for (const [name, data] of buckets) {
          const g = new T.BufferGeometry();
          g.setAttribute("position", new T.Float32BufferAttribute(data.p, 3));
          g.setAttribute("normal", new T.Float32BufferAttribute(data.n, 3));
          g.setAttribute("color", new T.Float32BufferAttribute(data.c, 3));
          g.setIndex(data.indices);
          g.computeBoundingSphere();
          const mesh = instanceCount ? new T.InstancedMesh(g, materials[name], instanceCount) : new T.Mesh(g, materials[name]);
          mesh.castShadow = name !== "luminous";
          mesh.receiveShadow = name !== "luminous";
          if (instanceCount) {
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            mesh.frustumCulled = false;
          }
          parent.add(mesh);
          meshes.push(mesh);
        }
        return meshes;
      }
      return { add, box, rounded, rod, finish };
    }

    const frame = batch(), unsprung = batch();
    if(!profile){
    frame.rounded("alloy", graphite, [0, .35, 0], [.91, .17, 1.17], .06);
    for (const side of [-1, 1]) {
      frame.rod("alloy", aluminum, [side * .43,.33,-.55], [side * .43,.33,.71], .035);
      frame.rod("alloy", graphite, [side * .47,.49,-.55], [side * .47,.49,.58], .029);
      for (const z of [-.51, .51]) {
        unsprung.rod("alloy", graphite, [0,.34,z], [side * .67,.34,z], .047);
        unsprung.rod("alloy", aluminum, [side * .30,.27,z-.13], [side * .66,.34,z], .027);
        unsprung.rod("alloy", aluminum, [side * .30,.27,z+.13], [side * .66,.34,z], .027);
      }
      // Twin outlets point towards the chase camera; the dark aperture sits inside a bright rolled lip.
      const x = side * .252, nozzle = side * .31;
      frame.rod("chrome", 0x899091, [x,.39,.21], [x,.42,.42], .048);
      frame.rod("chrome", 0xb9a08c, [x,.42,.42], [nozzle,.516,.55], .057);
      frame.rod("chrome", 0xc4c2b7, [nozzle,.516,.55], [nozzle,.565,.69], .071);
      frame.rod("alloy", 0x71808c, [nozzle,.565,.685], [nozzle,.565,.795], .081);
      const exhaustLip = new T.TorusGeometry(.069,.013,7,24);
      frame.add(exhaustLip,"chrome",0xf0e5cb,[nozzle,.565,.798]);
      frame.rod("rubber", 0x171c21, [nozzle,.565,.785], [nozzle,.565,.797], .057);
      frame.rod("alloy", 0xa4a9a8,[side*.225,.49,.52],[side*.405,.55,.64],.016);
      frame.rod("alloy", aluminum, [side*.47,.31,.67], [side*.39,.44,.78], .025);
      frame.box("rubber", graphite, [side*.415,.495,.668], [.14,.064,.115]);
      frame.rounded("luminous", 0xe6472a, [side*.415,.495,.728], [.109,.032,.019], .009);
      // Splayed induction trumpets and triangular engine cradle stay visible on both sides of the case.
      if(model && model.id!=="A7")continue;
      const inlet=[side*.54,.89,.34],lip=[side*.594,.93,.357];
      frame.rod("alloy",0x455364,[side*.28,.45,.16],[side*.40,.68,.27],.049);
      frame.rod("chrome",0xa6b8c3,[side*.40,.68,.27],inlet,.052);
      frame.rod("alloy",0x648193,inlet,lip,.074);
      const collar=new T.TorusGeometry(.065,.010,6,20);
      const normal=vec(side*.054,.04,.017).normalize();
      frame.add(collar,"chrome",0xdce7df,lip,unit,new T.Quaternion().setFromUnitVectors(vec(0,0,1),normal));
      const mouth=vec(...lip).addScaledVector(normal,.004);
      frame.rod("rubber",0x172931,lip,mouth.toArray(),.056);
      frame.rod("alloy",0x9fadaf,[side*.22,.63,.20],[side*.49,.36,.59],.025);
      frame.rod("enamel",0xae382c,[side*.33,.39,.57],[side*.58,.52,.46],.020);
      // Finned drive housings and braided power leads below the upright shell.
      frame.rounded("alloy",0x43505b,[side*.384,.465,.075],[.119,.18,.29],.034);
      for(let i=0;i<6;i++)frame.rounded("alloy",i%2?0x737f82:0x8b9694,
        [side*.414,.48,-.041+i*.043],[.105,.187,.013],.006);
      frame.rod("rubber",0x282e31,[side*.414,.513,.205],[side*.48,.60,.29],.017);
      frame.rod("alloy",0xb49368,[side*.46,.583,.271],[side*.485,.610,.302],.021);
    }
    frame.rod("alloy", 0xc5d1d1, [-.4,.44,.78], [.4,.44,.78], .026);
    frame.rod("alloy",graphite,[-.35,.30,.62],[.35,.47,.67],.02);
    frame.rod("alloy",graphite,[.35,.30,.62],[-.35,.47,.67],.02);
    frame.finish(body);
    unsprung.finish(group);
    }

    // Sweep a continuous rounded profile across the width. The grooves change
    // the surface normal, so they catch the window reflections as the car turns.
    function pressedCase() {
      const halfWidth=.477, halfHeight=.56, halfDepth=.275, endBevel=.067;
      const xs=Array.from({length:169},(_,i)=>(i/168*2-1)*halfWidth);
      const contour=[];
      for (let q=0; q<4; q++) for (let i=0; i<=6; i++) {
        const angle=(q+i/6)*Math.PI/2;
        contour.push([q===0 || q===3 ? 1 : -1, q<2 ? 1 : -1, Math.cos(angle),Math.sin(angle)]);
      }
      const pos=[], index=[], triangleColours=[];
      const paint=new T.Color(blue);
      for (let col=0; col<xs.length; col++) {
        const x=xs[col], absX=Math.abs(x);
        const t=Math.max(0,(absX-halfWidth+endBevel)/endBevel);
        const edgeInset=endBevel*(1-Math.sqrt(Math.max(0,1-t*t)));
        const rib=Math.max(0,Math.cos((x+.014)/.092*Math.PI*2));
        const groove=absX<.403 ? .012*Math.pow(rib,3) : 0;
        const h=halfHeight-edgeInset-groove*.65, d=halfDepth-edgeInset-groove, round=.103;
        for (const [sy,sz,ny,nz] of contour) {
          pos.push(x,1.09+sy*(h-round)+round*ny,sz*(d-round)+round*nz);
        }
        if (!col) continue;
        const color=paint;
        for (let row=0; row<contour.length; row++) {
          const a=(col-1)*contour.length+row, b=(col-1)*contour.length+(row+1)%contour.length;
          const c=a+contour.length, d2=b+contour.length;
          index.push(a,b,c,b,d2,c);
          triangleColours.push(color,color);
        }
      }
      for (const col of [0,xs.length-1]) {
        const centre=pos.length/3;
        pos.push(xs[col],1.09,0);
        for (let row=0;row<contour.length;row++) {
          const a=col*contour.length+row, b=col*contour.length+(row+1)%contour.length;
          if (col===0) index.push(centre,b,a); else index.push(centre,a,b);
          triangleColours.push(paint);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      geo.setIndex(index); geo.computeVertexNormals();
      const flat=geo.toNonIndexed(), colours=[];
      for (const color of triangleColours) for (let j=0;j<3;j++) colours.push(color.r,color.g,color.b);
      flat.setAttribute("color",new T.Float32BufferAttribute(colours,3));
      return flat;
    }
    function attachCase(){
    const shell = batch();
    shell.add(pressedCase(),"enamel",0xffffff,[0,0,0]);
    // The racing livery follows the valleys of the pressed shell. Three ascending
    // flight paths taper into the original A7 wing shape on each broad face.
    function sweepPaint(face,lo,hi,base,amplitude,thickness,tint){
      const positions=[],indices=[];
      for(let i=0;i<=90;i++){
        const t=i/90,x=lo+(hi-lo)*t;
        const y=base+amplitude*(t*t*(3-2*t)+.20*Math.sin(t*2*Math.PI));
        const width=thickness*(.14+.86*Math.sin(Math.PI*t)**.66);
        const rib=Math.max(0,Math.cos((x+.014)/.092*Math.PI*2));
        const z=face*(.2764-.012*rib**3);
        positions.push(x,y-width,z,x,y+width,z);
        if(i){const a=2*i-2;indices.push(...(face>0?[a,a+2,a+1,a+1,a+2,a+3]:[a,a+1,a+2,a+1,a+3,a+2]));}
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
      shell.add(geo,"enamel",tint,[0,0,0]);
    }
    for(const side of [-1,1]){
      sweepPaint(side,-.394,.38,.805,.465,.076,0xff633e);
      sweepPaint(side,-.37,.305,.968,.457,.046,0xe94437);
      sweepPaint(side,-.255,.39,.75,.348,.032,0xffba64);
      sweepPaint(side,-.304,.16,1.136,.351,.025,0xff9256);
    }
    for (const face of [-1, 1]) {
      for (const side of [-1,1]) {
        for (const y of [.637,1.538]) {
          const x = side*.413;
          shell.rounded("enamel", 0x163e83,[x,y,face*.264],[.098,.125,.048],.022);
          shell.add(sphere,"chrome",aluminum,[x,y+.035,face*.288],vec(.012,.012,.007));
          shell.add(sphere,"chrome",aluminum,[x,y-.035,face*.288],vec(.012,.012,.007));
        }
      }
    }
    shell.rounded("rubber",0x323b40,[0,1.646,0],[.854,.024,.057],.01);
    for (const z of [-.032,.032]) {
      shell.rod("chrome",aluminum,[-.413,1.646,z],[.413,1.646,z],.006);
    }
    for (const side of [-1,1]) {
      shell.rounded("rubber",graphite,[side*.476,1.09,0],[.015,.989,.058],.007);
      for (const z of [-.031,.031]) {
        shell.rod("chrome",aluminum,[side*.480,.596,z],[side*.480,1.582,z],.007);
      }
      for (const y of [.764,1.352]) {
        shell.rounded("alloy", aluminum, [side*.486,y,-.002], [.024,.106,.143], .011);
        shell.box("rubber", graphite, [side*.500,y+.008,-.005], [.010,.050,.049]);
      }
      shell.rounded("alloy", aluminum, [side*.185,1.692,0], [.059,.112,.082], .015);
      shell.add(sphere,"chrome",aluminum,[side*.185,1.722,.044],vec(.014,.014,.006));
    }
    shell.rounded("rubber", graphite, [0,1.763,0], [.41,.071,.084], .034);
    for (let i=-6;i<=6;i++) shell.rod("rubber",0x202a32,[i*.021,1.763,-.002],[i*.021+.006,1.763,-.002],.043);
    shell.rod("chrome",0xbcbdb7,[.362,1.403,.274],[.362,1.403,.315],.021);
    const upright=new T.Group();upright.name="Longitudinal case with flight-path enamel";
    upright.rotation.y=Math.PI/2;upright.scale.set(1,1.15,1.10);upright.position.y=-.078;
    body.add(upright);
    // Die-cast spine and clasp are on the narrow end facing the chase camera.
    for(const y of [.75,1.41]){
      shell.rounded("chrome",0xafc0c7,[-.495,y,0],[.043,.14,.15],.015);
      shell.rounded("alloy",0x596a74,[-.516,y+.018,0],[.012,.054,.078],.005);
      for(const z of [-.099,.099])shell.add(sphere,"chrome",0xd5d9d3,[-.477,y,z],vec(.008,.013,.013));
    }
    shell.rounded("rubber",0x1e2d38,[-.489,1.105,0],[.030,.22,.146],.014);
    for(let i=0;i<3;i++){
      const y=1.046+i*.055;
      shell.rod("alloy",0x899699,[-.512,y,-.046],[-.512,y,.046],.021);
      for(let j=-1;j<=1;j++)shell.rod("rubber",0x27343d,[-.513,y,j*.023],[-.513,y,j*.023+.004],.022);
    }
    shell.finish(upright);

    function printedTag() {
      const canvas = document.createElement("canvas");
      canvas.width = 192; canvas.height = 300;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle="#d78c39"; ctx.fillRect(0,0,192,300);
      ctx.fillStyle="#502c14";
      for (let y=9; y<290; y+=12) for (const x of [8,182]) ctx.fillRect(x,y,2,7);
      for (let x=12; x<183; x+=12) for (const y of [9,289]) ctx.fillRect(x,y,7,2);
      ctx.fillStyle="#412e21"; ctx.fillRect(21,89,150,3);
      ctx.font="bold 20px Arial"; ctx.fillText("GATE",22,78);
      ctx.font="bold 87px Arial"; ctx.fillText("A7",19,169);
      ctx.fillRect(21,186,150,4);
      for (let i=0;i<30;i++) ctx.fillRect(21+i*5,209,[2,3,2,4,1][i%5],42);
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      const tag = new T.Group();
      tag.name="Hinged gate tag";
      tag.position.set(.362,1.403,.324);
      const leather=batch();
      leather.add(new T.TorusGeometry(.028,.0048,6,18),"chrome",aluminum,[0,-.026,.005],vec(.76,1.48,1));
      leather.rounded("leather",0xa46226,[0,-.187,.008],[.165,.26,.017],.008);
      leather.add(new T.TorusGeometry(.010,.0026,5,12),"alloy",0xc8a46a,[0,-.076,.020]);
      leather.finish(tag);
      const label = new T.Mesh(new T.PlaneGeometry(.157,.249),
        new T.MeshStandardMaterial({map:tex,roughness:.68,metalness:.02}));
      label.position.set(0,-.187,.0171);
      tag.add(label);
      upright.add(tag);
      return tag;
    }
    return printedTag();
    }
    const tag=!model || model.id==="A7"?attachCase():null;
    const collectorWheels=collector?window.mountCollectorBody(T,collector,body,group,batch):null;
    if(!tag && !collector)window.buildCoachwork(model,T,body,batch());

    // One wheel is detailed once; four instance matrices animate it without duplicating draw calls.
    const roadTyre=!!profile && !["R5","B4","S8","C4"].includes(modelId);
    const rimRadius=roadTyre ? .224 : .174;
    function makeWheelMeshes(){
    const wheel = batch();
    function radialProfile(kind,color,profile) {
      const lathe=new T.LatheGeometry(profile.map(([axial,r])=>new T.Vector2(r,axial)),38);
      wheel.add(lathe,kind,color,[0,0,0],unit,[0,0,-Math.PI/2]);
    }
    radialProfile("rubber",0x202628,roadTyre ? [
      [-.125,.218],[-.149,.225],[-.154,.246],[-.145,.272],[-.123,.296],[-.082,.310],
      [.082,.310],[.123,.296],[.145,.272],[.154,.246],[.149,.225],[.125,.218]
    ] : [
      [-.121,.158],[-.151,.190],[-.158,.228],[-.150,.264],[-.125,.293],
      [-.084,.309],[-.030,.311],[.030,.311],[.084,.309],[.125,.293],
      [.150,.264],[.158,.228],[.152,.201],[.126,.160]
    ]);
    // Tapered directional blocks wrap around the shoulder and converge at the
    // centre tread. Each block has a bevel rather than a rectangular cross-section.
    function treadBlock(phase,side) {
      const outline=[[.005,-.077],[.046,-.091],[.141,.052],[.137,.135],[.100,.132],[.018,.014]];
      const vertices=[];
      function corner(i,upper) {
        const [rawX,rawT]=outline[i];
        const x=(upper ? .074+(rawX-.074)*.91 : rawX)*side;
        const angle=phase+(upper ? .019+(rawT-.019)*.92 : rawT);
        const outer=.335-.027*Math.pow(Math.abs(x)/.141,2.4), r=upper ? outer : outer-.028;
        return [x,r*Math.cos(angle),r*Math.sin(angle)];
      }
      function triangle(a,b,c) {
        if (side<0) vertices.push(...a,...c,...b);
        else vertices.push(...a,...b,...c);
      }
      for (let i=1;i<outline.length-1;i++) triangle(corner(0,true),corner(i+1,true),corner(i,true));
      for (let i=0;i<outline.length;i++) {
        const j=(i+1)%outline.length;
        triangle(corner(i,true),corner(j,true),corner(i,false));
        triangle(corner(j,true),corner(j,false),corner(i,false));
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      g.computeVertexNormals();return g;
    }
    if(roadTyre)radialProfile("rubber",0x272d30,[[-.12,.295],[-.087,.328],[-.044,.332],
      [-.04,.324],[-.031,.332],[.035,.332],[.039,.324],[.047,.332],[.09,.328],[.12,.295]]);
    for (let i=0;!roadTyre && i<24;i++) {
      for (const side of [-1,1]) {
        const t=i*Math.PI/12+(side>0 ? .075 : 0);
        wheel.add(treadBlock(t,side),"rubber",i%3===0 ? 0x343a39 : 0x2c3131,[0,0,0]);
      }
    }
    for (const radius of roadTyre?[.232,.251]:[.182,.22,.25]) {
      wheel.add(new T.TorusGeometry(radius,.003,5,36),"rubber",0x414442,
        [.153,0,0],unit,[0,Math.PI/2,0]);
    }
    LastCallHardware.forging(T,wheel,modelId,rimRadius,.158);
    return wheel.finish(group,4);
    }
    const wheelMeshes=collector?[]:makeWheelMeshes();
    const brakes=batch();
    if(!collector)LastCallHardware.caliper(T,brakes,modelId,rimRadius,.158);
    const brakeMeshes=collector?[]:brakes.finish(group,4);
    const dummy = new T.Object3D();
    const track=profile?.track ?? .637, axle=profile?.axle ?? .52, radius=profile?.radius ?? .334;
    const wheelPositions = collector?collector.pivots.map(([x,y,z])=>[x,z]):[[-track,-axle],[track,-axle],[-track,axle],[track,axle]];

    // Separate steel piston, anodized damper and continuous coil spring. Each
    // shock spans an unsprung hub and a mount on the moving frame.
    const shock=batch();
    shock.rod("chrome",aluminum,[0,0,0],[0,1,0],.018);
    shock.rod("alloy",0x35556e,[0,.43,0],[0,.94,0],.030);
    for (const h of [.16,.84]) shock.rod("alloy",0xd9cfb5,[0,h-.025,0],[0,h+.025,0],.049);
    class CoilPath extends T.Curve {
      getPoint(t,target=new T.Vector3()) {
        const angle=t*Math.PI*2*5.4;
        return target.set(.040*Math.cos(angle),(.17+.67*t)*.44,.040*Math.sin(angle));
      }
    }
    shock.add(new T.TubeGeometry(new CoilPath(),70,.0065,6,false),"enamel",0xe6a13e,[0,0,0],vec(1,1/.44,1));
    const shockMeshes=collector?[]:shock.finish(group,4), shockDummy=new T.Object3D();
    const hub=new T.Vector3(), mount=new T.Vector3(), axis=new T.Vector3();

    // One contact map covers the undertray and four measured tyre patches.
    // Multiply preserves asphalt grain, paint and patches of sun under the car.
    const shadowCanvas = document.createElement("canvas");
    const maskSize=160;shadowCanvas.width=shadowCanvas.height=maskSize;
    const shadowCtx = shadowCanvas.getContext("2d");
    const halfTrack=Math.max(...wheelPositions.map(p=>Math.abs(p[0])));
    const axleEnd=Math.max(...wheelPositions.map(p=>Math.abs(p[1])));
    const halfLength=profile?.length || .89,maskWidth=2*(halfTrack+.65),maskDepth=2*(halfLength+.60);
    const mask=shadowCtx.createImageData(maskSize,maskSize),corner=.24;
    for(let row=0;row<maskSize;row++)for(let col=0;col<maskSize;col++){
      const x=((col+.5)/maskSize-.5)*maskWidth,z=((row+.5)/maskSize-.5)*maskDepth;
      const overhang=Math.max(0,Math.min(1,(Math.abs(z)-axleEnd)/Math.max(.12,halfLength-axleEnd)));
      const side=Math.abs(x)-(halfTrack-.035-.085*overhang-corner),end=Math.abs(z)-(halfLength-.065-corner);
      const edge=Math.max(0,Math.hypot(Math.max(0,side),Math.max(0,end))+Math.min(0,Math.max(side,end))-corner);
      let light=1-(.66-.27*overhang)*Math.exp(-((edge/(.15+.10*overhang))**2));
      for(const [wx,wz] of wheelPositions){
        const patch=((x-wx)/.132)**2+((z-wz)/.244)**2;
        light*=1-.81*Math.exp(-patch);
      }
      const at=4*(row*maskSize+col);
      mask.data[at]=Math.round(light*255);mask.data[at+1]=Math.round((.013+.987*light)*255);
      mask.data[at+2]=Math.round((.025+.975*light)*255);mask.data[at+3]=255;
    }
    shadowCtx.putImageData(mask,0,0);
    const shadowMap=new T.CanvasTexture(shadowCanvas);shadowMap.colorSpace=T.SRGBColorSpace;
    const shadow = new T.Mesh(new T.PlaneGeometry(maskWidth,maskDepth),
      new T.MeshBasicMaterial({map:shadowMap,transparent:true,blending:T.MultiplyBlending,toneMapped:false,
        fog:false,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.028;shadow.renderOrder=1;
    group.add(shadow);

    const signature=window.buildSignatureFX?.(T,modelId,body,profile?.outletZ??.80);
    const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
    const tyreMatrix=new T.Matrix4();
    const rollGain=collector?(modelId==="WR"?.032:.024):.145;
    const pitchGain=collector?(modelId==="WR"?.0016:.00125):.007;
    const dynamics={
      roll:{p:0,v:0}, pitch:{p:0,v:0}, height:{p:0,v:0}, tagSwing:{p:0,v:0}, tagLift:{p:0,v:0}
    };
    let previousTime=null, previousS=0, previousHit=0, previousSpeed=0, elapsed=0, wheelAngle=0;
    function clearDynamics() {
      for (const spring of Object.values(dynamics)) {spring.p=0; spring.v=0;}
      previousTime=null; previousS=0; previousHit=0; previousSpeed=0; elapsed=0; wheelAngle=0;
    }
    function stepSpring(spring,target,omega,damping,h) {
      spring.v += ((target-spring.p)*omega*omega - 2*damping*omega*spring.v)*h;
      spring.p += spring.v*h;
    }
    function update(state, dt) {
      const hasClock=Number.isFinite(state.time), distance=state.s || 0;
      if ((hasClock && previousTime!==null && state.time<previousTime) || distance<previousS-.05) clearDynamics();
      let elapsedStep=clamp(dt || 0,0,.20);
      if (elapsedStep>0 && hasClock && previousTime!==null) elapsedStep=clamp(state.time-previousTime,0,.20);
      const speed=state.speed || 0, steer=clamp(state.steerAxis ?? state.steer ?? 0,-1,1);
      const slip=state.slipAngle ?? (state.drifting ? steer*.24 : 0);
      const acceleration=clamp(state.acceleration ?? (elapsedStep ? (speed-previousSpeed)/elapsedStep : 0),-18,14);
      const speedWeight=clamp(speed/14,0,1);
      const lateralLoad=clamp((state.cornerLoad ?? steer*speedWeight)*.58+slip*1.56,-1.5,1.5);
      const hit=state.hitFlash || 0, boosted=state.boost>0;
      if (elapsedStep>0 && hit>previousHit+.035) {
        dynamics.height.v-=.84;
        dynamics.pitch.v-=collector?.17:.58;
        dynamics.tagSwing.v+=.9 * (steer<0 ? -1 : 1);
        dynamics.tagLift.v+=1.7;
      }
      elapsed += elapsedStep;
      wheelAngle=(wheelAngle-speed*elapsedStep/radius)%(Math.PI*2);
      const joints=window.LastCall?.route.bridgeJoints||[];
      function jointHeight(offset){
        for(const s of joints){
          const gap=distance+offset-s;
          if(Math.abs(gap)<.60)return (.5+.5*Math.cos(gap*Math.PI/.60))*.042*speedWeight;
        }
        return 0;
      }
      const frontRise=jointHeight(.58),rearRise=jointHeight(-.58);
      const surfaceHeight=(frontRise+rearRise)*.5+speedWeight*(.0022*Math.sin(distance*1.12)+.0011*Math.sin(distance*2.13));
      const steps=Math.ceil(elapsedStep*120);
      for (let step=0;step<steps;step++) {
        const h=elapsedStep/steps;
        stepSpring(dynamics.roll,lateralLoad*rollGain,collector?14:10.5,collector?.86:.70,h);
        stepSpring(dynamics.pitch,acceleration*pitchGain+(frontRise-rearRise)*(collector?.33:.77),collector?16:12.5,collector?.85:.68,h);
        stepSpring(dynamics.height,surfaceHeight,17,.47,h);
        stepSpring(dynamics.tagSwing,lateralLoad*.40-dynamics.roll.p*.6,8,.34,h);
        stepSpring(dynamics.tagLift,Math.max(0,acceleration)*.021+speedWeight*.09,9,.39,h);
      }
      suspension.rotation.set(dynamics.pitch.p,0,dynamics.roll.p);
      suspension.position.y=rollCentre+dynamics.height.p;
      suspension.updateMatrix();
      if(tag){
        tag.rotation.z=.095-dynamics.tagSwing.p;
        tag.rotation.x=-.09-clamp(dynamics.tagLift.p,0,.70);
      }
      materials.luminous.color.setScalar(acceleration < -4 ? 2.3 : .79);
      for (let i=0;i<wheelPositions.length;i++) {
        const [x,z] = wheelPositions[i], mirror = x<0;
        const side=Math.sign(x), axle=Math.sign(z);
        const load=clamp(-side*dynamics.roll.p*5 + axle*dynamics.pitch.p*4-dynamics.height.p*7,-.8,1.3);
        const tyreHeight=1-clamp(.016+load*.022,0,.05);
        const rise=z<0?frontRise:rearRise;
        if(collectorWheels){
          const {hub,mesh}=collectorWheels[i],pivot=collector.pivots[i];
          hub.position.y=pivot[1]*tyreHeight+rise;
          hub.rotation.y=z<0?-steer*.36:0;hub.rotation.z=side*.012*load;
          mesh.rotation.x=wheelAngle;continue;
        }
        dummy.position.set(x,radius+rise,z);
        dummy.scale.setScalar(radius/.334);
        const steerAngle=z<0 ? -steer*.36 : 0;
        const camber=side*(mirror ? -1 : 1)*(.018+load*.025);
        dummy.rotation.set(0,(mirror ? Math.PI : 0)+steerAngle,camber,"YZX");dummy.updateMatrix();
        for(const mesh of brakeMeshes)mesh.setMatrixAt(i,dummy.matrix);
        dummy.rotation.set(mirror ? -wheelAngle : wheelAngle,(mirror ? Math.PI : 0)+steerAngle,camber,"YZX");
        dummy.updateMatrix();
        tyreMatrix.makeScale(1,tyreHeight,1).multiply(dummy.matrix);
        for (const mesh of wheelMeshes) mesh.setMatrixAt(i,tyreMatrix);
        hub.set(side*(track-.024),radius*.93*tyreHeight+rise,z+.021);
        mount.set(side*.343,.65-rollCentre,z-.07).applyMatrix4(suspension.matrix);
        axis.subVectors(mount,hub);
        shockDummy.position.copy(hub);
        shockDummy.scale.set(1,axis.length(),1);
        shockDummy.quaternion.setFromUnitVectors(up,axis.normalize());
        shockDummy.updateMatrix();
        for (const mesh of shockMeshes) mesh.setMatrixAt(i,shockDummy.matrix);
      }
      for (const meshes of [wheelMeshes,brakeMeshes,shockMeshes]) for (const mesh of meshes) mesh.instanceMatrix.needsUpdate=true;
      signature?.(state,elapsed);
      previousHit=hit; previousSpeed=speed; previousS=distance; previousTime=hasClock ? state.time : null;
    }
    function reset() {clearDynamics();update({speed:0,steer:0,s:0},0);}
    reset();
    return {group,body,update,reset};
  };
})();
