/* ============================================================================
   3D from footage · NEW COMPONENT — propose for the design system
   ----------------------------------------------------------------------------
   A panel over the real video that shows the 3D body reconstructed from the
   clip, frame by frame, in sync with the video (play, pause, scrub, moments).
   Poses come from poses/clips/<clip id>.json (poses/extract-clips.html,
   MediaPipe). Local only: if the file isn't there (public site), no panel.

   BioFoot3D.attach(stage, video, clip, { hl: () => [...parts] })
   ============================================================================ */
window.BioFoot3D = (function () {
  var cache = {};
  function load(id) {
    return cache[id] || (cache[id] = fetch('poses/clips/' + id + '.json').then(function (r) {
      if (!r.ok) throw new Error('no poses');
      return r.json();
    }).then(prepare));
  }
  /* 33-slot world arrays, gaps held from the nearest good frame, lightly smoothed (3 frames) */
  function prepare(d) {
    var n = d.frames.length, full = d.frames.map(function (f) {
      if (!f) return null;
      var w = new Array(33); d.landmarks.forEach(function (id, k) { w[id] = f.w[k]; }); return w;
    });
    var good = full.map(function (w, i) { return w ? i : -1; }).filter(function (i) { return i > -1; });
    if (!good.length) throw new Error('no poses');
    full = full.map(function (w, i) {
      if (w) return w;
      var best = good[0]; good.forEach(function (g) { if (Math.abs(g - i) < Math.abs(best - i)) best = g; }); return full[best];
    });
    var smooth = full.map(function (w, i) {
      var a = full[Math.max(0, i - 1)], c = full[Math.min(n - 1, i + 1)];
      return w.map(function (p, j) { return p ? [0, 1, 2].map(function (k) { return (a[j][k] + 2 * p[k] + c[j][k]) / 4; }) : p; });
    });
    return { fps: d.fps, t0: d.t0, frames: smooth, gaps: n - good.length, bounds: {} };
  }

  function attach(stage, video, clip, o) {
    var panel = document.createElement('div');
    panel.className = 'rp-3d'; panel.hidden = true;
    panel.innerHTML = '<canvas class="r3d" aria-hidden="true"></canvas>' +
      '<span class="rp-3d-tag">3D · from footage</span>' +
      '<div class="segment rp-3d-views" role="group" aria-label="3D view">' +
        '<button type="button" class="tab active" data-v="camera">Camera</button><button type="button" class="tab" data-v="side">Side-on</button></div>' +
      '<span class="rp-3d-off">Starts 2.5 s before release</span>';
    stage.appendChild(panel);
    var canvas = panel.querySelector('canvas'), view = 'camera', data = null, raf = 0, dead = false;

    panel.querySelector('.rp-3d-views').addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      e.stopPropagation(); view = b.dataset.v;
      [].forEach.call(this.children, function (x) { x.classList.toggle('active', x === b); });
      draw();
    });
    panel.addEventListener('click', function (e) { e.stopPropagation(); });   // the panel isn't a play/pause target

    function draw() {
      if (!data || dead) return;
      var f = (video.currentTime - data.t0) * data.fps, n = data.frames.length;
      var out = f < -0.5 || f > n - 0.5;
      panel.classList.toggle('out', out);
      f = Math.max(0, Math.min(n - 1, f));
      var i = Math.floor(f), k = f - i, a = data.frames[i], b = data.frames[Math.min(n - 1, i + 1)];
      var w = a.map(function (p, j) { return p ? [0, 1, 2].map(function (c) { return p[c] + (b[j][c] - p[c]) * k; }) : p; });
      var opt = { view: view, tilt: 20 };
      if (!data.bounds[view]) data.bounds[view] = Body3D.bounds(data.frames, opt);
      opt.bounds = data.bounds[view]; opt.hl = o && o.hl ? o.hl() : [];
      Body3D.drawWorld(canvas, w, opt);
    }
    function loop() {                                        // follow the video frame by frame while it plays
      draw();
      if (video.paused || dead) { raf = 0; return; }
      raf = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
    }
    video.addEventListener('play', function () { if (!raf) loop(); });
    video.addEventListener('seeked', draw);
    video.addEventListener('timeupdate', function () { if (video.paused) draw(); });

    load(clip.id).then(function (d) { if (dead) return; data = d; panel.hidden = false; draw(); })
      .catch(function () { panel.remove(); });              // no poses for this clip (public site): footage only
    return { redraw: draw, destroy: function () { dead = true; panel.remove(); } };
  }
  return { attach: attach };
})();
