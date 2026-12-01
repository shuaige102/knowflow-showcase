/* All dimensions use the race rig's metres, with the bonnet towards negative Z.
   Wheel positions, arch openings and exhaust effects share the same profile. */
(function(){
  const profiles={};
  function define(id,length,track,axle,radius,belt,height,glass,spokes){
    profiles[id]={length,track,axle,radius,belt,height,glass,spokes,
      outletZ:length*.976,outletY:Math.max(.24,belt*.50)};
  }
  // Glass stations are the windscreen foot, leading/trailing roof edges and rear screen foot.
  define("T2",1.30,.58,.82,.285,.67,1.09,[-.49,-.21,.46,.75],8);
  define("P3",1.43,.60,.86,.263,.55,.91,[-.31,-.12,.17,.37],7);
  define("C4",1.52,.61,.96,.30,.75,1.43,[-.75,-.52,.71,.80],6);
  define("S8",1.52,.64,.94,.28,.64,1.08,[-.43,-.16,.27,.58],12);
  define("L9",1.69,.65,.98,.258,.49,.84,[-.52,-.16,.08,.45],9);
  define("M6",1.62,.61,.94,.29,.66,1.04,[-.23,-.03,.26,.65],5);
  define("G12",1.62,.63,.93,.27,.585,.98,[-.16,.035,.26,.67],10);
  define("R5",1.43,.70,.94,.37,.62,1.25,[-.49,-.22,.22,.50],6);
  define("B4",1.67,.70,1.02,.37,.84,1.35,[-.46,-.22,.13,.25],8);
  define("K1",1.61,.66,.97,.255,.49,.88,[-.55,-.18,.13,.49],7);
  define("F0",1.60,.70,.98,.267,.43,.70,[-.27,-.12,.12,.40],10);
  define("D8",1.49,.64,.90,.275,.61,1.015,[-.34,-.12,.24,.55],6);
  define("E6",1.62,.63,1.00,.278,.68,1.10,[-.47,-.18,.52,.77],10);
  window.coachProfile=id=>profiles[id];

  window.buildCoachwork=function(model,T,body,p){
    const id=model.id,{length:L,track,axle,radius:R,belt:B,height:H,glass}=profiles[id];
    const W=track+.105,c=model.paint,accent=model.trim,dark=0x172028,metal=0xb6c0c3,smoke=0x253c4a;
    const van=id==="C4",truck=id==="B4",bug=id==="R5",formula=id==="F0",roadster=id==="P3";
    const proto=id==="L9",hyper=id==="K1",classic=id==="M6",gt=id==="G12";
    const utility=van||truck,sleek=proto||hyper;
    const box=(mat,col,x,y,z,w,h,d)=>p.rounded(mat,col,[x,y,z],[w,h,d],Math.min(.023,h*.30));
    const rod=(mat,col,a,b,r)=>p.rod(mat,col,a,b,r);
    function surface(rows,mat,col){
      const n=rows[0].length,points=[],idx=[];
      for(const row of rows)for(const v of row)points.push(...v);
      for(let i=1;i<rows.length;i++)for(let j=1;j<n;j++){
        const a=(i-1)*n+j-1,b=a+n;idx.push(a,b,a+1,a+1,b,b+1);
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));g.setIndex(idx);g.computeVertexNormals();
      p.add(g,mat,col,[0,0,0]);
    }
    // Close a cross section with its real outline. Smooth across the shoulder;
    // keep separate normals at the front fascia, glass borders and diffuser.
    function skin(rings,mat,col,capDepth){
      surface(rings.map(r=>[...r,r[0]]),mat,col);
      for(const [ring,flip] of [[rings[0],false],[rings[rings.length-1],true]]){
        const center=ring.reduce((v,a)=>v.map((x,i)=>x+a[i]/ring.length),[0,0,0]);
        if(capDepth)center[2]=capDepth(center[0],flip?L:-L);
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length];
          if(capDepth){
            const strips=Array.from({length:7},(_,j)=>[a,b].map(pt=>{
              const u=j/6,x=center[0]+u*(pt[0]-center[0]),y=center[1]+u*(pt[1]-center[1]);
              return [x,y,capDepth(x,flip?L:-L)];
            }));
            surface(flip?strips.reverse():strips,mat,col);continue;
          }
          surface(flip?[[center,a],[center,b]]:[[center,b],[center,a]],mat,col);
        }
      }
    }
    function interp(points,t){
      let i=1;while(i<points.length-1 && t>points[i][0])i++;
      const [a,v]=points[i-1],[b,w]=points[i],u=Math.max(0,Math.min(1,(t-a)/(b-a)));
      const f=u*u*(3-2*u);return v+(w-v)*f;
    }
    function beam(a,b,r,col=metal){rod("alloy",col,a,b,r);}
    function wing(z,y,w,d){
      for(const s of [-1,1]){
        beam([s*.32,B-.04,z-.09],[s*.38,y,z+.02],.023,dark);
        beam([s*.31,B-.04,z+.12],[s*.38,y,z+.03],.014,dark);
      }
      const aerofoil=new T.Shape([[-.014,-.53],[.009,-.54],[.028,-.34],[.021,.03],[.032,.36],[.049,.53],[.015,.52],[-.008,.24]]
        .map(([h,t])=>new T.Vector2(h,t*d)));
      const alongX=new T.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);
      const foil=new T.ExtrudeGeometry(aerofoil,{depth:w,bevelEnabled:false}).applyMatrix4(alongX);
      p.add(foil,"alloy",dark,[-w/2,y,z]);
      const end=new T.Shape([[-.035,-.54],[.055,-.54],[.095,-.24],[.090,.48],[-.035,.63]]
        .map(([h,t])=>new T.Vector2(h,t*d)));
      const plate=new T.ExtrudeGeometry(end,{depth:.012,bevelEnabled:false}).applyMatrix4(alongX);
      for(const s of [-1,1])p.add(plate,"enamel",c,[s*w/2-.006,y,z]);
    }
    function seat(x,y,z,w){
      box("leather",dark,x,y,z,w,.09,.27);
      p.box("leather",0x35434b,[x,y+.14,z+.12],[w,.33,.075],[-.13,0,0]);
      box("leather",dark,x,y+.32,z+.15,w*.65,.13,.078);
    }
    function lamp(x,y,z,r,col,side=1){
      rod("alloy",dark,[x,y,z+side*.042],[x,y,z],r*1.14);
      p.add(new T.TorusGeometry(r*.79,r*.092,5,24),"chrome",0xbac1bb,[x,y,z-side*.006]);
      rod("glass",0x526876,[x,y,z],[x,y,z-side*.009],r*.68);
      rod("luminous",col,[x,y,z-side*.010],[x,y,z-side*.014],r*.43);
    }
    // A flared mouth, a black throat and set-back slats give the intake a real
    // wall thickness when the car turns. Dimensions are tailored to the nose.
    function intake(cx,cy,halfWidth,halfHeight,lip,blades){
      const contour=[[-.80,-1],[.80,-1],[1,-.51],[.88,.77],[.64,1],[-.64,1],[-.88,.77],[-1,-.51]];
      function loop(scale,offset){
        const points=contour.map(([x,y])=>{const px=cx+x*halfWidth*scale;return [px,cy+y*halfHeight*scale,endDepth(px,-L)-offset];});
        return [...points,points[0]];
      }
      surface([loop(1,.034),loop(.91,.046)],"alloy",lip);
      surface([loop(.91,.046),loop(.80,.009)],"rubber",dark);
      const throat=new T.Shape(contour.map(([x,y])=>new T.Vector2(-x*halfWidth*.84,y*halfHeight*.84)));
      const cap=new T.ShapeGeometry(throat);cap.rotateY(Math.PI);
      const verts=cap.attributes.position;
      for(let i=0;i<verts.count;i++)verts.setZ(i,endDepth(cx+verts.getX(i),-L)-.009);
      cap.computeVertexNormals();p.add(cap,"rubber",0x171e24,[cx,cy,0]);
      for(let j=0;j<blades;j++){
        const level=cy+(j-(blades-1)*.5)*halfHeight*1.15/Math.max(1,blades-1);
        const pos=[-.74,-.38,0,.38,.74].map(t=>{const x=cx+t*halfWidth;return [x,level,endDepth(x,-L)-.027];});
        for(let k=1;k<pos.length;k++)beam(pos[k-1],pos[k],.0055,0x677178);
      }
    }
    // Closed-road cars have an arched sill on each side. At the axle the
    // opening clears the rotating tire; between the wheels the sill drops low.
    const base=utility?.29:sleek?.16:.205;
    const noseDrop=utility?.10:classic?.075:sleek?.22:.145;
    function crown(t){return interp([[-1,B-noseDrop],[-.81,B-.057],[-.38,B+.016],[.23,B],[.70,B+.015],[1,B-(sleek?.14:.07)]],t);}
    function shellWidth(t){return W*interp([[-1,classic||utility?.92:.83],[-.79,.99],[-.61,1],[-.10,sleek?.84:.95],[.56,1.035],[.79,1],[1,proto?.74:.90]],t);}
    function endDepth(x,z){
      const q=Math.max(0,(Math.abs(z)/L-.76)/.24),sweep=z<0?(utility?.078:classic?.109:.189):.092;
      return z-Math.sign(z)*sweep*(x/W)**2*q*q;
    }
    function bonnetRise(t){return Math.max(0,1-((t+.58)/.40)**2)*(classic?.058:gt?.049:sleek?.015:.028);}
    function hoodSurface(x,t){
      const u=Math.abs(x)/shellWidth(t),rise=bonnetRise(t);
      const ribs=[[0,.028],[.28,.027+rise*.48],[.46,.021+rise],[.68,.009]];
      let i=1;while(i<ribs.length-1 && u>ribs[i][0])i++;
      const a=ribs[i-1],b=ribs[i];return crown(t)+a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]);
    }
    function arch(z){const d=Math.abs(Math.abs(z)-axle),r=R+.035;return d<r?R+Math.sqrt(r*r-d*d):base;}
    if(!formula && !bug){
      const stations=new Set(Array.from({length:57},(_,i)=>-L+i*L/28));
      for(const a of [-axle,axle])for(let i=0;i<=28;i++)stations.add(a+(R+.035)*Math.cos(i*Math.PI/28));
      const rings=Array.from(stations).sort((a,b)=>a-b).map(z=>{
        const t=z/L,w=shellWidth(t),top=crown(t),opening=arch(z);
        const fender=Math.max(top-.025,opening+.065),bot=Math.max(base,opening);
        const span=Math.max(.035,fender-bot),door=Math.exp(-((z/(axle*.72))**4));
        const tuck=door*(sleek?.125:classic?.045:utility?.028:.062);
        const bonnet=bonnetRise(t);
        const half=[[0,base+.018],[-w*.75,base+.018],[-w*(.96-tuck*.35),bot],
          [-w*(.983-tuck),bot+span*.32],[-w*(.989-tuck*.39),bot+span*.65],
          [-w,fender-.022],[-w*.95,fender+.004],[-w*.84,fender+.013],
          [-w*.68,top+.009],[-w*.46,top+.021+bonnet],[-w*.28,top+.027+bonnet*.48],[0,top+.028]];
        return [...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[x,y,endDepth(x,z)]);
      });
      skin(rings,"enamel",c,endDepth);
      for(const s of [-1,1])for(const a of [-axle,axle]){
        const edge=[];
        for(let i=0;i<=30;i++){
          const v=i*Math.PI/30,z=a+Math.cos(v)*(R+.036),w=shellWidth(z/L),y=R+Math.sin(v)*(R+.036);
          edge.push([[s*(w-.01),y+.018,z],[s*(track-.12),y-.002,z]]);
        }
        surface(s===1?edge:edge.reverse(),"rubber",dark);
      }
      const frontY=crown(-1),rearY=crown(1);
      function lip(rear){
        const sign=rear?1:-1,half=W*(rear?.90:sleek?.93:.87),depth=sleek?.18:.11;
        const rings=Array.from({length:21},(_,i)=>{
          const u=(i-10)/10,x=u*half,z=endDepth(x,sign*L)+sign*.039;
          const y=base+(rear?.042:.009)+.019*u**4;
          return [[x,y+.005,z-sign*depth],[x,y,z],[x,y+.026,z+sign*.014],[x,y+.042,z-sign*depth]];
        });
        skin(rear?rings:rings.map(r=>r.reverse()),"alloy",0x364149);
      }
      lip(false);lip(true);
      for(let i=-2;i<=2;i++)box("alloy",dark,i*.14,base+.046,L-.013,.016,.13,.17);
      const lampY=Math.max(base+.12,frontY-.046);
      for(const s of [-1,1]){
        if(classic||gt){
          for(const j of (classic?[.36,.54]:[.51])){
            const x=s*W*j*1.28;lamp(x,lampY,endDepth(x,-L)-.022,gt?.065:.052,0xffecbc);
          }
        }else{
          const xx=s*W*.66;
          const line=[-.134,-.067,0,.068,.122].map((off,j)=>{
            const x=xx+s*off;return [x,lampY+.006*j,endDepth(x,-L)-.017];
          });
          for(let j=1;j<line.length;j++){
            const a=line[j-1],b=line[j];beam(a,b,.024,0x2d3c46);
            rod("luminous",0xc5e8f4,[a[0],a[1]+.008,a[2]-.018],[b[0],b[1]+.008,b[2]-.018],.007);
          }
          const tip=line[4];rod("luminous",0xc5e8f4,[tip[0],tip[1]+.008,tip[2]-.018],[tip[0]+s*.014,tip[1]-.020,tip[2]-.014],.0065);
        }
        const tx=s*W*.63,ty=rearY-.045;
        if(classic||utility){
          for(let j=-1;j<=1;j++){
            const lx=tx+j*W*.11;
            const back=endDepth(lx,L);
            box("rubber",dark,lx,ty,back+.010,.047,utility?.115:.103,.028);
            box("luminous",0xd73531,lx,ty,back+.028,.024,utility?.084:.073,.014);
          }
        }else if(proto||roadster){
          for(const j of [-1,1])lamp(tx+j*.056,ty,endDepth(tx+j*.056,L)+.024,.045,0xff392e,-1);
        }else{
          const inner=tx-s*.124,mid=tx+s*.058,outer=tx+s*.094;
          for(const oy of [0,.022]){
            const points=[[inner,ty+oy,endDepth(inner,L)+.014],[mid,ty+oy+.011,endDepth(mid,L)+.014],[outer,ty+oy-.017,endDepth(outer,L)+.014]];
            for(let j=1;j<points.length;j++){
              const a=points[j-1],b=points[j];beam(a,b,.016,0x4c2933);
              rod("luminous",0xef3736,[a[0],a[1],a[2]+.014],[b[0],b[1],b[2]+.014],.0072);
            }
          }
        }
        const side=W*.95;
        box("alloy",dark,s*side,base+.018,0,.068,.07,2*(axle-R));
        rod("enamel",accent,[s*side,base+.063,-axle+R],[s*side,base+.07,axle-R],.010);
        beam([s*.46,B+.035,glass[0]*L+.12],[s*(W+.015),B+.135,glass[0]*L+.12],.012,dark);
        box("enamel",c,s*(W+.035),B+.145,glass[0]*L+.12,.102,.055,.103);
        box("glass",0x91a9b5,s*(W+.035),B+.146,glass[0]*L+.174,.080,.035,.009);
        for(let j=0;j<4;j++)box("rubber",dark,s*(sleek?.44:.51),crown(.61)+.026,(.56+j*.037)*L,.17,.013,.024);
      }
      const grilleY=base+(sleek?.076:.107);
      if(sleek){
        for(const s of [-1,1])intake(s*W*.35,grilleY,W*.27,.065,0x424d54,2);
      }else if(classic||gt){
        intake(0,grilleY+.022,W*(gt?.53:.64),gt?.093:.073,classic?0xb2b4ac:0x818d8c,classic?3:4);
      }else{
        intake(0,grilleY,W*(utility?.61:.53),id==="D8"?.089:.068,utility?0x57626c:0x424e55,id==="D8"?6:id==="E6"?2:4);
      }
      for(const x of (classic?[-.16,.16]:gt?[0]:id==="E6"?[]:[-.17,-.25])){
        const stripe=classic?.088:gt?.025:x===-.17?.045:.012;
        const rows=Array.from({length:22},(_,i)=>{
          const t=-.95+(.95+glass[0]-.03)*i/21;
          return [[x-stripe,hoodSurface(x-stripe,t)+.002,endDepth(x-stripe,t*L)],[x+stripe,hoodSurface(x+stripe,t)+.002,endDepth(x+stripe,t*L)]];
        });surface(rows,"enamel",accent);
      }
    }
    function greenhouse(front,rf,rr,back,width,height,cap=true){
      const ts=[front,front+(rf-front)*.48,rf,(rf+rr)/2,rr,rr+(back-rr)*.56,back];
      const upper=[B+.045,B+(height-B)*.54,height-.021,height,height-.024,B+(height-B)*.48,B+.042];
      const widths=[.94,.94,.83,.82,.83,.93,.96];
      const rings=ts.map((t,i)=>{
        const w=width*widths[i],y=upper[i],z=t*L;
        return [[-width*.94,B-.014,z],[-width,B+.023,z],[-w,y-.021,z],[-w*.89,y,z],[0,y+.024,z],
          [w*.89,y,z],[w,y-.021,z],[width,B+.023,z],[width*.94,B-.014,z]];
      });
      skin(rings,"glass",smoke);
      if(cap)surface([2,3,4].map(i=>rings[i].slice(2,7).map(([x,y,z])=>[x,y+.007,z])),"enamel",c);
      if(cap){
        // The rear sail panel grows towards the haunch, leaving a real quarter
        // window between it and the door pillar. Each coupe has its own rake.
        for(const side of [-1,1]){
          const panel=[4,5,6].map((j,k)=>{
            const x=side*(width*widths[j]+.005),z=ts[j]*L;
            const spread=(sleek?.18:classic||gt?.22:utility?.078:.128)*(k===0?.34:k===1?.81:1);
            return [[x,upper[j]-.012,z-spread],[x+side*.011,upper[j]-.015,z+.007],
              [x+side*.009,upper[j]-.032,z+.011]];
          });
          surface(side>0?panel.slice().reverse():panel,"enamel",c);
        }
      }
      if(!roadster){
        const z=ts[0]*L+.072,rise=(upper[1]-upper[0])/(L*(ts[1]-ts[0]));
        for(const s of [-1,1]){
          beam([s*.12,upper[0]+.019+rise*.04,z-.032],[s*.23,upper[0]+.025+rise*.077,z+.005],.0045,dark);
          beam([s*.08,upper[0]+.032+rise*.076,z+.004],[s*.41,upper[0]+.018+rise*.087,z+.015],.0056,dark);
        }
      }
      for(const s of [-1,1]){
        for(const seq of [[0,1,2],[4,5,6]])for(let k=1;k<seq.length;k++){
          const a=seq[k-1],b=seq[k];beam([s*width*widths[a],upper[a]-.015,ts[a]*L],
            [s*width*widths[b],upper[b]-.015,ts[b]*L],utility?.023:.016,c);
        }
        if(!sleek && !roadster)beam([s*width,B+.025,rr*L-.085],[s*width*.82,height-.035,rr*L-.075],.019,dark);
        beam([s*width,B+.028,front*L],[s*width,B+.028,back*L],.012,classic?metal:dark);
        if(!sleek && !utility){
          const doorZ=(rr+.055)*L;
          const joints=[[s*(shellWidth(doorZ/L)*.987),B-.04,doorZ],
            [s*(shellWidth(.1)*.993),base+.12,doorZ-.065],
            [s*(shellWidth(-.1)*.988),base+.105,front*L+.07]];
          for(let k=1;k<joints.length;k++)beam(joints[k-1],joints[k],.006,dark);
          box("alloy",metal,s*(shellWidth(rr)*1.003),B-.047,doorZ-.10,.019,.021,.094);
        }
      }
    }
    if(formula){
      const section=(z,w,b,h)=>[[-w*.8,b,z],[-w,b+.06,z],[-w*.65,h,z],[0,h+.02,z],[w*.65,h,z],[w,b+.06,z],[w*.8,b,z]];
      skin([section(-L,.095,.24,.32),section(-.86,.16,.23,.41),section(-.35,.32,.18,.56),
        section(.10,.31,.16,.58),section(.65,.24,.18,.60),section(L*.87,.10,.21,.35)],"enamel",c);
      for(const s of [-1,1]){
        const pod=(z,x,w,b,h)=>[[x-w,b,z],[x-w,h-.04,z],[x-w*.7,h,z],[x+w*.64,h+.014,z],[x+w,h-.052,z],[x+w*.92,b,z]];
        skin([pod(-.25,s*.33,.135,.26,.47),pod(-.10,s*.38,.18,.22,.48),
          pod(.24,s*.40,.164,.20,.434),pod(.60,s*.28,.095,.20,.35)],"enamel",c);
        box("rubber",dark,s*.33,.376,-.253,.207,.098,.018);
        for(let i=0;i<3;i++)beam([s*.33-.087,.345+i*.028,-.264],[s*.33+.087,.345+i*.028,-.264],.0045,0x627077);
        for(const z of [-axle,axle])for(const y of [.22,.36])for(const dz of [-.26,.22])
          beam([s*.16,y,z+dz],[s*track,R,z],.015,dark);
      }
      box("rubber",dark,0,.174,-1.43,1.35,.045,.31);
      box("enamel",accent,0,.225,-1.45,1.30,.023,.17);
      for(const side of [-1,1]){
        p.box("alloy",dark,[side*.439,.262,-1.383],[.41,.019,.112],[-.16,0,0]);
        p.box("enamel",c,[side*.438,.289,-1.320],[.38,.016,.084],[-.23,0,0]);
      }
      for(const s of [-1,1])box("enamel",c,s*.67,.224,-1.44,.022,.14,.33);
      box("leather",dark,0,.575,-.04,.29,.054,.42);
      beam([0,.56,-.30],[0,.78,-.13],.017,dark);
      for(const s of [-1,1]){beam([0,.78,-.13],[s*.17,.76,.03],.021,dark);beam([s*.17,.76,.03],[s*.18,.63,.18],.020,dark);}
      box("enamel",c,0,.70,.34,.19,.29,.18);box("rubber",dark,0,.77,.238,.12,.10,.021);
      wing(1.26,.73,1.16,.28);
    }else if(bug){
      box("alloy",dark,0,.43,.01,.95,.11,1.89);seat(-.22,.57,.03,.30);seat(.22,.57,.03,.30);
      for(const s of [-1,1]){
        const x=s*.48;
        const pts=[[x,.47,-1.23],[x,.66,-.67],[x*.85,1.21,-.22],[x*.84,1.24,.36],[x,.62,1.03],[x,.48,1.20]];
        for(let i=1;i<pts.length;i++)beam(pts[i-1],pts[i],.031,dark);
        beam(pts[1],pts[4],.021,c);beam(pts[3],[x,.45,-.56],.022,c);beam(pts[2],[x,.47,.55],.024,dark);
        box("enamel",c,s*.48,.64,.10,.07,.21,.77);
        for(const z of [-axle,axle])for(const dz of [-.25,.25])beam([s*.35,.45,z+dz],[s*track,R,z],.024,metal);
      }
      box("enamel",c,0,.643,-.89,.81,.09,.54);box("enamel",c,0,1.245,.08,.85,.047,.66);
      beam([-.46,.48,-1.24],[.46,.48,-1.24],.031,metal);
      for(const x of [-.28,-.09,.09,.28])lamp(x,1.27,-.23,.054,0xffe197);
      for(const x of [-.27,0,.27])box("alloy",dark,x,.64,.78,.19,.23,.34);
      rod("rubber",dark,[0,.75,.93],[0,.87,1.10],.28);rod("alloy",metal,[0,.87,1.095],[0,.88,1.12],.12);
      for(const s of [-1,1]){
        for(let j=0;j<4;j++)box("alloy",0x899195,s*.30,.70,.68+j*.046,.13,.13,.014);
        for(const z of [.65,.77,.89])beam([s*.30,.694,z],[s*.44,.56,z+.12],.022,0x8a8171);
        beam([s*.46,.47,1.16],[s*.26,.57,1.31],.022,dark);
      }
      beam([-.26,.57,1.31],[.26,.57,1.31],.024,0x85918c);
    }else if(roadster){
      greenhouse(-.35,-.18,-.15,-.13,.47,.91,false);
      box("leather",dark,0,B+.029,.14,.93,.039,.68);
      for(const s of [-1,1]){
        seat(s*.23,B+.071,.09,.31);
        const hoop=[[s*.34,B+.01,.42],[s*.34,.89,.42],[s*.26,.96,.42],[s*.17,.89,.42],[s*.17,B+.01,.42]];
        for(let i=1;i<hoop.length;i++)beam(hoop[i-1],hoop[i],.022,metal);
      }
      const steering=new T.TorusGeometry(.104,.013,6,24);
      p.add(steering,"leather",dark,[-.218,.736,-.074],undefined,[-.53,0,0]);
      for(const s of [-1,1])beam([-.218,.732,-.074],[-.218+s*.079,.758,-.083],.008,metal);
      box("leather",dark,0,.657,.10,.115,.10,.34);
    }else{
      greenhouse(...glass,W*(proto?.64:hyper?.72:utility?.86:.80),H);
      if(truck){
        box("rubber",dark,0,B+.032,.96,1.12,.038,.89);
        for(let j=-4;j<=4;j++)box("alloy",0x4a5458,j*.105,B+.058,.97,.035,.022,.83);
        for(const s of [-1,1]){
          box("enamel",c,s*.64,B+.111,1.00,.085,.15,1.04);
          beam([s*.49,H-.04,.16],[s*.53,B+.11,1.04],.031,dark);
        }
        box("enamel",c,0,B+.11,1.52,1.25,.15,.10);
      }else if(van){
        for(const s of [-1,1]){
          box("enamel",c,s*W*.855,1.02,.63,.034,.44,.83);
          box("enamel",accent,s*W*.888,1.06,.65,.015,.065,.78);
          beam([s*.43,H+.09,-.54],[s*.43,H+.09,.91],.023,metal);
        }
        for(const z of [-.48,.78])beam([-.46,H+.09,z],[.46,H+.09,z],.024,dark);
        box("luminous",0xffaa42,0,H+.105,-.51,.45,.07,.12);
        const end=glass[3]*L;
        for(const x of [.28,.46])beam([x,B+.06,end+.017],[x,H-.06,glass[2]*L+.045],.012,metal);
        for(let j=1;j<5;j++){const u=j/5,z=end+.017+(glass[2]*L+.045-end-.017)*u;
          beam([.28,B+.06+(H-B-.12)*u,z],[.46,B+.06+(H-B-.12)*u,z],.009,metal);}
      }else if(proto||hyper){
        for(const s of [-1,1]){
          const side=s*.52;
          for(let j=0;j<6;j++)box("rubber",dark,side,B+.045,.48+j*.094,.22,.023,.033);
          beam([side*.8,H-.09,.23],[side*1.13,B+.05,.98],.043,c);
          const x=s*(W*.956);
          const aperture=[[x,.23,.11],[x+s*.048,.25,.51],[x+s*.036,.50,.62],[x-s*.035,.40,.16]];
          const fan=new T.BufferGeometry();
          fan.setAttribute("position",new T.Float32BufferAttribute(aperture.flat(),3));
          fan.setIndex(s>0?[0,2,1,0,3,2]:[0,1,2,0,2,3]);fan.computeVertexNormals();
          p.add(fan,"rubber",dark,[0,0,0]);beam(aperture[3],aperture[2],.015,hyper?accent:c);
        }
        if(proto){p.box("enamel",c,[0,.68,.84],[.028,.35,.85],[-.21,0,0]);wing(1.47,.79,1.44,.21);}
        else wing(1.32,.62,1.24,.13);
      }else if(id==="S8"){
        wing(1.19,.91,1.36,.19);for(const x of [-.30,-.10,.10,.30])lamp(x,.61,-1.48,.077,0xffdf97);
        box("rubber",dark,0,B+.067,-.78,.32,.058,.23);
      }else if(id==="T2")wing(.82,1.075,1.04,.14);
      else if(id==="D8"){wing(1.14,.95,1.43,.17);for(const s of [-1,1])box("rubber",dark,s*.41,B+.012,-.82,.21,.033,.20);}
      else if(classic){box("enamel",c,0,B+.055,-.71,.44,.076,.47);box("rubber",dark,0,B+.061,-.95,.31,.032,.019);}
      else if(id==="E6")for(let i=-7;i<7;i++){
        const x=i*W*.108,nx=(i+1)*W*.108,y=crown(1)-.021;
        rod("luminous",0xef514c,[x,y,endDepth(x,L)+.023],[nx,y,endDepth(nx,L)+.023],.008);
      }
    }
    const outlet=model.exhaust,z=profiles[id].outletZ;
    for(const x of outlet.ports){
      const y=outlet.height,r=outlet.lip;
      if(id==="E6"||id==="C4"){
        box("chrome",metal,x,y,z-.024,.195,.083,.095);
        box("rubber",dark,x,y,z+.025,.159,.051,.012);
      }else{
        rod("chrome",metal,[x,y,z-.12],[x,y,z+.02],r);
        rod("rubber",dark,[x,y,z+.020],[x,y,z+.024],r*.77);
      }
    }
    p.finish(body);
  };
})();
