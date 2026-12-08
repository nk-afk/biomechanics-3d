/* ============================================================================
   Clip thumbnails · NEW COMPONENT (.clip) — propose for the design system
   ----------------------------------------------------------------------------
   One delivery / ball / throw / sprint as a video thumbnail: the skeleton
   frozen at the moment that matters, the measure drawn on it, a circular
   play button, the moment + length, and a caption underneath. Hover plays it.
   With footage, the still becomes the video poster and hover plays the clip.

   BioClip.thumb(o)  → HTML       o: { id, area, vs, i, key, title, meta, badge:{cls,text}, href | button:true }
   BioClip.mount(scope)           draws every unmounted [data-clip] in scope
   BioClip.worst(row)             index of the event furthest outside normal
   BioClip.forFlag(f)             { id, area, vs, i, key, row } for a flag's worst event
   ============================================================================ */
window.BioClip = (function () {
  var B = window.BIO, K = window.Skeleton, U = window.BioUI;
  var cache = {};
  function prof(id, area, vs) {
    var k = id + '|' + area + '|' + (vs || 'pace');
    return cache[k] || (cache[k] = B.profile(B.byId(id), area, vs || 'pace'));
  }
  function rowOf(id, area, vs, key) { return prof(id, area, vs).filter(function (r) { return r.def.key === key; })[0]; }
  function dist(r, v) { return v < r.range[0] ? r.range[0] - v : v > r.range[1] ? v - r.range[1] : 0; }
  function worst(r) {
    var best = 0, score = -1;
    r.events.forEach(function (v, i) {
      var s = dist(r, v) * 1000 + Math.abs(v - r.usual);
      if (s > score) { score = s; best = i; }
    });
    return best;
  }
  function forFlag(f) {
    var vs = f.vs || 'pace', r = rowOf(f.player, f.area, vs, f.key);
    return { id: f.player, area: f.area, vs: vs, i: worst(r), key: f.key, row: r };
  }
  function vals(id, area, vs, i) { var o = {}; prof(id, area, vs).forEach(function (r) { o[r.def.key] = r.events[i]; }); return o; }
  function momentLabel(area, key) {
    var t = K.overlayTime(area, key), cur = K.actions[area].moments[0];
    K.actions[area].moments.forEach(function (m) { if (t >= m.t - 0.02) cur = m; });
    return cur.label;
  }

  function thumb(o) {
    var tag = o.button ? 'button' : o.plain ? 'span' : 'a';           // plain = inside another link (e.g. a player card)
    var attrs = o.button ? ' type="button"' : o.plain ? '' : ' href="' + o.href + '"';
    var dur = MeridianFormat.clock(K.actions[o.area].duration);
    return '<' + tag + ' class="clip' + (o.size ? ' ' + o.size : '') + (o.active ? ' active' : '') + '"' + attrs +
      ' data-clip data-id="' + o.id + '" data-area="' + o.area + '" data-vs="' + (o.vs || 'pace') + '" data-i="' + o.i + '" data-m="' + o.key + '"' +
      (o.label ? ' aria-label="' + o.label + '"' : '') + '>' +
      '<span class="clip-stage"><svg class="rp-svg" viewBox="40 36 560 315" aria-hidden="true"></svg>' +
        '<span class="clip-play" aria-hidden="true"></span>' +
        '<span class="clip-moment">' + momentLabel(o.area, o.key) + '</span><span class="clip-dur">' + dur + '</span></span>' +
      (o.title || o.meta ? '<span class="clip-cap">' +
        '<span class="clip-top"><span class="clip-title">' + (o.title || '') + '</span>' + (o.tag || (o.badge ? '<span class="badge ' + o.badge.cls + '">' + o.badge.text + '</span>' : '')) + '</span>' +
        (o.meta ? '<span class="clip-meta">' + o.meta + '</span>' : '') + '</span>' : '') +
    '</' + tag + '>';
  }

  /* draw the still; play on hover (loops, a bit faster than the replay) */
  var playing = null, raf = 0;
  function still(el) {
    var d = el.dataset, area = d.area, key = d.m;
    K.draw(el.querySelector('svg'), area, K.viewFor(area, key), K.overlayTime(area, key), vals(d.id, area, d.vs, +d.i),
      { selected: key, showOverlay: true, noLabel: true });
  }
  function play(el) {
    stop();
    var d = el.dataset, area = d.area, key = d.m, v = vals(d.id, area, d.vs, +d.i), view = K.viewFor(area, key);
    var svg = el.querySelector('svg'), len = K.actions[area].duration / 2.2 * 1000, t0 = performance.now(), at = K.overlayTime(area, key);
    playing = el; el.classList.add('playing');
    (function frame(now) {
      if (playing !== el) return;
      var t = ((now - t0) % len) / len;
      K.draw(svg, area, view, t, v, { selected: key, showOverlay: Math.abs(t - at) < 0.05, noLabel: true });
      raf = requestAnimationFrame(frame);
    })(t0);
  }
  function stop() { if (!playing) return; cancelAnimationFrame(raf); var el = playing; playing = null; el.classList.remove('playing'); still(el); }

  function mount(scope) {
    [].forEach.call((scope || document).querySelectorAll('[data-clip]:not([data-drawn])'), function (el) {
      el.setAttribute('data-drawn', '');
      still(el);
      el.addEventListener('mouseenter', function () { play(el); });
      el.addEventListener('mouseleave', stop);
      el.addEventListener('focus', function () { play(el); });
      el.addEventListener('blur', stop);
    });
  }

  return { thumb: thumb, mount: mount, worst: worst, forFlag: forFlag, prof: prof, rowOf: rowOf, vals: vals, momentLabel: momentLabel };
})();
