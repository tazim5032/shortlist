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
  var FIELDS = ['company', 'role', 'location', 'source', 'link', 'applied', 'status', 'salary', 'followUp', 'nextAction', 'notes', 'eventType', 'eventDate', 'eventTime', 'eventPlace'];
  var byId = {}; STATUSES.forEach(function (s) { byId[s.id] = s; });
  var ACTIVE = ['wishlist', 'applied', 'interview'];

  // First-run sample data: made-up examples. Delete them, or use Restore to load your own backup.
  var SEED = [
    { company: 'Example Labs', role: 'Product Manager', location: 'Remote', source: 'LinkedIn Easy Apply',
      link: 'https://example.com/jobs/1', applied: '2026-12-20', status: 'applied', followUp: '2027-01-03',
      notes: 'Sample entry. Click the row to see details, edit or delete it.' },
    { company: 'Acme Cloud', role: 'Software Engineer', location: 'Dhaka · Hybrid', source: 'Company careers site',
      link: 'https://example.com/jobs/2', applied: '2026-12-18', status: 'interview', salary: '৳80k–100k / month',
      notes: 'Sample entry with an interview scheduled.', eventType: 'Interview', eventDate: '2027-01-05', eventTime: '11:00', eventPlace: 'Google Meet' },
    { company: 'Northwind AI', role: 'AI Evaluator', location: 'Remote · Contract', source: 'Referral',
      link: 'https://example.com/jobs/3', applied: '', status: 'wishlist', nextAction: 'Tailor CV and apply',
      notes: 'Sample entry you have not applied to yet.' }
  ];

  var $ = function (s) { return document.querySelector(s); };
  function pref(k, d) { try { return localStorage.getItem('shortlist.' + k) || d; } catch (e) { return d; } }
  function setPref(k, v) { try { localStorage.setItem('shortlist.' + k, v); } catch (e) {} }
  var state = { items: load(), filter: 'all', q: '', view: pref('view', 'list'), open: {}, showAllTodo: false, goal: +pref('goal', 10) || 10, sort: pref('sort', 'new'), work: 'all', showInsights: pref('insights', '0') === '1' };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todayISO() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function isoOf(d) { var x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) {}
    var seeded = SEED.map(function (x) { return Object.assign({ id: uid(), history: [{ status: x.status, date: x.applied || '2026-12-24' }] }, x); });
    save(seeded); return seeded;
  }
  function save(items) { try { localStorage.setItem(KEY, JSON.stringify(items || state.items)); } catch (e) {} }
  function fmt(iso, noYear) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00'), o = { day: 'numeric', month: 'short' };
    if (!noYear && d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString(undefined, o);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function daysUntil(iso) { return Math.round((new Date(iso + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 864e5); }
  function rel(iso) { var d = daysUntil(iso); return d === 0 ? 'today' : d === -1 ? 'yesterday' : d === 1 ? 'tomorrow' : d < 0 ? (-d) + (d === -1 ? ' day' : ' days') + ' ago' : 'in ' + d + ' days'; }
  function when(d) { return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : d > 0 ? 'In ' + d + ' days' : Math.abs(d) + ' days ago'; }
  function time12(t) { if (!t) return ''; var p = t.split(':'), h = +p[0]; return (h % 12 || 12) + ':' + p[1] + (h < 12 ? ' AM' : ' PM'); }
  function find(id) { return state.items.find(function (i) { return i.id === id; }); }
  function hue(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function initials(s) { var w = String(s || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); }
  function srcShort(s) { if (!s) return ''; if (/linkedin/i.test(s)) return 'LinkedIn'; if (/bdjobs/i.test(s)) return 'Bdjobs'; if (/refer/i.test(s)) return 'Referral'; if (/company|career|site/i.test(s)) return 'Company site'; return s.length > 18 ? s.slice(0, 16) + '…' : s; }
  function workType(l) { return /remote/i.test(l || '') ? 'Remote' : /hybrid/i.test(l || '') ? 'Hybrid' : /on-?site/i.test(l || '') ? 'On-site' : ''; }
  function count() {
    var c = { all: state.items.length }; STATUSES.forEach(function (s) { c[s.id] = 0; });
    state.items.forEach(function (i) { c[i.status] = (c[i.status] || 0) + 1; }); return c;
  }
  function appliedDates() { return state.items.filter(function (i) { return i.applied && i.status !== 'wishlist' && i.status !== 'skipped'; }).map(function (i) { return i.applied; }); }

  // ---------- Hero ----------
  function weekStart() { var d = new Date(todayISO() + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d); }
  function streak() {
    var set = {}; appliedDates().forEach(function (d) { set[d] = 1; });
    var n = 0, d = new Date(todayISO() + 'T00:00:00');
    if (!set[isoOf(d)]) d.setDate(d.getDate() - 1);
    while (set[isoOf(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderHero() {
    var c = count(), tasks = todoItems().filter(function (t) { return t.kind !== 'backup'; }), ws = weekStart();
    var week = appliedDates().filter(function (d) { return d >= ws; }).length;
    var hr = new Date().getHours(), greet = hr < 5 ? 'Working late?' : hr < 12 ? 'Good morning.' : hr < 17 ? 'Good afternoon.' : hr < 22 ? 'Good evening.' : 'Late night?';
    var line = tasks.length ? '<em>' + tasks.length + ' thing' + (tasks.length > 1 ? 's' : '') + '</em> need you.' : 'You are <em>all caught up.</em>';
    var pct = Math.min(1, week / state.goal), C = 2 * Math.PI * 54, st = streak();
    $('#hero').innerHTML =
      '<div class="hello rise"><p class="date">' + new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + '</p>' +
        '<h1>' + greet + ' ' + line + '</h1>' +
        '<div class="nums">' + [['Applied', c.applied + c.interview + c.offer + c.rejected, 'var(--s-applied)'], ['Replies', c.interview + c.offer + c.rejected, '#9DB8E8'], ['Interviews', c.interview, 'var(--s-interview)'], ['Offers', c.offer, 'var(--s-offer)'], ['To apply', c.wishlist, 'var(--s-wish)']].map(function (x) {
          return '<div class="num"><b data-n="' + x[1] + '">' + x[1] + '</b><span><i class="dot" style="color:' + x[2] + '"></i>' + x[0] + '</span></div>';
        }).join('') + '</div></div>' +
      '<div class="goal rise" style="--d:80ms"><div class="ring"><svg viewBox="0 0 132 132"><circle class="track" cx="66" cy="66" r="54"/><circle class="val" cx="66" cy="66" r="54" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '" data-off="' + (C * (1 - pct)) + '"/></svg>' +
        '<div class="in"><b>' + week + '</b><small>of ' + state.goal + '</small></div></div>' +
        '<div><h3>This week\'s goal</h3><p>' + (week >= state.goal ? 'Goal reached. Nice work.' : (state.goal - week) + ' more application' + (state.goal - week === 1 ? '' : 's') + ' to hit your weekly goal.') + '</p>' +
        (st > 1 ? '<div class="streak">🔥 ' + st + '-day streak</div><br>' : '') +
        '<label class="set">Weekly goal <input id="goal" type="number" min="1" max="99" value="' + state.goal + '"></label></div></div>';
    requestAnimationFrame(function () { var v = document.querySelector('.ring .val'); if (v) v.style.strokeDashoffset = v.dataset.off; });
  }

  // ---------- Needs you ----------
  function todoItems() {
    var t = todayISO(), out = [];
    // One card per job: the most pressing thing for that job, with any upcoming date shown on it.
    state.items.forEach(function (i) {
      var job = i.role + ' · ' + i.company;
      var hasEv = i.eventDate && daysUntil(i.eventDate) >= 0 && daysUntil(i.eventDate) <= 7;
      var evLabel = hasEv ? (i.eventType || 'Event') + ' · ' + when(daysUntil(i.eventDate)) + (i.eventTime ? ' ' + time12(i.eventTime) : '') : '';
      if (i.nextAction && ACTIVE.indexOf(i.status) > -1)
        out.push({ i: i, kind: 'action', rank: hasEv ? Math.min(1, daysUntil(i.eventDate)) : 1, c: 'var(--hot)', k: hasEv ? evLabel : 'Your move', h: i.nextAction, p: job });
      else if (hasEv)
        out.push({ i: i, kind: 'event', rank: daysUntil(i.eventDate), c: 'var(--s-interview)', k: evLabel, h: (i.eventType || 'Event') + (i.eventTime ? ' at ' + time12(i.eventTime) : ''), p: job + (i.eventPlace && !safeUrl(i.eventPlace) ? ' · ' + i.eventPlace : '') });
      else if (i.followUp && ['applied', 'interview'].indexOf(i.status) > -1 && daysUntil(i.followUp) <= 2)
        out.push({ i: i, kind: 'follow', rank: 2 + daysUntil(i.followUp), c: 'var(--s-applied)', k: 'Follow up · ' + rel(i.followUp), h: 'Send a short follow-up', p: job + (i.applied ? ' · applied ' + fmt(i.applied) : '') });
      else if (i.status === 'wishlist')
        out.push({ i: i, kind: 'apply', rank: 5, c: 'var(--s-wish)', k: 'To apply', h: i.role, p: i.company + (i.location ? ' · ' + i.location : '') });
    });
    var le = pref('lastExport', ''), stale = !le || -daysUntil(le) >= 7;
    if (state.items.length >= 3 && stale) out.push({ i: { id: '_backup' }, kind: 'backup', rank: 6, c: 'var(--accent)', k: 'Backup', h: le ? 'Last backup ' + rel(le) : 'You have never backed up', p: 'Your jobs are saved only in this browser. Back up a copy so you never lose them.' });
    return out.sort(function (a, b) { return a.rank - b.rank; });
  }
  // A short "when" line for each Needs-you card: a live countdown for timed deadlines,
  // otherwise the day it is due or how long it has been waiting.
  function dayName(iso) { return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); }
  function span(ms) {
    var m = Math.round(Math.abs(ms) / 6e4), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    return d >= 2 ? d + ' days' : d === 1 ? '1 day ' + h + 'h' : h ? h + 'h ' + mm + 'm' : mm + ' min';
  }
  function since(i) {
    var h = (i.history || []), first = h.length ? h[0].date : i.applied;
    return first || '';
  }
  function clockFor(t) {
    var i = t.i;
    if (t.kind === 'backup') return null;
    if (i.eventDate && daysUntil(i.eventDate) >= 0 && (t.kind === 'event' || t.kind === 'action')) {
      if (i.eventTime) {
        var ms = new Date(i.eventDate + 'T' + i.eventTime + ':00') - new Date();
        return { hot: ms < 864e5, text: ms > 0 ? span(ms) + ' left' : 'Started ' + span(ms) + ' ago', sub: dayName(i.eventDate) + ' · ' + time12(i.eventTime) };
      }
      return { hot: daysUntil(i.eventDate) <= 1, text: when(daysUntil(i.eventDate)), sub: dayName(i.eventDate) };
    }
    if (t.kind === 'follow') return { hot: daysUntil(i.followUp) <= 0, text: daysUntil(i.followUp) < 0 ? 'Overdue ' + rel(i.followUp).replace(' ago', '') : 'Due ' + rel(i.followUp), sub: dayName(i.followUp) };
    var s = since(i);
    if (!s) return null;
    var age = -daysUntil(s);
    return { hot: false, text: (i.status === 'wishlist' ? 'Saved ' : 'Applied ') + rel(s), sub: age > 0 ? 'Waiting ' + age + (age === 1 ? ' day' : ' days') : dayName(s) };
  }
  function clockHtml(t) {
    var c = clockFor(t);
    return c ? '<div class="clock' + (c.hot ? ' hot' : '') + '"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M8 4.6V8l2.4 1.6"/></svg><b>' + esc(c.text) + '</b><span>' + esc(c.sub) + '</span></div>' : '';
  }
  function renderTodo() {
    var everything = todoItems(), bk = everything.filter(function (t) { return t.kind === 'backup'; })[0];
    var all = everything.filter(function (t) { return t.kind !== 'backup'; }), list = state.showAllTodo ? all : all.slice(0, 4);
    var bar = bk ? '<div class="backupbar"><span>💾 <b>' + esc(bk.h) + '.</b> Your jobs are saved only in this browser.</span><button class="btn sm primary" data-export type="button">Back up now</button></div>' : '';
    if (!all.length) { $('#todo').innerHTML = '<div class="sec-h"><h2>Needs you</h2></div><div class="allclear"><span>✅</span><span><b>Nothing waiting on you.</b> Follow-ups and interviews will show up here.</span></div>' + bar; return; }
    $('#todo').innerHTML = '<div class="sec-h"><h2>Needs you</h2><small>' + all.length + ' item' + (all.length > 1 ? 's' : '') + '</small>' +
      (all.length > 4 ? '<button class="more" id="todo-more" type="button">' + (state.showAllTodo ? 'Show less' : 'Show all ' + all.length) + '</button>' : '') + '</div>' +
      '<div class="todo-grid">' + list.map(function (t, n) {
        var url = safeUrl(t.kind === 'event' ? t.i.eventPlace : t.i.link), acts = '';
        if (t.kind === 'action') acts = '<button class="btn sm hot" data-done="' + t.i.id + '" type="button">✓ Done</button>' + (url ? '<a class="btn sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open ↗</a>' : '');
        else if (t.kind === 'apply') acts = (url ? '<a class="btn sm primary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Apply ↗</a>' : '') + '<button class="btn sm" data-applied="' + t.i.id + '" type="button">Mark applied</button>';
        else if (t.kind === 'backup') acts = '<button class="btn sm primary" data-export type="button">Back up now</button>';
        else if (t.kind === 'follow') acts = '<button class="btn sm" data-snooze="' + t.i.id + '" type="button">Followed up</button><button class="btn sm ghost" data-open="' + t.i.id + '" type="button">Details</button>';
        else acts = (url ? '<a class="btn sm primary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Join ↗</a>' : '') + '<button class="btn sm ghost" data-open="' + t.i.id + '" type="button">Details</button>';
        return '<article class="task rise' + (t.rank <= 1 ? ' urgent' : '') + '" style="--c:' + t.c + ';--d:' + Math.min(n, 6) * 50 + 'ms"><span class="k">' + esc(t.k) + '</span><h4>' + esc(t.h) + '</h4>' + (t.p ? '<p>' + esc(t.p) + '</p>' : '') + clockHtml(t) + '<div class="acts">' + acts + '</div></article>';
      }).join('') + '</div>' + bar;
  }

  // ---------- Insights ----------
  function renderInsights() {
    var counts = {}; appliedDates().forEach(function (d) { counts[d] = (counts[d] || 0) + 1; });
    var weeks = 26, end = new Date(todayISO() + 'T00:00:00'), start = new Date(end);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (weeks - 1) * 7);
    var cells = '', total = 0, t = todayISO();
    for (var d = new Date(start), k = 0; k < weeks * 7; k++, d.setDate(d.getDate() + 1)) {
      var iso = isoOf(d), n = counts[iso] || 0, future = iso > t; total += n;
      var l = n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4;
      cells += '<i class="cell' + (iso === t ? ' today' : '') + '" data-l="' + l + '"' + (future ? ' style="opacity:.35"' : '') + ' title="' + fmt(iso) + ': ' + n + ' applied"></i>';
    }
    var c = count(), applied = c.applied + c.interview + c.offer + c.rejected, heard = c.interview + c.offer + c.rejected;
    var max = Math.max(applied, 1);
    var rows = [['Applied', applied, 'var(--s-applied)'], ['Interview', c.interview + c.offer, 'var(--s-interview)'], ['Offer', c.offer, 'var(--s-offer)'], ['Rejected', c.rejected, 'var(--s-rejected)']];
    var waits = state.items.filter(function (i) { return i.status === 'applied' && i.applied; }).map(function (i) { return -daysUntil(i.applied); });
    var avg = waits.length ? Math.round(waits.reduce(function (a, b) { return a + b; }, 0) / waits.length) : 0;
    $('#insights').classList.toggle('closed', !state.showInsights);
    $('#insights').innerHTML = '<div class="sec-h full"><h2>Progress</h2><small>' + applied + ' applied · ' + (applied ? Math.round(heard / applied * 100) : 0) + '% replies</small><button class="more" id="ins-toggle" type="button" aria-expanded="' + state.showInsights + '">' + (state.showInsights ? 'Hide' : 'Show') + '</button></div>' +
      '<div class="panel rise"><h3>Activity</h3><p class="sub">' + total + ' application' + (total === 1 ? '' : 's') + ' in the last 6 months</p>' +
        '<div class="heat"><div class="days"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div><div class="cells">' + cells + '</div></div>' +
        '<div class="heat-foot"><span>' + fmt(isoOf(start)) + '</span><span>Today</span></div></div>' +
      '<div class="panel rise" style="--d:80ms"><h3>Pipeline</h3><p class="sub">Where your applications stand</p><div class="funnel">' + rows.map(function (r) {
        return '<div class="fr"><span>' + r[0] + '</span><div class="fbar"><i style="width:' + (r[1] / max * 100) + '%;--c:' + r[2] + ';background:' + r[2] + '"></i></div><b>' + r[1] + '</b></div>';
      }).join('') + '</div><div class="rate"><span>Reply rate <b>' + (applied ? Math.round(heard / applied * 100) : 0) + '%</b></span><span>Avg wait <b>' + avg + ' days</b></span></div></div>';
  }

  // ---------- Filters ----------
  function renderTabs() {
    var c = count(), tabs = [{ id: 'all', label: 'All' }].concat(STATUSES);
    $('#tabs').innerHTML = tabs.map(function (t) {
      return '<button class="tab" role="tab" data-f="' + t.id + '" aria-selected="' + (state.filter === t.id) + '">' + (t.color ? '<i class="dot" style="color:' + t.color + '"></i>' : '') + t.label + '<small>' + (c[t.id] || 0) + '</small></button>';
    }).join('');
  }
  function rowsFor(ignoreStatus) {
    var q = state.q.toLowerCase();
    return state.items.filter(function (i) {
      if (!ignoreStatus && state.filter !== 'all' && i.status !== state.filter) return false;
      if (state.work !== 'all' && workType(i.location) !== state.work) return false;
      if (!q) return true;
      return [i.company, i.role, i.location, i.notes, i.source, i.nextAction].join(' ').toLowerCase().indexOf(q) > -1;
    }).sort(SORTS[state.sort] || SORTS.new);
  }

  var SORTS = {
    new: function (a, b) { return (b.applied || '0').localeCompare(a.applied || '0'); },
    old: function (a, b) { return (a.applied || '9').localeCompare(b.applied || '9'); },
    follow: function (a, b) { return (a.followUp || '9').localeCompare(b.followUp || '9'); },
    az: function (a, b) { return String(a.company).localeCompare(String(b.company)); }
  };
  // ---------- List ----------
  function bucket(i) {
    if (i.status === 'skipped') return 'Skipped';
    if (!i.applied || i.status === 'wishlist') return 'To apply';
    var d = -daysUntil(i.applied);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? 'This week' : d < 31 ? 'This month' : 'Earlier';
  }
  var ORDER = ['Results', 'To apply', 'Today', 'Yesterday', 'This week', 'This month', 'Earlier', 'Skipped'];
  function opts(cur) { return STATUSES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === cur ? ' selected' : '') + '>' + s.label + '</option>'; }).join(''); }
  var STAGEBTN = [['wishlist', 'To apply'], ['applied', 'Applied'], ['interview', 'Got interview'], ['offer', 'Got offer'], ['rejected', 'Rejected'], ['skipped', 'Skip']];
  function row(i, n) {
    var s = byId[i.status] || byId.applied, url = safeUrl(i.link), open = !!state.open[i.id];
    var due = i.followUp && daysUntil(i.followUp) <= 0 && ['applied', 'interview'].indexOf(i.status) > -1;
    var ev = i.eventDate && daysUntil(i.eventDate) >= 0;
    var chips = [
      ev ? '<span class="chip ev">' + esc(i.eventType || 'Event') + ' ' + fmt(i.eventDate, true) + '</span>' : '',
      workType(i.location) ? '<span class="chip">' + workType(i.location) + '</span>' : '',
      i.salary ? '<span class="chip pay">' + esc(i.salary.length > 22 ? i.salary.slice(0, 20) + '…' : i.salary) + '</span>' : ''
    ].join('');
    // The to-do gets its own line under the job so it is easy to read and never runs off the row.
    var todo = i.nextAction && ACTIVE.indexOf(i.status) > -1 ? '<p class="todo-line" title="' + esc(i.nextAction) + '"><b>To do:</b> ' + esc(i.nextAction) + '</p>' : '';
    var whenHtml = i.applied && i.status !== 'wishlist' ? '<b>Applied ' + rel(i.applied) + '</b>' : '<b>Not applied yet</b>';
    if (i.followUp && ['applied', 'interview'].indexOf(i.status) > -1) whenHtml += '<span class="' + (due ? 'due' : '') + '">' + (due ? 'Follow up now' : 'Follow up ' + rel(i.followUp)) + '</span>';
    var hist = (i.history || []).map(function (h) { var hs = byId[h.status] || {}; return '<i style="--c:' + hs.color + '">' + esc(hs.label || h.status) + '</i> ' + fmt(h.date); }).join(' <span aria-hidden="true">›</span> ');
    return '<div class="row' + (open ? ' open' : '') + '" data-id="' + i.id + '">' +
      '<div class="row-main rise" style="--d:' + Math.min(n, 10) * 30 + 'ms" data-act="toggle">' +
        '<div class="av" style="--h:' + hue(i.company) + '" aria-hidden="true">' + esc(initials(i.company)) + '</div>' +
        '<div class="who"><h3>' + esc(i.role) + '</h3><div class="co"><strong>' + esc(i.company) + '</strong>' + chips + '</div>' + todo + '</div>' +
        '<div class="right"><div class="when">' + whenHtml + '</div>' +
          '<label class="status" style="--c:' + s.color + '" data-stop><i class="dot"></i><select data-act="status" aria-label="Status for ' + esc(i.role) + '">' + opts(i.status) + '</select></label>' +
          '<span class="chev" aria-hidden="true"></span></div>' +
      '</div>' +
      '<div class="row-more"><div><div class="more-in">' +
        '<div class="stages" role="group" aria-label="Move to stage">' + STAGEBTN.map(function (b) { return '<button type="button" class="stage' + (i.status === b[0] ? ' on' : '') + '" data-stage="' + b[0] + '" style="--c:' + byId[b[0]].color + '">' + b[1] + '</button>'; }).join('') + '</div>' +
        '<div class="more-acts">' + (url ? '<a class="btn sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Job circular ↗</a>' : '') +
          '<button class="btn sm" data-act="edit" type="button">Edit all</button></div>' +
        '<label class="inl act-inl"><span>Next action</span><div class="inl-row"><input data-field="nextAction" value="' + esc(i.nextAction) + '" placeholder="What do you need to do next?" maxlength="160">' + (i.nextAction ? '<button class="btn sm hot" data-done="' + i.id + '" type="button">✓ Done</button>' : '') + '</div></label>' +
        '<div class="inl"><span>Follow up ' + (i.followUp ? '<b>' + fmt(i.followUp) + ' (' + rel(i.followUp) + ')</b>' : '<b>not set</b>') + '</span><div class="fu">' + [['3', '+3 days'], ['7', '+1 week'], ['14', '+2 weeks']].map(function (x) { return '<button type="button" class="chipbtn" data-fu="' + x[0] + '">' + x[1] + '</button>'; }).join('') + (i.followUp ? '<button type="button" class="chipbtn ghost" data-fu="0">Clear</button>' : '') + '</div></div>' +
        '<label class="inl full"><span>Notes <small class="saved" aria-live="polite"></small></span><textarea data-field="notes" rows="' + Math.min(6, Math.max(2, Math.ceil((i.notes || '').length / 90))) + '" placeholder="Recruiter name, questions they asked, salary talk…" maxlength="2000">' + esc(i.notes) + '</textarea></label>' +
        '<div class="facts">' + (i.location ? '<span>Location <b>' + esc(i.location) + '</b></span>' : '') + (i.source ? '<span>Source <b>' + esc(i.source) + '</b></span>' : '') + (i.salary ? '<span>Pay <b>' + esc(i.salary) + '</b></span>' : '') + (ev ? '<span>' + esc(i.eventType || 'Event') + ' <b>' + fmt(i.eventDate) + (i.eventTime ? ', ' + time12(i.eventTime) : '') + '</b></span>' : '') + '</div>' +
        (hist ? '<div class="hist">' + hist + '</div>' : '') +
      '</div></div></div></div>';
  }
  function renderList() {
    var rows = rowsFor(false);
    $('#empty').hidden = rows.length > 0;
    var groups = {}; rows.forEach(function (i) { var b = state.sort === 'new' ? bucket(i) : 'Results'; (groups[b] = groups[b] || []).push(i); });
    var n = 0;
    $('#list').innerHTML = ORDER.filter(function (g) { return groups[g]; }).map(function (g) {
      return '<h3 class="group-h">' + g + ' <small>' + groups[g].length + '</small></h3><div class="rows">' + groups[g].map(function (i) { return row(i, n++); }).join('') + '</div>';
    }).join('');
  }

  // ---------- Board / Timeline / Upcoming ----------
  function card(i, extra) {
    var s = byId[i.status] || byId.applied, url = safeUrl(i.link);
    return '<article class="mini rise" draggable="true" data-id="' + i.id + '" style="--c:' + s.color + ';' + (extra || '') + '">' +
      '<b>' + esc(i.role) + '</b><span>' + esc(i.company) + '</span>' +
      '<small>' + (i.applied ? fmt(i.applied) : 'Not applied') + (url ? ' · <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Circular ↗</a>' : '') + '</small></article>';
  }
  function renderBoard() {
    var rows = rowsFor(true);
    $('#empty').hidden = true;
    $('#board').innerHTML = STATUSES.map(function (st) {
      var col = rows.filter(function (i) { return i.status === st.id; });
      return '<div class="col" data-status="' + st.id + '"><h4><i class="dot" style="color:' + st.color + '"></i>' + st.label + '<small>' + col.length + '</small></h4>' +
        '<div class="drop">' + (col.map(function (i, n) { return card(i, '--d:' + Math.min(n, 8) * 40 + 'ms'); }).join('') || '<p class="hint">Drop here</p>') + '</div></div>';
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
        groups[k].map(function (i) { side++; return '<div class="tl ' + (side % 2 ? 'l' : 'r') + '">' + card(i, '--d:' + Math.min(side, 8) * 50 + 'ms') + '</div>'; }).join('');
    }).join('');
  }
  function events() { return state.items.filter(function (i) { return i.eventDate; }).sort(function (a, b) { return (a.eventDate + (a.eventTime || '')).localeCompare(b.eventDate + (b.eventTime || '')); }); }
  function eventCard(i, n) {
    var d = daysUntil(i.eventDate), dt = new Date(i.eventDate + 'T00:00:00'), place = i.eventPlace || '', url = safeUrl(place);
    return '<article class="evc rise' + (d < 0 ? ' past' : d <= 2 ? ' soon' : '') + '" data-id="' + i.id + '" style="--d:' + Math.min(n, 8) * 55 + 'ms">' +
      '<div class="cal"><small>' + dt.toLocaleDateString(undefined, { month: 'short' }) + '</small><b>' + dt.getDate() + '</b><small>' + dt.toLocaleDateString(undefined, { weekday: 'short' }) + '</small></div>' +
      '<div><span class="kind">' + esc(i.eventType || 'Event') + '</span><h3>' + esc(i.role) + '</h3><p>' + esc(i.company) + '</p>' +
      '<p class="meta">' + (i.eventTime ? '<span>' + time12(i.eventTime) + '</span>' : '') + (place ? '<span>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Join link ↗</a>' : esc(place)) + '</span>' : '') + '</p></div>' +
      '<div class="count"><b>' + when(d) + '</b></div></article>';
  }
  function renderUpcoming() {
    var all = events(), up = all.filter(function (i) { return daysUntil(i.eventDate) >= 0; }), past = all.filter(function (i) { return daysUntil(i.eventDate) < 0; }).reverse();
    $('#empty').hidden = true;
    $('#upcoming').innerHTML = up.length ? up.map(eventCard).join('') :
      '<div class="ev-empty"><b>No exams or interviews coming up.</b><span>Open an application and fill in "Exam or interview" when you get a call or an admit card.</span></div>';
    if (past.length) $('#upcoming').innerHTML += '<h4 class="past-h">Past</h4>' + past.map(eventCard).join('');
  }
  function renderBadge() {
    var up = events().filter(function (i) { return daysUntil(i.eventDate) >= 0; }), b = $('#up-badge');
    b.hidden = !up.length; b.textContent = up.length;
  }

  function setView(v) {
    state.view = v; setPref('view', v);
    ['list', 'board', 'timeline', 'upcoming'].forEach(function (x) { $('#' + x).hidden = x !== v; });
    $('#tabs').hidden = v === 'board' || v === 'upcoming';
    placeInk(); render();
  }
  function placeInk() {
    var ink = document.querySelector('.view-ink');
    document.querySelectorAll('.view').forEach(function (b) { var on = b.dataset.v === state.view; b.setAttribute('aria-selected', on); if (on) { ink.style.width = b.offsetWidth + 'px'; ink.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } });
  }
  function renderMain() {
    if (state.view === 'upcoming') renderUpcoming(); else if (state.view === 'board') renderBoard(); else if (state.view === 'timeline') renderTimeline(); else renderList();
  }
  function render() { renderHero(); renderTodo(); renderInsights(); renderTabs(); renderBadge(); renderMain(); }
  // Keep countdowns fresh: refresh only the time lines each minute, so nothing jumps or loses focus.
  setInterval(function () {
    var cards = document.querySelectorAll('#todo .task');
    if (!cards.length) return;
    var list = todoItems().filter(function (t) { return t.kind !== 'backup'; });
    cards.forEach(function (el, n) { var old = el.querySelector('.clock'), t = list[n]; if (old && t) old.outerHTML = clockHtml(t); });
  }, 60000);

  // ---------- Mutations ----------
  var toastTimer;
  function toast(msg, undo) {
    var t = $('#toast'); clearTimeout(toastTimer);
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button">Undo</button>' : '');
    t.hidden = false;
    if (undo) t.querySelector('button').onclick = function () { undo(); t.hidden = true; };
    toastTimer = setTimeout(function () { t.hidden = true; }, 5000);
  }
  function snapshot() { return JSON.stringify(state.items); }
  function restore(s) { state.items = JSON.parse(s); save(); render(); }
  function setStatus(item, status) {
    if (!item || item.status === status) return;
    var before = snapshot();
    item.status = status;
    if (status === 'applied' && !item.applied) item.applied = todayISO();
    (item.history = item.history || []).push({ status: status, date: todayISO() });
    save(); render();
    toast(item.company + ' → ' + byId[status].label, function () { restore(before); });
  }

  // Dialog
  var dlg = $('#dlg'), form = $('#form'), editing = null;
  $('#status-select').innerHTML = opts('applied');
  function openForm(item, prefill) {
    editing = item || null;
    form.reset();
    $('#dlg-title').textContent = item ? 'Edit application' : 'Add application';
    $('#del').hidden = !item;
    var data = item || prefill || { status: 'applied', applied: todayISO() };
    $('#more-fields').open = !!item;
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
      if (v.status === 'wishlist' && !v.applied) v.applied = '';
    }
    save(); render(); toast(editing ? 'Saved' : 'Added ' + v.company);
  });
  $('#del').addEventListener('click', function () {
    if (!editing) return;
    var before = snapshot(), name = editing.company;
    state.items = state.items.filter(function (i) { return i !== editing; });
    save(); render(); dlg.close();
    toast('Deleted ' + name, function () { restore(before); });
  });

  // ---------- Events ----------
  $('#add').addEventListener('click', function () { openForm(); });
  $('#tabs').addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (!b) return; state.filter = b.dataset.f; renderTabs(); renderMain(); });
  $('#search').addEventListener('input', function (e) { state.q = e.target.value; renderMain(); });
  $('#list').addEventListener('change', function (e) {
    if (e.target.dataset.act !== 'status') return;
    setStatus(find(e.target.closest('.row').dataset.id), e.target.value);
  });
  $('#list').addEventListener('click', function (e) {
    if (e.target.closest('[data-stop], a, [data-done], input, textarea')) return;
    var st = e.target.closest('[data-stage]'); if (st) { setStatus(find(e.target.closest('.row').dataset.id), st.dataset.stage); return; }
    var fu = e.target.closest('[data-fu]'); if (fu) { var it0 = find(e.target.closest('.row').dataset.id), before0 = snapshot(); if (+fu.dataset.fu) { var dd = new Date(todayISO() + 'T00:00:00'); dd.setDate(dd.getDate() + +fu.dataset.fu); it0.followUp = isoOf(dd); } else it0.followUp = ''; save(); render(); toast(it0.followUp ? 'Follow up on ' + fmt(it0.followUp) : 'Follow-up cleared', function () { restore(before0); }); return; }
    var r = e.target.closest('.row'); if (!r) return;
    if (e.target.closest('[data-act=edit]')) { openForm(find(r.dataset.id)); return; }
    if (e.target.closest('[data-act=toggle]')) { state.open[r.dataset.id] = !state.open[r.dataset.id]; r.classList.toggle('open'); }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-done],[data-applied],[data-snooze],[data-open],#todo-more'); if (!b) return;
    if (b.id === 'todo-more') { state.showAllTodo = !state.showAllTodo; renderTodo(); return; }
    var it = find(b.dataset.done || b.dataset.applied || b.dataset.snooze || b.dataset.open); if (!it) return;
    var before = snapshot();
    if (b.dataset.done) { var a = it.nextAction; it.nextAction = ''; save(); render(); toast('Done: ' + a, function () { restore(before); }); }
    else if (b.dataset.applied) { setStatus(it, 'applied'); }
    else if (b.dataset.snooze) { var d = new Date(todayISO() + 'T00:00:00'); d.setDate(d.getDate() + 7); it.followUp = isoOf(d); save(); render(); toast('Next follow-up in 7 days', function () { restore(before); }); }
    else openForm(it);
  });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'goal') return;
    var g = Math.max(1, Math.min(99, +e.target.value || 10)); state.goal = g; setPref('goal', g); renderHero();
  });
  var saveTimer;
  $('#list').addEventListener('input', function (e) {
    var f = e.target.dataset.field; if (!f) return;
    var r = e.target.closest('.row'), it = find(r.dataset.id); it[f] = e.target.value; save();
    var s = r.querySelector('.saved'); clearTimeout(saveTimer);
    if (s) { s.textContent = 'Saving…'; saveTimer = setTimeout(function () { s.textContent = 'Saved ✓'; }, 400); }
  });
  $('#list').addEventListener('focusout', function (e) {
    if (e.target.dataset.field === 'nextAction') { renderHero(); renderTodo(); var r = e.target.closest('.row'); if (r) { var it = find(r.dataset.id), next = r.nextSibling; r.outerHTML = row(it, 99); } }
  });
  $('#list').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.field === 'nextAction') e.target.blur(); });
  function srcFromUrl(u) { return /linkedin\./i.test(u) ? 'LinkedIn' : /bdjobs\./i.test(u) ? 'Bdjobs' : /teletalk\./i.test(u) ? 'Teletalk (govt)' : /forms\.gle|docs\.google/i.test(u) ? 'Google Form' : u ? 'Company site' : ''; }
  $('#quick').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target.elements, link = f.qlink.value.trim(), co = f.qco.value.trim(), ro = f.qrole.value.trim(), st = f.qstatus.value;
    if (!co || !ro) { (co ? f.qrole : f.qco).focus(); toast('Add a company and a role'); return; }
    var v = { id: uid(), company: co, role: ro, link: safeUrl(link) || '', source: srcFromUrl(link), status: st, applied: st === 'applied' ? todayISO() : '', history: [{ status: st, date: todayISO() }] };
    if (st === 'applied') { var d = new Date(todayISO() + 'T00:00:00'); d.setDate(d.getDate() + 14); v.followUp = isoOf(d); }
    state.items.push(v); save(); e.target.reset(); f.qstatus.value = st; render();
    toast('Added ' + co + (st === 'applied' ? ' · follow-up in 2 weeks' : ''), function () { state.items = state.items.filter(function (x) { return x !== v; }); save(); render(); });
    f.qlink.focus();
  });
  $('#quick-more').addEventListener('click', function () {
    var f = $('#quick').elements; openForm(null, { company: f.qco.value.trim(), role: f.qrole.value.trim(), link: f.qlink.value.trim(), source: srcFromUrl(f.qlink.value.trim()), status: f.qstatus.value, applied: f.qstatus.value === 'applied' ? todayISO() : '' });
  });
  $('#sort').value = state.sort;
  $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; setPref('sort', state.sort); renderMain(); });
  $('#work').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (!b) return; state.work = b.dataset.w; this.querySelectorAll('[data-w]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); renderMain(); });
  $('#fab').addEventListener('click', function () { if (!$('#quick').offsetParent) { openForm(null); return; } $('#quick').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); setTimeout(function () { $('#quick').elements.qlink.focus(); }, 350); });
  function doExport() {
    var blob = new Blob([JSON.stringify({ app: 'shortlist', version: 1, items: state.items }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'shortlist-' + todayISO() + '.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    setPref('lastExport', todayISO()); renderTodo(); toast('Backup saved to your Downloads');
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-export]')) doExport();
    if (e.target.closest('#ins-toggle')) { state.showInsights = !state.showInsights; setPref('insights', state.showInsights ? '1' : '0'); renderInsights(); }
  });
  $('#export').addEventListener('click', function () { doExport(); });
  $('#import').addEventListener('change', function (e) {
    var file = e.target.files[0]; if (!file) return;
    file.text().then(function (t) {
      var d = JSON.parse(t); var items = Array.isArray(d) ? d : d.items;
      if (!Array.isArray(items)) throw new Error('bad file');
      var before = snapshot();
      state.items = items.filter(function (i) { return i && i.company && i.role; }).map(function (i) {
        return Object.assign({ id: uid(), status: 'applied', history: [] }, i, { status: byId[i.status] ? i.status : 'applied' });
      });
      save(); render(); toast('Restored ' + state.items.length + ' jobs from your backup', function () { restore(before); });
    }).catch(function () { toast('That file is not a Shortlist backup.'); });
    e.target.value = '';
  });
  function themeNow() { return document.documentElement.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  $('#theme').addEventListener('click', function () { var t = themeNow() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; setPref('theme', t); });
  if (!document.documentElement.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';

  document.querySelector('.views').addEventListener('click', function (e) { var b = e.target.closest('.view'); if (b) setView(b.dataset.v); });
  window.addEventListener('resize', placeInk);
  var dragId = null;
  document.addEventListener('dragstart', function (e) { var m = e.target.closest && e.target.closest('.mini'); if (!m) return; dragId = m.dataset.id; m.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
  document.addEventListener('dragend', function (e) { var m = e.target.closest && e.target.closest('.mini'); if (m) m.classList.remove('dragging'); document.querySelectorAll('.col.over').forEach(function (c) { c.classList.remove('over'); }); });
  $('#board').addEventListener('dragover', function (e) { var c = e.target.closest('.col'); if (!c) return; e.preventDefault(); document.querySelectorAll('.col.over').forEach(function (x) { if (x !== c) x.classList.remove('over'); }); c.classList.add('over'); });
  $('#board').addEventListener('drop', function (e) { var c = e.target.closest('.col'); if (!c || !dragId) return; e.preventDefault(); setStatus(find(dragId), c.dataset.status); dragId = null; });
  ['#board', '#timeline', '#upcoming'].forEach(function (sel) { $(sel).addEventListener('click', function (e) { if (e.target.closest('a')) return; var m = e.target.closest('.mini, .evc'); if (m) openForm(find(m.dataset.id)); }); });
  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input,textarea,select') || dlg.open) return;
    if (e.key === 'n') { e.preventDefault(); $('#quick').elements.qlink.focus(); }
    if (e.key === '/') { e.preventDefault(); $('#search').focus(); }
  });

  setView(state.view);
  if (!reduce) document.querySelectorAll('.num b').forEach(function (b) { var to = +b.dataset.n, t0 = performance.now(); if (!to) return; (function step(t) { var p = Math.min(1, (t - t0) / 700); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); })(t0); });
})();
