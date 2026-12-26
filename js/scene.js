/* Flower renderer.
   WebGL path: Bezier geometry from flowers.js, Bishop frames for stems,
   GPU depth buffer for sorting, fake subsurface glow + specular shine.
   Fallback path: a plain 2D canvas drawing for devices without WebGL.
   Both paths respect "reduce motion" and pause when off screen. */
window.FlowerScene = (() => {
  const { still, clamp } = window.App;
  /* Varyings are kept as plain vec4s (data in .w) and the fragment shader asks
     for highp, because some phone GPUs render mixed mediump vec3 varyings as zero. */
  const VS=`attribute vec3 aPos,aBud,aNrm,aCol;attribute vec2 aUv;attribute vec3 aInf;
  uniform float t,ang,scale,px;uniform mediump float mode;uniform vec2 res,off;
  varying vec4 vA;varying vec4 vB;varying vec4 vC;varying vec2 vUv;
  vec3 rot(vec3 a){float c0=cos(ang),s=sin(ang);a=vec3(a.x*c0+a.z*s,a.y,a.z*c0-a.x*s);float cx=cos(.12),sx=sin(.12);return vec3(a.x,a.y*cx-a.z*sx,a.y*sx+a.z*cx);}
  void main(){
   float T=t-aInf.y; float open=smoothstep(3.0,6.2,T);
   vec3 P=mix(aBud,aPos,open); float h=clamp((aPos.y+270.)/760.,0.,1.);
   float va=T;
   if(mode>1.5){ /* particles fly in from a cloud */
     float ps=aInf.z; vec3 far=vec3(sin(ps*91.7),sin(ps*47.3+2.),sin(ps*23.9+4.))*vec3(330.,420.,260.)+vec3(0.,60.,0.);
     float e=smoothstep(ps*.9,1.5+ps*.9,T); e=1.-pow(1.-e,3.);
     far.xz+=vec2(sin(t*.8+ps*30.),cos(t*.7+ps*20.))*25.*(1.-e);
     P=mix(far,P,e); va=smoothstep(0.,.5,t)*(1.-smoothstep(4.6,6.4,T))*(.55+.45*sin(t*6.+ps*60.));
   }
   vec3 r=rot(P); float f=1400./(1400.-r.z); vec2 s=off+vec2(r.x,-r.y)*f*scale;
   gl_Position=vec4(s.x/res.x*2.-1.,1.-s.y/res.y*2.,-r.z/900.-(mode>.5&&mode<1.5?.004:0.),1.);
   gl_PointSize=px*(1.3+aInf.z*1.8);
   vA=vec4(r,aInf.x);vB=vec4(rot(aNrm),h);vC=vec4(aCol,va);vUv=aUv;
  }`;
  const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform mediump float mode;
  varying vec4 vA;varying vec4 vB;varying vec4 vC;varying vec2 vUv;
  float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
   vec3 vp=vA.xyz, vn=vB.xyz, vc=vC.xyz; float vk=vA.w, vh=vB.w, va=vC.w; vec2 vuv=vUv;
   if(mode>1.5){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=va*(1.-d*2.);gl_FragColor=vec4(mix(vec3(1.,.86,.6),vc,.45)*a,a);return;}
   float T=va;
   if(mode>.5){ /* wireframe draws upward, then fades */
     float a=step(vh,smoothstep(1.2,2.9,T))*(1.-smoothstep(4.4,5.9,T))*.6;
     vec3 col=mix(vec3(1.,.7,.84),vec3(.55,1.,.7),step(vc.r,vc.g*.8));gl_FragColor=vec4(col*a,a);return;}
   float front=smoothstep(2.6,4.4,T)*1.12; if(vh>front)discard;
   vec3 base=vc;
   if(vk>.5&&vk<1.5){vec2 g=vec2(vuv.x*26.,vuv.y*9.);float spot=step(.72,hash(floor(g)))*step(length(fract(g)-.5),.3)*step(.18,vuv.x)*step(vuv.x,.62)*step(abs(vuv.y),.72);base=mix(base,vec3(.55,.02,.24),spot*.9);}
   float lit=smoothstep(4.2,6.3,T);
   vec3 V=normalize(vec3(0.,0.,1400.)-vp);
   float nl=length(vn); vec3 N=nl>1e-4?vn/nl:vec3(0.,0.,1.); if(dot(N,V)<0.)N=-N;
   vec3 L=normalize(vec3(-.45,.65,.62));
   float diff=max(dot(N,L),0.), wrap=clamp((dot(N,L)+.6)/1.6,0.,1.);
   float spec=pow(max(dot(N,normalize(L+V)),0.),vk>2.5?18.:34.)*(vk>.5&&vk<2.5?.28:.16);
   float rim=pow(clamp(1.-max(dot(N,V),0.),0.,1.),2.5);
   float back=pow(max(dot(-N,normalize(vec3(.5,.35,-.8))),0.),1.5)+rim*.6;
   float soft=vk>.5&&vk<2.5?1.:.3;
   vec3 sh=base*(.34+.5*wrap+.26*diff);
   if(vk>1.5&&vk<2.5)sh*=.62+.38*smoothstep(0.,.75,vuv.x);
   sh+=base*vec3(1.,.55,.55)*back*.3*soft+vec3(1.,.95,.9)*spec+vec3(1.,.8,.88)*rim*.12*soft;
   vec3 col=mix(base*.95,sh,lit);
   col+=vec3(1.,.85,.7)*(1.-smoothstep(0.,.05,front-vh))*(1.-smoothstep(4.,4.4,T)); /* glowing colour front */
   gl_FragColor=vec4(col,1.);
  }`;
  

  function create(cv, make, kind) {
    const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl || !gl.getExtension('OES_element_index_uint')) return fallback(cv, kind);
    const low = kind === 'lilies';
    let W = 0, H = 0, d = 1, on = false, vis = false, raf = 0, start = null, now0 = 0, buf = null, U, box, fb = null, ok = false, failed = false, ro, io;

    function init() {
      const prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        /* a shader that does not build on this GPU must not stop the page: use the 2D flowers */
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { failed = true; return; }
        gl.attachShader(prog, s);
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) || !gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS)) { failed = true; return; }
      gl.useProgram(prog);
      const b = make(), data = new Float32Array(b.v);
      const makeBuf = (target, arr) => {
        const x = gl.createBuffer();
        gl.bindBuffer(target, x);
        gl.bufferData(target, arr, gl.STATIC_DRAW);
        return x;
      };
      makeBuf(gl.ARRAY_BUFFER, data);
      [['aPos', 3, 0], ['aBud', 3, 3], ['aNrm', 3, 6], ['aCol', 3, 9], ['aUv', 2, 12], ['aInf', 3, 14]].forEach(([name, n, o]) => {
        const l = gl.getAttribLocation(prog, name);
        if (l < 0) { failed = true; return; }
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, n, gl.FLOAT, false, 68, o * 4);
      });
      buf = [b.tri, b.line, b.pts].map(a => [makeBuf(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(a)), a.length]);
      U = {};
      for (const k of ['t', 'ang', 'scale', 'mode', 'px', 'res', 'off']) U[k] = gl.getUniformLocation(prog, k);
      let x = 0, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < data.length; i += 17) {
        x = Math.max(x, Math.abs(data[i]));
        y0 = Math.min(y0, data[i + 1]);
        y1 = Math.max(y1, data[i + 1]);
      }
      box = { x, y0, y1 };
    }

    function draw(t) {
      if (!W || !buf) return;
      const top = low ? Math.min(H * .3, 250) : 20, bottom = low ? H - 58 : H - 345;
      const s = Math.max(.1, Math.min((W / 2 - 10) / box.x, (bottom - top) / (box.y1 - box.y0)));
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.t, t);
      gl.uniform1f(U.ang, still ? 0 : Math.sin(t * .45) * .2);
      gl.uniform1f(U.scale, s);
      gl.uniform1f(U.px, d * Math.max(.8, s));
      gl.uniform2f(U.res, W, H);
      const oy = bottom + box.y0 * s;
      gl.uniform2f(U.off, W / 2, oy);
      const pass = (i, mode, prim) => {
        gl.uniform1f(U.mode, mode);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf[i][0]);
        gl.drawElements(prim, buf[i][1], gl.UNSIGNED_INT, 0);
      };
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      pass(0, 0, gl.TRIANGLES);
      if (!ok && t > 6.6) {
        ok = true;
        if (fillMissing(s, oy, bottom)) toFallback();
        if (fb) return;
      }
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (t < 8) pass(1, 1, gl.LINES);
      if (t < 9) pass(2, 2, gl.POINTS);
    }

    /* Some phone GPUs drop the vertex colours and draw the flowers as black
       silhouettes. Once the bloom is fully shaded, test a few pixels of the
       fill; if they are black, switch to the 2D canvas flowers instead. */
    function fillMissing(s, oy, bottom) {
      const x0 = W / 2 - box.x * s, x1 = W / 2 + box.x * s;
      const yT = oy - box.y1 * s, yB = bottom;
      const px = new Uint8Array(4);
      let n = 0, hits = 0;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        const gx = Math.round((x0 + (x1 - x0) * (.1 + .8 * i / 5)) * d);
        const gy = Math.round((H - (yT + (yB - yT) * (.1 + .8 * j / 5))) * d);
        if (gx < 0 || gy < 0 || gx >= cv.width || gy >= cv.height) continue;
        n++;
        gl.readPixels(gx, gy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (px[0] + px[1] + px[2] > 48) hits++;
      }
      return n >= 16 && hits < Math.max(3, n * .12);
    }
    function toFallback() {
      on = false;
      buf = null;
      ro.disconnect();
      io.disconnect();
      fb = fallback(cv, kind);
      fb.play();
    }

    const size = () => {
      d = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = W * d;
      cv.height = H * d;
      if (!raf) draw(now0);
    };

    function loop(now) {
      raf = 0;
      if (!on || !vis) return;
      if (start === null) start = now;
      now0 = (now - start) / 1000;
      draw(now0);
      if (on && vis) raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (on && vis && !raf) raf = requestAnimationFrame(loop); };

    init();
    if (failed) {
      fb = fallback(cv, kind);
      return { play() { fb.play(); } };
    }
    ro = new ResizeObserver(size);
    ro.observe(cv);
    io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; kick(); });
    io.observe(cv);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); buf = null; });
    cv.addEventListener('webglcontextrestored', () => {
      failed = false;
      init();
      if (failed) { buf = null; toFallback(); return; }
      draw(now0);
      kick();
    });

    return {
      play() {
        if (fb) return fb.play();
        start = null;
        now0 = 0;
        if (still) { now0 = 20; draw(20); return; }
        on = true;
        kick();
      }
    };
  }

  /* ---------- 2D canvas fallback (no WebGL) ---------- */
  function fallback(cv, kind) {
    const c2 = cv.cloneNode(false);
    cv.replaceWith(c2);
    const ctx = c2.getContext('2d');
    if (!ctx) return { play() {} };
    let W = 0, H = 0, on = false, vis = false, raf = 0, start = null, t = 0;

    function frame(now) {
      raf = 0;
      if (!on || !vis) return;
      if (start === null) start = now;
      t = (now - start) / 1000;
      draw(t);
      if (kind === 'lilies' ? t < 5 : t < 5.6) raf = requestAnimationFrame(frame);
    }
    function kick() { if (on && vis && !raf) raf = requestAnimationFrame(frame); }

    function size() {
      const d = Math.min(devicePixelRatio || 1, 2);
      W = c2.clientWidth;
      H = c2.clientHeight;
      if (!W || !H) return;
      c2.width = W * d;
      c2.height = H * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (!raf) draw(t);
    }
    new ResizeObserver(size).observe(c2);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; kick(); }).observe(c2);

    function leafShape(x, y, rx, ry, rot, col1, col2) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const g = ctx.createLinearGradient(-rx, 0, rx, 0);
      g.addColorStop(0, col1);
      g.addColorStop(.5, col2);
      g.addColorStop(1, col1);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.quadraticCurveTo(0, -ry * 1.35, rx, 0);
      ctx.quadraticCurveTo(0, ry * 1.35, -rx, 0);
      ctx.fill();
      ctx.restore();
    }

    function drawLilies(p) {
      const s = Math.min((W - 24) / 500, (H - 180) / 540);
      const X = x => W / 2 + x * s, Y = y => H - 92 - y * s;
      const heads = [[-105, 250, 98, -.25], [112, 215, 94, .22], [-2, 355, 104, .04]];
      ctx.lineCap = 'round';
      heads.forEach(([cx, cy, R, rot], i) => {
        const a = clamp((p - i * .1) / .62);
        const g = window.App.ease(a);
        // stem
        ctx.save();
        ctx.strokeStyle = '#2f8a4a';
        ctx.lineWidth = 6 * s;
        const x0 = (i - 1) * 12;
        const len = Math.hypot(cx - x0, cy) * s;
        ctx.setLineDash([len * clamp(p * 2.2), len]);
        ctx.beginPath();
        ctx.moveTo(X(x0), Y(0));
        ctx.quadraticCurveTo(X(x0 * 1.4), Y(130), X(cx), Y(cy));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        // leaves
        leafShape(X((x0 + cx) / 2 + (i === 1 ? 46 : -46)), Y(128 + i * 16), 42 * s * g, 13 * s * g, i === 1 ? -.5 : .5, '#14552f', '#4fb86c');
        leafShape(X((x0 + cx) / 2 + (i === 1 ? -38 : 40)), Y(84 + i * 10), 34 * s * g, 11 * s * g, i === 1 ? .55 : -.55, '#14552f', '#58bd76');
        if (g <= 0) return;
        // petals
        const px = X(cx), py = Y(cy);
        for (let j = 0; j < 6; j++) {
          const ang = -Math.PI / 2 + rot + j * Math.PI / 3;
          const L = R * 1.06 * s * g, Wd = R * .33 * s * g;
          ctx.save();
          ctx.translate(px + Math.cos(ang) * L * .48, py + Math.sin(ang) * L * .48);
          ctx.rotate(ang);
          const gr = ctx.createLinearGradient(-L * .5, 0, L * .5, 0);
          gr.addColorStop(0, '#c9dc86');
          gr.addColorStop(.28, '#e0457c');
          gr.addColorStop(.62, '#f7a3c4');
          gr.addColorStop(1, '#fff6f8');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.moveTo(-L * .5, 0);
          ctx.bezierCurveTo(-L * .2, -Wd * 1.5, L * .45, -Wd * 1.25, L * .5, 0);
          ctx.bezierCurveTo(L * .45, Wd * 1.25, -L * .2, Wd * 1.5, -L * .5, 0);
          ctx.fill();
          ctx.strokeStyle = 'rgba(184,30,88,.35)';
          ctx.lineWidth = Math.max(1, s);
          ctx.beginPath();
          ctx.moveTo(-L * .36, 0);
          ctx.lineTo(L * .4, 0);
          ctx.stroke();
          ctx.restore();
        }
        // stamens
        for (let j = 0; j < 6; j++) {
          const ang = -Math.PI / 2 + rot + .5 + j * 1.047;
          const sx = px + Math.cos(ang) * R * .5 * s * g, sy = py + Math.sin(ang) * R * .5 * s * g;
          ctx.strokeStyle = '#eee7a8';
          ctx.lineWidth = Math.max(1.4, 2.2 * s);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.fillStyle = '#8f2f17';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 5.5 * s, 3 * s, ang, 0, 6.3);
          ctx.fill();
        }
      });
      // small closing buds at the base
      const b = clamp((p - .35) / .5);
      if (b > 0) {
        leafShape(X(8), Y(22), 26 * s * b, 15 * s * b, -.25, '#6fae5a', '#f29ac0');
        leafShape(X(22), Y(4), 22 * s * b, 12 * s * b, .35, '#6fae5a', '#f7b2cf');
      }
    }

    const ROSE_COLS = {
      red: ['#4d0413', '#b5102e', '#f2556a'],
      pink: ['#86204b', '#e75c92', '#ffc4da'],
      peach: ['#a94f24', '#f49a5e', '#ffdcbc'],
      yellow: ['#9a6804', '#f0bd25', '#fff09a'],
      white: ['#a99a86', '#efe5d3', '#ffffff'],
      lav: ['#3f2c75', '#8f72cc', '#ded0fa']
    };
    const ROSES = [
      [-72, 150, 'lav'], [8, 178, 'red'], [84, 142, 'peach'], [-122, 72, 'yellow'],
      [-44, 96, 'pink'], [46, 88, 'white'], [125, 68, 'red'], [-82, 6, 'peach'],
      [2, 22, 'red'], [86, 2, 'pink'], [-32, -6, 'yellow'], [46, -12, 'lav']
    ];

    function roseShape(x, y, r, cols, rot) {
      const [dark, mid, light] = cols;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // outer petals
      for (let j = 0; j < 7; j++) {
        const a = j * Math.PI * 2 / 7;
        const g = ctx.createRadialGradient(Math.cos(a) * r * .5, Math.sin(a) * r * .5, r * .1, 0, 0, r * 1.15);
        g.addColorStop(0, mid);
        g.addColorStop(1, dark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * .48, Math.sin(a) * r * .48, r * .6, r * .44, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // inner swirl
      const g2 = ctx.createRadialGradient(0, 0, r * .05, 0, 0, r * .82);
      g2.addColorStop(0, light);
      g2.addColorStop(.55, mid);
      g2.addColorStop(1, dark);
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(0, 0, r * .72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,10,20,.28)';
      ctx.lineWidth = Math.max(1, r * .06);
      ctx.beginPath();
      for (let a = 0; a < 5.6; a += .25) {
        const rr = r * .08 + a * r * .095;
        const px = Math.cos(a + rot * 2) * rr, py = Math.sin(a + rot * 2) * rr;
        a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawBouquet(p) {
      /* keep the bottom 350px free for the question and buttons */
      const s = Math.min((W - 20) / 360, Math.max(160, H - 395) / 290);
      const X = x => W / 2 + x * s;
      const Y = y => (H - 360) - (y * .82 + 96) * s;
      const grow = window.App.ease(clamp(p / .35));
      // wrapping paper
      ctx.save();
      const topY = Y(250), tipY = Y(-30);
      const g = ctx.createLinearGradient(0, topY, 0, tipY);
      g.addColorStop(0, '#efdcc4');
      g.addColorStop(.55, '#e6c9ac');
      g.addColorStop(1, '#c99f80');
      ctx.fillStyle = g;
      ctx.beginPath();
      const halfW = 152 * s * (.55 + .45 * grow);
      ctx.moveTo(W / 2 - halfW, topY);
      ctx.quadraticCurveTo(W / 2 - 70 * s, (topY + tipY) / 2, W / 2 - 18 * s, tipY);
      ctx.lineTo(W / 2 + 18 * s, tipY);
      ctx.quadraticCurveTo(W / 2 + 70 * s, (topY + tipY) / 2, W / 2 + halfW, topY);
      ctx.quadraticCurveTo(W / 2, topY - 26 * s, W / 2 - halfW, topY);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,110,80,.35)';
      ctx.lineWidth = Math.max(1, 1.4 * s);
      for (const k of [-.55, -.2, .2, .55]) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + k * 20 * s, tipY);
        ctx.quadraticCurveTo(W / 2 + k * 70 * s, (topY + tipY) / 2, W / 2 + k * halfW, topY);
        ctx.stroke();
      }
      ctx.restore();
      // leaves fanning out behind the roses
      const leaves = clamp((p - .15) / .35);
      if (leaves > 0) {
        for (let i = 0; i < 13; i++) {
          const a = -.55 + i * .34;
          const lx = W / 2 + Math.sin(a) * 150 * s * leaves, ly = Y(150) - Math.cos(a) * 70 * s * leaves;
          leafShape(lx, ly, 54 * s * leaves, 15 * s * leaves, a * 1.15, '#1b5a30', '#57b06d');
        }
      }
      // roses
      ROSES.forEach(([x, y, col], i) => {
        const a = clamp((p - .18 - i * .045) / .32);
        if (a <= 0) return;
        const e = window.App.ease(a);
        roseShape(X(x), Y(y), 33 * s * e, ROSE_COLS[col], i * 1.7);
      });
      // ribbon bow
      const rb = clamp((p - .78) / .2);
      if (rb > 0) {
        const rx = W / 2, ry = tipY + 4 * s, e = window.App.ease(rb);
        ctx.save();
        ctx.fillStyle = '#d63a74';
        for (const sd of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(rx + sd * 26 * s * e, ry - 4 * s, 26 * s * e, 13 * s * e, sd * -.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(rx + sd * 4 * s, ry);
          ctx.lineTo(rx + sd * 18 * s * e, ry + 38 * s * e);
          ctx.lineTo(rx + sd * 4 * s, ry + 34 * s * e);
          ctx.closePath();
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(rx, ry - 4 * s, 9 * s * e, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function draw(time) {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);
      if (kind === 'lilies') drawLilies(clamp(time / 4.4));
      else drawBouquet(clamp(time / 5));
    }

    size();
    return {
      play() {
        start = null;
        t = 0;
        if (still) { draw(20); return; }
        on = true;
        kick();
      }
    };
  }

  return { create };
})();
