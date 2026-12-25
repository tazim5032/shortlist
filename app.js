// Shortlist: a private, browser-only job application tracker.
(function () {
  'use strict';
  var KEY = 'shortlist.v1';
  var STATUSES = [
    { id: 'wishlist', label: 'To apply', color: 'var(--s-wish)' },
    { id: 'applied', label: 'Applied', color: 'var(--s-applied)' },
    { id: 'interview', label: 'Interview', color: 'var(--s-interview)' },
    { id: 'offer', label: 'Offer', color: 'var(--s-offer)' },
    { id: 'rejected', label: 'Rejected', color: 'var(--s-rejected)' },
    { id: 'skipped', label: 'Skipped', color: 'var(--s-skipped)' }
  ];
  var FIELDS = ['company', 'role', 'location', 'source', 'link', 'applied', 'status', 'salary', 'followUp', 'notes', 'eventType', 'eventDate', 'eventTime', 'eventPlace'];
  var byId = {}; STATUSES.forEach(function (s) { byId[s.id] = s; });

  // First-run sample data: made-up examples. Delete them, or use Import to load your own export.
  var SEED = [
    { company: 'Example Labs', role: 'Product Manager', location: 'Remote', source: 'LinkedIn Easy Apply',
      link: 'https://example.com/jobs/1', applied: '2026-12-20', status: 'applied',
      notes: 'Sample entry. Click Edit to change it, or Delete to remove it.' },
    { company: 'Acme Cloud', role: 'Software Engineer', location: 'Dhaka · Hybrid', source: 'Company careers site',
      link: 'https://example.com/jobs/2', applied: '2026-12-18', status: 'interview', salary: '৳80k–100k / month',
      notes: 'Sample entry with an interview scheduled.', eventType: 'Interview', eventDate: '2027-01-05', eventTime: '11:00', eventPlace: 'Google Meet' },
    { company: 'Northwind AI', role: 'AI Evaluator', location: 'Remote · Contract', source: 'Referral',
      link: 'https://example.com/jobs/3', applied: '', status: 'wishlist',
      notes: 'Sample entry you have not applied to yet.' }
  ];

  var $ = function (s) { return document.querySelector(s); };
  var state = { items: load(), filter: 'all', q: '', view: (function(){ try { return localStorage.getItem('shortlist.view') || 'list'; } catch (e) { return 'list'; } })() };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todayISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) {}
    var seeded = SEED.map(function (x) {
      return Object.assign({ id: uid(), history: [{ status: x.status, date: x.applied || '2026-12-24' }] }, x);
    });
    save(seeded); return seeded;
  }
  function save(items) { try { localStorage.setItem(KEY, JSON.stringify(items || state.items)); } catch (e) {} }
  function fmt(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function daysAgo(iso) { if (!iso) return ''; var n = Math.round((new Date(todayISO()) - new Date(iso)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; }

  function renderStats() {
    var c = count();
    var cells = [['Total', c.all, 'var(--ink)'], ['Applied', c.applied, byId.applied.color], ['Interview', c.interview, byId.interview.color], ['Offer', c.offer, byId.offer.color], ['Rejected', c.rejected, byId.rejected.color]];
    $('#stats').innerHTML = cells.map(function (x) {
      return '<div class="stat"><b>' + x[1] + '</b><span><i class="dot" style="color:' + x[2] + '"></i>' + x[0] + '</span></div>';
    }).join('');
  }
  function count() {
    var c = { all: state.items.length }; STATUSES.forEach(function (s) { c[s.id] = 0; });
    state.items.forEach(function (i) { c[i.status] = (c[i.status] || 0) + 1; }); return c;
  }
  function renderTabs() {
    var c = count();
    var tabs = [{ id: 'all', label: 'All' }].concat(STATUSES);
    $('#tabs').innerHTML = tabs.map(function (t) {
      return '<button class="tab" role="tab" data-f="' + t.id + '" aria-selected="' + (state.filter === t.id) + '">' + t.label + '<small>' + (c[t.id] || 0) + '</small></button>';
    }).join('');
  }
  function rowsFor(ignoreStatus) {
    var q = state.q.toLowerCase();
    return state.items.filter(function (i) {
      if (!ignoreStatus && state.filter !== 'all' && i.status !== state.filter) return false;
      if (!q) return true;
      return [i.company, i.role, i.location, i.notes, i.source].join(' ').toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return (b.applied || '0').localeCompare(a.applied || '0'); });
  }
  function renderList() {
    var q = state.q.toLowerCase();
    var rows = state.items.filter(function (i) {
      if (state.filter !== 'all' && i.status !== state.filter) return false;
      if (!q) return true;
      return [i.company, i.role, i.location, i.notes, i.source].join(' ').toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return (b.applied || '0').localeCompare(a.applied || '0'); });
    $('#empty').hidden = rows.length > 0;
    var opts = function (cur) { return STATUSES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === cur ? ' selected' : '') + '>' + s.label + '</option>'; }).join(''); };
    $('#list').innerHTML = rows.map(function (i, n) {
      var s = byId[i.status] || byId.applied; var url = safeUrl(i.link);
      var due = i.followUp && i.followUp <= todayISO() && ['applied', 'interview'].indexOf(i.status) > -1;
      var last = (i.history || [])[i.history.length - 1];
      return '<article class="item rise" style="--d:' + Math.min(n, 8) * 45 + 'ms" data-id="' + i.id + '">' +
        '<div><h3>' + esc(i.role) + '</h3><div class="co">' + esc(i.company) + '</div></div>' +
        '<div class="side"><label class="pill" style="border-color:color-mix(in srgb,' + s.color + ' 35%,var(--line))"><i class="dot" style="color:' + s.color + '"></i><select data-act="status" aria-label="Status">' + opts(i.status) + '</select></label>' +
        '<button class="edit" data-act="edit" type="button">Edit</button></div>' +
        '<div class="meta">' +
          (i.applied ? '<span>Applied ' + fmt(i.applied) + ' · ' + daysAgo(i.applied) + '</span>' : '<span>Not applied</span>') +
          (i.location ? '<span>' + esc(i.location) + '</span>' : '') +
          (i.salary ? '<span>' + esc(i.salary) + '</span>' : '') +
          (i.source ? '<span>' + esc(i.source) + '</span>' : '') +
          (i.followUp ? '<span class="' + (due ? 'due' : '') + '">Follow up ' + fmt(i.followUp) + '</span>' : '') +
          (i.eventDate && daysUntil(i.eventDate) >= 0 ? '<span class="evchip">' + esc(i.eventType || 'Event') + ' · ' + fmt(i.eventDate) + '</span>' : '') +
          (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Job circular ↗</a>' : '') +
        '</div>' +
        (i.notes ? '<p class="notes">' + esc(i.notes) + '</p>' : '') +
        (last && i.history.length > 1 ? '<div class="history">Moved to ' + esc((byId[last.status] || {}).label) + ' on ' + fmt(last.date) + '</div>' : '') +
      '</article>';
    }).join('');
  }
  function renderPipeline() {
    var c = count(), total = state.items.length || 1;
    var order = ['applied', 'interview', 'offer', 'rejected', 'wishlist', 'skipped'];
    $('#pipeline').innerHTML = '<div class="bar">' + order.filter(function (k) { return c[k]; }).map(function (k) {
      return '<span style="flex:' + c[k] + ';background:' + byId[k].color + '" title="' + byId[k].label + ': ' + c[k] + '"></span>';
    }).join('') + '</div><div class="legend">' + order.filter(function (k) { return c[k]; }).map(function (k) {
      return '<span><i class="dot" style="color:' + byId[k].color + '"></i>' + byId[k].label + ' ' + Math.round(c[k] / total * 100) + '%</span>';
    }).join('') + '</div>';
  }
  function card(i, extra) {
    var s = byId[i.status] || byId.applied, url = safeUrl(i.link);
    return '<article class="mini rise" draggable="true" data-id="' + i.id + '" style="--c:' + s.color + ';' + (extra || '') + '">' +
      '<b>' + esc(i.role) + '</b><span>' + esc(i.company) + '</span>' +
      '<small>' + (i.applied ? fmt(i.applied) : 'Not applied') + (url ? ' · <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Circular ↗</a>' : '') + '</small></article>';
  }
  function renderBoard() {
    var rows = rowsFor(true);
    $('#board').innerHTML = STATUSES.map(function (st) {
      var col = rows.filter(function (i) { return i.status === st.id; });
      return '<div class="col" data-status="' + st.id + '"><h4><i class="dot" style="color:' + st.color + '"></i>' + st.label + '<small>' + col.length + '</small></h4>' +
        '<div class="drop">' + (col.map(function (i, n) { return card(i, '--d:' + n * 50 + 'ms'); }).join('') || '<p class="hint">Drop here</p>') + '</div></div>';
    }).join('');
  }
  function renderTimeline() {
    var rows = rowsFor(false);
    $('#empty').hidden = rows.length > 0;
    var groups = {}, keys = [];
    rows.forEach(function (i) { var k = i.applied || 'zz'; if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(i); });
    var side = 0;
    $('#timeline').innerHTML = '<div class="spine" aria-hidden="true"></div>' + keys.map(function (k) {
      return '<div class="tick"><span>' + (k === 'zz' ? 'Not applied' : fmt(k)) + '</span></div>' +
        groups[k].map(function (i) { side++; return '<div class="tl ' + (side % 2 ? 'l' : 'r') + '">' + card(i, '--d:' + Math.min(side, 8) * 60 + 'ms') + '</div>'; }).join('');
    }).join('');
  }
  function daysUntil(iso) { var a = new Date(iso + 'T00:00:00'), b = new Date(todayISO() + 'T00:00:00'); return Math.round((a - b) / 86400000); }
  function when(d) { return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : d > 0 ? 'In ' + d + ' days' : Math.abs(d) + ' days ago'; }
  function time12(t) { if (!t) return ''; var p = t.split(':'), h = +p[0]; return (h % 12 || 12) + ':' + p[1] + (h < 12 ? ' AM' : ' PM'); }
  function events() { return state.items.filter(function (i) { return i.eventDate; }).sort(function (a, b) { return (a.eventDate + (a.eventTime || '')).localeCompare(b.eventDate + (b.eventTime || '')); }); }
  function eventCard(i, n) {
    var d = daysUntil(i.eventDate), dt = new Date(i.eventDate + 'T00:00:00'), place = i.eventPlace || '', url = safeUrl(place);
    return '<article class="ev rise' + (d < 0 ? ' past' : d <= 2 ? ' soon' : '') + '" data-id="' + i.id + '" style="--d:' + Math.min(n, 8) * 55 + 'ms">' +
      '<div class="cal"><small>' + dt.toLocaleDateString(undefined, { month: 'short' }) + '</small><b>' + dt.getDate() + '</b><small>' + dt.toLocaleDateString(undefined, { weekday: 'short' }) + '</small></div>' +
      '<div class="ev-body"><span class="kind">' + esc(i.eventType || 'Event') + '</span><h3>' + esc(i.role) + '</h3><p>' + esc(i.company) + '</p>' +
      '<p class="meta">' + (i.eventTime ? '<span>' + time12(i.eventTime) + '</span>' : '') + (place ? '<span>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Join link ↗</a>' : esc(place)) + '</span>' : '') + '</p></div>' +
      '<div class="count"><b>' + when(d) + '</b></div></article>';
  }
  function renderUpcoming() {
    var all = events(), up = all.filter(function (i) { return daysUntil(i.eventDate) >= 0; }), past = all.filter(function (i) { return daysUntil(i.eventDate) < 0; }).reverse();
    $('#empty').hidden = true;
    $('#upcoming').innerHTML = up.length ? up.map(eventCard).join('') :
      '<div class="ev-empty"><b>No exams or interviews coming up.</b><span>Open an application, then fill in "Next step" when you get a call or an admit card.</span></div>';
    if (past.length) $('#upcoming').innerHTML += '<h4 class="past-h">Past</h4>' + past.map(eventCard).join('');
  }
  function renderNextUp() {
    var up = events().filter(function (i) { return daysUntil(i.eventDate) >= 0; }), b = $('#up-badge'), n = $('#nextup');
    b.hidden = !up.length; b.textContent = up.length;
    var next = up[0];
    if (!next || daysUntil(next.eventDate) > 14) { n.hidden = true; return; }
    var d = daysUntil(next.eventDate);
    n.hidden = false; n.className = 'nextup' + (d <= 2 ? ' soon' : '');
    n.innerHTML = '<span class="pulse" aria-hidden="true"></span><span><b>' + when(d) + ':</b> ' + esc(next.eventType || 'Event') + ' for ' + esc(next.role) + ' at ' + esc(next.company) + (next.eventTime ? ', ' + time12(next.eventTime) : '') + '</span><span class="go">See upcoming →</span>';
  }
  function setView(v) {
    state.view = v; try { localStorage.setItem('shortlist.view', v); } catch (e) {}
    ['list', 'board', 'timeline', 'upcoming'].forEach(function (x) { $('#' + x).hidden = x !== v; });
    $('#tabs').hidden = v === 'board' || v === 'upcoming';
    var btns = document.querySelectorAll('.view'), ink = document.querySelector('.view-ink');
    btns.forEach(function (b) { var on = b.dataset.v === v; b.setAttribute('aria-selected', on); if (on) { ink.style.width = b.offsetWidth + 'px'; ink.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } });
    render();
  }
  function render() {
    renderStats(); renderPipeline(); renderTabs(); renderNextUp();
    if (state.view === 'upcoming') renderUpcoming(); else if (state.view === 'board') renderBoard(); else if (state.view === 'timeline') renderTimeline(); else renderList();
  }

  function setStatus(item, status) {
    if (item.status === status) return;
    item.status = status;
    if (status === 'applied' && !item.applied) item.applied = todayISO();
    (item.history = item.history || []).push({ status: status, date: todayISO() });
    save(); render();
  }

  // Dialog
  var dlg = $('#dlg'), form = $('#form'), editing = null;
  $('#status-select').innerHTML = STATUSES.map(function (s) { return '<option value="' + s.id + '">' + s.label + '</option>'; }).join('');
  function openForm(item) {
    editing = item || null;
    form.reset();
    $('#dlg-title').textContent = item ? 'Edit application' : 'Add application';
    $('#del').hidden = !item;
    var data = item || { status: 'applied', applied: todayISO() };
    FIELDS.forEach(function (k) { form.elements[k].value = data[k] || ''; });
    dlg.showModal();
    form.elements.company.focus();
  }
  form.addEventListener('submit', function (e) {
    if (e.submitter && e.submitter.value === 'cancel') return;
    var f = form.elements, v = {};
    FIELDS.forEach(function (k) { v[k] = f[k].value.trim(); });
    if (editing) {
      var prev = editing.status; Object.assign(editing, v);
      if (prev !== v.status) (editing.history = editing.history || []).push({ status: v.status, date: todayISO() });
    } else {
      v.id = uid(); v.history = [{ status: v.status, date: v.applied || todayISO() }]; state.items.push(v);
    }
    save(); render();
  });
  $('#del').addEventListener('click', function () {
    if (!editing) return;
    state.items = state.items.filter(function (i) { return i !== editing; });
    save(); render(); dlg.close();
  });

  // Events
  $('#add').addEventListener('click', function () { openForm(); });
  $('#tabs').addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (!b) return; state.filter = b.dataset.f; render(); });
  $('#search').addEventListener('input', function (e) { state.q = e.target.value; renderList(); });
  $('#list').addEventListener('change', function (e) {
    if (e.target.dataset.act !== 'status') return;
    var id = e.target.closest('.item').dataset.id;
    setStatus(state.items.find(function (i) { return i.id === id; }), e.target.value);
  });
  $('#list').addEventListener('click', function (e) {
    if (!e.target.closest('[data-act=edit]')) return;
    var id = e.target.closest('.item').dataset.id;
    openForm(state.items.find(function (i) { return i.id === id; }));
  });
  $('#export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify({ app: 'shortlist', version: 1, items: state.items }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'shortlist-' + todayISO() + '.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('#import').addEventListener('change', function (e) {
    var file = e.target.files[0]; if (!file) return;
    file.text().then(function (t) {
      var d = JSON.parse(t); var items = Array.isArray(d) ? d : d.items;
      if (!Array.isArray(items)) throw new Error('bad file');
      state.items = items.filter(function (i) { return i && i.company && i.role; }).map(function (i) {
        return Object.assign({ id: uid(), status: 'applied', history: [] }, i, { status: byId[i.status] ? i.status : 'applied' });
      });
      save(); render();
    }).catch(function () { alert('That file is not a Shortlist export.'); });
    e.target.value = '';
  });

  document.querySelector('.views').addEventListener('click', function (e) { var b = e.target.closest('.view'); if (b) setView(b.dataset.v); });
  window.addEventListener('resize', function () { setView(state.view); });
  var dragId = null;
  document.addEventListener('dragstart', function (e) { var m = e.target.closest && e.target.closest('.mini'); if (!m) return; dragId = m.dataset.id; m.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
  document.addEventListener('dragend', function (e) { var m = e.target.closest && e.target.closest('.mini'); if (m) m.classList.remove('dragging'); document.querySelectorAll('.col.over').forEach(function (c) { c.classList.remove('over'); }); });
  $('#board').addEventListener('dragover', function (e) { var c = e.target.closest('.col'); if (!c) return; e.preventDefault(); document.querySelectorAll('.col.over').forEach(function (x) { if (x !== c) x.classList.remove('over'); }); c.classList.add('over'); });
  $('#board').addEventListener('drop', function (e) { var c = e.target.closest('.col'); if (!c || !dragId) return; e.preventDefault(); var it = state.items.find(function (i) { return i.id === dragId; }); if (it) setStatus(it, c.dataset.status); dragId = null; });
  ['#board', '#timeline', '#upcoming'].forEach(function (sel) { $(sel).addEventListener('click', function (e) { if (e.target.closest('a')) return; var m = e.target.closest('.mini, .ev'); if (m) openForm(state.items.find(function (i) { return i.id === m.dataset.id; })); }); });
  $('#nextup').addEventListener('click', function (e) { e.preventDefault(); setView('upcoming'); $('#applications').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
  $('#today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  setView(state.view);
  if (!reduce) document.querySelectorAll('.stat b').forEach(function (b) { var to = +b.textContent, t0 = performance.now(); if (!to) return; (function step(t) { var p = Math.min(1, (t - t0) / 700); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); })(t0); });
})();
