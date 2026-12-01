/* Short pressure fronts and individual hot particles keep the pose and velocity at
   emission. Their strips occupy the end of the existing exhaust vertex buffer. */
(function(){
  "use strict";
  window.buildBoostDebris=function(car,tail,first,indices,stride){
    const count=52,sides=[-1,1],arcSteps=13,slots=3;
    let cursor=first;
    function strip(segments){
      const start=cursor;
      for(let i=0;i<segments;i++){const j=start+2*i;indices.push(j,j+1,j+2,j+2,j+1,j+3);}
      cursor+=2*(segments+1);return start;
    }
    const waves=Array.from({length:slots},()=>({start:-100,pose:new Float32Array(16),velocity:[0,0,0],
      strips:Array.from({length:4},()=>strip(arcSteps))}));
    const motes=Array.from({length:count},()=>({start:-100,strip:strip(1),p:[0,0,0],v:[0,0,0],up:[0,1,0]}));
    const elite=car.effect==="arc"?1:car.effect==="wing"?2:0;
    const outlets=window.RaceWake.jets(car);
    const pivots=window.LastCallBodies?.[car.id]?.pivots;
    const coach=window.coachProfile?.(car.id);
    const wheelX=pivots?Math.abs(pivots[3][0]):coach?.track??.637,wheelZ=pivots?pivots[3][2]:coach?.axle??.52;
    const prev=new Float32Array(16),pose=new Float32Array(16),velocity=[0,0,0],a=[0,0,0],b=[0,0,0],tan=[0,0,0];
    let old=-1,phase=0,serial=0,nextDrop=0,moteIndex=0,waveIndex=0,hadDrops=false,used=false;
    let random=3517;
    function rand(){random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296;}
    function at(out,m,x,y,z){
      for(let i=0;i<3;i++)out[i]=m[12+i]+m[i]*x+m[4+i]*y+m[8+i]*z;
    }
    function particle(m,time,side,wheel,cut){
      const e=motes[moteIndex];moteIndex=(moteIndex+1)%count;
      const outlet=side<0?outlets[0]:outlets[outlets.length-1];
      const x=wheel?side*wheelX:outlet[0],z=wheel?wheelZ:outlet[2]*tail;
      at(e.p,m,x+(rand()-.5)*.065,wheel?.045:outlet[1],z+.10*rand());
      const drag=wheel?.20+rand()*.18:cut?.43+rand()*.16:.59+rand()*.22;
      const vx=side*(wheel?1.15+rand()*2.4:1.4+rand()*4.8),vz=(wheel?1.8:2.5)+rand()*4.7;
      for(let j=0;j<3;j++){
        e.v[j]=velocity[j]*drag+m[j]*vx+m[8+j]*vz;e.up[j]=m[j+4];
      }
      e.lift=wheel?.42+rand()*1.2:(cut?.38:1.12)+rand()*(elite===2?1.7:3.2);
      e.life=wheel?.11+rand()*.115:.15+rand()*(cut?.11:.16);
      e.width=(wheel?.010:.014)+rand()*(wheel?.009:.015);
      e.length=.004+rand()*(wheel?.014:.022);
      e.ink=wheel?-5:cut?-6:elite===0?-2:elite===1?-3:-4;
      e.start=time;used=true;
    }
    function burst(m,time,stage){
      const w=waves[waveIndex];waveIndex=(waveIndex+1)%slots;
      w.pose.set(m);for(let i=0;i<3;i++)w.velocity[i]=velocity[i];w.start=time;w.stage=stage;
      w.life=stage===2?.235:stage===1?.18:.19;used=true;
      const total=car.exhaust?.flow==="curtain"?(stage===2?11:6):stage===2?18:stage===1?10:8;
      for(let i=0;i<total;i++)particle(m,time,i%2?1:-1,false,!stage);
    }
    function write(buffer,index,p,t,u,width,energy,color){
      for(let side=0;side<2;side++){
        const n=(index+side)*stride;
        buffer[n]=p[0];buffer[n+1]=p[1];buffer[n+2]=p[2];
        buffer[n+3]=t[0];buffer[n+4]=t[1];buffer[n+5]=t[2];buffer[n+6]=side?1:-1;
        buffer[n+7]=u;buffer[n+8]=width;buffer[n+9]=energy;buffer[n+10]=color;
      }
    }
    function hide(buffer,start,n){
      for(let i=start;i<start+n;i++)buffer[i*stride+9]=0;
    }
    function motePoint(out,e,t){
      const arc=e.lift*t-7.5*t*t;
      const h=e.ink===-5?Math.max(arc,-arc*.25):arc;
      for(let j=0;j<3;j++)out[j]=e.p[j]+e.v[j]*t+e.up[j]*h;
    }
    function wavePoint(out,w,age,side,layer,u){
      const life=age/w.life,cut=w.stage===0;
      const r=(w.stage===2?1.50:w.stage===1?.95:.72)*(.11+.89*(1-(1-life)**2))*(1-.16*layer);
      const ang=-.41+u*(elite===2?2.12:1.91)+layer*.25;
      const x=side*((elite===1?.10:.28)+r*(.27+.73*Math.cos(ang)));
      const y=.32+r*Math.sin(ang)*(elite===1?.60:.42);
      const z=tail*.99+.08+age*(cut?3.9:3.0)+r*(.12+u*.48)+layer*.20;
      at(out,w.pose,x,y,z);
      for(let i=0;i<3;i++)out[i]+=w.velocity[i]*age*(cut?.72:.77);
    }
    function reset(){
      old=-1;phase=0;serial=0;nextDrop=0;hadDrops=false;random=3517;
      for(const e of motes)e.start=-100;for(const w of waves)w.start=-100;
    }
    function shift(x,y,z){
      if(old<0)return;
      for(const w of waves){w.pose[12]-=x;w.pose[13]-=y;w.pose[14]-=z;}
      for(const e of motes){e.p[0]-=x;e.p[1]-=y;e.p[2]-=z;}
      prev[12]-=x;prev[13]-=y;prev[14]-=z;
    }
    function update(buffer,time,m,nitro,mini,state,calm){
      const dt=time-old;
      if(old>=0&&(dt<-.00001||dt>.22||Math.hypot(m[12]-prev[12],m[13]-prev[13],m[14]-prev[14])>18))reset();
      const stage=nitro?2:mini?1:0,slip=state?.slipAngle||0,speed=state?.speed||0;
      if(old<0)for(let j=0;j<3;j++)velocity[j]=-m[8+j]*speed;
      else if(dt>.00001)for(let j=0;j<3;j++)velocity[j]=(m[12+j]-prev[12+j])/dt;
      if(!calm && stage!==phase && (stage>phase || stage===0))burst(m,time,stage);
      phase=stage;
      const scrape=!stage && speed>5 && (state?.drifting || Math.abs(slip)>.145);
      if(!calm && (scrape || stage===2)){
        if(!hadDrops)nextDrop=time;
        const interval=scrape?.041:.070;
        while(nextDrop<=time+1e-6){
          const f=old<0?1:Math.min(1,Math.max(0,(nextDrop-old)/Math.max(.00001,dt)));
          for(let j=0;j<16;j++)pose[j]=old<0?m[j]:prev[j]+(m[j]-prev[j])*f;
          serial++;const outer=slip>0?-1:1;
          particle(pose,nextDrop,scrape&&serial%3?outer:serial%2?1:-1,scrape,false);
          if(scrape && Math.abs(slip)>.22)particle(pose,nextDrop,-outer,true,false);
          nextDrop+=interval;
        }
        hadDrops=true;
      }else hadDrops=false;
      old=time;prev.set(m);
      if(!used)return false;
      let live=false;
      for(const e of motes){
        const age=time-e.start;
        if(age>=e.life || e.start<0){hide(buffer,e.strip,4);continue;}
        live=true;const life=age/e.life;
        motePoint(a,e,age);motePoint(b,e,Math.max(-.009,age-e.length));
        for(let j=0;j<3;j++)tan[j]=a[j]-b[j];
        const strength=(1-life*life)*(e.ink===-6?.70:1);
        write(buffer,e.strip,b,tan,0,e.width*.22,strength,e.ink);
        write(buffer,e.strip+2,a,tan,1,e.width*(1-.64*life),strength,e.ink);
      }
      for(const w of waves){
        const age=time-w.start;
        if(w.start<0 || age>=w.life){for(const start of w.strips)hide(buffer,start,2*(arcSteps+1));continue;}
        live=true;const life=age/w.life,cut=w.stage===0;
        for(let j=0;j<4;j++){
          const side=sides[j%2],layer=j>>1;
          for(let i=0;i<=arcSteps;i++){
            const u=i/arcSteps;
            wavePoint(a,w,age,side,layer,u);wavePoint(b,w,age,side,layer,u+.004);
            for(let k=0;k<3;k++)tan[k]=b[k]-a[k];
            const width=(w.stage===2?.049:.032)*(1-.55*layer)*(.2+.8*Math.sin(u*Math.PI));
            const alpha=Math.sin(u*Math.PI)**.44*(1-life)**1.35*(layer?.46:cut?.57:.95);
            write(buffer,w.strips[j]+2*i,a,tan,u,width,alpha,cut?-6:-1);
          }
        }
      }
      used=live;return live;
    }
    return {vertices:cursor-first,reset,update,shift};
  };
})();
