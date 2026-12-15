/* A kinetic KnowFlow wordmark on two interwoven typographic surfaces. */
(() => {
  const stage = document.querySelector(".kinetic");
  const canvas = stage.querySelector("canvas");
  const pause = document.querySelector("#motion");
  const gallery = stage.hasAttribute("data-gallery");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", {
    alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power"
  });
  if (!gl) return;

  const passages = [
    ["KnowFlow", "KNOWFLOW", "企业知识助手", "KnowFlow", "◇", "KNOWFLOW"],
    ["企业知识助手", "KnowFlow", "KNOWFLOW", "企业知识助手", "KNOWFLOW"]
  ];
  const vertex = `#version 300 es
    precision highp float;
    in vec2 node;
    uniform float time;
    uniform float sheet;
    uniform vec2 pointer;
    uniform float split;
    out vec2 uv;
    out float shade;
    out float depth;
    out float twist;

    vec2 bezier(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
      float s = 1.0-t;
      return a*s*s*s + 3.0*b*s*s*t + 3.0*c*s*t*t + d*t*t*t;
    }
    vec3 surface(float t, float w) {
      float v = w*.5+.5;
      float phase = time*.42 + t*6.15 + sheet*1.6;
      float wave = .028*sin(phase + w*1.3);
      vec2 a,b;
      float z;
      if (sheet < .5) {
        a = bezier(vec2(-.04,1.16),vec2(.16,.24),vec2(.55,.72),vec2(1.09,.006),t);
        b = bezier(vec2(.24,1.35),vec2(.21,.55),vec2(.90,1.05),vec2(1.10,.20),t);
        z = .20 + .14*sin(t*7.5 + w*1.8 + time*.24) + .11*cos(t*12.);
      } else {
        a = bezier(vec2(1.19,.37),vec2(.08,-.21),vec2(.17,.81),vec2(1.15,.89),t);
        b = bezier(vec2(1.18,.44),vec2(.16,.25),vec2(.52,.72),vec2(.89,1.25),t);
        z = -.17 + .11*cos(t*11.+w+time*.23) + .12*sin(w*1.7);
      }
      vec2 xy = mix(a,b,v);
      xy += vec2(.016*cos(phase-w),wave);
      xy += pointer*vec2(.055,.045)*sin(t*3.14159)*(1.-2.*sheet);
      xy.y += (1.-2.*sheet)*split*(.45+.14*cos(t*8.));
      return vec3(xy,z);
    }
    void main() {
      float t=node.x, w=node.y;
      vec3 p = surface(t,w);
      vec3 tangent = normalize(surface(t+.001,w)-surface(t-.001,w));
      vec3 across = normalize(surface(t,w+.002)-surface(t,w-.002));
      vec3 n = normalize(cross(tangent,across));
      if (n.z<0.) n = -n;
      shade = clamp(.19 + .77*abs(dot(n,normalize(vec3(-.45,-.64,.7)))) + .1*p.z, 0.,1.);
      twist = abs(n.z);
      depth = p.z;
      uv = vec2(t, w*.5+.5);
      gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,-p.z,1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    in float shade;
    in float twist;
    in float depth;
    uniform sampler2D atlas;
    uniform float time;
    uniform float sheet;
    out vec4 color;
    void main() {
      // Reverse the print direction once the back ribbon turns the corner.
      float column = sheet < .5 ? uv.x : .44 + abs(uv.x-.56);
      vec2 pos = vec2(column*1.08 - sheet*.17 - time*(.014+sheet*.003),uv.y);
      vec3 print = texture(atlas, pos).rgb;
      float light = smoothstep(.07,1.,shade);
      vec3 ink = sheet < .5
        ? mix(vec3(.016,.035,.33), vec3(.038,.235,1.),light)
        : mix(vec3(.043,.104,.36), vec3(.33,.61,1.),light);
      vec3 glow = mix(vec3(.14,.23,.89),vec3(.50,.81,1.),light);
      float strand = sin(uv.y*63.+sin(uv.x*11.)*1.1);
      ink += vec3(.019,.026,.05)*strand;
      float edge = min(uv.y,1.-uv.y);
      vec3 surface = mix(ink,glow,.32*print.g + .23*pow(1.-twist,3.));
      surface = mix(surface,vec3(.63,.81,1.),print.r*(.73+.24*light));
      surface = mix(surface,vec3(.96,.985,1.),print.b*.97);
      surface += .12*exp(-edge*300.);
      surface = mix(surface,vec3(.74,.81,1.),smoothstep(.11,.48,-depth)*.38);
      color=vec4(surface,1.);
    }`;
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    return part;
  }
  function createProgram() {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    return program;
  }
  function weave(program) {
    const length = 192, breadth = 48;
    const grid = [], indices = [];
    for (let x = 0; x <= length; x++) {
      for (let y = 0; y <= breadth; y++) {
        grid.push(x/length, y*2/breadth-1);
        if (x === length || y === breadth) continue;
        const i = x*(breadth+1)+y, j=i+breadth+1;
        indices.push(i, i+1, j, j, i+1, j+1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, "node");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    return indices.length;
  }
  function printTexture(excerpts, index) {
    const plate = document.createElement("canvas");
    plate.width=4096; plate.height=768;
    const ctx = plate.getContext("2d", {alpha:false});
    const type = '"Microsoft YaHei","PingFang SC",sans-serif';
    let seed = 16 + index;
    function random() {
      seed = (seed*16807)%2147483647;
      return seed/2147483647;
    }
    for (let row=0; row<24; row++) {
      const band = row===3 || row===20;
      if (row>=10 && row<14) continue;
      ctx.fillStyle = band ? "#0000ff" : "#005000";
      ctx.fillRect(0, row*32, plate.width, band ? 2 : 1);
      ctx.font = (band ? "600 27px " : "500 23px ")+type;
      let cursor = -Math.floor(random()*330);
      while (cursor < plate.width) {
        const phrase = excerpts[Math.floor(random()*excerpts.length)];
        const width = ctx.measureText(phrase).width;
        ctx.fillStyle = band ? "#0000aa" : "rgb("+Math.round(60+random()*100)+",0,0)";
        ctx.fillText(phrase,cursor,row*32+25);
        cursor += width+25;
        ctx.fillStyle = band ? "#0000e5" : "#00e000";
        if (random() > .55) {
          ctx.fillRect(cursor,row*32+16,82,2);
          cursor += 106;
        } else {
          ctx.fillRect(cursor,row*32+12,7,7);
          cursor += 28;
        }
      }
    }
    ctx.fillStyle = "#00dc00";
    ctx.fillRect(0, 320, plate.width, 2);
    ctx.fillRect(0, 448, plate.width, 2);
    ctx.fillStyle = "#0000ff";
    ctx.textBaseline = "middle";
    const heading = "KnowFlow";
    for (let i=0; i<4; i++) {
      const at=1024*i+68;
      ctx.font = "600 76px Arial,sans-serif";
      ctx.fillText(heading,at,386);
      ctx.fillRect(at+422,384,477,2);
      ctx.beginPath();
      ctx.arc(at+908,385,8,0,Math.PI*2);
      ctx.fill();
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const filter = gl.getExtension("EXT_texture_filter_anisotropic");
    if (filter) gl.texParameterf(gl.TEXTURE_2D,filter.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4,gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return texture;
  }
  let program, count, textures, locations;
  function prepare() {
    program = createProgram();
    count = weave(program);
    textures = passages.map(printTexture);
    locations = {};
    for (const name of ["pointer","time","sheet","split"]) locations[name] = gl.getUniformLocation(program,name);
  }
  let clock=0, last=0, frame=0, visible=true, paused=false, split=0;
  let x=0, y=0, pointerX=0, pointerY=0;
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(locations.time,clock);
    gl.uniform1f(locations.split,split);
    gl.uniform2f(locations.pointer,x,y);
    textures.forEach((texture,i) => {
      gl.uniform1f(locations.sheet,i);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
    });
  }
  function resize() {
    const ratio = Math.min(2,devicePixelRatio, 1850/Math.max(1,canvas.clientWidth));
    canvas.width = Math.max(1,Math.round(canvas.clientWidth*ratio));
    canvas.height = Math.max(1,Math.round(canvas.clientHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    draw();
  }
  function animate(now) {
    frame=0;
    if (document.hidden || !visible || paused || split>=1 || reduce.matches || gl.isContextLost()) {last=0;return;}
    const delta = last ? Math.min((now-last)/1000,.075) : 0;
    last=now;
    clock+=delta;
    const follow = 1-Math.exp(-5*delta);
    x += (pointerX-x)*follow;
    y += (pointerY-y)*follow;
    draw();
    frame=requestAnimationFrame(animate);
  }
  function sync() {
    if (!gallery) pause.hidden = reduce.matches || gl.isContextLost();
    if (!frame && visible) frame = requestAnimationFrame(animate);
  }
  try { prepare(); resize(); } catch (err) { console.warn(err); return; }
  stage.classList.add("is-live");
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync();}).observe(stage);
  canvas.addEventListener("webglcontextlost",event => {
    event.preventDefault(); stage.classList.remove("is-live"); if (!gallery) pause.hidden = true;
  });
  canvas.addEventListener("webglcontextrestored",() => {
    prepare(); resize(); stage.classList.add("is-live"); sync();
  });
  document.addEventListener("visibilitychange",sync);
  reduce.addEventListener("change",sync);
  document.querySelector(".intro").addEventListener("pointermove",e => {
    if (e.pointerType === "touch") return;
    pointerX = e.clientX / innerWidth * 2 - 1;
    pointerY = e.clientY / innerHeight * 2 - 1;
  });
  document.querySelector(".intro").addEventListener("pointerleave",() => {pointerX=0;pointerY=0;});
  if (gallery) window.addEventListener("gallery-play", e => {
    paused = !e.detail;
    sync();
  });
  else pause.addEventListener("click", () => {
    paused=!paused;
    pause.setAttribute("aria-label", paused ? "开启动效" : "暂停动效");
    pause.setAttribute("aria-pressed",String(paused));
    sync();
  });
  stage.addEventListener("part",e => {
    split = e.detail;
    if ((paused || reduce.matches) && split < 1) draw();
    else if (split < 1) sync();
  });
  sync();
})();
