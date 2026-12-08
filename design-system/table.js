/* ============================================================================
   MERIDIAN DESIGN SYSTEM · TABLE SORTING
   ----------------------------------------------------------------------------
   Include once:  <script src="design-system/table.js"></script>
   Add data-sortable to a .dtable and class="sortable" to the headers that sort:

     <table class="dtable" data-sortable>
       <thead><tr><th class="sortable">Player</th><th class="sortable num">Load</th></tr></thead>

   Click a header: ascending → descending. Numbers sort as numbers (units like
   "62 m/min" or "8.5%" are fine). To sort by something other than the visible text,
   put data-sort="value" on the <td> (ISO dates "2026-11-03" sort as dates).
   Fires a 'sort' event: e.detail = {column, dir}. Re-rendered the rows (filtering)?
   call MeridianTable.resort(table) to keep the current sort.
   ============================================================================ */
(function () {
  var ICON = { none: 'ph-caret-up-down', asc: 'ph-caret-up', desc: 'ph-caret-down' };
  function key(td) {
    var raw = td && (td.getAttribute('data-sort') != null ? td.getAttribute('data-sort') : td.textContent.trim());
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) { var t = Date.parse(raw); if (!isNaN(t)) return t; }   // ISO dates
    var n = parseFloat(String(raw).replace(/[^0-9.\-]/g, ''));
    return /\d/.test(raw) && !isNaN(n) && /^[\s\-+]?[\d.,]/.test(raw) ? n : String(raw).toLowerCase();
  }
  function setIcon(th, dir) {
    var i = th.querySelector('.sort-ic');
    if (!i) { i = document.createElement('i'); th.appendChild(i); }
    i.className = 'ph ' + ICON[dir || 'none'] + ' sort-ic';
    th.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none');
  }
  function init(table) {
    if (table.__dsSort) return; table.__dsSort = true;
    var ths = table.querySelectorAll('thead th.sortable');
    ths.forEach(function (th) {
      th.tabIndex = 0; setIcon(th, th.classList.contains('sorted') ? (th.dataset.dir || 'asc') : null);
      function go() {
        var dir = th.classList.contains('sorted') && th.dataset.dir === 'asc' ? 'desc' : 'asc';
        apply(dir);
      }
      function apply(dir) {
        ths.forEach(function (o) { if (o !== th) { o.classList.remove('sorted'); delete o.dataset.dir; setIcon(o, null); } });
        th.classList.add('sorted'); th.dataset.dir = dir; setIcon(th, dir);
        var col = Array.prototype.indexOf.call(th.parentNode.children, th);
        var body = table.tBodies[0], rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (a, b) {
          var x = key(a.cells[col]), y = key(b.cells[col]);
          var r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
          return dir === 'asc' ? r : -r;
        });
        rows.forEach(function (r) { body.appendChild(r); });
        table.dispatchEvent(new CustomEvent('sort', { detail: { column: th.textContent.trim(), dir: dir } }));
      }
      th.__dsApply = apply;
      th.addEventListener('click', go);
      th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }
  function initAll(root) { (root || document).querySelectorAll('table.dtable[data-sortable]').forEach(init); }
  // re-apply the current sort after you re-render the rows (e.g. after filtering)
  function resort(table) {
    var th = table && table.querySelector('thead th.sorted');
    if (th && th.__dsApply) th.__dsApply(th.dataset.dir || 'asc');
  }
  window.MeridianTable = { init: initAll, resort: resort };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); }); else initAll();
})();
