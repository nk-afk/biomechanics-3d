/* ============================================================================
   MERIDIAN DESIGN SYSTEM · CLIP PLAYER
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/clip-player.js"></script>

     <div class="clip-player" data-clip-player data-moments="3.2:Rep 1,7.9:Rep 2,12.4:Rep 3">
       <div class="cp-stage">
         <video src="clips/…mp4" preload="metadata" playsinline></video>
         <button class="cp-big" type="button" aria-label="Play"></button>
       </div>
     </div>

   The control bar (play · time · scrubber with moment markers · speed · full screen)
   and the moment chips are added for you. data-moments = "seconds:Label" pairs.
   Keys while the player has focus: Space play/pause · ← → 5 s · , . previous/next moment.
   Events on the .clip-player: 'moment' (detail {time,label}) when a moment is jumped to.
   JS: MeridianClipPlayer.init(el) for players added later.
   ============================================================================ */
(function () {
  var SPEEDS = [1, 1.5, 2, 0.5];
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  // same as MeridianFormat.clock: "00:28", "12:05", "1:05:12"
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? h + ':' + p2(m) + ':' + p2(s) : p2(m) + ':' + p2(s); }
  function parseMoments(str) {
    return (str || '').split(',').map(function (p) { var i = p.indexOf(':'); return i < 0 ? null : { time: parseFloat(p.slice(0, i)), label: p.slice(i + 1).trim() }; })
      .filter(function (m) { return m && !isNaN(m.time); });
  }
  function init(el) {
    if (el.__cp) return; el.__cp = true;
    var v = el.querySelector('video'); if (!v) return;
    var stage = el.querySelector('.cp-stage') || el;
    var big = el.querySelector('.cp-big');
    if (!big) { big = document.createElement('button'); big.className = 'cp-big'; big.type = 'button'; big.setAttribute('aria-label', 'Play'); stage.appendChild(big); }
    var moments = parseMoments(el.getAttribute('data-moments'));
    el.tabIndex = el.tabIndex >= 0 ? el.tabIndex : 0;

    var bar = document.createElement('div'); bar.className = 'cp-bar';
    bar.innerHTML =
      '<button class="cp-btn cp-play" type="button" aria-label="Play"></button>' +
      '<span class="cp-time">00:00 / 00:00</span>' +
      '<div class="cp-track" role="slider" aria-label="Seek" tabindex="-1"><div class="cp-rail"><div class="cp-fill"></div></div><div class="cp-knob"></div></div>' +
      '<button class="cp-btn cp-speed" type="button" aria-label="Playback speed">1×</button>' +
      '<button class="cp-btn cp-full" type="button" aria-label="Full screen"><i class="ph ph-corners-out"></i></button>';
    stage.after(bar);
    var chips = null;
    if (moments.length) {
      chips = document.createElement('div'); chips.className = 'cp-moments';
      chips.innerHTML = moments.map(function (m, i) { return '<button class="chip-btn" type="button" data-i="' + i + '">' + m.label + ' <span class="t">' + fmt(m.time) + '</span></button>'; }).join('');
      bar.after(chips);
    }
    var play = bar.querySelector('.cp-play'), time = bar.querySelector('.cp-time'), track = bar.querySelector('.cp-track'),
        rail = bar.querySelector('.cp-rail'), fill = bar.querySelector('.cp-fill'), knob = bar.querySelector('.cp-knob'),
        speed = bar.querySelector('.cp-speed'), full = bar.querySelector('.cp-full');

    function toggle() { if (v.paused || v.ended) v.play(); else v.pause(); }
    function sync() {
      var d = v.duration || 0, p = d ? v.currentTime / d : 0;
      fill.style.width = (p * 100) + '%'; knob.style.left = (p * 100) + '%';
      time.textContent = fmt(v.currentTime) + ' / ' + fmt(d);
      track.setAttribute('aria-valuenow', Math.round(v.currentTime));
      if (chips) {
        var cur = -1; moments.forEach(function (m, i) { if (v.currentTime >= m.time - 0.05) cur = i; });
        chips.querySelectorAll('.chip-btn').forEach(function (c, i) { c.classList.toggle('on', i === cur); });
      }
    }
    function drawMarks() {
      track.querySelectorAll('.cp-mark').forEach(function (m) { m.remove(); });
      if (!v.duration) return;
      moments.forEach(function (m) {
        var i = document.createElement('i'); i.className = 'cp-mark'; i.style.left = (m.time / v.duration * 100) + '%';
        i.setAttribute('data-tip', m.label + ' · ' + fmt(m.time)); track.appendChild(i);
      });
      track.setAttribute('aria-valuemax', Math.round(v.duration));
    }
    function seekTo(t) { v.currentTime = Math.max(0, Math.min(v.duration || 0, t)); sync(); }
    function jump(i) { var m = moments[i]; if (!m) return; seekTo(m.time); el.dispatchEvent(new CustomEvent('moment', { detail: m })); }
    function seekFromX(x) { var r = rail.getBoundingClientRect(); seekTo(((x - r.left) / r.width) * (v.duration || 0)); }

    big.addEventListener('click', toggle);
    play.addEventListener('click', toggle);
    v.addEventListener('click', toggle);
    v.addEventListener('play', function () { el.classList.add('playing'); play.setAttribute('aria-label', 'Pause'); });
    v.addEventListener('pause', function () { el.classList.remove('playing'); play.setAttribute('aria-label', 'Play'); });
    v.addEventListener('ended', function () { el.classList.remove('playing'); });
    v.addEventListener('timeupdate', sync);
    v.addEventListener('loadedmetadata', function () { drawMarks(); sync(); });
    if (v.readyState >= 1) { drawMarks(); sync(); }

    track.addEventListener('pointerdown', function (e) {
      el.classList.add('scrubbing'); track.setPointerCapture(e.pointerId); seekFromX(e.clientX);
      function mv(ev) { seekFromX(ev.clientX); }
      function up() { el.classList.remove('scrubbing'); track.removeEventListener('pointermove', mv); track.removeEventListener('pointerup', up); }
      track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up);
    });
    speed.addEventListener('click', function () {
      var i = (SPEEDS.indexOf(v.playbackRate) + 1) % SPEEDS.length; v.playbackRate = SPEEDS[i]; speed.textContent = SPEEDS[i] + '×';
    });
    full.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen();
    });
    if (chips) chips.addEventListener('click', function (e) { var c = e.target.closest('.chip-btn'); if (c) jump(+c.getAttribute('data-i')); });
    el.addEventListener('keydown', function (e) {
      if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(v.currentTime + 5); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(v.currentTime - 5); }
      else if (e.key === '.' || e.key === ',') {
        var t = v.currentTime, idx = -1;
        if (e.key === '.') { for (var i = 0; i < moments.length; i++) if (moments[i].time > t + 0.1) { idx = i; break; } }
        else { for (var j = moments.length - 1; j >= 0; j--) if (moments[j].time < t - 0.5) { idx = j; break; } }
        if (idx >= 0) jump(idx);
      }
    });
  }
  function initAll(root) { (root || document).querySelectorAll('[data-clip-player]').forEach(init); }
  window.MeridianClipPlayer = { init: function (el) { el ? init(el) : initAll(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); }); else initAll();
})();
