/* ============================================================================
   MERIDIAN DESIGN SYSTEM · OVERLAYS  (dialog · drawer · tooltip · popover)
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/overlay.js"></script>

   DIALOG / DRAWER — native <dialog>, so focus is trapped and Esc closes it.
     <button class="btn" data-open="myDialog">Open</button>
     <dialog class="dialog" id="myDialog"> … <button data-close>Cancel</button> … </dialog>
     <dialog class="drawer" id="myDrawer"> … </dialog>
   - any [data-open="id"] opens that dialog/drawer; any [data-close] inside closes it
   - clicking the dimmed backdrop closes it (add data-static to the dialog to prevent)
   - a [data-close="confirm"] button closes with returnValue "confirm"
   JS:  MeridianDialog.open('id') · MeridianDialog.close('id')
        MeridianDialog.confirm({ title, message, confirmLabel, cancelLabel, danger, icon })
          → Promise<boolean>   (use for "Delete session?" style questions)

   TOOLTIP — add data-tip="Short text" to any element (data-tip-pos="bottom" to force
   below). Shows on hover and keyboard focus. Plain text only; keep it to one line.

   POPOVER — a small floating panel with real content:
     <div class="popover-wrap">
       <button class="btn" data-popover>Filters</button>
       <div class="popover"> … </div>
     </div>
   Click the trigger to toggle; outside click or Esc closes; [data-close] inside closes.
   ============================================================================ */
(function () {
  /* ---------------- dialog + drawer ---------------- */
  function get(id) { return typeof id === 'string' ? document.getElementById(id) : id; }
  function open(id) { var d = get(id); if (d && !d.open) d.showModal(); return d; }
  function close(id, value) { var d = get(id); if (d && d.open) d.close(value || ''); }

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-open]');
    if (opener) { e.preventDefault(); open(opener.getAttribute('data-open')); return; }
    var closer = e.target.closest('dialog [data-close]');
    if (closer) { e.preventDefault(); close(closer.closest('dialog'), closer.getAttribute('data-close')); return; }
    // backdrop click: the click target is the <dialog> element itself, outside its box
    var d = e.target;
    if (d.tagName === 'DIALOG' && d.open && !d.hasAttribute('data-static') &&
        (d.classList.contains('dialog') || d.classList.contains('drawer'))) {
      var r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(d);
    }
  });
  // pause any playing video when its dialog closes
  document.addEventListener('close', function (e) {
    if (e.target.tagName === 'DIALOG') e.target.querySelectorAll('video').forEach(function (v) { v.pause(); });
  }, true);

  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : t; return d.innerHTML; }
  function confirmDialog(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var d = document.createElement('dialog');
      d.className = 'dialog sm';
      d.innerHTML =
        '<div class="dlg-head">' +
          (o.icon || o.danger ? '<span class="dlg-icon' + (o.danger ? ' danger' : '') + '"><i class="ph ' + (o.icon || 'ph-warning') + '"></i></span>' : '') +
          '<h2 class="dlg-title">' + esc(o.title || 'Are you sure?') + '</h2></div>' +
        (o.message ? '<div class="dlg-body">' + esc(o.message) + '</div>' : '<div class="dlg-body"></div>') +
        '<div class="dlg-foot"><button class="btn" data-close="cancel">' + esc(o.cancelLabel || 'Cancel') + '</button>' +
          '<button class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-close="confirm">' + esc(o.confirmLabel || 'Confirm') + '</button></div>';
      document.body.appendChild(d);
      d.addEventListener('close', function () { resolve(d.returnValue === 'confirm'); setTimeout(function () { d.remove(); }, 0); });
      d.showModal();
      var c = d.querySelector('[data-close="cancel"]'); if (c) c.focus();   // safe default
    });
  }
  window.MeridianDialog = { open: open, close: close, confirm: confirmDialog };

  /* ---------------- tooltip ---------------- */
  var tip = null, tipFor = null;
  function showTip(el) {
    var text = el.getAttribute('data-tip'); if (!text) return;
    if (!tip) { tip = document.createElement('div'); tip.className = 'tooltip'; tip.setAttribute('role', 'tooltip'); tip.id = 'ds-tooltip'; document.body.appendChild(tip); }
    tip.textContent = text; tipFor = el; el.setAttribute('aria-describedby', 'ds-tooltip');
    tip.style.left = '0px'; tip.style.top = '0px'; tip.classList.remove('show');
    var r = el.getBoundingClientRect(), t = tip.getBoundingClientRect(), gap = 8;
    var below = el.getAttribute('data-tip-pos') === 'bottom' || r.top - t.height - gap < 4;
    var x = Math.max(8, Math.min(window.innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2));
    var y = below ? r.bottom + gap : r.top - t.height - gap;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    requestAnimationFrame(function () { tip && tip.classList.add('show'); });
  }
  function hideTip() { if (tip) tip.classList.remove('show'); if (tipFor) tipFor.removeAttribute('aria-describedby'); tipFor = null; }
  document.addEventListener('mouseover', function (e) { var el = e.target.closest('[data-tip]'); if (el && el !== tipFor) showTip(el); else if (!el && tipFor) hideTip(); });
  document.addEventListener('focusin', function (e) { var el = e.target.closest('[data-tip]'); if (el) showTip(el); });
  document.addEventListener('focusout', hideTip);
  window.addEventListener('scroll', hideTip, true);

  /* ---------------- popover ---------------- */
  function closeAllPops(except) {
    document.querySelectorAll('.popover-wrap.open').forEach(function (w) {
      if (w !== except) { w.classList.remove('open'); var b = w.querySelector('[data-popover]'); if (b) b.setAttribute('aria-expanded', 'false'); }
    });
  }
  document.addEventListener('click', function (e) {
    var trig = e.target.closest('[data-popover]');
    if (trig) {
      var w = trig.closest('.popover-wrap'); var on = !w.classList.contains('open');
      closeAllPops(w); w.classList.toggle('open', on); trig.setAttribute('aria-expanded', on ? 'true' : 'false');
      return;
    }
    var inPop = e.target.closest('.popover');
    if (inPop && e.target.closest('[data-close]')) { closeAllPops(); return; }
    if (!inPop) closeAllPops();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAllPops(); hideTip(); } });
})();
