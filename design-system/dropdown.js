/* ============================================================================
   MERIDIAN DESIGN SYSTEM · DROPDOWN
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/dropdown.js"></script>

   1) SELECT — pick one option; the trigger shows the choice.
     <div class="dropdown" data-dropdown data-value="all" data-name="programme">
       <button class="dd-btn wide" type="button"><span class="dd-value"></span><i class="ph ph-caret-down dd-caret"></i></button>
       <div class="dd-menu">
         <button class="dd-opt" data-value="all">All programmes</button>
         <button class="dd-opt" data-value="push">Upper push</button>
       </div>
     </div>
     el.addEventListener('change', e => e.detail.value)   // "push"
     el.dropdown.value = 'all'                            // set from code

   2) ACTION MENU — a list of actions; nothing stays selected.
     <div class="dropdown" data-dropdown="menu" data-align="right">
       <button class="icon-btn" type="button" aria-label="More"><i class="ph ph-dots-three"></i></button>
       <div class="dd-menu">
         <button class="dd-opt" data-action="edit"><i class="ph ph-pencil-simple"></i>Edit</button>
         <div class="dd-sep"></div>
         <button class="dd-opt danger" data-action="delete"><i class="ph ph-trash"></i>Delete</button>
       </div>
     </div>
     el.addEventListener('select', e => e.detail.action)  // "delete"

   Options: data-value (initial), data-name (hidden form input), data-align="right",
   add class .up on .dd-menu to open upwards. The first child button/element that is
   not .dd-menu is the trigger. Keyboard: ↑/↓ move, Enter picks, Esc closes.
   Elements added later: MeridianDropdown.init(el).
   ============================================================================ */
(function () {
  var openOne = null;

  function init(root) {
    if (!root || root.dropdown) return root && root.dropdown;
    var isMenu = root.dataset.dropdown === 'menu';
    var menu = root.querySelector('.dd-menu');
    var trigger = [].filter.call(root.children, function (c) { return c !== menu && c.tagName !== 'INPUT'; })[0];
    var valueEl = root.querySelector('.dd-value');
    var hidden = null, value = root.dataset.value || null;
    if (!menu || !trigger) return null;
    menu.hidden = true;
    menu.setAttribute('role', isMenu ? 'menu' : 'listbox');
    trigger.setAttribute('aria-haspopup', isMenu ? 'menu' : 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (root.dataset.name) {
      hidden = document.createElement('input'); hidden.type = 'hidden'; hidden.name = root.dataset.name; root.appendChild(hidden);
    }
    function opts() { return [].slice.call(menu.querySelectorAll('.dd-opt:not([disabled])')); }
    opts().forEach(function (o) {
      o.setAttribute('role', isMenu ? 'menuitem' : 'option'); o.tabIndex = -1;
      if (o.tagName === 'BUTTON' && !o.hasAttribute('type')) o.type = 'button';   // never submit a surrounding form
    });

    function labelOf(o) {
      var c = o.cloneNode(true); [].forEach.call(c.querySelectorAll('.dd-sub,i'), function (n) { n.remove(); });
      return c.textContent.trim();
    }
    function paint() {
      if (isMenu) return;
      var cur = null;
      opts().forEach(function (o) {
        var on = o.dataset.value === value; o.classList.toggle('on', on); o.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) cur = o;
      });
      if (!cur && opts()[0]) { cur = opts()[0]; value = cur.dataset.value; cur.classList.add('on'); }
      if (valueEl && cur) valueEl.textContent = labelOf(cur);
      if (hidden) hidden.value = value || '';
    }
    function open() {
      if (openOne && openOne !== api) openOne.close();
      menu.hidden = false; root.classList.add('open'); trigger.setAttribute('aria-expanded', 'true'); openOne = api;
      var focus = menu.querySelector('.dd-opt.on') || opts()[0]; if (focus) focus.focus({ preventScroll: true });
    }
    function close(focusTrigger) {
      if (menu.hidden) return;
      menu.hidden = true; root.classList.remove('open'); trigger.setAttribute('aria-expanded', 'false');
      if (openOne === api) openOne = null;
      if (focusTrigger) trigger.focus();
    }
    function pick(o) {
      if (isMenu) {
        close(true);
        root.dispatchEvent(new CustomEvent('select', { bubbles: true, detail: { action: o.dataset.action || o.dataset.value || labelOf(o), label: labelOf(o) } }));
        return;
      }
      var changed = o.dataset.value !== value;
      value = o.dataset.value; paint(); close(true);
      if (changed) root.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: value, label: labelOf(o) } }));
    }

    trigger.addEventListener('click', function () { menu.hidden ? open() : close(); });
    trigger.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && menu.hidden) { e.preventDefault(); open(); } });
    menu.addEventListener('click', function (e) { var o = e.target.closest('.dd-opt'); if (o && !o.disabled) pick(o); });
    menu.addEventListener('keydown', function (e) {
      var list = opts(), i = list.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); (list[i + 1] || list[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (list[i - 1] || list[list.length - 1]).focus(); }
      else if (e.key === 'Tab') { close(); }
    });
    document.addEventListener('click', function (e) { if (!root.contains(e.target)) close(); });

    var api = {
      get value() { return value; },
      set value(v) { value = v; paint(); },
      open: open, close: close
    };
    root.dropdown = api;
    paint();
    return api;
  }

  function initAll(scope) { [].forEach.call((scope || document).querySelectorAll('[data-dropdown]'), init); }
  window.MeridianDropdown = { init: init, initAll: initAll };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); });
  else initAll();
})();
