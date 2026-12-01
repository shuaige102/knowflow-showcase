/* Fixed-step racing simulation. Coordinates are metres, speed is metres per second. */
(function (root) {
  "use strict";
  const LIMIT = 35;
  const STEP = 1 / 60;
  // Rendering uses -Z forward, while Rainridge measures yaw in a +Z road frame.
  if (typeof module === "object" && module.exports && !root.PV?.DrivingDynamics) require("./rainridge/src/driving.js");
  const anchors = [
    [0, 0], [55, 0], [110, -6], [158, -12], [217, 4], [270, 12],
    [327, -9], [377, -9], [426, 2], [465, 2], [544, 2],
    [607, 11], [686, -9], [766, -14], [844, 9], [925, 17], [987, 5],
    [1054, -12], [1136, 5], [1204, 4], [1260, 4], [1342, -16],
    [1410, -18], [1478, 3], [1558, 17], [1625, 8], [1694, -10],
    [1756, -15], [1833, 8], [1901, 15], [1970, 1], [2100, 1],
    [2315,1],[2394,14],[2450,-4],[2510,-17],[2580,6],[2650,12],[2710,-6],[2780,-14],[2860,7],[2920,1],
    [3219,1],[3295,-17],[3356,0],[3418,17],[3486,-5],[3544,-19],[3611,-2],[3676,16],[3737,4],[3804,-17],[3882,8],[3930,1],
    [4218,1],[4280,15],[4336,-7],[4392,-18],[4450,2],[4509,18],[4568,2],[4620,-15],[4678,-1],[4731,17],
    [4787,0],[4842,-18],[4905,-5],[4961,14],[5015,1],[5080,1]
  ];
  const courses={
    tour:{name:"海岸联程",start:0,end:2040,limit:140,code:"L3",target:"灯塔码头",check:[510,1240,2040],labels:["航站楼","夕照机坪","海湾公路"],copy:"穿过 A7，驶上夕照机坪，沿海湾一路开到灯塔码头。"},
    a7:{name:"A7 航站楼",start:0,end:510,limit:35,code:"A7",target:"A7 登机口",check:[130,340,510],labels:["出发大厅","候机区","登机廊"],copy:"登机口还有 35 秒关闭。开着行李箱穿过候机大厅。"},
    apron:{name:"夕照机坪",start:510,end:1240,limit:50,code:"T2",target:"海湾入口",check:[758,995,1240],labels:["机库弯","塔台直道","海堤出口"],copy:"从 A7 出发，在 04 号机库弯里出弯小喷，穿过玻璃登机桥下方，冲向海湾入口。"},
    coast:{name:"海湾公路",start:1240,end:2040,limit:55,code:"P3",target:"灯塔码头",check:[1500,1760,2040],labels:["海堤","跨海桥","灯塔港"],copy:"越过斜拉桥，在海湾连续弯里蓄能，驶向灯塔下的码头。"}
  };
  // Each gate specifies world distance and lateral centre. Width is the opening
  // between the two illuminated posts; crossing is judged at the car centre.
  const stages=[
    {name:"航站初行",start:0,end:270,limit:27,theme:"a7",target:"候机区终点",check:[80,175,270],labels:["起步","值机岛","候机区"],tip:"按住 W 起步，轻点 A、D，从锥桶旁留出一个车身。",gates:[],required:0,width:0},
    {name:"机坪穿门",start:550,end:1080,limit:42,theme:"apron",target:"西机库",check:[725,900,1080],labels:["停机坪","塔台","西机库"],tip:"从两根青色灯柱中间驶过。第一道门很宽，可以提早对正。",gates:[[650,-1.7],[814,2.1],[987,-1.8]],required:1,width:6.2},
    {name:"海湾连弯",start:1240,end:2040,limit:54,theme:"coast",target:"灯塔码头",check:[1500,1760,2040],labels:["海堤","跨海桥","灯塔港"],tip:"抬头找下一道门，利用长弯漂移，直道再放氮气。",gates:[[1328,-2.4],[1507,2.3],[1710,-2.5],[1915,2.1]],required:2,width:5.4},
    {name:"夜港货场",start:2300,end:2940,limit:42,theme:"cargo",target:"四号货棚",check:[2500,2730,2940],labels:["集装区","龙门吊","货棚"],tip:"两辆拖车会横穿货道。先看警示灯，再切入货柜间的灯门。",gates:[[2408,2.2],[2531,-2.5],[2694,2.7],[2850,-2.6]],required:3,width:4.8},
    {name:"白鹭风场",start:3200,end:3940,limit:45,theme:"wind",target:"海堤泵站",check:[3430,3680,3940],labels:["芦苇滩","风机阵列","泵站"],tip:"灯门沿堤岸左右交替。过门后就松开原方向，为下一个反向弯留空间。",gates:[[3308,-2.7],[3444,2.6],[3565,-2.8],[3710,2.7],[3845,-2.7]],required:4,width:4.2},
    {name:"星岭夜航",start:4200,end:5080,limit:50,theme:"summit",target:"山脊天文台",check:[4490,4780,5080],labels:["松林入口","观星台","山脊终点"],tip:"在窄灯门间预判连续弯。出弯回正后用 Shift，把漂移换成冲刺时间。",gates:[[4274,2.6],[4424,-2.7],[4542,2.9],[4702,-2.9],[4826,2.8],[4980,-2.9]],required:5,width:3.7}
  ];
  stages.forEach((stage,index)=>{
    stage.level=index+1;stage.code="S"+stage.level;
    courses[stage.code]=stage;
  });
  function deadline(car){
    if(car.course!==courses.tour)return car.course.limit;
    return car.s<510?35:car.s<1240?85:140;
  }
  const route = {
    length:5080,
    bridgeJoints:[359,395,433,471,1488,1528,1568,1608,1648,1688,1728,1768],
    center(s) {
      if (s <= 0) return 0;
      for (let i = 1; i < anchors.length; i++) {
        const [end, b] = anchors[i];
        if (s > end) continue;
        const [start, a] = anchors[i - 1];
        const t = (s - start) / (end - start);
        return a + (b - a) * t * t * (3 - 2 * t);
      }
      return anchors[anchors.length - 1][1];
    },
    slope(s) { return (this.center(s + 0.25) - this.center(s - 0.25)) * 2; },
    sector(s) {
      if(s<510)return s<130?"出发大厅":s<340?"候机区":"登机廊";
      if(s<1240)return s<758?"机库弯":s<995?"塔台直道":"海堤出口";
      if(s<2200)return s<1500?"海堤":s<1760?"跨海桥":"灯塔港";
      const stage=s<3100?stages[3]:s<4100?stages[4]:stages[5];
      return stage.labels[s<stage.check[0]?0:s<stage.check[1]?1:2];
    }
  };
  // World limits are shared by scenery, spatial audio and both renderers.
  route.apronHangar={start:614,end:694,bays:8};
  route.apronBridge=926;
  route.hangarCover=function(s){
    const {start,end}=this.apronHangar;
    const t=Math.max(0,Math.min(1,(s-start+1.5)/6,(end+1.5-s)/6));
    return t*t*(3-2*t);
  };
  const rows = [
    [42, [-4.2, -2.4], "cone"], [64, [0.4], "case"], [82, [0.1, 1.9], "cone"],
    [119, [3.1], "case"], [155, [-0.5, 1.2], "cone"], [182, [-3.7], "case"],
    [215, [2, 3.8, 5.5], "cone"], [247, [-0.2], "case"], [275, [-4.2,-2.5], "cone"],
    [310, [1.7,3.6], "case"], [342, [0,1.8], "cone"], [365, [3.8,5.5], "cone"], [383, [-3.2], "case"],
    [419, [1.7,3.5], "cone"], [451, [-1.4], "case"], [479, [3.8,5.5], "cone"],
    [572,[-3.4,-1.7],"cone"],[629,[2.8],"case"],[674,[.5,2.2],"cone"],
    [725,[-4.2,-2.5],"cone"],[779,[3.4],"case"],[829,[-1.4,.3],"cone"],
    [899,[2.1,3.8],"cone"],[965,[-3],"case"],[1028,[1.4,3.2],"cone"],
    [1080,[-1.7],"case"],[1158,[-4,-2.3],"cone"],[1193,[3.4],"case"],
    [1300,[2,3.7],"cone"],[1368,[-2.8],"case"],[1427,[-3.2,-1.5],"cone"],
    [1480,[2.8,4.5],"cone"],[1543,[-3.7],"case"],[1613,[.4,2.1],"cone"],
    [1677,[-3.5,-1.8],"cone"],[1739,[2.8],"case"],[1811,[-3.3,-1.6],"cone"],
    [1877,[2.8,4.5],"cone"],[1940,[-2.8],"case"],[1989,[1.4,3.1],"cone"],
    [2353,[-2.6,-.9],"cone"],[2391,[-2.8],"case"],[2448,[1.6,3.4],"cone"],[2497,[2.7],"case"],
    [2564,[-3.5,-1.7],"cone"],[2618,[1.2,3.0],"cone"],[2664,[-2.4],"case"],[2739,[1.8,3.5],"cone"],
    [2798,[-2.1],"case"],[2831,[2.6,4.2],"cone"],[2894,[-3.3,-1.6],"cone"],
    [3253,[1.1,2.9],"cone"],[3292,[2.4],"case"],[3343,[-3.6,-1.8],"cone"],[3389,[.6,2.4],"cone"],
    [3432,[-2.7],"case"],[3485,[2.0,3.8],"cone"],[3524,[1.1],"case"],[3592,[-2.4,-.6],"cone"],
    [3636,[2.2],"case"],[3681,[-3.7,-2.0],"cone"],[3747,[1.5,3.1],"cone"],[3788,[-2.4],"case"],
    [3832,[2.5],"case"],[3894,[-2.8,-1.0],"cone"],
    [4240,[-3,-1.3],"cone"],[4261,[-2.6],"case"],[4307,[1.4,3.2],"cone"],[4354,[-2.3],"case"],
    [4407,[1.9,3.6],"cone"],[4461,[-3.8,-2.0],"cone"],[4500,[1.1],"case"],[4528,[-2.6],"case"],
    [4573,[1.6,3.3],"cone"],[4611,[-2.2],"case"],[4651,[.8,2.5],"cone"],[4689,[2.8],"case"],
    [4738,[-2.8,-1.1],"cone"],[4772,[1.6],"case"],[4811,[-1.6,-3.3],"cone"],[4860,[2.2],"case"],
    [4911,[-3,-1.3],"cone"],[4964,[2.7],"case"],[5020,[-2.6,-.85],"cone"]
  ];
  const obstacles = rows.flatMap(([s, positions, type]) =>
    positions.map(x => ({id: s + "/" + x, s, x, type, radius: type === "case" ? 0.77 : 0.43})));
  obstacles.push({id:"service-west",s:193,x:0,type:"trolley",radius:1.15,phase:.75},
    {id:"service-east",s:403,x:0,type:"trolley",radius:1.15,phase:3.6},
    {id:"apron-crossing",s:863,x:0,type:"trolley",radius:1.15,phase:1.6},
    {id:"hangar-crossing",s:1119,x:0,type:"trolley",radius:1.15,phase:4.3},
    {id:"cargo-west",s:2472,x:0,type:"trolley",radius:1.15,phase:1.15},
    {id:"cargo-shed",s:2766,x:0,type:"trolley",radius:1.15,phase:3.8});
  function obstacleX(obstacle,time) {
    return obstacle.type === "trolley" ? 4.35 * Math.sin(time * .66 + obstacle.phase) : obstacle.x;
  }
  const pavement={type:"pavement",themeId:0,wet:.22,puddles:false};
  const terminalFloor={...pavement,speedScale:19/40.5};
  const airportTrack={
    roadHalfWidth:7.4,shoulderStart:5.7,wallOffset:7.56,
    sampleAtS(s){
      const yaw=-Math.atan(route.slope(s));
      return {yaw,pitch:0,bank:0,pos:[-route.center(s),0,s],right:[-Math.cos(yaw),0,Math.sin(yaw)],seg:s<510?terminalFloor:pavement};
    }
  };
  const clamp = (value, a, b) => Math.min(b, Math.max(a, value));
  function fresh(course=courses.a7,modelId="A7") {
    const drive=new root.PV.DrivingDynamics(root.LastCallFleet?.find(modelId)?.tune);
    drive.reset();drive.s=course.start;drive.speed=0;drive.autoDemo=false;
    return {drive,course,modelId,s:course.start,gateIndex:0,gatesHit:0,lastGateHit:false,x:0,lateral:0,speed:0,steer:0,steerAxis:0,
      heading:Math.atan(route.slope(course.start)),travelHeading:Math.atan(route.slope(course.start)),yawRate:0,cornerLoad:0,slipAngle:0,
      drifting:false,driftDistance:0,bestSlide:0,slideDistance:0,exitLength:0,cleanExits:0,miniCharge:0,miniWindow:0,miniBoost:0,
      acceleration:0,throttle:0,braking:false,energy:drive.boost,boost:0,boostsUsed:0,
      hitFlash:0,recovery:0,hits:0,hitIds:new Set(),contacts:new Map(),lastImpact:null,time:0,outcome:null};
  }
  function stopDrivingInput(car, reason){
    car.drive.cancelDriftRelease(reason);
    car.drive.boosting=false;car.boost=car.miniBoost=car.miniWindow=car.miniCharge=0;
  }
  function handleContact(car, oldS, oldX, ds, h) {
    let strongest = null;
    for (const obj of obstacles) {
      if (car.hitIds.has(obj.id) || oldS > obj.s + .8 || car.s < obj.s - .8) continue;
      const fraction = ds > 0 ? clamp((obj.s - oldS) / ds, 0, 1) : 0;
      const lateralGap = oldX + (car.x - oldX) * fraction - obstacleX(obj,car.time + fraction * h);
      const width = .66 + obj.radius;
      if (Math.abs(lateralGap) > width) continue;
      car.hitIds.add(obj.id);
      const overlap = 1 - Math.abs(lateralGap) / width;
      const loss = obj.type === "cone" ? .25 + overlap * .20 : .42 + overlap * .17;
      const side=Math.sign(lateralGap);
      const contact={type:obj.type, side, loss, speedLost:car.speed*loss,
        time:car.time+fraction*h, push: -side || Math.sign(car.travelHeading) || 1};
      car.contacts.set(obj.id,contact);
      if (!strongest || loss > strongest.loss) strongest = contact;
    }
    if (!strongest) return;
    car.lastImpact = strongest;
    car.hits++;
    car.speed *= 1 - strongest.loss;
    car.drive.latVel+=strongest.side*strongest.loss*1.6;
    car.drive.speed=car.speed;
    stopDrivingInput(car,"prop");
    car.recovery = strongest.type === "cone" ? .8 : 1.6;
    car.hitFlash = .55;
    car.drifting = false;
  }
  function step(car, keys, dt = STEP) {
    if (car.outcome) return;
    const previousDeadline=deadline(car);
    const remaining = Math.max(0, previousDeadline - car.time);
    const h = Math.min(dt, remaining);
    if(h<=0){car.outcome="timeout";return;}
    const drive=car.drive,oldSpeed=car.speed,oldS=car.s,oldX=car.x;
    const wasBoosting=car.boost>0,oldImpacts=drive.impactCount;
    // Keep the original course distances, moving props, start grid and finish clocks.
    drive.s=car.s;drive.lat=car.x;drive.speed=car.speed;drive.boost=car.energy;
    car.steer=Number(!!keys.right)-Number(!!keys.left);
    car.braking=!!keys.brake;car.throttle=keys.gas&&!keys.brake?1:0;
    const recovering=car.recovery>0;
    drive.step(h,{steer:car.steer,throttle:recovering?car.throttle*.18:car.throttle,brake:Number(car.braking),
      handbrake:!!keys.drift,boost:!!keys.boost&&!recovering,miniTap:!recovering&&!!(keys.miniTap||keys.gasTap)},airportTrack);
    const ds=drive.s-oldS;
    car.s=drive.s;car.x=drive.lat;car.lateral=drive.latVel;car.speed=drive.speed;
    car.steerAxis=drive.steerInput;car.slipAngle=-drive.driftAngle;car.yawRate=-drive.yawRate;
    car.travelHeading=Math.atan(route.slope(car.s))-drive.courseAngle;
    car.heading=car.travelHeading+car.slipAngle;
    car.cornerLoad=clamp(-drive.yawRate*drive.speed/13,-1,1);
    car.energy=drive.boost;car.boost=drive.boosting?1:0;
    if(car.boost&&!wasBoosting)car.boostsUsed++;
    car.drifting=Math.abs(drive.driftAngle)>.14 && car.speed>14 && !drive.contactSide && !recovering;
    car.hitFlash=Math.max(0,car.hitFlash-h);car.recovery=Math.max(0,car.recovery-h);
    if(drive.impactCount>oldImpacts){
      car.lastImpact={type:"rail",side:drive.contactSide,speedLost:drive.impactSpeedLoss,time:car.time+h};
      car.hits++;car.hitFlash=.42;
    }
    if(car.course===courses.tour && previousDeadline<140){
      const gate=previousDeadline===35?510:1240;
      if(car.s<gate && car.s>=gate-1e-9)car.s=gate;
    }
    handleContact(car,oldS,oldX,ds,h);
    const release=drive.consumeDriftRelease();
    if(car.drifting){
      car.slideDistance+=ds;car.driftDistance+=ds;
      car.exitLength=car.slideDistance;car.bestSlide=Math.max(car.bestSlide,car.slideDistance);
    }else car.slideDistance=0;
    if(recovering)drive.cancelDriftRelease("prop");
    else if(release)car.cleanExits++;
    car.miniBoost=drive.miniTime;car.miniWindow=drive.miniWindow;car.miniCharge=drive.miniCharge;
    car.acceleration=(car.speed-oldSpeed)/h;
    const gate=car.course.gates?.[car.gateIndex];
    if(gate && oldS<gate[0] && car.s>=gate[0]){
      const crossingX=oldX+(car.x-oldX)*(gate[0]-oldS)/(car.s-oldS);
      car.lastGateHit=Math.abs(crossingX-gate[1])<=car.course.width*.5;
      if(car.lastGateHit)car.gatesHit++;
      car.gateIndex++;
    }
    if (car.s >= car.course.end - 1e-9) {
      const fraction = clamp((car.course.end - oldS) / Math.max(ds, 1e-12), 0, 1);
      car.time += h * fraction;
      car.s = car.course.end;
      car.outcome = car.gatesHit<(car.course.required||0)?"gates":"win";
    } else {
      car.time += h;
      const limit=deadline(car);
      if (car.time >= limit - 1e-9) { car.time = limit; car.outcome = "timeout"; }
      else if(h<dt && limit>previousDeadline)step(car,{...keys,boost:false},dt-h);
    }
  }
  // Prop motion is sampled from race time, so retries and pauses have identical poses.
  function impactPose(contact,time){
    const t=Math.max(0,time-contact.time);
    const cone=contact.type==="cone", cart=contact.type==="trolley";
    const impulse=Math.min(1,contact.speedLost/9), dir=contact.push;
    const settle=1-Math.exp(-t*(cone?4.5:cart?8:3.4));
    if(cart){
      const rock=Math.sin(t*15)*Math.exp(-t*5)*impulse;
      return {x:dir*.16*rock,forward:.09*rock,y:0,pitch:.055*rock,roll:dir*.13*rock,yaw:0};
    }
    const bounce=Math.abs(Math.sin(t*(cone?12:10)))*Math.exp(-t*(cone?4:6))*impulse;
    return {x:dir*settle*impulse*(cone?1.5:.75),forward:settle*impulse*(cone?2.2:1.05),
      y:bounce*(cone?.48:.19)+settle*(cone?.29:.39),
      pitch:-settle*(cone?1.24:.72),roll:-dir*settle*(cone?.69:.67),
      yaw:dir*settle*impulse*(cone?1.18:.38)};
  }
  root.LastCall = {route,courses,stages,deadline,obstacles, obstacleX, impactPose, fresh, stopDrivingInput, step, STEP, LIMIT};
})(typeof window === "object" ? window : globalThis);

