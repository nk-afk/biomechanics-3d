/* ============================================================================
   Skeleton replay · SAMPLE
   ----------------------------------------------------------------------------
   No footage exists yet, so a replay is drawn: a 2-D stick figure posed from
   the measures of ONE delivery / ball / throw / sprint. Poses are keyframes of
   joint angles; the measures (knee bend, rear hip, side-bend …) are written
   straight into the keyframe at their moment, so the figure shows the number.

   window.Skeleton
     .actions[area]                 → { duration, views, moments[] }
     .draw(svg, area, view, t, vals, opts)   t = 0…1 of the clip
     .overlays[key]                 → how each measure is shown on the figure
     .fakeVideo(videoEl, seconds, onFrame)   lets the design-system clip player
                                    drive the drawing as if it were a video
   Coordinates: viewBox 0 0 640 360, ground at y 318.
   ============================================================================ */
(function () {
  var GROUND = 318;
  var L = { thigh: 56, shin: 56, foot: 18, trunk: 78, neck: 22, headR: 12, upper: 40, fore: 36, bat: 74, hipHalf: 14, shHalf: 22 };
  var PX_PER_CM = 1.24;                         // ≈ 224 px figure for a 180 cm player
  var rad = function (d) { return d * Math.PI / 180; };
  var deg = function (r) { return r * 180 / Math.PI; };
  function down(a) { return [Math.sin(rad(a)), Math.cos(rad(a))]; }      // 0 = straight down, + toward +x
  function up(a)   { return [Math.sin(rad(a)), -Math.cos(rad(a))]; }     // 0 = straight up,   + toward +x
  function add(p, v, s) { return [p[0] + v[0] * s, p[1] + v[1] * s]; }
  function ease(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, f) { return a + (b - a) * f; }

  var BASE = { px: 320, air: 0, t: 0, nk: 0, pt: 0, st: 0,
               L: { h: 0, k: 0 }, R: { h: 0, k: 0 }, aL: { a: 0, e: 0 }, aR: { a: 0, e: 0 }, bat: null, hx: 0, hs: 0 };
  function fill(p) {
    var o = JSON.parse(JSON.stringify(BASE));
    Object.keys(p).forEach(function (k) {
      if (p[k] && typeof p[k] === 'object') o[k] = Object.assign({}, o[k] || {}, p[k]); else o[k] = p[k];
    });
    return o;
  }
  function mix(a, b, f) {
    var o = {};
    Object.keys(a).forEach(function (k) {
      if (a[k] === null || b[k] === null) o[k] = f < 0.5 ? a[k] : b[k];
      else if (typeof a[k] === 'object') o[k] = mix(a[k], b[k], f);
      else o[k] = lerp(a[k], b[k], f);
    });
    return o;
  }

  /* ---- Forward kinematics: pose → joint positions ----------------------- */
  function fk(p, view) {
    var front = view === 'front';
    var P = [p.px, 200];
    var N = add(P, up(p.t), L.trunk);
    var H = add(N, up(p.t + p.nk), L.neck);
    var hipL = P.slice(), hipR = P.slice(), shL = N.slice(), shR = N.slice();
    if (front) {
      var hv = [Math.cos(rad(p.pt)), Math.sin(rad(p.pt))], sv = [Math.cos(rad(p.st)), Math.sin(rad(p.st))];
      hipL = add(P, hv, -L.hipHalf); hipR = add(P, hv, L.hipHalf);
      shL = add(N, sv, -L.shHalf); shR = add(N, sv, L.shHalf);
    } else { hipR = add(P, [-1, 0], 3); shL = add(N, [-1, 0], 3); shR = N.slice(); }
    function leg(hip, g, side) {
      var cf = front ? Math.cos(rad(g.k / 2)) : 1;
      var K = add(hip, down(g.h), L.thigh * cf);
      var A = add(K, down(front ? g.h : g.h - g.k), L.shin * cf);
      var T = front ? add(A, [side, 0], 7) : add(A, [1, 0.12], L.foot);
      return { hip: hip, knee: K, ankle: A, toe: T };
    }
    function arm(sh, g) {
      var E = add(sh, down(g.a), L.upper);
      var W = add(E, down(g.a + g.e), L.fore);
      return { sh: sh, elbow: E, wrist: W };
    }
    var legL = leg(hipL, p.L, -1), legR = leg(hipR, p.R, 1);
    // batting front-on: lean the upper body so the head sits hx cm to the off side of the front foot
    if (p.hs) {
      var dx = p.hs * ((legL.ankle[0] - p.hx * PX_PER_CM) - H[0]);
      [N, H, shL, shR].forEach(function (q) { q[0] += dx; });
    }
    var j = { pelvis: P, neck: N, head: H, legL: legL, legR: legR, armL: arm(shL, p.aL), armR: arm(shR, p.aR), front: front };
    if (p.bat !== null && p.bat !== undefined) {
      var hand = [(j.armL.wrist[0] + j.armR.wrist[0]) / 2, (j.armL.wrist[1] + j.armR.wrist[1]) / 2];
      j.bat = { hand: hand, toe: add(hand, down(p.bat), L.bat) };
    }
    // stand on the ground: the lowest foot touches it, unless the pose is airborne
    var low = Math.max(j.legL.ankle[1], j.legL.toe[1], j.legR.ankle[1], j.legR.toe[1]);
    var dy = GROUND - low - p.air;
    walk(j, function (pt) { pt[1] += dy; });
    return j;
  }
  function walk(o, fn) {
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (Array.isArray(v) && typeof v[0] === 'number') fn(v); else if (v && typeof v === 'object') walk(v, fn);
    });
  }

  /* rear hip angle M (between trunk and back thigh) → back-thigh angle, given trunk lean τ */
  function hipFor(M, tau) { return -(180 - M) - tau; }
  /* stride length in cm → front / back thigh angles */
  function strideAngle(cm, reach) { var s = Math.min(0.92, cm * PX_PER_CM / (reach || 2 * (L.thigh + L.shin) * 0.9)); return deg(Math.asin(s)); }

  /* ---- Actions: keyframes per area and view ------------------------------- *
     Each key: t (0–1 of the clip) and a pose built from this event's values (v). */
  var actions = {
    bowling: {
      duration: 6.4, views: ['side', 'front'],
      moments: [{ key: 'runup', label: 'Run-up', t: 0.04 }, { key: 'bfc', label: 'Back-foot contact', t: 0.28 },
                { key: 'ffc', label: 'Front-foot contact', t: 0.52 }, { key: 'rel', label: 'Release', t: 0.66 },
                { key: 'ft', label: 'Follow-through', t: 0.86 }],
      side: function (v) { return [
        { t: 0.00, p: { px: 150, air: 22, t: 8,  L: { h: 40, k: 80 }, R: { h: -25, k: 50 }, aR: { a: -20, e: 10 }, aL: { a: 30, e: 70 } } },
        { t: 0.28, p: { px: 230, t: -14, R: { h: hipFor(v.rear_hip, -14), k: 18 }, L: { h: 45, k: 85 }, aL: { a: 150, e: 15 }, aR: { a: -35, e: 25 } } },
        { t: 0.45, p: { px: 270, t: -10, R: { h: -30, k: 22 }, L: { h: 36, k: 40 }, aL: { a: 135, e: 15 }, aR: { a: -80, e: 10 } } },
        { t: 0.52, p: { px: 296, t: -4,  L: { h: 28, k: v.knee_ffc }, R: { h: -38, k: 20 }, aL: { a: 115, e: 15 }, aR: { a: -115, e: 5 } } },
        { t: 0.66, p: { px: 326, t: 22,  L: { h: 18, k: v.knee_release }, R: { h: -48, k: 28 }, aR: { a: -190, e: 0 }, aL: { a: 15, e: 70 } } },
        { t: 0.86, p: { px: 372, t: 48,  L: { h: 2, k: v.knee_release + 8 }, R: { h: 5, k: 95 }, aR: { a: -330, e: 15 }, aL: { a: -35, e: 50 } } },
        { t: 1.00, p: { px: 398, t: 36,  L: { h: -5, k: 30 }, R: { h: 30, k: 60 }, aR: { a: -345, e: 20 }, aL: { a: -20, e: 40 } } }
      ]; },
      front: function (v) { return [
        { t: 0.00, p: { px: 320, air: 22, L: { h: -6, k: 60 }, R: { h: 6, k: 30 }, aR: { a: 20, e: 10 }, aL: { a: -25, e: 40 } } },
        { t: 0.28, p: { px: 320, t: 4, pt: 2, st: -8, R: { h: 4, k: 15 }, L: { h: -8, k: 70 }, aL: { a: -160, e: 10 }, aR: { a: 30, e: 20 } } },
        { t: 0.52, p: { px: 320, t: -6, pt: v.pelvis_tilt, st: -10, L: { h: -10, k: 15 }, R: { h: 10, k: 15 }, aL: { a: -140, e: 15 }, aR: { a: 120, e: 5 } } },
        { t: 0.66, p: { px: 320, t: -v.side_bend, pt: v.pelvis_tilt * 0.8, st: -v.side_bend * 0.9, L: { h: -10, k: 20 }, R: { h: 14, k: 25 }, aR: { a: 176, e: 0 }, aL: { a: -30, e: 60 } } },
        { t: 0.86, p: { px: 320, t: -20, st: -5, L: { h: -6, k: 25 }, R: { h: 10, k: 60 }, aR: { a: 340, e: 20 }, aL: { a: -40, e: 40 } } },
        { t: 1.00, p: { px: 320, t: -10, L: { h: -4, k: 20 }, R: { h: 8, k: 40 }, aR: { a: 335, e: 20 }, aL: { a: -30, e: 30 } } }
      ]; }
    },
    batting: {
      duration: 5.6, views: ['side', 'front'],
      moments: [{ key: 'trig', label: 'First movement', t: 0.25 }, { key: 'back', label: 'Backlift', t: 0.45 },
                { key: 'stride', label: 'Stride', t: 0.62 }, { key: 'contact', label: 'Contact', t: 0.75 }, { key: 'finish', label: 'Finish', t: 0.94 }],
      side: function (v) { var th = strideAngle(v.stride_len, (L.thigh + L.shin) * 1.75); return [
        { t: 0.00, p: { px: 300, t: 14, L: { h: 9, k: 14 }, R: { h: -9, k: 14 }, aL: { a: 28, e: 22 }, aR: { a: 22, e: 34 }, bat: -12 } },
        { t: 0.25, p: { px: 300 - v.trigger_size * 0.8, t: 12, L: { h: 7, k: 16 }, R: { h: -11, k: 16 }, aL: { a: 40, e: 30 }, aR: { a: 30, e: 45 }, bat: -110 } },
        { t: 0.45, p: { px: 296, t: 10, L: { h: 8, k: 18 }, R: { h: -12, k: 16 }, aL: { a: 55 + (v.backlift_h - 150) * 0.4, e: 40 }, aR: { a: 45 + (v.backlift_h - 150) * 0.4, e: 60 }, bat: 180 + v.backlift_a } },
        { t: 0.62, p: { px: 300 + th * 0.9, t: 22, L: { h: th, k: 22 }, R: { h: -th * 0.75, k: 14 }, aL: { a: 50, e: 40 }, aR: { a: 40, e: 60 }, bat: 180 + v.backlift_a * 0.6 } },
        { t: 0.75, p: { px: 300 + th * 1.1, t: 28, L: { h: th * 0.9, k: 26 }, R: { h: -th * 0.8, k: 18 }, aL: { a: 32, e: 10 }, aR: { a: 26, e: 24 }, bat: 6 + v.swing_path } },
        { t: 1.00, p: { px: 300 + th * 1.1, t: 18, L: { h: th * 0.85, k: 18 }, R: { h: -th * 0.7, k: 30 }, aL: { a: 150, e: 30 }, aR: { a: 140, e: 40 }, bat: 140 } }
      ]; },
      front: function (v) { return [
        { t: 0.00, p: { px: 320, L: { h: -5, k: 14 }, R: { h: 5, k: 14 }, aL: { a: -20, e: 20 }, aR: { a: -10, e: 30 }, bat: -5 } },
        { t: 0.25, p: { px: 320 - v.trigger_size * 0.5, L: { h: -6, k: 16 }, R: { h: 6, k: 16 }, aL: { a: -30, e: 30 }, aR: { a: -20, e: 40 }, bat: -150 } },
        { t: 0.45, p: { px: 316, L: { h: -6, k: 18 }, R: { h: 6, k: 16 }, aL: { a: -60, e: 40 }, aR: { a: -50, e: 50 }, bat: 170 } },
        { t: 0.62, p: { px: 316, L: { h: -v.stride_dir * 0.6, k: 22 }, R: { h: 6, k: 14 }, aL: { a: -40, e: 30 }, aR: { a: -30, e: 40 }, bat: 175 } },
        { t: 0.75, p: { px: 316, hx: v.head_pos, hs: 1, L: { h: -v.stride_dir * 0.6, k: 26 }, R: { h: 7, k: 18 }, aL: { a: -12, e: 10 }, aR: { a: -6, e: 20 }, bat: -4 } },
        { t: 1.00, p: { px: 316, L: { h: -v.stride_dir * 0.6, k: 18 }, R: { h: 6, k: 28 }, aL: { a: -150, e: 30 }, aR: { a: -140, e: 40 }, bat: -170 } }
      ]; }
    },
    fielding: {
      duration: 5.2, views: ['side'],
      moments: [{ key: 'hop', label: 'Crow hop', t: 0.12 }, { key: 'plant', label: 'Front-foot plant', t: 0.55 },
                { key: 'rel', label: 'Release', t: 0.72 }, { key: 'ft', label: 'Follow-through', t: 0.92 }],
      side: function (v) { var th = strideAngle(v.plant, (L.thigh + L.shin) * 1.8); return [
        { t: 0.00, p: { px: 160, air: 14, t: 5, L: { h: 25, k: 50 }, R: { h: -20, k: 40 }, aR: { a: -60, e: 40 }, aL: { a: 60, e: 40 } } },
        { t: 0.35, p: { px: 228, t: -10, R: { h: -8, k: 25 }, L: { h: 35, k: 60 }, aR: { a: -100, e: 70 }, aL: { a: 110, e: 20 } } },
        { t: 0.55, p: { px: 268, t: -5, L: { h: th, k: 15 }, R: { h: -th, k: 20 }, aR: { a: -150, e: 85 }, aL: { a: 80, e: 30 } } },
        { t: 0.72, p: { px: 296, t: 6, L: { h: th * 0.7, k: 25 }, R: { h: -th, k: 25 }, aR: { a: 90 + v.arm_angle, e: 180 - v.elbow }, aL: { a: -10, e: 60 } } },
        { t: 1.00, p: { px: 340, t: 40, L: { h: 5, k: 30 }, R: { h: 30, k: 70 }, aR: { a: 345, e: 30 }, aL: { a: -30, e: 40 } } }
      ]; }
    },
    running: {
      duration: 4.8, views: ['side'],
      moments: [{ key: 'ldown', label: 'Left foot down', t: 0.08 }, { key: 'rdown', label: 'Right foot down', t: 0.33 },
                { key: 'ldown2', label: 'Left foot down', t: 0.58 }, { key: 'rdown2', label: 'Right foot down', t: 0.83 }],
      side: function (v) {
        // two strides; the right foot stays down longer by the ground-contact difference
        var cl = 0.10, cr = 0.10 * (1 + (v.contact_lr || 0) / 100);
        var cyc = function (o) { return [
          { t: o + 0.00, p: { px: 320, t: 12, L: { h: 12, k: 18 }, R: { h: -30, k: 95 }, aL: { a: -45, e: 85 }, aR: { a: 45, e: 85 } } },
          { t: o + cl,   p: { px: 320, t: 12, L: { h: -32, k: 16 }, R: { h: 48, k: 75 }, aL: { a: 40, e: 85 }, aR: { a: -40, e: 85 } } },
          { t: o + 0.25, p: { px: 320, t: 12, R: { h: 12, k: 18 }, L: { h: -30, k: 95 }, aR: { a: -45, e: 85 }, aL: { a: 45, e: 85 } } },
          { t: o + 0.25 + cr, p: { px: 320, t: 12, R: { h: -32, k: 16 }, L: { h: 48, k: 75 }, aR: { a: 40, e: 85 }, aL: { a: -40, e: 85 } } }
        ]; };
        var keys = cyc(0).concat(cyc(0.5));
        keys.push({ t: 1.0, p: keys[0].p });
        return keys;
      },
      contacts: function (v) {
        var cl = 0.10, cr = 0.10 * (1 + (v.contact_lr || 0) / 100);
        return { L: [[0.0, cl], [0.5, 0.5 + cl]], R: [[0.25, 0.25 + cr], [0.75, 0.75 + cr]] };
      }
    }
  };

  /* the reports' measures → the pose's joint angles (missing values fall back to a typical action) */
  function toPose(area, v) {
    var o = Object.assign({}, v || {});
    function d(k, x) { if (o[k] === null || o[k] === undefined || isNaN(o[k])) o[k] = x; }
    function has(k) { return v && v[k] !== null && v[k] !== undefined && !isNaN(v[k]); }
    if (area === 'bowling') {
      if (has('front_knee')) { o.knee_ffc = Math.max(0, 180 - v.front_knee); o.knee_release = o.knee_ffc + 5; }
      d('knee_ffc', 22); d('knee_release', 27); d('rear_hip', 148); d('side_bend', 34); d('pelvis_tilt', 11);
      o.side_bend = o.side_bend * 0.8;                     // the figure leans a little less than the number, so it stays readable
    }
    if (area === 'batting') {
      if (has('stride')) o.stride_len = v.stride;
      if (has('foot_across')) o.stride_dir = v.foot_across;
      if (has('head_off_line')) o.head_pos = v.head_off_line;
      if (has('bat_across')) o.swing_path = v.bat_across;
      d('stride_len', 72); d('stride_dir', 5); d('head_pos', 6); d('swing_path', 3); d('trigger_size', 14); d('backlift_h', 150); d('backlift_a', 42);
    }
    if (area === 'fielding') { d('plant', 95); d('arm_angle', 53); d('elbow', 158); }
    if (area === 'running') { d('contact_lr', 3); }
    return o;
  }
  function poseAt(area, view, t, v) {
    var keys = actions[area][view](toPose(area, v));
    if (t <= keys[0].t) return fill(keys[0].p);
    for (var i = 0; i < keys.length - 1; i++) {
      var a = keys[i], b = keys[i + 1];
      if (t <= b.t) return mix(fill(a.p), fill(b.p), ease((t - a.t) / (b.t - a.t)));
    }
    return fill(keys[keys.length - 1].p);
  }

  /* ---- How each measure is shown on the figure ---------------------------- *
     type: angle (arc at a joint) · guide (angle to a vertical / horizontal line) ·
     stride (bracket between the feet) · head (offset from the front foot) ·
     inset (top-down view of hip + shoulder lines) · lanes (running contacts) ·
     chip (a number with no geometry, e.g. a speed)                                  */
  var overlays = {
    runup_speed:  { view: 'side', moment: 'runup', type: 'chip' },
    ball_speed:   { view: 'side', moment: 'rel', type: 'chip' },
    rear_hip:     { view: 'side', moment: 'bfc', type: 'angle', at: ['legR', 'hip'], a: 'neck', b: ['legR', 'knee'], hl: ['legR'] },
    hss_bfc:      { view: 'side', moment: 'bfc', type: 'inset', lines: 'sep' },
    counter_rot:  { view: 'side', moment: 'bfc', type: 'inset', lines: 'shoulders' },
    pelvis_rot:   { view: 'side', moment: 'ffc', type: 'inset', lines: 'hips' },
    pelvis_tilt:  { view: 'front', moment: 'ffc', type: 'guide', guide: 'horizontal', line: 'hips' },
    knee_ffc:     { view: 'side', moment: 'ffc', type: 'angle', at: ['legL', 'knee'], a: ['legL', 'hip'], b: ['legL', 'ankle'], hl: ['legL'], bend: true },
    knee_release: { view: 'side', moment: 'rel', type: 'angle', at: ['legL', 'knee'], a: ['legL', 'hip'], b: ['legL', 'ankle'], hl: ['legL'], bend: true },
    knee_collapse:{ view: 'side', moment: 'rel', type: 'angle', at: ['legL', 'knee'], a: ['legL', 'hip'], b: ['legL', 'ankle'], hl: ['legL'], bend: true },
    side_bend:    { view: 'front', moment: 'rel', type: 'guide', guide: 'vertical', line: 'trunk' },
    hss_peak:     { view: 'side', moment: 'peak', t: 0.45, type: 'inset', lines: 'sep' },

    trigger_time: { view: 'side', moment: 'trig', type: 'chip' },
    trigger_size: { view: 'side', moment: 'trig', type: 'chip', hl: ['legL', 'legR'] },
    backlift_h:   { view: 'side', moment: 'back', type: 'chip', hl: ['bat'] },
    backlift_a:   { view: 'side', moment: 'back', type: 'guide', guide: 'vertical', line: 'bat' },
    stride_len:   { view: 'side', moment: 'stride', type: 'stride' },
    stride_dir:   { view: 'front', moment: 'stride', type: 'chip', hl: ['legL'] },
    head_pos:     { view: 'front', moment: 'contact', type: 'head' },
    head_still:   { view: 'front', moment: 'contact', type: 'chip', hl: ['head'] },
    bat_speed:    { view: 'side', moment: 'contact', type: 'chip', hl: ['bat'] },
    swing_path:   { view: 'side', moment: 'contact', type: 'guide', guide: 'vertical', line: 'bat' },
    weight_front: { view: 'side', moment: 'contact', type: 'chip', hl: ['legL'] },
    balance:      { view: 'front', moment: 'contact', type: 'chip', hl: ['head'] },
    hip_shoulder: { view: 'side', moment: 'contact', type: 'inset', lines: 'sep' },

    plant:        { view: 'side', moment: 'plant', type: 'stride' },
    arm_angle:    { view: 'side', moment: 'rel', type: 'guide', guide: 'horizontal', line: 'upperR' },
    elbow:        { view: 'side', moment: 'rel', type: 'angle', at: ['armR', 'elbow'], a: ['armR', 'sh'], b: ['armR', 'wrist'], hl: ['armR'] },
    trunk_rot:    { view: 'side', moment: 'rel', type: 'inset', lines: 'shoulders' },
    throw_speed:  { view: 'side', moment: 'rel', type: 'chip', hl: ['armR'] },

    // the reports' bowling measures
    runup:          { view: 'side', moment: 'runup', type: 'chip' },
    shoulder_twist: { view: 'side', moment: 'bfc', type: 'inset', lines: 'shoulders' },
    front_knee:     { view: 'side', moment: 'ffc', type: 'angle', at: ['legL', 'knee'], a: ['legL', 'hip'], b: ['legL', 'ankle'], hl: ['legL'] },
    pelvis:         { view: 'front', moment: 'ffc', type: 'guide', guide: 'horizontal', line: 'hips' },
    separation:     { view: 'side', moment: 'ffc', type: 'inset', lines: 'sep' },
    pace:           { view: 'side', moment: 'rel', type: 'chip', hl: ['armR'] },
    rel_height:     { view: 'side', moment: 'rel', type: 'chip', hl: ['armR'] },
    rel_width:      { view: 'front', moment: 'rel', type: 'chip', hl: ['armR'] },
    // the reports' batting measures
    stance:         { view: 'front', moment: 'trig', type: 'chip', hl: ['legL', 'legR'] },
    first_move:     { view: 'side', moment: 'trig', type: 'chip', hl: ['legR'] },
    head_still:     { view: 'front', moment: 'trig', type: 'chip', hl: ['head'] },
    stride:         { view: 'side', moment: 'stride', type: 'stride' },
    foot_across:    { view: 'front', moment: 'stride', type: 'chip', hl: ['legL'] },
    head_drift:     { view: 'front', moment: 'contact', type: 'head' },
    head_ahead:     { view: 'side', moment: 'contact', type: 'chip', hl: ['head', 'legL'] },
    weight_fwd:     { view: 'side', moment: 'contact', type: 'chip', hl: ['legL'] },
    head_off_line:  { view: 'front', moment: 'contact', type: 'head' },
    bat_across:     { view: 'side', moment: 'contact', type: 'guide', guide: 'vertical', line: 'bat' },
    balance:        { view: 'front', moment: 'finish', type: 'chip', hl: ['head'] },

    stride_lr:    { view: 'side', moment: 'rdown', type: 'lanes' },
    contact_lr:   { view: 'side', moment: 'rdown', type: 'lanes' },
    landing_lr:   { view: 'side', moment: 'ldown', type: 'lanes' },
    pushoff_lr:   { view: 'side', moment: 'rdown', type: 'lanes' },
    top_speed:    { view: 'side', moment: 'ldown2', type: 'chip' }
  };
  function overlayTime(area, key) {
    var o = overlays[key]; if (!o) return 0;
    if (o.t) return o.t;
    var m = actions[area].moments.filter(function (x) { return x.key === o.moment; })[0];
    return m ? m.t : 0;
  }

  /* ---- Drawing ---------------------------------------------------------------- */
  function get(j, path) { return typeof path === 'string' ? j[path] : j[path[0]][path[1]]; }
  function line(a, b, cls) { return '<line class="' + cls + '" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '"/>'; }
  function poly(pts, cls) { return '<polyline class="' + cls + '" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>'; }
  function circle(c, r, cls) { return '<circle class="' + cls + '" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + r + '"/>'; }
  function arc(c, r, a1, a2, cls) {                      // angles in screen radians
    var d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    var p1 = [c[0] + r * Math.cos(a1), c[1] + r * Math.sin(a1)], p2 = [c[0] + r * Math.cos(a1 + d), c[1] + r * Math.sin(a1 + d)];
    return '<path class="' + cls + '" d="M' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 0 ' + (d > 0 ? 1 : 0) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1) + '"/>';
  }
  function ang(c, p) { return Math.atan2(p[1] - c[1], p[0] - c[0]); }

  function figure(j, cls, hl) {
    hl = hl || [];
    var on = function (part) { return hl.indexOf(part) > -1 ? ' rp-hl' : ''; };
    var s = '';
    // far side first (dimmer), then near side
    s += poly([j.legR.hip, j.legR.knee, j.legR.ankle, j.legR.toe], cls + ' rp-far' + on('legR'));
    s += poly([j.armL.sh, j.armL.elbow, j.armL.wrist], cls + ' rp-far' + on('armL'));
    s += line(j.pelvis, j.neck, cls + on('trunk'));
    if (j.front) s += line(j.legL.hip, j.legR.hip, cls + on('hips')) + line(j.armL.sh, j.armR.sh, cls + on('shoulders'));
    s += line(j.neck, j.head, cls);
    s += poly([j.legL.hip, j.legL.knee, j.legL.ankle, j.legL.toe], cls + on('legL'));
    s += poly([j.armR.sh, j.armR.elbow, j.armR.wrist], cls + on('armR'));
    if (j.bat) s += line(j.bat.hand, j.bat.toe, cls + ' rp-bat' + on('bat'));
    s += circle(j.head, L.headR, cls + ' rp-headc' + on('head'));
    if (cls.indexOf('rp-ghost') < 0) {
      [j.legL.knee, j.legR.knee, j.legL.ankle, j.legR.ankle, j.armL.elbow, j.armR.elbow, j.armL.wrist, j.armR.wrist, j.pelvis, j.neck]
        .forEach(function (p) { s += circle(p, 2.6, 'rp-joint'); });
    }
    return s;
  }

  var NOLABEL = false;                                   // thumbnails: geometry only, numbers go in the caption
  function label(at, text, sub, level) {
    if (NOLABEL) return '';
    var w = Math.max(text.length, (sub || '').length) * 6.4 + 20, h = sub ? 34 : 22;
    var x = Math.min(640 - w - 8, Math.max(8, at[0])), y = Math.max(8, at[1] - h);
    return '<g class="rp-label ' + (level || '') + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')">' +
      '<rect width="' + w.toFixed(0) + '" height="' + h + '" rx="6"/>' +
      '<text x="10" y="15" class="rp-lt">' + text + '</text>' + (sub ? '<text x="10" y="28" class="rp-ls">' + sub + '</text>' : '') + '</g>';
  }

  /* Draw one frame.
     opts: { selected: key, text: '26°', sub: 'normal 14–22°', level: 'outside'|'normal',
             usual: {vals} (ghost of the usual pose), showOverlay: bool }               */
  function draw(svg, area, view, t, vals, opts) {
    opts = opts || {};
    NOLABEL = !!opts.noLabel;
    var o = overlays[opts.selected] || {}, show = opts.showOverlay && o.view === view;
    var j = fk(poseAt(area, view, t, vals), view);
    var s = '<line class="rp-ground" x1="0" y1="' + GROUND + '" x2="640" y2="' + GROUND + '"/>';
    if (area === 'bowling' && view === 'side') s += '<line class="rp-crease" x1="318" y1="' + (GROUND - 4) + '" x2="318" y2="' + (GROUND + 22) + '"/>';
    if (opts.usual) s += figure(fk(poseAt(area, view, t, opts.usual), view), 'rp-bone rp-ghost');
    var hl = show ? (o.hl || (o.line ? [o.line === 'upperR' ? 'armR' : o.line] : [])) : [];
    s += figure(j, 'rp-bone', hl);

    if (area === 'running') s += lanes(t, vals, opts, show);
    if (show) s += overlay(j, o, opts, area);
    svg.innerHTML = s;
  }

  function overlay(j, o, opts, area) {
    var s = '';
    if (o.type === 'angle') {
      var c = get(j, o.at), a = get(j, o.a), b = get(j, o.b);
      s += arc(c, 22, ang(c, a), ang(c, b), 'rp-arc');
      s += label([c[0] + 18, c[1] - 14], opts.text, opts.sub, opts.level);
    } else if (o.type === 'guide') {
      var base, tip;
      if (o.line === 'trunk') { base = j.pelvis; tip = j.neck; }
      else if (o.line === 'bat') { base = j.bat.hand; tip = j.bat.toe; }
      else if (o.line === 'hips') { base = j.legL.hip; tip = j.legR.hip; }
      else { base = j.armR.sh; tip = j.armR.elbow; }
      var len = 70, g = o.guide === 'vertical' ? [base[0], base[1] + (tip[1] < base[1] ? -len : len)] : [base[0] + (tip[0] < base[0] ? -len : len), base[1]];
      if (o.line === 'hips') { base = j.pelvis; g = [base[0] + len, base[1]]; s += line([base[0] - len, base[1]], g, 'rp-guide'); }
      else s += line(base, g, 'rp-guide');
      s += arc(base, 30, ang(base, g), ang(base, o.line === 'hips' ? j.legR.hip : tip), 'rp-arc');
      s += label([base[0] + 24, base[1] - 40], opts.text, opts.sub, opts.level);
    } else if (o.type === 'stride') {
      var f = j.legL.ankle, bk = j.legR.ankle, y = GROUND + 14;
      s += line([bk[0], y], [f[0], y], 'rp-arc') + line([bk[0], y - 5], [bk[0], y + 5], 'rp-arc') + line([f[0], y - 5], [f[0], y + 5], 'rp-arc');
      s += label([Math.max(f[0], bk[0]) + 16, y + 12], opts.text, opts.sub, opts.level);   // right of the feet, clear of the legs
    } else if (o.type === 'head') {
      var foot = j.legL.ankle, hd = j.head;
      s += line([foot[0], GROUND], [foot[0], hd[1] - 30], 'rp-guide');
      s += line([foot[0], hd[1]], [hd[0], hd[1]], 'rp-arc');
      s += label([hd[0] + 16, hd[1] - 20], opts.text, opts.sub, opts.level);
    } else if (o.type === 'inset') {
      s += inset(o.lines, opts);
    } else if (o.type === 'chip') {
      s += label([16, 84], opts.text, opts.sub, opts.level);
    }
    return s;
  }

  /* Top-down dial for rotations: hip line, shoulder line, the angle between */
  function inset(kind, opts) {
    var c = [548, 92], r = 46, v = opts.value || 0;
    var hip = 18, sh = kind === 'hips' ? hip : hip + v;          // degrees from the target line's perpendicular
    if (kind === 'hips') hip = v;
    if (kind === 'shoulders') { hip = 0; sh = v; }
    function l(a, cls) { var d = [Math.cos(rad(a)), Math.sin(rad(a))]; return line(add(c, d, -r + 6), add(c, d, r - 6), cls); }
    var s = '<circle class="rp-dial" cx="' + c[0] + '" cy="' + c[1] + '" r="' + r + '"/>' +
      '<text class="rp-dial-t" x="' + c[0] + '" y="' + (c[1] - r - 6) + '" text-anchor="middle">Top-down</text>' +
      line([c[0], c[1] + r - 4], [c[0], c[1] - r + 4], 'rp-guide');
    s += l(hip, 'rp-dial-hip') + l(sh, 'rp-dial-sh rp-hl');
    s += arc(c, 26, rad(kind === 'hips' ? 0 : hip), rad(kind === 'hips' ? hip : sh), 'rp-arc');
    s += '<text class="rp-dial-k" x="' + (c[0] - r) + '" y="' + (c[1] + r + 14) + '">' + (kind === 'hips' ? 'Hips' : kind === 'shoulders' ? 'Shoulders' : 'Hips · shoulders') + '</text>';
    s += label([c[0] - r - 8 - 120, c[1] - 10], opts.text, opts.sub, opts.level);
    return s;
  }

  /* Running: when each foot is on the ground, as two lanes under the figure */
  function lanes(t, v, opts, show) {
    var c = actions.running.contacts(v), x0 = 60, w = 520, y = 336, s = '';
    ['L', 'R'].forEach(function (side, row) {
      var yy = y + row * 10;
      s += '<text class="rp-lane-k" x="' + (x0 - 14) + '" y="' + (yy + 4) + '">' + side + '</text>';
      s += line([x0, yy], [x0 + w, yy], 'rp-lane');
      c[side].forEach(function (seg) { s += line([x0 + seg[0] * w, yy], [x0 + seg[1] * w, yy], 'rp-lane-on' + (show && side === 'R' ? ' rp-hl' : '')); });
    });
    s += line([x0 + t * w, y - 6], [x0 + t * w, y + 16], 'rp-lane-now');
    if (show) s += label([16, 84], opts.text, opts.sub, opts.level);
    return s;
  }

  /* ---- Let the design-system clip player drive the drawing ------------------- *
     The player only uses the media API (play, pause, currentTime, duration,
     playbackRate + events). We give a real <video> element that API over a
     clock, so the same control bar, scrubber and moment chips work today, and
     real footage can replace this later by simply setting video.src.            */
  function fakeVideo(v, duration, onFrame) {
    var t = 0, paused = true, rate = 1, last = 0, raf = 0;
    function fire(n) { v.dispatchEvent(new Event(n)); }
    function tick(now) {
      if (paused) return;
      t = Math.min(duration, t + (now - last) / 1000 * rate); last = now;
      onFrame(t); fire('timeupdate');
      if (t >= duration) { paused = true; fire('pause'); fire('ended'); return; }
      raf = requestAnimationFrame(tick);
    }
    Object.defineProperties(v, {
      currentTime: { configurable: true, get: function () { return t; }, set: function (x) { t = Math.max(0, Math.min(duration, x)); onFrame(t); fire('timeupdate'); } },
      duration: { configurable: true, get: function () { return duration; } },
      paused: { configurable: true, get: function () { return paused; } },
      ended: { configurable: true, get: function () { return paused && t >= duration; } },
      readyState: { configurable: true, get: function () { return 4; } },
      playbackRate: { configurable: true, get: function () { return rate; }, set: function (r) { rate = r; } },
      play: { configurable: true, value: function () { if (t >= duration) t = 0; paused = false; last = performance.now(); fire('play'); raf = requestAnimationFrame(tick); return Promise.resolve(); } },
      pause: { configurable: true, value: function () { if (paused) return; paused = true; cancelAnimationFrame(raf); fire('pause'); } }
    });
    onFrame(0);
  }

    function viewFor(area, key) { var o = overlays[key]; return o && actions[area].views.indexOf(o.view) > -1 ? o.view : actions[area].views[0]; }
  /* for the 3D body (body3d.js): joint positions of a pose, and which parts the overlay highlights */
  function joints(area, view, t, vals) { return fk(poseAt(area, view, t, vals), view); }
  function highlights(view, opts) {
    var o = overlays[opts.selected] || {}, show = opts.showOverlay && o.view === view;
    return show ? (o.hl || (o.line ? [o.line === 'upperR' ? 'armR' : o.line] : [])) : [];
  }
  window.Skeleton = { actions: actions, overlays: overlays, overlayTime: overlayTime, viewFor: viewFor, draw: draw, fakeVideo: fakeVideo,
                      joints: joints, highlights: highlights, GROUND: GROUND, L: L };
})();
