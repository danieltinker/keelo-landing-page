/* The world (version 3): a weathered wooden park table by a lake. (Before: a tournament table in a hall.) Below the horizon a dark felt tabletop in perspective (#0C1D14 at the far
   edge to #060F0A at the front, fine weave noise) with a soft pool of lamp light under the board; its far edge sits
   above the board and dissolves into the hall's haze over a band of 8 % of the height; above it the hall, dark and hazy (the out-of-focus lights are the bokeh canvas
   on top); a large emerald glow behind the board and the clock. One fullscreen triangle, one fragment shader.
   DPR capped at 1.5, internal scale drops if a frame is slow, 30 fps cap, paused off-screen or hidden.
   Reduced motion: one still frame. getLight() returns [x, y, radius, horizonY] in CSS px of the canvas. */
(function () {
  const K = (window.K = window.K || {});
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 L;uniform float s;uniform float hz;uniform float side;uniform float q;uniform float px;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+17.1;a*=.5;}return v;}
void main(){
  vec2 p=gl_FragCoord.xy;
  float below=hz-p.y;
  float onT=smoothstep(-.6*px,.6*px,below);
  // beyond the table (where the park picture does not reach, e.g. above the phone band): forest
  vec3 air=vec3(.040,.085,.058);
  // the table top: planks running ACROSS, parallel to the far edge, each wider than the one behind it
  float v=clamp(below/max(hz,1.),0.,1.);            // 0 at the far edge, 1 at the bottom
  const float NB=6.5, EX=1.45;
  float P=pow(v,1./EX)*NB;
  float pi=floor(P), pf=fract(P);
  float dP=NB/EX*pow(max(v,.002),1./EX-1.)/max(hz,1.);  // planks per pixel
  float gw=clamp(1.6*px*dP,.006,.2);
  float gap=smoothstep(0.,gw,pf)*smoothstep(1.,1.-gw*.6,pf);
  float sx=(p.x/r.x-.5)/(.35+v)*14.;                  // along the plank, compressed with distance
  float tint=h(vec2(pi,7.3));
  float grain=fbm(vec2(sx*1.2+pi*31.,pf*5.+pi*3.))*.55+fbm(vec2(sx*6.+pi*17.,pf*22.))*.3+n(vec2(sx*.6,pi*4.))*.15;
  vec3 lit=vec3(.604,.510,.388), shade=vec3(.420,.345,.263);
  vec3 wood=mix(shade,lit,.35+.55*grain+.18*(tint-.5));
  wood=mix(wood,vec3(.56,.54,.50),.14);              // weathered grey bloom
  // light from the copy side (late afternoon), a warm pool under the board, the near boards a touch darker
  float sun=side>0.?1.-p.x/r.x:p.x/r.x;
  wood*=.82+.3*sun;
  vec2 lq=(p-L.xy)/(L.z*1.5);lq.y*=1.6;
  wood+=vec3(1.,.86,.62)*(.07-.03*q)*exp(-dot(lq,lq));
  wood*=mix(1.,.86,v);
  wood=mix(wood*.32,wood,gap);                       // thin dark gaps between the planks
  // the far lip: a paler worn line, then a dark shadow line just under it
  wood=mix(wood,vec3(.80,.72,.60),exp(-pow(below/(1.4*px),2.))*.85);
  wood*=1.-.35*exp(-pow((below-4.*px)/(2.5*px),2.));
  vec3 c=mix(air,wood,onT);
  vec2 vv=p/r-.5;c*=1.-.35*dot(vv*vec2(1.,1.2),vv*vec2(1.,1.2));
  c+=(h(p*s+t)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

  K.World = class {
    constructor(canvas, getLight, opts = {}) {
      this.c = canvas; this.getLight = getLight; this.q = opts.quiet ? 1 : 0; this.scale = .5; this.t0 = performance.now(); this.visible = true; this.last = 0; this.ok = false;
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
      if (!gl) { canvas.parentElement.classList.add('no-gl'); return; }
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { canvas.parentElement.classList.add('no-gl'); return; }
      gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.gl = gl; this.u = {}; ['r', 't', 'L', 's', 'hz', 'side', 'q', 'px'].forEach(k => (this.u[k] = gl.getUniformLocation(pr, k)));
      this.ok = true;
      this.resize();
      new ResizeObserver(() => { this.resize(); if (K.reduced) this.draw(0); }).observe(canvas);
      new IntersectionObserver(e => { this.visible = e[e.length - 1].isIntersecting; if (this.visible) this.kick(); }, { threshold: 0 }).observe(canvas);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(); });
      if (K.reduced) { requestAnimationFrame(() => this.draw(0)); } else this.kick();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = this.c.clientWidth, h = this.c.clientHeight;
      this.c.width = Math.max(2, Math.round(w * dpr * this.scale)); this.c.height = Math.max(2, Math.round(h * dpr * this.scale));
      this.k = this.c.width / Math.max(1, w);
    }
    draw(t) {
      if (!this.ok) return;
      const gl = this.gl, L = this.getLight(), H = this.c.height, k = this.k, u = this.u;
      gl.viewport(0, 0, this.c.width, H);
      gl.uniform2f(u.r, this.c.width, H); gl.uniform1f(u.t, t); gl.uniform1f(u.s, 1 / this.scale);
      gl.uniform3f(u.L, L[0] * k, H - L[1] * k, L[2] * k);
      gl.uniform1f(u.hz, H - (L[3] === undefined ? this.c.clientHeight * .55 : L[3]) * k);
      gl.uniform1f(u.side, document.documentElement.dir === 'rtl' ? -1 : 1); gl.uniform1f(u.q, this.q); gl.uniform1f(u.px, Math.max(1, k * 1.5));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (L[3] !== undefined && this.onHorizon) this.onHorizon(L[3]);
    }
    kick() { if (!this.raf && this.ok) { if (K.reduced) { this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(0); }); return; } this.raf = requestAnimationFrame(n => this.frame(n)); } }
    frame(now) {
      this.raf = 0;
      if (!this.visible || document.hidden) return;
      if (now - this.last >= 33) {
        const a = performance.now(); this.draw((now - this.t0) / 1000); this.gl.flush();
        const dt = performance.now() - a; this.last = now;
        if (dt > 24 && this.scale > .3) { this.scale = Math.max(.3, this.scale * .8); this.resize(); }
      }
      this.kick();
    }
  };
})();
