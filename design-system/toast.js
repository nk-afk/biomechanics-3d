/* ============================================================================
   MERIDIAN DESIGN SYSTEM · TOAST
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/toast.js"></script>
   Then call it from anywhere — no markup needed:

     MeridianToast.show('Session saved');
     MeridianToast.show('Session saved', { type: 'success', action: { label: 'Undo', onClick: undoSave } });
     MeridianToast.show("Couldn't upload clip", { type: 'error', action: { label: 'Retry', onClick: retry } });
     MeridianToast.show('Video is still processing', { type: 'info', duration: 5000 });

   Options:
     type      'success' | 'error' | 'info'  (adds a coloured icon; omit for plain text)
     action    { label, onClick }            one short action, e.g. Undo / Retry / View
     duration  ms before it hides (default 3200; 0 = stays until closed)
     close     true to show an × button (default: true when there is no auto-hide)
   Returns { dismiss() }. Toasts stack bottom-centre, pause while hovered, and are
   announced to screen readers. Keep the message short — one line, no full stops.
   ============================================================================ */
(function () {
  var ICONS = { success: 'ph-check-circle', error: 'ph-warning-circle', info: 'ph-info' };
  var stack = null;

  function ensureStack() {
    if (stack && document.body.contains(stack)) return stack;
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    stack.setAttribute('aria-atomic', 'false');
    document.body.appendChild(stack);
    return stack;
  }

  function show(message, opts) {
    opts = opts || {};
    var duration = opts.duration == null ? 3200 : opts.duration;
    var showClose = opts.close == null ? duration === 0 : opts.close;
    var el = document.createElement('div');
    el.className = 'toast' + (opts.type ? ' ' + opts.type : '');
    el.setAttribute('role', opts.type === 'error' ? 'alert' : 'status');

    if (opts.type && ICONS[opts.type]) {
      var ic = document.createElement('i'); ic.className = 'ph ' + ICONS[opts.type] + ' t-ic'; el.appendChild(ic);
    }
    var msg = document.createElement('span'); msg.className = 't-msg'; msg.textContent = message; el.appendChild(msg);
    if (opts.action && opts.action.label) {
      var act = document.createElement('button'); act.type = 'button'; act.className = 't-act'; act.textContent = opts.action.label;
      act.addEventListener('click', function () { try { opts.action.onClick && opts.action.onClick(); } finally { dismiss(); } });
      el.appendChild(act);
    }
    if (showClose) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 't-close'; x.setAttribute('aria-label', 'Dismiss');
      x.innerHTML = '<i class="ph ph-x"></i>'; x.addEventListener('click', function () { dismiss(); }); el.appendChild(x);
    }

    ensureStack().appendChild(el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('show'); }); });

    var timer = null, gone = false;
    function arm() { if (duration > 0) timer = setTimeout(dismiss, duration); }
    function dismiss() {
      if (gone) return; gone = true; clearTimeout(timer);
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 250);
    }
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', function () { if (!gone) arm(); });
    arm();
    return { dismiss: dismiss, el: el };
  }

  window.MeridianToast = { show: show };
})();
