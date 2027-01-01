/*!
 * ETERIA animated backdrop — iridescent metaball bubbles on a black WebGL canvas.
 * Adapted from FluidGlow (MIT License, Copyright (c) 2026 Stéphane Drozdz):
 * https://github.com/stephanezdz/fluidglow
 *
 * Changes for ETERIA:
 *  - fixed red → violet → blue logo palette instead of the rainbow hue wheel;
 *  - six bubbles with smooth fade-in/out life cycles and wider drifting anchors;
 *  - soft outer halo, capped DPR and frame rate, pause in hidden tabs;
 *  - static frame for prefers-reduced-motion and graceful fallback without WebGL.
 * License: see assets/FLUIDGLOW-LICENSE.txt.
 * The white grid is a CSS layer above this canvas; cards stay opaque black above both.
 */
(function (root) {
  'use strict';

  var DEFAULTS = {
    speed: 0.52,      // animation speed
    glow: 2.05,       // rim/film intensity
    fringe: 4.6,      // rim sharpness — higher = thinner
    edge: 0.0024,     // silhouette anti-aliasing
    sat: 1.08,        // colour saturation
    hueSpeed: 0.018,  // slow drift of the palette along the rim
    hueOff: 0.02,     // palette offset
    size: 1.08,       // bubble size multiplier
    spread: 1.0,      // orbital spread multiplier
    incline: 0.72,    // 3D tilt of the orbital planes
    body: 0.18,       // interior dark tint
    film: 0.34,       // film width at the edge
    light: 0.9,       // directional lighting amount
    gamma: 1.45,      // contrast
    merge: 0.11,      // metaball merge (gooey necks)
    zoom: 1.0,        // framing zoom
    posX: 0.0,        // pan X
    posY: 0.0,        // pan Y
    posZ: 0.0         // dolly depth
  };

  var STATIC_TIME = 54.65; // a frame where four of six bubbles are clearly visible

  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res;uniform float u_time;',
    'uniform float u_glow,u_fringe,u_edge,u_sat,u_hueSpeed,u_hueOff,u_size,u_spread,u_incline,u_body,u_film,u_light,u_gamma,u_merge,u_zoom,u_posX,u_posY,u_posZ;',
    'vec2 C[6];float R[6];float V[6];',
    'vec3 logoPalette(float h){',
    '  vec3 red=vec3(1.0,0.20,0.42);vec3 pink=vec3(1.0,0.46,0.68);vec3 violet=vec3(0.66,0.33,1.0);',
    '  vec3 blue=vec3(0.25,0.48,1.0);vec3 ice=vec3(0.78,0.88,1.0);',
    '  vec3 c=mix(red,pink,smoothstep(0.0,0.18,h));',
    '  c=mix(c,violet,smoothstep(0.18,0.45,h));',
    '  c=mix(c,blue,smoothstep(0.45,0.72,h));',
    '  c=mix(c,ice,smoothstep(0.72,0.86,h)*0.72);',
    '  c=mix(c,violet,smoothstep(0.86,0.95,h));',
    '  return mix(c,red,smoothstep(0.95,1.0,h));',
    '}',
    'float smin(float a,float b,float k){float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);return mix(b,a,h)-k*h*(1.0-h);}',
    'float scene(vec2 p){float k=max(u_merge,1e-4);float d=length(p-C[0])-R[0];for(int i=1;i<6;i++){d=smin(d,length(p-C[i])-R[i],k);}return d;}',
    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-0.5*u_res)/min(u_res.x,u_res.y);',
    '  float sx=clamp((u_res.x/u_res.y)*0.62,0.45,1.05);',
    '  uv=((uv-vec2(u_posX,u_posY))/max(u_zoom,0.05));',
    '  float t=u_time;float e=u_incline;float sp=u_spread;float dz=1.0+u_posZ;',
    '  float a1=t*0.18+0.4,a2=-t*0.15+2.1,a3=t*0.25+1.0,a4=-t*0.21+3.7,a5=t*0.23+5.1,a6=-t*0.17+4.2;',
    '  C[0]=vec2(-0.26*sx,0.02)+vec2(cos(a1)*0.25*sx,sin(a1)*e*0.22)*sp;',
    '  C[1]=vec2( 0.28*sx,0.16)+vec2(cos(a2)*0.22*sx,sin(a2)*e*0.20)*sp;',
    '  C[2]=vec2( 0.02*sx,-0.24)+vec2(cos(a3)*0.30*sx,sin(a3)*e*0.24)*sp;',
    '  C[3]=vec2(-0.33*sx,0.25)+vec2(cos(a4)*0.20*sx,sin(a4)*e*0.22)*sp;',
    '  C[4]=vec2( 0.34*sx,-0.22)+vec2(cos(a5)*0.22*sx,sin(a5)*e*0.24)*sp;',
    '  C[5]=vec2( 0.00*sx,0.30)+vec2(cos(a6)*0.25*sx,sin(a6)*e*0.16)*sp;',
    '  V[0]=smoothstep(0.0,0.62,sin(t*0.085+0.4));',
    '  V[1]=smoothstep(0.0,0.62,sin(t*0.110+2.3));',
    '  V[2]=smoothstep(0.0,0.62,sin(t*0.070+4.1));',
    '  V[3]=smoothstep(0.0,0.62,sin(t*0.125+1.2));',
    '  V[4]=smoothstep(0.0,0.62,sin(t*0.095+5.0));',
    '  V[5]=smoothstep(0.0,0.62,sin(t*0.065+3.2));',
    '  float z1=sin(a1),z2=sin(a2),z3=sin(a3),z4=sin(a4),z5=sin(a5),z6=sin(a6);',
    '  R[0]=u_size*0.205*(0.85+0.15*z1)*smoothstep(0.0,0.75,V[0])*sp*dz;',
    '  R[1]=u_size*0.165*(0.85+0.15*z2)*smoothstep(0.0,0.75,V[1])*sp*dz;',
    '  R[2]=u_size*0.130*(0.85+0.15*z3)*smoothstep(0.0,0.75,V[2])*sp*dz;',
    '  R[3]=u_size*0.105*(0.85+0.15*z4)*smoothstep(0.0,0.75,V[3])*sp*dz;',
    '  R[4]=u_size*0.085*(0.85+0.15*z5)*smoothstep(0.0,0.75,V[4])*sp*dz;',
    '  R[5]=u_size*0.070*(0.85+0.15*z6)*smoothstep(0.0,0.75,V[5])*sp*dz;',
    '  float D=scene(uv);float eps=0.0022;',
    '  vec2 n=normalize(vec2(scene(uv+vec2(eps,0.0))-scene(uv-vec2(eps,0.0)),scene(uv+vec2(0.0,eps))-scene(uv-vec2(0.0,eps)))+vec2(1e-6));',
    '  float inside=1.0-smoothstep(-u_edge,u_edge,D);',
    '  float filmDepth=max(u_film*u_size*0.16,1e-3);',
    '  float ep=clamp(1.0+D/filmDepth,0.0,1.0);',
    '  float fres=inside*pow(ep,u_fringe);',
    '  float ang=atan(n.y,n.x);',
    '  float hh=fract(ang/6.28318+u_hueSpeed*t+u_hueOff);',
    '  vec3 rc=logoPalette(hh);',
    '  rc=mix(vec3(dot(rc,vec3(0.3333))),rc,u_sat);',
    '  vec2 L=normalize(vec2(-0.45,0.9));',
    '  float lit=mix(1.0,clamp(dot(n,L)*0.5+0.5,0.0,1.0),u_light);',
    '  float halo=(1.0-smoothstep(0.0,0.075,D))*(1.0-inside);',
    '  vec3 bodyCol=mix(vec3(0.08,0.01,0.05),vec3(0.02,0.02,0.09),0.5+0.5*n.x);',
    '  vec3 col=rc*fres*lit*u_glow+rc*halo*0.10+inside*u_body*bodyCol;',
    '  col=pow(max(col,0.0),vec3(u_gamma));',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';

  function init(options) {
    options = options || {};
    var P = {}, k;
    for (k in DEFAULTS) P[k] = (options[k] !== undefined) ? options[k] : DEFAULTS[k];

    var canvas = options.canvas || document.createElement('canvas');
    if (!options.canvas) {
      canvas.className = 'bg-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.zIndex = options.zIndex !== undefined ? options.zIndex : '0';
      var parent = options.parent || document.body;
      parent.insertBefore(canvas, parent.firstChild);
    }

    var gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) ||
           canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) { canvas.style.background = '#000'; return { destroy: function () {} }; }

    function compile(type, src) {
      var s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        if (root.console) root.console.warn('ETERIA backdrop shader:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }
    var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      if (!options.canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return { destroy: function () {} };
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (root.console) root.console.warn('ETERIA backdrop link:', gl.getProgramInfoLog(prog));
      if (!options.canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return { destroy: function () {} };
    }
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var uRes = gl.getUniformLocation(prog, 'u_res');
    var uTime = gl.getUniformLocation(prog, 'u_time');
    var U = {};
    for (k in DEFAULTS) if (k !== 'speed') U[k] = gl.getUniformLocation(prog, 'u_' + k);

    function media(q) { return !!(root.matchMedia && root.matchMedia(q).matches); }
    var compact = media('(max-width: 1024px), (pointer: coarse)');
    var maxDpr = options.maxDpr || (compact ? 1 : 1.25);
    var frameMs = 1000 / (options.fps || (compact ? 30 : 40));

    function resize() {
      var d = Math.min(root.devicePixelRatio || 1, maxDpr);
      var w = Math.max(1, Math.floor((canvas.clientWidth || root.innerWidth) * d));
      var h = Math.max(1, Math.floor((canvas.clientHeight || root.innerHeight) * d));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    }
    resize();

    var reduce = media('(prefers-reduced-motion: reduce)');
    var acc = 0, lastDraw = 0, raf = null, alive = true;

    function draw(t) {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      for (var kk in U) if (U[kk]) gl.uniform1f(U[kk], P[kk]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function frame(now) {
      if (!alive) return;
      if (lastDraw && now - lastDraw < frameMs - 1) {
        raf = root.requestAnimationFrame(frame);
        return;
      }
      var dt = lastDraw ? Math.min((now - lastDraw) / 1000, 0.1) : 0.016;
      lastDraw = now;
      acc += dt * P.speed;
      draw(acc);
      raf = root.requestAnimationFrame(frame);
    }
    function start() {
      if (reduce || raf !== null || !alive || document.hidden) return;
      lastDraw = 0;
      raf = root.requestAnimationFrame(frame);
    }
    function stop() {
      if (raf !== null) { root.cancelAnimationFrame(raf); raf = null; }
    }
    function renderStatic() {
      resize();
      draw(STATIC_TIME);
    }
    function onResize() { if (reduce) renderStatic(); else resize(); }
    function onVisibility() { if (document.hidden) stop(); else start(); }
    function onReduceChange(e) {
      reduce = e.matches;
      if (reduce) { stop(); renderStatic(); } else { start(); }
    }
    root.addEventListener('resize', onResize);
    root.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if (root.matchMedia) {
      var mq = root.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.addEventListener) mq.addEventListener('change', onReduceChange);
      else if (mq.addListener) mq.addListener(onReduceChange);
    }

    if (reduce) renderStatic(); else start();

    return {
      destroy: function () {
        alive = false; stop();
        root.removeEventListener('resize', onResize);
        root.removeEventListener('orientationchange', onResize);
        document.removeEventListener('visibilitychange', onVisibility);
        if (!options.canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  function boot() {
    if (document.querySelector('.bg-canvas')) return;
    init({});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  root.EteriaBackdrop = { init: init };
})(window);
