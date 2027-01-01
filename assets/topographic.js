/* ETERIA — animated topographic contour backdrop.
   Canvas 2D, zero dependencies, no shadows or filters. A handful of broad
   drifting soft peaks plus low-frequency swells form the elevation field;
   marching squares (with a saddle tie-breaker) turns it into large, calm
   contour lines. On fine-pointer (mouse) devices the single contour line
   nearest to the pointer is traced end to end and redrawn with the logo
   gradient and a thicker stroke; neighbouring lines stay untouched, and the
   highlight is disabled for touch pointers. The logical field is anchored to
   the top-left and padded to the full screen height so mobile browser-bar
   height changes never shift the lines. 30 fps, DPR capped, pauses in hidden
   tabs, falls back to a static frame for reduced motion or low power / save-data. */
(function () {
  'use strict';

  var canvas = document.getElementById('topo');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var doc = document;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var fineQuery = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  var reduce = !!(motionQuery && motionQuery.matches);
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var lowPower = !!(conn && conn.saveData) || (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory < 2);

  var DPR_CAP = 1.5;
  var FPS = 30;
  var peaks = [
    { x: 0.16, y: 0.22, sx: 0.30, sy: 0.36, a: 0.96, dx: 0.04, dy: 0.04, sp: 0.22, ph: 0.4 },
    { x: 0.78, y: 0.28, sx: 0.28, sy: 0.32, a: 1.04, dx: 0.05, dy: 0.04, sp: 0.16, ph: 1.9 },
    { x: 0.50, y: 0.72, sx: 0.34, sy: 0.32, a: 1.02, dx: 0.05, dy: 0.03, sp: 0.20, ph: 3.2 },
    { x: 0.92, y: 0.86, sx: 0.26, sy: 0.28, a: 0.82, dx: 0.03, dy: 0.04, sp: 0.26, ph: 4.5 },
    { x: 0.04, y: 0.84, sx: 0.28, sy: 0.30, a: 0.84, dx: 0.04, dy: 0.03, sp: 0.24, ph: 5.3 }
  ];
  var levels = [];
  for (var lv = 0.54; lv <= 1.75; lv += 0.2) levels.push(Math.round(lv * 100) / 100);

  var stops = [
    { t: 0, c: [255, 92, 147] },   /* pink   */
    { t: 0.5, c: [183, 132, 255] },/* violet */
    { t: 1, c: [142, 197, 255] }   /* blue   */
  ];

  /* viewW/R = current canvas box; fieldW/H = stable logical field anchored
     to the top-left, rows may extend past fieldH to cover viewport growth. */
  var viewW = 0, viewH = 0, fieldW = 0, fieldH = 0;
  var cell = 24, cols = 0, rows = 0;
  var values = new Float32Array(0);
  var rafId = 0, running = false, lastDraw = 0, startTime = 0, lastPhase = 0;
  var pointer = { active: false, x: 0, y: 0 };
  var staticTick = false;
  var nLi = -1, nA = 0, nB = 0, nDist = Infinity;

  function colorAt(t) {
    t = Math.max(0, Math.min(1, t));
    var a = stops[0], b = stops[1];
    if (t > 0.5) { a = stops[1]; b = stops[2]; }
    var k = (t - a.t) / (b.t - a.t);
    k = Math.max(0, Math.min(1, k));
    return [
      Math.round(a.c[0] + (b.c[0] - a.c[0]) * k),
      Math.round(a.c[1] + (b.c[1] - a.c[1]) * k),
      Math.round(a.c[2] + (b.c[2] - a.c[2]) * k)
    ];
  }

  function colorFor(levelIndex) {
    return colorAt(levelIndex / (levels.length - 1));
  }

  /* Squared distance from the pointer to one contour segment; keeps the closest. */
  function consider(ax, ay, bx, by, aId, bId, li) {
    var dx = bx - ax, dy = by - ay;
    var len = dx * dx + dy * dy;
    var t = len ? ((pointer.x - ax) * dx + (pointer.y - ay) * dy) / len : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    var ex = ax + dx * t - pointer.x;
    var ey = ay + dy * t - pointer.y;
    var d = ex * ex + ey * ey;
    if (d < nDist) {
      nDist = d;
      nLi = li;
      nA = aId;
      nB = bId;
    }
  }

  function configureField(force) {
    var screenH = (window.screen && window.screen.height) ? window.screen.height : 0;
    var designH = Math.max(viewH, screenH, 480);
    var widthChanged = viewW !== fieldW;
    var heightJump = Math.abs(designH - fieldH) > 160;
    if (force || !values.length || widthChanged || heightJump) {
      fieldW = viewW;
      fieldH = designH;
      cell = fieldW < 640 ? 22 : 24;
      cols = Math.ceil(fieldW / cell) + 2;
      rows = Math.ceil(Math.max(fieldH, viewH) / cell) + 2;
      values = new Float32Array(cols * rows);
      return;
    }
    /* Same width and roughly the same viewport height (e.g. mobile URL bar):
       keep the logical field intact and only extend the grid if the viewport
       grew beyond the already allocated rows. */
    var needRows = Math.ceil(Math.max(fieldH, viewH) / cell) + 2;
    if (needRows > rows) {
      rows = needRows;
      values = new Float32Array(cols * rows);
    }
  }

  function resize(force) {
    var de = doc.documentElement;
    viewW = Math.max(1, canvas.clientWidth || de.clientWidth || window.innerWidth || 1);
    viewH = Math.max(1, canvas.clientHeight || window.innerHeight || de.clientHeight || 1);
    var dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    var bw = Math.max(1, Math.round(viewW * dpr));
    var bh = Math.max(1, Math.round(viewH * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    configureField(!!force);
  }

  function buildField(phase) {
    var unit = Math.sqrt(fieldW * fieldH);
    var n = peaks.length;
    var px = new Array(n), py = new Array(n), invSx = new Array(n), invSy = new Array(n);
    for (var k = 0; k < n; k++) {
      var p = peaks[k];
      px[k] = (p.x + p.dx * Math.sin(phase * p.sp + p.ph)) * fieldW;
      py[k] = (p.y + p.dy * Math.cos(phase * p.sp * 1.3 + p.ph)) * fieldH;
      invSx[k] = 1 / (p.sx * unit);
      invSy[k] = 1 / (p.sy * unit);
    }

    var i = 0;
    for (var r = 0; r < rows; r++) {
      var y = r * cell;
      for (var c = 0; c < cols; c++, i++) {
        var x = c * cell;
        var v = -0.16 +
          0.15 * Math.sin(x * 0.0046 + phase * 0.085) +
          0.12 * Math.cos(y * 0.0058 - phase * 0.065) +
          0.08 * Math.sin((x + y) * 0.0031 + phase * 0.045);
        for (var j = 0; j < n; j++) {
          var dx = (x - px[j]) * invSx[j];
          var dy = (y - py[j]) * invSy[j];
          var q = dx * dx + dy * dy;
          if (q < 12) v += peaks[j].a * Math.exp(-0.5 * q);
        }
        values[i] = v;
      }
    }
  }

  /* Rebuild the connected contour polyline for one level and return the full
     ordered point list (start to end) of the component that contains matchA-matchB. */
  function traceLine(li, matchA, matchB) {
    var level = levels[li];
    var nodes = Object.create(null);
    var segs = [];
    var start = -1;
    var cw = cols - 1;
    var hTotal = rows * cw;

    function node(id, x, y) {
      var n = nodes[id];
      if (!n) { n = nodes[id] = { x: x, y: y, segs: [] }; }
      return n;
    }

    function add(aId, ax, ay, bId, bx, by) {
      var a = node(aId, ax, ay);
      var b = node(bId, bx, by);
      var si = segs.length;
      segs.push([aId, bId]);
      a.segs.push(si);
      b.segs.push(si);
      if ((aId === matchA && bId === matchB) || (aId === matchB && bId === matchA)) start = si;
    }

    for (var r = 0; r < rows - 1; r++) {
      var y0 = r * cell, y1 = y0 + cell;
      var row = r * cols;
      for (var c = 0; c < cols - 1; c++) {
        var v0 = values[row + c];
        var v1 = values[row + c + 1];
        var v2 = values[row + cols + c + 1];
        var v3 = values[row + cols + c];
        var idx = (v0 > level ? 8 : 0) | (v1 > level ? 4 : 0) | (v2 > level ? 2 : 0) | (v3 > level ? 1 : 0);
        if (idx === 0 || idx === 15) continue;

        var x0 = c * cell, x1 = x0 + cell;
        var tx = 0, ty = y0, rx = x1, ry = 0, bx = 0, by = y1, lx = x0, ly = 0;

        if (((idx & 8) !== 0) !== ((idx & 4) !== 0)) tx = x0 + cell * (level - v0) / (v1 - v0);
        if (((idx & 4) !== 0) !== ((idx & 2) !== 0)) ry = y0 + cell * (level - v1) / (v2 - v1);
        if (((idx & 1) !== 0) !== ((idx & 2) !== 0)) bx = x0 + cell * (level - v3) / (v2 - v3);
        if (((idx & 8) !== 0) !== ((idx & 1) !== 0)) ly = y0 + cell * (level - v0) / (v3 - v0);

        var tId = r * cw + c;
        var bId = (r + 1) * cw + c;
        var lId = hTotal + r * cols + c;
        var rId = lId + 1;

        switch (idx) {
          case 1: case 14:
            add(lId, lx, ly, bId, bx, by); break;
          case 2: case 13:
            add(bId, bx, by, rId, rx, ry); break;
          case 3: case 12:
            add(lId, lx, ly, rId, rx, ry); break;
          case 4: case 11:
            add(tId, tx, ty, rId, rx, ry); break;
          case 6: case 9:
            add(tId, tx, ty, bId, bx, by); break;
          case 7: case 8:
            add(tId, tx, ty, lId, lx, ly); break;
          case 5:
            if ((v0 + v1 + v2 + v3) > 4 * level) {
              add(tId, tx, ty, lId, lx, ly);
              add(bId, bx, by, rId, rx, ry);
            } else {
              add(tId, tx, ty, rId, rx, ry);
              add(lId, lx, ly, bId, bx, by);
            }
            break;
          case 10:
            if ((v0 + v1 + v2 + v3) > 4 * level) {
              add(tId, tx, ty, rId, rx, ry);
              add(lId, lx, ly, bId, bx, by);
            } else {
              add(tId, tx, ty, lId, lx, ly);
              add(bId, bx, by, rId, rx, ry);
            }
            break;
        }
      }
    }

    if (start === -1) return null;

    var visited = Object.create(null);
    visited[start] = true;
    var first = segs[start];
    var path = [
      { x: nodes[first[0]].x, y: nodes[first[0]].y },
      { x: nodes[first[1]].x, y: nodes[first[1]].y }
    ];

    function walk(fromId, append) {
      var current = fromId;
      while (true) {
        var n = nodes[current];
        var next = -1;
        for (var k = 0; k < n.segs.length; k++) {
          if (!visited[n.segs[k]]) { next = n.segs[k]; break; }
        }
        if (next === -1) break;
        visited[next] = true;
        var seg = segs[next];
        var otherId = seg[0] === current ? seg[1] : seg[0];
        var other = nodes[otherId];
        var point = { x: other.x, y: other.y };
        if (append) path.push(point); else path.unshift(point);
        current = otherId;
      }
    }

    walk(first[1], true);
    walk(first[0], false);
    return path;
  }

  /* Redraw one whole contour with the logo gradient (pink -> violet -> blue)
     along its length and a thicker stroke. Only this line is affected. */
  function highlightLine(li, matchA, matchB, appear) {
    var pts = traceLine(li, matchA, matchB);
    if (!pts || pts.length < 2) return;

    var cum = [0];
    var total = 0;
    for (var i = 1; i < pts.length; i++) {
      var dx = pts[i].x - pts[i - 1].x;
      var dy = pts[i].y - pts[i - 1].y;
      total += Math.sqrt(dx * dx + dy * dy);
      cum.push(total);
    }
    if (total <= 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = Math.max(0, Math.min(1, appear));
    for (var j = 0; j < pts.length - 1; j++) {
      var a = pts[j], b = pts[j + 1];
      if (a.x === b.x && a.y === b.y) continue;
      var ca = colorAt(cum[j] / total);
      var cb = colorAt(cum[j + 1] / total);
      var grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, 'rgb(' + ca[0] + ',' + ca[1] + ',' + ca[2] + ')');
      grad.addColorStop(1, 'rgb(' + cb[0] + ',' + cb[1] + ',' + cb[2] + ')');
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(phase, appear) {
    if (!values.length) return;
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var tracking = pointer.active && !!(fineQuery && fineQuery.matches);
    if (tracking) { nLi = -1; nA = 0; nB = 0; nDist = Infinity; }
    var cw = cols - 1;
    var hTotal = rows * cw;

    for (var li = 0; li < levels.length; li++) {
      var level = levels[li];
      var indexLine = li % 3 === 1;
      var breath = 0.82 + 0.18 * Math.sin(phase * 0.55 + li * 0.9);
      var alpha = (indexLine ? 0.30 : 0.19) * breath * appear;
      var rgb = colorFor(li);

      ctx.beginPath();
      for (var r = 0; r < rows - 1; r++) {
        var y0 = r * cell, y1 = y0 + cell;
        var row = r * cols;
        for (var c = 0; c < cols - 1; c++) {
          var v0 = values[row + c];
          var v1 = values[row + c + 1];
          var v2 = values[row + cols + c + 1];
          var v3 = values[row + cols + c];
          var idx = (v0 > level ? 8 : 0) | (v1 > level ? 4 : 0) | (v2 > level ? 2 : 0) | (v3 > level ? 1 : 0);
          if (idx === 0 || idx === 15) continue;

          var x0 = c * cell, x1 = x0 + cell;
          var tx = 0, ty = y0, rx = x1, ry = 0, bx = 0, by = y1, lx = x0, ly = 0;

          if (((idx & 8) !== 0) !== ((idx & 4) !== 0)) tx = x0 + cell * (level - v0) / (v1 - v0);
          if (((idx & 4) !== 0) !== ((idx & 2) !== 0)) ry = y0 + cell * (level - v1) / (v2 - v1);
          if (((idx & 1) !== 0) !== ((idx & 2) !== 0)) bx = x0 + cell * (level - v3) / (v2 - v3);
          if (((idx & 8) !== 0) !== ((idx & 1) !== 0)) ly = y0 + cell * (level - v0) / (v3 - v0);

          var tId = r * cw + c;
          var bId = (r + 1) * cw + c;
          var lId = hTotal + r * cols + c;
          var rId = lId + 1;

          switch (idx) {
            case 1: case 14:
              ctx.moveTo(lx, ly); ctx.lineTo(bx, by);
              if (tracking) consider(lx, ly, bx, by, lId, bId, li);
              break;
            case 2: case 13:
              ctx.moveTo(bx, by); ctx.lineTo(rx, ry);
              if (tracking) consider(bx, by, rx, ry, bId, rId, li);
              break;
            case 3: case 12:
              ctx.moveTo(lx, ly); ctx.lineTo(rx, ry);
              if (tracking) consider(lx, ly, rx, ry, lId, rId, li);
              break;
            case 4: case 11:
              ctx.moveTo(tx, ty); ctx.lineTo(rx, ry);
              if (tracking) consider(tx, ty, rx, ry, tId, rId, li);
              break;
            case 6: case 9:
              ctx.moveTo(tx, ty); ctx.lineTo(bx, by);
              if (tracking) consider(tx, ty, bx, by, tId, bId, li);
              break;
            case 7: case 8:
              ctx.moveTo(tx, ty); ctx.lineTo(lx, ly);
              if (tracking) consider(tx, ty, lx, ly, tId, lId, li);
              break;
            case 5:
              if ((v0 + v1 + v2 + v3) > 4 * level) {
                ctx.moveTo(tx, ty); ctx.lineTo(lx, ly);
                ctx.moveTo(bx, by); ctx.lineTo(rx, ry);
                if (tracking) {
                  consider(tx, ty, lx, ly, tId, lId, li);
                  consider(bx, by, rx, ry, bId, rId, li);
                }
              } else {
                ctx.moveTo(tx, ty); ctx.lineTo(rx, ry);
                ctx.moveTo(lx, ly); ctx.lineTo(bx, by);
                if (tracking) {
                  consider(tx, ty, rx, ry, tId, rId, li);
                  consider(lx, ly, bx, by, lId, bId, li);
                }
              }
              break;
            case 10:
              if ((v0 + v1 + v2 + v3) > 4 * level) {
                ctx.moveTo(tx, ty); ctx.lineTo(rx, ry);
                ctx.moveTo(lx, ly); ctx.lineTo(bx, by);
                if (tracking) {
                  consider(tx, ty, rx, ry, tId, rId, li);
                  consider(lx, ly, bx, by, lId, bId, li);
                }
              } else {
                ctx.moveTo(tx, ty); ctx.lineTo(lx, ly);
                ctx.moveTo(bx, by); ctx.lineTo(rx, ry);
                if (tracking) {
                  consider(tx, ty, lx, ly, tId, lId, li);
                  consider(bx, by, rx, ry, bId, rId, li);
                }
              }
              break;
          }
        }
      }
      ctx.lineWidth = indexLine ? 1.25 : 0.85;
      ctx.strokeStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha.toFixed(3) + ')';
      ctx.stroke();
    }

    if (tracking && nLi !== -1) highlightLine(nLi, nA, nB, appear);
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function draw(now, phase, instant) {
    var elapsed = startTime ? (now - startTime) : 0;
    var appear = (instant || reduce) ? 1 : easeOut(Math.min(1, elapsed / 1500));
    buildField(phase);
    render(phase, appear);
    lastPhase = phase;
    if (!canvas.classList.contains('is-ready')) canvas.classList.add('is-ready');
  }

  function frame(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(frame);
    if (now - lastDraw < (1000 / FPS) - 1.5) return;
    lastDraw = now;
    var dt = frame.prev ? (now - frame.prev) / 1000 : 0;
    if (dt > 0.2) dt = 0.033;
    frame.prev = now;
    draw(now, lastPhase + Math.min(0.09, Math.max(0, dt)));
  }

  function start() {
    if (running || reduce || lowPower || doc.hidden) return;
    if (!startTime) startTime = nowMs();
    running = true;
    lastDraw = 0;
    frame.prev = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
  }

  function staticFrame() {
    stop();
    startTime = 0;
    draw(nowMs(), 0.6, true);
  }

  /* Pointer tracking: redraw the static frame on demand (reduced motion / low power),
     the animation loop picks the new pointer position up on its next frame. */
  function requestStaticRedraw() {
    if (running || staticTick) return;
    staticTick = true;
    window.requestAnimationFrame(function () {
      staticTick = false;
      if (running) return;
      draw(nowMs(), 0.6, true);
    });
  }

  function clearPointer() {
    if (!pointer.active) return;
    pointer.active = false;
    if (!running) requestStaticRedraw();
  }

  function bindPointer() {
    window.addEventListener('pointermove', function (event) {
      if (!fineQuery || !fineQuery.matches) return;
      if (event.pointerType && event.pointerType !== 'mouse') { clearPointer(); return; }
      pointer.active = true;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!running) requestStaticRedraw();
    }, { passive: true });
    doc.addEventListener('mouseleave', clearPointer);
    window.addEventListener('blur', clearPointer);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) clearPointer(); });
    doc.addEventListener('pointercancel', clearPointer, { passive: true });
  }

  function onResize() {
    resize(false);
    if (reduce || lowPower) staticFrame();
    else if (!running) draw(nowMs(), lastPhase, true);
  }

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(onResize, 100);
  }, { passive: true });

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) stop();
    else if (reduce || lowPower) staticFrame();
    else start();
  });

  if (motionQuery) {
    var onMotionChange = function () {
      reduce = motionQuery.matches;
      if (reduce) staticFrame();
      else {
        startTime = nowMs() - 3000;
        start();
      }
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
    else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
  }

  resize(true);
  if (reduce || lowPower || !window.requestAnimationFrame) {
    staticFrame();
  } else {
    startTime = nowMs();
    draw(startTime, 0.6);
    start();
  }
  bindPointer();
})();
