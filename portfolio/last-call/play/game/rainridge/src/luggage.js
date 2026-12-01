/* The mountain pass uses its native depth, reflection, lighting and shadow passes.
   The host supplies the same articulated suitcase rig used by the airport races. */
(function (PV) {
  "use strict";
  PV.createLuggageView = function (gl) {
    const {THREE:T, buildSuitcase} = parent;
    const rig=buildSuitcase(parent.LastCallRidgeHost.equipped), parts=[], root=new T.Matrix4(), local=new T.Matrix4(), world=new T.Matrix4();
    rig.group.rotation.y=Math.PI;
    rig.group.scale.setScalar(1.10);
    const shader=PV.createProgram(gl,`#version 300 es
      layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
      layout(location=2) in vec2 aUV; layout(location=3) in vec3 aColor;
      uniform mat4 uVP,uObject,uLensA,uLensB,uLensC; uniform vec3 uPhotoOrigin;
      out vec3 vPos,vNormal,vTint,vPhotoA,vPhotoB,vPhotoC,vRest,vLocalNormal; out vec2 vUV;
      void main(){
        vec4 p=uObject*vec4(aPos,1.0); vPos=p.xyz; vNormal=transpose(inverse(mat3(uObject)))*aNormal;
        vTint=aColor; vUV=aUV; gl_Position=uVP*p;
        vec4 rest=vec4(aPos+uPhotoOrigin,1.0);vRest=rest.xyz;vLocalNormal=aNormal;
        vPhotoA=(uLensA*rest).xyz;vPhotoB=(uLensB*rest).xyz;vPhotoC=(uLensC*rest).xyz;
      }`,`#version 300 es
      precision highp float;
      in vec3 vPos,vNormal,vTint; in vec2 vUV;
      in vec3 vPhotoA,vPhotoB,vPhotoC,vRest,vLocalNormal;uniform vec3 uBlend,lcLook,lcTint;uniform vec4 lcSource;uniform int uCollector;
      uniform sampler2D uLabel; uniform vec3 uTint; uniform vec4 uSurface;
      uniform int uHasMap,uMultiply; uniform float uOpacity;uniform vec2 uFlow;
      ${parent.LastCallBoostGLSL}
      ${parent.exhaustBounceGLSL}
      ${PV.PBR_GLSL}
      out vec4 fragColor;
      void main(){
        vec4 decal=uHasMap==1?texture(uLabel,flowUV(vUV,uFlow)):vec4(1.0);
        if(uMultiply==1){fragColor=vec4(decal.rgb,1.);return;}
        if(uFlow.y>0.)decal.rgb*=flowRadiance(vUV,uFlow);
        if(uCollector==1)decal=texture(uLabel,vPhotoA.xy/vPhotoA.z)*uBlend.x+
          texture(uLabel,vPhotoB.xy/vPhotoB.z)*uBlend.y+texture(uLabel,vPhotoC.xy/vPhotoC.z)*uBlend.z;
        vec3 alb=vTint*uTint*pow(decal.rgb,vec3(2.2));
        vec3 n=normalize(vNormal),v=normalize(uCamPos-vPos);
        float shadow=mix(.65,1.0,sampleShadowPCF(vPos,n));
        vec3 col=evalPBR(vPos,n,v,alb,uSurface.x,uSurface.y,.98,uSurface.z,shadow);
        col+=.20*alb+.18*uSurface.z*sampleRainyIBL(reflect(-v,n),uSurface.x);
        col=mix(col,alb*1.4,uSurface.w);
        if(uCollector==1)col=exhaustBounce(vRest,normalize(vLocalNormal),lcLook,col,lcSource,lcTint);
        fragColor=vec4(col,uOpacity*decal.a);
      }`);
    const blank=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,blank);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const surfaceMaps=new Map();
    function surfaceTexture(map){
      if(surfaceMaps.has(map))return surfaceMaps.get(map);
      const tex=gl.createTexture();surfaceMaps.set(map,tex);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      function upload(){
        if(gl.isContextLost())return;
        gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        let source=map.image;
        const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE),scale=limit/Math.max(source.width,source.height);
        if(scale<1){
          const c=document.createElement("canvas");c.width=Math.max(1,Math.floor(source.width*scale));c.height=Math.max(1,Math.floor(source.height*scale));
          c.getContext("2d").drawImage(source,0,0,c.width,c.height);source=c;
        }
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      }
      if(map.image && ("complete" in map.image) && !map.image.naturalWidth)map.image.addEventListener("load",upload,{once:true});
      else upload();
      return tex;
    }
    rig.group.traverse(node=>{
      if(!node.isMesh)return;
      const m=node.material,g=node.geometry,a=g.attributes;
      const mesh=PV.createMesh(gl,{positions:a.position.array,normals:a.normal.array,uvs:a.uv?.array,
        colors:a.color?.array,indices:g.index?.array});
      const texture=m.map?surfaceTexture(m.map):blank;
      parts.push({node,mesh,material:m,texture,hasColor:!!a.color,matrices:Array.from({length:node.isInstancedMesh?node.count:1},()=>new Float32Array(16))});
    });
    parts.sort((a,b)=>Number(a.material.transparent)-Number(b.material.transparent));
    const volumes=parts.filter(p=>p.material.userData.volume);
    const branches=parts.filter(p=>p.material.userData.arcTime);
    const branchProgram=branches.length?PV.createProgram(gl,`#version 300 es
      layout(location=0) in vec3 aPos;layout(location=3) in vec3 aColor;
      uniform mat4 uVP,uObject;uniform float arcTime;out vec3 color;out float arcTravel;
      ${parent.AmgBoost.filamentVertex}
      void main(){arcTravel=aPos.z;color=aColor;gl_Position=uVP*uObject*vec4(arcPosition(aPos,arcTime),1.);}`,`#version 300 es
      precision highp float;in vec3 color;in float arcTravel;uniform float arcTime,uOpacity;out vec4 fragColor;
      ${parent.AmgBoost.filamentFragment}
      void main(){fragColor=arcInk(vec4(color,uOpacity),arcTravel,arcTime);}`):null;
    const silhouette=parts.find(p=>p.material.userData.signature);
    const ink=silhouette?.material.userData.signature;
    const signatureProgram=ink?PV.createProgram(gl,`#version 300 es
      layout(location=0) in vec3 desc;layout(location=1) in vec3 detail;layout(location=2) in vec2 style;
      uniform mat4 uVP,uObject;out vec4 sigSection;
      ${ink.vs}
      void main(){vec3 p=placeStroke(desc,detail,style,sigSection);gl_Position=uVP*uObject*vec4(p,1.);}`,`#version 300 es
      precision highp float;in vec4 sigSection;uniform vec4 sigDrive;out vec4 fragColor;
      ${ink.fs}
      void main(){fragColor=pigment(sigSection.x,sigSection.y,sigSection.z,sigSection.w,sigDrive.x);
        fragColor.a*=sigDrive.w;if(fragColor.a<.005)discard;}`):null;
    const volumeShader=volumes.length?PV.createProgram(gl,`#version 300 es
      layout(location=0) in vec3 aPos;uniform mat4 uVP,uObject;out vec3 samplePos;
      void main(){samplePos=aPos;gl_Position=uVP*uObject*vec4(aPos,1.);}`,`#version 300 es
      precision highp float;in vec3 samplePos;out vec4 fragColor;
      ${volumes[0].material.userData.volumeSource||parent.boostVolumeGLSL}
      void main(){fragColor=integrateExhaust(samplePos);}`):null;
    const volumeInv=new T.Matrix4(),volumeEye=new T.Vector3();
    const flight=parent.RaceWake, wake=flight.create(T,parent.LastCallFleet.find(parent.LastCallRidgeHost.equipped));
    const wakeProgram=PV.createProgram(gl,`#version 300 es
      layout(location=0) in vec3 centre;layout(location=1) in vec3 tangent;
      layout(location=2) in vec2 section;layout(location=3) in vec3 stream;
      uniform mat4 uVP;uniform vec3 uEye;out vec2 vSection,vSignal;
      ${flight.vertex}
      void main(){vSection=section;vSignal=stream.yz;gl_Position=uVP*vec4(puffOffset(centre,tangent,uEye,section,stream.x),1.);}`,
      `#version 300 es
      precision highp float;in vec2 vSection,vSignal;out vec4 fragColor;
      ${flight.fragment}
      void main(){fragColor=shadeWake(vSection,vSignal);}`);
    const wakeVAO=gl.createVertexArray(), wakeBuffer=gl.createBuffer(), wakeGeometry=wake.mesh.geometry;
    const streamData=wakeGeometry.attributes.position.data, wakeBasis=new T.Matrix4();
    gl.bindVertexArray(wakeVAO);gl.bindBuffer(gl.ARRAY_BUFFER,wakeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,streamData.array.byteLength,gl.DYNAMIC_DRAW);
    for(const [i,size,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,flight.stride*4,offset*4);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,wakeGeometry.index.array,gl.STATIC_DRAW);gl.bindVertexArray(null);
    let uploaded=-1;
    function paintWake(renderer){
      const u=wakeProgram.u,w=wake.uniforms;
      gl.useProgram(wakeProgram.prog);gl.uniformMatrix4fv(u.uVP,false,renderer.vpMat);gl.uniform3fv(u.uEye,renderer.camPos);
      for(const k of ["wakeShell","wakeMid","wakeHot","wakeAccent"]){const c=w[k].value;gl.uniform3f(u[k],c.r,c.g,c.b);}
      gl.uniform1f(u.wakeAccentSeed,w.wakeAccentSeed.value);
      gl.uniform1f(u.wakeTime,w.wakeTime.value);gl.uniform1f(u.wakeFamily,w.wakeFamily.value);
      gl.bindVertexArray(wakeVAO);
      if(uploaded!==streamData.version){
        gl.bindBuffer(gl.ARRAY_BUFFER,wakeBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,streamData.array);uploaded=streamData.version;
      }
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      gl.depthMask(false);gl.disable(gl.CULL_FACE);
      gl.drawElements(gl.TRIANGLES,wakeGeometry.index.count,gl.UNSIGNED_SHORT,0);
    }
    let lastStamp=-1,lastDistance=-1;
    const eye=new T.Vector3(),inverseBody=new T.Matrix4();
    function pose(car){
      if(lastStamp===car.rigClock && lastDistance===car.s)return;
      const dt=Math.max(0,Math.min(.08,car.rigClock-lastStamp));
      if(car.rigClock<lastStamp || car.s<lastDistance){rig.reset();wake.reset();}
      const state={time:car.rigClock,s:car.s,speed:car.speed,steerAxis:car.steerInput,slipAngle:car.driftAngle,
        acceleration:car.isBraking?-8:undefined,boost:car.boosting?1:0,miniBoost:car.miniTime,
        miniWindow:car.miniWindow,miniCharge:car.miniCharge};
      rig.update(state,dt);
      lastStamp=car.rigClock;lastDistance=car.s;rig.group.updateMatrixWorld(true);root.fromArray(car.modelMat);
      wake.update(car.rigClock,wakeBasis.multiplyMatrices(root,rig.body.matrixWorld),car.boosting,car.miniTime>0,state);
      for(const part of parts){
        const node=part.node;
        part.visible=true;for(let obj=node;obj;obj=obj.parent)if(!obj.visible){part.visible=false;break;}
        if(!part.visible)continue;
        for(let i=0;i<part.matrices.length;i++){
          world.multiplyMatrices(root,node.matrixWorld);
          if(node.isInstancedMesh){node.getMatrixAt(i,local);world.multiply(local);}
          world.toArray(part.matrices[i]);
        }
      }
    }
    function paint(car,renderer,time,shadow){
      pose(car);
      const prog=shadow?renderer.shadowProg:shader, u=prog.u;
      const culled=gl.isEnabled(gl.CULL_FACE);
      gl.useProgram(prog.prog);
      if(shadow)gl.uniformMatrix4fv(u.uLightVP,false,renderer.lightVP);
      else{
        renderer.bindSharedPBRUniforms(u,time);gl.uniformMatrix4fv(u.uVP,false,renderer.vpMat);
        gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uLabel,0);
        inverseBody.multiplyMatrices(root,rig.group.matrixWorld).invert();
        eye.fromArray(renderer.camPos).applyMatrix4(inverseBody);eye.y-=.44;eye.normalize();
      }
      for(const p of parts){
        const m=p.material;
        if(!p.visible || m.userData.volume || m.userData.arcTime || p===silhouette || (shadow&&!p.node.castShadow))continue;
        if(!shadow){
          if(culled){if(m.side===T.DoubleSide)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);}
          const multiply=m.blending===T.MultiplyBlending;
          if(m.transparent){gl.enable(gl.BLEND);gl.depthMask(false);
            if(multiply)gl.blendFuncSeparate(gl.DST_COLOR,gl.ZERO,gl.ZERO,gl.ONE);
            else gl.blendFuncSeparate(gl.SRC_ALPHA,m.blending===T.AdditiveBlending?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
          }
          gl.uniform1i(u.uMultiply,multiply?1:0);
          gl.uniform3f(u.uTint,m.color.r,m.color.g,m.color.b);gl.uniform1f(u.uOpacity,m.opacity);
          gl.uniform4f(u.uSurface,m.roughness??.7,m.metalness??0,m.clearcoat??0,m.isMeshBasicMaterial?1:0);
          gl.uniform1i(u.uHasMap,m.map?1:0);gl.bindTexture(gl.TEXTURE_2D,p.texture);
          const flow=m.userData.flow?.value;gl.uniform2f(u.uFlow,flow?.x||0,flow?.y||0);
          const view=m.userData.collectorView;
          gl.uniform1i(u.uCollector,view?1:0);
          if(view){
            const lens=view(eye),w=lens.lcBlend.value;
            gl.uniformMatrix4fv(u.uLensA,false,lens.lcA.value.elements);gl.uniformMatrix4fv(u.uLensB,false,lens.lcB.value.elements);
            gl.uniformMatrix4fv(u.uLensC,false,lens.lcC.value.elements);gl.uniform3f(u.uBlend,w.x,w.y,w.z);
            gl.uniform3fv(u.uPhotoOrigin,p.node.userData.photoOrigin);
            const glow=lens.lcSource.value,tint=lens.lcTint.value;
            gl.uniform3f(u.lcLook,eye.x,eye.y,eye.z);gl.uniform3f(u.lcTint,tint.r,tint.g,tint.b);
            gl.uniform4f(u.lcSource,glow.x,glow.y,glow.z,glow.w);
          }
        }
        gl.bindVertexArray(p.mesh.vao);if(!shadow&&!p.hasColor)gl.vertexAttrib3f(3,1,1,1);
        for(const matrix of p.matrices){
          gl.uniformMatrix4fv(shadow?u.uModel:u.uObject,false,matrix);
          if(p.mesh.indexed)gl.drawElements(gl.TRIANGLES,p.mesh.count,p.mesh.indexType,0);
          else gl.drawArrays(gl.TRIANGLES,0,p.mesh.count);
        }
      }
      if(!shadow && wake.mesh.visible)paintWake(renderer);
      if(!shadow && volumeShader && volumes.some(p=>p.visible)){
        const vu=volumeShader.u;gl.useProgram(volumeShader.prog);gl.uniformMatrix4fv(vu.uVP,false,renderer.vpMat);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.depthMask(false);gl.disable(gl.CULL_FACE);
        for(const p of volumes){
          if(!p.visible)continue;
          const matrix=p.matrices[0],fog=p.material.userData.volume,v=fog.fxDrive.value;
          volumeEye.fromArray(renderer.camPos).applyMatrix4(volumeInv.fromArray(matrix).invert());
          gl.uniform3f(vu.fxEye,volumeEye.x,volumeEye.y,volumeEye.z);gl.uniform4f(vu.fxDrive,v.x,v.y,v.z,v.w);
          if(fog.fxShell){
            const pulse=fog.fxPulse.value;
            gl.uniform3f(vu.fxPulse,pulse.x,pulse.y,pulse.z);
            for(const key of ["fxShell","fxMiddle","fxHot"]){
              const color=fog[key].value;gl.uniform3f(vu[key],color.r,color.g,color.b);
            }
          }
          if(fog.fxAfter){
            gl.uniform1f(vu.fxAfter,fog.fxAfter.value);gl.uniform1f(vu.fxMain,fog.fxMain.value);gl.uniform1f(vu.fxIgnition,fog.fxIgnition.value);
          }
          gl.uniformMatrix4fv(vu.uObject,false,matrix);gl.bindVertexArray(p.mesh.vao);
          gl.drawElements(gl.TRIANGLES,p.mesh.count,p.mesh.indexType,0);
        }
      }
      if(!shadow && branchProgram && branches.some(p=>p.visible)){
        const u=branchProgram.u;
        gl.useProgram(branchProgram.prog);gl.uniformMatrix4fv(u.uVP,false,renderer.vpMat);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
        gl.disable(gl.CULL_FACE);gl.depthMask(false);
        for(const p of branches){
          if(!p.visible)continue;
          gl.uniformMatrix4fv(u.uObject,false,p.matrices[0]);gl.uniform1f(u.arcTime,p.material.userData.arcTime.value);
          gl.uniform1f(u.uOpacity,p.material.opacity);gl.bindVertexArray(p.mesh.vao);
          gl.drawElements(gl.TRIANGLES,p.mesh.count,p.mesh.indexType,0);
        }
      }
      if(!shadow && silhouette?.visible){
        const u=signatureProgram.u,matrix=silhouette.matrices[0],d=ink.uniforms.sigDrive.value;
        gl.useProgram(signatureProgram.prog);gl.uniformMatrix4fv(u.uVP,false,renderer.vpMat);
        gl.uniformMatrix4fv(u.uObject,false,matrix);
        volumeEye.fromArray(renderer.camPos).applyMatrix4(volumeInv.fromArray(matrix).invert());
        gl.uniform3f(u.sigEye,volumeEye.x,volumeEye.y,volumeEye.z);
        gl.uniform4f(u.sigDrive,d.x,d.y,d.z,d.w);gl.uniform1f(u.sigTail,ink.uniforms.sigTail.value);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(silhouette.mesh.vao);gl.drawElements(gl.TRIANGLES,silhouette.mesh.count,silhouette.mesh.indexType,0);
      }
      gl.bindVertexArray(null);if(!shadow){gl.depthMask(true);gl.disable(gl.BLEND);if(culled)gl.enable(gl.CULL_FACE);}
    }
    return {paint,shiftOrigin:wake.shift};
  };
})(window.PV);
