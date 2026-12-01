/* The vehicle manifest is shared by the garage, the race renderer and the draw. */
(function(root){
  "use strict";
  const cars=[
    {id:"A7",name:"登机箱",type:"原装行李箱赛车",tier:"初始",paint:0x1555bd,trim:0xff693f,weight:0},
    {id:"T2",name:"橘子快线",type:"短轴拉力掀背车",tier:"精选",paint:0xf16e24,trim:0xffe8be,weight:13},
    {id:"P3",name:"潮汐",type:"双座敞篷跑车",tier:"精选",paint:0x1dafa7,trim:0xfff0ce,weight:11},
    {id:"C4",name:"夜港领航",type:"高顶赛事支援车",tier:"稀有",paint:0xeed5a2,trim:0x107078,weight:7},
    {id:"S8",name:"雪线 RS",type:"宽体雪地拉力车",tier:"稀有",paint:0x234bae,trim:0xffc63e,weight:8},
    {id:"L9",name:"日冕 LM",type:"长尾耐力原型车",tier:"典藏",paint:0xad233e,trim:0xf1c77e,weight:4},
    {id:"M6",name:"锈火 69",type:"经典肌肉快背轿跑",tier:"精选",paint:0x973c25,trim:0xefe0bd,weight:10},
    {id:"G12",name:"银湾 GT",type:"前置长车头旅行跑车",tier:"稀有",paint:0x126553,trim:0xe9c475,weight:7},
    {id:"R5",name:"沙蝎",type:"管架沙漠巴吉",tier:"稀有",paint:0xf6b332,trim:0x273541,weight:7},
    {id:"B4",name:"断层 T1",type:"长行程越野皮卡",tier:"稀有",paint:0x256991,trim:0xff9c40,weight:6},
    {id:"K1",name:"夜刃",type:"中置楔形超级跑车",tier:"典藏",paint:0x8464c8,trim:0x9af9e1,weight:4},
    {id:"F0",name:"弦光 F",type:"单座开轮方程式",tier:"典藏",paint:0xe65e34,trim:0xf1e7b2,weight:4},
    {id:"D8",name:"霓虹八号",type:"日系宽体漂移轿跑",tier:"精选",paint:0xc2d951,trim:0x354749,weight:10},
    {id:"E6",name:"极昼 E",type:"电动猎装旅行车",tier:"稀有",paint:0x7195b1,trim:0xe1f9ff,weight:9},
    {id:"FXX",name:"法拉利 FXX-K Evo",type:"赛道超跑 · 双侧焰脉",tier:"典藏",paint:0xb51e28,trim:0xff9240,weight:6},
    {id:"ONE",name:"奔驰 AMG ONE",type:"混动超跑 · 中置电弧喷流",tier:"典藏",paint:0x839daa,trim:0x69f9ed,weight:6},
    {id:"WR",name:"劳斯莱斯 MANSORY 魅影",type:"宽体双门轿跑 · 金色流光",tier:"典藏",paint:0x22242b,trim:0xe2bd7a,weight:6}
  ];
  const storageKey="last-call.garage.v1";
  // In-game chassis calibration, relative to the starter kart.
  // Launch force, speed ceiling, corner grip, mini-boost impulse, nitro efficiency.
  const setups={
    A7:["均衡","stream",1,1,1,1,1],
    T2:["灵巧起步","flare",1.13,.97,1.07,1.06,.96],
    P3:["轻量弯道","wave",1.07,1.01,1.12,.99,.98],
    C4:["稳定巡航","prism",.94,.98,1.15,.95,1.18],
    S8:["湿地抓地","pulse",1.02,1,1.20,1.08,.97],
    L9:["耐力直道","stream",1.02,1.10,1.02,.98,1.18],
    M6:["直线爆发","flare",1.20,1.04,.92,1.09,.92],
    G12:["高速巡航","wave",1.03,1.07,1.05,1.01,1.12],
    R5:["短轴出弯","pulse",1.12,.95,1.14,1.16,.95],
    B4:["重型抓地","prism",.97,.97,1.18,1.02,1.13],
    K1:["高速切弯","pulse",1.09,1.09,1.08,1.05,.94],
    F0:["轻量下压力","stream",1.15,1.08,1.18,1,.92],
    D8:["漂移反击","wave",1.04,1,1.03,1.28,.95],
    E6:["电动起步","pulse",1.21,.99,1.05,1.05,1.04],
    FXX:["起步与出弯爆发","inferno",1.23,1.06,1.02,1.30,.88],
    ONE:["高速与氮气极速","arc",1.13,1.17,1.06,1.07,.98],
    WR:["抓地与长氮续航","wing",.99,1.04,1.22,1.02,1.36]
  };
  // Positions are measured on each rear bumper, in vehicle-local metres.
  // A bank shares its origin with the metal outlet, the gas volume and the wake.
  function exhaust(flow,ports,height,colors,shape){
    return Object.assign({flow,ports,height,colors,width:.26,length:1.65,aspect:.76,
      spread:.13,lift:.005,life:.31,frequency:1,stagger:0,z:1,lip:.064},shape);
  }
  const exhausts={
    A7:exhaust("coil",[-.31,.31],.565,["#226bd4","#12cbe1","#c8fff2"],{width:.23,length:1.43,spread:.16,z:.998,life:.28}),
    T2:exhaust("combustion",[-.43],.316,["#ce2944","#ff782c","#ffecab"],{width:.35,length:1.52,frequency:1.7,lift:.07,lip:.09}),
    P3:exhaust("ripple",[-.42,.42],.275,["#116bb3","#16c3aa","#c4ffda"],{width:.27,length:1.73,spread:.26,aspect:.60}),
    C4:exhaust("curtain",[-.44,.44],.39,["#126c83","#4ae5b7","#fff0bd"],{width:.30,length:1.41,spread:.10,aspect:.43}),
    S8:exhaust("coil",[-.43,.43],.34,["#453fc1","#459cf4","#fff0b2"],{width:.26,length:1.56,spread:.23,stagger:.048,frequency:1.43}),
    L9:exhaust("cells",[-.16,.16],.45,["#b92544","#ff9863","#ffe7a8"],{width:.22,length:2.31,spread:.045,life:.37,frequency:.87}),
    M6:exhaust("combustion",[-.50,.50],.30,["#a12636","#ff6930","#ffdc83"],{width:.38,length:1.58,frequency:.64,stagger:.059,lip:.095}),
    G12:exhaust("ripple",[-.46,.46],.293,["#147e75","#70cf8e","#ffdc91"],{width:.25,length:2.04,spread:.097,aspect:.68,frequency:.76,life:.35}),
    R5:exhaust("combustion",[-.285,.285],.56,["#c84a26","#ffa52f","#fff2bc"],{width:.29,length:1.37,lift:.21,spread:.34,stagger:.035,frequency:1.3}),
    B4:exhaust("cells",[-.47,.47],.50,["#a5452e","#f58d47","#ccecff"],{width:.34,length:1.87,lift:.075,spread:.19,frequency:.83,lip:.085}),
    K1:exhaust("coil",[-.25,0,.25],.365,["#693bd0","#b68aff","#e4dbff"],{width:.225,length:2.02,spread:.29,aspect:.64,life:.34,accentPort:1,accent:"#55ffe2"}),
    F0:exhaust("cells",[0],.485,["#234db2","#7299ff","#ffdc9a"],{width:.30,length:2.52,spread:0,life:.36,lip:.091}),
    D8:exhaust("ripple",[-.54,.54],.279,["#693ab6","#ff59b5","#faf0ff"],{width:.32,length:1.62,spread:.36,aspect:.55,life:.35,stagger:.025,accentPort:1,accent:"#47ecd9"}),
    E6:exhaust("curtain",[-.38,.38],.34,["#365ebc","#43d9d8","#b6ffca"],{width:.33,length:1.94,aspect:.34,spread:.18,frequency:.74,life:.37}),
    FXX:exhaust("combustion",[-.34,.34],.35,["#bb1238","#ff4b13","#ffdb80"],{width:.43,length:2.03,aspect:.82,spread:.14,z:1.03,stagger:.028,life:.36,frequency:1.13,
      fans:[{reach:[1.26,.43,1.18],radius:.40,delay:.054}]}),
    WR:exhaust("curtain",[-.49,.49],.26,["#b76270","#f2b45a","#fff0bc"],{width:.33,length:2.20,aspect:.69,spread:.15,z:1.03,life:.37,frequency:.78,
      fans:[{reach:[1.15,.35,1.72],radius:.35,delay:.055},{reach:[1.92,.79,1.40],radius:.34,delay:.116}]})
  };
  for(const car of cars){
    const [role,effect,launch,top,grip,spray,endurance]=setups[car.id];
    Object.assign(car,{role,effect,tune:{launch,top,grip,spray,endurance}});
    if(exhausts[car.id])car.exhaust=exhausts[car.id];
  }
  const find=id=>cars.find(v=>v.id===id);
  function createGarage(startingTickets=12,onChange=()=>{}){
    let memory=null,temporary=false;
    const initial=()=>({edition:2,tickets:startingTickets,owned:["A7"],equipped:"A7",duplicates:0,lastPack:[]});
    function load(){
      let s=memory;
      if(!temporary){
        try{s=JSON.parse(root.localStorage.getItem(storageKey)) || memory;}
        catch(_){s=memory;}
      }
      if(!s || !Array.isArray(s.owned))return initial();
      const owned=cars.filter(v=>v.id==="A7" || s.owned.includes(v.id)).map(v=>v.id);
      const balance=Number.isSafeInteger(s.tickets)?Math.max(0,s.tickets):0;
      const welcome=s.edition===2?0:11+2*Math.max(0,Math.min(2,Math.floor(Number(s.checks)||0)));
      const lastPack=Array.isArray(s.lastPack)?s.lastPack.slice(0,10).filter(v=>v && owned.includes(v.id)).map(v=>({id:v.id,duplicate:!!v.duplicate})):[];
      return {edition:2,owned,equipped:owned.includes(s.equipped)?s.equipped:"A7",
        tickets:balance+welcome,lastPack,
        duplicates:Math.max(0,Math.min(2,Number(s.duplicates)||0)),
      };
    }
    function transaction(change){
      function commit(){
        const s=load(),result=change(s);
        try{root.localStorage.setItem(storageKey,JSON.stringify(s));temporary=false;}
        catch(_){temporary=true;}
        memory=s;onChange();return result;
      }
      return root.navigator?.locks?root.navigator.locks.request(storageKey,commit):Promise.resolve(commit());
    }
    function pool(s){
      if(s.owned.length===cars.length)return [];
      return cars.filter(v=>v.weight && (s.duplicates<2 || !s.owned.includes(v.id)));
    }
    function drawMany(count){return transaction(s=>{
      if((count!==1 && count!==10) || s.tickets<count || s.owned.length===cars.length)return [];
      const results=[];
      for(let i=0;i<count && s.owned.length<cars.length;i++){
        const choices=pool(s);
        let roll=Math.random()*choices.reduce((sum,v)=>sum+v.weight,0);
        const winner=choices.find(v=>(roll-=v.weight)<0)||choices[choices.length-1];
        const duplicate=s.owned.includes(winner.id);
        if(duplicate)s.duplicates++;
        else{s.owned.push(winner.id);s.duplicates=0;}
        results.push({id:winner.id,duplicate});
      }
      s.tickets-=results.length;s.lastPack=results;
      return results;
    });}
    return {load,pool,drawMany,get temporary(){return temporary;},
      init(){return transaction(()=>{});},
      award(checkpoint=false){return transaction(s=>{
        if(s.owned.length===cars.length)return 0;
        const amount=checkpoint?2:4;s.tickets+=amount;return amount;
      });},
      async draw(){return (await drawMany(1))[0]||null;},
      equip(id){return transaction(s=>{if(s.owned.includes(id))s.equipped=id;});}
    };
  }
  root.LastCallFleet={cars,find,storageKey,createGarage};
})(typeof window==="object"?window:globalThis);
