/* Render the prize rig only when the visible card or its orientation changes. */
window.createCardStudio=function(host){
  const T=window.THREE;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.99,1.99,1.12,-1.12,.1,30);
  scene.add(new T.HemisphereLight(0xe4efff,0x54463c,1.12));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
  }
  light(0xffead4,2.2,3,6,-3);light(0xb7e1ff,2.3,-3,2,3);
  const room=new T.Scene();room.background=new T.Color(0x303a42);
  const geometry=new T.PlaneGeometry(1,1),emitter=new T.MeshBasicMaterial({color:new T.Color(4,4,4)});
  for(const [x,y,z,w,h] of [[-3,3,1,6,1.1],[3,2,-1,5,.41],[0,5,-2,5,2],[-1,1,-5,4,.24]]){
    const panel=new T.Mesh(geometry,emitter);panel.position.set(x,y,z);panel.scale.set(w,h,1);panel.lookAt(0,.7,0);room.add(panel);
  }
  const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromScene(room,.025);
  scene.environment=env.texture;pmrem.dispose();geometry.dispose();emitter.dispose();
  let rig=null,request=0,dx=0,dy=0;
  function clear(){
    if(!rig)return;
    scene.remove(rig.group);
    const materials=new Set();
    rig.group.traverse(m=>{if(m.isMesh){m.geometry.dispose();if(m.isInstancedMesh)m.dispose?.();materials.add(m.material);}});
    materials.forEach(m=>{m.map?.dispose();m.dispose();});rig=null;
  }
  function draw(){
    request=0;
    const width=host.clientWidth,height=host.clientHeight;if(!rig || !width || !height)return;
    renderer.setSize(width,height,false);
    const turn=.875+dx*.27,dist=6.14;
    cam.position.set(Math.sin(turn)*dist,1.73+dy*.24,-Math.cos(turn)*dist);
    cam.zoom=1.04;cam.lookAt(0,.54,0);cam.updateProjectionMatrix();renderer.render(scene,cam);
    host.dataset.ready="true";
  }
  host.replaceChildren(renderer.domElement);
  window.addEventListener("collector-ready",draw);
  return {
    show(id){clear();rig=buildSuitcase(id);scene.add(rig.group);draw();},
    hide(){cancelAnimationFrame(request);request=0;clear();delete host.dataset.ready;renderer.clear();},
    pose(x,y){dx=x;dy=y;if(!request)request=requestAnimationFrame(draw);},
    dispose(){window.removeEventListener("collector-ready",draw);cancelAnimationFrame(request);clear();env.dispose();renderer.dispose();renderer.forceContextLoss();host.replaceChildren();delete host.dataset.ready;}
  };
};
