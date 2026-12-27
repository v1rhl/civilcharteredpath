/* Project planner: a simplified MS Project-style programme with task lists, people and a leave tracker.
   - A project is a list of tasks in outline order. A task has a duration in working days (0 makes a milestone),
     an optional "start no earlier than" date, links to other tasks (FS, SS or FF, with a lag in working days),
     the people assigned and a % complete. A task with indented tasks under it is a summary task and rolls them up.
   - Scheduling is a forward pass from the project start over working days (the chosen week, minus UK bank holidays
     worked out by rule, minus any extra closure days). A backward pass gives total float and the critical path.
   - People and their leave are shared by every project. A task whose people are on leave during it is flagged, and
     with "Schedule around leave" on, the task skips the days its people are away.
   - Task lists are simple checklists. An item, or a whole list, can be put into the programme; it then stays linked:
     ticking the item marks the task 100% and the other way round, and name, owner and days follow each other.
   - Everything is kept in this browser (localStorage "cp-programme"); a planner file (.json) saves and opens it,
     and the programme exports to CSV, Excel, PNG and print/PDF through CPExport. */
(function () {
  "use strict";
  window.CP_TOOLS = (window.CP_TOOLS || []).concat([{ id: "programme", label: "Project planner", group: "manage", blurb: "A simple programme like MS Project: tasks, links and a Gantt chart, with task lists, people and a leave tracker built in. Saved in this browser." }]);

  var root = document.getElementById("view-programme"), app = document.getElementById("pg-app");
  if (!root || !app) return;

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { v = parseFloat(String(v).replace(/[^\d.\-]/g, "")); return isFinite(v) ? v : d; }
  var DAY = 864e5, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function dn(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / DAY); }
  function d2n(s) { var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return p ? dn(+p[1], +p[2], +p[3]) : null; }
  function n2d(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function ymd(n) { var d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
  function dow(n) { return (((n + 4) % 7) + 7) % 7; } /* 1 Jan 1970 was a Thursday */
  function fd(n) { if (n == null) return ""; var a = ymd(n); return a[2] + " " + MON[a[1] - 1] + " " + String(a[0]).slice(2); }
  function fdl(n) { var a = ymd(n); return WD[dow(n)] + " " + a[2] + " " + MON[a[1] - 1] + " " + a[0]; }
  function todayN() { var d = new Date(); return dn(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function mondayOf(n) { return n - ((dow(n) + 6) % 7); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function fmtDays(v) { return (Math.round(v * 10) / 10) + (v === 1 ? " day" : " days"); }
  function initials(name) { var p = String(name || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }

  /* ---------- UK bank holidays, by rule (one-off extra days go in "Extra closure days") ---------- */
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      x = h + l - 7 * m + 114;
    return dn(y, Math.floor(x / 31), (x % 31) + 1);
  }
  function firstMon(y, m) { var n = dn(y, m, 1); while (dow(n) !== 1) n++; return n; }
  function lastMon(y, m) { var n = dn(y, m + 1, 1) - 1; while (dow(n) !== 1) n--; return n; }
  function subst(n, taken) { while (dow(n) === 0 || dow(n) === 6 || taken.indexOf(n) > -1) n++; return n; }
  function bankHols(y, region) {
    if (region === "none") return [];
    var e = easter(y), ny = subst(dn(y, 1, 1), []), xmas = subst(dn(y, 12, 25), []), box = subst(dn(y, 12, 26), [xmas]), out;
    if (region === "sc") out = [ny, subst(dn(y, 1, 2), [ny]), e - 2, firstMon(y, 5), lastMon(y, 5), firstMon(y, 8), subst(dn(y, 11, 30), []), xmas, box];
    else {
      out = [ny, e - 2, e + 1, firstMon(y, 5), lastMon(y, 5), lastMon(y, 8), xmas, box];
      if (region === "ni") out.push(subst(dn(y, 3, 17), []), subst(dn(y, 7, 12), []));
    }
    return out;
  }
  var REGIONS = [["ew", "England and Wales"], ["sc", "Scotland"], ["ni", "Northern Ireland"], ["none", "No bank holidays"]];

  /* ---------- state ---------- */
  var KEY = "cp-programme";
  var LEAVE_TYPES = [["annual", "Annual leave"], ["sick", "Sick"], ["training", "Training"], ["other", "Other / away"]];
  var COLOURS = ["#0b4f6c", "#137a37", "#a0522d", "#6a4c93", "#c0304f", "#0a7096", "#8c6100", "#4a6b3a"];
  var S;
  function blankProject(name, start) { return { id: uid(), name: name || "Untitled project", start: start || n2d(mondayOf(todayN()) + 7), aroundLeave: false, crit: true, tasks: [], lists: [] }; }
  function seed() {
    var mon = mondayOf(todayN()) + 7, A = uid(), B = uid();
    var P = blankProject("Example: drainage design", n2d(mon));
    var ids = []; for (var i = 0; i < 11; i++) ids.push(uid());
    function T(i, name, dur, lvl, preds, res, pct) { return { id: ids[i], name: name, dur: dur, lvl: lvl, preds: (preds || []).map(function (p) { return typeof p === "number" ? { id: ids[p], t: "FS", lag: 0 } : { id: ids[p[0]], t: p[1], lag: p[2] || 0 }; }), res: res || [], pct: pct || 0, snet: null, note: "" }; }
    P.tasks = [
      T(0, "Design", 0, 0), T(1, "Topographical survey and utilities search", 5, 1, [], [A], 40), T(2, "Ground investigation desk study", 4, 1, [[1, "SS", 2]], [B]),
      T(3, "Drainage strategy", 8, 1, [1, 2], [A]), T(4, "Hydraulic model", 6, 1, [3], [B]), T(5, "Drawings for comment", 5, 1, [4], [A, B]),
      T(6, "Design review with client", 0, 1, [5]),
      T(7, "Approvals", 0, 0), T(8, "Section 104 submission", 2, 1, [6], [A]), T(9, "Adopter's technical review", 20, 1, [8]), T(10, "Technical approval", 0, 1, [9])
    ];
    P.budget = {}; P.budget[ids[0]] = {}; P.budget[ids[0]][A] = 150; P.budget[ids[0]][B] = 110; P.budget[ids[7]] = {}; P.budget[ids[7]][A] = 15; P.budget[ids[7]][B] = 8;
    P.lists = [
      { id: uid(), name: "Design checks", tid: null, items: [
        { id: uid(), text: "Check outfall levels against survey", done: false, owner: A, days: 1, tid: null },
        { id: uid(), text: "Run exceedance flow routes", done: false, owner: B, days: 2, tid: null },
        { id: uid(), text: "Designer's risk register updated", done: true, owner: A, days: 1, tid: null }
      ] },
      { id: uid(), name: "Before the review", tid: null, items: [
        { id: uid(), text: "Send drawings to client a week ahead", done: false, owner: A, days: 0, tid: null },
        { id: uid(), text: "Book meeting room", done: false, owner: "", days: 0, tid: null }
      ] }
    ];
    /* leave that lands on working days: Sam away midweek in week 4, Alex on a CPD day in week 2 */
    var lv1 = mon + 23, lv2 = mon + 10;
    S = { team: { region: "ew", workDays: [1, 2, 3, 4, 5], extra: [] } };
    while (!W(lv1) || !W(lv1 + 1) || !W(lv1 + 2)) lv1++;
    lv2 = nextW(lv2, W);
    return {
      v: 1, cur: P.id, projects: [P],
      team: { region: "ew", workDays: [1, 2, 3, 4, 5], extra: [], yearStart: 1,
        people: [{ id: A, name: "Alex Morgan", role: "Graduate engineer", colour: COLOURS[0], allowance: 25, rate: 55, hpd: 7.5 }, { id: B, name: "Sam Patel", role: "Senior engineer", colour: COLOURS[1], allowance: 27, rate: 85, hpd: 7.5 }],
        leave: [{ id: uid(), pid: B, from: n2d(lv1), to: n2d(lv1 + 2), type: "annual", half: "", note: "" }, { id: uid(), pid: A, from: n2d(lv2), to: n2d(lv2), type: "training", half: "", note: "CPD day" }] },
      ui: { tab: "programme", zoom: "week" }
    };
  }
  function fix(s) {
    if (!s || !Array.isArray(s.projects)) return null;
    s.team = s.team || {}; var t = s.team;
    t.people = Array.isArray(t.people) ? t.people : []; t.leave = Array.isArray(t.leave) ? t.leave : []; t.extra = Array.isArray(t.extra) ? t.extra : [];
    t.workDays = Array.isArray(t.workDays) && t.workDays.length ? t.workDays : [1, 2, 3, 4, 5]; t.region = t.region || "ew"; t.yearStart = t.yearStart || 1;
    s.projects.forEach(function (p) { p.tasks = Array.isArray(p.tasks) ? p.tasks : []; p.lists = Array.isArray(p.lists) ? p.lists : []; p.budget = p.budget && typeof p.budget === "object" ? p.budget : {}; p.tasks.forEach(function (k) { k.preds = k.preds || []; k.res = k.res || []; k.lvl = k.lvl || 0; }); });
    if (!s.projects.length) s.projects.push(blankProject());
    if (!s.projects.some(function (p) { return p.id === s.cur; })) s.cur = s.projects[0].id;
    s.ui = s.ui || {}; s.ui.tab = s.ui.tab || "programme"; s.ui.zoom = s.ui.zoom || "week";
    return s;
  }
  try { S = fix(JSON.parse(localStorage.getItem(KEY))); } catch (e) { S = null; }
  if (!S) S = seed();
  if (S.ui.compact == null) S.ui.compact = window.innerWidth < 760;
  var UI = { sel: [], month: null, leaveEdit: null, dialog: null, flash: "" };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { flash("Couldn't save in this browser. Use Save file to keep a copy."); } }
  function cur() { for (var i = 0; i < S.projects.length; i++) if (S.projects[i].id === S.cur) return S.projects[i]; return S.projects[0]; }
  function person(id) { for (var i = 0; i < S.team.people.length; i++) if (S.team.people[i].id === id) return S.team.people[i]; return null; }
  function pname(id) { var p = person(id); return p ? p.name : ""; }

  /* ---------- calendar ---------- */
  var HOLC = { key: "", years: {} };
  function holSet(y) {
    var k = S.team.region + "|" + S.team.extra.join(",");
    if (!HOLC || HOLC.key !== k) HOLC = { key: k, years: {} };
    if (!HOLC.years[y]) {
      var set = {}; bankHols(y, S.team.region).forEach(function (n) { set[n] = "Bank holiday"; });
      S.team.extra.forEach(function (x) { var n = d2n(x.date || x); if (n != null && ymd(n)[0] === y) set[n] = x.name || "Closure day"; });
      HOLC.years[y] = set;
    }
    return HOLC.years[y];
  }
  function holName(n) { return holSet(ymd(n)[0])[n] || ""; }
  function W(n) { return S.team.workDays.indexOf(dow(n)) > -1 && !holSet(ymd(n)[0])[n]; }
  var LIM = 4000;
  function nextW(n, cal) { for (var i = 0; i < LIM && !cal(n); i++) n++; return n; }
  function prevW(n, cal) { for (var i = 0; i < LIM && !cal(n); i++) n--; return n; }
  function endFrom(s, d, cal) { if (d <= 0) return s; var c = 0, n = s; for (var i = 0; i < LIM * 3; i++, n++) if (cal(n) && ++c >= d) return n + 1; return n; }
  function startFrom(e, d, cal) { if (d <= 0) return e; var c = 0, n = e - 1; for (var i = 0; i < LIM * 3; i++, n--) if (cal(n) && ++c >= d) return n; return n; }
  function shiftW(n, lag) {
    var k;
    if (lag > 0) { n = nextW(n, W); for (k = 0; k < lag; k++) n = nextW(n + 1, W); }
    else if (lag < 0) { for (k = 0; k < -lag; k++) n = prevW(n - 1, W); }
    return n;
  }
  function countW(a, b, cal) { var c = 0; for (var n = a; n < b; n++) if ((cal || W)(n)) c++; return c; }
  function leaveMap() {
    var M = {};
    S.team.leave.forEach(function (l) {
      var a = d2n(l.from), b = d2n(l.to); if (a == null) return; if (b == null || b < a) b = a;
      var m = M[l.pid] || (M[l.pid] = {});
      for (var n = a; n <= b && n - a < 400; n++) m[n] = { l: l, half: a === b && l.half ? l.half : "" };
    });
    return M;
  }
  function leaveDays(l) { var a = d2n(l.from), b = d2n(l.to); if (a == null) return 0; if (b == null || b < a) b = a; if (a === b && l.half) return W(a) ? 0.5 : 0; return countW(a, b + 1); }

  /* ---------- scheduling ---------- */
  function calc(P) {
    var T = P.tasks, byId = {}, I = {}, stack = [], LM = leaveMap();
    T.forEach(function (t, i) { byId[t.id] = t; I[t.id] = { i: i, parent: null, kids: [], sum: false }; });
    T.forEach(function (t, i) {
      t.lvl = i === 0 ? 0 : clamp(t.lvl || 0, 0, T[i - 1].lvl + 1);
      while (stack.length && stack[stack.length - 1].lvl >= t.lvl) stack.pop();
      var par = stack[stack.length - 1];
      if (par) { I[t.id].parent = par.id; I[par.id].kids.push(t.id); I[par.id].sum = true; }
      stack.push(t);
    });
    function anc(id) { var out = [], p = I[id].parent; while (p) { out.push(p); p = I[p].parent; } return out; }
    function leavesOf(id) { return I[id].sum ? [].concat.apply([], I[id].kids.map(leavesOf)) : [id]; }
    var leaves = T.filter(function (t) { return !I[t.id].sum; }).map(function (t) { return t.id; });
    var inE = {}, outE = {}, edges = [];
    leaves.forEach(function (id) { inE[id] = []; outE[id] = []; });
    leaves.forEach(function (id) {
      var a = anc(id), links = [];
      [id].concat(a).forEach(function (x) { (byId[x].preds || []).forEach(function (l) { links.push(l); }); });
      links.forEach(function (l) {
        if (!byId[l.id] || l.id === id || a.indexOf(l.id) > -1) return;
        leavesOf(l.id).forEach(function (p) {
          if (p === id) return;
          var e = { from: p, to: id, t: l.t || "FS", lag: l.lag || 0 }; edges.push(e); inE[id].push(e); outE[p].push(e);
        });
      });
    });
    var deg = {}, order = [], q = [], seen = {};
    leaves.forEach(function (id) { deg[id] = inE[id].length; if (!deg[id]) q.push(id); });
    while (q.length) { var id = q.shift(); order.push(id); seen[id] = 1; outE[id].forEach(function (e) { if (--deg[e.to] === 0) q.push(e.to); }); }
    var cycle = leaves.filter(function (id) { return !seen[id]; });
    cycle.forEach(function (id) { I[id].cycle = true; order.push(id); });

    var p0 = d2n(P.start) || todayN();
    function calOf(t) {
      if (!P.aroundLeave || !(t.res || []).length) return W;
      return function (n) { return W(n) && !t.res.some(function (pid) { var m = LM[pid]; return m && m[n] && !m[n].half; }); };
    }
    order.forEach(function (id) {
      var t = byId[id], R = I[id], cal = calOf(t), D = Math.max(0, Math.round(num(t.dur, 1)));
      var es = p0; if (t.snet && d2n(t.snet) != null) es = Math.max(es, d2n(t.snet));
      es = nextW(es, cal);
      inE[id].forEach(function (e) {
        var p = I[e.from]; if (p.es == null) return;
        var c = e.t === "SS" ? nextW(shiftW(p.es, e.lag), cal) : e.t === "FF" ? nextW(startFrom(shiftW(p.ef, e.lag), D, cal), cal) : nextW(shiftW(p.ef, e.lag), cal);
        if (c > es) es = c;
      });
      R.es = es; R.ef = D ? endFrom(es, D, cal) : es; R.dur = D; R.pct = clamp(num(t.pct, 0), 0, 100);
    });
    for (var i = T.length - 1; i >= 0; i--) {
      var R = I[T[i].id]; if (!R.sum) continue;
      var es = Infinity, ef = -Infinity, w = 0, pw = 0;
      R.kids.forEach(function (k) { var K = I[k]; if (K.es < es) es = K.es; if (K.ef > ef) ef = K.ef; var kw = Math.max(1, K.dur); w += kw; pw += kw * K.pct; });
      R.es = es; R.ef = ef; R.dur = countW(es, ef); R.pct = w ? pw / w : 0;
    }
    var lo = Infinity, hi = -Infinity;
    leaves.forEach(function (id) { if (I[id].es < lo) lo = I[id].es; if (I[id].ef > hi) hi = I[id].ef; });
    if (!leaves.length) { lo = p0; hi = p0; }
    /* total float, counted in working days of the team calendar */
    var idx = [], c = 0; for (var n = lo; n <= hi; n++) { idx.push(c); if (W(n)) c++; }
    function wi(n) { return idx[clamp(n - lo, 0, idx.length - 1)]; }
    var E = wi(hi);
    order.slice().reverse().forEach(function (id) {
      var R = I[id], d = wi(R.ef) - wi(R.es), lf = E;
      outE[id].forEach(function (e) {
        var X = I[e.to]; if (X.lf == null) return;
        var v = e.t === "SS" ? X.ls - e.lag + d : e.t === "FF" ? X.lf - e.lag : X.ls - e.lag;
        if (v < lf) lf = v;
      });
      R.lf = lf; R.ls = lf - d; R.float = lf - wi(R.ef); R.crit = R.float <= 0;
    });
    /* leave clashes and loading */
    var load = {};
    leaves.forEach(function (id) {
      var t = byId[id], R = I[id], cal = calOf(t); R.clash = [];
      (t.res || []).forEach(function (pid) {
        var m = LM[pid], k = 0, days = [];
        for (var n = R.es; n < R.ef; n++) {
          if (!cal(n)) continue; /* skipped days (weekends, holidays, and leave when scheduling around it) */
          if (m && m[n]) { k += m[n].half ? 0.5 : 1; days.push(n); }
          var L = load[pid] || (load[pid] = {}); L[n] = (L[n] || 0) + 1;
        }
        if (k) R.clash.push({ pid: pid, days: k, from: days[0], to: days[days.length - 1] });
      });
    });
    return { I: I, byId: byId, leaves: leaves, cycle: cycle, lo: lo, hi: hi, load: load, LM: LM, anc: anc, leavesOf: leavesOf, calOf: calOf };
  }

  /* ---------- links typed as row numbers: "2, 3SS+1, 5FF-2" ---------- */
  function predText(P, t) {
    return (t.preds || []).map(function (l) {
      var i = -1; P.tasks.some(function (x, j) { if (x.id === l.id) { i = j; return true; } return false; });
      if (i < 0) return "";
      return (i + 1) + (l.t && l.t !== "FS" ? l.t : (l.lag ? "FS" : "")) + (l.lag ? (l.lag > 0 ? "+" : "") + l.lag + "d" : "");
    }).filter(Boolean).join(", ");
  }
  function parsePreds(P, t, s) {
    var out = [], bad = [];
    String(s || "").split(/[,;]+/).forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = /^(\d+)\s*(FS|SS|FF)?\s*(?:([+-])\s*(\d+)\s*(?:d|days?)?)?$/i.exec(part);
      var k = m && P.tasks[+m[1] - 1];
      if (!k || k.id === t.id) { bad.push(part); return; }
      out.push({ id: k.id, t: (m[2] || "FS").toUpperCase(), lag: m[3] ? (m[3] === "-" ? -1 : 1) * +m[4] : 0 });
    });
    return { preds: out, bad: bad };
  }

  /* ---------- outline editing ---------- */
  function blockEnd(T, i) { var j = i + 1; while (j < T.length && T[j].lvl > T[i].lvl) j++; return j; }
  function idxOf(P, id) { for (var i = 0; i < P.tasks.length; i++) if (P.tasks[i].id === id) return i; return -1; }
  function newTask(name, dur, lvl) { return { id: uid(), name: name || "", dur: dur == null ? 1 : dur, lvl: lvl || 0, preds: [], res: [], pct: 0, snet: null, note: "" }; }
  function insertTask(P, t) {
    var T = P.tasks, s = UI.sel.length ? idxOf(P, UI.sel[UI.sel.length - 1]) : -1;
    if (s < 0) { t.lvl = T.length ? T[T.length - 1].lvl : 0; if (T.length && isSummaryAt(T, T.length - 1)) t.lvl = T[T.length - 1].lvl; T.push(t); }
    else {
      var at = T[s], isSum = isSummaryAt(T, s);
      if (isSum && !at.collapsed) { t.lvl = at.lvl + 1; T.splice(s + 1, 0, t); }
      else { t.lvl = at.lvl; T.splice(blockEnd(T, s), 0, t); }
    }
    UI.sel = [t.id];
    return t;
  }
  function isSummaryAt(T, i) { return i + 1 < T.length && T[i + 1].lvl > T[i].lvl; }
  function shiftLevel(P, id, d) {
    var T = P.tasks, i = idxOf(P, id); if (i < 0) return;
    var j = blockEnd(T, i), t = T[i];
    if (d > 0 && (i === 0 || T[i - 1].lvl < t.lvl)) return;
    if (d < 0 && t.lvl === 0) return;
    for (var k = i; k < j; k++) T[k].lvl += d;
  }
  function moveBlock(P, id, d) {
    var T = P.tasks, i = idxOf(P, id); if (i < 0) return;
    var j = blockEnd(T, i), lvl = T[i].lvl, block;
    if (d < 0) {
      var k = i - 1; if (k < 0) return;
      while (k > 0 && T[k].lvl > lvl) k--;
      if (T[k].lvl < lvl) return;
      block = T.splice(i, j - i); Array.prototype.splice.apply(T, [k, 0].concat(block));
    } else {
      if (j >= T.length || T[j].lvl < lvl) return;
      var m = blockEnd(T, j), next = T.splice(j, m - j); Array.prototype.splice.apply(T, [i, 0].concat(next));
    }
  }
  function deleteTasks(P, ids) {
    var T = P.tasks, kill = {};
    ids.forEach(function (id) { var i = idxOf(P, id); if (i < 0) return; for (var k = i, j = blockEnd(T, i); k < j; k++) kill[T[k].id] = 1; });
    P.tasks = T.filter(function (t) { return !kill[t.id]; });
    P.tasks.forEach(function (t) { t.preds = t.preds.filter(function (l) { return !kill[l.id]; }); });
    P.lists.forEach(function (L) { if (kill[L.tid]) L.tid = null; L.items.forEach(function (it) { if (kill[it.tid]) it.tid = null; }); });
    UI.sel = [];
  }

  /* ---------- task list <-> programme links ---------- */
  function itemFor(P, tid) { var out = null; P.lists.forEach(function (L) { L.items.forEach(function (it) { if (it.tid === tid) out = it; }); }); return out; }
  function syncFromTask(P, t) {
    var it = itemFor(P, t.id); if (!it) return;
    it.text = t.name; it.done = num(t.pct, 0) >= 100; it.owner = t.res[0] || ""; if (num(t.dur, 0) > 0) it.days = num(t.dur, 0);
  }
  function syncFromItem(P, it) {
    if (!it.tid) return; var i = idxOf(P, it.tid); if (i < 0) { it.tid = null; return; }
    var t = P.tasks[i]; t.name = it.text;
    if (it.done) t.pct = 100; else if (num(t.pct, 0) >= 100) t.pct = 0;
    if (it.owner) { if (t.res[0] !== it.owner) t.res = [it.owner].concat(t.res.filter(function (r) { return r !== it.owner; })); } else t.res = t.res.slice(1);
    if (it.days > 0) t.dur = it.days;
  }
  function addListToProgramme(P, L, items, chain) {
    var T = P.tasks, si = L.tid ? idxOf(P, L.tid) : -1;
    if (si < 0) { var s = newTask(L.name || "Task list", 0, 0); T.push(s); L.tid = s.id; si = T.length - 1; }
    var lvl = T[si].lvl + 1, at = blockEnd(T, si), prev = null, added = 0;
    if (chain) for (var k = si + 1; k < at; k++) if (T[k].lvl === lvl) prev = T[k];
    items.forEach(function (it) {
      if (it.tid && idxOf(P, it.tid) > -1) { if (chain) prev = P.tasks[idxOf(P, it.tid)]; return; }
      var t = newTask(it.text, it.days > 0 ? it.days : 1, lvl);
      t.res = it.owner ? [it.owner] : []; t.pct = it.done ? 100 : 0;
      if (chain && prev) t.preds = [{ id: prev.id, t: "FS", lag: 0 }];
      T.splice(at++, 0, t); it.tid = t.id; prev = t; added++;
    });
    T[idxOf(P, L.tid)].collapsed = false;
    return added;
  }

  /* ---------- stage templates: typical tasks for each stage of a UK civils scheme ----------
     Each task is [name, working days, follows]. follows lists earlier tasks in the same stage by index (0-based),
     optionally as [index, "SS"|"FF", lag]; left out, a task follows the one before it. A stage's first task follows
     the last task already in the programme. Durations are only a starting point: change them to suit the job. */
  var STAGES = [
    { key: "feas", name: "Feasibility and optioneering", tasks: [
      ["Inception meeting and client brief", 2], ["Desk study: records, mapping, existing information", 5], ["Site walkover", 1, [[1, "SS", 2]]],
      ["Constraints plan (utilities, environment, heritage, flood)", 4, [1, 2]], ["Develop long list of options", 5], ["Sift to short list", 2],
      ["Options appraisal: cost, carbon, risk, programme", 6], ["Feasibility and options report", 4], ["Client decision on preferred option", 0]] },
    { key: "concept", name: "Concept design", tasks: [
      ["Topographical survey", 10], ["Utilities survey (PAS 128)", 10, [[0, "SS", 0]]], ["Concept design of preferred option", 10, [[0, "SS", 5]]],
      ["Designer's risk assessment (CDM)", 2, [2]], ["Order of cost estimate", 3, [2]], ["Stakeholder and public consultation", 10, [2]],
      ["Concept design report", 4, [3, 4]], ["Concept design sign-off", 0, [5, 6]]] },
    { key: "outline", name: "Outline design", tasks: [
      ["Ground investigation scope and procurement", 8], ["Ground investigation on site", 15], ["GI factual and interpretive reports", 15],
      ["Outline design calculations", 15, [[1, "SS", 0]]], ["Outline drawings", 10, [[3, "SS", 5]]], ["Environmental assessment and planning input", 15, [[3, "SS", 0]]],
      ["Update cost estimate and risk register", 5, [4]], ["Planning and consents application", 5, [4, 5]], ["Outline design review", 0, [2, 6, 7]]] },
    { key: "detailed", name: "Detailed design", tasks: [
      ["Detailed design calculations", 20], ["Detailed drawings", 20, [[0, "SS", 10]]], ["Specification and schedules", 10, [[1, "SS", 10]]],
      ["Bill of quantities", 10, [[1, "FF", 5]]], ["Design check (independent / Category check)", 10, [1]], ["Technical approval (AIP and design certificate)", 15, [4]],
      ["Statutory approvals (e.g. S104, S278, ordinary watercourse consent)", 40, [[1, "SS", 5]]], ["Construction drawings issued (IFC)", 0, [2, 3, 5, 6]]] },
    { key: "tender", name: "Tender and award", tasks: [
      ["Prepare tender documents", 10], ["Tender period", 20], ["Tender queries and clarifications", 15, [[1, "SS", 3]]],
      ["Tender assessment and report", 10, [1]], ["Contract award", 0]] },
    { key: "construct", name: "Construction", tasks: [
      ["Mobilisation and site set-up", 10], ["Site clearance and enabling works", 10], ["Earthworks", 25], ["Drainage", 30, [[2, "SS", 10]]],
      ["Structures", 40, [[2, "SS", 5]]], ["Kerbs, pavements and surfacing", 20, [2, [3, "FF", 5]]], ["Finishes, fencing, signs and lines", 10, [4, 5]],
      ["Testing and commissioning", 5], ["Practical completion", 0]] },
    { key: "handover", name: "Handover and close-out", tasks: [
      ["Snagging", 10], ["As-built drawings and health and safety file", 15, [[0, "SS", 0]]], ["Adoption and handover to the client or adopting authority", 10, [1]],
      ["Defects correction period (about a year)", 250, [[0, "SS", 0]]], ["End of defects period", 0, [2, 3]]] }
  ];
  function addStage(P, key) {
    var st = STAGES.filter(function (x) { return x.key === key; })[0]; if (!st) return 0;
    var T = P.tasks, prev = T.length ? T[T.length - 1] : null, sum = newTask(st.name, 0, 0), ids = [];
    T.push(sum);
    st.tasks.forEach(function (d, i) {
      var t = newTask(d[0], d[1], 1);
      var f = d[2] || (i ? [i - 1] : []);
      t.preds = f.map(function (x) { return typeof x === "number" ? { id: ids[x], t: "FS", lag: 0 } : { id: ids[x[0]], t: x[1], lag: x[2] || 0 }; });
      if (!i && prev) t.preds.push({ id: prev.id, t: "FS", lag: 0 });
      ids.push(t.id); T.push(t);
    });
    return st.tasks.length;
  }

  /* ---------- app shell ---------- */
  var TABS = [["programme", "Programme"], ["lists", "Task lists"], ["budget", "Budget hours"], ["people", "People"], ["leave", "Leave"]];
  function flash(msg) { UI.flash = msg; var el = document.getElementById("pg-flash"); if (el) el.textContent = msg; }
  function render() {
    var P = cur(), focus = rememberFocus();
    app.innerHTML =
      '<div class="pg-projbar">' +
        '<label class="pg-f"><span class="pg-lab">Project</span><select data-a="proj">' + S.projects.map(function (p) { return '<option value="' + p.id + '"' + (p.id === P.id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label>" +
        '<label class="pg-f pg-grow"><span class="pg-lab">Name</span><input type="text" data-a="pname" value="' + esc(P.name) + '"></label>' +
        '<label class="pg-f"><span class="pg-lab">Project start</span><input type="date" data-a="pstart" value="' + esc(P.start) + '"></label>' +
        '<div class="pg-btns"><button type="button" class="pg-btn" data-a="newproj">New project</button><button type="button" class="pg-btn" data-a="newtpl" title="A new project with every stage, from feasibility to the end of the defects period">New from stages</button><button type="button" class="pg-btn" data-a="dupproj">Duplicate</button>' +
        '<button type="button" class="pg-btn danger" data-a="delproj">' + (UI.confirm === "delproj" ? "Click again to delete" : "Delete") + "</button></div>" +
      "</div>" +
      '<div class="pg-tabrow"><div class="pg-tabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.ui.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div class="pg-btns"><button type="button" class="pg-btn" data-a="savefile" title="Download everything as a planner file you can open again">Save file</button><button type="button" class="pg-btn" data-a="openfile">Open file</button><input type="file" accept=".json,application/json" data-a="file" hidden></div></div>' +
      '<p class="pg-flash small" id="pg-flash" aria-live="polite">' + esc(UI.flash) + "</p>" +
      '<div class="pg-pane" id="pg-pane"></div>' + (UI.dialog ? dialogHtml(P) : "");
    var pane = document.getElementById("pg-pane");
    if (S.ui.tab === "programme") pane.innerHTML = progHtml(P);
    else if (S.ui.tab === "lists") pane.innerHTML = listsHtml(P);
    else if (S.ui.tab === "people") pane.innerHTML = peopleHtml(P);
    else if (S.ui.tab === "budget") pane.innerHTML = budgetHtml(P);
    else pane.innerHTML = leaveHtml(P);
    if (S.ui.tab === "programme") afterProg();
    if (S.ui.tab === "leave") afterLeave();
    restoreFocus(focus);
  }
  function rememberFocus() {
    var a = document.activeElement; if (!a || !app.contains(a) || !a.dataset) return null;
    var k = a.dataset.k || (a.dataset.a ? "a:" + a.dataset.a + (a.dataset.id ? ":" + a.dataset.id : "") : ""); if (!k) return null;
    var sc = app.querySelector(".pg-scroll");
    return { k: k, s: a.selectionStart, e: a.selectionEnd, sl: sc ? sc.scrollLeft : 0, st: sc ? sc.scrollTop : 0 };
  }
  function restoreFocus(f) {
    var sc = app.querySelector(".pg-scroll");
    if (sc && UI.scroll) { sc.scrollLeft = UI.scroll.l; sc.scrollTop = UI.scroll.t; }
    if (!f) return;
    var ap = f.k.split(":"), el = ap[0] === "a" ? app.querySelector('[data-a="' + ap[1] + '"]' + (ap[2] ? '[data-id="' + ap[2] + '"]' : "")) : app.querySelector('[data-k="' + f.k + '"]');
    if (el) { el.focus({ preventScroll: true }); try { if (f.s != null && el.setSelectionRange) el.setSelectionRange(f.s, f.e); } catch (e) {} }
  }
  function commit(rerender) { save(); if (rerender !== false) { keepScroll(); render(); } }
  function keepScroll() { var sc = app.querySelector(".pg-scroll"); UI.scroll = sc ? { l: sc.scrollLeft, t: sc.scrollTop } : null; }

  /* ---------- programme tab ---------- */
  var ZOOM = { day: 26, week: 11, month: 3.4 }, RH = 32, HH = 46;
  var LAST = null;
  function lw() { return S.ui.compact ? (window.innerWidth < 600 ? 230 : 380) : 760; }
  function progHtml(P) {
    var R = calc(P), I = R.I, T = P.tasks; LAST = { P: P, R: R };
    var dw = ZOOM[S.ui.zoom] || 11, z = S.ui.zoom;
    var t0 = Math.min(R.lo, d2n(P.start) || R.lo) - (z === "day" ? 3 : 7); t0 = z === "month" ? dn(ymd(t0)[0], ymd(t0)[1], 1) : mondayOf(t0);
    var t1 = Math.max(R.hi + (z === "day" ? 14 : z === "week" ? 35 : 90), t0 + (z === "day" ? 42 : z === "week" ? 120 : 365));
    var tw = Math.round((t1 - t0) * dw), L = lw();
    LAST.t0 = t0; LAST.dw = dw;
    var vis = [], hidden = {};
    T.forEach(function (t) {
      var p = I[t.id].parent; if (p && (hidden[p] || byIdCollapsed(R, p))) { hidden[t.id] = 1; return; }
      vis.push(t);
    });
    var rowOf = {}; vis.forEach(function (t, i) { rowOf[t.id] = i; });
    var finish = R.leaves.length ? R.hi - 1 : null, clashes = R.leaves.filter(function (id) { return I[id].clash.length; });
    var crit = R.leaves.filter(function (id) { return I[id].crit; });

    var bar = '<div class="pg-tool">' +
      '<div class="pg-btns"><button type="button" class="pg-btn pri" data-a="add">+ Task</button><button type="button" class="pg-btn" data-a="addms">+ Milestone</button>' +
      '<button type="button" class="pg-btn" data-a="details" title="Edit the selected task">Details</button>' +
      '<button type="button" class="pg-btn ic" data-a="outdent" title="Outdent (Alt+Shift+Left)" aria-label="Outdent">&#8676;</button><button type="button" class="pg-btn ic" data-a="indent" title="Indent: make it part of the task above (Alt+Shift+Right)" aria-label="Indent">&#8677;</button>' +
      '<button type="button" class="pg-btn ic" data-a="up" title="Move up" aria-label="Move up">&#8593;</button><button type="button" class="pg-btn ic" data-a="down" title="Move down" aria-label="Move down">&#8595;</button>' +
      '<button type="button" class="pg-btn" data-a="link" title="Link the selected tasks finish-to-start, in row order">Link</button><button type="button" class="pg-btn" data-a="unlink" title="Remove links between the selected tasks">Unlink</button>' +
      '<button type="button" class="pg-btn danger" data-a="del">Delete</button></div>' +
      '<div class="pg-btns"><span class="pg-seg" role="group" aria-label="Timescale">' + ["day", "week", "month"].map(function (k) { return '<button type="button" data-zoom="' + k + '" aria-pressed="' + (z === k) + '">' + k[0].toUpperCase() + k.slice(1) + "s</button>"; }).join("") + "</span>" +
      '<button type="button" class="pg-btn" data-a="today">Today</button><button type="button" class="pg-btn" data-a="compact" aria-pressed="' + !!S.ui.compact + '">' + (S.ui.compact ? "More columns" : "Fewer columns") + "</button>" +
      '<details class="pg-menu"><summary class="pg-btn" title="Add a stage with its typical tasks to the end of the programme">Add stage</summary><div>' + STAGES.map(function (st) { return '<button type="button" data-a="stage" data-stage="' + st.key + '">' + esc(st.name) + "</button>"; }).join("") + '<button type="button" data-a="stage" data-stage="all"><b>All stages</b></button></div></details>' +
      '<details class="pg-menu"><summary class="pg-btn">Export</summary><div><button type="button" data-a="xcsv">CSV</button><button type="button" data-a="xxlsx">Excel (.xlsx)</button><button type="button" data-a="xpng">Gantt as PNG</button><button type="button" data-a="xprint">Print or save as PDF</button></div></details></div>' +
      "</div>" +
      '<div class="pg-opts"><label><input type="checkbox" data-a="crit"' + (P.crit ? " checked" : "") + "> Show critical path</label>" +
      '<label title="A task\'s people being on leave pushes the task on, instead of just flagging it"><input type="checkbox" data-a="around"' + (P.aroundLeave ? " checked" : "") + "> Schedule around leave</label>" +
      '<span class="pg-sum small">' + (finish != null ? "Starts <b>" + fd(R.lo) + "</b> &middot; finishes <b>" + fd(finish) + "</b> &middot; " + plural(countW(R.lo, R.hi), "working day") + (P.crit && crit.length ? " &middot; " + plural(crit.length, "critical task") : "") : "No tasks yet") +
      (clashes.length ? ' &middot; <a href="#" data-a="showclash" class="pg-warn">' + plural(clashes.length, "task") + " clash with leave</a>" : "") + (function () { var ob = budgetData(P).over; return ob.length ? ' &middot; <a href="#" data-a="gobudget" class="pg-warn">' + plural(ob.length, "budget") + " over (" + ob.slice(0, 2).map(function (o) { return esc(o.p.name) + " +" + hrs(o.by) + " h"; }).join(", ") + (ob.length > 2 ? "&hellip;" : "") + ")</a>" : ""; })() + (R.cycle.length ? ' &middot; <span class="pg-warn">Circular links ignored on ' + plural(R.cycle.length, "task") + "</span>" : "") + "</span></div>" +
      (UI.showClash && clashes.length ? '<ul class="pg-clashes small">' + clashes.map(function (id) { var t = R.byId[id]; return I[id].clash.map(function (c) { return "<li><b>" + (I[id].i + 1) + ". " + esc(t.name || "Untitled") + "</b>: " + esc(pname(c.pid)) + " is away for " + fmtDays(c.days) + " (" + fd(c.from) + (c.to !== c.from ? " to " + fd(c.to) : "") + ")</li>"; }).join(""); }).join("") + "</ul>" : "");

    /* timeline header */
    var top = "", bot = "", bg = "", n, x;
    if (z === "month") {
      for (var y = ymd(t0)[0]; dn(y, 1, 1) < t1; y++) { x = (Math.max(dn(y, 1, 1), t0) - t0) * dw; top += '<span style="left:' + x + 'px">' + y + "</span>"; }
      for (n = t0; n < t1; n = dn(ymd(n)[0], ymd(n)[1] + 1, 1)) { x = (n - t0) * dw; bot += '<span style="left:' + x + "px;width:" + ((dn(ymd(n)[0], ymd(n)[1] + 1, 1) - n) * dw) + 'px">' + MON[ymd(n)[1] - 1].slice(0, 3) + "</span>"; bg += '<i class="pg-vl" style="left:' + x + 'px"></i>'; }
    } else {
      for (n = t0; n < t1; n++) {
        var a = ymd(n); x = (n - t0) * dw;
        if (a[2] === 1 || n === t0) top += '<span style="left:' + x + 'px">' + MONTHS[a[1] - 1] + " " + a[0] + "</span>";
        if (z === "day") bot += '<span class="' + (W(n) ? "" : "off") + '" style="left:' + x + "px;width:" + dw + 'px" title="' + esc(fdl(n) + (holName(n) ? ", " + holName(n) : "")) + '">' + a[2] + "</span>";
        else if (dow(n) === 1) { bot += '<span style="left:' + x + "px;width:" + (7 * dw) + 'px">' + a[2] + "</span>"; bg += '<i class="pg-vl" style="left:' + x + 'px"></i>'; }
        if (!W(n)) bg += '<i class="pg-off" style="left:' + x + "px;width:" + dw + 'px"' + (holName(n) ? ' title="' + esc(holName(n)) + '"' : "") + "></i>";
      }
    }
    var tn = todayN(); if (tn >= t0 && tn < t1) bg += '<i class="pg-now" style="left:' + ((tn - t0) * dw + dw / 2) + 'px" title="Today"></i>';

    var head = '<div class="pg-r pg-hd"><div class="pg-l"><span>#</span><span>Task</span><span title="Working days; 0 makes a milestone">Days</span><span class="pg-x">Start</span><span class="pg-x">Finish</span><span class="pg-x" title="Row numbers this task follows, e.g. 3, 4SS+2">Follows</span><span>People</span><span class="pg-x">%</span></div>' +
      '<div class="pg-t" style="width:' + tw + 'px"><div class="pg-top">' + top + '</div><div class="pg-bot">' + bot + "</div></div></div>";

    var rows = vis.map(function (t, ri) {
      var R2 = I[t.id], sum = R2.sum, ms = !sum && R2.dur === 0, sel = UI.sel.indexOf(t.id) > -1;
      var fin = ms ? R2.es : R2.ef - 1, X = (R2.es - t0) * dw, Wd = Math.max(ms ? 0 : 2, (R2.ef - R2.es) * dw);
      var people = (t.res || []).map(function (pid) { var p = person(pid); return p ? '<i class="pg-av" style="background:' + esc(p.colour) + '" title="' + esc(p.name) + '">' + esc(initials(p.name)) + "</i>" : ""; }).join("");
      var clash = !sum && R2.clash.length ? '<span class="pg-flag" title="' + esc(R2.clash.map(function (c) { return pname(c.pid) + " is away " + fmtDays(c.days) + " during this task"; }).join("; ")) + '">!</span>' : "";
      var linked = itemFor(P, t.id) ? '<span class="pg-tl-ic" title="From a task list">&#9776;</span>' : "";
      var left = '<div class="pg-l">' +
        '<button type="button" class="pg-num" data-a="sel" data-id="' + t.id + '" aria-pressed="' + sel + '" title="Select (Ctrl or Shift to select more)">' + (R2.i + 1) + "</button>" +
        '<div class="pg-name" style="padding-left:' + (t.lvl * 16) + 'px">' + (sum ? '<button type="button" class="pg-car" data-a="fold" data-id="' + t.id + '" aria-label="' + (t.collapsed ? "Expand" : "Collapse") + '">' + (t.collapsed ? "&#9656;" : "&#9662;") + "</button>" : '<span class="pg-car"></span>') +
          '<input type="text" data-k="' + t.id + ':name" value="' + esc(t.name) + '" placeholder="' + (ri === vis.length - 1 && !t.name ? "Task name" : "") + '" aria-label="Task ' + (R2.i + 1) + ' name"' + (sum ? ' class="b"' : "") + ">" + linked + clash + "</div>" +
        (sum ? '<span class="pg-ro">' + R2.dur + "</span>" : '<input type="text" inputmode="numeric" data-k="' + t.id + ':dur" value="' + R2.dur + '" aria-label="Duration in working days">') +
        (sum ? '<span class="pg-ro pg-x">' + fd(R2.es) + "</span>" : '<input type="date" class="pg-x' + (t.snet ? " pin" : "") + '" data-k="' + t.id + ':start" value="' + n2d(R2.es) + '" aria-label="Start"' + (t.snet ? ' title="Starts no earlier than ' + esc(fd(d2n(t.snet))) + '. Clear it in Details."' : "") + ">") +
        '<span class="pg-ro pg-x">' + fd(fin) + "</span>" +
        '<input type="text" class="pg-x" data-k="' + t.id + ':preds" value="' + esc(predText(P, t)) + '" aria-label="Follows rows">' +
        '<button type="button" class="pg-ppl" data-a="ppl" data-id="' + t.id + '" title="Assign people">' + (people || '<span class="small">+</span>') + "</button>" +
        (sum ? '<span class="pg-ro pg-x">' + Math.round(R2.pct) + "</span>" : '<input type="text" inputmode="numeric" class="pg-x" data-k="' + t.id + ':pct" value="' + Math.round(R2.pct) + '" aria-label="Percent complete">') +
        "</div>";
      var b;
      if (sum) b = '<div class="pg-bar sum" style="left:' + X + "px;width:" + Wd + 'px" data-id="' + t.id + '"><i style="width:' + R2.pct + '%"></i></div>';
      else if (ms) b = '<div class="pg-bar ms' + (P.crit && R2.crit ? " crit" : "") + '" style="left:' + (X - 8) + 'px" data-id="' + t.id + '" title="' + esc((t.name || "Milestone") + ", " + fdl(R2.es)) + '"></div><span class="pg-blab" style="left:' + (X + 12) + 'px">' + esc(fd(R2.es)) + "</span>";
      else b = '<div class="pg-bar' + (P.crit && R2.crit ? " crit" : "") + (R2.clash.length ? " clash" : "") + '" style="left:' + X + "px;width:" + Wd + 'px" data-id="' + t.id + '" title="' + esc((t.name || "Task") + ": " + fdl(R2.es) + " to " + fdl(fin) + ", " + plural(R2.dur, "day") + (R2.float > 0 ? ", " + plural(R2.float, "day") + " float" : "")) + '"><i style="width:' + R2.pct + '%"></i><span class="pg-h" data-h="1"></span></div>' +
        '<span class="pg-blab" style="left:' + (X + Wd + 6) + 'px">' + esc((t.res || []).map(pname).filter(Boolean).join(", ")) + "</span>";
      return '<div class="pg-r' + (sel ? " sel" : "") + (sum ? " sum" : "") + '" data-id="' + t.id + '">' + left + '<div class="pg-t" style="width:' + tw + 'px">' + b + "</div></div>";
    }).join("");
    var addRow = '<div class="pg-r pg-add"><div class="pg-l"><span></span><div class="pg-name"><span class="pg-car"></span><input type="text" data-k="new:name" placeholder="Type a new task and press Enter" aria-label="New task"></div></div><div class="pg-t" style="width:' + tw + 'px"></div></div>';

    /* link arrows */
    var arrows = "";
    T.forEach(function (t) {
      if (rowOf[t.id] == null) return;
      (t.preds || []).forEach(function (l) {
        if (rowOf[l.id] == null || !I[l.id]) return;
        var a = I[l.id], b = I[t.id], y1 = rowOf[l.id] * RH + RH / 2, y2 = rowOf[t.id] * RH + RH / 2, d = y2 > y1 ? 1 : -1;
        var crit = P.crit && !a.sum && !b.sum && a.crit && b.crit ? " crit" : "";
        var x1, x2, p;
        if (l.t === "SS") { x1 = (a.es - t0) * dw; x2 = (b.es - t0) * dw - (b.dur === 0 && !b.sum ? 8 : 0); var xm = Math.min(x1, x2) - 8; p = "M" + x1 + " " + y1 + "H" + xm + "V" + y2 + "H" + x2; }
        else if (l.t === "FF") { x1 = (a.ef - t0) * dw; x2 = (b.ef - t0) * dw + (b.dur === 0 && !b.sum ? 8 : 0); var xr = Math.max(x1, x2) + 8; p = "M" + x1 + " " + y1 + "H" + xr + "V" + y2 + "H" + x2; }
        else {
          x1 = (a.ef - t0) * dw + (a.dur === 0 && !a.sum ? 8 : 0); x2 = (b.es - t0) * dw - (b.dur === 0 && !b.sum ? 8 : 0);
          p = x2 >= x1 + 10 ? "M" + x1 + " " + y1 + "H" + (x1 + 5) + "V" + y2 + "H" + x2 : "M" + x1 + " " + y1 + "H" + (x1 + 5) + "V" + (y1 + d * RH / 2) + "H" + (x2 - 8) + "V" + y2 + "H" + x2;
        }
        arrows += '<path class="pg-arr' + crit + '" d="' + p + '"/>';
      });
    });
    var H = vis.length * RH;
    var svg = '<svg class="pg-links" style="left:' + L + "px;top:" + HH + "px;width:" + tw + "px;height:" + H + 'px" width="' + tw + '" height="' + H + '" aria-hidden="true"><defs><marker id="pg-ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>' + arrows + "</svg>";

    return bar + '<div class="pg-scroll' + (S.ui.compact ? " compact" : "") + '" style="--lw:' + L + 'px"><div class="pg-canvas" style="width:' + (L + tw) + 'px">' +
      '<div class="pg-bg" style="left:' + L + "px;top:" + HH + "px;width:" + tw + "px;height:" + (H + RH) + 'px">' + bg + "</div>" +
      head + rows + addRow + svg + "</div></div>" +
      '<p class="small pg-help">Type a name in the last row to add a task. <b>Days</b> are working days; 0 makes a milestone. <b>Follows</b> takes row numbers: <code>3</code> starts after row 3 finishes, <code>3SS+2</code> starts 2 days after row 3 starts, <code>3FF</code> finishes with row 3, <code>3-1</code> overlaps by a day. Typing a start date sets "start no earlier than". Drag a bar to move it, or its right end to change its length. Indent tasks under another to make a summary. Weekends and ' + esc(REGIONS.filter(function (r) { return r[0] === S.team.region; })[0][1]) + " bank holidays are shaded; change them under People.</p>";
  }
  function byIdCollapsed(R, id) { return !!R.byId[id].collapsed; }

  function afterProg() {
    var sc = app.querySelector(".pg-scroll"); if (!sc) return;
    if (UI.goToday) { UI.goToday = false; sc.scrollLeft = Math.max(0, (todayN() - LAST.t0) * LAST.dw - 120); }
    sc.addEventListener("scroll", function () { UI.scroll = { l: sc.scrollLeft, t: sc.scrollTop }; }, { passive: true });
  }

  /* bar dragging */
  var drag = null;
  app.addEventListener("pointerdown", function (e) {
    var bar = e.target.closest(".pg-bar"); if (!bar || bar.classList.contains("sum") || e.button) return;
    var id = bar.dataset.id; if (!LAST || !LAST.R.I[id]) return;
    drag = { id: id, bar: bar, x: e.clientX, mode: e.target.dataset.h ? "size" : "move", w: bar.offsetWidth, css: bar.style.cssText, moved: false };
    bar.setPointerCapture(e.pointerId); e.preventDefault();
  });
  app.addEventListener("pointermove", function (e) {
    if (!drag) return; var dx = e.clientX - drag.x; if (Math.abs(dx) > 3) drag.moved = true;
    if (!drag.moved) return;
    var snap = Math.round(dx / LAST.dw) * LAST.dw;
    if (drag.mode === "move") drag.bar.style.transform = "translateX(" + snap + "px)";
    else drag.bar.style.width = Math.max(LAST.dw, drag.w + snap) + "px";
  });
  function endDrag(e) {
    if (!drag) return; var d = drag; drag = null;
    var P = LAST.P, t = LAST.R.byId[d.id], R = LAST.R.I[d.id], days = Math.round((e.clientX - d.x) / LAST.dw);
    if (!d.moved || !days) { d.bar.style.cssText = d.css; if (!d.moved) { UI.sel = [d.id]; markSel(); } return; }
    if (d.mode === "move") { var cal = LAST.R.calOf(t), ns = R.es + days; t.snet = n2d(days > 0 ? nextW(ns, cal) : nextW(ns, cal)); flash("Set to start no earlier than " + fd(d2n(t.snet)) + "."); }
    else { var ne = R.ef + days, c = countW(R.es, Math.max(R.es + 1, ne), LAST.R.calOf(t)); t.dur = Math.max(1, c); syncFromTask(P, t); }
    UI.sel = [d.id]; commit();
  }
  /* Show the selection without re-rendering, so a double-click on a bar still lands on the same bar. */
  function markSel() {
    Array.prototype.forEach.call(app.querySelectorAll(".pg-r[data-id]"), function (r) { var on = UI.sel.indexOf(r.dataset.id) > -1; r.classList.toggle("sel", on); var b = r.querySelector(".pg-num"); if (b) b.setAttribute("aria-pressed", on); });
  }
  app.addEventListener("pointerup", endDrag);
  app.addEventListener("pointercancel", function () { if (drag) { drag.bar.style.cssText = drag.css; drag = null; } });
  app.addEventListener("dblclick", function (e) { var bar = e.target.closest(".pg-bar"); if (bar) { UI.dialog = { id: bar.dataset.id }; render(); } });

  /* ---------- task details dialog ---------- */
  function dialogHtml(P) {
    var t = P.tasks[idxOf(P, UI.dialog.id)]; if (!t) { UI.dialog = null; return ""; }
    var R = calc(P).I[t.id];
    return '<div class="pg-modal" role="dialog" aria-modal="true" aria-labelledby="pg-dlg-h"><div class="pg-dlg">' +
      '<h3 id="pg-dlg-h">Task ' + (R.i + 1) + (R.sum ? " (summary)" : "") + "</h3>" +
      '<label class="pg-f"><span class="pg-lab">Name</span><input type="text" id="pgd-name" value="' + esc(t.name) + '"></label>' +
      (R.sum ? "" : '<div class="pg-row2"><label class="pg-f"><span class="pg-lab">Working days</span><input type="number" min="0" id="pgd-dur" value="' + R.dur + '"></label>' +
      '<label class="pg-f"><span class="pg-lab">% complete</span><input type="number" min="0" max="100" id="pgd-pct" value="' + Math.round(R.pct) + '"></label></div>') +
      '<div class="pg-row2"><label class="pg-f"><span class="pg-lab">Start no earlier than</span><input type="date" id="pgd-snet" value="' + esc(t.snet || "") + '"></label>' +
      '<label class="pg-f"><span class="pg-lab">Follows rows</span><input type="text" id="pgd-preds" value="' + esc(predText(P, t)) + '" placeholder="e.g. 3, 4SS+2"></label></div>' +
      '<p class="small">Scheduled ' + fdl(R.es) + " to " + fdl(R.dur === 0 && !R.sum ? R.es : R.ef - 1) + (R.float != null && !R.sum ? " &middot; " + (R.crit ? "on the critical path" : plural(R.float, "day") + " float") : "") + "</p>" +
      '<fieldset class="pg-ppl-pick"><legend class="pg-lab">People</legend>' + (S.team.people.length ? S.team.people.map(function (p) {
        return '<label><input type="checkbox" value="' + p.id + '"' + (t.res.indexOf(p.id) > -1 ? " checked" : "") + '> <i class="pg-av" style="background:' + esc(p.colour) + '">' + esc(initials(p.name)) + "</i> " + esc(p.name) + (p.role ? ' <span class="small">' + esc(p.role) + "</span>" : "") + "</label>";
      }).join("") : '<p class="small">No people yet. Add them on the People tab.</p>') + "</fieldset>" +
      (R.clash && R.clash.length ? '<p class="pg-warn small">' + R.clash.map(function (c) { return esc(pname(c.pid)) + " is away " + fmtDays(c.days) + " during this task (" + fd(c.from) + (c.to !== c.from ? " to " + fd(c.to) : "") + ")"; }).join("<br>") + "</p>" : "") +
      '<label class="pg-f"><span class="pg-lab">Notes</span><textarea id="pgd-note" rows="3">' + esc(t.note || "") + "</textarea></label>" +
      '<div class="pg-btns end"><button type="button" class="pg-btn danger" data-a="dlgdel">Delete task</button><span class="pg-grow"></span><button type="button" class="pg-btn" data-a="dlgx">Cancel</button><button type="button" class="pg-btn pri" data-a="dlgok">Save</button></div>' +
      "</div></div>";
  }
  function dialogSave() {
    var P = cur(), t = P.tasks[idxOf(P, UI.dialog.id)]; if (!t) return;
    t.name = document.getElementById("pgd-name").value.trim();
    var du = document.getElementById("pgd-dur"); if (du) t.dur = Math.max(0, Math.round(num(du.value, 1)));
    var pc = document.getElementById("pgd-pct"); if (pc) t.pct = clamp(Math.round(num(pc.value, 0)), 0, 100);
    t.snet = document.getElementById("pgd-snet").value || null;
    var pr = parsePreds(P, t, document.getElementById("pgd-preds").value); t.preds = pr.preds;
    t.res = Array.prototype.map.call(app.querySelectorAll(".pg-ppl-pick input:checked"), function (c) { return c.value; });
    t.note = document.getElementById("pgd-note").value;
    syncFromTask(P, t);
    UI.dialog = null;
    flash(pr.bad.length ? "Ignored links I couldn't read: " + pr.bad.join(", ") : "");
    commit();
  }

  /* ---------- task lists tab ---------- */
  function listsHtml(P) {
    var R = calc(P), f = UI.owner || "";
    var people = S.team.people;
    function ownerSel(it) { return '<select data-k="it:' + it.id + ':owner" aria-label="Owner"><option value="">No owner</option>' + people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === it.owner ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select>"; }
    var html = '<div class="pg-tool"><div class="pg-btns"><button type="button" class="pg-btn pri" data-a="newlist">+ New list</button></div>' +
      '<label class="pg-f pg-inline"><span class="pg-lab">Show</span><select data-a="owner"><option value="">Everyone</option>' + people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === f ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label></div>" +
      '<p class="small pg-help">Jot down tasks here, then put an item or a whole list into the programme. They stay linked: tick an item and its task is marked 100% complete, and its dates show here.</p>';
    if (!P.lists.length) html += '<p class="small">No task lists yet.</p>';
    html += '<div class="pg-lists">' + P.lists.map(function (L) {
      var items = L.items.filter(function (it) { return !f || it.owner === f; }), done = L.items.filter(function (it) { return it.done; }).length;
      var notIn = L.items.filter(function (it) { return !(it.tid && R.I[it.tid]); }).length;
      return '<section class="pg-list panel" data-list="' + L.id + '">' +
        '<div class="pg-lhead"><input type="text" class="pg-ltitle" data-k="ls:' + L.id + ':name" value="' + esc(L.name) + '" aria-label="List name"><span class="small mono">' + done + "/" + L.items.length + " done</span></div>" +
        '<ul class="pg-items">' + items.map(function (it) {
          var r = it.tid && R.I[it.tid];
          return '<li class="' + (it.done ? "done" : "") + '"><input type="checkbox" data-k="it:' + it.id + ':done"' + (it.done ? " checked" : "") + ' aria-label="Done">' +
            '<input type="text" class="pg-itext" data-k="it:' + it.id + ':text" value="' + esc(it.text) + '" aria-label="Item">' + ownerSel(it) +
            '<label class="pg-days" title="Working days, used when it goes into the programme"><input type="text" inputmode="numeric" data-k="it:' + it.id + ':days" value="' + (it.days || "") + '" placeholder="1">d</label>' +
            (r ? '<button type="button" class="pg-chip in" data-a="goto" data-id="' + it.tid + '" title="Show in the programme">' + fd(r.es) + (r.dur ? " &ndash; " + fd(r.ef - 1) : "") + "</button>" : '<button type="button" class="pg-chip" data-a="itemin" data-list="' + L.id + '" data-item="' + it.id + '" title="Add this item to the programme">+ Programme</button>') +
            '<button type="button" class="pg-x-btn" data-a="itemdel" data-list="' + L.id + '" data-item="' + it.id + '" aria-label="Remove item">&times;</button></li>';
        }).join("") + "</ul>" +
        '<input type="text" class="pg-newitem" data-k="ni:' + L.id + '" placeholder="Add an item and press Enter" aria-label="New item">' +
        '<div class="pg-btns pg-lfoot">' + (notIn ? '<button type="button" class="pg-btn" data-a="listin" data-list="' + L.id + '">Add ' + (notIn === L.items.length ? "list" : notIn + " more") + " to programme</button>" : (L.items.length ? '<span class="small">All in the programme</span>' : "")) +
        '<label class="small"><input type="checkbox" data-a="chain" data-list="' + L.id + '"' + (L.chain ? " checked" : "") + "> one after another</label>" +
        '<span class="pg-grow"></span><button type="button" class="pg-btn danger" data-a="listdel" data-list="' + L.id + '">' + (UI.confirm === "list:" + L.id ? "Click again to delete" : "Delete list") + "</button></div>" +
        "</section>";
    }).join("") + "</div>";
    return html;
  }

  /* ---------- people tab ---------- */
  function leaveYear(n) { var a = ymd(n), m = S.team.yearStart || 1, y = a[1] >= m ? a[0] : a[0] - 1; return [dn(y, m, 1), dn(y + 1, m, 1)]; }
  function usedLeave(pid, range) {
    var used = 0, booked = 0, tn = todayN();
    S.team.leave.forEach(function (l) {
      if (l.pid !== pid || l.type !== "annual") return;
      var a = d2n(l.from), b = d2n(l.to); if (a == null) return; if (b == null || b < a) b = a;
      for (var n = Math.max(a, range[0]); n <= b && n < range[1]; n++) { if (!W(n)) continue; var v = a === b && l.half ? 0.5 : 1; if (n < tn) used += v; else booked += v; }
    });
    return [used, booked];
  }
  function peopleHtml(P) {
    var ly0 = leaveYear(todayN()), range = UI.ly ? leaveYear(ly0[1]) : ly0, R = calc(P);
    var html = '<div class="pg-tool"><div class="pg-btns"><button type="button" class="pg-btn pri" data-a="addperson">+ Person</button></div>' +
      '<label class="pg-f pg-inline"><span class="pg-lab">Leave year</span><select data-a="ly"><option value="0">' + fd(ly0[0]) + " to " + fd(ly0[1] - 1) + '</option><option value="1"' + (UI.ly ? " selected" : "") + ">" + fd(ly0[1]) + " to " + fd(leaveYear(ly0[1])[1] - 1) + "</option></select></label></div>" +
      '<div class="pg-tablewrap"><table class="pg-table pg-ppl-t"><thead><tr><th>Colour</th><th>Name</th><th>Role</th><th title="Cost rate per hour, used for budget costs and swapping hours">Rate &pound;/h</th><th title="Working hours in a day, used to turn task days into hours">Hours/day</th><th title="Annual leave days per leave year">Allowance</th><th>Taken</th><th>Booked</th><th>Left</th><th></th></tr></thead><tbody>' +
      (S.team.people.length ? S.team.people.map(function (p) {
        var u = usedLeave(p.id, range), left = (num(p.allowance, 0) - u[0] - u[1]);
        return "<tr><td><input type=\"color\" data-k=\"pp:" + p.id + ':colour" value="' + esc(p.colour || "#0b4f6c") + '" aria-label="Colour"></td>' +
          '<td><input type="text" data-k="pp:' + p.id + ':name" value="' + esc(p.name) + '" aria-label="Name"></td>' +
          '<td><input type="text" data-k="pp:' + p.id + ':role" value="' + esc(p.role || "") + '" aria-label="Role"></td>' +
          '<td><input type="text" inputmode="decimal" class="pg-n" data-k="pp:' + p.id + ':rate" value="' + esc(p.rate == null ? "" : p.rate) + '" aria-label="Cost rate per hour" placeholder="0"></td>' +
          '<td><input type="text" inputmode="decimal" class="pg-n" data-k="pp:' + p.id + ':hpd" value="' + esc(p.hpd == null ? 7.5 : p.hpd) + '" aria-label="Hours per day"></td>' +
          '<td><input type="text" inputmode="decimal" class="pg-n" data-k="pp:' + p.id + ':allowance" value="' + esc(p.allowance == null ? "" : p.allowance) + '" aria-label="Allowance"></td>' +
          '<td class="mono">' + u[0] + '</td><td class="mono">' + u[1] + '</td><td class="mono' + (left < 0 ? " pg-warn" : "") + '">' + (Math.round(left * 10) / 10) + "</td>" +
          '<td><button type="button" class="pg-btn danger" data-a="delperson" data-id="' + p.id + '">' + (UI.confirm === "p:" + p.id ? "Click again" : "Remove") + "</button></td></tr>";
      }).join("") : '<tr><td colspan="10" class="small">No people yet. Add the team to assign them to tasks and track their leave.</td></tr>') +
      "</tbody></table></div>";

    /* workload: assigned task days against days available, by week */
    var w0 = mondayOf(Math.max(todayN(), R.lo)), weeks = [];
    for (var k = 0; k < 12; k++) weeks.push(w0 + k * 7);
    html += '<h3 class="pg-h3">Workload on this project</h3><p class="small">Task days assigned each week, against the working days each person is available (after leave and bank holidays). Red means more than one task on a day, or work booked while they are away.</p>' +
      '<div class="pg-tablewrap"><table class="pg-table pg-load"><thead><tr><th>Person</th>' + weeks.map(function (w) { return "<th>w/c " + fd(w).replace(/ \d\d$/, "") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      S.team.people.map(function (p) {
        var L = R.load[p.id] || {}, M = R.LM[p.id] || {};
        return "<tr><th>" + esc(p.name) + "</th>" + weeks.map(function (w) {
          var as = 0, av = 0, over = false;
          for (var n = w; n < w + 7; n++) { if (!W(n)) continue; var off = M[n] ? (M[n].half ? 0.5 : 1) : 0; av += 1 - off; var a = L[n] || 0; as += a; if (a > 1 || (a && off === 1)) over = true; }
          return '<td class="' + (over ? "over" : as ? "busy" : "") + '">' + (as ? as : "&ndash;") + '<span class="small"> / ' + av + "</span></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";

    /* calendar settings */
    var hols = []; [ymd(todayN())[0], ymd(todayN())[0] + 1].forEach(function (y) { var s = holSet(y); Object.keys(s).forEach(function (n) { if (+n >= todayN()) hols.push(+n); }); });
    hols.sort(function (a, b) { return a - b; });
    html += '<h3 class="pg-h3">Working calendar</h3><div class="pg-cal-set">' +
      '<label class="pg-f"><span class="pg-lab">Bank holidays</span><select data-a="region">' + REGIONS.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === S.team.region ? " selected" : "") + ">" + r[1] + "</option>"; }).join("") + "</select></label>" +
      '<fieldset class="pg-f"><legend class="pg-lab">Working days</legend><div class="pg-wd">' + [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<label><input type="checkbox" data-a="wd" value="' + d + '"' + (S.team.workDays.indexOf(d) > -1 ? " checked" : "") + "> " + WD[d] + "</label>"; }).join("") + "</div></fieldset>" +
      '<label class="pg-f"><span class="pg-lab">Leave year starts</span><select data-a="ystart">' + MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === S.team.yearStart ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></label>" +
      '<div class="pg-f"><span class="pg-lab">Extra closure day</span><div class="pg-btns"><input type="date" id="pg-xdate" aria-label="Date"><input type="text" id="pg-xname" placeholder="e.g. Office closed" aria-label="Name"><button type="button" class="pg-btn" data-a="addxday">Add</button></div></div>' +
      "</div>" +
      '<p class="small">Coming up: ' + (hols.length ? hols.slice(0, 10).map(function (n) {
        var x = S.team.extra.filter(function (e) { return (e.date || e) === n2d(n); })[0];
        return esc(fd(n) + " " + holName(n)) + (x ? ' <button type="button" class="pg-x-btn" data-a="delxday" data-date="' + n2d(n) + '" aria-label="Remove">&times;</button>' : "");
      }).join(" &middot; ") : "none") + ". Bank holidays are worked out by the usual rules, so one-off days such as a coronation need adding as extra closure days.</p>";
    return html;
  }

  /* ---------- leave tab ---------- */
  function leaveHtml(P) {
    /* One long calendar that scrolls sideways: from three months back to fifteen ahead, stretched to take in the month in view. */
    var tn = todayN(), ty = ymd(tn), m = UI.month || [ty[0], ty[1]], a = Math.min(dn(ty[0], ty[1] - 3, 1), dn(m[0], m[1], 1)), b = Math.max(dn(ty[0], ty[1] + 15, 1), dn(m[0], m[1] + 2, 1));
    var R = calc(P), people = S.team.people, ed = UI.leaveEdit ? S.team.leave.filter(function (l) { return l.id === UI.leaveEdit; })[0] : null;
    if (!people.length) return '<p class="small">Add people on the People tab first, then book their leave here.</p>';
    var f = ed || { pid: UI.lastPid || people[0].id, from: n2d(tn), to: n2d(tn), type: "annual", half: "", note: "" };
    var html = '<form class="pg-leaveform panel tool" data-a="leaveform"><h3>' + (ed ? "Edit leave" : "Book leave") + "</h3><div class=\"pg-lrow\">" +
      '<label class="pg-f"><span class="pg-lab">Person</span><select id="pgl-pid">' + people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === f.pid ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label>" +
      '<label class="pg-f"><span class="pg-lab">From</span><input type="date" id="pgl-from" value="' + esc(f.from) + '" required></label>' +
      '<label class="pg-f"><span class="pg-lab">To</span><input type="date" id="pgl-to" value="' + esc(f.to) + '"></label>' +
      '<label class="pg-f"><span class="pg-lab">Type</span><select id="pgl-type">' + LEAVE_TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === f.type ? " selected" : "") + ">" + t[1] + "</option>"; }).join("") + "</select></label>" +
      '<label class="pg-f"><span class="pg-lab">Half day</span><select id="pgl-half"><option value="">No</option><option value="am"' + (f.half === "am" ? " selected" : "") + '>Morning</option><option value="pm"' + (f.half === "pm" ? " selected" : "") + ">Afternoon</option></select></label>" +
      '<label class="pg-f pg-grow"><span class="pg-lab">Note</span><input type="text" id="pgl-note" value="' + esc(f.note || "") + '"></label></div>' +
      '<div class="pg-btns"><button type="submit" class="pg-btn pri">' + (ed ? "Save" : "Book") + "</button>" + (ed ? '<button type="button" class="pg-btn" data-a="leavecancel">Cancel</button><button type="button" class="pg-btn danger" data-a="leavedel">Delete</button>' : "") +
      '<span class="small" id="pgl-count"></span></div></form>';

    /* month planner */
    var days = []; for (var n = a; n < b; n++) days.push(n);
    var months = []; for (var mn = a; mn < b; ) { var my = ymd(mn), nx = dn(my[0], my[1] + 1, 1); months.push([mn, nx - mn, MONTHS[my[1] - 1] + " " + my[0]]); mn = nx; }
    html += '<div class="pg-mhead"><button type="button" class="pg-btn ic" data-a="mprev" aria-label="Previous month">&#8249;</button><h3 id="pg-mlab">' + MONTHS[m[1] - 1] + " " + m[0] + '</h3><button type="button" class="pg-btn ic" data-a="mnext" aria-label="Next month">&#8250;</button><button type="button" class="pg-btn" data-a="mnow">Today</button>' +
      '<span class="pg-key small">' + LEAVE_TYPES.map(function (t) { return '<i class="lv-' + t[0] + '"></i>' + t[1]; }).join(" ") + ' <i class="pg-busy-k"></i>On a task <i class="pg-clash-k">!</i>Away while on a task</span></div>' +
      '<div class="pg-tablewrap pg-cal" id="pg-cal"><table class="pg-month"><thead><tr class="pg-mrow"><th rowspan="2">Person</th>' + months.map(function (x) { return '<th colspan="' + x[1] + '" class="pg-mname" data-m="' + x[0] + '"><span>' + x[2] + "</span></th>"; }).join("") + "</tr><tr>" + days.map(function (n) { return '<th class="' + (W(n) ? "" : "off") + (n === tn ? " now" : "") + (ymd(n)[2] === 1 ? " m1" : "") + '" title="' + esc(fdl(n) + (holName(n) ? ", " + holName(n) : "")) + '"><span>' + WD[dow(n)][0] + "</span>" + ymd(n)[2] + "</th>"; }).join("") + "</tr></thead><tbody>" +
      people.map(function (p) {
        var M = R.LM[p.id] || {}, L = R.load[p.id] || {};
        return '<tr><th><i class="pg-av" style="background:' + esc(p.colour) + '">' + esc(initials(p.name)) + "</i> " + esc(p.name) + "</th>" + days.map(function (n) {
          var lv = M[n], busy = L[n], cls = (W(n) ? "" : "off") + (ymd(n)[2] === 1 ? " m1" : "") + (lv ? " lv-" + lv.l.type + (lv.half ? " half" : "") : "") + (busy && W(n) ? " busy" : "");
          var tip = fdl(n) + (lv ? ": " + LEAVE_TYPES.filter(function (t) { return t[0] === lv.l.type; })[0][1] + (lv.half ? " (" + (lv.half === "am" ? "morning" : "afternoon") + ")" : "") + (lv.l.note ? ", " + lv.l.note : "") : "") + (busy && W(n) ? ", on " + plural(busy, "task") : "");
          return '<td class="' + cls + '"><button type="button" data-a="cell" data-pid="' + p.id + '" data-n="' + n + '" title="' + esc(tip) + '" aria-label="' + esc(p.name + ", " + tip) + '">' + (lv && busy && W(n) ? "!" : "") + "</button></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="small">Scroll sideways through the months (Shift and the mouse wheel works too). Click a day to book a day of annual leave, or click booked leave to edit it.</p>';

    /* list */
    var list = S.team.leave.slice().sort(function (x, y) { return d2n(x.from) - d2n(y.from); });
    var up = list.filter(function (l) { return (d2n(l.to) || d2n(l.from)) >= tn; }), past = list.filter(function (l) { return (d2n(l.to) || d2n(l.from)) < tn; });
    function rowsOf(arr) {
      return arr.map(function (l) {
        var p = person(l.pid), d = leaveDays(l);
        return '<tr><td>' + esc(p ? p.name : "Removed") + "</td><td>" + esc(LEAVE_TYPES.filter(function (t) { return t[0] === l.type; })[0][1]) + "</td><td>" + fd(d2n(l.from)) + (l.to && l.to !== l.from ? " to " + fd(d2n(l.to)) : "") + (l.half ? " (" + (l.half === "am" ? "am" : "pm") + ")" : "") + '</td><td class="mono">' + d + "</td><td>" + esc(l.note || "") + '</td><td><button type="button" class="pg-btn" data-a="leaveedit" data-id="' + l.id + '">Edit</button></td></tr>';
      }).join("");
    }
    html += '<div class="pg-btns pg-tool"><h3 class="pg-h3">Booked leave</h3><button type="button" class="pg-btn" data-a="xleave">Export leave (Excel)</button></div>' +
      '<div class="pg-tablewrap"><table class="pg-table"><thead><tr><th>Person</th><th>Type</th><th>Dates</th><th>Working days</th><th>Note</th><th></th></tr></thead><tbody>' +
      (up.length ? rowsOf(up) : '<tr><td colspan="6" class="small">Nothing coming up.</td></tr>') + "</tbody></table></div>" +
      (past.length ? '<details class="pg-past"><summary class="small">Past leave (' + past.length + ')</summary><div class="pg-tablewrap"><table class="pg-table"><tbody>' + rowsOf(past.reverse()) + "</tbody></table></div></details>" : "");
    return html;
  }
  /* Scroll the leave calendar so day n is at its left edge, just after the names. Returns false if n isn't in it. */
  function scrollCal(n, smooth) {
    var w = document.getElementById("pg-cal"); if (!w) return false;
    var c = w.querySelector('[data-a="cell"][data-n="' + n + '"]'); if (!c) return false;
    var nameW = w.querySelector("tbody th") ? w.querySelector("tbody th").offsetWidth : 0, td = c.parentNode;
    w.scrollTo({ left: Math.max(0, td.offsetLeft - nameW), behavior: smooth ? "smooth" : "auto" });
    return true;
  }
  /* The month showing at the left edge of the calendar. */
  function calMonth() {
    var w = document.getElementById("pg-cal"); if (!w) return null;
    var row = w.querySelector("tbody tr"); if (!row) return null;
    var th = row.querySelector("th"), x = w.scrollLeft + (th ? th.offsetWidth : 0) - 4, tds = row.querySelectorAll("td"), n = null;
    for (var i = 0; i < tds.length; i++) if (tds[i].offsetLeft >= x) { n = +tds[i].firstChild.dataset.n; break; }
    if (n == null) return null; var y = ymd(n); return [y[0], y[1]];
  }
  function afterLeave() {
    var w = document.getElementById("pg-cal"); if (!w) return;
    if (UI.calScroll != null) w.scrollLeft = UI.calScroll; else { var tn = todayN(), m = UI.month; scrollCal(m ? Math.max(dn(m[0], m[1], 1), m[0] === ymd(tn)[0] && m[1] === ymd(tn)[1] ? tn - 3 : 0) : tn - 3); }
    var lab = document.getElementById("pg-mlab");
    w.addEventListener("scroll", function () { UI.calScroll = w.scrollLeft; var cm = calMonth(); if (cm && lab) { lab.textContent = MONTHS[cm[1] - 1] + " " + cm[0]; UI.month = cm; } }, { passive: true });
  }
  function leaveFormCount() {
    var el = document.getElementById("pgl-count"); if (!el) return;
    var l = { from: document.getElementById("pgl-from").value, to: document.getElementById("pgl-to").value, half: document.getElementById("pgl-half").value };
    if (l.to && l.to < l.from) { el.textContent = "The end date is before the start."; return; }
    if (l.half && l.to && l.to !== l.from) l.half = "";
    el.textContent = l.from ? fmtDays(leaveDays(l)) + " of working time" : "";
  }

  /* ---------- budget hours ----------
     Budgeted hours are kept per person for each stage (a top-level summary task in the programme), or for tasks
     outside any stage under "other". Planned hours come from the programme: each working day a person is assigned
     to a task counts as their hours per day. Swapping hours keeps the cost the same: h(to) = h(from) x rate(from) / rate(to). */
  function hpd(p) { var v = num(p && p.hpd, 7.5); return v > 0 ? v : 7.5; }
  function rate(p) { return num(p && p.rate, 0); }
  function money(v) { return "\u00a3" + Math.round(v).toLocaleString("en-GB"); }
  function hrs(v) { return (Math.round(v * 10) / 10).toLocaleString("en-GB"); }
  function budgetData(P) {
    var R = calc(P), I = R.I, stages = [], planned = {}, other = false;
    P.tasks.forEach(function (t) { if (t.lvl === 0 && I[t.id].sum) stages.push({ id: t.id, name: t.name || "Untitled stage", es: I[t.id].es, ef: I[t.id].ef }); });
    R.leaves.forEach(function (id) {
      var t = R.byId[id], a = R.anc(id), st = a.length ? a[a.length - 1] : "other", cal = R.calOf(t), X = I[id];
      if (st === "other") other = true;
      (t.res || []).forEach(function (pid) {
        var d = 0; for (var n = X.es; n < X.ef; n++) if (cal(n)) d++;
        var m = planned[st] || (planned[st] = {}); m[pid] = (m[pid] || 0) + d * hpd(person(pid));
      });
    });
    if (other || !stages.length || Object.keys(P.budget).indexOf("other") > -1 && Object.keys(P.budget.other || {}).length) stages.push({ id: "other", name: stages.length ? "Not in a stage" : "Whole project" });
    var over = [];
    stages.forEach(function (st) { S.team.people.forEach(function (p) { var b = (P.budget[st.id] || {})[p.id], pl = (planned[st.id] || {})[p.id] || 0; if (b != null && pl > b + 0.05) over.push({ st: st, p: p, by: pl - b }); }); });
    return { stages: stages, planned: planned, over: over };
  }
  function budgetHtml(P) {
    var B = budgetData(P), people = S.team.people, sw = UI.swap || {};
    if (!people.length) return '<p class="small">Add people on the People tab first, with their cost rates, then give them budgeted hours here.</p>';
    var noRate = people.filter(function (p) { return !rate(p); });
    var html = '<p class="small pg-help">Type the hours each person has been given for each stage (the top-level summary tasks in the programme). Underneath, <b>planned</b> is what the programme gives them now: each working day on a task counts as their hours per day (set on the People tab). Red means the programme plans more hours than the budget. Costs use each person\'s rate.</p>';
    var tot = { b: 0, p: 0, bc: 0, pc: 0 }, colTot = B.stages.map(function () { return { b: 0, p: 0, bc: 0, pc: 0 }; });
    html += '<div class="pg-tablewrap"><table class="pg-table pg-budget"><thead><tr><th>Person</th><th>Rate</th>' + B.stages.map(function (st) { return "<th>" + esc(st.name) + (st.es != null ? '<span class="small"> ' + fd(st.es) + " to " + fd(st.ef - 1) + "</span>" : "") + "</th>"; }).join("") + '<th>Total budget</th><th>Total planned</th><th>Left</th></tr></thead><tbody>' +
      people.map(function (p) {
        var rb = 0, rp = 0;
        var cells = B.stages.map(function (st, i) {
          var b = (P.budget[st.id] || {})[p.id], pl = (B.planned[st.id] || {})[p.id] || 0, bn = b == null ? 0 : b;
          rb += bn; rp += pl; colTot[i].b += bn; colTot[i].p += pl; colTot[i].bc += bn * rate(p); colTot[i].pc += pl * rate(p);
          var cls = b != null && pl > b + 0.05 ? "over" : b != null && pl > 0 ? "ok" : "";
          return '<td class="' + cls + '"><input type="text" inputmode="decimal" class="pg-n" data-k="bh:' + st.id + ":" + p.id + '" value="' + (b == null ? "" : b) + '" placeholder="&ndash;" aria-label="' + esc(p.name + ", " + st.name + ", budgeted hours") + '"><span class="pg-pl">planned ' + hrs(pl) + "</span></td>";
        }).join("");
        tot.b += rb; tot.p += rp; tot.bc += rb * rate(p); tot.pc += rp * rate(p);
        var left = rb - rp;
        return "<tr><th>" + '<i class="pg-av" style="background:' + esc(p.colour) + '">' + esc(initials(p.name)) + "</i> " + esc(p.name || "Unnamed") + (p.role ? '<span class="small"> ' + esc(p.role) + "</span>" : "") + "</th><td class=\"mono\">" + (rate(p) ? money(rate(p)) : '<span class="pg-warn">set rate</span>') + "</td>" + cells +
          '<td class="mono">' + hrs(rb) + " h" + (rate(p) ? '<span class="pg-pl">' + money(rb * rate(p)) + "</span>" : "") + '</td><td class="mono">' + hrs(rp) + " h" + (rate(p) ? '<span class="pg-pl">' + money(rp * rate(p)) + "</span>" : "") + '</td><td class="mono' + (left < -0.05 ? " pg-warn" : "") + '">' + hrs(left) + " h</td></tr>";
      }).join("") +
      '</tbody><tfoot><tr><th>Total</th><td></td>' + colTot.map(function (c) { return '<td class="mono">' + hrs(c.b) + " h budget<span class=\"pg-pl\">" + hrs(c.p) + " h planned</span><span class=\"pg-pl\">" + money(c.bc) + " / " + money(c.pc) + "</span></td>"; }).join("") +
      '<td class="mono">' + hrs(tot.b) + ' h<span class="pg-pl">' + money(tot.bc) + '</span></td><td class="mono">' + hrs(tot.p) + ' h<span class="pg-pl">' + money(tot.pc) + '</span></td><td class="mono' + (tot.b - tot.p < -0.05 ? " pg-warn" : "") + '">' + hrs(tot.b - tot.p) + ' h<span class="pg-pl">' + money(tot.bc - tot.pc) + "</span></td></tr></tfoot></table></div>" +
      (noRate.length ? '<p class="small pg-warn">No cost rate yet for ' + noRate.map(function (p) { return esc(p.name || "Unnamed"); }).join(", ") + '. Add it on the People tab to work out costs and swaps.</p>' : "") +
      '<div class="pg-btns pg-tool"><button type="button" class="pg-btn" data-a="bfill">Set budget to planned hours</button><button type="button" class="pg-btn" data-a="xbudget">Export budget (Excel)</button></div>';

    /* swap */
    var fromP = person(sw.from) || people[0], toP = person(sw.to) || people[1] || people[0], stId = sw.st && B.stages.some(function (x) { return x.id === sw.st; }) ? sw.st : B.stages[0].id, h = sw.h == null ? 10 : sw.h;
    var rf = rate(fromP), rt = rate(toP), eq = rf && rt ? h * rf / rt : null, have = (P.budget[stId] || {})[fromP.id] || 0;
    html += '<form class="panel tool pg-swap" data-a="swapform"><h3>Swap hours</h3><p class="small">Move budgeted hours from one person to another for the same cost. For example, 10 hours of someone at &pound;85/h buys about 15.5 hours of someone at &pound;55/h.</p><div class="pg-lrow">' +
      '<label class="pg-f"><span class="pg-lab">Stage</span><select id="pgs-st">' + B.stages.map(function (st) { return '<option value="' + st.id + '"' + (st.id === stId ? " selected" : "") + ">" + esc(st.name) + "</option>"; }).join("") + "</select></label>" +
      '<label class="pg-f"><span class="pg-lab">Take hours from</span><select id="pgs-from">' + people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === fromP.id ? " selected" : "") + ">" + esc(p.name || "Unnamed") + (rate(p) ? " (" + money(rate(p)) + "/h)" : "") + "</option>"; }).join("") + "</select></label>" +
      '<label class="pg-f"><span class="pg-lab">Hours</span><input type="text" inputmode="decimal" id="pgs-h" class="pg-n" value="' + h + '"></label>' +
      '<label class="pg-f"><span class="pg-lab">Give them to</span><select id="pgs-to">' + people.map(function (p) { return '<option value="' + p.id + '"' + (p.id === toP.id ? " selected" : "") + ">" + esc(p.name || "Unnamed") + (rate(p) ? " (" + money(rate(p)) + "/h)" : "") + "</option>"; }).join("") + "</select></label>" +
      '<button type="submit" class="pg-btn pri"' + (eq == null || fromP.id === toP.id ? " disabled" : "") + ">Swap</button></div>" +
      '<p class="pg-swapres" aria-live="polite">' + (fromP.id === toP.id ? "Pick two different people." : eq == null ? "Both people need a cost rate to work out the swap." :
        "<b>" + hrs(h) + " h</b> of " + esc(fromP.name) + " at " + money(rf) + "/h = <b>" + money(h * rf) + "</b> = <b>" + hrs(eq) + " h</b> of " + esc(toP.name) + " at " + money(rt) + "/h." + (h > have + 0.05 ? ' <span class="pg-warn">' + esc(fromP.name) + " only has " + hrs(have) + " h budgeted for this stage.</span>" : "")) + "</p></form>";
    return html;
  }
  function readSwap() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : null; };
    UI.swap = { st: g("pgs-st"), from: g("pgs-from"), to: g("pgs-to"), h: Math.max(0, num(g("pgs-h"), 0)) };
  }
  function budgetSheet(P) {
    var B = budgetData(P), head = ["Person", "Rate (£/h)", "Hours/day"];
    B.stages.forEach(function (st) { head.push(st.name + " budget (h)", st.name + " planned (h)"); });
    head.push("Total budget (h)", "Total planned (h)", "Budget cost (£)", "Planned cost (£)");
    return { name: "Budget hours", rows: [head.map(function (h) { return { v: h, b: true }; })].concat(S.team.people.map(function (p) {
      var row = [p.name, rate(p), hpd(p)], tb = 0, tp = 0;
      B.stages.forEach(function (st) { var b = (P.budget[st.id] || {})[p.id] || 0, pl = Math.round(((B.planned[st.id] || {})[p.id] || 0) * 10) / 10; tb += b; tp += pl; row.push(b, pl); });
      return row.concat([tb, tp, Math.round(tb * rate(p)), Math.round(tp * rate(p))]);
    })) };
  }

  /* ---------- exports ---------- */
  function slug(s) { return String(s || "programme").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "programme"; }
  function progRows(P) {
    var R = calc(P), I = R.I;
    return P.tasks.map(function (t) {
      var r = I[t.id], ms = !r.sum && r.dur === 0;
      return { n: r.i + 1, name: new Array(t.lvl + 1).join("    ") + (t.name || ""), dur: r.dur, s: r.es, f: ms ? r.es : r.ef - 1, preds: predText(P, t), people: (t.res || []).map(pname).filter(Boolean).join(", "), pct: Math.round(r.pct), float: r.sum ? "" : r.float, crit: !r.sum && r.crit, sum: r.sum, ms: ms, note: t.note || "" };
    });
  }
  function xserial(n) { return n + 25569; }
  function exportCsv(P) {
    var rows = [["ID", "Task", "Working days", "Start", "Finish", "Follows", "People", "% complete", "Total float (days)", "Critical", "Notes"]].concat(progRows(P).map(function (r) {
      return [r.n, r.name, r.dur, n2d(r.s), n2d(r.f), r.preds, r.people, r.pct, r.float, r.crit ? "Yes" : "", r.note];
    }));
    window.CPExport.csv(slug(P.name) + "-programme.csv", rows);
  }
  function exportXlsx(P) {
    var D = { fmt: "dd/mm/yyyy" };
    var prog = [["ID", "Task", "Working days", "Start", "Finish", "Follows", "People", "% complete", "Total float (days)", "Critical", "Notes"].map(function (h) { return { v: h, b: true }; })].concat(progRows(P).map(function (r) {
      return [r.n, r.sum ? { v: r.name, b: true } : r.name, r.dur, { v: xserial(r.s), fmt: D.fmt }, { v: xserial(r.f), fmt: D.fmt }, r.preds, r.people, r.pct, r.float, r.crit ? "Yes" : "", r.note];
    }));
    var ppl = [["Name", "Role", "Rate (£/h)", "Hours/day", "Allowance"].map(function (h) { return { v: h, b: true }; })].concat(S.team.people.map(function (p) { return [p.name, p.role || "", rate(p), hpd(p), num(p.allowance, 0)]; }));
    window.CPExport.xlsx(slug(P.name) + "-programme.xlsx", [{ name: "Programme", rows: prog, widths: [6, 46, 12, 12, 12, 14, 26, 11, 16, 9, 30] }, { name: "People", rows: ppl, widths: [24, 24, 10, 10, 10] }, budgetSheet(P), leaveSheet()]);
  }
  function leaveSheet() {
    return { name: "Leave", widths: [24, 16, 12, 12, 10, 12, 30], rows: [["Person", "Type", "From", "To", "Half day", "Working days", "Note"].map(function (h) { return { v: h, b: true }; })].concat(S.team.leave.slice().sort(function (x, y) { return d2n(x.from) - d2n(y.from); }).map(function (l) {
      return [pname(l.pid) || "Removed", LEAVE_TYPES.filter(function (t) { return t[0] === l.type; })[0][1], { v: xserial(d2n(l.from)), fmt: "dd/mm/yyyy" }, { v: xserial(d2n(l.to || l.from)), fmt: "dd/mm/yyyy" }, l.half ? (l.half === "am" ? "Morning" : "Afternoon") : "", leaveDays(l), l.note || ""];
    })) };
  }
  /* A standalone SVG of the programme: task table on the left, Gantt on the right, for PNG and print. */
  function ganttSvg(P) {
    var R = calc(P), I = R.I, rows = progRows(P), rh = 18, hh = 36, cols = [[0, 26, "#"], [26, 250, "Task"], [276, 34, "Days"], [310, 62, "Start"], [372, 62, "Finish"], [434, 110, "People"]], lwid = 544;
    var t0 = mondayOf(R.lo - 3), t1 = mondayOf(R.hi + 13) + 7, span = t1 - t0, gw = Math.max(420, Math.min(1400, span * 6)), dw = gw / span;
    var W2 = lwid + gw, H = hh + rows.length * rh + 30, s = [], n, x;
    s.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W2 + " " + H + '" width="' + W2 + '" height="' + H + '" font-family="Arial, Helvetica, sans-serif" font-size="9">');
    s.push('<rect width="' + W2 + '" height="' + H + '" fill="#fff"/>');
    for (n = t0; n < t1; n++) if (!W(n)) s.push('<rect x="' + (lwid + (n - t0) * dw) + '" y="' + hh + '" width="' + dw + '" height="' + (rows.length * rh) + '" fill="#eef2f4"/>');
    var weekStep = dw * 7 < 26 ? (dw * 14 < 26 ? 4 : 2) : 1, wk = 0;
    for (n = t0; n < t1; n++) {
      var a = ymd(n); x = lwid + (n - t0) * dw;
      if (a[2] === 1 || n === t0) s.push('<text x="' + (x + 2) + '" y="13" font-weight="bold" fill="#0a3446">' + MON[a[1] - 1] + " " + a[0] + "</text>");
      if (dow(n) === 1) { s.push('<line x1="' + x + '" x2="' + x + '" y1="' + (hh - 14) + '" y2="' + (hh + rows.length * rh) + '" stroke="#d6dfe4" stroke-width="0.5"/>'); if (wk++ % weekStep === 0) s.push('<text x="' + (x + 2) + '" y="' + (hh - 4) + '" fill="#555">' + a[2] + "</text>"); }
    }
    cols.forEach(function (c) { s.push('<text x="' + (c[0] + 3) + '" y="' + (hh - 4) + '" font-weight="bold" fill="#0a3446">' + c[2] + "</text>"); });
    s.push('<line x1="0" x2="' + W2 + '" y1="' + hh + '" y2="' + hh + '" stroke="#0b4f6c"/>');
    var rowIdx = {};
    P.tasks.forEach(function (t, i) { rowIdx[t.id] = i; });
    rows.forEach(function (r, i) {
      var y = hh + i * rh, t = P.tasks[i], bw = r.sum ? "bold" : "normal", ty = y + rh / 2 + 3;
      if (i % 2) s.push('<rect x="0" y="' + y + '" width="' + lwid + '" height="' + rh + '" fill="#f6f8f9"/>');
      s.push('<line x1="0" x2="' + W2 + '" y1="' + (y + rh) + '" y2="' + (y + rh) + '" stroke="#e3e9ec" stroke-width="0.5"/>');
      var nm = (t.name || "").length > 44 - t.lvl * 2 ? t.name.slice(0, 42 - t.lvl * 2) + "…" : t.name;
      s.push('<text x="3" y="' + ty + '" fill="#555">' + r.n + "</text>");
      s.push('<text x="' + (29 + t.lvl * 9) + '" y="' + ty + '" font-weight="' + bw + '" fill="#0a3446">' + esc(nm) + "</text>");
      s.push('<text x="279" y="' + ty + '">' + r.dur + "</text><text x=\"313\" y=\"" + ty + '">' + fd(r.s) + '</text><text x="375" y="' + ty + '">' + fd(r.f) + "</text>");
      s.push('<text x="437" y="' + ty + '" fill="#555">' + esc(r.people.length > 22 ? r.people.slice(0, 21) + "…" : r.people) + "</text>");
      var R2 = I[t.id], bx = lwid + (R2.es - t0) * dw, bwid = Math.max(1, (R2.ef - R2.es) * dw);
      if (r.sum && bwid < 10) s.push('<rect x="' + bx + '" y="' + (y + 5) + '" width="' + Math.max(3, bwid) + '" height="8" fill="#0a3446"/>');
      else if (r.sum) s.push('<path d="M' + bx + " " + (y + 5) + "h" + bwid + "v8l-3 -3h" + (6 - bwid) + "l-3 3z\" fill=\"#0a3446\"/>");
      else if (r.ms) s.push('<path d="M' + bx + " " + (y + 3) + "l6 6 -6 6 -6 -6z\" fill=\"" + (P.crit && r.crit ? "#c0304f" : "#0a3446") + '"/><text x="' + (bx + 9) + '" y="' + ty + '" fill="#555">' + fd(r.s) + "</text>");
      else {
        var col = P.crit && r.crit ? "#c0304f" : "#0b4f6c";
        s.push('<rect x="' + bx + '" y="' + (y + 4) + '" width="' + bwid + '" height="' + (rh - 8) + '" rx="1.5" fill="' + col + '" fill-opacity="0.35" stroke="' + col + '" stroke-width="0.8"/>');
        if (r.pct) s.push('<rect x="' + bx + '" y="' + (y + 4) + '" width="' + (bwid * r.pct / 100) + '" height="' + (rh - 8) + '" rx="1.5" fill="' + col + '"/>');
      }
    });
    P.tasks.forEach(function (t) {
      (t.preds || []).forEach(function (l) {
        if (rowIdx[l.id] == null) return;
        var a = I[l.id], b = I[t.id], y1 = hh + rowIdx[l.id] * rh + rh / 2, y2 = hh + rowIdx[t.id] * rh + rh / 2;
        var x1 = lwid + ((l.t === "SS" ? a.es : a.ef) - t0) * dw, x2 = lwid + ((l.t === "FF" ? b.ef : b.es) - t0) * dw;
        s.push('<path d="M' + x1 + " " + y1 + "H" + (l.t === "SS" ? Math.min(x1, x2) - 4 : Math.max(x1 + 3, l.t === "FF" ? x2 + 4 : x1 + 3)) + "V" + y2 + "H" + x2 + '" fill="none" stroke="#555" stroke-width="0.6"/>');
      });
    });
    var tn = todayN(); if (tn >= t0 && tn < t1) s.push('<line x1="' + (lwid + (tn - t0) * dw) + '" x2="' + (lwid + (tn - t0) * dw) + '" y1="' + (hh - 14) + '" y2="' + (hh + rows.length * rh) + '" stroke="#137a37" stroke-dasharray="3 2"/>');
    s.push('<text x="3" y="' + (H - 10) + '" fill="#555">' + esc(P.name) + " · printed " + fd(todayN()) + (P.crit ? " · critical tasks in red" : "") + " · weekends and bank holidays shaded · Civil Chartered Path project planner</text>");
    s.push("</svg>");
    return s.join("");
  }

  /* ---------- events ---------- */
  function pickFile() { var f = app.querySelector('[data-a="file"]'); if (f) f.click(); }
  app.addEventListener("click", function (e) {
    var el = e.target.closest("[data-a],[data-tab],[data-zoom]"); if (!el || !app.contains(el)) return;
    var P = cur(), a = el.dataset.a, T = P.tasks;
    var menu = el.closest(".pg-menu"); if (menu && el.tagName !== "SUMMARY") menu.open = false;
    if (el.dataset.tab) { S.ui.tab = el.dataset.tab; UI.calScroll = null; UI.confirm = null; UI.flash = ""; commit(); return; }
    if (el.dataset.zoom) { S.ui.zoom = el.dataset.zoom; UI.scroll = null; save(); render(); return; }
    if (a !== "delproj" && a !== "listdel" && a !== "delperson" && UI.confirm) { UI.confirm = null; }
    switch (a) {
      case "newproj": { var np = blankProject(); S.projects.push(np); S.cur = np.id; S.ui.tab = "programme"; UI.sel = []; flash("New project started. Give it a name above."); commit(); break; }
      case "newtpl": { var tp = blankProject("Example scheme: feasibility to handover"); STAGES.forEach(function (st) { addStage(tp, st.key); }); tp.tasks.forEach(function (t) { if (t.lvl === 0 && t.name !== STAGES[0].name) t.collapsed = true; }); S.projects.push(tp); S.cur = tp.id; S.ui.tab = "programme"; S.ui.zoom = "month"; UI.sel = []; UI.scroll = null; flash("A typical programme from feasibility to handover. Stages after the first are folded: click the arrows to open them. Change the durations to suit your job."); commit(); break; }
      case "stage": { var sk = el.dataset.stage, na = 0; (sk === "all" ? STAGES.map(function (x) { return x.key; }) : [sk]).forEach(function (k2) { na += addStage(P, k2); }); UI.sel = []; flash("Added " + plural(na, "task") + (sk === "all" ? " across every stage" : " for " + STAGES.filter(function (x) { return x.key === sk; })[0].name.toLowerCase()) + ". Each stage follows the last task already in the programme."); commit(); break; }
      case "dupproj": { var cp = JSON.parse(JSON.stringify(P)); cp.id = uid(); cp.name = P.name + " (copy)"; S.projects.push(cp); S.cur = cp.id; flash("Duplicated."); commit(); break; }
      case "delproj":
        if (UI.confirm !== "delproj") { UI.confirm = "delproj"; render(); break; }
        UI.confirm = null; S.projects = S.projects.filter(function (p) { return p.id !== P.id; }); if (!S.projects.length) S.projects.push(blankProject()); S.cur = S.projects[0].id; flash("Project deleted."); commit(); break;
      case "savefile": { var blob = new Blob([JSON.stringify({ app: "cp-programme", v: 1, saved: new Date().toISOString(), data: S }, null, 1)], { type: "application/json" }); window.CPExport ? window.CPExport.download(slug(P.name) + "-planner.json", "application/json", blob) : null; flash("Saved a planner file with every project, the people and their leave."); break; }
      case "openfile": pickFile(); break;
      case "sel": {
        var id = el.dataset.id;
        if (e.shiftKey && UI.sel.length) { var i0 = idxOf(P, UI.sel[UI.sel.length - 1]), i1 = idxOf(P, id); UI.sel = T.slice(Math.min(i0, i1), Math.max(i0, i1) + 1).map(function (t) { return t.id; }); }
        else if (e.ctrlKey || e.metaKey) { var k = UI.sel.indexOf(id); if (k > -1) UI.sel.splice(k, 1); else UI.sel.push(id); }
        else UI.sel = UI.sel.length === 1 && UI.sel[0] === id ? [] : [id];
        keepScroll(); render(); break;
      }
      case "fold": { var ft = T[idxOf(P, el.dataset.id)]; ft.collapsed = !ft.collapsed; commit(); break; }
      case "add": case "addms": { var nt = insertTask(P, newTask(a === "addms" ? "Milestone" : "", a === "addms" ? 0 : 1)); commit(); focusName(nt.id); break; }
      case "details": if (!UI.sel.length) { flash("Select a task first: click its row number."); break; } UI.dialog = { id: UI.sel[0] }; render(); break;
      case "ppl": UI.dialog = { id: el.dataset.id }; UI.sel = [el.dataset.id]; render(); break;
      case "indent": case "outdent": UI.sel.slice().sort(function (x, y) { return a === "indent" ? idxOf(P, x) - idxOf(P, y) : idxOf(P, y) - idxOf(P, x); }).forEach(function (id) { shiftLevel(P, id, a === "indent" ? 1 : -1); }); commit(); break;
      case "up": case "down": if (UI.sel.length) moveBlock(P, UI.sel[0], a === "up" ? -1 : 1); commit(); break;
      case "link": {
        if (UI.sel.length < 2) { flash("Select two or more tasks to link (Ctrl or Shift and click the row numbers)."); break; }
        var ord = UI.sel.slice().sort(function (x, y) { return idxOf(P, x) - idxOf(P, y); });
        for (var j = 1; j < ord.length; j++) { var st = T[idxOf(P, ord[j])]; if (!st.preds.some(function (l) { return l.id === ord[j - 1]; })) st.preds.push({ id: ord[j - 1], t: "FS", lag: 0 }); }
        commit(); break;
      }
      case "unlink": {
        var sel = UI.sel; if (!sel.length) break;
        T.forEach(function (t) { if (sel.indexOf(t.id) > -1) t.preds = sel.length === 1 ? [] : t.preds.filter(function (l) { return sel.indexOf(l.id) < 0; }); });
        commit(); break;
      }
      case "del": if (!UI.sel.length) { flash("Select a task first: click its row number."); break; } deleteTasks(P, UI.sel); commit(); break;
      case "today": UI.goToday = true; render(); break;
      case "compact": S.ui.compact = !S.ui.compact; commit(); break;
      case "showclash": e.preventDefault(); UI.showClash = !UI.showClash; keepScroll(); render(); break;
      case "xcsv": exportCsv(P); break;
      case "xxlsx": exportXlsx(P); break;
      case "xpng": { var doc = new DOMParser().parseFromString(ganttSvg(P), "image/svg+xml"); var svgEl = document.importNode(doc.documentElement, true); svgEl.style.position = "absolute"; svgEl.style.left = "-99999px"; document.body.appendChild(svgEl); window.CPExport.svgToPng(svgEl, slug(P.name) + "-gantt.png", 2).then(function () { svgEl.remove(); }, function () { svgEl.remove(); flash("Couldn't make the PNG in this browser."); }); break; }
      case "xprint": window.CPExport.printHtml(P.name + " programme", '<h1 style="font-size:16px;margin:0 0 6px">' + esc(P.name) + "</h1>" + ganttSvg(P), "@page{size:A3 landscape;margin:10mm}svg{width:100%;height:auto}"); break;
      case "dlgok": dialogSave(); break;
      case "dlgx": UI.dialog = null; render(); break;
      case "dlgdel": deleteTasks(P, [UI.dialog.id]); UI.dialog = null; commit(); break;
      /* lists */
      case "newlist": P.lists.unshift({ id: uid(), name: "New list", tid: null, chain: false, items: [] }); commit(); var li = app.querySelector(".pg-ltitle"); if (li) { li.focus(); li.select(); } break;
      case "listdel": { var lid = el.dataset.list; if (UI.confirm !== "list:" + lid) { UI.confirm = "list:" + lid; render(); break; } UI.confirm = null; P.lists = P.lists.filter(function (L) { return L.id !== lid; }); flash("List deleted. Its tasks stay in the programme."); commit(); break; }
      case "itemdel": { var L1 = listById(P, el.dataset.list); L1.items = L1.items.filter(function (it) { return it.id !== el.dataset.item; }); commit(); break; }
      case "itemin": case "listin": {
        var L2 = listById(P, el.dataset.list), its = a === "itemin" ? L2.items.filter(function (it) { return it.id === el.dataset.item; }) : L2.items;
        var nAdded = addListToProgramme(P, L2, its, !!L2.chain);
        flash(plural(nAdded, "task") + " added to the programme under \u201c" + (L2.name || "Task list") + "\u201d."); commit(); break;
      }
      case "goto": S.ui.tab = "programme"; UI.sel = [el.dataset.id]; var gi = idxOf(P, el.dataset.id), par = null; for (var q = gi - 1; q >= 0; q--) if (T[q].lvl < T[gi].lvl) { T[q].collapsed = false; if (T[q].lvl === 0) break; } UI.scroll = null; commit(); break;
      /* people */
      case "addperson": S.team.people.push({ id: uid(), name: "", role: "", colour: COLOURS[S.team.people.length % COLOURS.length], allowance: 25, rate: "", hpd: 7.5 }); commit(); var ins = app.querySelectorAll('.pg-table input[data-k$=":name"]'); if (ins.length) ins[ins.length - 1].focus(); break;
      case "delperson": {
        var pid = el.dataset.id; if (UI.confirm !== "p:" + pid) { UI.confirm = "p:" + pid; render(); break; }
        UI.confirm = null; S.team.people = S.team.people.filter(function (p) { return p.id !== pid; }); S.team.leave = S.team.leave.filter(function (l) { return l.pid !== pid; });
        S.projects.forEach(function (p) { p.tasks.forEach(function (t) { t.res = t.res.filter(function (r) { return r !== pid; }); }); p.lists.forEach(function (L) { L.items.forEach(function (it) { if (it.owner === pid) it.owner = ""; }); }); });
        commit(); break;
      }
      case "addxday": { var xd = document.getElementById("pg-xdate").value, xn = document.getElementById("pg-xname").value.trim(); if (!xd) { flash("Pick a date first."); break; } S.team.extra = S.team.extra.filter(function (x) { return (x.date || x) !== xd; }).concat([{ date: xd, name: xn || "Closure day" }]); commit(); break; }
      case "delxday": S.team.extra = S.team.extra.filter(function (x) { return (x.date || x) !== el.dataset.date; }); commit(); break;
      /* leave */
      case "mprev": case "mnext": case "mnow": {
        var tn = todayN(), cm = calMonth() || [ymd(tn)[0], ymd(tn)[1]], m;
        if (a === "mnow") m = [ymd(tn)[0], ymd(tn)[1]]; else { var mm = cm[1] + (a === "mnext" ? 1 : -1); m = [cm[0] + (mm > 12 ? 1 : mm < 1 ? -1 : 0), ((mm + 11) % 12) + 1]; }
        UI.month = m; if (!scrollCal(a === "mnow" ? tn - 3 : dn(m[0], m[1], 1), true)) { render(); scrollCal(a === "mnow" ? tn - 3 : dn(m[0], m[1], 1)); }
        break;
      }
      case "cell": {
        var cp2 = el.dataset.pid, cn = +el.dataset.n, ex = (calc(P).LM[cp2] || {})[cn];
        if (ex) { UI.leaveEdit = ex.l.id; render(); var fm = app.querySelector(".pg-leaveform"); if (fm) fm.scrollIntoView({ block: "nearest" }); break; }
        if (!W(cn)) { flash(fdl(cn) + " isn't a working day."); break; }
        S.team.leave.push({ id: uid(), pid: cp2, from: n2d(cn), to: n2d(cn), type: "annual", half: "", note: "" }); UI.lastPid = cp2;
        flash("Booked " + fdl(cn) + " as annual leave for " + pname(cp2) + "."); commit(); break;
      }
      case "leaveedit": UI.leaveEdit = el.dataset.id; render(); window.scrollTo({ top: root.offsetTop, behavior: "smooth" }); break;
      case "leavecancel": UI.leaveEdit = null; render(); break;
      case "leavedel": S.team.leave = S.team.leave.filter(function (l) { return l.id !== UI.leaveEdit; }); UI.leaveEdit = null; flash("Leave deleted."); commit(); break;
      case "xbudget": window.CPExport.xlsx(slug(P.name) + "-budget-hours.xlsx", [budgetSheet(P)]); break;
      case "bfill": { var BD = budgetData(P); BD.stages.forEach(function (st) { var m = BD.planned[st.id] || {}; Object.keys(m).forEach(function (pid) { var bs2 = P.budget[st.id] || (P.budget[st.id] = {}); if (bs2[pid] == null) bs2[pid] = Math.round(m[pid] * 10) / 10; }); }); flash("Empty budget boxes filled with the hours the programme plans now. Boxes you had filled are left alone."); commit(); break; }
      case "gobudget": e.preventDefault(); S.ui.tab = "budget"; commit(); break;
      case "xleave": window.CPExport.xlsx("leave.xlsx", [leaveSheet()]); break;
    }
  });
  function listById(P, id) { return P.lists.filter(function (L) { return L.id === id; })[0]; }
  function itemById(P, id) { var o = null; P.lists.forEach(function (L) { L.items.forEach(function (it) { if (it.id === id) o = it; }); }); return o; }
  function focusName(id) { var el = app.querySelector('[data-k="' + id + ':name"]'); if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); } }

  app.addEventListener("submit", function (e) {
    if (e.target.matches('[data-a="swapform"]')) {
      e.preventDefault(); readSwap(); var P = cur(), w = UI.swap, f = person(w.from), t = person(w.to);
      if (!f || !t || f === t || !rate(f) || !rate(t) || !w.h) return;
      var bs = P.budget[w.st] || (P.budget[w.st] = {}), eq = Math.round(w.h * rate(f) / rate(t) * 10) / 10;
      bs[f.id] = Math.max(0, Math.round(((bs[f.id] || 0) - w.h) * 10) / 10); bs[t.id] = Math.round(((bs[t.id] || 0) + eq) * 10) / 10;
      flash("Swapped " + hrs(w.h) + " h of " + f.name + " for " + hrs(eq) + " h of " + t.name + " (" + money(w.h * rate(f)) + ")."); commit(); return;
    }
    if (!e.target.matches('[data-a="leaveform"]')) return; e.preventDefault();
    var f = { pid: document.getElementById("pgl-pid").value, from: document.getElementById("pgl-from").value, to: document.getElementById("pgl-to").value, type: document.getElementById("pgl-type").value, half: document.getElementById("pgl-half").value, note: document.getElementById("pgl-note").value.trim() };
    if (!f.from) { flash("Pick a start date."); return; }
    if (!f.to || f.to < f.from) f.to = f.from;
    if (f.to !== f.from) f.half = "";
    UI.lastPid = f.pid;
    if (UI.leaveEdit) { var l = S.team.leave.filter(function (x) { return x.id === UI.leaveEdit; })[0]; if (l) Object.keys(f).forEach(function (k) { l[k] = f[k]; }); UI.leaveEdit = null; flash("Leave updated."); }
    else { f.id = uid(); S.team.leave.push(f); flash("Booked " + fmtDays(leaveDays(f)) + " for " + pname(f.pid) + "."); }
    var a = ymd(d2n(f.from)); UI.month = [a[0], a[1]]; UI.calScroll = null;
    commit();
  });

  app.addEventListener("change", function (e) {
    var el = e.target, P = cur(), a = el.dataset.a, k = el.dataset.k;
    if (a === "file") { readFile(el.files && el.files[0]); el.value = ""; return; }
    if (a === "proj") { S.cur = el.value; UI.sel = []; UI.scroll = null; commit(); return; }
    if (a === "pname") { P.name = el.value.trim() || "Untitled project"; commit(); return; }
    if (a === "pstart") { if (el.value) P.start = el.value; commit(); return; }
    if (a === "crit") { P.crit = el.checked; commit(); return; }
    if (a === "around") { P.aroundLeave = el.checked; commit(); return; }
    if (a === "owner") { UI.owner = el.value; render(); return; }
    if (a === "ly") { UI.ly = +el.value; render(); return; }
    if (a === "chain") { listById(P, el.dataset.list).chain = el.checked; commit(false); return; }
    if (a === "region") { S.team.region = el.value; commit(); return; }
    if (a === "ystart") { S.team.yearStart = +el.value; commit(); return; }
    if (a === "wd") { var wd = Array.prototype.map.call(app.querySelectorAll('[data-a="wd"]:checked'), function (c) { return +c.value; }); if (!wd.length) { el.checked = true; flash("Keep at least one working day."); return; } S.team.workDays = wd; commit(); return; }
    if (el.closest(".pg-leaveform")) { leaveFormCount(); return; }
    if (el.closest(".pg-swap")) { swapLive(); return; }
    if (!k) return;
    var p = k.split(":");
    if (p[0] === "new") return;
    if (p[0] === "it") { var it = itemById(P, p[1]); if (!it) return; if (p[2] === "done") it.done = el.checked; else if (p[2] === "days") it.days = Math.max(0, Math.round(num(el.value, 0))); else it[p[2]] = el.value; syncFromItem(P, it); later(); return; }
    if (p[0] === "ls") { var L = listById(P, p[1]); L.name = el.value; if (L.tid && idxOf(P, L.tid) > -1) P.tasks[idxOf(P, L.tid)].name = el.value; later(); return; }
    if (p[0] === "pp") { var pe = person(p[1]); if (!pe) return; pe[p[2]] = /^(allowance|rate|hpd)$/.test(p[2]) ? (el.value.trim() === "" && p[2] === "rate" ? "" : num(el.value, p[2] === "hpd" ? 7.5 : 0)) : el.value; later(); return; }
    if (p[0] === "bh") { var bs = P.budget[p[1]] || (P.budget[p[1]] = {}); var bv = el.value.trim(); if (bv === "") delete bs[p[2]]; else bs[p[2]] = Math.max(0, num(bv, 0)); later(); return; }
    if (p[0] === "ni") return;
    var t = P.tasks[idxOf(P, p[0])]; if (!t) return;
    var f = p[1], v = el.value;
    if (f === "name") t.name = v;
    else if (f === "dur") t.dur = Math.max(0, Math.round(num(v, t.dur)));
    else if (f === "pct") t.pct = clamp(Math.round(num(v, 0)), 0, 100);
    else if (f === "start") t.snet = v || null;
    else if (f === "preds") { var pr = parsePreds(P, t, v); t.preds = pr.preds; flash(pr.bad.length ? "Ignored links I couldn't read: " + pr.bad.join(", ") + ". Use row numbers, e.g. 3, 4SS+2." : ""); }
    syncFromTask(P, t);
    later();
  });
  /* Re-render after the change has landed and focus has moved on, so tabbing through the grid keeps its place. */
  var laterT = 0;
  function later() { save(); clearTimeout(laterT); laterT = setTimeout(function () { keepScroll(); render(); }, 0); }

  app.addEventListener("input", function (e) { if (e.target.closest(".pg-leaveform")) leaveFormCount(); if (e.target.closest(".pg-swap")) swapLive(); });
  function swapLive() { readSwap(); var f = rememberFocus(); var pane = document.getElementById("pg-pane"); var form = app.querySelector(".pg-swap"); if (!form || !pane) return; var tmp = document.createElement("div"); tmp.innerHTML = budgetHtml(cur()); var nf = tmp.querySelector(".pg-swap"); form.querySelector(".pg-swapres").innerHTML = nf.querySelector(".pg-swapres").innerHTML; form.querySelector('[type="submit"]').disabled = nf.querySelector('[type="submit"]').disabled; }
  app.addEventListener("keydown", function (e) {
    var el = e.target, k = el.dataset && el.dataset.k, P = cur();
    if (UI.dialog && e.key === "Escape") { UI.dialog = null; render(); return; }
    if (UI.dialog && e.key === "Enter" && el.tagName === "INPUT" && el.closest(".pg-dlg")) { e.preventDefault(); dialogSave(); return; }
    if (!k) return;
    var p = k.split(":");
    if (p[0] === "new" && e.key === "Enter") {
      e.preventDefault(); var name = el.value.trim(); if (!name) return;
      var t = newTask(name, 1, P.tasks.length ? P.tasks[P.tasks.length - 1].lvl : 0); P.tasks.push(t); UI.sel = []; save(); keepScroll(); render();
      var ne = app.querySelector('[data-k="new:name"]'); if (ne) { ne.focus(); ne.scrollIntoView({ block: "nearest" }); }
      return;
    }
    if (p[0] === "ni" && e.key === "Enter") {
      e.preventDefault(); var tx = el.value.trim(); if (!tx) return;
      listById(P, p[1]).items.push({ id: uid(), text: tx, done: false, owner: UI.owner || "", days: 1, tid: null }); save(); render();
      var ni = app.querySelector('[data-k="ni:' + p[1] + '"]'); if (ni) ni.focus();
      return;
    }
    var i = idxOf(P, p[0]); if (i < 0) return;
    if (e.altKey && e.shiftKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); el.dispatchEvent(new Event("change", { bubbles: true })); shiftLevel(P, p[0], e.key === "ArrowRight" ? 1 : -1); UI.sel = [p[0]]; save(); setTimeout(function () { keepScroll(); render(); focusName(p[0]); }, 0); return; }
    if (e.key === "Enter" && el.tagName === "INPUT") {
      e.preventDefault();
      el.dispatchEvent(new Event("change", { bubbles: true }));
      if (p[1] === "name") { UI.sel = [p[0]]; var nt = insertTask(P, newTask("", 1)); save(); setTimeout(function () { keepScroll(); render(); focusName(nt.id); }, 0); }
      else { var nx = P.tasks[i + 1]; setTimeout(function () { var n2 = nx && app.querySelector('[data-k="' + nx.id + ":" + p[1] + '"]'); if (n2) n2.focus(); }, 5); }
    }
  });

  function readFile(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var j = JSON.parse(r.result), d = fix(j && j.app === "cp-programme" ? j.data : j);
        if (!d) throw new Error("bad");
        d.ui = S.ui; S = d; UI.sel = []; UI.dialog = null; flash("Opened " + file.name + "."); commit();
      } catch (e) { flash("That file isn't a planner file saved from here."); }
    };
    r.readAsText(file);
  }

  render();
})();
