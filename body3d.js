/* ============================================================================
   3D body · NEW COMPONENT — propose for the design system
   ----------------------------------------------------------------------------
   Replaces the stick figure with a shaded 3D body (three.js), everywhere the
   skeleton is drawn (hero video, kinogram, clip thumbnails).

   How it fits in: Skeleton.draw still writes its SVG (ground, measure arcs,
   labels, dials), but the bones are hidden by CSS and a canvas behind the SVG
   shows the 3D body. The body is built from the same 2D joint positions, with
   depth taken from the other camera view, and rendered with an orthographic
   camera that matches the SVG viewBox, so every arc and label still sits on
   the joint it measures.

   One shared WebGL renderer draws off-screen and copies into each canvas, so
   a page can show any number of bodies without running out of WebGL contexts.

   Body3D.drawSample(svg, area, view, t, vals, opts)    (called by Skeleton.draw)
   Body3D.drawWorld(canvas, world33, { view: 'camera'|'side', tilt, hl })   real pose (MediaPipe)
   Colours come from the design tokens (--text-muted body, --text-faint far side, --accent measured part).
   ============================================================================ */
window.Body3D = (function () {
  var T = window.THREE, K = window.Skeleton;
  if (!T) return null;
  function css(n, d) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d; }

  /* ---- Renderer + scene (shared) --------------------------------------------- */
  var renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  var scene = new T.Scene();
  var cam = new T.OrthographicCamera(0, 640, 0, -360, 1, 6000);
  cam.position.set(0, 0, 3000); cam.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0x1a1a1a, 0.6));                 // lights are white light, not UI colour
  var key = new T.DirectionalLight(0xffffff, 1.2); key.position.set(0.8, 1, 0.55); scene.add(key);
  var fill = new T.DirectionalLight(0xffffff, 0.18); fill.position.set(-1, 0.1, 0.4); scene.add(fill);
  var rim = new T.DirectionalLight(0xffffff, 0.7); rim.position.set(-0.7, 0.6, -1); scene.add(rim);

  var MAT = {
    body: new T.MeshStandardMaterial({ color: new T.Color(css('--text-muted', '#ACACAC')), roughness: 0.58, metalness: 0.05 }),
    far: new T.MeshStandardMaterial({ color: new T.Color(css('--text-faint', '#787878')), roughness: 0.62, metalness: 0.05 }),
    hl: new T.MeshStandardMaterial({ color: new T.Color(css('--accent', '#009CFF')), roughness: 0.5, metalness: 0.05 }),
    bat: new T.MeshStandardMaterial({ color: new T.Color(css('--text-soft', '#6B6B6B')), roughness: 0.7 }),
    ghost: new T.MeshStandardMaterial({ color: new T.Color(css('--text-soft', '#6B6B6B')), roughness: 0.8, transparent: true, opacity: 0.4, depthWrite: false })
  };

  /* ---- Rig: segments (tapered cylinders), joints (spheres), torso, head, bat ---- */
  // [from, to, r from, r to, part]   points are named like the skeleton's joints
  var SEGS = [
    ['legL.hip', 'legL.knee', 10, 7.6, 'legL'], ['legL.knee', 'legL.ankle', 7.2, 5, 'legL'], ['legL.ankle', 'legL.toe', 5, 3.6, 'legL'],
    ['legR.hip', 'legR.knee', 10, 7.6, 'legR'], ['legR.knee', 'legR.ankle', 7.2, 5, 'legR'], ['legR.ankle', 'legR.toe', 5, 3.6, 'legR'],
    ['armL.sh', 'armL.elbow', 6.6, 5.4, 'armL'], ['armL.elbow', 'armL.wrist', 5.2, 4, 'armL'],
    ['armR.sh', 'armR.elbow', 6.6, 5.4, 'armR'], ['armR.elbow', 'armR.wrist', 5.2, 4, 'armR'],
    ['neck', 'head', 5, 5, 'head']
  ];
  var JOINTS = [['legL.knee', 7.4, 'legL'], ['legL.ankle', 5.2, 'legL'], ['legR.knee', 7.4, 'legR'], ['legR.ankle', 5.2, 'legR'],
    ['armL.elbow', 5.4, 'armL'], ['armL.wrist', 4.6, 'armL'], ['armR.elbow', 5.4, 'armR'], ['armR.wrist', 4.6, 'armR'],
    ['legL.hip', 10, 'hips'], ['legR.hip', 10, 'hips'], ['armL.sh', 7, 'shoulders'], ['armR.sh', 7, 'shoulders']];
  var UP = new T.Vector3(0, 1, 0);

  function Rig(ghost) {
    var g = new T.Group(); scene.add(g);
    var segs = SEGS.map(function (s) {
      var m = new T.Mesh(new T.CylinderGeometry(s[3], s[2], 1, 20, 1), MAT.body); g.add(m); return { s: s, m: m };
    });
    var joints = JOINTS.map(function (j) { var m = new T.Mesh(new T.SphereGeometry(j[1], 18, 12), MAT.body); g.add(m); return { j: j, m: m }; });
    var torso = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28, 1), MAT.body); g.add(torso);
    var head = new T.Mesh(new T.SphereGeometry(13, 24, 16), MAT.body); g.add(head);
    var bat = new T.Mesh(new T.BoxGeometry(9, 1, 3.2), MAT.bat); g.add(bat);
    var all = segs.map(function (x) { return x.m; }).concat(joints.map(function (x) { return x.m; }), [torso, head, bat]);
    if (ghost) all.forEach(function (m) { m.material = MAT.ghost; m.renderOrder = -1; });

    function mat(part, hl, far) { return ghost ? MAT.ghost : hl.indexOf(part) > -1 ? MAT.hl : far ? MAT.far : MAT.body; }
    function place(m, a, b) {
      var d = b.clone().sub(a), len = d.length();
      if (len < 1e-3) { m.visible = false; return; }
      m.visible = true; m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); m.scale.set(1, len, 1);
    }
    /* P: { name → Vector3 } in three space; far: parts on the far side (slightly darker, like the 2D figure) */
    function update(P, hl, far) {
      g.visible = true; hl = hl || []; far = far || {};
      segs.forEach(function (x) { place(x.m, P[x.s[0]], P[x.s[1]]); x.m.material = mat(x.s[4], hl, far[x.s[4]]); });
      joints.forEach(function (x) { x.m.position.copy(P[x.j[0]]); x.m.material = mat(x.j[2] === 'hips' || x.j[2] === 'shoulders' ? x.j[2] : x.j[2], hl, far[x.j[2]]); });
      // torso: hips line → shoulder line, flattened front-to-back, turned with the shoulders
      var hipC = P['legL.hip'].clone().add(P['legR.hip']).multiplyScalar(0.5), shC = P['armL.sh'].clone().add(P['armR.sh']).multiplyScalar(0.5);
      var up = shC.clone().sub(hipC), h = up.length(); up.normalize();
      var across = P['armR.sh'].clone().sub(P['armL.sh']).add(P['legR.hip'].clone().sub(P['legL.hip']));
      across.sub(up.clone().multiplyScalar(across.dot(up)));
      if (across.lengthSq() < 1e-4) across.set(0, 0, 1);
      across.normalize();
      var fwd = new T.Vector3().crossVectors(across, up).normalize();
      torso.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across, up, fwd));
      torso.geometry.dispose();
      var shW = Math.max(30, P['armL.sh'].distanceTo(P['armR.sh'])), hpW = Math.max(22, P['legL.hip'].distanceTo(P['legR.hip']));
      torso.geometry = new T.CylinderGeometry(shW * 0.55, hpW * 0.62, h * 1.08, 28, 1);
      torso.position.copy(hipC).add(shC).multiplyScalar(0.5); torso.scale.set(1, 1, 0.64);
      torso.material = mat(hl.indexOf('trunk') > -1 ? 'trunk' : 'torso', hl);
      head.position.copy(P.head); head.scale.set(0.92, 1.08, 1); head.material = mat('head', hl);
      if (P['bat.hand']) { bat.visible = true; place(bat, P['bat.hand'], P['bat.toe']); bat.material = ghost ? MAT.ghost : hl.indexOf('bat') > -1 ? MAT.hl : MAT.bat; }
      else bat.visible = false;
    }
    return { update: update, hide: function () { g.visible = false; } };
  }
  var main = Rig(false), ghostRig = Rig(true);

  /* ---- Sample poses: 2D skeleton joints + depth from the other view ------------ */
  var NAMES = ['pelvis', 'neck', 'head', 'legL.hip', 'legL.knee', 'legL.ankle', 'legL.toe', 'legR.hip', 'legR.knee', 'legR.ankle', 'legR.toe',
    'armL.sh', 'armL.elbow', 'armL.wrist', 'armR.sh', 'armR.elbow', 'armR.wrist', 'bat.hand', 'bat.toe'];
  function pt(j, name) { var p = name.split('.'); return p.length > 1 ? (j[p[0]] && j[p[0]][p[1]]) : j[name]; }
  var YAW = 14 * Math.PI / 180;
  var DEFAULT_Z = { legL: 14, legR: -14, armL: 22, armR: -22 };       // no second view: limbs in their own planes
  function sample(area, view, t, vals) {
    var j = K.joints(area, view, t, vals), views = K.actions[area].views;
    var otherView = view === 'side' ? 'front' : 'side', o = views.indexOf(otherView) > -1 ? K.joints(area, otherView, t, vals) : null;
    // side render: depth = lateral offset in the front view (left side toward the camera)
    // front render: depth = forward offset in the side view (bowling: camera behind, so forward is away)
    var sgn = view === 'side' ? -1 : (area === 'bowling' ? -1 : 1);
    var P = {};
    NAMES.forEach(function (n) {
      var p = pt(j, n); if (!p) return;
      var z;
      if (o && pt(o, n)) z = sgn * (pt(o, n)[0] - o.pelvis[0]);
      else z = DEFAULT_Z[n.split('.')[0]] || 0;
      if (n === 'bat.hand' || n === 'bat.toe') z = (P['armL.wrist'] && P['armR.wrist']) ? (P['armL.wrist'].z + P['armR.wrist'].z) / 2 : z;
      P[n] = new T.Vector3(p[0], -p[1], z);
    });
    // turn the body a little (about its own vertical axis) so it reads as 3D; small enough that the
    // SVG arcs and labels still sit on their joints (a few units at most)
    var cx = P.pelvis.x, c = Math.cos(YAW), s = Math.sin(YAW);
    Object.keys(P).forEach(function (k) { var q = P[k], dx = q.x - cx; q.x = cx + dx * c + q.z * s; q.z = -dx * s + q.z * c; });
    return P;
  }

  /* ---- Copy the render into a canvas behind the SVG, letterboxed like the SVG ---- */
  function canvasFor(svg) {
    var c = svg.previousElementSibling;
    if (c && c.classList.contains('r3d')) return c;
    c = document.createElement('canvas'); c.className = 'r3d'; c.setAttribute('aria-hidden', 'true');
    svg.parentNode.insertBefore(c, svg); return c;
  }
  function size(el, aspect) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) { w = 480; h = Math.round(480 / aspect); }               // hidden right now: a sensible default, CSS scales it
    return { W: Math.round(w * dpr), H: Math.round(h * dpr) };
  }
  function blit(canvas, x, y, w, h) {
    var s = size(canvas, w / h);
    if (canvas.width !== s.W || canvas.height !== s.H) { canvas.width = s.W; canvas.height = s.H; }
    var k = Math.min(s.W / w, s.H / h), dw = Math.max(1, Math.round(w * k)), dh = Math.max(1, Math.round(h * k));
    renderer.setSize(dw, dh, false);
    cam.left = x; cam.right = x + w; cam.top = -y; cam.bottom = -(y + h); cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, s.W, s.H);
    ctx.drawImage(renderer.domElement, (s.W - dw) / 2, (s.H - dh) / 2);
  }

  function drawSample(svg, area, view, t, vals, opts) {
    opts = opts || {};
    var vb = (svg.getAttribute('viewBox') || '0 0 640 360').split(/[\s,]+/).map(Number);
    var hl = K.highlights(view, opts);
    var far = view === 'side' ? { legR: 1, armL: 1 } : {};
    main.update(sample(area, view, t, vals), hl, far);
    if (opts.usual) ghostRig.update(sample(area, view, t, opts.usual), []); else ghostRig.hide();
    blit(canvasFor(svg), vb[0], vb[1], vb[2], vb[3]);
  }

  /* ---- Real poses: MediaPipe world landmarks (metres, hip-centred, y down) -------- */
  var MP = { 'legL.hip': 23, 'legL.knee': 25, 'legL.ankle': 27, 'legL.toe': 31, 'legR.hip': 24, 'legR.knee': 26, 'legR.ankle': 28, 'legR.toe': 32,
    'armL.sh': 11, 'armL.elbow': 13, 'armL.wrist': 15, 'armR.sh': 12, 'armR.elbow': 14, 'armR.wrist': 16 };
  var UNIT = 124;                                                         // skeleton units per metre (1.24 per cm)
  function world(w, o) {
    var tilt = (o.tilt || 0) * Math.PI / 180, ct = Math.cos(tilt), st = Math.sin(tilt);
    function V(i) {                                                       // camera frame → upright: x right, y up, z toward the camera
      var x = w[i][0], y = -w[i][1], z = -w[i][2];
      return new T.Vector3(x, y * ct - z * st, y * st + z * ct).multiplyScalar(UNIT);
    }
    var P = {};
    Object.keys(MP).forEach(function (n) { P[n] = V(MP[n]); });
    P.head = V(0).add(V(7)).add(V(8)).multiplyScalar(1 / 3);
    P.neck = P['armL.sh'].clone().add(P['armR.sh']).multiplyScalar(0.5);
    P.pelvis = P['legL.hip'].clone().add(P['legR.hip']).multiplyScalar(0.5);
    if (o.view === 'side') Object.keys(P).forEach(function (k) { P[k].applyAxisAngle(UP, Math.PI / 2); });   // turn to face side-on
    if (o.yaw) Object.keys(P).forEach(function (k) { P[k].applyAxisAngle(UP, o.yaw); });
    return P;
  }
  function drawWorld(canvas, w, o) {
    o = o || {};
    var P = world(w, o);
    main.update(P, o.hl || []); ghostRig.hide();
    // frame the body: its 2D bounds on screen (or fixed bounds for a whole clip, so it doesn't jump), padded, at the canvas's aspect
    var b = o.bounds || boundsOf([P]), x0 = b.x0, x1 = b.x1, y0 = b.y0, y1 = b.y1;
    var aspect = (canvas.clientWidth || 4) / (canvas.clientHeight || 3);
    var h = (y1 - y0) * 1.12 + 34, wd = Math.max((x1 - x0) * 1.12 + 16, h * aspect); h = wd / aspect;
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 9;                       // a little room on top for the label
    blit(canvas, cx - wd / 2, -(cy + h / 2), wd, h);
  }

  function boundsOf(list) {
    var b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    list.forEach(function (P) { Object.keys(P).forEach(function (k) {
      b.x0 = Math.min(b.x0, P[k].x); b.x1 = Math.max(b.x1, P[k].x); b.y0 = Math.min(b.y0, P[k].y); b.y1 = Math.max(b.y1, P[k].y); }); });
    return b;
  }
  /* the bounds of a whole clip of poses, for steady framing while it plays */
  function bounds(worlds, o) { return boundsOf(worlds.filter(Boolean).map(function (w) { return world(w, o || {}); })); }

  document.documentElement.classList.add('has-3d');
  return { drawSample: drawSample, drawWorld: drawWorld, bounds: bounds };
})();

/* Route the skeleton's drawing through the 3D body */
(function () {
  if (!window.Body3D) return;
  var draw2d = Skeleton.draw;
  Skeleton.draw = function (svg, area, view, t, vals, opts) {
    draw2d.apply(this, arguments);
    Body3D.drawSample(svg, area, view, t, vals, opts);
  };
})();
