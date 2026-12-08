/* ============================================================================
   Hero replay · the big video on the player page
   ----------------------------------------------------------------------------
   The design-system .clip-player. Two sources:
     · footage  real delivery clips (window.BIO_FOOTAGE, clips/footage.js), bowling only.
                Local only: on the public site the file is absent and this mode never shows.
                The clip stands in for the selected ball; the numbers stay sample data.
     · figure   the skeleton (Skeleton.fakeVideo), any area. The selected measure is drawn
                on the figure at its moment; "Show usual pose" adds the dashed normal.

   var hero = BioReplay.create(hostEl, { pl, area, vs, i, key, onChange, onMoment })
     hero.load({ area, vs, i, key })   switch delivery / area (rebuilds the player when needed)
     hero.select(key)                  show another measure (jumps to its moment)
     hero.go(i)                        another delivery, same measure
     hero.state · hero.rows() · hero.row(key) · hero.levelOf(row) · hero.momentOf(key)
     hero.phases() · hero.clipFor() · hero.momentSec(key) · hero.seekMoment(key)   (kinogram)
   ============================================================================ */
window.BioReplay = (function () {
  var B = window.BIO, K = window.Skeleton, U = window.BioUI;

  function create(host, ctx) {
    var FOOT = window.BIO_FOOTAGE && window.BIO_FOOTAGE.clips && window.BIO_FOOTAGE.clips.length ? window.BIO_FOOTAGE : null;
    var st = { pl: ctx.pl, area: null, vs: ctx.vs || 'pace', i: 0, key: null, view: 'side', ghost: true, t: 0, footage: true };
    var rows = [], byKey = {}, usual = {}, act = null, dur = 0, el = null, video = null, svg = null, hint = null, tag = null, lastMoment = null;
    var built = '', clip = null, foot3d = null;

    host.innerHTML =
      '<div class="replay-bar"><div class="segment rp-views"></div>' +
      '<label class="switch rp-ghost"><input type="checkbox" class="rp-ghost-sw" checked><span class="track"></span>Show usual pose</label></div>' +
      '<div class="rp-slot"></div><p class="rp-note" hidden></p>';
    var seg = host.querySelector('.rp-views'), slot = host.querySelector('.rp-slot'), note = host.querySelector('.rp-note'), ghostSw = host.querySelector('.rp-ghost');
    var VIEW_LABEL = function (v) { return v === 'side' ? 'Side-on' : (st.area === 'bowling' ? 'Behind the bowler' : 'Front-on'); };

    function hasFootage() { return !!FOOT && st.area === 'bowling'; }
    function mode() { return hasFootage() && st.footage ? 'footage' : 'figure'; }
    function n() { return rows.length ? rows[0].events.length : 0; }
    function levelOf(r, i) { return U.outside(r.events[i === undefined ? st.i : i], r.range) ? 'outside' : 'normal'; }
    function vals() { var o = {}; rows.forEach(function (r) { o[r.def.key] = r.events[st.i]; }); return o; }
    function momentAt(t) { var cur = act.moments[0]; act.moments.forEach(function (m) { if (t >= m.t - 0.02) cur = m; }); return cur; }
    function momentOf(key) { return momentAt(K.overlayTime(st.area, key)); }
    /* footage: a moment's time in the clip = release + its offset (only release was read off the frames) */
    function footSec(key) { var o = FOOT.offsets[key]; return Math.max(0.1, Math.min(clip.duration - 0.1, clip.release + (o === undefined ? 0 : o))); }
    function footMomentAt(sec) { var cur = act.moments[0]; act.moments.forEach(function (m) { if (sec >= footSec(m.key) - 0.02) cur = m; }); return cur; }

    function data() {
      rows = B.profile(st.pl, st.area, st.vs); byKey = {}; usual = {};
      rows.forEach(function (r) { byKey[r.def.key] = r; usual[r.def.key] = r.usual; });
      if (!byKey[st.key]) st.key = (rows.filter(function (r) { return r.flag; })[0] || rows.filter(function (r) { return r.def.head; })[0] || rows[0]).def.key;
      st.i = Math.max(0, Math.min(n() - 1, st.i | 0));
    }

    /* Rebuild the player only when what it plays changes: area, source, or (footage) the clip. */
    function ensurePlayer() {
      act = K.actions[st.area];
      var m = mode();
      clip = m === 'footage' ? FOOT.clips[st.i % FOOT.clips.length] : null;
      var want = st.area + '|' + m + '|' + (clip ? clip.id : '');
      if (want !== built || !el) { built = want; buildPlayer(m); }
    }

    function buildPlayer(m) {
      if (video) video.pause();
      dur = m === 'footage' ? clip.duration : act.duration;
      slot.innerHTML = '<div class="clip-player"><div class="cp-stage">' +
        (m === 'footage'
          ? '<video src="' + clip.src + '" poster="' + clip.poster + '" preload="auto" muted playsinline></video>'
          : '<video muted playsinline aria-hidden="true"></video><svg class="rp-svg" viewBox="0 0 640 360" role="img" aria-label="Replay"></svg>') +
        '<span class="rp-tag' + (m === 'footage' ? ' on-video' : '') + '"></span><button class="rp-hint" type="button" hidden></button></div></div>';
      el = slot.firstChild; video = el.querySelector('video'); svg = el.querySelector('svg');
      hint = el.querySelector('.rp-hint'); tag = el.querySelector('.rp-tag');
      el.setAttribute('data-moments', act.moments.map(function (mo) {
        return (m === 'footage' ? footSec(mo.key) : mo.t * dur).toFixed(2) + ':' + mo.label;
      }).join(','));
      hint.addEventListener('click', seekToKey);
      if (foot3d) { foot3d.destroy(); foot3d = null; }
      if (m === 'footage') {
        // the 3D body reconstructed from this clip, in sync with the video (local only; absent on the public site)
        if (window.BioFoot3D && window.Body3D) foot3d = BioFoot3D.attach(el.querySelector('.cp-stage'), video, clip, { hl: function () {
          var ov = K.overlays[st.key] || {}; return ov.hl || (ov.line === 'trunk' ? ['trunk'] : []);
        } });
        video.addEventListener('timeupdate', footFrame);
        video.addEventListener('seeked', footFrame);
        video.addEventListener('error', function () {       // clips missing (e.g. the public site): fall back to the figure
          FOOT = null; built = ''; ensurePlayer(); renderViews(); changed(); seekToKey();
        }, { once: true });
      } else {
        K.fakeVideo(video, dur, frame);
      }
      MeridianClipPlayer.init(el);
      el.addEventListener('moment', function () { video.pause(); });
    }

    function frame(sec) {
      st.t = sec / dur;
      var r = byKey[st.key], d = r.def, v = r.events[st.i], at = K.overlayTime(st.area, st.key);
      var near = Math.abs(st.t - at) < 0.035;
      K.draw(svg, st.area, st.view, st.t, vals(), {
        selected: st.key, showOverlay: near, value: v, level: levelOf(r),
        text: d.label + ' ' + U.val(v, d.unit, d.dp),
        sub: 'camp range ' + U.rangeText(r.range, d.unit, d.dp) + ' · ' + U.signed(Math.round((v - r.usual) * 10) / 10, d.unit, d.dp) + ' vs usual',
        usual: st.ghost ? usual : null
      });
      showHint(near);
      announce(momentAt(st.t));
    }
    function footFrame() {
      if (!clip || (this && this.tagName === 'VIDEO' && this !== video)) return;   // a late event from a replaced video
      var sec = video.currentTime, m = momentOf(st.key);
      showHint(Math.abs(sec - footSec(m.key)) < 0.08);
      announce(footMomentAt(sec));
    }
    function showHint(near) {
      var d = byKey[st.key].def, m = momentOf(st.key);
      hint.hidden = near;
      hint.innerHTML = '<i class="ph ph-crosshair"></i>Go to ' + m.label.toLowerCase() + ' to see ' + d.label.toLowerCase();
    }
    function announce(cur) { if (cur.key !== lastMoment) { lastMoment = cur.key; if (ctx.onMoment) ctx.onMoment(cur); } }
    function redraw() { if (!video) return; if (mode() === 'footage') footFrame(); else frame(video.currentTime); }
    function seekToKey() {
      video.pause();
      video.currentTime = mode() === 'footage' ? footSec(momentOf(st.key).key) : K.overlayTime(st.area, st.key) * dur;
      if (mode() === 'footage') footFrame();
    }

    function renderViews() {
      var foot = mode() === 'footage';
      var opts = (hasFootage() ? [{ v: 'footage', label: 'Real footage', on: foot }] : [])
        .concat(act.views.map(function (v) { return { v: v, label: '3D · ' + VIEW_LABEL(v), on: !foot && v === st.view }; }));
      seg.hidden = opts.length < 2;
      seg.innerHTML = opts.map(function (o) {
        return '<button class="tab' + (o.on ? ' active' : '') + '" type="button" data-view="' + o.v + '">' + o.label + '</button>';
      }).join('');
      ghostSw.style.display = foot ? 'none' : '';
      tag.textContent = foot ? 'Real footage · ' + FOOT.view.toLowerCase() : VIEW_LABEL(st.view) + ' · slow motion';
      note.hidden = !foot;
      if (foot) note.innerHTML = '<i class="ph ph-video-camera"></i><span>Real footage from a ' + FOOT.kind.toLowerCase() + ' on ' + MeridianFormat.date(FOOT.recorded) +
        ' (' + FOOT.bowler.toLowerCase() + ', over ' + clip.over + ' · ball ' + clip.ball + '), standing in for this ball. The numbers are still sample data until ' +
        st.pl.name + '’s own sessions are filmed. Only release is marked from the frames; the other moments are estimated. ' +
        (window.BIO_POSES ? 'The 3D body on the right is reconstructed from the clip, frame by frame (MediaPipe, one camera, in testing).' : '') + '</span>';
    }
    function useViewFor(key) { st.view = K.viewFor(st.area, key); }
    function changed() { lastMoment = null; if (ctx.onChange) ctx.onChange(st); }
    function show() { ensurePlayer(); renderViews(); changed(); seekToKey(); }

    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]'); if (!b) return;
      if (b.dataset.view === 'footage') st.footage = true; else { st.footage = false; st.view = b.dataset.view; }
      var was = built; ensurePlayer(); renderViews();
      if (built !== was) { changed(); seekToKey(); } else redraw();     // a new source has its own moment times
    });
    host.querySelector('.rp-ghost-sw').addEventListener('change', function (e) { st.ghost = e.target.checked; redraw(); });

    var api = {
      state: st,
      rows: function () { return rows; },
      row: function (key) { return byKey[key || st.key]; },
      count: n, levelOf: levelOf, momentOf: momentOf,
      load: function (o) {
        if (o.area) st.area = o.area;
        if (o.vs) st.vs = o.vs;
        if (o.key) st.key = o.key;
        if (o.i !== undefined && o.i !== null) st.i = +o.i;
        data();
        useViewFor(st.key);                      // pick the view first: the new area may not have the old one
        show();
      },
      select: function (key) { st.key = key; useViewFor(key); show(); if (foot3d) foot3d.redraw(); },
      go: function (i) { st.i = Math.max(0, Math.min(n() - 1, i)); show(); },
      pause: function () { if (video) video.pause(); },
      /* for the kinogram */
      phases: function () { return act.moments; },
      clipFor: function () { return hasFootage() ? FOOT.clips[st.i % FOOT.clips.length] : null; },
      momentSec: function (key) {
        var m = act.moments.filter(function (x) { return x.key === key; })[0];
        return mode() === 'footage' ? footSec(key) : m.t * dur;
      },
      seekMoment: function (key) { video.pause(); video.currentTime = api.momentSec(key); redraw(); }
    };
    api.load({ area: ctx.area, vs: ctx.vs, i: ctx.i, key: ctx.key });
    return api;
  }
  return { create: create };
})();
