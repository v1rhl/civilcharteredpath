/* Sketch pad: freehand sketches and beam/frame diagrams on an A4 sketch sheet with a title block.
   One sheet, two tool sets (freehand and structured). Everything is kept in this browser (localStorage);
   images added as an underlay are never uploaded anywhere. Drawn as SVG so it exports cleanly to SVG and PNG. */
(function () {
  "use strict";
  window.CP_TOOLS = (window.CP_TOOLS || []).concat([{ id: "sketch", label: "Sketch pad", blurb: "Freehand sketches and beam and frame diagrams on an A4 sheet with a title block, typical details to start from, and PNG, JPEG, SVG or PDF export." }]);
  var view = document.getElementById("view-sketch"); if (!view) return;
  var NS = "http://www.w3.org/2000/svg", GRID = 20, FONT = "Arial, Helvetica, sans-serif", KEY = "cp-sketch";
  /* A4 at 4 units per mm, so a grid square of 20 units is 5 mm on the printed sheet. */
  /* Paper at 4 units per mm, landscape [width, height]; portrait swaps them. */
  /* ISO A sizes, landscape. Sheet units are 0.25 mm on paper; PT is the PDF page size in points. */
  var PAPER = { A4: [1188, 840], A3: [1680, 1188], A2: [2376, 1680], A1: [3364, 2376], A0: [4756, 3364] }, PT = {};
  Object.keys(PAPER).forEach(function (k) { PT[k] = [PAPER[k][0] / 4 * 72 / 25.4, PAPER[k][1] / 4 * 72 / 25.4]; });
  var TBS = { small: 0.75, medium: 0.9, large: 1.1 };
  var NOTE_SC = "Indicative only. Check all dimensions on site. Not for construction.";
  var NOTE = "NOT TO SCALE. This sketch is indicative only and must not be used for construction.";
  var COLORS = [["#15233a", "Black"], ["#b84a32", "Red"], ["#0d6b78", "Teal"], ["#3f6fd1", "Blue"], ["#2e7d32", "Green"], ["#b07a06", "Amber"], ["#7a7f87", "Grey"]];
  var WIDTHS = [[1, "Hairline"], [2, "Fine"], [4, "Medium"], [7, "Heavy"], [14, "Marker"]];
  var LINES = [["solid", "Solid"], ["dashed", "Dashed"], ["dashdot", "Dash-dot"], ["dotted", "Dotted"], ["centre", "Centreline"]];
  var VEG = [["tree", "Tree (plan)"], ["conifer", "Conifer (plan)"], ["bush", "Bush or shrub (plan)"], ["grassp", "Grass or planting (plan)"], ["treel", "Tree (section)"], ["shrubl", "Shrub (section)"], ["grassl", "Grass (section)"]];
  var PATS = [["diag", "Diagonal"], ["cross", "Cross-hatch"], ["concrete", "Concrete"], ["earth", "Soil / earth"], ["steel", "Steel"], ["granular", "Granular stone"], ["sand", "Sand"], ["masonry", "Masonry (brick / block)"], ["riprap", "Riprap / rock armour"], ["fill", "Solid fill"], ["solid", "Light tint"], ["none", "No pattern (fill only)"]];
  /* a hatch can also have a solid fill under its pattern, in any colour and strength */
  var HFILLS = [["", "No fill"]].concat(COLORS).concat([["#ffffff", "White"], ["#f2d16b", "Yellow"], ["#9ec5e8", "Light blue"], ["#b9d9a5", "Light green"], ["#d9c2a5", "Buff"]]);
  var HOPS = [[1, "Solid"], [0.75, "75%"], [0.5, "50%"], [0.3, "30%"], [0.15, "15%"]];
  function hfillOpts(v) { var L = HFILLS.slice(); if (v && !HFILLS.some(function (x) { return x[0] === v; })) L.push([v, "Custom " + v]); return L.map(function (x) { return '<option value="' + x[0] + '"' + ((v || "") === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '<option value="*pick">Any colour…</option>'; }
  /* "Any colour…" in a colour list opens the browser's colour picker (any RGB or hex value); the chosen
     colour is added to the list and applied as if it had been picked there. Cancelling puts the old value back. */
  (function () {
    var inp = null, target = null;
    document.addEventListener("focusin", function (e) { if (e.target.tagName === "SELECT" && e.target.querySelector('option[value="*pick"]') && e.target.value !== "*pick") e.target.dataset.prev = e.target.value; }, true);
    document.addEventListener("pointerdown", function (e) { var t = e.target.closest && e.target.closest("select"); if (t && t.querySelector('option[value="*pick"]') && t.value !== "*pick") t.dataset.prev = t.value; }, true);
    document.addEventListener("change", function (e) {
      var sl = e.target; if (sl.tagName !== "SELECT" || sl.value !== "*pick") return;
      e.stopImmediatePropagation(); target = sl; sl.value = sl.dataset.prev || "";
      if (!inp) { inp = document.createElement("input"); inp.type = "color"; inp.className = "sk-anypick"; inp.setAttribute("aria-label", "Pick any colour"); inp.style.cssText = "position:fixed;opacity:0;width:1px;height:1px;pointer-events:none;"; document.body.appendChild(inp);
        inp.addEventListener("change", function () { if (!target) return; var v = inp.value, sel2 = target; target = null; var op = sel2.querySelector('option[value="' + v + '"]'); if (!op) { op = document.createElement("option"); op.value = v; op.textContent = "Custom " + v; sel2.insertBefore(op, sel2.querySelector('option[value="*pick"]')); } sel2.value = v; sel2.dataset.prev = v; sel2.dispatchEvent(new Event("change", { bubbles: true })); }); }
      if (inp.parentNode !== popHost()) popHost().appendChild(inp);
      var r = sl.getBoundingClientRect(); inp.style.left = r.left + "px"; inp.style.top = r.bottom + "px"; inp.value = /^#[0-9a-f]{6}$/i.test(sl.dataset.prev || "") ? sl.dataset.prev : "#9ec5e8";
      try { inp.showPicker(); } catch (er) { inp.click(); }
    }, true);
  })();
  function hopOpts(v) { return HOPS.map(function (x) { return '<option value="' + x[0] + '"' + ((v == null ? 1 : v) === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join(""); }
  var SEG = { member: 1, line: 1, udl: 1, dim: 1, arrow: 1, rect: 1, circle: 1, section: 1, brk: 1, cloud: 1, slope: 1 }, PTS = { stroke: 1, hatch: 1, poly: 1 };
  /* Tools placed by dragging from one point to another */
  var DRAG2 = { member: 1, line: 1, udl: 1, dim: 1, arrow: 1, rect: 1, circle: 1, section: 1, brk: 1, cloud: 1, slope: 1 };
  var IC = {
    select: '<path d="M6 3l12 9-5.5 1L10 19z"/>',
    pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
    line: '<path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.5"/><circle cx="20" cy="4" r="1.5"/>',
    eraser: '<path d="M9 20h11"/><path d="M4 15l9-9 6 6-8 8H9z"/><path d="M8 11l6 6"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    leader: '<rect x="11" y="3" width="10" height="7" rx="1"/><path d="M11 10L4 19"/><path d="M4 19l1-4M4 19l4-1"/>',
    hatch: '<rect x="4" y="4" width="16" height="16"/><path d="M4 12l8-8M4 20L20 4M12 20l8-8"/>',
    member: '<path d="M3 12h18" stroke-width="3"/>',
    pin: '<path d="M12 6l-6 10h12z"/><path d="M4 19h16"/>',
    xform: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M12 8v8M8 12h8"/>',
    window: '<rect x="3" y="4" width="18" height="13"/><path d="M3 20h8M3 18.5v3M11 18.5v3"/>',
    inset: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L21 21M10 7.5v5M7.5 10h5"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="9" cy="10" r="1.8"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
    clab: '<path d="M2 16c2-1 3-2 5-2M17 12c2-1 3-2 5-3"/><rect x="8" y="9" width="8" height="7" rx="1"/><path d="M10.5 11.5h3M12 11.5v3" stroke-width="1.4"/>',
    contour: '<path d="M3 17c3-4 6 2 9-2s6-6 9-3"/><path d="M3 10c4-3 7 1 10-2s5-3 8-2" stroke-dasharray="0"/><path d="M13 5h4" stroke-width="1.2"/>',
    legend: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M6 9h4M13 9h5M13 15h5"/><rect x="6" y="13" width="4" height="4" fill="currentColor" fill-opacity="0.3"/>',
    roller: '<path d="M12 5l-6 9h12z"/><circle cx="9" cy="17" r="1.6"/><circle cx="15" cy="17" r="1.6"/><path d="M4 20h16"/>',
    fixed: '<path d="M6 4v16" stroke-width="2.4"/><path d="M6 7L3 10M6 12l-3 3M6 17l-3 3"/><path d="M6 12h14"/>',
    pload: '<path d="M12 3v15"/><path d="M7 13l5 5 5-5"/>',
    udl: '<path d="M3 5h18M5 5v12M12 5v12M19 5v12"/><path d="M3 15l2 2 2-2M10 15l2 2 2-2M17 15l2 2 2-2"/>',
    moment: '<path d="M17 16A6.5 6.5 0 1 1 18 9"/><path d="M18 4v5h-5"/>',
    dim: '<path d="M3 12h18M3 7v10M21 7v10"/><path d="M6 10l-3 2 3 2M18 10l3 2-3 2"/>',
    arrow: '<path d="M4 20L19 5"/><path d="M11 5h8v8"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    poly: '<path d="M5 18l2-11 8-3 5 9-6 7z"/>',
    curve: '<path d="M3 18c3-10 7-12 9-6s6 4 9-6"/>',
    fig: '<circle cx="12" cy="5" r="2"/><path d="M12 8v7M8 11h8M12 15l-3 6M12 15l3 6"/>',
    section: '<path d="M4 12h16" stroke-dasharray="4 2 1 2"/><path d="M4 12v-6M20 12v-6M4 6l2 2M4 6L2 8M20 6l2 2M20 6l-2 2"/>',
    north: '<path d="M12 3l5 16-5-4-5 4z"/><path d="M12 3v12"/>',
    veg: '<path d="M12 14c-4 0-6-2-6-5s3-6 6-6 6 3 6 6-2 5-6 5z"/><path d="M12 14v7M9 21h6M12 17l-2-2M12 16l2-2"/>',
    brk: '<path d="M2 12h7l1.5-5 3 10 1.5-5h7"/>',
    cloud: '<path d="M6 8a2 2 0 0 1 4 0a2 2 0 0 1 4 0a2 2 0 0 1 4 0a2 2 0 0 1 0 4a2 2 0 0 1 0 4a2 2 0 0 1-4 0a2 2 0 0 1-4 0a2 2 0 0 1-4 0a2 2 0 0 1 0-4a2 2 0 0 1 0-4z"/>',
    slope: '<path d="M3 6h18"/><path d="M4 6v12M8 6v5M12 6v12M16 6v5M20 6v12"/>',
    wl: '<path d="M7 5h10l-5 7z"/><path d="M5 15h14M8 18h8M10.5 21h3"/>',
    xhair: '<path d="M12 3v7M12 14v7M3 12h7M14 12h7"/><circle cx="12" cy="12" r="1"/>',
    trim: '<path d="M14 3v18M3 12h11"/><path d="M16.5 9.5l4 5M20.5 9.5l-4 5"/>',
    calib: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l1.5 1.5M10 10l2 2M13 7l1.5 1.5"/>',
    offset: '<path d="M3 13L13 3"/><path d="M11 21L21 11" stroke-dasharray="3 2"/><path d="M8.5 8.5l6 6M14.5 14.5v-3.5M14.5 14.5H11"/>'
  };
  var TOOLS = {
    free: [["select", "Select"], ["pen", "Pen"], ["eraser", "Eraser"], ["hatch", "Hatch"], ["text", "Text"], ["leader", "Leader"], ["dim", "Dimension"]],
    struct: [["select", "Select"], ["member", "Member"], ["pin", "Pin"], ["roller", "Roller"], ["fixed", "Fixed"], ["pload", "Point load"], ["udl", "UDL"], ["moment", "Moment"], ["dim", "Dimension"], ["hatch", "Hatch"], ["text", "Text"], ["leader", "Leader"], ["eraser", "Eraser"]],
    kit: [["member", "Member"], ["pin", "Pin"], ["roller", "Roller"], ["fixed", "Fixed"], ["pload", "Point load"], ["udl", "UDL"], ["moment", "Moment"]], /* beam and frame diagram kit, a group in All tools */
    shapes: [["line", "Line"], ["arrow", "Arrow"], ["rect", "Rectangle"], ["circle", "Circle"], ["poly", "Polygon"], ["curve", "Curve"], ["contour", "Contour"], ["clab", "Contour label"], ["section", "Section"], ["north", "North"], ["veg", "Vegetation"], ["fig", "People and vehicles"], ["brk", "Break line"], ["cloud", "Rev cloud"], ["slope", "Slope"], ["wl", "Water level"], ["xhair", "Crosshair"], ["offset", "Offset"], ["trim", "Trim"], ["calib", "Calibrate"], ["image", "Image"], ["inset", "Detail window"], ["window", "New viewport"], ["legend", "Legend"]]
  };
  /* tool groups, in order: the toolbar and All tools both follow them */
  var TGRP = [["base", "", ["select", "eraser"], "Select"], ["modify", "Modify", ["offset", "trim", "calib"], "Modify"], ["lines", "Lines", ["pen", "line", "curve", "contour", "clab", "arrow", "leader", "brk", "section"], "Lines"], ["shapes", "Shapes and fills", ["rect", "circle", "poly", "hatch", "cloud"], "Shapes"],
    ["notes", "Text and dimensions", ["text", "dim"], "Text"], ["objects", "Objects and symbols", ["north", "veg", "fig", "wl", "slope", "xhair", "inset", "window", "legend"], "Objects"], ["kit", "Beam and frame kit", ["member", "pin", "roller", "fixed", "pload", "udl", "moment"], "Beams"]];
  var HINTS = {
    select: "Click to select, drag a box to select several, Shift or Ctrl click to add or remove. Drag to move, drag a corner square to resize, drag the round grip above to rotate (Shift for 15° steps). Delete removes, Ctrl+C / Ctrl+V copy and paste, Ctrl+D duplicates, Ctrl+A selects all, Esc clears.",
    pen: "Draw freehand. Ctrl+Z undoes the last stroke.",
    line: "Click the start, then click the end (or drag). Hold Shift to keep it horizontal, vertical or at 45°.",
    eraser: "Drag over anything to rub it out. Locked items are left alone.",
    hatch: "Click inside any area enclosed by lines or strokes to hatch it (small gaps are bridged, shapes inside are left clear). Or drag for a rectangle. Switch to \"Draw a shape\" to click points round your own outline.",
    text: "Click where the text should go, then type in the box below the sheet.",
    leader: "Press on the point you're labelling and drag to where the note box should sit. Start on a member or symbol and the arrow stays attached to it.",
    member: "Click both ends, or drag, to draw a beam or column. Ends snap to the grid and to the ends of other members.",
    pin: "Click to place a pinned support. Use Rotate to turn it.",
    roller: "Click to place a roller support. Use Rotate to turn it.",
    fixed: "Click to place a fixed support. Rotate it to make a wall for a cantilever.",
    pload: "Click where the load acts. Set its value and direction below.",
    udl: "Drag along the member to place a distributed load. Set its value below.",
    moment: "Click to place an applied moment. Reverse it below.",
    dim: "Click two points, or drag between them, to dimension them. The length is measured for you; type your own text below to override it.",
    arrow: "Click the tail, then the point (or drag). Arrowhead size is in the panel below once it's drawn.",
    rect: "Click one corner, then the opposite corner (or drag). Hold Shift for a square, or pick Square in its right-click options.",
    circle: "Press on the centre and drag out to the radius.",
    arc: "Arc: click where it starts, then where it ends, then move to bend it and click. The radius shows as you go.",
    curve: "Click points along the curve; it bends smoothly through them. Press Enter or double-click to finish, or click the first point to close it.",
    fig: "Click to place a person, car or item of plant at true size for the drawing scale. Right-click the tool to pick which one: people, cars, vans, excavators, a backhoe loader, roller, dumper, lorries, a mixer truck, telehandler and crane, in plan or profile. Sizes are typical: check the machine you'll actually use.",
    poly: "Click each corner, then click the first point again (or press Enter, or double-click) to close the shape.",
    section: "Click the two ends of the cut, or drag along it. Arrows show the viewing direction; Flip side turns them round and you can set the letter.",
    veg: "Pick tree, bush, grass or planting above, then click to place one or drag to size it. Drag its square handle to resize it later.",
    north: "Click to place a north arrow. Drag its round handle to turn it to any angle, or type the angle below.",
    brk: "Drag where the break line should run; the zigzag goes in the middle.",
    cloud: "Drag a box round the change to draw a revision cloud.",
    slope: "Click an existing line, polyline, curve or shape to run the slope marker along it, or drag a straight one along the top of the slope. The ticks point down the slope; Flip side if they're the wrong way.",
    xform: "Click or box-select items, then drag them to move, or drag a corner handle to resize them all together (Shift to stretch). Works on typical details and groups too.",
    window: "Drag a box for a new viewport on the sheet, such as a cross-section or detail, at its own scale with its own scale bar. Dimensions and areas inside it are measured at that scale.",
    inset: "Drag a box round the part of the drawing or map to enlarge. A detail window at a larger scale is added: move it with Select, resize it from its square handle, and drag its round handle to change what it shows.",
    clab: "Click on a contour, hand-drawn or from the map, to put its level there. The label sits along the line on a mask, so the line breaks round it.",
    contour: "Draw a contour by hand: click points along it, then press Enter or double-click to finish. Each one gets its level, labelled on the line. Right-click the tool to set the level of the next one and the step between them.",
    legend: "Open the legend editor: the line types and hatches on the drawing, to put in the legend with your own words.",
    image: "Add a picture or screenshot to the drawing. You can also paste a screenshot straight in with Ctrl+V.",
    wl: "Click on the water line to place a water level marker, then type the level below.",
    xhair: "Click to place a crosshair: a + or an × to mark a point. Choose which in its options.",
    trim: "Trim, as in CAD: click the part of a line, polyline, polygon, curve, arc, rectangle or circle to cut it back to where other lines cross it, or drag across several parts. Shift-click (or switch to Extend) to carry a line's end on to the next line it meets. Every line is a cutting edge unless you pick the edges first.",
    calib: "Calibrate the scale from a measurement: click the two ends of something whose true length you know, such as a dimensioned line on an xref or a wall of known length, and type that length. Then scale the xref to suit, scale the whole drawing to suit, or set the drawing scale from it (the nearest standard scale, with the drawing nudged so the line is exact).",
    offset: "Offset, as in CAD: type a distance (or leave it blank to go through a point), click a line, polyline, polygon, curve, arc, rectangle or circle, then click the side for the copy. Or press on it and drag out to the side. Closed shapes go in or out; corners are mitred. The copy keeps the original's formatting."
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function today() { return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* ---------- Storage ---------- */
  function blankSheet(n, from) {
    return { orient: from ? from.orient : "land", tb: { project: "", ref: "SK-" + pad(n), title: "", date: today() },
      items: [], under: [], seq: 1, grid: true, snap: true, scale: 0.2, showUnder: true, lockUnder: false, showDraw: true, lockDraw: false };
  }
  function loadStore() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.sheets && s.sheets.length) return s; } catch (e) {}
    return { v: 1, cur: 0, mode: "free", sheets: [blankSheet(1)] };
  }
  var S = loadStore();
  if (!S.sheets[S.cur]) S.cur = 0;
  function doc() { return S.sheets[S.cur]; }
  var saveWarned = false;
  function persist() {
    autoStep();
    try { localStorage.setItem(KEY, JSON.stringify(S)); saveWarned = false; }
    catch (e) { if (!saveWarned) status("This browser's storage is full, so the latest changes aren't saved. Remove an image or a sheet, or export your work."); saveWarned = true; }
  }

  /* ---------- State ---------- */
  /* One set of tools: the beam and frame kit is a group in All tools rather than a separate mode. Anyone who
     was in the old beam and frame mode gets the kit on their toolbar. */
  var KIT = TOOLS.kit.map(function (t) { return t[0]; });
  if (S.pins) Object.keys(S.pins).forEach(function (k0) { if (Array.isArray(S.pins[k0])) S.pins[k0] = S.pins[k0].filter(function (t0) { return t0 !== "xform"; }); }); /* Move/resize is part of Select now */
  if (S.mode === "struct") { S.pins = S.pins || {}; var pf0 = (S.pins.free || ["select", "pen", "line", "rect", "text", "dim", "leader", "hatch", "eraser"]).slice(); KIT.forEach(function (k) { if (pf0.indexOf(k) < 0) pf0.push(k); }); S.pins.free = pf0; S.mode = "free"; }
  var mode = "free";
  var tool = { free: "select", struct: "select" }; /* the sketch pad opens on Select */
  var style = { c: COLORS[0][0], w: 2, ls: "solid", pat: "diag", fs: 14, veg: "tree", op: 1 };
  var sel = null; /* {k:"item"|"img", id} */
  var drag = null, pend = null, before = null, k = 1, legBox = {}, legSel = false;
  /* Grip size: a little smaller with a mouse; full size on touch screens, where they're for fingers. */
  var GS = window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? 1 : 0.8;
  var hist = {}; function H() { var id = S.cur; return hist[id] || (hist[id] = { u: [], r: [] }); }

  function byId(id) { var a = doc().items; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function imgById(id) { var a = doc().under; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function newId(p) { var d = doc(); return (p || "i") + (d.seq++); }

  /* ---------- Undo ---------- */
  /* Undo covers the whole sheet: drawing, underlays, title block and every page, view and map setting. The bulky
     map data fetched from services (contours, flow lines, hillshade, layer features) stays out of it. */
  var HEAVY = /^(c|fl|hs|L|csrc|ivSet)$/;
  function snap() { var d = doc(), o = {}, k; for (k in d) if (k !== "map") o[k] = d[k]; if (d.map) { o.map = {}; for (k in d.map) if (!HEAVY.test(k)) o.map[k] = d.map[k]; } return JSON.stringify(o); }
  function restore(str) {
    var o = JSON.parse(str), d = doc(), old = d.map, k;
    for (k in d) if (!(k in o)) delete d[k];
    for (k in o) d[k] = o[k];
    if (d.map && old) for (k in old) if (HEAVY.test(k)) d.map[k] = old[k];
    try { syncControls(); } catch (e) {}
  }
  /* Settings changed straight from a control (no begin/commit round them) still get an undo step: the state before
     is pushed when the change is saved. Quick runs, like dragging a slider, make one step. */
  var lastS = {}, lastAuto = 0;
  function autoStep() {
    if (typeof hist !== "object" || !hist || before !== null) return;
    var now = snap(), prev = lastS[S.cur];
    if (prev != null && prev !== now) { var h = H(), t = Date.now(); if (t - lastAuto > 800 || !h.u.length) { h.u.push(prev); if (h.u.length > 60) h.u.shift(); } h.r = []; lastAuto = t; }
    lastS[S.cur] = now;
  }
  function begin() { if (before === null) before = snap(); }
  function commit() {
    syncLeaders(); reHatch(); try { syncSections(); } catch (er) {}
    var now = snap(), h = H();
    if (before !== null && now !== before) { h.u.push(before); if (h.u.length > 60) h.u.shift(); h.r = []; }
    before = null; lastS[S.cur] = now; persist(); renderAll();
  }
  function undo() { var h = H(); if (!h.u.length) return; h.r.push(snap()); restore(h.u.pop()); lastS[S.cur] = snap(); sel = null; pend = null; persist(); renderAll(); renderProps(); }
  function redo() { var h = H(); if (!h.r.length) return; h.u.push(snap()); restore(h.r.pop()); lastS[S.cur] = snap(); sel = null; persist(); renderAll(); renderProps(); }

  /* ---------- Geometry ---------- */
  function size() { var p = PAPER[doc().paper] || PAPER.A4; return doc().orient === "port" ? [p[1], p[0]] : [p[0], p[1]]; }
  /* Sheet geometry: the frame, the title block (sized small/medium/large or off) and the revision box above it. */
  function geo() {
    var d = doc(), s = size(), W = s[0], Hh = s[1], m = d.frame === false ? 20 : 40, inner = { x: m, y: m, w: W - 2 * m, h: Hh - 2 * m };
    var k2 = TBS[d.tbs || "medium"], G = { W: W, H: Hh, inner: inner, m: m };
    if (!k2) { G.tb = { x: W - m, y: Hh - m, w: 0, h: 0, off: true }; return G; }
    var tw0 = 480 * k2, rh = 30 * k2, nh = 32 * k2, th = 3 * rh + nh, rr = 18 * k2, nrev = d.showRev ? 1 + Math.max(1, (d.revs || []).length) : 0, rvh = nrev * rr;
    G.k = k2; G.rh = rh; G.nh = nh; G.rr = rr;
    G.tbBlock = { x: W - m - tw0, y: Hh - m - th, w: tw0, h: th };
    G.rev = nrev ? { x: W - m - tw0, y: Hh - m - th - rvh, w: tw0, h: rvh } : null;
    G.tb = { x: W - m - tw0, y: Hh - m - th - rvh, w: tw0, h: th + rvh };
    return G;
  }
  function segPts(it) { return [{ x: it.x1, y: it.y1 }, { x: it.x2, y: it.y2 }]; }
  /* A slope marker can follow an alignment (pts) instead of a straight line (x1..y2). */
  function isSeg(t) { return !!SEG[t.type] && !(t.type === "slope" && t.pts); }
  function isPts(t) { return !!PTS[t.type] || (t.type === "slope" && !!t.pts); }
  function norm(it) { var dx = it.x2 - it.x1, dy = it.y2 - it.y1, L = Math.hypot(dx, dy) || 1; return { dx: dx / L, dy: dy / L, nx: dy / L, ny: -dx / L, L: L }; }
  /* ---------- Snapping ----------
     Grid plus object snaps. Object snaps look only at items near the pointer, and the
     snapped point is marked with a small glyph so you can see what it caught. Hold Alt to draw free. */
  var SNAPS = [["grid", "Grid"], ["end", "Endpoint"], ["mid", "Midpoint"], ["cen", "Centre"], ["int", "Intersection"], ["perp", "Perpendicular"], ["tan", "Tangent"], ["par", "Parallel"], ["near", "On a line (coincident)"], ["hv", "Horizontal / vertical"]];
  if (!S.snaps) { S.snaps = {}; SNAPS.forEach(function (x) { S.snaps[x[0]] = x[0] !== "near"; }); }
  if (S.snaps.hv === undefined) S.snaps.hv = true; /* added later: on by default */
  var noSnap = false, snapHit = null, snapRaw = null;
  /* Grid snap follows the zoom: the 20-unit grid square halves (10, 5, 2.5…) while each step is still at least
     SNAP_PX on screen, so zoomed in, points land near the finger instead of jumping to a grid corner far away.
     The finer lines show on the sheet while zoomed (never in exports). */
  var SNAP_PX = 10;
  function gStep() { var g = GRID, px = GRID / (k || 1); while (g > 1.3 && px / 2 >= SNAP_PX) { g /= 2; px /= 2; } return g; }
  /* Horizontal and vertical: a segment within 6° of level or plumb locks to it (Snaps: Horizontal / vertical).
     Holding Shift always locks it, to the nearest 45°. A dashed guide shows while it's locked. */
  function orthoPt(a, q, e) {
    if (!a) return q; var A = Array.isArray(a) ? { x: a[0], y: a[1] } : a, R = snapRaw || q, dx = R.x - A.x, dy = R.y - A.y, L = Math.hypot(dx, dy); if (L < 1) return q; /* level or plumb is judged from where the pointer really is, not the grid point it snapped to: a grid point a square off the start's level made a short line look 20° off, so it never locked */
    var out = null, kind = "";
    if (e && e.shiftKey) { out = constrain(A, q); kind = Math.abs(out.y - A.y) < 0.5 ? "h" : Math.abs(out.x - A.x) < 0.5 ? "v" : "d"; }
    else if (doc().snap && S.snaps.hv && !noSnap && !snapHit) { var ang = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI), tol = e && (e.pointerType === "touch" || e.pointerType === "pen") ? 8 : 6; /* a finger is less exact than a mouse */ if (ang < tol || ang > 180 - tol) { out = { x: q.x, y: A.y }; kind = "h"; } else if (Math.abs(ang - 90) < tol) { out = { x: A.x, y: q.y }; kind = "v"; } }
    if (!out) return q;
    var g = $("sk-snapg"); if (g) { var ext = 4000; g.innerHTML = kind === "d" ? "" : '<path d="' + (kind === "h" ? "M" + r1(A.x - ext) + " " + r1(A.y) + "H" + r1(A.x + ext) : "M" + r1(A.x) + " " + r1(A.y - ext) + "V" + r1(A.y + ext)) + '" fill="none" stroke="#d9480f" stroke-width="' + zw(0.8) + '" stroke-dasharray="' + zw(6) + ' ' + zw(4) + '" vector-effect="non-scaling-stroke" pointer-events="none"/>'; }
    return { x: r1(out.x), y: r1(out.y), hv: kind };
  }
  function snapGeom(skip) { /* segments, circles and key points of every snappable item */
    var segs = [], circs = [], pts = [];
    doc().items.forEach(function (it) {
      if (it.id === skip || it.type === "text" || it.type === "leader" || (it.type === "hatch" && it.seed)) return;
      var add = function (a, b) { segs.push({ a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, id: it.id }); };
      if (it.type === "circle") { circs.push({ c: { x: it.x1, y: it.y1 }, r: Math.hypot(it.x2 - it.x1, it.y2 - it.y1), id: it.id }); return; }
      if (it.type === "rect") { var o = outlineOf(it); for (var i = 0; i < 4; i++) add(o[i], o[i + 1]); pts.push({ x: (it.x1 + it.x2) / 2, y: (it.y1 + it.y2) / 2, k: "cen" }); return; }
      if (it.type === "poly" || (it.type === "hatch" && !it.seed)) { var q = it.pts.concat([it.pts[0]]); for (var j = 0; j < q.length - 1; j++) add(q[j], q[j + 1]); return; }
      if (it.type === "slope" && it.pts) { for (var js = 0; js < it.pts.length - 1; js++) add(it.pts[js], it.pts[js + 1]); return; }
      if (it.type === "stroke") { pts.push({ x: it.pts[0][0], y: it.pts[0][1], k: "end" }, { x: it.pts[it.pts.length - 1][0], y: it.pts[it.pts.length - 1][1], k: "end" }); return; }
      if (isSeg(it)) { if (it.type !== "cloud") add([it.x1, it.y1], [it.x2, it.y2]); return; }
      if (it.x != null) pts.push({ x: it.x, y: it.y, k: "end" });
    });
    return { segs: segs, circs: circs, pts: pts };
  }
  function footOn(s, p, clampIt) { var dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, L2 = dx * dx + dy * dy || 1, t = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / L2; if (clampIt) t = Math.max(0, Math.min(1, t)); return { x: s.a.x + dx * t, y: s.a.y + dy * t, t: t }; }
  function segX(s1, s2) {
    var d1x = s1.b.x - s1.a.x, d1y = s1.b.y - s1.a.y, d2x = s2.b.x - s2.a.x, d2y = s2.b.y - s2.a.y, den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-9) return null;
    var t = ((s2.a.x - s1.a.x) * d2y - (s2.a.y - s1.a.y) * d2x) / den, u = ((s2.a.x - s1.a.x) * d1y - (s2.a.y - s1.a.y) * d1x) / den;
    return t > -1e-6 && t < 1 + 1e-6 && u > -1e-6 && u < 1 + 1e-6 ? [{ x: s1.a.x + d1x * t, y: s1.a.y + d1y * t }] : null;
  }
  function segCirc(s, c) {
    var dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, fx = s.a.x - c.c.x, fy = s.a.y - c.c.y, A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - c.r * c.r, D = B * B - 4 * A * C, o = [];
    if (D < 0 || !A) return o; D = Math.sqrt(D);
    [(-B - D) / (2 * A), (-B + D) / (2 * A)].forEach(function (t) { if (t >= 0 && t <= 1) o.push({ x: s.a.x + dx * t, y: s.a.y + dy * t }); }); return o;
  }
  function circCirc(c1, c2) {
    var dx = c2.c.x - c1.c.x, dy = c2.c.y - c1.c.y, d = Math.hypot(dx, dy); if (!d || d > c1.r + c2.r || d < Math.abs(c1.r - c2.r)) return [];
    var a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, c1.r * c1.r - a * a)), mx = c1.c.x + dx * a / d, my = c1.c.y + dy * a / d;
    return [{ x: mx + h * dy / d, y: my - h * dx / d }, { x: mx - h * dy / d, y: my + h * dx / d }];
  }
  /* Object snaps catch within 12 px on screen at any zoom (it was 12 sheet units at least, which zoomed in
     reached 50 px or more and pulled points well away from the finger). */
  function snapPt(p, opts) {
    var d = doc(), on = S.snaps; opts = opts || {}; snapHit = null; snapRaw = { x: p.x, y: p.y };
    if (!d.snap || opts.free || noSnap) { showSnap(); return { x: r1(p.x), y: r1(p.y) }; }
    var tol = 12 * k, G = snapGeom(opts.skip), from = opts.from || (drag && drag.a) || (pend && pend.pts.length ? { x: pend.pts[pend.pts.length - 1][0], y: pend.pts[pend.pts.length - 1][1] } : null);
    var best = null, bd = tol;
    function cand(q, kind, ref, pri) { var dd = dist(p, q) - (pri || 0); if (dd < bd) { bd = dd; best = { x: q.x, y: q.y, k: kind, ref: ref }; } }
    var nearS = G.segs.filter(function (sg) { return dist(p, footOn(sg, p, true)) < tol * 1.5; }), nearC = G.circs.filter(function (c) { return Math.abs(dist(p, c.c) - c.r) < tol * 1.5 || dist(p, c.c) < tol; });
    /* point snaps win over line snaps, so give them a little priority */
    if (on.end) { G.segs.forEach(function (sg) { cand(sg.a, "end", null, 3); cand(sg.b, "end", null, 3); }); G.pts.forEach(function (q) { if (q.k === "end") cand(q, "end", null, 3); }); G.circs.forEach(function (c) { [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (v) { cand({ x: c.c.x + c.r * v[0], y: c.c.y + c.r * v[1] }, "end", null, 2); }); }); }
    if (on.mid) G.segs.forEach(function (sg) { cand({ x: (sg.a.x + sg.b.x) / 2, y: (sg.a.y + sg.b.y) / 2 }, "mid", null, 3); });
    if (on.cen) { G.circs.forEach(function (c) { cand(c.c, "cen", null, 3); }); G.pts.forEach(function (q) { if (q.k === "cen") cand(q, "cen", null, 3); }); }
    if (on.int) {
      for (var i = 0; i < nearS.length; i++) { for (var j = i + 1; j < nearS.length; j++) (segX(nearS[i], nearS[j]) || []).forEach(function (q) { cand(q, "int", null, 3); }); nearC.forEach(function (c) { segCirc(nearS[i], c).forEach(function (q) { cand(q, "int", null, 3); }); }); }
      for (i = 0; i < nearC.length; i++) for (j = i + 1; j < nearC.length; j++) circCirc(nearC[i], nearC[j]).forEach(function (q) { cand(q, "int", null, 3); });
    }
    if (from && !best) {
      if (on.perp) { nearS.forEach(function (sg) { var f = footOn(sg, from, false); if (f.t > -0.001 && f.t < 1.001 && dist(f, from) > 2) cand(f, "perp", sg, 1); }); nearC.forEach(function (c) { var dd = dist(from, c.c); if (dd > 1) [1, -1].forEach(function (sn) { cand({ x: c.c.x + (from.x - c.c.x) / dd * c.r * sn, y: c.c.y + (from.y - c.c.y) / dd * c.r * sn }, "perp", null, 1); }); }); }
      if (on.tan) nearC.forEach(function (c) { var dx = from.x - c.c.x, dy = from.y - c.c.y, dd = Math.hypot(dx, dy); if (dd <= c.r) return; var a0 = Math.atan2(dy, dx), b = Math.acos(c.r / dd); [a0 + b, a0 - b].forEach(function (a) { cand({ x: c.c.x + c.r * Math.cos(a), y: c.c.y + c.r * Math.sin(a) }, "tan", null, 1); }); });
    }
    if (on.near && !best) { nearS.forEach(function (sg) { cand(footOn(sg, p, true), "near", sg); }); nearC.forEach(function (c) { var dd = dist(p, c.c); if (dd > 1) cand({ x: c.c.x + (p.x - c.c.x) / dd * c.r, y: c.c.y + (p.y - c.c.y) / dd * c.r }, "near"); }); }
    if (from && on.par && !best && dist(p, from) > tol) { /* keep the new line parallel to an existing one */
      var ang = Math.atan2(p.y - from.y, p.x - from.x), L = dist(p, from), pb = null, pd = 2.5 * Math.PI / 180;
      G.segs.forEach(function (sg) { var a2 = Math.atan2(sg.b.y - sg.a.y, sg.b.x - sg.a.x), df = Math.abs(((ang - a2) % Math.PI + 1.5 * Math.PI) % Math.PI - Math.PI / 2); if (df < pd && (a2 * 180 / Math.PI) % 90) { pd = df; pb = sg; } });
      if (pb) { var u = { x: pb.b.x - pb.a.x, y: pb.b.y - pb.a.y }, uL = Math.hypot(u.x, u.y), dot = ((p.x - from.x) * u.x + (p.y - from.y) * u.y) / uL; best = { x: from.x + u.x / uL * dot, y: from.y + u.y / uL * dot, k: "par", ref: pb }; }
    }
    if (!best && on.grid) { var gs = gStep(); best = { x: Math.round(p.x / gs) * gs, y: Math.round(p.y / gs) * gs, k: "grid" }; }
    if (!best) { showSnap(); return { x: r1(p.x), y: r1(p.y) }; }
    snapHit = best.k === "grid" ? null : best; showSnap();
    return { x: r1(best.x), y: r1(best.y) };
  }
  function showSnap() {
    var g = $("sk-snapg"); if (!g) return; var h = snapHit; if (!h) { g.innerHTML = ""; return; }
    var r = 7 * k, x = h.x, y = h.y, a = ' fill="none" stroke="#d9480f" stroke-width="' + zw(1.6) + '" vector-effect="non-scaling-stroke"', o = "";
    var gl = {
      end: '<rect x="' + r1(x - r) + '" y="' + r1(y - r) + '" width="' + r1(2 * r) + '" height="' + r1(2 * r) + '"' + a + "/>",
      mid: '<path d="M' + r1(x) + " " + r1(y - r) + "L" + r1(x + r) + " " + r1(y + r * 0.8) + "L" + r1(x - r) + " " + r1(y + r * 0.8) + 'Z"' + a + "/>",
      cen: '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '"' + a + '/><path d="M' + r1(x - r / 3) + " " + r1(y) + "h" + r1(r / 1.5) + "M" + r1(x) + " " + r1(y - r / 3) + "v" + r1(r / 1.5) + '"' + a + "/>",
      int: '<path d="M' + r1(x - r) + " " + r1(y - r) + "L" + r1(x + r) + " " + r1(y + r) + "M" + r1(x + r) + " " + r1(y - r) + "L" + r1(x - r) + " " + r1(y + r) + '"' + a + "/>",
      perp: '<path d="M' + r1(x - r) + " " + r1(y - r) + "V" + r1(y + r) + "H" + r1(x + r) + "M" + r1(x - r) + " " + r1(y) + "H" + r1(x) + "V" + r1(y + r) + '"' + a + "/>",
      tan: '<circle cx="' + r1(x) + '" cy="' + r1(y + r * 0.2) + '" r="' + r1(r * 0.7) + '"' + a + '/><path d="M' + r1(x - r) + " " + r1(y - r * 0.5) + "H" + r1(x + r) + '"' + a + "/>",
      near: '<path d="M' + r1(x - r) + " " + r1(y - r) + "H" + r1(x + r) + "L" + r1(x - r) + " " + r1(y + r) + "H" + r1(x + r) + 'Z"' + a + "/>",
      par: '<path d="M' + r1(x - r) + " " + r1(y + r * 0.6) + "L" + r1(x - r * 0.2) + " " + r1(y - r * 0.6) + "M" + r1(x + r * 0.2) + " " + r1(y + r * 0.6) + "L" + r1(x + r) + " " + r1(y - r * 0.6) + '"' + a + "/>"
    };
    if (h.ref) o += '<line x1="' + r1(h.ref.a.x) + '" y1="' + r1(h.ref.a.y) + '" x2="' + r1(h.ref.b.x) + '" y2="' + r1(h.ref.b.y) + '" stroke="#d9480f" stroke-width="' + zw(1) + '" stroke-dasharray="' + zw(4) + ' ' + zw(3) + '" vector-effect="non-scaling-stroke" opacity="0.7"/>';
    var names = { end: "Endpoint", mid: "Midpoint", cen: "Centre", int: "Intersection", perp: "Perpendicular", tan: "Tangent", near: "On line", par: "Parallel" };
    o += gl[h.k] + '<text x="' + r1(x + r * 1.4) + '" y="' + r1(y - r * 1.2) + '" font-family="' + FONT + '" font-size="' + r1(10 * k) + '" fill="#d9480f">' + names[h.k] + "</text>";
    g.innerHTML = o;
  }
  function snapDelta(v) { var gs = gStep(); return doc().snap && S.snaps.grid && !noSnap ? Math.round(v / gs) * gs : r1(v); }
  window.addEventListener("pointermove", function (e) { noSnap = e.altKey; }, true);
  window.addEventListener("pointerdown", function (e) { noSnap = e.altKey; }, true);

  /* ---------- Drawing helpers ---------- */
  var mctx = document.createElement("canvas").getContext("2d");
  /* "All text in capitals": the words are kept as typed and shown in capitals, so it can be switched back */
  function cap(s) { var d; try { d = doc(); } catch (e) {} return d && d.caps ? String(s).toUpperCase() : s; }
  function tw(s, sz, bold) { s = cap(s); mctx.font = (bold ? "bold " : "") + sz + "px Arial, Helvetica, sans-serif"; return mctx.measureText(s).width; }
  function dash(ls, w) {
    var b = Math.max(w, 1.5);
    var d = { dashed: [5, 3], dashdot: [8, 3, 0.01, 3], dotted: [0.01, 2.4], centre: [14, 3, 3, 3] }[ls];
    return d ? ' stroke-dasharray="' + d.map(function (v) { return r1(v * b); }).join(" ") + '"' : "";
  }
  function ln(x1, y1, x2, y2, c, w, ls) { return '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"' + dash(ls, w) + "/>"; }
  function head(tx, ty, ux, uy, c, s) { /* arrowhead with its tip at (tx,ty), pointing along (ux,uy) */
    s = s || 12; var bx = tx - ux * s, by = ty - uy * s, px = -uy * s * 0.42, py = ux * s * 0.42;
    return '<path d="M' + r1(tx) + " " + r1(ty) + "L" + r1(bx + px) + " " + r1(by + py) + "L" + r1(bx - px) + " " + r1(by - py) + 'Z" fill="' + c + '"/>';
  }
  function ldrEnd(x1, y1, x2, y2, c, ah, w, def) {
    if (ah === 0) return ln(x1, y1, x2, y2, c, w);
    if (ah === -1) return ln(x1, y1, x2, y2, c, w) + '<circle cx="' + r1(x2) + '" cy="' + r1(y2) + '" r="3.2" fill="' + c + '"/>';
    return arrow(x1, y1, x2, y2, c, w, ah || def || 11);
  }
  function cloudPath(it) {
    var x1 = Math.min(it.x1, it.x2), x2 = Math.max(it.x1, it.x2), y1 = Math.min(it.y1, it.y2), y2 = Math.max(it.y1, it.y2), C = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], d = "M" + x1 + " " + y1;
    for (var i = 0; i < 4; i++) {
      var a = C[i], b = C[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 22)), r = L / n / 2 + 0.01;
      for (var j = 1; j <= n; j++) d += "A" + r1(r) + " " + r1(r) + " 0 0 1 " + r1(a[0] + (b[0] - a[0]) * j / n) + " " + r1(a[1] + (b[1] - a[1]) * j / n);
    }
    return d;
  }
  function arrow(x1, y1, x2, y2, c, w, s) { var L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L; s = s || 12; return ln(x1, y1, x2 - ux * s * 0.8, y2 - uy * s * 0.8, c, w) + head(x2, y2, ux, uy, c, s); }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function txt(x, y, s, c, sz, anchor, extra) { return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-family="' + FONT + '" font-size="' + (sz || 14) + '" fill="' + c + '" text-anchor="' + (anchor || "start") + '"' + (extra || "") + ">" + esc(cap(s)) + "</text>"; }
  function smooth(pts) {
    if (!pts.length) return "";
    if (pts.length === 1) return "M" + pts[0][0] + " " + pts[0][1] + "l0.01 0";
    var d = "M" + pts[0][0] + " " + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) { var a = pts[i], b = pts[i + 1]; d += "Q" + a[0] + " " + a[1] + " " + r1((a[0] + b[0]) / 2) + " " + r1((a[1] + b[1]) / 2); }
    var l = pts[pts.length - 1]; return d + "L" + l[0] + " " + l[1];
  }
  function hpath(it) { return poly(it.pts) + (it.holes || []).map(poly).join(""); }
  function opath(pts) { return "M" + pts.map(function (p) { return p[0] + " " + p[1]; }).join("L"); }
  /* Total length along a line or polyline, written at its middle on a white mask (curves are measured along the bend) */
  function pathLen(pts, curve) {
    if (curve && pts.length > 2) { var tmp = document.createElementNS(NS, "path"); tmp.setAttribute("d", cmr(pts, false)); try { return tmp.getTotalLength(); } catch (e) {} }
    var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L;
  }
  function fmtLev(v) { return String(Math.round(+v * 100) / 100); }
  /* a hand-drawn contour's level, along the line at its middle, the right way up */
  function levLab(pts, c, curve, lev, fs) {
    if (pts.length < 2) return ""; var L = pathLen(pts, curve), half = L / 2, acc = 0, i, q = pts[0], ang = 0;
    for (i = 1; i < pts.length; i++) { var sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + sl >= half || i === pts.length - 1) { var f = sl ? Math.min(1, (half - acc) / sl) : 0; q = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; ang = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180 / Math.PI; break; } acc += sl; }
    if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    var t = fmtLev(lev), sz = fs || 11, w0 = tw(t, sz) + 6;
    return '<g transform="rotate(' + r1(ang) + " " + r1(q[0]) + " " + r1(q[1]) + ')"><rect x="' + r1(q[0] - w0 / 2) + '" y="' + r1(q[1] - sz * 0.6) + '" width="' + r1(w0) + '" height="' + r1(sz * 1.2) + '" fill="#fff"/>' + txt(q[0], q[1] + sz * 0.35, t, c, sz, "middle") + "</g>";
  }
  function lenLab(pts, c, curve) {
    if (!measured() || pts.length < 2) return "";
    var L = pathLen(pts, curve), half = L / 2, acc = 0, i, q = null, ang = 0;
    for (i = 1; i < pts.length; i++) { var sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + sl >= half || i === pts.length - 1) { var f = sl ? Math.min(1, (half - acc) / sl) : 0; q = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; ang = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) * 180 / Math.PI; break; } acc += sl; }
    if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    var t = toM(L).toFixed(2) + " m", w0 = tw(t, 10) + 8;
    return '<g transform="rotate(' + r1(ang) + " " + r1(q[0]) + " " + r1(q[1]) + ')"><rect x="' + r1(q[0] - w0 / 2) + '" y="' + r1(q[1] - 16) + '" width="' + r1(w0) + '" height="13" fill="#fff"/>' + txt(q[0], q[1] - 6, t, c, 10, "middle") + "</g>";
  }
  /* Angle dimension: pts are the vertex and a point on each arm (drawn as: end of first line, corner, end of second line); the arc spans the smaller angle between them */
  function adimStr(it, c) {
    var v = it.pts[0], a = it.pts[1], b = it.pts[2], ta = Math.atan2(a[1] - v[1], a[0] - v[0]), tb = Math.atan2(b[1] - v[1], b[0] - v[0]), d = tb - ta;
    while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
    var la = Math.hypot(a[0] - v[0], a[1] - v[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]), R = it.r || Math.max(18, Math.min(90, Math.min(la, lb) * 0.6));
    var P = function (t, rr) { return [v[0] + Math.cos(t) * rr, v[1] + Math.sin(t) * rr]; }, p1 = P(ta, R), p2 = P(tb, R), pm = P(ta + d / 2, R + 14);
    var deg = Math.abs(d) * 180 / Math.PI, t = (Math.round(deg * 10) / 10) + "°", w0 = tw(t, 10) + 8, sw = Math.max(0.8, (it.w || 1.2));
    var ah = function (pt, tang) { var s0 = 7, l = [pt[0] - Math.cos(tang - 0.35) * s0, pt[1] - Math.sin(tang - 0.35) * s0], r = [pt[0] - Math.cos(tang + 0.35) * s0, pt[1] - Math.sin(tang + 0.35) * s0]; return '<path d="M' + r1(l[0]) + " " + r1(l[1]) + "L" + r1(pt[0]) + " " + r1(pt[1]) + "L" + r1(r[0]) + " " + r1(r[1]) + 'Z" fill="' + c + '"/>'; };
    var dir = d > 0 ? 1 : -1;
    return '<path d="' + opath([a, v, b]) + '" fill="none" stroke="' + c + '" stroke-width="' + r1(sw * 0.6) + '" stroke-dasharray="4 3"/>' +
      '<path d="M' + r1(p1[0]) + " " + r1(p1[1]) + "A" + r1(R) + " " + r1(R) + " 0 0 " + (d > 0 ? 1 : 0) + " " + r1(p2[0]) + " " + r1(p2[1]) + '" fill="none" stroke="' + c + '" stroke-width="' + r1(sw) + '"/>' +
      ah(p1, ta - dir * Math.PI / 2) + ah(p2, tb + dir * Math.PI / 2) +
      '<rect x="' + r1(pm[0] - w0 / 2) + '" y="' + r1(pm[1] - 8) + '" width="' + r1(w0) + '" height="14" fill="#fff"/>' + txt(pm[0], pm[1] + 3.5, t, c, 10, "middle");
  }
  /* a smooth curve through the points (Catmull-Rom as cubic Beziers) */
  function cmr(pts, closed) {
    var n = pts.length; if (n < 3) return opath(pts) + (closed ? "Z" : "");
    var P = function (i) { return closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; }, o = "M" + pts[0][0] + " " + pts[0][1], m = closed ? n : n - 1;
    for (var i = 0; i < m; i++) { var p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      o += "C" + r1(p1[0] + (p2[0] - p0[0]) / 6) + " " + r1(p1[1] + (p2[1] - p0[1]) / 6) + " " + r1(p2[0] - (p3[0] - p1[0]) / 6) + " " + r1(p2[1] - (p3[1] - p1[1]) / 6) + " " + p2[0] + " " + p2[1]; }
    return o + (closed ? "Z" : "");
  }
  function ppath(it) { return it.curve ? cmr(it.pts, !it.open) : it.open ? opath(it.pts) : poly(it.pts); }
  function poly(pts) { return "M" + pts.map(function (p) { return p[0] + " " + p[1]; }).join("L") + "Z"; }
  function patId(pat, c, sc, an) { return "hp-" + pat + "-" + c.replace(/[^0-9a-z]/gi, "") + (sc && sc !== 1 ? "-s" + String(sc).replace(".", "_") : "") + (an ? "-a" + String(an).replace("-", "m").replace(".", "_") : ""); }
  function patDef(pat, c, sc, an) { var d0 = patDef0(pat, c), tf = (an ? "rotate(" + an + ") " : "") + (sc && sc !== 1 ? "scale(" + sc + ")" : ""); return tf ? d0.replace('<pattern id="' + patId(pat, c) + '"', '<pattern id="' + patId(pat, c, sc, an) + '" patternTransform="' + tf.trim() + '"') : d0; }
  function patDef0(pat, c) {
    var id = patId(pat, c), L = function (d, w) { return '<path d="' + d + '" stroke="' + c + '" stroke-width="' + (w || 1) + '" fill="none" stroke-linecap="round"/>'; }, body, s;
    if (pat === "none") { s = 10; body = ""; }
    else if (pat === "fill") return '<pattern id="' + id + '" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="-1" y="-1" width="12" height="12" fill="' + c + '"/></pattern>'; /* the chosen colour, solid */
    else if (pat === "diag") { s = 14; body = L("M0 14L14 0M-4 4L4 -4M10 18L18 10"); }
    else if (pat === "cross") { s = 14; body = L("M0 14L14 0M-4 4L4 -4M10 18L18 10M0 0L14 14M-4 10L4 18M10 -4L18 4"); }
    else if (pat === "steel") { s = 6; body = L("M0 6L6 0M-2 2L2 -2M4 8L8 4", 0.9); }
    else if (pat === "earth") { s = 40; body = L("M3 17l9-9M8 19l9-9M13 21l9-9M23 37l9-9M28 39l9-9", 1.1) + '<circle cx="30" cy="10" r="1.3" fill="' + c + '"/><circle cx="8" cy="33" r="1.3" fill="' + c + '"/><circle cx="36" cy="20" r="1" fill="' + c + '"/>'; }
    else if (pat === "granular") { /* rounded stones of mixed sizes */
      s = 44; body = [[8, 9, 5, 3.6, 20], [24, 6, 4, 3, -15], [37, 12, 4.5, 3.4, 40], [14, 24, 4, 3.2, 70], [30, 26, 5.5, 3.8, -30], [6, 37, 4.2, 3, 10], [21, 38, 3.6, 2.8, 55], [38, 36, 4, 3.2, -60]].map(function (e) { return '<ellipse cx="' + e[0] + '" cy="' + e[1] + '" rx="' + e[2] + '" ry="' + e[3] + '" transform="rotate(' + e[4] + " " + e[0] + " " + e[1] + ')" fill="none" stroke="' + c + '" stroke-width="0.9"/>'; }).join("");
    } else if (pat === "sand") { /* fine stipple */
      s = 24; body = '<g fill="' + c + '">' + [[2, 3], [9, 1], [16, 5], [21, 2], [5, 10], [13, 9], [19, 12], [1, 16], [8, 17], [15, 15], [22, 19], [4, 22], [11, 21], [18, 22]].map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="0.75"/>'; }).join("") + "</g>";
    }
    else if (pat === "masonry") { /* stretcher bond: courses with the joints staggered by half a unit */
      s = 32; body = L("M0 0H32M0 8H32M0 16H32M0 24H32M8 0V8M24 0V8M0 8V16M16 8V16M8 16V24M24 16V24M0 24V32M16 24V32", 0.9);
    } else if (pat === "riprap") { /* large angular rocks packed tight with narrow joints; rocks crossing the tile edge are drawn again on the far side so it tiles without seams */
      s = 84; var rk = "M72.1 4.5L71.8 -7.1L83.9 -13.3L97.4 -2.9L97.7 4.1L81.2 13.1ZM18.3 88.1L18.1 81.3L28.9 72.1L42.6 75.2L41.7 91.5L27.8 98.0ZM67.6 -7.1L67.7 4.4L53.8 11.7L45.7 7.2L46.5 -8.7L54.6 -14.5ZM-1.8 27.1L-1.1 16.2L15.5 7.2L25.2 17.1L24.7 22.1L12.4 36.2ZM29.7 17.2L43.5 11.1L51.4 15.5L54.3 29.9L45.5 36.9L29.5 22.3ZM55.5 15.1L69.6 7.8L78.5 16.5L77.9 26.8L69.4 31.4L58.2 29.7ZM72.7 48.0L71.7 35.1L80.5 30.4L94.1 39.2L95.4 45.5L85.1 56.2ZM14.8 38.8L27.2 24.7L43.6 39.4L42.5 43.8L25.8 50.2L16.0 45.2ZM54.8 57.9L47.2 44.1L48.3 40.0L56.5 33.6L67.7 35.2L68.4 48.1ZM15.6 78.3L2.1 67.4L3.7 59.3L13.8 48.5L23.4 54.1L26.6 68.7ZM27.3 53.6L44.4 46.7L52.0 60.5L52.2 66.1L44.1 71.4L30.8 68.4ZM81.7 67.5L69.7 73.4L56.7 66.5L56.8 60.7L70.5 51.5L83.1 59.3Z", rd = "";
      [-s, 0, s].forEach(function (ox) { [-s, 0, s].forEach(function (oy) { rd += rk.replace(/(-?[\d.]+) (-?[\d.]+)/g, function (m0, x, y) { return r1(+x + ox) + " " + r1(+y + oy); }); }); });
      body = L(rd, 1.1).replace('stroke-linecap="round"', 'stroke-linecap="round" stroke-linejoin="round"');
    }
    else if (pat === "concrete") {
      s = 48; body = '<g fill="' + c + '">' + [[6, 8], [30, 5], [42, 20], [18, 26], [8, 41], [34, 38], [24, 14], [44, 44]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.2"/>'; }).join("") + "</g>" +
        L("M12 14l6 -3 1 6zM36 28l7 1 -4 5zM20 38l5 -4 2 6z", 1);
    } else { return '<pattern id="' + id + '" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="' + c + '" fill-opacity="0.22"/></pattern>'; }
    return '<pattern id="' + id + '" width="' + s + '" height="' + s + '" patternUnits="userSpaceOnUse">' + body + "</pattern>";
  }

  /* Where a leader's arrow points: follows the thing it's attached to. */
  function anchorOf(it) { return attPt(it.att, it.ax, it.ay); }
  function attPt(a, fx, fy) {
    var t = a && byId(a.id);
    if (t) {
      if (isSeg(t)) { if (a.s == null) return { x: t.x1 + (t.x2 - t.x1) * a.t, y: t.y1 + (t.y2 - t.y1) * a.t }; var nq = norm(t); return { x: t.x1 + (nq.dx * a.t + nq.nx * a.s) * nq.L, y: t.y1 + (nq.dy * a.t + nq.ny * a.s) * nq.L }; }
      if (isPts(t) && t.pts.length) return { x: t.pts[0][0] + a.dx, y: t.pts[0][1] + a.dy };
      if ("x" in t) return { x: t.x + a.dx, y: t.y + a.dy };
    }
    return { x: fx, y: fy };
  }
  function makeAttach(t, p, exact) {
    if (!t || t.type === "leader") return null;
    if (exact && isSeg(t)) { var nE = norm(t); if (nE.L > 0) return { id: t.id, t: ((p.x - t.x1) * nE.dx + (p.y - t.y1) * nE.dy) / nE.L, s: ((p.x - t.x1) * nE.nx + (p.y - t.y1) * nE.ny) / nE.L }; } /* keeps the exact point, moving and scaling with the item */
    if (isSeg(t)) { var n = norm(t), tt = ((p.x - t.x1) * n.dx + (p.y - t.y1) * n.dy) / n.L; return { id: t.id, t: Math.max(0, Math.min(1, tt)) }; }
    if (isPts(t)) return { id: t.id, dx: p.x - t.pts[0][0], dy: p.y - t.pts[0][1] };
    return { id: t.id, dx: p.x - t.x, dy: p.y - t.y };
  }
  function syncLeaders() { doc().items.forEach(function (it) {
    if (it.type === "leader") { var a = anchorOf(it); it.ax = r1(a.x); it.ay = r1(a.y); if (it.att && !byId(it.att.id)) it.att = null;
      if (it.ba) { if (!byId(it.ba.id)) it.ba = null; else { var qb = attPt(it.ba, it.bx, it.by); it.bx = r1(qb.x); it.by = r1(qb.y); } } } /* an anchored note box follows its feature too */
    if (it.type === "arrow") ["1", "2"].forEach(function (k) { var at = it["a" + k]; if (!at) return; if (!byId(at.id)) { it["a" + k] = null; return; } var q = attPt(at, it["x" + k], it["y" + k]); it["x" + k] = r1(q.x); it["y" + k] = r1(q.y); }); /* anchored arrow ends follow their feature */
  }); }
  /* The item drawn at a sheet point (not the one given), for anchoring an arrow end to it. */
  function itemAtPt(p, skip) {
    var q = scr(); if (!q) return null;
    return itemAt({ clientX: q.x + p.x * q.s, clientY: q.y + p.y * q.s }, skip);
  }
  /* The note box fits its longest line, or a width set by dragging its grip (it.tw), with the words wrapped to it. */
  function leaderBox(it) {
    var raw = String(it.text || "").split("\n"), sz = it.fs || 14, w = 0, lines = raw;
    if (it.tw) { lines = []; raw.forEach(function (l) { lines = lines.concat(wrapWords(l, it.tw, sz)); }); }
    lines.forEach(function (l) { w = Math.max(w, tw(l, sz)); });
    var W = (it.tw || Math.max(w, 20)) + 18, Hh = lines.length * sz * 1.3 + 12;
    return { x: it.bx - W / 2, y: it.by - Hh / 2, w: W, h: Hh, lines: lines, sz: sz };
  }

  /* A slope marker along an alignment: the top line follows it, with long and short ticks every 12 units
     square to the line at that point. side picks which side the ticks hang. */
  function slopeAlong(it, c) {
    var P = it.pts, sd = it.side === -1 ? -1 : 1, sc = it.s || 1, step = 12 * sc, o = '<path d="' + opath(P) + '" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>', acc = 0, next = 0, n = 0;
    for (var i = 1; i < P.length; i++) {
      var ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, L = Math.hypot(dx, dy); if (!L) continue;
      var ux = dx / L, uy = dy / L, nx = uy * sd, ny = -ux * sd;
      while (next <= acc + L + 1e-6) { var t = next - acc, x = ax + ux * t, y = ay + uy * t, tl = (n % 2 ? 14 : 36) * sc; o += ln(x, y, x + nx * tl, y + ny * tl, c, 1.1); n++; next += step; }
      acc += L;
    }
    return o;
  }
  /* The points of a line, shape or curve on the sheet, for a slope marker to follow. */
  function alignPts(it) {
    if (/^(line|member|arrow)$/.test(it.type)) return [[it.x1, it.y1], [it.x2, it.y2]];
    if (it.type === "rect" || it.type === "circle") return outlineOf(it).map(function (q) { return [r1(q[0]), r1(q[1])]; });
    if (it.type !== "poly" && it.type !== "stroke") return null;
    var el = gContent.querySelector('[data-id="' + it.id + '"] .v path'), out = [];
    if (el && el.getTotalLength) { var L = el.getTotalLength(), n = Math.min(800, Math.max(2, Math.ceil(L / 4))); for (var k = 0; k <= n; k++) { var q = el.getPointAtLength(L * k / n); out.push([r1(q.x), r1(q.y)]); } }
    else out = it.type === "poly" && !it.open ? it.pts.concat([it.pts[0]]) : it.pts.slice();
    return out.length > 1 ? out : null;
  }

  /* Words wrapped to a width: a text box with its width set by its grip (it.tw), and the legend. */
  function wrapWords(line, W, sz, bold) {
    var out = [], cur = ""; String(line).split(/ +/).forEach(function (w0) { var t = cur ? cur + " " + w0 : w0; if (cur && tw(t, sz, bold) > W) { out.push(cur); cur = w0; } else cur = t; }); out.push(cur); return out;
  }
  function textLines(it) { var raw = String(it.text || "").split("\n"); if (!it.tw) return raw; var out = []; raw.forEach(function (l) { out = out.concat(wrapWords(l, it.tw, it.size || 18, it.bold)); }); return out; }
  function textBox(it) { var sz = it.size || 18, ls = textLines(it), w = 0; ls.forEach(function (l) { w = Math.max(w, tw(l, sz, it.bold)); }); if (it.tw) w = it.tw; return { x: it.x, y: it.y, w: w, h: ls.length * sz * 1.25 }; }

  /* ---------- Items ---------- */
  function draw(it) {
    var c = it.c || "#15233a", o = "", i;
    switch (it.type) {
      case "stroke": return '<path d="' + smooth(it.pts) + '" fill="none" stroke="' + c + '" stroke-width="' + it.w + '" stroke-linecap="round" stroke-linejoin="round"' + dash(it.ls, it.w) + "/>";
      case "line": case "member": return ln(it.x1, it.y1, it.x2, it.y2, c, it.w, it.ls) + (it.ml ? lenLab([[it.x1, it.y1], [it.x2, it.y2]], c) : "");
      case "adim": return adimStr(it, c);
      case "hatch":
        return (it.bg ? '<path d="' + hpath(it) + '" fill-rule="evenodd" fill="' + it.bg + '" fill-opacity="' + (it.bo == null ? 1 : it.bo) + '" stroke="none"/>' : "") + '<path d="' + hpath(it) + '" fill-rule="evenodd" fill="' + (it.pat === "none" ? "none" : "url(#" + patId(it.pat, c, it.ps, it.ha) + ")") + '" stroke="' + (it.outline ? it.oc || c : "none") + '" stroke-width="' + (it.w || 2) + '" stroke-linejoin="round"' + (it.outline ? dash(it.ls, it.w || 2) : "") + "/>";
      case "support":
        o = '<g transform="translate(' + it.x + " " + it.y + ") rotate(" + (it.rot || 0) + ')" stroke="' + c + '" fill="none" stroke-linecap="round" stroke-linejoin="round">';
        var ground = function (y) { var g = '<path d="M-24 ' + y + "H24"; for (i = -18; i <= 24; i += 8) g += "M" + i + " " + y + "l-7 8"; return g + '" stroke-width="1.6"/>'; };
        if (it.kind === "fixed") o += '<path d="M-26 0H26" stroke-width="3.5"/>' + ground(0).replace('M-24 0H24', "M-24 0");
        else if (it.kind === "roller") o += '<path d="M0 0L-14 17H14Z" stroke-width="2" fill="#fff"/><circle cx="-7" cy="22" r="5" stroke-width="1.8" fill="#fff"/><circle cx="7" cy="22" r="5" stroke-width="1.8" fill="#fff"/>' + ground(27) + '<circle r="3.2" fill="#fff" stroke-width="1.8"/>';
        else o += '<path d="M0 0L-15 25H15Z" stroke-width="2" fill="#fff"/>' + ground(25) + '<circle r="3.2" fill="#fff" stroke-width="1.8"/>';
        return o + "</g>";
      case "pload":
        var a = (it.ang == null ? 90 : it.ang) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), Lp = 72, tx = it.x - ux * Lp, ty = it.y - uy * Lp;
        o = arrow(tx, ty, it.x, it.y, c, 2.5, 14);
        if (it.label) o += txt(tx - ux * 12, ty - uy * 12 + 5, it.label, c, it.fs || 15, Math.abs(ux) < 0.3 ? "middle" : ux > 0 ? "end" : "start", ' font-weight="bold"');
        return o;
      case "udl":
        var n = norm(it), sd = it.side === -1 ? -1 : 1, nx = n.nx * sd, ny = n.ny * sd, hh = 40, cnt = Math.max(2, Math.round(n.L / 30) + 1);
        o = ln(it.x1 + nx * hh, it.y1 + ny * hh, it.x2 + nx * hh, it.y2 + ny * hh, c, 2);
        for (i = 0; i < cnt; i++) { var t = i / (cnt - 1), px = it.x1 + (it.x2 - it.x1) * t, py = it.y1 + (it.y2 - it.y1) * t; o += arrow(px + nx * hh, py + ny * hh, px, py, c, 1.5, 9); }
        if (it.label) { var mx = (it.x1 + it.x2) / 2 + nx * (hh + 16), my = (it.y1 + it.y2) / 2 + ny * (hh + 16) + 5; o += txt(mx, my, it.label, c, it.fs || 15, "middle", ' font-weight="bold"'); }
        return o;
      case "moment":
        var R = 24, cw = it.dir !== "ccw", t0 = (cw ? 135 : 45) * Math.PI / 180, t1 = (cw ? 405 : -225) * Math.PI / 180;
        var sx = it.x + R * Math.cos(t0), sy = it.y + R * Math.sin(t0), ex = it.x + R * Math.cos(t1), ey = it.y + R * Math.sin(t1);
        var tux = cw ? -Math.sin(t1) : Math.sin(t1), tuy = cw ? Math.cos(t1) : -Math.cos(t1);
        o = '<path d="M' + r1(sx) + " " + r1(sy) + "A" + R + " " + R + " 0 1 " + (cw ? 1 : 0) + " " + r1(ex - tux * 8) + " " + r1(ey - tuy * 8) + '" fill="none" stroke="' + c + '" stroke-width="2.5"/>' + head(ex + tux * 3, ey + tuy * 3, tux, tuy, c, 13) + '<circle cx="' + it.x + '" cy="' + it.y + '" r="2.5" fill="' + c + '"/>';
        if (it.label) o += txt(it.x + R + 10, it.y - R + 2, it.label, c, it.fs || 15, "start", ' font-weight="bold"');
        return o;
      case "dim":
        var dn = norm(it), off = it.o == null ? 30 : it.o, sg = off >= 0 ? 1 : -1, ax1 = it.x1 + dn.nx * off, ay1 = it.y1 + dn.ny * off, ax2 = it.x2 + dn.nx * off, ay2 = it.y2 + dn.ny * off;
        o = ln(it.x1 + dn.nx * sg * 5, it.y1 + dn.ny * sg * 5, ax1 + dn.nx * sg * 8, ay1 + dn.ny * sg * 8, c, 1) + ln(it.x2 + dn.nx * sg * 5, it.y2 + dn.ny * sg * 5, ax2 + dn.nx * sg * 8, ay2 + dn.ny * sg * 8, c, 1);
        o += ln(ax1, ay1, ax2, ay2, c, 1.2) + head(ax1, ay1, -dn.dx, -dn.dy, c, 11) + head(ax2, ay2, dn.dx, dn.dy, c, 11);
        var lab = it.label || dimAuto(it), ang = Math.atan2(dn.dy, dn.dx) * 180 / Math.PI; if (ang > 90.5 || ang < -89.5) ang += 180;
        var ar = ang * Math.PI / 180, upx = Math.sin(ar), upy = -Math.cos(ar), side = (dn.nx * sg * upx + dn.ny * sg * upy) > 0;
        var gap = side ? 7 : 19, lx = (ax1 + ax2) / 2 + dn.nx * sg * gap, ly = (ay1 + ay2) / 2 + dn.ny * sg * gap;
        var dfs = it.fs || 14, msk = it.mask !== false ? '<rect x="' + r1(lx - tw(lab, dfs) / 2 - 3) + '" y="' + r1(ly - dfs * 0.85) + '" width="' + r1(tw(lab, dfs) + 6) + '" height="' + r1(dfs * 1.1) + '" fill="#fff" transform="rotate(' + r1(ang) + " " + r1(lx) + " " + r1(ly) + ')"/>' : "";
        return o + msk + txt(lx, ly, lab, c, dfs, "middle", ' transform="rotate(' + r1(ang) + " " + r1(lx) + " " + r1(ly) + ')"');
      case "inset": return insetFrame(it);
      case "image": return '<image href="' + it.src + '" x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" preserveAspectRatio="none"/>' + (it.border ? '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="none" stroke="' + c + '" stroke-width="1.5"/>' : "");
      case "text":
        var sz = it.size || 18, ls = textLines(it), mw = 0;
        if (it.mask !== false || it.border) { ls.forEach(function (l) { mw = Math.max(mw, tw(l, sz, it.bold)); }); if (it.tw) mw = it.tw; }
        var bp = it.border ? 6 : 4; /* a border sits a little further out than the plain mask */
        return (it.mask !== false || it.border ? '<rect x="' + r1(it.x - bp) + '" y="' + r1(it.y - bp + 2) + '" width="' + r1(mw + 2 * bp) + '" height="' + r1(ls.length * sz * 1.25 + 2 * bp - 4) + '" fill="' + (it.mask !== false ? "#fff" : "none") + '"' + (it.border ? ' stroke="' + c + '" stroke-width="' + r1(Math.max(1, sz / 14)) + '"' : "") + "/>" : "") + '<text font-family="' + FONT + '" font-size="' + sz + '" fill="' + c + '"' + (it.bold ? ' font-weight="bold"' : "") + ">" + ls.map(function (l, j) { return '<tspan x="' + it.x + '" y="' + r1(it.y + sz * 0.85 + j * sz * 1.25) + '">' + (esc(cap(l)) || " ") + "</tspan>"; }).join("") + "</text>";
      case "arrow": return arrow(it.x1, it.y1, it.x2, it.y2, c, it.w, it.ah || Math.max(11, it.w * 4)).replace("<line ", "<line" + dash(it.ls, it.w) + " ");
      case "rect": return '<rect x="' + Math.min(it.x1, it.x2) + '" y="' + Math.min(it.y1, it.y2) + '" width="' + r1(Math.abs(it.x2 - it.x1)) + '" height="' + r1(Math.abs(it.y2 - it.y1)) + '" fill="' + (it.fill ? "#fff" : "none") + '" stroke="' + c + '" stroke-width="' + it.w + '" stroke-linejoin="round"' + dash(it.ls, it.w) + "/>";
      case "circle": return '<circle cx="' + it.x1 + '" cy="' + it.y1 + '" r="' + r1(Math.hypot(it.x2 - it.x1, it.y2 - it.y1)) + '" fill="' + (it.fill || "none") + '" stroke="' + c + '" stroke-width="' + it.w + '"' + dash(it.ls, it.w) + "/>";
      case "fig": return figStr(it, c);
      case "poly": return '<path d="' + ppath(it) + '" fill="none" stroke="' + c + '" stroke-width="' + it.w + '" stroke-linejoin="round"' + dash(it.ls, it.w) + "/>" + (it.ml ? lenLab(it.open ? it.pts : it.pts.concat([it.pts[0]]), c, it.curve) : "") + (it.lev != null ? levLab(it.open ? it.pts : it.pts.concat([it.pts[0]]), c, it.curve, it.lev, it.fs) : "");
      case "cloud": return '<path d="' + cloudPath(it) + '" fill="none" stroke="' + c + '" stroke-width="' + (it.w || 2) + '" stroke-linejoin="round"/>';
      case "brk":
        var bn = norm(it), bz = it.s || 1, mx2 = (it.x1 + it.x2) / 2, my2 = (it.y1 + it.y2) / 2, zz = [[it.x1 - bn.dx * 8, it.y1 - bn.dy * 8], [mx2 - bn.dx * 9 * bz, my2 - bn.dy * 9 * bz], [mx2 - bn.dx * 4 * bz + bn.nx * 16 * bz, my2 - bn.dy * 4 * bz + bn.ny * 16 * bz], [mx2 + bn.dx * 4 * bz - bn.nx * 16 * bz, my2 + bn.dy * 4 * bz - bn.ny * 16 * bz], [mx2 + bn.dx * 9 * bz, my2 + bn.dy * 9 * bz], [it.x2 + bn.dx * 8, it.y2 + bn.dy * 8]];
        return '<path d="M' + zz.map(function (q) { return r1(q[0]) + " " + r1(q[1]); }).join("L") + '" fill="none" stroke="' + c + '" stroke-width="' + (it.w || 1.5) + '" stroke-linejoin="round"/>';
      case "slope":
        if (it.pts) return slopeAlong(it, c);
        var sn = norm(it), sd2 = it.side === -1 ? -1 : 1, sc2 = it.s || 1, step = 12 * sc2, cnt2 = Math.floor(sn.L / step), sl = ln(it.x1, it.y1, it.x2, it.y2, c, 1.8);
        for (i = 0; i <= cnt2; i++) { var tx2 = it.x1 + sn.dx * step * i, ty2 = it.y1 + sn.dy * step * i, tl = (i % 2 ? 14 : 36) * sc2; sl += ln(tx2, ty2, tx2 + sn.nx * sd2 * tl, ty2 + sn.ny * sd2 * tl, c, 1.1); }
        return sl;
      case "section":
        var cn = norm(it), cs = it.side === -1 ? -1 : 1, csz = it.s || 1, ar = 28 * csz, lab2 = it.label || "A", fz = it.fs || 20;
        o = ln(it.x1, it.y1, it.x2, it.y2, c, 1.2, "centre") + ln(it.x1, it.y1, it.x1 + cn.dx * 26 * csz, it.y1 + cn.dy * 26 * csz, c, 4) + ln(it.x2, it.y2, it.x2 - cn.dx * 26 * csz, it.y2 - cn.dy * 26 * csz, c, 4);
        [[it.x1, it.y1], [it.x2, it.y2]].forEach(function (q) {
          o += arrow(q[0], q[1], q[0] + cn.nx * cs * ar, q[1] + cn.ny * cs * ar, c, 2, 12 * Math.sqrt(csz));
          o += txt(q[0] + cn.nx * cs * (ar + 14) , q[1] + cn.ny * cs * (ar + 14) + fz * 0.35, lab2, c, fz, "middle", ' font-weight="bold"');
        });
        return o;
      case "veg": return vegStr(it, c);
      case "north":
        var ns = it.s || 1;
        return '<g transform="translate(' + it.x + " " + it.y + ") rotate(" + (it.rot || 0) + ") scale(" + ns + ')"><circle r="24" fill="none" stroke="' + c + '" stroke-width="1.4"/><path d="M0 -30L11 14L0 5L-11 14Z" fill="#fff" stroke="' + c + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 -30L0 5L-11 14Z" fill="' + c + '"/>' + txt(0, -36, "N", c, 16, "middle", ' font-weight="bold"') + "</g>";
      case "clab": /* a contour level placed by hand: along the line, on a white mask so the line breaks round it */
        var cz = it.fs || 11, ct2 = fmtLev(it.lev), cw = tw(ct2, cz) + 6;
        return '<g transform="rotate(' + r1(it.ang || 0) + " " + r1(it.x) + " " + r1(it.y) + ')"><rect x="' + r1(it.x - cw / 2) + '" y="' + r1(it.y - cz * 0.6) + '" width="' + r1(cw) + '" height="' + r1(cz * 1.2) + '" fill="#fff"/>' + txt(it.x, it.y + cz * 0.35, ct2, c, cz, "middle") + "</g>";
      case "xhair": /* a point marker: + or ×, with a small gap at the centre so the point itself stays visible */
        var xs = it.s || 1;
        return '<g transform="translate(' + it.x + " " + it.y + ") rotate(" + (it.kind === "x" ? 45 : 0) + ") scale(" + xs + ')" stroke="' + c + '" stroke-width="' + r1((it.w || 1.6) / xs) + '" stroke-linecap="round" fill="none"><path d="M0 -14V-3M0 3V14M-14 0H-3M3 0H14"/><rect x="-14" y="-14" width="28" height="28" stroke="none" fill="transparent"/></g>';
      case "wl":
        var ws = it.s || 1;
        o = '<g transform="translate(' + it.x + " " + it.y + ") scale(" + ws + ')" stroke="' + c + '" fill="none" stroke-linecap="round"><path d="M-9 -15H9L0 0Z" stroke-width="1.6" stroke-linejoin="round"/><path d="M-12 5H12M-7 10H7M-3 15H3" stroke-width="1.6"/></g>';
        if (it.label) o += txt(it.x + 15 * ws, it.y - 4 * ws, it.label, c, it.fs || 14, "start");
        return o;
      case "leader":
        var b = leaderBox(it), A = anchorOf(it), cx = it.bx, cy = it.by, ddx = A.x - cx, ddy = A.y - cy, f = Math.min(Math.abs(ddx) > 0.01 ? (b.w / 2) / Math.abs(ddx) : 1e9, Math.abs(ddy) > 0.01 ? (b.h / 2) / Math.abs(ddy) : 1e9);
        if (it.nobox) { if (it.mask !== false) o += '<rect x="' + r1(b.x + 5) + '" y="' + r1(b.y + 4) + '" width="' + r1(b.w - 8) + '" height="' + r1(b.h - 6) + '" fill="#fff"/>'; var ex = A.x < b.x ? b.x - 3 : A.x > b.x + b.w ? b.x + b.w + 3 : null; if (ex !== null) o += ldrEnd(ex, cy, A.x, A.y, c, it.ah, 1.2, 10); b.lines.forEach(function (l, j) { o += txt(b.x + 9, b.y + 6 + b.sz * 1.3 * j + b.sz, l, c, b.sz); }); return o; }
        if (f < 1) o += ldrEnd(cx + ddx * f, cy + ddy * f, A.x, A.y, c, it.ah, 1.5);
        o += '<rect x="' + r1(b.x) + '" y="' + r1(b.y) + '" width="' + r1(b.w) + '" height="' + r1(b.h) + '" rx="3" fill="#fff" stroke="' + c + '" stroke-width="1.5"/>';
        b.lines.forEach(function (l, j) { o += txt(b.x + 9, b.y + 6 + b.sz * 1.3 * j + b.sz, l, c, b.sz); });
        return o;
    }
    return "";
  }
  /* Drawing scale: with 1:N set, one sheet unit (0.25 mm on paper) is 0.25·N mm on the ground. */
  /* Extra map layers. Natural England publishes its open data as ArcGIS feature services; BGS publishes the
     1:50k geology as a WMS; OS Open Rivers and OS Open Roads come from Esri UK's
     copies in the ArcGIS Living Atlas (public, OGL), and you can load your own GeoJSON instead. */
  var NE = "https://services.arcgis.com/JJzESW51TqeY9uat/ArcGIS/rest/services/", HE = "https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services/";
  var MAPL = [
    { id: "bgsb", name: "BGS bedrock", kind: "wms", url: "https://map.bgs.ac.uk/arcgis/services/BGS_Detailed_Geology/MapServer/WMSServer", layer: "BGS.50k.Bedrock", rest: "https://map.bgs.ac.uk/arcgis/rest/services/BGS_Detailed_Geology/MapServer/4", src: "BGS Geology 50k WMS", attr: "Geology: contains British Geological Survey materials © UKRI" },
    { id: "bgss", name: "BGS superficial", kind: "wms", url: "https://map.bgs.ac.uk/arcgis/services/BGS_Detailed_Geology/MapServer/WMSServer", layer: "BGS.50k.Superficial.deposits", rest: "https://map.bgs.ac.uk/arcgis/rest/services/BGS_Detailed_Geology/MapServer/3", src: "BGS Geology 50k WMS", attr: "Geology: contains British Geological Survey materials © UKRI" },
    { id: "sssi", name: "SSSI", kind: "fs", url: NE + "SSSI_England/FeatureServer/0", src: "Natural England, Sites of Special Scientific Interest", stroke: "#b84a32", fill: "#b84a32", fo: 0.12, dash: "6 3", attr: "Contains Natural England data © Natural England" },
    { id: "awi", name: "Ancient woodland", kind: "fs", url: NE + "Ancient_Woodland_England/FeatureServer/0", src: "Natural England, Ancient Woodland Inventory", stroke: "#2e7d32", fill: "#2e7d32", fo: 0.15, attr: "Contains Natural England data © Natural England" },
    { id: "phi", name: "Priority habitats", kind: "fs", url: NE + "Priority_Habitats_Inventory_England/FeatureServer/0", src: "Natural England, Priority Habitats Inventory", stroke: "#7a9a2b", fill: "#9bbf3b", fo: 0.12, attr: "Contains Natural England data © Natural England" },
    { id: "sac", name: "Special Areas of Conservation", kind: "fs", url: NE + "Special_Areas_of_Conservation_England/FeatureServer/0", src: "Natural England, Special Areas of Conservation (SAC)", stroke: "#7b3fa0", fill: "#7b3fa0", fo: 0.1, dash: "8 3 2 3", attr: "Contains Natural England data © Natural England" },
    { id: "spa", name: "Special Protection Areas", kind: "fs", url: NE + "Special_Protection_Areas_England/FeatureServer/0", src: "Natural England, Special Protection Areas (SPA)", stroke: "#0d6b78", fill: "#0d6b78", fo: 0.1, dash: "2 3", attr: "Contains Natural England data © Natural England" },
    { id: "ramsar", name: "Ramsar sites", kind: "fs", url: NE + "Ramsar_England/FeatureServer/0", src: "Natural England, Ramsar wetland sites", stroke: "#1f5fa8", fill: "#3f8fd1", fo: 0.12, attr: "Contains Natural England data © Natural England" },
    /* Historic England, National Heritage List for England and conservation areas */
    { id: "helb", name: "Listed buildings", kind: "fs", url: HE + "National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer/0", src: "Historic England, National Heritage List for England: listed building points", stroke: "#8a1c1c", fill: "#c0392b", fo: 0.9, attr: "Contains Historic England data © Historic England 2026 (OGL)" },
    { id: "hesm", name: "Scheduled monuments", kind: "fs", url: HE + "National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer/6", src: "Historic England, National Heritage List for England: scheduled monuments", stroke: "#8a1c1c", fill: "#c0392b", fo: 0.18, attr: "Contains Historic England data © Historic England 2026 (OGL)" },
    { id: "hepg", name: "Registered parks and gardens", kind: "fs", url: HE + "National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer/7", src: "Historic England, National Heritage List for England: registered parks and gardens", stroke: "#4f7a28", fill: "#6c9a3a", fo: 0.12, dash: "6 3", attr: "Contains Historic England data © Historic England 2026 (OGL)" },
    { id: "heca", name: "Conservation areas", kind: "fs", url: HE + "Conservation_Areas/FeatureServer/0", src: "Historic England, conservation areas as supplied by local planning authorities (coverage varies)", stroke: "#b07a06", fill: "#e3a81b", fo: 0.12, dash: "10 4", attr: "Contains Historic England data © Historic England 2026 (OGL)" },
    { id: "rivers", grp: "OS open data (ArcGIS Living Atlas, hosted by Esri UK)", name: "OS Open Rivers", kind: "fs", url: "https://services.arcgis.com/qHLhLQrcvEnxjtPr/arcgis/rest/services/OS_OpenRivers/FeatureServer/0", src: "OS Open Rivers (current release), hosted by Esri UK in the ArcGIS Living Atlas. GB watercourses, lakes and canals.", stroke: "#3f6fd1", line: true, attr: "Rivers: contains OS data © Crown copyright and database right 2026 (OGL), via Esri UK" },
    { id: "roads", name: "OS Open Roads", kind: "fs", url: "https://services.arcgis.com/qHLhLQrcvEnxjtPr/arcgis/rest/services/OS_OpenRoads/FeatureServer/1", src: "OS Open Roads road links, hosted by Esri UK in the ArcGIS Living Atlas. GB road network.", stroke: "#8d6e63", line: true, attr: "Roads: contains OS data © Crown copyright and database right 2026 (OGL), via Esri UK" }
  ];
  /* Environment Agency flood data (England), drawn by the EA's own WMS services in the EA's own colours;
     the legend shows the EA's published key for each (its GetLegendGraphic image). */
  var EAA = "© Environment Agency copyright and/or database right 2025. All rights reserved. Open Government Licence v3.0";
  var EA = "https://environment.data.gov.uk/spatialdata/", EAG = "https://environment.data.gov.uk/geoservices/datasets/", EAL = "/wms?service=WMS&version=1.3.0&request=GetLegendGraphic&format=image%2Fpng&width=20&height=20&layer=";
  MAPL = MAPL.concat([
    { id: "eafz", grp: "Flood (Environment Agency, England)", name: "Flood Zones 2 and 3", kind: "wms", mpp: 1, url: EA + "flood-map-for-planning-flood-zones/wms", layer: "Flood_Zones_2_3_Rivers_and_Sea", leg: EAG + "04532375-a198-476e-985e-0579a0a11b47" + EAL + "Flood_Zones_2_3_Rivers_and_Sea", src: "Environment Agency, Flood Map for Planning (Rivers and Sea): Flood Zones 2 and 3. Ignores flood defences.", attr: "Flood zones: " + EAA },
    { id: "earofsw", name: "Surface water flood risk (extent)", kind: "wms", mpp: 1, maxN: 50000, url: EA + "nafra2-risk-of-flooding-from-surface-water/wms", layer: "rofsw", leg: EAG + "b5aaa28d-6eb9-460e-8d6f-43caa71fbe0e" + EAL + "rofsw", src: "Environment Agency, Risk of Flooding from Surface Water (NaFRA2), flood extent. Shown at 1:50,000 or larger.", attr: "Surface water flood risk: " + EAA },
    { id: "eafsa", name: "Flood storage areas", kind: "wms", mpp: 1, url: EA + "flood-map-for-planning-rivers-and-sea-flood-storage-areas/wms", layer: "Flood_Map_for_Planning_Rivers_and_Sea_Flood_Storage_Areas", leg: EAG + "86ca7c80-d465-11e4-afe1-f0def148f590" + EAL + "Flood_Map_for_Planning_Rivers_and_Sea_Flood_Storage_Areas", src: "Environment Agency, Flood Map for Planning (Rivers and Sea): flood storage areas", attr: "Flood storage areas: " + EAA },
    { id: "eahfm", name: "Historic flood map", kind: "wms", mpp: 1, url: EA + "historic-flood-map/wms", layer: "Historic_Flood_Map", leg: EAG + "889885c0-d465-11e4-9507-f0def148f590" + EAL + "Historic_Flood_Map", src: "Environment Agency, Historic Flood Map: the maximum extent of recorded floods", attr: "Historic flood map: " + EAA },
    { id: "eafwa", name: "Flood warning areas", kind: "wms", mpp: 1, url: EA + "flood-warning-areas/wms", layer: "Flood_Warning_Areas", leg: EAG + "87e5d78f-d465-11e4-9343-f0def148f590" + EAL + "Flood_Warning_Areas", src: "Environment Agency, Flood Warning Areas", attr: "Flood warning areas: " + EAA }
  ]);
  var SCALES = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 1250, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 200000]; /* out to 1:200,000 for catchment and location plans */
  function nS(n) { return "1:" + Number(n).toLocaleString("en-GB"); }
  function toM(u, N0) { var N = N0 || doc().dscale; return N ? u / 4 * N / 1000 : u / GRID * (doc().scale || 0.2); }
  function fromM(m) { var N = doc().dscale; return N ? m * 1000 / N * 4 : m / (doc().scale || 0.2) * GRID; }
  function fmtM(m) { var a = Math.abs(m); if (a >= 10000) return (Math.round(m / 10) / 100) + " km"; return a >= 1 || !doc().dscale ? (Math.round(m * 100) / 100) + " m" : Math.round(m * 1000) + " mm"; }
  function kitOn() { return doc().items.some(function (it) { return /^(member|support|pload|udl|moment)$/.test(it.type); }) || KIT.some(function (k) { return pinsFor("free").indexOf(k) > -1; }); }
  function measured() { return !!doc().dscale || kitOn(); } /* beam and frame diagrams read lengths from the grid square */
  function loopsOf(it) { if (it.type === "circle") return null; if (it.type === "rect" || it.type === "cloud") { var o = outlineOf({ type: "rect", x1: it.x1, y1: it.y1, x2: it.x2, y2: it.y2 }); return [o.slice(0, 4)]; } return [it.pts].concat(it.holes || []); }
  function shoelace(L) { var a = 0; for (var i = 0; i < L.length; i++) { var p = L[i], q = L[(i + 1) % L.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
  function areaOf(it) { if (it.type === "circle") { var R = Math.hypot(it.x2 - it.x1, it.y2 - it.y1); return Math.PI * R * R; } var ls = loopsOf(it); return Math.max(0, shoelace(ls[0]) - ls.slice(1).reduce(function (s2, L) { return s2 + shoelace(L); }, 0)); }
  function perimOf(it) { if (it.type === "circle") return 2 * Math.PI * Math.hypot(it.x2 - it.x1, it.y2 - it.y1); return loopsOf(it).reduce(function (s2, L) { for (var i = 0; i < L.length; i++) { var p = L[i], q = L[(i + 1) % L.length]; s2 += Math.hypot(q[0] - p[0], q[1] - p[1]); } return s2; }, 0); }
  function centroidOf(it) { if (it.type === "circle") return { x: it.x1, y: it.y1 }; var L = loopsOf(it)[0], x = 0, y = 0; L.forEach(function (q) { x += q[0]; y += q[1]; }); return { x: x / L.length, y: y / L.length }; }
  function fmtArea(u2, N0) { var m1 = toM(1, N0), a = u2 * m1 * m1; if (a >= 1e6) return (Math.round(a / 1e4) / 100) + " km² (" + Math.round(a / 1e4).toLocaleString("en-GB") + " ha)"; return a >= 10000 ? (Math.round(a / 100) / 100) + " ha (" + Math.round(a).toLocaleString("en-GB") + " m²)" : a >= 100 ? Math.round(a).toLocaleString("en-GB") + " m²" : (Math.round(a * 100) / 100) + " m²"; }
  function scaleAt(x, y) { var N = 0; doc().items.forEach(function (o) { if (o.type === "inset" && o.blank && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) N = o.N; }); return N || doc().dscale; }
  function dimAuto(it) { var m = toM(Math.hypot(it.x2 - it.x1, it.y2 - it.y1), scaleAt((it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2)); return it.unit === "mm" ? Math.round(m * 1000) + "" : it.unit === "m" ? (Math.round(m * 1000) / 1000) + " m" : fmtM(m); }
  /* Vegetation stamps: drawn from the item's radius with a fixed pseudo-random pattern seeded by its id,
     so each one looks hand-drawn but never changes when redrawn or exported. */
  function vegRand(seed) { var h = 2166136261; String(seed).split("").forEach(function (ch) { h = Math.imul(h ^ ch.charCodeAt(0), 16777619); }); return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
  function vegBlob(cx, cy, R, ry, n, rnd, bulge) { /* scalloped outline round an ellipse */
    var pts = [], d = "", i; for (i = 0; i < n; i++) { var a = (i + rnd() * 0.3) / n * Math.PI * 2, f = 0.9 + rnd() * 0.1; pts.push([cx + Math.cos(a) * R * f, cy + Math.sin(a) * ry * f, a]); }
    for (i = 0; i < n; i++) { var A = pts[i], B = pts[(i + 1) % n], am = (A[2] + (i === n - 1 ? B[2] + Math.PI * 2 : B[2])) / 2; if (!i) d += "M" + r1(A[0]) + " " + r1(A[1]); d += "Q" + r1(cx + Math.cos(am) * R * bulge) + " " + r1(cy + Math.sin(am) * ry * bulge) + " " + r1(B[0]) + " " + r1(B[1]); }
    return d + "Z";
  }
  /* Scale figures and plant, drawn at true size for the sheet's scale. Sizes are typical, worked out from first
     principles: [length, width, x offset of the box centre, y offset] in metres. */
  var FIG = [["personel", "Person, 1.75 m (profile, for sections)"], ["person", "Person (plan)"], ["car", "Car, 4.5 × 1.8 m (plan)"], ["exc", "Excavator, 21 t (plan)"], ["dumper", "Dumper, 9 t (plan)"], ["tipper", "Tipper lorry, 8-wheel (plan)"], ["tele", "Telehandler (plan)"], ["crane", "Mobile crane, 50 t, outriggers out (plan)"], ["van", "Van, 5.4 × 2.0 m (plan)"], ["miniexc", "Mini excavator, 1.5 t (plan)"], ["midiexc", "Midi excavator, 8 t (plan)"], ["backhoe", "Backhoe loader (plan)"], ["roller", "Roller, single drum (plan)"], ["mixer", "Concrete mixer truck (plan)"], ["carel", "Car, 4.5 × 1.5 m (profile)"], ["excel", "Excavator, 21 t (profile)"], ["tipperel", "Tipper lorry, 8-wheel (profile)"]];
  var FIGE = { person: [0.55, 0.35], personel: [0.6, 1.8, 0, 0.9], car: [4.5, 1.8], exc: [10.2, 3.2, 2.6], dumper: [4.3, 2.3], tipper: [10, 2.55], tele: [6.4, 2.4, 0.75], crane: [11.5, 7.0], van: [5.4, 2.0], miniexc: [3.0, 1.0, 0.6], midiexc: [5.7, 2.3, 1.2], backhoe: [6.1, 2.35, -0.45], roller: [4.7, 2.15, 0.05], mixer: [9.0, 2.5], carel: [4.5, 1.5, 0, 0.75], excel: [8.3, 3.6, 1.95, 1.8], tipperel: [10, 3.3, 0, 1.65] }; /* profiles: (x, y) is on the ground, at the middle of the wheelbase */
  function figStr(it, c) {
    var u = fromM(1), x = it.x, y = it.y, kd = it.kind || "person", sw = Math.max(0.8, Math.min(2, u * 0.05)), o = "";
    var S = ' fill="none" stroke="' + c + '" stroke-width="' + r1(sw) + '" stroke-linejoin="round" stroke-linecap="round"', F = ' fill="' + c + '" fill-opacity="0.08" stroke="' + c + '" stroke-width="' + r1(sw) + '" stroke-linejoin="round"';
    var ds = ' fill="none" stroke="' + c + '" stroke-width="' + r1(sw * 0.8) + '" stroke-dasharray="' + r1(u * 0.4) + " " + r1(u * 0.25) + '"';
    var R = function (cx, cy, w, h, st, rr) { return '<rect x="' + r1(x + (cx - w / 2) * u) + '" y="' + r1(y + (cy - h / 2) * u) + '" width="' + r1(w * u) + '" height="' + r1(h * u) + '"' + (rr ? ' rx="' + r1(rr * u) + '"' : "") + (st || S) + "/>"; };
    var L = function (pts, st) { return '<path d="M' + pts.map(function (q) { return r1(x + q[0] * u) + " " + r1(y + q[1] * u); }).join("L") + '"' + (st || S) + "/>"; };
    var C = function (cx, cy, r, st) { return '<circle cx="' + r1(x + cx * u) + '" cy="' + r1(y + cy * u) + '" r="' + r1(r * u) + '"' + (st || S) + "/>"; };
    if (kd === "person") o += '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(0.27 * u) + '" ry="' + r1(0.14 * u) + '"' + F + "/>" + C(0, 0, 0.1, F);
    else if (kd === "personel") { /* (x, y) is at the feet */
      o += C(0, -1.64, 0.11, F) + '<path d="M' + [[-0.08, -1.52], [-0.21, -1.45], [-0.25, -1.0], [-0.2, -0.98], [-0.17, -1.3], [-0.15, -0.9], [-0.14, 0], [-0.03, 0], [0, -0.85], [0.03, 0], [0.14, 0], [0.15, -0.9], [0.17, -1.3], [0.2, -0.98], [0.25, -1.0], [0.21, -1.45], [0.08, -1.52]].map(function (q) { return r1(x + q[0] * u) + " " + r1(y + q[1] * u); }).join("L") + 'Z"' + F + "/>";
      o += L([[-0.5, 0], [0.5, 0]]);
    } else if (kd === "car") o += R(0, 0, 4.5, 1.8, F, 0.35) + L([[0.9, -0.8], [1.2, 0], [0.9, 0.8]]) + L([[-1.3, -0.8], [-1.5, 0], [-1.3, 0.8]]) + R(-0.2, 0, 2.0, 1.4, S, 0.2);
    else if (kd === "exc") /* tracks, slewing upper body and boom, facing right */
      o += R(0, -1.3, 4.45, 0.6, F) + R(0, 1.3, 4.45, 0.6, F) + C(-0.3, 0, 1.45, F) + R(-0.3, 0, 2.6, 2.5, S, 0.3) + R(0.6, -0.75, 0.9, 0.9, S) + R(3.9, 0, 5.4, 0.55, F) + R(7.1, 0, 1.1, 1.3, F, 0.15);
    else if (kd === "dumper") o += R(0, 0, 4.3, 2.3, F, 0.15) + R(1.15, 0, 1.9, 2.2, S, 0.1) + R(-1.25, 0, 0.9, 1.6, S) + [[-1.4, -1.05], [-1.4, 1.05], [1.3, -1.05], [1.3, 1.05]].map(function (q) { return R(q[0], q[1], 1.1, 0.4, F); }).join("");
    else if (kd === "tipper") o += R(-1.15, 0, 7.4, 2.55, F, 0.1) + R(3.85, 0, 2.3, 2.5, F, 0.2) + L([[-4.85, -1.27], [2.55, 1.27]], ds);
    else if (kd === "tele") o += R(0, 0, 4.9, 2.4, F, 0.3) + R(-0.4, -0.65, 1.2, 0.95, S) + R(1.4, 0.35, 5.2, 0.45, S) + L([[3.6, -0.6], [3.6, 0.9]]) + L([[3.6, -0.4], [4.8, -0.4]]) + L([[3.6, 0.7], [4.8, 0.7]]);
    else if (kd === "crane") { /* carrier with outriggers out and pads, the boom stowed over the front */
      o += R(0, 0, 11.5, 2.75, F, 0.2) + R(4.6, 0, 1.6, 2.6, S) + C(-1.2, 0, 1.3, S) + R(1.5, 0, 6.5, 0.7, S);
      [[-3.0, -1], [-3.0, 1], [3.3, -1], [3.3, 1]].forEach(function (q) { o += L([[q[0], q[1] * 1.37], [q[0], q[1] * 3.0]], ds) + R(q[0], q[1] * 3.15, 0.6, 0.6, F); });
    }
    else if (kd === "van") o += R(0, 0, 5.4, 2.0, F, 0.3) + R(-0.45, 0, 3.6, 1.8, S, 0.1) + L([[1.7, -0.85], [2.0, 0], [1.7, 0.85]]);
    else if (kd === "miniexc") /* rubber tracks, round house, dozer blade at the back, arm and bucket forward */
      o += R(0, -0.38, 1.5, 0.24, F) + R(0, 0.38, 1.5, 0.24, F) + C(-0.1, 0, 0.55, F) + R(0.95, 0, 1.7, 0.22, F) + R(1.95, 0, 0.3, 0.45, F) + R(-0.85, 0, 0.15, 1.0, F);
    else if (kd === "midiexc")
      o += R(0, -0.9, 2.8, 0.45, F) + R(0, 0.9, 2.8, 0.45, F) + C(-0.2, 0, 1.15, F) + R(0.3, -0.55, 0.8, 0.8, S, 0.1) + R(2.1, 0, 3.0, 0.4, F) + R(3.8, 0, 0.5, 0.9, F) + R(-1.55, 0, 0.2, 2.3, F);
    else if (kd === "backhoe") /* loader bucket at the front (right), backhoe arm and stabilisers at the back */
      o += R(0, 0, 3.6, 2.2, F, 0.2) + R(-0.2, 0, 1.6, 1.8, S, 0.1) + R(2.35, 0, 0.5, 2.35, F) + R(-2.5, 0, 1.5, 0.35, F) + R(-3.35, 0, 0.3, 0.7, F) + L([[-1.8, -1.1], [-2.1, -1.6]]) + L([[-1.8, 1.1], [-2.1, 1.6]]) + R(-2.1, -1.6, 0.4, 0.3, F) + R(-2.1, 1.6, 0.4, 0.3, F);
    else if (kd === "roller") /* smooth drum at the front, tyres at the back */
      o += R(1.8, 0, 1.2, 2.15, F, 0.1) + R(-0.6, 0, 3.4, 1.9, F, 0.2) + R(-0.5, 0, 1.2, 1.4, S, 0.1) + R(-1.5, -0.85, 1.0, 0.4, F) + R(-1.5, 0.85, 1.0, 0.4, F);
    else if (kd === "mixer") /* cab at the front (right), drum on the chassis */
      o += R(3.6, 0, 1.8, 2.5, F, 0.2) + R(-0.9, 0, 7.2, 2.5, S, 0.1) + R(-0.8, 0, 5.6, 2.2, F, 1.0) + L([[-3.6, -0.4], [-3.6, 0.4]]);
    else if (kd === "carel") { /* side view, typical hatchback-to-saloon size */
      o += L([[-2.25, -0.3], [-2.25, -0.85], [-1.0, -0.95], [-0.5, -1.5], [0.9, -1.5], [1.5, -0.95], [2.25, -0.85], [2.25, -0.3], [-2.25, -0.3]], F) + L([[-0.4, -0.98], [-0.25, -1.4], [0.8, -1.4], [1.25, -0.98], [-0.4, -0.98]]) + C(-1.4, -0.32, 0.32) + C(1.4, -0.32, 0.32) + L([[-2.7, 0], [2.7, 0]]);
    } else if (kd === "excel") { /* tracks, house and cab, boom and dipper reaching forward to the bucket */
      o += R(0, -0.45, 4.45, 0.9, F, 0.3) + R(-0.4, -1.6, 3.0, 1.3, F, 0.1) + R(0.75, -2.65, 0.9, 1.3, S, 0.08) + L([[0.9, -1.7], [3.6, -3.6], [5.6, -1.3]]) + L([[1.1, -2.0], [3.6, -3.35]]) + L([[5.6, -1.3], [5.25, -0.35], [6.1, -0.45], [5.6, -1.3]], F) + L([[-2.6, 0], [6.4, 0]]);
    } else if (kd === "tipperel") { /* cab at the front (right), tipping body behind, four axles */
      o += L([[-5, -1.05], [2.7, -1.05]]) + R(-1.2, -2.05, 7.6, 1.9, F, 0.05) + L([[2.85, -0.8], [2.85, -3.3], [4.3, -3.3], [5, -2.3], [5, -0.8], [2.85, -0.8]], F) + L([[3.05, -2.25], [3.05, -3.1], [4.15, -3.1], [4.7, -2.25], [3.05, -2.25]]) +
        [-3.9, -2.85, 2.05, 3.9].map(function (q) { return C(q, -0.5, 0.5); }).join("") + L([[-5.4, 0], [5.4, 0]]);
    }
    if (it.lab !== false) { var nm = (FIG.filter(function (f) { return f[0] === kd; })[0] || [0, ""])[1].replace(/ \((plan|elevation|profile)(, for sections)?\)/, "").replace(/, outriggers out/, ""), ext = FIGE[kd] || [1, 1]; o += txt(x + (ext[2] || 0) * u, y + (ext[1] / 2 - (ext[3] || 0)) * u + 12, nm, c, 9, "middle", ' stroke="#fff" stroke-width="3" paint-order="stroke"'); }
    return o;
  }
  /* the trunk in plan: a dot, or a solid circle at its true diameter when one is set */
  function trunkStr(it, x, y, r0, c, sw) { return it.tr ? '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(it.tr) + '" fill="' + c + '" stroke="' + c + '" stroke-width="' + r1(sw) + '"/>' : '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(Math.max(2, r0)) + '" fill="' + c + '"/>'; }
  /* The planting list shows each stamp as a small picture: the select stays (hidden) and holds the value. */
  var vegPrev = null;
  function vegPreviews() {
    if (vegPrev) return vegPrev; vegPrev = {};
    var tmp = document.createElementNS("http://www.w3.org/2000/svg", "svg"); tmp.setAttribute("style", "position:absolute;left:-9999px;top:0;width:200px;height:200px"); document.body.appendChild(tmp);
    VEG.forEach(function (v) { var g = vegStr({ kind: v[0], x: 0, y: 0, r: 40, sd: "preview" }, "currentColor"); tmp.innerHTML = "<g>" + g + "</g>"; var bb; try { bb = tmp.firstChild.getBBox(); } catch (e) {} bb = bb && bb.width ? bb : { x: -45, y: -45, width: 90, height: 90 }; var pd = 4, m = Math.max(bb.width, bb.height) + 2 * pd; vegPrev[v[0]] = '<svg viewBox="' + r1(bb.x + bb.width / 2 - m / 2) + " " + r1(bb.y + bb.height / 2 - m / 2) + " " + r1(m) + " " + r1(m) + '" width="34" height="34" aria-hidden="true">' + g + "</svg>"; });
    tmp.remove(); return vegPrev;
  }
  /* People and vehicles: the list opens with a small drawing of each beside its name */
  var figPrev = null, figOpen = null;
  document.addEventListener("pointerdown", function (e) { if (figOpen && !figOpen.list.contains(e.target) && !figOpen.btn.contains(e.target)) { figOpen.close(); figOpen = null; } }, true);
  function figPreviews() {
    if (figPrev) return figPrev; figPrev = {};
    var tmp = document.createElementNS("http://www.w3.org/2000/svg", "svg"); tmp.setAttribute("style", "position:absolute;left:-9999px;top:0;width:400px;height:400px"); document.body.appendChild(tmp);
    FIG.forEach(function (v) { var g = ""; try { g = figStr({ kind: v[0], x: 0, y: 0, lab: false }, "currentColor"); } catch (e) {} tmp.innerHTML = "<g>" + g + "</g>"; var bb; try { bb = tmp.firstChild.getBBox(); } catch (e) {} bb = bb && bb.width ? bb : { x: -10, y: -10, width: 20, height: 20 }; var m = Math.max(bb.width, bb.height) * 1.08, w2 = Math.max(bb.width, m), h2 = Math.max(bb.height, m);
      figPrev[v[0]] = '<svg viewBox="' + r1(bb.x + bb.width / 2 - w2 / 2) + " " + r1(bb.y + bb.height / 2 - h2 / 2) + " " + r1(w2) + " " + r1(h2) + '" width="40" height="40" aria-hidden="true" vector-effect="non-scaling-stroke">' + g + "</svg>"; });
    tmp.remove(); return figPrev;
  }
  /* Hatch patterns: the same kind of list, with a swatch of each pattern */
  var hatPrev = null, hatN = 0;
  function hatPreviews() {
    if (hatPrev) return hatPrev; hatPrev = {};
    PATS.forEach(function (v) { var d = patDef0(v[0], "#15233a").replace(/id="hp-/, 'id="hpv-'), id = (d.match(/id="([^"]+)"/) || [])[1];
      hatPrev[v[0]] = '<svg class="sk-hatsw" viewBox="0 0 60 40" width="40" height="40" aria-hidden="true"><defs>' + d + '</defs><rect x="0.5" y="0.5" width="59" height="39" fill="url(#' + id + ')" stroke="#15233a" stroke-width="1"/></svg>'; });
    return hatPrev;
  }
  function hatPicker(selEl) { figPicker(selEl, { items: PATS, prev: hatPreviews, name: "Hatch pattern", cls: "sk-hatlist", hide: ["solid"] }); } /* Light tint is left out: transparency does the same */
  /* Fill colours: a grid of colour swatches, with the name on hover */
  function fillSw(v) { return v === "*pick" ? '<i class="sk-fsw sk-fsw-any" aria-hidden="true">+</i>' : v ? '<i class="sk-fsw" style="background:' + v + '" aria-hidden="true"></i>' : '<i class="sk-fsw sk-fsw-none" aria-hidden="true"></i>'; }
  function fillPicker(selEl) { figPicker(selEl, { items: function (sl) { return [].map.call(sl.options, function (o) { return [o.value, o.textContent]; }); }, prev: function () { return fillSw; }, name: "Fill colour", cls: "sk-filllist", swatch: true }); }
  function figPicker(selEl, cfg) {
    if (!selEl || selEl.dataset.fp) return; selEl.dataset.fp = "1"; selEl.classList.add("sk-vegsel");
    var LST = cfg ? cfg.items : FIG, LNM = cfg ? cfg.name : "People and vehicles", SW = cfg && cfg.swatch; /* swatch: colours only, names as tooltips */
    var lst = function () { var L = typeof LST === "function" ? LST(selEl) : LST; return cfg && cfg.hide ? L.filter(function (v) { return cfg.hide.indexOf(v[0]) < 0 || v[0] === selEl.value; }) : L; };
    var P = cfg ? cfg.prev() : figPreviews(), btn = document.createElement("button"); btn.type = "button"; btn.className = "sk-figdd" + (cfg ? " " + cfg.cls : ""); btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-label", cfg ? cfg.name : "Figure");
    var nm = function (k) { var L = lst(), f = L.filter(function (x) { return x[0] === k; })[0] || L[0]; return f[1]; };
    var PV = function (k) { return (typeof P === "function" ? P(k) : P[k] || "").replace(/hpv-/g, "hpv" + (++hatN) + "-"); }; /* each swatch gets its own pattern id: a shared id points at the first copy, which may sit in a hidden popup and draw nothing */
    var paint = function () { btn.innerHTML = PV(selEl.value) + (SW ? "" : "<span>" + nm(selEl.value) + "</span>") + '<i aria-hidden="true">▾</i>'; if (SW) btn.title = nm(selEl.value); };
    paint(); selEl.after(btn); selEl._fpPaint = paint; /* when code sets the value, it repaints the button */
    var list = null, close = function () { if (list) { list.remove(); list = null; btn.setAttribute("aria-expanded", "false"); } };
    btn.addEventListener("click", function () {
      if (list) return close();
      list = document.createElement("div"); list.className = "sk-figlist" + (cfg ? " " + cfg.cls : ""); list.setAttribute("role", "listbox"); list.setAttribute("aria-label", LNM);
      list.innerHTML = SW ? lst().map(function (v) { return '<button type="button" role="option" data-fv="' + esc(v[0]) + '" aria-selected="' + (selEl.value === v[0]) + '" title="' + esc(v[1]) + '" aria-label="' + esc(v[1]) + '">' + PV(v[0]) + "</button>"; }).join("") : lst().map(function (v) { var m2 = v[1].match(/^(.*?)(?: \((plan|profile[^)]*)\))?$/); return '<button type="button" role="option" data-fv="' + v[0] + '" aria-selected="' + (selEl.value === v[0]) + '">' + PV(v[0]) + "<span>" + m2[1] + "<small>" + (m2[2] ? m2[2].replace(", for sections", "") : "") + "</small></span></button>"; }).join("");
      popHost().appendChild(list); btn.setAttribute("aria-expanded", "true");
      var r = btn.getBoundingClientRect(), lh = list.offsetHeight, lw = list.offsetWidth, top = r.bottom + 4; if (top + lh > innerHeight - 8) top = Math.max(8, r.top - lh - 4);
      list.style.left = Math.max(8, Math.min(r.left, innerWidth - lw - 8)) + "px"; list.style.top = top + "px";
      var on = list.querySelector('[aria-selected="true"]'); if (on) on.focus({ preventScroll: true }); if (on) on.scrollIntoView({ block: "nearest" });
      list.addEventListener("click", function (e) { var b = e.target.closest("[data-fv]"); if (!b) return; if (selEl.value !== "*pick") selEl.dataset.prev = selEl.value; selEl.value = b.dataset.fv; close(); paint(); selEl.dispatchEvent(new Event("change", { bubbles: true })); });
      list.addEventListener("keydown", function (e) { var bs = [].slice.call(list.querySelectorAll("[data-fv]")), i = bs.indexOf(document.activeElement); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var n = bs[Math.max(0, Math.min(bs.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]; if (n) n.focus(); } else if (e.key === "Escape") { e.stopPropagation(); close(); btn.focus(); } });
    });
    selEl.addEventListener("change", paint);
    btn.addEventListener("click", function () { figOpen = list ? { list: list, btn: btn, close: close } : null; });
  }
  function vegPicker(selEl) {
    if (!selEl) return; var pk = selEl.nextElementSibling && selEl.nextElementSibling.classList.contains("sk-vegpick") ? selEl.nextElementSibling : null, P = vegPreviews();
    if (!pk) { pk = document.createElement("div"); pk.className = "sk-vegpick"; pk.setAttribute("role", "group"); pk.setAttribute("aria-label", "Planting"); selEl.after(pk); selEl.classList.add("sk-vegsel");
      pk.addEventListener("click", function (e) { var b = e.target.closest("[data-vk]"); if (!b) return; selEl.value = b.dataset.vk; selEl.dispatchEvent(new Event("change", { bubbles: true })); vegPicker(selEl); }); }
    pk.innerHTML = VEG.map(function (v) { return '<button type="button" class="sk-vegb" data-vk="' + v[0] + '" aria-pressed="' + (selEl.value === v[0]) + '" title="' + v[1] + '" aria-label="' + v[1] + '">' + P[v[0]] + "<span>" + v[1].replace(/ \((plan|section)\)/, "") + "<small>" + (/\(section\)/.test(v[1]) ? "section" : "plan") + "</small></span></button>"; }).join("");
  }
  function vegStr(it, c) {
    var R = Math.max(4, it.r || 40), x = it.x, y = it.y, rnd = vegRand(it.sd || it.id || "v"), sw = Math.max(1, Math.min(2.2, R / 30)), kind = it.kind || "tree", o = "", i, a, L;
    var S0 = ' fill="none" stroke="' + c + '" stroke-width="' + r1(sw) + '" stroke-linecap="round" stroke-linejoin="round"', F = ' fill="' + c + '" fill-opacity="0.1" stroke="' + c + '" stroke-width="' + r1(sw * 1.2) + '" stroke-linejoin="round"';
    if (kind === "tree") {
      o += '<path d="' + vegBlob(x, y, R, R, Math.max(9, Math.round(R / 7)), rnd, 1.16) + '"' + F + "/>";
      for (i = 0; i < 6; i++) { a = (i + rnd() * 0.6) / 6 * Math.PI * 2; L = R * (0.45 + rnd() * 0.2); o += '<path d="M' + r1(x) + " " + r1(y) + "L" + r1(x + Math.cos(a) * L) + " " + r1(y + Math.sin(a) * L) + '"' + S0 + ' stroke-width="' + r1(sw * 0.7) + '"/>'; }
      o += trunkStr(it, x, y, R * 0.07, c, sw);
    } else if (kind === "conifer") {
      var n = Math.max(12, Math.round(R / 4)) * 2, d = ""; for (i = 0; i < n; i++) { a = i / n * Math.PI * 2; L = R * (i % 2 ? 0.72 : 1) * (0.94 + rnd() * 0.06); d += (i ? "L" : "M") + r1(x + Math.cos(a) * L) + " " + r1(y + Math.sin(a) * L); }
      o += '<path d="' + d + 'Z"' + F + "/>";
      for (i = 0; i < n / 2; i++) { a = i / (n / 2) * Math.PI * 2; o += '<path d="M' + r1(x) + " " + r1(y) + "L" + r1(x + Math.cos(a) * R * 0.6) + " " + r1(y + Math.sin(a) * R * 0.6) + '"' + S0 + ' stroke-width="' + r1(sw * 0.6) + '"/>'; }
      o += trunkStr(it, x, y, R * 0.06, c, sw);
    } else if (kind === "bush") {
      o += '<path d="' + vegBlob(x, y, R, R * 0.92, Math.max(7, Math.round(R / 5)), rnd, 1.22) + '"' + F + "/>";
      o += '<path d="' + vegBlob(x + R * 0.05, y - R * 0.05, R * 0.55, R * 0.5, Math.max(5, Math.round(R / 8)), rnd, 1.2) + '"' + S0 + ' stroke-width="' + r1(sw * 0.7) + '"/>';
    } else if (kind === "grassp") {
      o += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(R) + '" fill="' + c + '" fill-opacity="0.06" stroke="' + c + '" stroke-width="' + r1(sw * 0.6) + '" stroke-dasharray="' + r1(sw * 3) + " " + r1(sw * 3) + '"/>';
      var tn = Math.min(70, Math.max(5, Math.round(R * R / 140))), t2 = Math.max(2.5, Math.min(7, R / 8)), dd = "";
      for (i = 0; i < tn; i++) { var rr = R * 0.85 * Math.sqrt(rnd()), aa = rnd() * Math.PI * 2, tx = x + Math.cos(aa) * rr, ty = y + Math.sin(aa) * rr; dd += "M" + r1(tx - t2 * 0.6) + " " + r1(ty - t2) + "L" + r1(tx) + " " + r1(ty) + "L" + r1(tx + t2 * 0.6) + " " + r1(ty - t2); }
      o += '<path d="' + dd + '"' + S0 + ' stroke-width="' + r1(sw * 0.7) + '"/>';
    } else if (kind === "treel") { /* (x, y) is the foot of the trunk */
      var cy2 = y - R * 1.9, th = it.tr ? Math.min(it.tr, R * 0.6) : R * 0.09, tt = th * 0.4; /* trunk half-width at the foot and where it meets the canopy: it tapers up the tree */
      o += '<path d="M' + r1(x - th) + " " + r1(y) + "Q" + r1(x - tt * 1.1) + " " + r1(y - R * 0.35) + " " + r1(x - tt) + " " + r1(y - R * 1.2) + "L" + r1(x + tt) + " " + r1(y - R * 1.2) + "Q" + r1(x + tt * 1.1) + " " + r1(y - R * 0.35) + " " + r1(x + th) + " " + r1(y) + 'Z" fill="' + c + '" stroke="' + c + '" stroke-width="' + r1(sw) + '" stroke-linejoin="round"/>'; /* a solid trunk */
      o += '<path d="' + vegBlob(x, cy2, R, R * 1.05, Math.max(10, Math.round(R / 7)), rnd, 1.15) + '"' + F + "/>";
      o += '<path d="M' + r1(x) + " " + r1(y - R * 1.1) + "L" + r1(x) + " " + r1(cy2 - R * 0.2) + "M" + r1(x) + " " + r1(cy2 + R * 0.3) + "L" + r1(x - R * 0.45) + " " + r1(cy2 - R * 0.15) + "M" + r1(x) + " " + r1(cy2 + R * 0.1) + "L" + r1(x + R * 0.5) + " " + r1(cy2 - R * 0.3) + '"' + S0 + ' stroke-width="' + r1(sw * 0.7) + '"/>';
      o += '<path d="M' + r1(x - R * 0.5) + " " + r1(y) + "L" + r1(x + R * 0.5) + " " + r1(y) + '"' + S0 + "/>";
    } else if (kind === "shrubl") {
      var m = Math.max(5, Math.round(R / 7)), dS = "M" + r1(x - R) + " " + r1(y);
      for (i = 0; i < m; i++) { var a0 = Math.PI + i / m * Math.PI, a1 = Math.PI + (i + 1) / m * Math.PI, am2 = (a0 + a1) / 2, hh = R * (0.95 + rnd() * 0.15); dS += "Q" + r1(x + Math.cos(am2) * R * 1.2) + " " + r1(y + Math.sin(am2) * hh * 1.25) + " " + r1(x + Math.cos(a1) * R) + " " + r1(y + Math.sin(a1) * hh); }
      o += '<path d="' + dS + 'Z"' + F + "/>";
      o += '<path d="M' + r1(x) + " " + r1(y) + "L" + r1(x - R * 0.35) + " " + r1(y - R * 0.55) + "M" + r1(x) + " " + r1(y) + "L" + r1(x + R * 0.3) + " " + r1(y - R * 0.6) + "M" + r1(x) + " " + r1(y) + "L" + r1(x) + " " + r1(y - R * 0.7) + '"' + S0 + ' stroke-width="' + r1(sw * 0.7) + '"/>';
    } else { /* grassl: tufts along the ground, (x, y) the middle of the strip */
      var nt = Math.max(2, Math.round(R / 9)), dg = "";
      for (i = 0; i < nt; i++) { var gx = x - R + (i + 0.5) * 2 * R / nt + (rnd() - 0.5) * R / nt * 0.6, gh = R * (0.22 + rnd() * 0.14), nb = 3 + Math.floor(rnd() * 3);
        for (var j = 0; j < nb; j++) { var lean = (j - (nb - 1) / 2) * gh * 0.35 + (rnd() - 0.5) * gh * 0.2; dg += "M" + r1(gx + (j - (nb - 1) / 2) * 1.2) + " " + r1(y) + "Q" + r1(gx + lean * 0.3) + " " + r1(y - gh * 0.6) + " " + r1(gx + lean) + " " + r1(y - gh * (0.8 + rnd() * 0.3)); } }
      o += '<path d="' + dg + '"' + S0 + "/>";
    }
    return o;
  }
  function vegStatus(it) { status((VEG.filter(function (v) { return v[0] === (it.kind || "tree"); })[0] || [0, "Planting"])[1] + ": " + (measured() ? "spread " + r3(toM(2 * it.r)) + " m" : "size " + Math.round(2 * it.r / 4) + " mm on the sheet")); }
  function vegCentre(it) { var R = it.r || 40, k2 = it.kind || "tree"; return k2 === "treel" ? { x: it.x, y: it.y - R * 1.45, h: R * 1.5 } : k2 === "shrubl" ? { x: it.x, y: it.y - R * 0.5, h: R * 1.05 } : k2 === "grassl" ? { x: it.x, y: it.y - R * 0.2, h: R } : { x: it.x, y: it.y, h: R }; }
  function vegHandle(it) { var R = it.r || 40, k2 = it.kind || "tree"; return k2 === "treel" ? { x: it.x + R, y: it.y - R * 1.9 } : k2 === "shrubl" || k2 === "grassl" ? { x: it.x + R, y: it.y } : { x: it.x + R * 0.71, y: it.y + R * 0.71 }; }
  function hit(it) {
    var w = 16 * k, T = 'stroke="transparent" fill="none" pointer-events="stroke" stroke-linecap="round" stroke-width="';
    switch (it.type) {
      case "veg": var vc = vegCentre(it); return '<circle cx="' + r1(vc.x) + '" cy="' + r1(vc.y) + '" r="' + r1(Math.max(vc.h, 14 * k)) + '" fill="transparent" pointer-events="all"/>';
      case "stroke": return '<path d="' + smooth(it.pts) + '" ' + T + Math.max(w, (it.w || 2) + 8) + '"/>';
      case "rect": case "cloud": var rx1 = Math.min(it.x1, it.x2), ry1 = Math.min(it.y1, it.y2); return '<rect x="' + rx1 + '" y="' + ry1 + '" width="' + r1(Math.abs(it.x2 - it.x1)) + '" height="' + r1(Math.abs(it.y2 - it.y1)) + '" ' + T + Math.max(w, (it.w || 2) + 8) + '"/>';
      case "circle": return '<circle cx="' + it.x1 + '" cy="' + it.y1 + '" r="' + r1(Math.hypot(it.x2 - it.x1, it.y2 - it.y1)) + '" ' + T + Math.max(w, (it.w || 2) + 8) + '"/>';
      case "fig": var fe = FIGE[it.kind || "person"] || [1, 1], fw = fromM(fe[0]), fh = fromM(fe[1]); return '<rect x="' + r1(it.x - fw / 2 + fromM(fe[2] || 0)) + '" y="' + r1(it.y - fh / 2 - fromM(fe[3] || 0)) + '" width="' + r1(Math.max(fw, 14 * k)) + '" height="' + r1(Math.max(fh, 14 * k)) + '" fill="transparent" pointer-events="all"/>';
      case "poly": return '<path d="' + ppath(it) + '" ' + T + Math.max(w, (it.w || 2) + 8) + '"/>';
      case "slope": if (it.pts) return '<path d="' + opath(it.pts) + '" ' + T + Math.max(w, 24 * (it.s || 1)) + '"/>'; var sn = norm(it), sd = it.side === -1 ? -1 : 1, hl = 36 * (it.s || 1); return '<path d="M' + it.x1 + " " + it.y1 + "L" + it.x2 + " " + it.y2 + "L" + r1(it.x2 + sn.nx * sd * hl) + " " + r1(it.y2 + sn.ny * sd * hl) + "L" + r1(it.x1 + sn.nx * sd * hl) + " " + r1(it.y1 + sn.ny * sd * hl) + 'Z" fill="transparent" pointer-events="all"/>';
      case "arrow": case "section": case "brk":
      case "line": case "member": return '<line x1="' + it.x1 + '" y1="' + it.y1 + '" x2="' + it.x2 + '" y2="' + it.y2 + '" ' + T + Math.max(w, (it.w || 2) + 8) + '"/>';
      case "adim": return '<path d="' + opath([it.pts[1], it.pts[0], it.pts[2]]) + '" ' + T + w + '"/>';
      case "udl": var n = norm(it), sd = it.side === -1 ? -1 : 1; return '<path d="M' + r1(it.x1 + n.nx * sd * 8) + " " + r1(it.y1 + n.ny * sd * 8) + "L" + r1(it.x2 + n.nx * sd * 8) + " " + r1(it.y2 + n.ny * sd * 8) + "L" + r1(it.x2 + n.nx * sd * 42) + " " + r1(it.y2 + n.ny * sd * 42) + "L" + r1(it.x1 + n.nx * sd * 42) + " " + r1(it.y1 + n.ny * sd * 42) + 'Z" fill="transparent" pointer-events="all"/>';
      case "dim": var dn = norm(it), off = it.o == null ? 30 : it.o; return '<line x1="' + r1(it.x1 + dn.nx * off) + '" y1="' + r1(it.y1 + dn.ny * off) + '" x2="' + r1(it.x2 + dn.nx * off) + '" y2="' + r1(it.y2 + dn.ny * off) + '" ' + T + w + '"/>';
      case "hatch": return '<path d="' + hpath(it) + '" fill-rule="evenodd" fill="transparent" pointer-events="all"/>';
      case "leader": var A = anchorOf(it); return '<line x1="' + it.bx + '" y1="' + it.by + '" x2="' + A.x + '" y2="' + A.y + '" ' + T + w + '"/>';
      case "text": return "";
      case "inset": return '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="transparent" pointer-events="all"/>';
      case "pload": var a = (it.ang == null ? 90 : it.ang) * Math.PI / 180; return '<line x1="' + it.x + '" y1="' + it.y + '" x2="' + r1(it.x - Math.cos(a) * 72) + '" y2="' + r1(it.y - Math.sin(a) * 72) + '" ' + T + Math.max(w, 18) + '"/>';
      default: return '<circle cx="' + it.x + '" cy="' + it.y + '" r="' + Math.max(26, w) + '" fill="transparent" pointer-events="all"/>';
    }
  }
  /* Detail windows: a framed view of the drawing and map at a larger scale. The enlarged copy is drawn
     outside the item's own group, so selecting and moving the window works on its frame alone. */
  function insetN(it) { var N = doc().dscale; return it.blank ? it.N : N ? Math.round(N / (it.k || 2)) : 0; }
  function insetScale(it) { var N = insetN(it); return N ? nS(N) : "×" + (it.k || 2); }
  function insetFrame(it) {
    var c = it.c || "#15233a";
    /* viewports and details: title top left and scale bar bottom left, inside the box on a white mask */
    var tt = (it.blank ? String(it.label || "Viewport").toUpperCase() : "DETAIL " + (it.label || "1")) + "  (" + insetScale(it) + ")", tsz = it.fs || 13, bh = r1(tsz * 1.7), twd = Math.min(it.w - 12, tw(tt, tsz, true) + 14); /* Text size sets the title (and the source box number) */
    return '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="none" stroke="' + c + '" stroke-width="2"/>' +
      '<rect x="' + r1(it.x + 4) + '" y="' + r1(it.y + 4) + '" width="' + r1(twd) + '" height="' + bh + '" fill="#fff" fill-opacity="0.92" stroke="' + c + '" stroke-width="0.6"/>' +
      txt(it.x + 11, r1(it.y + 4 + bh / 2 + tsz * 0.36), tt, c, tsz, "start", ' font-weight="bold"') +
      (it.sbar !== false && insetN(it) ? sbarAt(it.x + 14, it.y + it.h - 14, insetN(it), Math.max(40, Math.min(220, (it.w - 120) * 0.7)), "", true) : "");
  }
  /* Items left out of a detail: picked one by one (hid, a list of ids), or whole kinds (hk: text, dims, hatch).
     The main drawing keeps them; only the enlarged copy drops them, like freezing a layer in a CAD viewport. */
  var DHK = { text: /^(text|leader|clab)$/, dims: /^(dim|adim)$/, hatch: /^hatch$/ };
  function hidInDetail(D, o) { if (D.hid && D.hid.indexOf(o.id) >= 0) return true; for (var k3 in D.hk || {}) if (D.hk[k3] && DHK[k3] && DHK[k3].test(o.type)) return true; return false; }
  function insetBody(it) {
    if (it.blank) return '<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="#fff"/>';
    var d = doc(), k2 = it.k || 2, cx = it.x + it.w / 2, cy = it.y + it.h / 2, cid = "ic-" + it.id, inner = "", c = it.c || "#15233a";
    d.items.forEach(function (o) { if (o.type !== "inset" && !hidInDetail(it, o)) inner += draw(o); });
    var sw = it.w / k2, sh = it.h / k2, o2 = "";
    if (!it.nosrc) o2 += '<rect x="' + r1(it.sx - sw / 2) + '" y="' + r1(it.sy - sh / 2) + '" width="' + r1(sw) + '" height="' + r1(sh) + '" fill="none" stroke="' + c + '" stroke-width="1.2" stroke-dasharray="8 5"/>' + txt(it.sx - sw / 2, it.sy - sh / 2 - 6, it.label || "1", c, it.fs || 13, "start", ' font-weight="bold"');
    return o2 + '<clipPath id="' + cid + '"><rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '"/></clipPath><rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" fill="#fff"/>' +
      '<g clip-path="url(#' + cid + ')"><g transform="translate(' + r1(cx) + " " + r1(cy) + ") scale(" + r3(k2) + ") translate(" + r1(-it.sx) + " " + r1(-it.sy) + ')">' + (it.map !== false && d.map && d.map.show !== false ? '<use href="#sk-mapg"/>' : "") + inner + "</g></g>";
  }
  function makeInset(a, b) {
    var d = doc(), I = geo().inner, bw = Math.abs(b.x - a.x), bh = Math.abs(b.y - a.y);
    if (bw < 12 || bh < 12) { status("Drag a box round the part you want to enlarge."); return; }
    var k2 = 2; if (d.dscale) { var tg = SCALES.filter(function (n) { return n <= d.dscale / 2; }).pop(); k2 = tg ? d.dscale / tg : 2; }
    var w = bw * k2, h = bh * k2, f = Math.min(1, I.w * 0.45 / w, I.h * 0.45 / h); w = r1(w * f); h = r1(h * f);
    var scx = r1((a.x + b.x) / 2), scy = r1((a.y + b.y) / 2), best = null, bd = -1e9;
    [[I.x + 24, I.y + 24], [I.x + I.w - w - 24, I.y + 24], [I.x + 24, I.y + I.h - h - 60], [I.x + I.w - w - 24, I.y + I.h - h - 60]].forEach(function (q) { var TB = geo().tb, hitTB = !TB.off && q[0] + w > TB.x && q[1] + h + 60 > TB.y, dd = Math.hypot(q[0] + w / 2 - scx, q[1] + h / 2 - scy) - (hitTB ? 1e6 : 0); if (dd > bd) { bd = dd; best = q; } });
    var n = d.items.filter(function (x) { return x.type === "inset"; }).length + 1;
    var it = addItem(base("inset", { x: r1(best[0]), y: r1(best[1]), w: w, h: h, sx: scx, sy: scy, k: k2, label: String(n), c: "#15233a" }));
    selectAfterCreate(it);
    status("Detail " + n + " added at " + insetScale(it) + (f < 1 ? ", trimmed to fit the sheet" : "") + ". Move it with Select; right-click it to change its scale or freeze items in it.");
  }
  function makeWindow(a, b) {
    var d = doc(), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    if (w < 40 || h < 40) { status("Drag a box for the window."); return; }
    var N = d.dscale ? SCALES.filter(function (n) { return n <= d.dscale / 2; }).pop() || d.dscale : 20, n = d.items.filter(function (q) { return q.type === "inset" && q.blank; }).length + 1;
    var it = addItem(base("inset", { blank: true, x: r1(x), y: r1(y), w: r1(w), h: r1(h), N: N, label: "Viewport " + n, c: "#15233a" }));
    selectAfterCreate(it);
    status("Viewport added at 1:" + N + ". Draw in it: dimensions and areas inside it are measured at its own scale. Change the scale or title above.");
  }
  function shifted(o, dx, dy) {
    var n = clone(o);
    var sh = function (p) { return [r1(p[0] + dx), r1(p[1] + dy)]; };
    if (n.pts) n.pts = n.pts.map(sh);
    if (n.holes) n.holes = n.holes.map(function (h) { return h.map(sh); });
    if (n.seed) n.seed = { x: n.seed.x + dx, y: n.seed.y + dy };
    if ("x1" in n) { n.x1 += dx; n.y1 += dy; n.x2 += dx; n.y2 += dy; }
    if (n.type === "leader") { n.bx += dx; n.by += dy; if (!n.att) { n.ax += dx; n.ay += dy; } if (n.ba && byId(n.ba.id)) n.ba = makeAttach(byId(n.ba.id), { x: n.bx, y: n.by }, true); }
    else if ("x" in n) { n.x += dx; n.y += dy; }
    return n;
  }
  /* Scale an item about a point. Symbols and arrowheads grow with the geometric mean of the factors; text sizes stay as set. */
  function scaleItem(o, ax, ay, fx, fy) {
    var n = clone(o), m = Math.sqrt(fx * fy), P = function (q) { return [r1(ax + (q[0] - ax) * fx), r1(ay + (q[1] - ay) * fy)]; };
    if (n.pts) n.pts = n.pts.map(P); if (n.holes) n.holes = n.holes.map(function (h) { return h.map(P); });
    if (n.seed) { var sd = P([n.seed.x, n.seed.y]); n.seed = { x: sd[0], y: sd[1] }; }
    if ("x1" in n) { var a = P([n.x1, n.y1]), b = P([n.x2, n.y2]); n.x1 = a[0]; n.y1 = a[1]; n.x2 = b[0]; n.y2 = b[1]; }
    if (n.type === "leader") { var bb = P([n.bx, n.by]); n.bx = bb[0]; n.by = bb[1]; if (!n.att) { var aa = P([n.ax, n.ay]); n.ax = aa[0]; n.ay = aa[1]; } }
    else if ("x" in n) { var xy = P([n.x, n.y]); n.x = xy[0]; n.y = xy[1]; }
    if (n.type === "image" || n.type === "inset") { n.w = r1(n.w * fx); n.h = r1(n.h * fy); }
    /* text keeps its size: set it in the item's options, not by stretching */
    if (n.type === "veg") n.r = r1((n.r || 40) * m);
    else if (n.s != null || /^(north|wl|slope|xhair)$/.test(n.type)) n.s = r1((n.s || 1) * m * 100) / 100;
    if (n.type === "dim" && n.o != null) n.o = r1(n.o * m);
    return n;
  }
  /* Rotate an item about a point by deg (clockwise on the sheet). Lines and outlines turn their points; rectangles,
     clouds, text and symbols keep their shape and carry an angle (xr) that's drawn as a turn about their centre. */
  function rotateItem(o, cx, cy, deg) {
    var n = clone(o), a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), R = function (x, y) { var dx = x - cx, dy = y - cy; return [r1(cx + dx * ca - dy * sa), r1(cy + dx * sa + dy * ca)]; }, P = function (q) { return R(q[0], q[1]); };
    var addR = function () { n.xr = Math.round((((n.xr || 0) + deg) % 360 + 360) % 360 * 10) / 10; if (!n.xr) delete n.xr; };
    if (n.pts) n.pts = n.pts.map(P); if (n.holes) n.holes = n.holes.map(function (h) { return h.map(P); });
    if (n.seed) { var sd = R(n.seed.x, n.seed.y); n.seed = { x: sd[0], y: sd[1] }; }
    if ("x1" in n) {
      if (n.type === "rect" || n.type === "cloud") { var mx = (n.x1 + n.x2) / 2, my = (n.y1 + n.y2) / 2, m2 = R(mx, my), ddx = m2[0] - mx, ddy = m2[1] - my; n.x1 = r1(n.x1 + ddx); n.x2 = r1(n.x2 + ddx); n.y1 = r1(n.y1 + ddy); n.y2 = r1(n.y2 + ddy); addR(); }
      else { var a1 = R(n.x1, n.y1), b1 = R(n.x2, n.y2); n.x1 = a1[0]; n.y1 = a1[1]; n.x2 = b1[0]; n.y2 = b1[1]; }
    }
    if (n.type === "leader") { var bb = R(n.bx, n.by); n.bx = bb[0]; n.by = bb[1]; if (!n.att) { var aa = R(n.ax, n.ay); n.ax = aa[0]; n.ay = aa[1]; } }
    else if ("x" in n && !("x1" in n) && n.type !== "inset") { if (n.type === "image") { var ic = R(n.x + n.w / 2, n.y + n.h / 2); n.x = r1(ic[0] - n.w / 2); n.y = r1(ic[1] - n.h / 2); } else { var xy = R(n.x, n.y); n.x = xy[0]; n.y = xy[1]; } addR(); }
    return n;
  }
  /* How an item's options offer rotation: "abs" shows its angle (rectangles, clouds, text, symbols and figures carry
     one), "by" turns it by a typed amount (lines and outlines just move their points), "" for none. */
  function rotKind(it) {
    if (/^(north|inset|leader)$/.test(it.type)) return "";
    if (it.type === "rect" || it.type === "cloud" || it.type === "image" || ("x" in it && !("x1" in it))) return "abs";
    return it.pts || "x1" in it ? "by" : "";
  }
  function rotC(it) { return it.type === "image" ? { x: it.x + it.w / 2, y: it.y + it.h / 2 } : "x1" in it ? { x: (it.x1 + it.x2) / 2, y: (it.y1 + it.y2) / 2 } : { x: it.x, y: it.y }; }
  function curRot(it) { var v = it.xr || 0; v = ((v % 360) + 540) % 360 - 180; return Math.round(v * 10) / 10; }
  /* turn an item about its own middle, in place */
  function turnInPlace(it, deg) {
    if (!deg) return; var cx, cy;
    if (rotKind(it) === "abs") { var rc = rotC(it); cx = rc.x; cy = rc.y; }
    else { var e = gContent.querySelector('[data-id="' + it.id + '"] .v'), b = null; try { b = e && e.getBBox(); } catch (er) {} if (!b) return; cx = b.x + b.width / 2; cy = b.y + b.height / 2; }
    var n = rotateItem(it, cx, cy, deg); Object.keys(it).forEach(function (k) { delete it[k]; }); Object.keys(n).forEach(function (k) { it[k] = n[k]; }); syncLeaders();
  }
  function rotT(it) {
    if (!it.xr) return "";
    var c = rotC(it);
    return ' transform="rotate(' + it.xr + " " + r1(c.x) + " " + r1(c.y) + ')"';
  }
  function replaceItem(n) { var a = doc().items; for (var i = 0; i < a.length; i++) if (a[i].id === n.id) { a[i] = n; return; } }
  function removeItem(id) { syncLeaders(); doc().items = doc().items.filter(function (it) { return it.id !== id; }); }
  /* ---------- Offset (as the CAD command): pick a line or shape, then the side; a parallel copy is made at the
     typed distance, or through the point clicked when no distance is set. Polyline and polygon corners are
     mitred; closed shapes go in or out depending on which side of the outline you click. ---------- */
  var ofs = null; /* { id, cur: last pointer position, down: pressed on the item and not yet let go, start } */
  var OFS_LIM = 10; /* a mitre longer than this many offset distances (corners sharper than about 11°) is bevelled instead */
  function ofsKind(it) {
    if (!it) return "";
    if (it.type === "rect" || it.type === "cloud") return "rect";
    if (it.type === "circle") return "circle";
    if (/^(line|arrow|member)$/.test(it.type)) return "line";
    if (it.type === "poly" && it.pts && it.pts.length >= 2) return it.arc && arcOf(it) ? "arc" : it.curve ? "smooth" : "poly";
    if (it.type === "stroke" && it.pts && it.pts.length >= 2) return "smooth";
    return "";
  }
  function ofsClosed(it) { return it.type === "poly" && !it.open && !it.arc; }
  /* sheet units to and from the distance as typed: metres at the drawing (or viewport) scale, or millimetres on paper on an unscaled sketch */
  function ofsC(it) { var b = ofsBox(it); return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; }
  function ofsBox(it) { var P = it.pts || [[it.x1, it.y1], [it.x2, it.y2]], b = [Infinity, Infinity, -Infinity, -Infinity]; P.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); return b; }
  function ofsN(c) { return c ? scaleAt(c.x, c.y) || 0 : doc().dscale || 0; }
  function ofsUnit(c) { return ofsN(c) || measured() ? "m" : "mm"; }
  function ofsToD(u, c) { var N = ofsN(c); return N ? u / 4 * N / 1000 : measured() ? toM(u) : u / 4; }
  function ofsFromD(v, c) { var N = ofsN(c); return N ? v * 4000 / N : measured() ? fromM(v) : v * 4; }
  function ofsFmt(u, c) { var v = ofsToD(u, c); return ofsUnit(c) === "m" ? fmtM(Math.round(v * 1000) / 1000) : (Math.round(v * 10) / 10) + " mm on paper"; }
  function sArea(P) { var a = 0; for (var i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function inPoly(P, x, y) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { var a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function dedupe(P, closed) { var Q = []; P.forEach(function (p) { var l = Q[Q.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1e-6) Q.push([p[0], p[1]]); }); if (closed && Q.length > 2 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) < 1e-6) Q.pop(); return Q; }
  /* nearest point of a polyline to q: its distance, and +1 or -1 for the side (left of the direction of travel is +1) */
  function nearPl(P, closed, q) {
    var best = { d: Infinity, s: 1 }, m = closed ? P.length : P.length - 1;
    for (var i = 0; i < m; i++) {
      var a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue;
      var t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L2)), fx = a[0] + dx * t, fy = a[1] + dy * t, d = Math.hypot(q.x - fx, q.y - fy);
      if (d < best.d - 1e-9) best = { d: d, s: (q.x - a[0]) * -dy + (q.y - a[1]) * dx >= 0 ? 1 : -1 };
    }
    return best;
  }
  /* a polyline or polygon moved d to its left (negative: right), each corner mitred where the two offset sides meet */
  function mitreOffset(P0, closed, d) {
    var P = dedupe(P0, closed), n = P.length, L = [], i; if (n < 2 || (closed && n < 3)) return null;
    for (i = 0; i < (closed ? n : n - 1); i++) { var a = P[i], b = P[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy, ny = ux;
      L.push({ sx: a[0] + nx * d, sy: a[1] + ny * d, ex: b[0] + nx * d, ey: b[1] + ny * d, ux: ux, uy: uy }); }
    var meet = function (A, B) { /* where offset side A runs into offset side B; null when they're parallel */
      var cr = A.ux * B.uy - A.uy * B.ux; if (Math.abs(cr) < 1e-9) return null;
      var t = ((B.sx - A.sx) * B.uy - (B.sy - A.sy) * B.ux) / cr; return [A.sx + A.ux * t, A.sy + A.uy * t];
    };
    /* sides squeezed out by the offset (they'd run backwards between their corners) are dropped, one at a time */
    for (var guard = 0; guard < n; guard++) {
      var m = L.length, worst = -1, wv = -1e-6;
      if (m < (closed ? 3 : 2)) return null;
      for (i = 0; i < m; i++) {
        if (!closed && (i === 0 || i === m - 1)) continue;
        var A = L[i], pv = L[(i - 1 + m) % m], nx2 = L[(i + 1) % m], s0 = meet(pv, A) || [A.sx, A.sy], e0 = meet(A, nx2) || [A.ex, A.ey], along = (e0[0] - s0[0]) * A.ux + (e0[1] - s0[1]) * A.uy;
        if (along < wv) { wv = along; worst = i; }
      }
      if (worst < 0) break; L.splice(worst, 1);
    }
    var out = [], m2 = L.length, lim = Math.abs(d) * OFS_LIM;
    var corner = function (A, B) {
      var v = meet(A, B);
      if (!v) { if (A.ux * B.ux + A.uy * B.uy > 0) out.push([B.sx, B.sy]); else out.push([A.ex, A.ey], [B.sx, B.sy]); return; } /* straight on, or doubling back */
      var mx = (A.ex + B.sx) / 2, my = (A.ey + B.sy) / 2; if (Math.hypot(v[0] - mx, v[1] - my) > lim) { out.push([A.ex, A.ey], [B.sx, B.sy]); return; } /* a needle-sharp corner: bevel it */
      out.push(v);
    };
    if (closed) { for (i = 0; i < m2; i++) corner(L[(i - 1 + m2) % m2], L[i]); }
    else { out.push([L[0].sx, L[0].sy]); for (i = 1; i < m2; i++) corner(L[i - 1], L[i]); out.push([L[m2 - 1].ex, L[m2 - 1].ey]); }
    return out.map(function (q) { return [r1(q[0]), r1(q[1])]; });
  }
  /* curves and pen strokes: each point moves square to the curve's direction there, so the copy stays a smooth curve through its points */
  function smoothOffset(P0, closed, d) {
    var P = dedupe(P0, closed), n = P.length; if (n < 2) return null;
    return P.map(function (p, i) {
      var a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1;
      return [r1(p[0] - ty / L * d), r1(p[1] + tx / L * d)];
    });
  }
  /* The copy of it offset towards q: by dist sheet units, or through q when dist is 0. Returns { it } or { err }. */
  function offsetOf(it, q, dist) {
    var kind = ofsKind(it), n = clone(it), d, s, P, Q, c, r, f;
    if (!kind) return { err: "Offset works on lines, polylines, polygons, curves, arcs, rectangles, circles and pen strokes." };
    ["id", "g", "lock", "a1", "a2", "lev", "bids", "seed"].forEach(function (k0) { delete n[k0]; }); /* a fresh item: not in the original's group, not anchored, not a contour at the same level */
    if (kind === "line") {
      var dx = it.x2 - it.x1, dy = it.y2 - it.y1, L = Math.hypot(dx, dy); if (!L) return { err: "That line has no length." };
      var cr = ((q.x - it.x1) * -dy + (q.y - it.y1) * dx) / L; s = cr >= 0 ? 1 : -1; d = dist || Math.abs(cr);
      var ox = -dy / L * d * s, oy = dx / L * d * s; n.x1 = r1(it.x1 + ox); n.y1 = r1(it.y1 + oy); n.x2 = r1(it.x2 + ox); n.y2 = r1(it.y2 + oy);
      return { it: n, d: d };
    }
    if (kind === "circle" || kind === "arc") {
      if (kind === "circle") { c = { x: it.x1, y: it.y1 }; r = Math.hypot(it.x2 - it.x1, it.y2 - it.y1); } else { var F = arcOf(it); c = { x: F.cx, y: F.cy }; r = F.r; }
      var dq = Math.hypot(q.x - c.x, q.y - c.y); s = dq >= r ? 1 : -1; d = dist || Math.abs(dq - r); var r2 = r + s * d;
      if (r2 < 0.5) return { err: "That's further in than its radius of " + ofsFmt(r, c) + "." };
      f = r2 / r;
      if (kind === "circle") { n.x2 = r1(c.x + (it.x2 - c.x) * f); n.y2 = r1(c.y + (it.y2 - c.y) * f); }
      else n.pts = it.pts.map(function (p) { return [r1(c.x + (p[0] - c.x) * f), r1(c.y + (p[1] - c.y) * f)]; });
      return { it: n, d: d };
    }
    if (kind === "rect") { /* the cursor is taken into the rectangle's own (unturned) frame; the copy keeps its turn */
      var x0 = Math.min(it.x1, it.x2), x1 = Math.max(it.x1, it.x2), y0 = Math.min(it.y1, it.y2), y1 = Math.max(it.y1, it.y2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ra = -(it.xr || 0) * Math.PI / 180;
      var lx = cx + (q.x - cx) * Math.cos(ra) - (q.y - cy) * Math.sin(ra), ly = cy + (q.x - cx) * Math.sin(ra) + (q.y - cy) * Math.cos(ra);
      var inside = lx > x0 && lx < x1 && ly > y0 && ly < y1;
      s = inside ? -1 : 1; d = dist || (inside ? Math.min(lx - x0, x1 - lx, ly - y0, y1 - ly) : Math.max(x0 - lx, lx - x1, y0 - ly, ly - y1));
      if (s < 0 && (2 * d >= x1 - x0 - 0.5 || 2 * d >= y1 - y0 - 0.5)) return { err: "That's further in than half its " + (x1 - x0 < y1 - y0 ? "width" : "height") + " (" + ofsFmt(Math.min(x1 - x0, y1 - y0) / 2, { x: cx, y: cy }) + ")." };
      n.x1 = r1(x0 - s * d); n.y1 = r1(y0 - s * d); n.x2 = r1(x1 + s * d); n.y2 = r1(y1 + s * d);
      return { it: n, d: d };
    }
    var closed = it.type === "poly" && !it.open;
    P = it.pts; var path = kind === "smooth" ? alignPts(it) || P : closed ? P : P, near = nearPl(path, closed && path === P, q);
    if (closed) { var A0 = sArea(path), ins = inPoly(path, q.x, q.y); s = ins === A0 > 0 ? 1 : -1; } else s = near.s;
    d = dist || near.d; if (!(d > 0)) return { err: "Move off the line to pick the side." };
    Q = kind === "smooth" ? smoothOffset(P, closed, s * d) : mitreOffset(P, closed, s * d);
    if (!Q || Q.length < 2) return { err: "That's too far: nothing is left at that distance." };
    if (closed) { var A1 = sArea(Q), A2 = sArea(P); if (A1 * A2 <= 0 || (s * A2 > 0 && Math.abs(A1) >= Math.abs(A2))) return { err: "That's too far in for this shape: nothing is left at that distance." }; }
    n.pts = Q;
    return { it: n, d: d };
  }
  /* the item under the pointer that can be offset (a hatch or text on top doesn't get in the way) */
  function ofsPick(e) {
    var els = document.elementsFromPoint(e.clientX, e.clientY);
    for (var i = 0; i < els.length; i++) { var g = els[i].closest && els[i].closest("[data-id]"); if (g && gContent.contains(g)) { var it = byId(g.dataset.id); if (ofsKind(it)) return it; } }
    return null;
  }
  function ofsDist(it) { var v = parseFloat(style.odist); return v > 0 ? ofsFromD(v, it ? ofsC(it) : null) : 0; }
  function ofsHint() { var v = parseFloat(style.odist); return v > 0 ? "Offset " + v + " " + ofsUnit() + (ofsUnit() === "mm" ? " on paper" : "") + ": pick a line or shape to copy." : "Offset through a point: pick a line or shape to copy, then click where the copy should pass. Or type a distance first."; }
  function ofsLive() {
    var it = ofs && byId(ofs.id); if (!it) { ofs = null; return ""; }
    var rt = rotT(it), halo = hit(it).replace(/stroke="transparent"/, 'stroke="#01BAEF" stroke-opacity="0.35"').replace(/fill="transparent"/, 'fill="none"');
    var o = '<g pointer-events="none">' + (rt ? "<g" + rt + ">" + halo + "</g>" : halo);
    if (ofs.cur) { var res = offsetOf(it, ofs.cur, ofsDist(it)); if (res.it) { var r2 = rotT(res.it); o += '<g opacity="0.6">' + (r2 ? "<g" + r2 + ">" + draw(res.it) + "</g>" : draw(res.it)) + "</g>"; } }
    return o + "</g>";
  }
  function ofsStatus() {
    var it = ofs && byId(ofs.id); if (!it) { status(ofsHint()); return; }
    if (!ofs.cur) { status(itemName(it) + " picked. Now click the side for the copy" + (ofsDist(it) ? "." : ", where it should pass.") + " Esc to pick another."); return; }
    var res = offsetOf(it, ofs.cur, ofsDist(it));
    status(res.err || "Offset " + ofsFmt(res.d, ofsC(it)) + (ofsDist(it) ? "" : " (through the pointer)") + ". Click to place it.");
  }
  function ofsPlace(p) {
    var it = ofs && byId(ofs.id); if (!it) return;
    var res = offsetOf(it, p, ofsDist(it)); if (res.err) { status(res.err); return; }
    res.it.id = newId(); ofs = null; addItem(res.it); renderAll(); renderLive();
    status("Offset " + ofsFmt(res.d, ofsC(it)) + ". Pick another line or shape, or right-click to finish.");
  }
  function ofsDistHtml(id) { var c = ofs && byId(ofs.id) ? ofsC(byId(ofs.id)) : null; return '<label class="sk-check" title="Type a distance, or leave it blank to offset through the point you click. On the drawing you can also just start typing the number.">Distance <input type="text" ' + id + ' style="width:6em" value="' + esc(style.odist || "") + '" placeholder="through" inputmode="decimal"> ' + ofsUnit(c) + "</label>"; }
  function ofsSetDist(v) { v = parseFloat(v); if (v > 0) style.odist = v; else delete style.odist; Array.prototype.forEach.call(app.querySelectorAll("#skp-odist, [data-odist]"), function (el) { if (document.activeElement !== el) el.value = style.odist || ""; }); renderLive(); ofsStatus(); }
  /* Calibrate: click the two ends of something whose true length you know (a dimensioned line on an xref, a
     kerb or a wall of known length), type that length, and the xref, the drawing or the sheet scale is set so
     the line measures true. Points on an xref aren't pulled to the grid, so they land where you click. */
  var cal = null; /* { a, b: the second point once picked, cur: the pointer, uid: the xref under the first point } */
  function calPt(p) { var q = snapPt(p); return snapHit || !(doc().showUnder && underAt(p)) ? q : { x: r1(p.x), y: r1(p.y) }; }
  function calVp(p) { var r = null; doc().items.forEach(function (o) { if (o.type === "inset" && o.blank && p.x >= o.x && p.x <= o.x + o.w && p.y >= o.y && p.y <= o.y + o.h) r = o; }); return r; }
  function calN(p) { var vp = calVp(p); return vp ? vp.N : doc().dscale || 0; }
  function calUnits(m, N) { return N ? m * 4000 / N : m / (doc().scale || 0.2) * GRID; } /* metres to sheet units at 1:N, or by the grid square when not to scale */
  function calLen(s) { var m = /^\s*([0-9]*\.?[0-9]+)\s*(mm|m|km)?\s*$/i.exec(String(s == null ? "" : s).replace(/,/g, "")); if (!m) return 0; var v = +m[1], u = (m[2] || "m").toLowerCase(); return u === "mm" ? v / 1000 : u === "km" ? v * 1000 : v; }
  function calRead(U, N) { return N ? fmtM(toM(U, N)) : Math.round(U / 4) + " mm on paper"; }
  function calXref() { var d = doc(); return cal && cal.uid && d.showUnder && !d.lockUnder ? imgById(cal.uid) : null; }
  function calDef() { return calXref() ? "xref" : calN(cal.a) ? "draw" : "scale"; }
  function calHint() { return "Calibrate: click one end of something whose true length you know, such as a dimensioned line on the xref."; }
  function calLive() {
    if (!cal) return ""; var a = cal.a, b = cal.b || cal.cur; if (!b) return hnd("first", a.x, a.y);
    var sw = ' stroke="#d9480f" stroke-width="' + zw(2) + '" vector-effect="non-scaling-stroke"', ang = Math.atan2(b.y - a.y, b.x - a.x), tk = 9 * k, nx = -Math.sin(ang) * tk, ny = Math.cos(ang) * tk;
    var o = '<line x1="' + r1(a.x) + '" y1="' + r1(a.y) + '" x2="' + r1(b.x) + '" y2="' + r1(b.y) + '"' + sw + ' stroke-dasharray="7 4"/>';
    [a, b].forEach(function (q) { o += '<line x1="' + r1(q.x - nx) + '" y1="' + r1(q.y - ny) + '" x2="' + r1(q.x + nx) + '" y2="' + r1(q.y + ny) + '"' + sw + "/>"; });
    var U = dist(a, b); if (U < 2) return o; var deg = ang * 180 / Math.PI; if (deg > 90 || deg < -90) deg += 180;
    var lab = calRead(U, calN(a)), fs = 12 * k, lw = tw(lab, fs, true), mx = (a.x + b.x) / 2 - nx * 1.4, my = (a.y + b.y) / 2 - ny * 1.4;
    o += '<g transform="translate(' + r1(mx) + " " + r1(my) + ") rotate(" + r1(deg) + ')"><rect x="' + r1(-lw / 2 - 4) + '" y="' + r1(-fs * 0.85) + '" width="' + r1(lw + 8) + '" height="' + r1(fs * 1.3) + '" rx="3" fill="#fff" fill-opacity="0.9"/>' + txt(0, r1(fs * 0.25), lab, "#d9480f", r1(fs), "middle", ' font-weight="bold"') + "</g>";
    return o;
  }
  function calBar() {
    var h = '<span class="sk-ofsbar sk-calbar"><span class="sk-lab">Calibrate</span>';
    if (!cal || !cal.b) return h + '<span class="small">' + (cal ? "Now click the other end." : "Click the two ends of something whose true length you know, then type that length.") + "</span></span>";
    var U = dist(cal.a, cal.b), N = calN(cal.a), vp = calVp(cal.a), df = calDef(), xr = calXref();
    var opts = (xr ? [["xref", "Scale the xref to suit"]] : []).concat([["draw", "Scale the drawing" + (doc().under.length && !vp ? " and xref" : "") + " to suit"], ["scale", vp ? "Set the viewport scale" : "Set the drawing scale"]]);
    return h + '<span class="small">Measures ' + calRead(U, N) + ".</span>" +
      '<label class="sk-check" title="The real length of the line you picked. Metres, or add mm, such as 2400 mm.">True length <input type="text" id="skp-callen" style="width:6em" inputmode="decimal" placeholder="e.g. 5.0" value="' + esc(cal.len || "") + '"> m</label>' +
      '<label class="sk-check">Then <select id="skp-calto">' + opts.map(function (q) { return '<option value="' + q[0] + '"' + (q[0] === (cal.to || df) ? " selected" : "") + ">" + q[1] + "</option>"; }).join("") + "</select></label>" +
      '<button type="button" class="sk-btn" data-cal="go">Apply</button><button type="button" class="sk-btn" data-cal="x">Pick again</button></span>';
  }
  /* is an item inside a viewport (by its first point), so at that viewport's scale and not the sheet's */
  function calRef(o) { return o.pts && o.pts.length ? { x: o.pts[0][0], y: o.pts[0][1] } : "x1" in o ? { x: (o.x1 + o.x2) / 2, y: (o.y1 + o.y2) / 2 } : o.type === "leader" ? { x: o.ax, y: o.ay } : o.type === "image" || o.type === "inset" ? { x: o.x + o.w / 2, y: o.y + o.h / 2 } : { x: o.x, y: o.y }; }
  function calScaleAll(A, f, vp) {
    var d = doc(), n = 0, skip = 0, P = function (x, y) { return [r1(A.x + (x - A.x) * f), r1(A.y + (y - A.y) * f)]; };
    d.items.slice().forEach(function (o) {
      if (o.type === "inset" && o.blank) return; /* viewports stay where they are, at their own scale */
      var r = calRef(o), inV = calVp(r); if (vp ? inV !== vp : !!inV) return;
      if (locked(o)) { skip++; return; }
      if (o.type === "inset") { var s0 = P(o.sx, o.sy), nd = clone(o); nd.sx = s0[0]; nd.sy = s0[1]; replaceItem(nd); n++; return; } /* a detail window keeps its frame and follows what it shows */
      replaceItem(scaleItem(o, A.x, A.y, f, f)); n++;
    });
    if (!vp) d.under.forEach(function (im) { var c = P(im.x, im.y); im.x = c[0]; im.y = c[1]; im.w = r1(im.w * f); im.h = r1(im.h * f); });
    return { n: n, skip: skip };
  }
  function calApply() {
    if (!cal || !cal.b) return; var d = doc(), le = $("skp-callen"), te = $("skp-calto"), L = calLen(le ? le.value : cal.len), to = (te && te.value) || calDef();
    if (!(L > 0)) { status("Type the true length of the line you picked, in metres (or add mm, such as 2400 mm), then Apply."); if (le) le.focus(); return; }
    var A = cal.a, U = dist(cal.a, cal.b), vp = calVp(A), N = calN(A), f, msg, res, fx = function (v) { return "×" + (Math.round(v * 1000) / 1000); };
    if (U < 2) { status("The two points are too close together. Pick them again further apart."); return; }
    begin();
    if (to === "xref" && calXref()) {
      var im = calXref(); f = calUnits(L, N) / U; var c = { x: A.x + (im.x - A.x) * f, y: A.y + (im.y - A.y) * f }; im.x = r1(c.x); im.y = r1(c.y); im.w = im.w * f; im.h = im.h * f; underKey = "";
      msg = "Xref scaled " + fx(f) + " about the first point, so the line is " + fmtM(L) + (N ? " at " + nS(N) : " by the " + (d.scale || 0.2) + " m grid square (set a drawing scale in Page settings to measure from it)") + ". Tick \"Lock xref\" to keep it there.";
    } else if (to === "draw") {
      f = calUnits(L, N) / U; res = calScaleAll(A, f, vp);
      msg = (vp ? "The viewport's contents" : "The drawing" + (d.under.length ? " and xref" : "")) + " scaled " + fx(f) + " about the first point, so the line is " + fmtM(L) + (N ? " at " + nS(N) : "") + "." + (res.skip ? " " + res.skip + " locked item" + (res.skip === 1 ? " was" : "s were") + " left as they were." : "");
    } else {
      var Nx = L * 4000 / U, Nn = SCALES.reduce(function (b, s) { return Math.abs(Math.log(s / Nx)) < Math.abs(Math.log(b / Nx)) ? s : b; }, SCALES[0]);
      if (vp) vp.N = Nn; else d.dscale = Nn; f = Nx / Nn; res = Math.abs(f - 1) > 0.002 ? calScaleAll(A, f, vp) : null;
      msg = (vp ? "Viewport" : "Drawing") + " set to " + nS(Nn) + (res ? ", the nearest standard scale, and " + (vp ? "its contents" : "the drawing" + (d.under.length ? " and xref" : "")) + " scaled " + fx(f) + " so the line is exactly " + fmtM(L) + "." : ": the line measures " + fmtM(L) + ".") + (res && res.skip ? " " + res.skip + " locked item" + (res.skip === 1 ? " was" : "s were") + " left as they were." : "");
    }
    commit(); cal = null; syncControls(); renderLive(); renderProps(); status(msg + " Ctrl+Z undoes it.");
  }
  /* ---------- Trim and extend (as the CAD commands): click the part of a line or shape to cut away, back to where
     other lines cross it; or extend a line's end out to the next line it meets. Every line and shape on the sheet
     is a cutting edge, unless you pick the edges first. Press and drag across several parts to trim them all. ---------- */
  var trm = null; /* { start, cur, down, shift, fence } while the pointer is pressed with Trim on */
  var trmHov = null; /* { id, p, shift } the part under the pointer, for the preview */
  var trmPick = false, trmEdges = []; /* picking cutting edges, and the ones picked */
  /* an item as one polyline in sheet units: its points, whether it closes, and what it is */
  function trimPath(it) {
    if (!it) return null;
    if (/^(line|member|arrow)$/.test(it.type)) return { P: [[it.x1, it.y1], [it.x2, it.y2]], closed: false, kind: "line" };
    if (it.type === "rect" || it.type === "cloud") {
      var x0 = Math.min(it.x1, it.x2), x1 = Math.max(it.x1, it.x2), y0 = Math.min(it.y1, it.y2), y1 = Math.max(it.y1, it.y2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (it.xr || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      var R = function (x, y) { var dx = x - cx, dy = y - cy; return [cx + dx * ca - dy * sa, cy + dx * sa + dy * ca]; };
      return { P: [R(x0, y0), R(x1, y0), R(x1, y1), R(x0, y1)], closed: true, kind: it.type === "cloud" ? "cloud" : "rect" };
    }
    if (it.type === "circle") { var r = Math.hypot(it.x2 - it.x1, it.y2 - it.y1), C = []; if (!r) return null; for (var i = 0; i < 180; i++) C.push([it.x1 + r * Math.cos(i * Math.PI / 90), it.y1 + r * Math.sin(i * Math.PI / 90)]); return { P: C, closed: true, kind: "circle" }; }
    if (it.type === "poly" && it.pts && it.pts.length >= 2) {
      if (it.arc) return { P: it.pts, closed: false, kind: "arc" };
      if (it.curve) { var S0 = alignPts(it); return S0 ? { P: dedupe(S0, !it.open), closed: !it.open, kind: "curve" } : null; }
      return { P: dedupe(it.pts, !it.open), closed: !it.open, kind: "poly" };
    }
    if (it.type === "stroke" && it.pts && it.pts.length >= 2) { var S1 = alignPts(it); return S1 ? { P: S1, closed: false, kind: "stroke" } : null; }
    return null;
  }
  function trimmable(it) { var T = trimPath(it); return T && T.kind !== "cloud" ? T : null; }
  /* the cutting edges: segments of every other line and shape (or just the picked ones), and hatch outlines */
  var trmCache = null;
  function trimEdgeSegs(skipId) {
    var key = [S.cur, H().u.length, H().r.length, skipId, trmEdges.join()].join("|"); if (trmCache && trmCache.key === key) return trmCache.out; /* worked out again only when the drawing changes */
    var out = []; trmCache = { key: key, out: out };
    doc().items.forEach(function (o) {
      if (o.id === skipId || (trmEdges.length && trmEdges.indexOf(o.id) < 0)) return;
      var loops = [];
      if (o.type === "hatch" && o.outline && o.pts) { loops.push([o.pts, true]); (o.holes || []).forEach(function (h) { loops.push([h, true]); }); }
      else if (o.type === "slope" && o.pts) loops.push([o.pts, false]);
      else { var T = trimPath(o); if (T) loops.push([T.P, T.closed]); }
      loops.forEach(function (L) {
        var P = L[0], m = L[1] ? P.length : P.length - 1, b = [Infinity, Infinity, -Infinity, -Infinity], sg = [];
        for (var i = 0; i < m; i++) { var a = P[i], c = P[(i + 1) % P.length]; sg.push([a, c]); b[0] = Math.min(b[0], a[0], c[0]); b[1] = Math.min(b[1], a[1], c[1]); b[2] = Math.max(b[2], a[0], c[0]); b[3] = Math.max(b[3], a[1], c[1]); }
        out.push({ id: o.id, box: b, segs: sg });
      });
    });
    return out;
  }
  /* where segment ab crosses segment cd: t along ab (0 to 1), or null */
  function segHit(a, b, c, d) {
    var rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx; if (Math.abs(den) < 1e-12) return null;
    var qx = c[0] - a[0], qy = c[1] - a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
    return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
  }
  /* a polyline measured along its length: Pc (closed ones repeat their first point), cumulative lengths, total */
  function measure(T) { var Pc = T.closed ? T.P.concat([T.P[0]]) : T.P, cum = [0]; for (var i = 1; i < Pc.length; i++) cum.push(cum[i - 1] + Math.hypot(Pc[i][0] - Pc[i - 1][0], Pc[i][1] - Pc[i - 1][1])); return { Pc: Pc, cum: cum, tot: cum[cum.length - 1] }; }
  function posAt(M, s) { var Pc = M.Pc, cum = M.cum; for (var i = 1; i < Pc.length; i++) if (s <= cum[i] || i === Pc.length - 1) { var L = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - cum[i - 1]) / L)); return [Pc[i - 1][0] + (Pc[i][0] - Pc[i - 1][0]) * t, Pc[i - 1][1] + (Pc[i][1] - Pc[i - 1][1]) * t]; } return Pc[0]; }
  /* the part of the polyline from length a to length b (b < a on a closed one runs on past the start) */
  function subPath(M, a, b) {
    if (b < a) { var s1 = subPath(M, a, M.tot), s2 = subPath(M, 0, b); return s1.concat(s2.slice(1)); }
    var o = [posAt(M, a)]; for (var i = 0; i < M.Pc.length; i++) if (M.cum[i] > a + 1e-6 && M.cum[i] < b - 1e-6) o.push(M.Pc[i]); o.push(posAt(M, b)); return o;
  }
  function nearLen(M, q) { var best = Infinity, s = 0; for (var i = 1; i < M.Pc.length; i++) { var a = M.Pc[i - 1], b = M.Pc[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue; var t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L2)), d = Math.hypot(q.x - a[0] - dx * t, q.y - a[1] - dy * t); if (d < best) { best = d; s = M.cum[i - 1] + t * Math.sqrt(L2); } } return s; }
  /* the lengths along T where cutting edges cross it */
  function crossings(T, M, skipId) {
    var E = trimEdgeSegs(skipId), xs = [], b = [Infinity, Infinity, -Infinity, -Infinity];
    M.Pc.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); });
    E.forEach(function (e) {
      if (e.box[0] > b[2] + 1 || e.box[2] < b[0] - 1 || e.box[1] > b[3] + 1 || e.box[3] < b[1] - 1) return;
      for (var i = 1; i < M.Pc.length; i++) { var a = M.Pc[i - 1], c = M.Pc[i], L = M.cum[i] - M.cum[i - 1]; if (!L) continue;
        e.segs.forEach(function (s) { var t = segHit(a, c, s[0], s[1]); if (t != null) xs.push(M.cum[i - 1] + t * L); }); }
    });
    xs.sort(function (p, q) { return p - q; });
    var o = []; xs.forEach(function (x) { if (!T.closed && (x < 0.5 || x > M.tot - 0.5)) return; if (!o.length || x - o[o.length - 1] > 0.5) o.push(x); }); /* a line that only touches an edge at its own end isn't cut there */
    if (T.closed && o.length > 1 && o[0] + M.tot - o[o.length - 1] < 0.5) o.pop();
    return o;
  }
  /* What trimming it at q would do: { cut: the part removed, keep: the parts left } or { err } */
  function trimPlan(it, q) {
    var T = trimmable(it); if (!T) return { err: "Trim works on lines, polylines, polygons, curves, arcs, rectangles, circles and pen strokes." };
    var M = measure(T); if (M.tot < 1) return { err: "That's too short to trim." };
    var xs = crossings(T, M, it.id), c = nearLen(M, q), lo = null, hi = null, i;
    if (!xs.length) return { err: "Nothing crosses the " + itemName(it).toLowerCase() + (trmEdges.length ? " among the picked edges" : "") + ", so it's left as it is." };
    for (i = 0; i < xs.length; i++) { if (xs[i] < c) lo = xs[i]; else if (hi == null) hi = xs[i]; }
    if (T.closed) {
      if (xs.length < 2) return { err: "A closed shape needs crossing at two points to trim a part of it out. Only one line crosses it." };
      if (lo == null) lo = xs[xs.length - 1]; if (hi == null) hi = xs[0];
      return { T: T, M: M, cut: subPath(M, lo, hi), keep: [subPath(M, hi, lo)] };
    }
    var keep = []; if (lo != null) keep.push(subPath(M, 0, lo)); if (hi != null) keep.push(subPath(M, hi, M.tot));
    return { T: T, M: M, cut: subPath(M, lo == null ? 0 : lo, hi == null ? M.tot : hi), keep: keep };
  }
  function thin(P, gap) { var o = [P[0]]; for (var i = 1; i < P.length - 1; i++) { var l = o[o.length - 1]; if (Math.hypot(P[i][0] - l[0], P[i][1] - l[1]) >= gap) o.push(P[i]); } o.push(P[P.length - 1]); return o; }
  /* the pieces left after a trim, as items carrying the original's formatting */
  function trimPieces(it, plan) {
    var kind = plan.T.kind, out = [];
    plan.keep.forEach(function (P0) {
      var len = 0; for (var j = 1; j < P0.length; j++) len += Math.hypot(P0[j][0] - P0[j - 1][0], P0[j][1] - P0[j - 1][1]); if (len < 1) return;
      var n = clone(it), P = P0.map(function (q) { return [r1(q[0]), r1(q[1])]; }); delete n.bids; delete n.seed;
      if (out.length) n.id = newId();
      if (kind === "line") {
        n.x1 = P[0][0]; n.y1 = P[0][1]; n.x2 = P[P.length - 1][0]; n.y2 = P[P.length - 1][1];
        if (it.type === "arrow" && Math.hypot(n.x2 - it.x2, n.y2 - it.y2) > 1) { n.type = "line"; delete n.ah; delete n.a2; } /* the head stays only on the piece that still reaches the tip */
        if (it.type === "arrow" && Math.hypot(n.x1 - it.x1, n.y1 - it.y1) > 1) delete n.a1;
      } else {
        if (kind === "rect" || kind === "circle") { n.type = "poly"; ["x1", "y1", "x2", "y2", "xr", "fill"].forEach(function (k0) { delete n[k0]; }); }
        n.open = true;
        if (kind === "circle" || kind === "arc") { n.arc = true; P = (P.length >= 3 && arcThrough(P[0], P[(P.length - 1) / 2 | 0], P[P.length - 1])) || P; }
        else if (kind === "curve") P = thin(P, 12);
        else if (kind === "stroke") P = thin(P, 3);
        n.pts = P;
      }
      out.push(n);
    });
    return out;
  }
  /* Extend: the end of a line or polyline nearer q, carried on to the first cutting edge it meets */
  function extendPlan(it, q) {
    var T = trimmable(it); if (!T || !(T.kind === "line" || (T.kind === "poly" && !T.closed))) return { err: "Extend works on lines, arrows and straight polylines." };
    var M = measure(T), P = T.P, atStart = nearLen(M, q) < M.tot / 2, E0 = atStart ? P[0] : P[P.length - 1], F = atStart ? P[1] : P[P.length - 2];
    var L = Math.hypot(E0[0] - F[0], E0[1] - F[1]); if (!L) return { err: "That end has no direction to extend in." };
    var ux = (E0[0] - F[0]) / L, uy = (E0[1] - F[1]) / L, far = 1e5, B = [E0[0] + ux * far, E0[1] + uy * far], best = null;
    trimEdgeSegs(it.id).forEach(function (e) { e.segs.forEach(function (s) { var t = segHit(E0, B, s[0], s[1]); if (t != null && t * far > 0.5 && (best == null || t < best)) best = t; }); });
    if (best == null) return { err: "Nothing lies ahead of that end to extend it to." };
    var to = [r1(E0[0] + ux * far * best), r1(E0[1] + uy * far * best)];
    return { from: E0, to: to, atStart: atStart, kind: T.kind };
  }
  function extendApply(it, X) {
    if (X.kind === "line") { if (X.atStart) { it.x1 = X.to[0]; it.y1 = X.to[1]; } else { it.x2 = X.to[0]; it.y2 = X.to[1]; } }
    else { it.pts = it.pts.slice(); if (X.atStart) it.pts[0] = X.to; else it.pts[it.pts.length - 1] = X.to; }
  }
  function trmExt(shift) { return (style.tmode === "ext") !== !!shift; } /* Shift swaps trim and extend, as in CAD */
  function trmPickAt(e) {
    var els = document.elementsFromPoint(e.clientX, e.clientY);
    for (var i = 0; i < els.length; i++) { var g = els[i].closest && els[i].closest("[data-id]"); if (g && gContent.contains(g)) { var it = byId(g.dataset.id); if (it && trimmable(it)) return it; } }
    return null;
  }
  /* trim or extend the item at q; true if anything changed. quiet: part of a fence, so no message for misses */
  function trimAt(it, q, ext, quiet) {
    trmCache = null;
    if (!it) return false; if (locked(it)) { if (!quiet) status("That " + itemName(it).toLowerCase() + " is locked."); return false; }
    if (ext) { var X = extendPlan(it, q); if (X.err) { if (!quiet) status(X.err); return false; } begin(); extendApply(it, X); syncLeaders(); if (!quiet) commit(); trmCache = null; return true; }
    var pl = trimPlan(it, q); if (pl.err) { if (!quiet) status(pl.err); return false; }
    var pcs = trimPieces(it, pl); begin(); syncLeaders(); var a = doc().items, ix = a.indexOf(it); a.splice.apply(a, [ix, 1].concat(pcs)); if (sel && sel.k === "item" && sel.id === it.id && !pcs.length) sel = null; if (!quiet) commit(); trmCache = null; return true;
  }
  /* a fence: every trimmable item it crosses is trimmed (or extended) where it crosses */
  function trimFence(a, b, ext) {
    var A = [a.x, a.y], B = [b.x, b.y], hits = [], n = 0; begin(); /* the whole fence is one undo step */
    doc().items.forEach(function (it) { var T = trimmable(it); if (!T || locked(it)) return; var M = measure(T);
      for (var i = 1; i < M.Pc.length; i++) { var t = segHit(M.Pc[i - 1], M.Pc[i], A, B); if (t != null) hits.push({ id: it.id, q: { x: M.Pc[i - 1][0] + (M.Pc[i][0] - M.Pc[i - 1][0]) * t, y: M.Pc[i - 1][1] + (M.Pc[i][1] - M.Pc[i - 1][1]) * t } }); } });
    hits.forEach(function (h) { /* an earlier cut may have split the item: find the piece still under this crossing */
      var it = byId(h.id); if (!it || nearLen0(it, h.q) > 1) it = doc().items.filter(function (o) { return trimmable(o) && !locked(o) && nearLen0(o, h.q) < 1; })[0];
      if (it && trimAt(it, h.q, ext, true)) n++; });
    commit(); renderAll(); status(n ? (ext ? "Extended " : "Trimmed ") + n + " part" + (n > 1 ? "s" : "") + ". Ctrl+Z undoes it." : "The fence crossed nothing that could be " + (ext ? "extended." : "trimmed."));
  }
  function nearLen0(o, q) { var M = measure(trimPath(o)), best = Infinity; for (var i = 1; i < M.Pc.length; i++) { var a = M.Pc[i - 1], b = M.Pc[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L2)); best = Math.min(best, Math.hypot(q.x - a[0] - dx * t, q.y - a[1] - dy * t)); } return best; }
  function trmHint() {
    if (trmPick) return "Pick the cutting edges: click each line or shape to cut against, then press Enter or Done.";
    var ext = style.tmode === "ext";
    return (ext ? "Extend: click near the end of a line or polyline to carry it on to the next line it meets." : "Trim: click the part of a line or shape to cut away, back to where other lines cross it.") + " Drag across several to do them all. Shift-click to " + (ext ? "trim" : "extend") + " instead.";
  }
  function trmLive() {
    var o = "", pl = function (P, extra) { return '<path d="M' + P.map(function (q) { return r1(q[0]) + " " + r1(q[1]); }).join("L") + '" fill="none" ' + extra + "/>"; };
    trmEdges.forEach(function (id) { var e = byId(id); if (!e) return; var rt = rotT(e), h = hit(e).replace(/stroke="transparent"/, 'stroke="#01BAEF" stroke-opacity="0.35"').replace(/fill="transparent"/, 'fill="none"'); o += rt ? "<g" + rt + ">" + h + "</g>" : h; });
    if (trm && trm.fence) o += pl([[trm.start.x, trm.start.y], [trm.cur.x, trm.cur.y]], 'stroke="#b84a32" stroke-width="' + r1(1.5 * k) + '" stroke-dasharray="6 4"');
    else if (trmHov && !trmPick) { var it = byId(trmHov.id);
      if (it) { if (trmExt(trmHov.shift)) { var X = extendPlan(it, trmHov.p); if (!X.err) o += pl([X.from, X.to], 'stroke="#2e7d32" stroke-opacity="0.8" stroke-width="' + r1(Math.max(it.w || 2, 2)) + '" stroke-dasharray="6 4"'); }
        else { var P = trimPlan(it, trmHov.p); if (!P.err) o += pl(P.cut, 'stroke="#e53935" stroke-opacity="0.75" stroke-linecap="round" stroke-width="' + r1(Math.max((it.w || 2) + 4, 6 * k)) + '"'); } } }
    return o ? '<g pointer-events="none">' + o + "</g>" : "";
  }
  function trmBarHtml(attr) {
    var ext = style.tmode === "ext", pk = !!(trmPick || trmEdges.length);
    return '<div class="sk-seg sk-seg-sm" role="group" aria-label="Trim or extend"><button type="button" ' + attr + '="trim" aria-pressed="' + !ext + '">Trim</button><button type="button" ' + attr + '="ext" aria-pressed="' + ext + '">Extend</button></div>' +
      '<div class="sk-seg sk-seg-sm" role="group" aria-label="Cutting edges" title="What it cuts or extends to"><button type="button" ' + attr + '="all" aria-pressed="' + !pk + '">To everything</button><button type="button" ' + attr + '="pick" aria-pressed="' + pk + '">To picked edges</button></div>' +
      (trmPick ? '<button type="button" class="sk-btn" ' + attr + '="done">Done picking' + (trmEdges.length ? " (" + trmEdges.length + ")" : "") + "</button>" : trmEdges.length ? '<button type="button" class="sk-btn" ' + attr + '="pick">Pick again</button>' : "");
  }
  function trmSync() { var tp = $("sk-tpmode"); if (tp && !tp.closest("[hidden]") && tool[mode] === "trim") tp.innerHTML = trmBarHtml("data-trm"); if (tool[mode] === "trim" && !sel) renderProps(); renderLive(); status(trmHint()); }
  function trmCmd(v) {
    if (v === "trim" || v === "ext") { style.tmode = v === "ext" ? "ext" : ""; }
    else if (v === "all") { trmPick = false; trmEdges = []; }
    else if (v === "pick") { trmPick = true; trmEdges = []; }
    else if (v === "done") { trmPick = false; if (!trmEdges.length) status("No edges picked, so it cuts to everything."); }
    trmSync();
  }
  /* The contour nearest a point, from hand-drawn contours and the map's LiDAR contours: where on it, its direction and level. */
  function nearContour(p, far) {
    var best = null, tol = Math.max(8, 12 * k) * (far || 1);
    var seg = function (a, b, lev, c) { var dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, f = L2 ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L2)) : 0, x = a[0] + dx * f, y = a[1] + dy * f, dd = Math.hypot(p.x - x, p.y - y);
      if (dd < tol && (!best || dd < best.d)) { var an = Math.atan2(dy, dx) * 180 / Math.PI; if (an > 90) an -= 180; if (an < -90) an += 180; best = { d: dd, x: x, y: y, ang: an, lev: lev, c: c }; } };
    doc().items.forEach(function (it) {
      if (it.type !== "poly" || it.lev == null) return; var el = gContent.querySelector('[data-id="' + it.id + '"] .v path'), q = [];
      if (el && el.getTotalLength) { var L = el.getTotalLength(), n = Math.min(600, Math.max(8, Math.ceil(L / 3))); for (var k = 0; k <= n; k++) { var pt = el.getPointAtLength(L * k / n); q.push([pt.x, pt.y]); } } else q = it.open ? it.pts : it.pts.concat([it.pts[0]]);
      for (var i = 1; i < q.length; i++) seg(q[i - 1], q[i], it.lev, it.c);
    });
    var m = doc().map;
    if (m && m.show !== false && m.cont !== false && m.c && m.c.lines.length) {
      var F = mapFrame(), cO = cOff(m, m.c), W = function (q2) { var w = rotS(F, F.cx + (q2[0] + cO[0]) / F.mu, F.cy - (q2[1] + cO[1]) / F.mu); return [w.x, w.y]; };
      m.c.lines.forEach(function (l) { var q = l.p.map(W); for (var i = 1; i < q.length; i++) seg(q[i - 1], q[i], +l.z.toFixed(2), "#8a5a2b"); });
    }
    return best;
  }
  function locked(it) { var d = doc(); return !!(it && (it.lock || d.lockDraw || (d.lockText && it.type === "text") || (d.lockNote && it.type === "leader"))); }
  function groupItems(g) { return doc().items.filter(function (it) { return it.g === g; }); }
  function isOn(it) { return sel && ((sel.k === "item" && sel.id === it.id) || (sel.k === "group" && it.g === sel.g) || (sel.k === "multi" && sel.ids.indexOf(it.id) > -1)); }
  /* Selection: one item, a template group, several items (multi), or an underlay image. */
  function selList() {
    if (!sel) return [];
    if (sel.k === "group") return groupItems(sel.g);
    if (sel.k === "multi") return sel.ids.map(byId).filter(Boolean);
    if (sel.k === "item") { var i = byId(sel.id); return i ? [i] : []; }
    return [];
  }
  function isSet() { return sel && (sel.k === "group" || sel.k === "multi"); }
  /* Turns a list of items into the simplest selection; picking any part of a template group takes the whole group. */
  function setSel(list) {
    var ids = [], seen = {};
    list.forEach(function (it) { (it.g ? groupItems(it.g) : [it]).forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; ids.push(x.id); } }); });
    if (!ids.length) sel = null;
    else if (ids.length === 1) sel = { k: "item", id: ids[0] };
    else { var g0 = byId(ids[0]).g; sel = g0 && ids.every(function (id) { return byId(id).g === g0; }) && groupItems(g0).length === ids.length ? { k: "group", g: g0 } : { k: "multi", ids: ids }; }
    renderContent(); renderProps();
  }
  var clip = null, pasteN = 0;
  function copySel() { var l = selList(); if (!l.length) return false; syncLeaders(); clip = clone(l); pasteN = 0; status(l.length + (l.length === 1 ? " item" : " items") + " copied. Ctrl+V pastes."); return true; }
  function paste(list, off) {
    if (!list || !list.length) return;
    var map = {}, gmap = {}, out = [];
    begin();
    list.forEach(function (o) { map[o.id] = newId(); if (o.g && !gmap[o.g]) gmap[o.g] = newId("g"); });
    list.forEach(function (o) {
      var n = shifted(o, off, off); n.id = map[o.id]; n.lock = false;
      if (n.g) n.g = gmap[n.g];
      if (n.type === "leader" && n.att) { if (map[n.att.id]) n.att.id = map[n.att.id]; else { n.att = null; n.ax = o.ax + off; n.ay = o.ay + off; } }
      if (n.type === "arrow") ["a1", "a2"].forEach(function (k) { if (n[k]) { if (map[n[k].id]) n[k].id = map[n[k].id]; else n[k] = null; } });
      doc().items.push(n); out.push(n);
    });
    commit(); setTool("select"); setSel(out);
  }

  /* ---------- Build the page ---------- */
  /* Each drawing tool's cursor is a fine crosshair (the point that draws) with the tool's own icon beside it. */
  var curCache = {};
  function toolCursor(t) {
    if (!IC[t] || t === "select" || t === "xform") return "auto";
    if (curCache[t]) return curCache[t];
    var ic = IC[t].replace(/currentColor/g, "#15233a");
    var sv = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M8 1v5M8 10v5M1 8h5M10 8h5"/></g><g stroke="#15233a" stroke-width="1.2" stroke-linecap="round"><path d="M8 1v5M8 10v5M1 8h5M10 8h5"/></g>' +
      '<rect x="13.5" y="13.5" width="18" height="18" rx="3" fill="#fff" fill-opacity="0.92" stroke="#15233a" stroke-opacity="0.35"/><g transform="translate(15 15) scale(0.625)" fill="none" stroke="#15233a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ic + "</g></svg>";
    return (curCache[t] = 'url("data:image/svg+xml,' + encodeURIComponent(sv).replace(/'/g, "%27") + '") 8 8, crosshair');
  }
  function iconSvg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="stroke:currentColor">' + IC[name] + "</svg>"; }
  var LTI = { /* layer toggle icons */
    mag: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 3h5v8.5a2.5 2.5 0 0 0 5 0V3h5v8.5a7.5 7.5 0 0 1-15 0z"/><path d="M4.5 3h5v3.5h-5zM14.5 3h5v3.5h-5z" fill="currentColor"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    img: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg>'
  };
  /* Layers and map panel: one list of layers, each row an eye to show or hide it, its name, a fade slider
     and a ⋯ for its settings, as in a GIS layers panel. The base map is picked from three small pictures. */
  function LPI(d) { return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var EYE_ON = '<svg class="sk-eye-on" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    EYE_OFF = '<svg class="sk-eye-off" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" opacity=".45"/><path d="M4 20L20 4"/></svg>';
  function lpDots(id, lab) { return '<button type="button" class="sk-lp-dots" data-lpx="' + id + '" aria-expanded="false" aria-controls="' + id + '" title="' + lab + '" aria-label="' + lab + '">' + LPI('<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>') + "</button>"; }
  function lpEye(attr, on, name, extra, tip) { return '<label class="sk-eye"' + (tip ? ' title="' + esc(tip) + '"' : "") + '><input type="checkbox" ' + attr + (on ? " checked" : "") + ">" + EYE_ON + EYE_OFF + '<span class="sk-lp-nm">' + name + (extra || "") + "</span></label>"; }
  function lpItem(id, on, name, subId, fade, setId, setLab) { return '<div class="sk-lp-item">' + lpEye('id="' + id + '"', on, name, '<small id="' + subId + '"></small>', "Show or hide the " + name.toLowerCase()) + fade + lpDots(setId, setLab) + "</div>"; }
  function lpOpen(k) { var v = null; try { v = localStorage.getItem("cp-sketch-lpg-" + k); } catch (e) {} return v === "1"; }
  var BMC = [
    ["osm", "Street", "OpenStreetMap", '<svg viewBox="0 0 60 38" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="38" fill="#f2efe9"/><path d="M38 0h22v15H44z" fill="#cfe6c0"/><path d="M0 30c12-4 22 2 34-3s18-7 26-6" stroke="#9cc6e8" stroke-width="3" fill="none"/><path d="M-2 12L62 21M22 -2l6 42" stroke="#fff" stroke-width="4"/><path d="M-2 12L62 21M22 -2l6 42" stroke="#d8cfc0" stroke-width="0.6" fill="none"/><path d="M40 -2l-6 42" stroke="#f6d98e" stroke-width="3"/><rect x="5" y="17" width="7" height="5" fill="#dcd3c5"/><rect x="45" y="25" width="8" height="6" fill="#dcd3c5"/></svg>'],
    ["sat", "Satellite", "Satellite (Esri World Imagery)", '<svg viewBox="0 0 60 38" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="38" fill="#55663f"/><path d="M0 0h24l-4 16H0z" fill="#6f7f4a"/><path d="M26 0h34v13L30 18z" fill="#8a8b5a"/><path d="M0 18h19l-3 20H0z" fill="#3f5232"/><path d="M33 22l27-5v21H29z" fill="#74864f"/><path d="M-2 17L62 15" stroke="#c9c2b2" stroke-width="2"/><path d="M22 -2l-6 42" stroke="#b9b29f" stroke-width="1.6"/><circle cx="44" cy="7" r="3" fill="#2f4026"/><circle cx="50" cy="9" r="2.4" fill="#2f4026"/></svg>'],
    ["none", "None", "No base map: just the layers you turn on", '<svg viewBox="0 0 60 38" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="60" height="38" fill="#fff"/><path d="M0 9.5h60M0 19h60M0 28.5h60M12 0v38M24 0v38M36 0v38M48 0v38" stroke="#e3e9ec" stroke-width="0.8"/></svg>']
  ];
  var MLG = [["geo", "Geology", "BGS", ["bgsb", "bgss"]], ["flood", "Flood", "Environment Agency", ["eafz", "earofsw", "eafsa", "eahfm", "eafwa"]], ["des", "Designations", "Natural England", ["sssi", "sac", "spa", "ramsar", "awi", "phi"]], ["her", "Heritage", "Historic England", ["helb", "hesm", "hepg", "heca"]], ["os", "Rivers and roads", "OS", ["rivers", "roads"]]];
  var app = $("sk-app");
  var EXPF = [["png", "PNG image"], ["jpeg", "JPEG image"], ["svg", "SVG drawing"], ["pdf", "PDF, this sheet"], ["pdfall", "PDF, all sheets"], ["dxf", "DXF for CAD, this sheet"]];
  app.innerHTML =
    '<div class="sk-head" id="sk-head"><div class="sk-top">' +
      '<div class="sk-seg" role="group" aria-label="Mode"><button type="button" data-mode="free">Freehand</button><button type="button" data-mode="struct">Beam and frame diagram</button></div>' +

      '<div class="sk-actions"><button type="button" class="sk-btn" id="sk-undo" title="Undo (Ctrl+Z)">Undo</button><button type="button" class="sk-btn" id="sk-redo" title="Redo (Ctrl+Y)">Redo</button>' +
        '<button type="button" class="sk-btn" id="sk-clear">Clear</button><button type="button" class="sk-btn" id="sk-maprefresh" title="Refresh the map: fetch the map tiles, contours and layers again">Refresh map</button>' +
        '<select id="sk-fmt" hidden aria-hidden="true" tabindex="-1">' + EXPF.map(function (f) { return '<option value="' + f[0] + '">' + f[1] + "</option>"; }).join("") + '</select><button type="button" class="btn" id="sk-export" aria-haspopup="menu" aria-expanded="false" aria-controls="sk-expmenu" title="Export, or save and open a sketch file" aria-label="Export, save or open"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg></button></div>' +
    "</div>" +
    '<div class="sk-toolrow"><div class="sk-tools" id="sk-tools" role="toolbar" aria-label="Drawing tools"></div><div class="sk-tools sk-tools2" id="sk-tools2" role="toolbar" aria-label="Shapes and symbols"></div>' +
      '<label class="sk-check" id="sk-ermode" hidden>Erase <select id="sk-erm"><option value="whole">Whole item</option><option value="part">Part of a line</option></select></label>' +
      '<label class="sr-only" for="sk-tpl">Insert a typical detail</label><select id="sk-tpl" class="sk-tpl"></select></div>' +
    '<div class="sk-style">' +
      '<div class="sk-group"><span class="sk-lab">Colour</span><div class="sk-swatches" id="sk-swatches"></div><label class="sk-pick" title="Pick any colour"><span class="sr-only">Custom colour</span><input type="color" id="sk-color"></label><label class="sr-only" for="sk-hex">Colour as hex</label><input type="text" id="sk-hex" class="sk-hex" maxlength="7" spellcheck="false" autocomplete="off" placeholder="#rrggbb" title="Type any colour as a hex code, such as #3f6fd1"></div>' +
      '<div class="sk-group"><label class="sk-lab" for="sk-op">Transparency</label><select id="sk-op"><option value="1">None</option><option value="0.75">25%</option><option value="0.5">50%</option><option value="0.25">75%</option></select></div>' +
      '<div class="sk-group" data-ctx="line"><span class="sk-lab">Weight</span><div class="sk-chips" id="sk-widths"></div></div>' +
      '<div class="sk-group" data-ctx="line"><label class="sk-lab" for="sk-ls">Line</label><select id="sk-ls">' + LINES.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + "</option>"; }).join("") + "</select></div>" +
      '<div class="sk-group" data-ctx="text"><label class="sk-lab" for="sk-fs">Text</label><select id="sk-fs">' + [8, 10, 12, 14, 16, 18, 24, 32].map(function (v) { return '<option value="' + v + '">' + v + "</option>"; }).join("") + "</select></div>" +
      '<div class="sk-group" data-ctx="veg"><label class="sk-lab" for="sk-veg">Planting</label><select id="sk-veg">' + VEG.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + "</option>"; }).join("") + "</select></div>" +
      '<div class="sk-group" data-ctx="hatch"><label class="sk-lab" for="sk-pat">Hatch</label><select id="sk-pat">' + PATS.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + "</option>"; }).join("") + "</select>" +
        '<label class="sr-only" for="sk-hsc">Hatch scale</label><select id="sk-hsc" title="Hatch pattern scale">' + [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map(function (v) { return '<option value="' + v + '">×' + v + "</option>"; }).join("") + "</select>" +
        '<label class="sr-only" for="sk-hbg">Hatch fill</label><select id="sk-hbg" title="Solid fill under the hatch">' + hfillOpts("") + '</select><label class="sr-only" for="sk-hbo">Fill strength</label><select id="sk-hbo" title="Fill strength">' + hopOpts(1) + "</select>" +
        '<label class="sr-only" for="sk-hang">Hatch angle</label><select id="sk-hang" title="Hatch pattern angle">' + [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map(function (v) { return '<option value="' + v + '">' + v + "°</option>"; }).join("") + "</select>" +
        '<label class="sr-only" for="sk-hby">Hatch by</label><select id="sk-hby"><option value="pick">Click inside an area</option><option value="outline">Select an outline</option><option value="shape">Draw a shape</option></select></div>' +
      '<p class="small" id="sk-ctxhint" hidden>Pick a drawing tool or select something to see its line, text and hatch options.</p>' +
    "</div>" +
    '<div class="sk-style sk-sheetopts">' +
      '<span class="sk-lab sk-wlab">Paper</span><div class="sk-seg sk-seg-sm" role="group" aria-label="Paper size"><button type="button" data-paper="A4">A4</button><button type="button" data-paper="A3">A3</button><button type="button" data-paper="A2">A2</button><button type="button" data-paper="A1">A1</button><button type="button" data-paper="A0">A0</button></div>' +
      '<div class="sk-seg sk-seg-sm" role="group" aria-label="Orientation"><button type="button" data-orient="land">Landscape</button><button type="button" data-orient="port">Portrait</button></div>' +
      '<span class="sk-lab sk-wlab">Frame and title block</span><label class="sk-check"><input type="checkbox" id="sk-showframe"> Frame</label>' +
      '<label class="sk-check">Title block <select id="sk-tbs"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option><option value="off">Off</option></select></label>' +
      '<label class="sk-check"><input type="checkbox" id="sk-rev"> Revisions</label><button type="button" class="sk-btn" id="sk-addrev">Add revision</button><button type="button" class="sk-btn" id="sk-delrev" title="Remove the last revision row">Remove last</button><span class="sk-lab sk-wlab">Text</span><label class="sk-check" title="Shows every piece of text on this sheet in capitals, as drawings usually are: text boxes, notes, dimensions, labels and the title block. What you typed is kept, so you can switch it off again."><input type="checkbox" id="sk-caps"> All text in CAPS</label>' +
      '<span class="sk-lab sk-wlab" hidden>Legend</span><button type="button" class="sk-btn" id="sk-legedit" hidden title="Build a legend from the line types and hatches on the drawing">Legend editor</button>' +
      '<label class="sk-check">Watermark <select id="sk-wm"><option value="">None</option><option>DRAFT</option><option>NOT FOR CONSTRUCTION</option><option>PRELIMINARY</option><option>FOR INFORMATION</option><option value="*">Your own text…</option></select></label><input type="text" id="sk-wmtext" spellcheck="true" lang="en-GB" placeholder="Watermark text" hidden style="width:12em">' +
      '<label class="sk-check"><input type="checkbox" id="sk-grid"> Grid</label>' +
      '<label class="sk-check" title="A small bar at the right of the sheet listing drawing checklist items the sheet seems to miss, numbered like the checklist. Point at one to see where. Never exported."><input type="checkbox" id="sk-chkw"> Checklist warnings</label>' +
      '<label class="sk-check" title="Flags words in your text, labels and title block that aren\'t in the British English dictionary. The dictionary is part of this site, so nothing is sent anywhere."><input type="checkbox" id="sk-spell"> Check spelling</label>' +
      '<label class="sk-check" title="Colour check: can the drawing be read by people with colour blindness? Flags colours that look alike or are faint, with fixes, and previews the sheet as they see it"><input type="checkbox" id="sk-cvd"> Colour check</label>' +
      '<label class="sk-check">Scale <select id="sk-dscale"><option value="0">Not to scale</option>' + SCALES.map(function (n) { return '<option value="' + n + '">' + nS(n) + "</option>"; }).join("") + '</select></label><span class="small" id="sk-gridinfo"></span><label class="sk-check" id="sk-sbar-l"><input type="checkbox" id="sk-sbar"> Scale bar</label>' +
      '<label class="sk-check" id="sk-gsq">Grid square = <input type="number" id="sk-scale" min="0.01" step="0.05" style="width:5.5em"> m</label>' +
      '<span class="sk-snapwrap" id="sk-snapwrap"><label class="sk-check sk-ltog" title="Snap to the grid and to points on the drawing. Right-click for what to snap to"><input type="checkbox" id="sk-snap">' + LTI.mag + '<span>Snap</span></label><details class="sk-snapmenu"><summary title="Choose what to snap to">Snaps ▾</summary><div>' +
        SNAPS.map(function (x) { return '<label class="sk-check"><input type="checkbox" data-snap="' + x[0] + '"> ' + x[1] + "</label>"; }).join("") + '<p class="small">Hold Alt to draw without snapping.</p></div></details></span>' +
      '<span class="sk-layers"><span class="sk-lab">Layers</span>' +
        '<span class="sk-laytogs" id="sk-laytogs">' +
        '<label class="sk-check sk-ltog" title="Show the drawing"><input type="checkbox" id="sk-show-draw">' + LTI.eye + '<span>Drawing</span></label><label class="sk-check sk-ltog" title="Lock the drawing so nothing on it can be picked or moved"><input type="checkbox" id="sk-lock-draw">' + LTI.lock + '<span>Lock drawing</span></label>' +
        '<label class="sk-check sk-ltog" title="Show the xref (the image you trace over)"><input type="checkbox" id="sk-show-under">' + LTI.img + '<span>Xref</span></label><label class="sk-check sk-ltog" title="Lock the xref image"><input type="checkbox" id="sk-lock-under">' + LTI.lock + '<span>Lock xref</span></label></span>' +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-img-btn" title="Xref: attach an image or plan to trace over. It sits under the drawing and stays in this browser."><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4" stroke-dasharray="2.2 2"/><path d="M15 17.5l2 2 4-4.5"/></svg><span>Xref</span></button><input type="file" id="sk-img" accept="image/*" hidden><input type="file" id="sk-img2" accept="image/*" hidden>' +
        '<label class="sk-check" id="sk-mapshow-l" hidden><input type="checkbox" id="sk-mapshow"> Map</label><button type="button" class="sk-btn" id="sk-map-btn" aria-expanded="true" hidden>Map and contours</button></span>' +
    "</div>" +
    '<div class="sk-mappanel sk-lp" id="sk-mappanel">' +
      '<div class="sk-lp-loc"><input type="text" id="sk-maploc" aria-label="Location" placeholder="Postcode, grid ref or E, N, then Enter" enterkeyhint="go" title="Type a postcode, grid ref (SK 012 813), E, N or lat, long and press Enter to place the map here, or recentre it"><button type="button" class="btn" id="sk-mapgo" hidden>Place map</button>' +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mappan" aria-pressed="false" title="Drag on the sheet to move the map under the drawing">' + LPI('<path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/>') + '<span>Move</span></button>' + lpDots("sk-lp-locset", "Placement options") + "</div>" +
      '<div class="sk-lp-set" id="sk-lp-locset" hidden><div class="sk-lp-tb">' +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapbox" aria-pressed="false" title="Drag a box on the sheet to limit the map to it">' + LPI('<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 2.5"/>') + "<span>Map area</span></button>" +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapall" title="Let the map fill the whole sheet again">' + LPI('<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>') + "<span>Whole sheet</span></button>" +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapgeo" title="Fill in the location from this device">' + LPI('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>') + "<span>My location</span></button>" +
        '<button type="button" class="sk-btn danger sk-icbtn" id="sk-mapdel" title="Remove the map from this sheet">' + LPI('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>') + "<span>Remove map</span></button></div>" +
        '<div class="sk-lp-row"><span class="sk-lp-k" title="Turn the map so the site sits square on the sheet. North arrows follow unless you set their angle yourself.">Rotate</span><input type="range" id="sk-maprot-r" min="-180" max="180" step="1" value="0" aria-label="Map rotation"><input type="number" id="sk-maprot" min="-180" max="180" step="1" value="0" aria-label="Map rotation in degrees" style="width:4.2em"><span>°</span><button type="button" class="sk-btn sk-ibtn" id="sk-maprot0" title="North up" aria-label="North up">' + LPI('<path d="M12 2l4 7h-8z" fill="currentColor"/><path d="M8 22v-9l8 9v-9"/>') + "</button></div></div>" +
      '<div class="sk-lp-lab">Base map</div>' +
      '<div class="sk-bcards" role="radiogroup" aria-label="Base map">' + BMC.map(function (b) { return '<button type="button" class="sk-bcard" role="radio" aria-checked="false" data-bm="' + b[0] + '" title="' + b[2] + '">' + b[3] + "<span>" + b[1] + "</span></button>"; }).join("") + "</div>" +
      '<span hidden><input type="checkbox" id="sk-maposm" checked><select id="sk-mapbase" aria-label="Base map"><option value="osm">OpenStreetMap</option><option value="sat">Satellite (Esri World Imagery)</option></select></span>' +
      '<div class="sk-lp-row sk-lp-baserow" id="sk-lp-baserow"><span class="sk-lp-k">Fade</span><input type="range" id="sk-mapop" min="0.15" max="1" step="0.05" value="0.55" aria-label="Base map fade"><label class="sk-check" title="Show the base map in grey, so the drawing stands out"><input type="checkbox" id="sk-mapgrey" checked> Greyscale</label><label class="sk-check" id="sk-maprl-l" title="Road names and roads over the satellite picture (Esri World Transportation)" hidden><input type="checkbox" id="sk-maprl" checked> Road names</label></div>' +
      '<div class="sk-lp-lab">Terrain (LiDAR)<span class="sk-lp-acts"><button type="button" class="sk-lp-link" id="sk-mapea" title="Fetch the EA 1 m LiDAR DTM for the map area (England only)">Fetch EA LiDAR</button><button type="button" class="sk-lp-link" id="sk-mapfile-b" title="Load a terrain grid you have downloaded (.asc or GeoTIFF in British National Grid), e.g. from the EA survey portal">Load file</button><input type="file" id="sk-mapfile" accept=".asc,.txt,.tif,.tiff" hidden></span></div><div class="sk-lp-tmsg" id="sk-lp-tmsg" role="status" hidden></div>' +
      lpItem("sk-mapcont", true, "Contours", "sk-lp-csub", '<input type="range" id="sk-mapcop" min="0.15" max="1" step="0.05" value="1" aria-label="Contours fade">', "sk-lp-cset", "Contour settings") +
      '<div class="sk-lp-set" id="sk-lp-cset" hidden><div class="sk-lp-row"><span class="sk-lp-k">Every</span><select id="sk-mapiv" aria-label="Contour interval">' + [0.1, 0.25, 0.5, 1, 2, 5, 10].map(function (v) { return '<option value="' + v + '"' + (v === 0.5 ? " selected" : "") + ">" + v + " m</option>"; }).join("") + '</select><label class="sk-check" title="Height labels on the contours, each on a white mask"><input type="checkbox" id="sk-mapclab" checked> Labels</label></div><div class="sk-ivprev" id="sk-ivprev" hidden></div></div>' +
      lpItem("sk-maphs", false, "Hillshade", "sk-lp-hsub", '<input type="range" id="sk-maphop" min="0.15" max="1" step="0.05" value="0.5" aria-label="Hillshade fade">', "sk-lp-hset", "Hillshade settings") +
      '<div class="sk-lp-set" id="sk-lp-hset" hidden><label class="sk-check" title="Put the base map on top of the hillshade, so the relief shows through the faded map"><input type="checkbox" id="sk-maphsu"> Base map on top</label></div>' +
      '<p class="small sk-lp-tip" id="sk-lp-ttip" hidden>Once LiDAR is loaded, Section, Catchment, Fall arrow and Flow lines appear in a small panel at the left edge of the drawing, beside the toolbar.</p>' +
      '<div class="sk-lp-lab" id="sk-lp-tlab" hidden>Terrain tools</div><div class="sk-lp-tslot" id="sk-lp-tslot">' +
      '<div class="sk-ttools" id="sk-ttools" role="group" aria-label="Terrain tools" hidden><button type="button" class="sk-ttools-k" id="sk-ttools-k" aria-expanded="true" title="Show or hide the names, to keep the drawing clear">LiDAR tools</button>' +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapsect" aria-pressed="false" title="Section: drag a line on the map to draw a ground section from the LiDAR">' + LPI('<path d="M3 18l5-6 4 3 4-7 5 5M3 21h18"/>') + "<span>Section</span></button>" +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapcatch" aria-pressed="false" title="Catchment: shows the flow lines, then click a ditch, stream or low point to outline the land that drains to it, with the longest flow path and outlet, as in the Catchment runoff tool">' + LPI('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>') + "<span>Catchment</span></button>" +
        '<button type="button" class="sk-btn sk-icbtn" id="sk-mapfall" aria-pressed="false" title="Fall arrow: click on the map to add an arrow showing which way the ground falls there, with its gradient">' + LPI('<path d="M4 6l14 12M18 18h-6M18 18v-6"/>') + "<span>Fall arrow</span></button>" +
        '<label class="sk-ltog sk-tt" title="Flow lines: show where water runs, worked out from the LiDAR. Catchment draws them first."><input type="checkbox" id="sk-mapflow">' + LPI('<path d="M5 4c0 5 6 5 6 10s-4 6-4 6M13 4c0 4 5 4 5 8s-3 8-3 8"/>') + "<span>Flow lines</span></label></div></div>" +
      '<div class="sk-lp-lab">Overlays <span class="sk-lp-n" id="sk-mlcount"></span></div>' +
      MLG.map(function (G) { return '<details class="sk-lp-grp" data-lpg="' + G[0] + '"' + (lpOpen(G[0]) ? " open" : "") + "><summary>" + G[1] + ' <span class="sk-lp-src">' + G[2] + '</span><span class="sk-lp-n" data-lpn="' + G[0] + '"></span></summary>' + MAPL.filter(function (L) { return G[3].indexOf(L.id) >= 0; }).map(function (L) { return lpEye('data-ml="' + L.id + '"', false, L.name, '<span data-mls="' + L.id + '"></span>', L.src); }).join("") + "</details>"; }).join("") +
      '<details class="sk-lp-grp" data-lpg="own"' + (lpOpen("own") ? " open" : "") + '><summary>Your own layers <span class="sk-lp-n" data-lpn="own"></span></summary><div id="sk-mlextra"></div>' +
        '<div class="sk-lp-row"><input type="url" id="sk-mlurl" aria-label="ArcGIS layer URL" placeholder="ArcGIS FeatureServer/0 or Hub link"><button type="button" class="sk-btn sk-ibtn" id="sk-mladd" title="Add the layer at this link" aria-label="Add layer">' + LPI('<path d="M12 5v14M5 12h14"/>') + '</button></div><div class="sk-lp-row"><button type="button" class="sk-lp-link" id="sk-mlgj-b" title="Load a GeoJSON file. It stays in this browser.">Load a GeoJSON file</button><input type="file" id="sk-mlgj" accept=".geojson,.json" hidden></div></details>' +
      '<p id="sk-mlmsg" class="sk-mlmsg" role="status" hidden></p>' +
      '<div hidden><label class="sk-check"><input type="checkbox" id="sk-mapleg"> Legend for the layers</label><select id="sk-maplegpos" aria-label="Legend position"><option value="br">bottom right</option><option value="bl">bottom left</option><option value="tr">top right</option><option value="tl">top left</option></select></div>' + /* the Legend button covers this now */
      '<div class="sk-lp-foot"><span>Placing the map sends its location to the services listed.</span><button type="button" class="sk-lp-link" data-lpx="sk-lp-srcs" aria-expanded="false" aria-controls="sk-lp-srcs">Sources and licences</button></div>' +
      '<div class="sk-lp-set small" id="sk-lp-srcs" hidden><p class="small">Grid north up, centred on the drawing frame (or the map area you draw) at the drawing scale. Map tiles come from OpenStreetMap (or Esri World Imagery for satellite, with road names from Esri World Transportation), terrain from the Environment Agency, postcodes from postcodes.io, geology and rock unit names from BGS, designations from Natural England, OS rivers and roads from Esri UK (ArcGIS Living Atlas) and the flood layers from the Environment Agency, so the location is sent to them. Layers you add from a link are fetched from the service that link points to. <strong>EA LiDAR covers England only.</strong> Files you load stay in this browser. Contours, designations, geology and flood layers are indicative: check them against the source before relying on them. © OpenStreetMap contributors (ODbL). LiDAR © Environment Agency, OGL. Contains Natural England data © Natural England, OGL. Contains British Geological Survey materials © UKRI, OGL. Flood data © Environment Agency copyright and/or database right 2025, OGL. Contains OS data © Crown copyright and database right, OGL.</p></div>' +
    "</div>" +
    "</div>" +
    '<div class="sk-tabs" id="sk-tabs" role="tablist" aria-label="Sheets"></div>' +
    '<div class="sk-stage" id="sk-stage">' +
      '<svg id="sk-svg" xmlns="' + NS + '" role="img" aria-label="Sketch sheet"><defs id="sk-defs"></defs><rect id="sk-bg" fill="#fff"/><g id="sk-mapg" pointer-events="none"></g><g id="sk-under"></g><g id="sk-gridg"></g><g id="sk-content"></g><g id="sk-frame"></g><g id="sk-warng"></g><g id="sk-live"></g><g id="sk-ui"></g><g id="sk-snapg" pointer-events="none"></g></svg>' +
      '<input type="text" id="sk-tb-edit" class="sk-tb-edit" spellcheck="true" lang="en-GB" hidden aria-label="Title block field">' +
      '<div class="sk-drop" id="sk-drop" hidden>Drop the image to add it as an xref</div>' +
      '<aside class="sk-warnbar" id="sk-warnbar" aria-label="Drawing checklist warnings" hidden></aside>' +
    "</div>" +
    '<div class="sk-props" id="sk-props" aria-live="polite"></div>' +
    '<p class="small sk-status" id="sk-status" role="status"></p>';

  var svg = $("sk-svg"), gDefs = $("sk-defs"), gUnder = $("sk-under"), gGrid = $("sk-gridg"), gContent = $("sk-content"), gFrame = $("sk-frame"), gLive = $("sk-live"), gUI = $("sk-ui"), stage = $("sk-stage");
  /* Layout: tools and options in a side bar, the sheet in the main column with its action bar and
     properties above it, so the drawing sits at the top of the screen without scrolling. */
  (function () {
    function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
    function sec(name, title, open, nodes) {
      var dd = mk("details", "sk-sec"); dd.dataset.sec = name; var st = null; try { st = localStorage.getItem("cp-sketch-sec-" + name); } catch (e) {}
      var sum = mk("summary", "", title); dd.appendChild(sum);
      var body = mk("div", "sk-sec-body"), head = mk("div", "sk-win-h"), inner = mk("div", "sk-sec-in");
      head.innerHTML = '<span class="sk-win-t">' + title + '</span><button type="button" class="sk-win-b" data-win="pin" aria-pressed="false" title="Pin: keep this window open while you draw" aria-label="Pin window"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 1h4v1l-1 1v4l2 2v1H8.6L8 15l-.6-5H5V9l2-2V3L6 2z" fill="currentColor"/></svg></button><button type="button" class="sk-win-b" data-win="x" title="Close" aria-label="Close window">×</button>';
      body.appendChild(head); body.appendChild(inner); dd.appendChild(body);
      nodes.forEach(function (n) { if (n) inner.appendChild(n); });
      var ws = winState(name); if (ws.pin == null) ws.pin = !!open; dd.open = isMob() ? (st == null ? open : st === "1") : ws.pin;
      sum.addEventListener("click", function (e) { if (isMob()) return; e.preventDefault(); if (dd.open) closeWin(dd); else openWin(dd); });
      dd.addEventListener("toggle", function () { if (isMob()) try { localStorage.setItem("cp-sketch-sec-" + name, dd.open ? "1" : "0"); } catch (e) {} });
      wireWin(dd, head); return dd;
    }
    var head = $("sk-head"), top = head.querySelector(".sk-top"), modes = top.querySelector(".sk-seg"), toolrow = head.querySelector(".sk-toolrow"), styleEl = head.querySelector(".sk-style:not(.sk-sheetopts)"), sheet = head.querySelector(".sk-sheetopts"), layers = sheet.querySelector(".sk-layers"), mp = $("sk-mappanel");
    var side = mk("aside", "sk-side"); side.id = "sk-side"; side.setAttribute("aria-label", "Tools and options");
    side.appendChild(modes); side.appendChild(toolrow);
    var all = toolrow.querySelector("#sk-tools2"), tpl = toolrow.querySelector("#sk-tpl"), allSec = sec("alltools", "All tools", false, [mk("p", "small sk-alltip", "Click ☆ on a tool to star it onto the toolbar."), all]); allSec.classList.add("sk-alltools"); side.appendChild(allSec); side.appendChild(tpl);
    side.appendChild(sec("style", "Style", true, [styleEl]));
    side.appendChild(sec("layers", "Layers and map", false, [layers, mp])); /* takes the layer toggles out of the sheet options first */
    /* Page settings (paper, orientation, frame, title block, revisions, legend) and View settings (watermark,
       grid, checks, scale, snaps): everything from the watermark on goes in View. */
    var viewEl = mk("div", "sk-style sk-sheetopts sk-viewopts"), kids = Array.prototype.slice.call(sheet.children), wm0 = kids.indexOf($("sk-wm").closest("label"));
    kids.slice(wm0).forEach(function (c) { viewEl.appendChild(c); });
    side.insertBefore(sec("view", "View settings", false, [viewEl]), side.querySelector('[data-sec="layers"]'));
    /* On wide screens the view settings live in a bar of small icons along the bottom, always in reach */
    viewEl.id = "sk-viewopts";
    var VI = function (d) { return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    [["sk-grid", "Grid", VI('<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>')], ["sk-chkw", "Checks", VI('<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>')],
     ["sk-cvd", "Colours", VI('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>')], ["sk-spell", "Spelling", VI('<path d="M3 15l3.2-9 3.2 9M4.2 12h4M12 6v9h2.6a2.2 2.2 0 0 0 0-4.5H12M14.4 10.5a2.2 2.2 0 0 0 0-4.5H12"/><path d="M14 19l2 2 5-5"/>')], ["sk-sbar", "Scale bar", VI('<path d="M3 15h18v4H3zM3 15v-3M9 15v-2M15 15v-2M21 15v-3M9 15v4M15 15v4"/>')]].forEach(function (x) {
      var cb = viewEl.querySelector("#" + x[0]), lb = cb && cb.closest("label"); if (!lb) return;
      lb.classList.add("sk-ltog", "sk-vt"); Array.prototype.slice.call(lb.childNodes).forEach(function (n) { if (n !== cb && n.nodeType === 3) lb.removeChild(n); });
      lb.insertAdjacentHTML("beforeend", x[2] + "<span>" + x[1] + "</span>");
    });
    var wmL = viewEl.querySelector("#sk-wm").closest("label"), wmT = viewEl.querySelector("#sk-wmtext"); viewEl.appendChild(wmL); viewEl.appendChild(wmT); /* watermark last */
    ["#sk-dscale", "#sk-wm"].forEach(function (q) { var e0 = viewEl.querySelector(q), l0 = e0 && e0.closest("label"); if (l0) l0.classList.add("sk-vsel"); });
    side.insertBefore(sec("sheet", "Page settings", false, [sheet]), side.querySelector('[data-sec="layers"]'));
    var more = mk("button", "sk-btn sk-more", "More"); more.type = "button"; more.id = "sk-more"; more.setAttribute("aria-expanded", "false"); more.title = "All tools, style, view, page and layers"; toolrow.appendChild(more); /* phones: opens the side bar as a drawer */
    var main = mk("div", "sk-main"); main.id = "sk-main";
    top.insertAdjacentHTML("beforeend", '<button type="button" class="sk-btn" id="sk-fit" title="See the whole sheet (0, or double-click the mouse wheel)" disabled>Fit sheet</button><button type="button" class="sk-btn" id="sk-full" title="Full screen (F)" aria-pressed="false">Full screen</button><button type="button" class="sk-btn" id="sk-help" title="Help: how to use each tool, or take the tour">Help</button>');
    top.querySelector(".sk-actions").appendChild($("sk-fit")); top.querySelector(".sk-actions").appendChild($("sk-full")); top.querySelector(".sk-actions").appendChild($("sk-help"));
    var hint = mk("p", "small sk-hint"); hint.id = "sk-hint";
    var row1 = mk("div", "sk-row1"); row1.appendChild($("sk-tabs")); row1.appendChild(top); /* sheet tabs and the undo/export bar share one row */
    var tbar = mk("div", "sk-tbar"); tbar.id = "sk-tbar"; tbar.setAttribute("role", "group"); tbar.setAttribute("aria-label", "Starred tools");
    tbar.innerHTML = '<button type="button" class="sk-tbar-grip" id="sk-tbgrip" title="Drag to move the toolbar anywhere" aria-label="Move toolbar"><svg viewBox="0 0 8 16" width="8" height="16" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="3" r="1.2"/><circle cx="6" cy="3" r="1.2"/><circle cx="2" cy="8" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="2" cy="13" r="1.2"/><circle cx="6" cy="13" r="1.2"/></g></svg></button><div class="sk-tbar-slot" id="sk-tbslot"></div>' +
      '<div class="sk-tbar-lay" id="sk-tblay"></div><div class="sk-tbar-end"><button type="button" class="sk-btn sk-tbar-all" id="sk-tball" title="All tools: star the ones you want on this toolbar">All tools</button><span class="sk-tbdocks"><button type="button" class="sk-win-b" id="sk-tbvert" aria-pressed="false" title="Stand the toolbar up as a column" aria-label="Vertical toolbar" hidden>⇅</button><button type="button" class="sk-win-b" data-dock="left" title="Dock the toolbar at the left of the drawing" aria-label="Dock toolbar at the left">⇤</button><button type="button" class="sk-win-b" data-dock="top" title="Dock the toolbar along the top of the drawing" aria-label="Dock toolbar at the top">⤒</button><button type="button" class="sk-win-b" data-dock="bottom" title="Dock the toolbar along the bottom of the drawing" aria-label="Dock toolbar at the bottom">⤓</button></span></div>';
    var vbar = mk("div", "sk-vbar"); vbar.id = "sk-vbar"; vbar.setAttribute("role", "group"); vbar.setAttribute("aria-label", "View settings");
    var bar2 = mk("div", "sk-bar2"), msgs = mk("div", "sk-msgs"); msgs.appendChild($("sk-status")); msgs.appendChild(hint); bar2.appendChild($("sk-props")); bar2.appendChild(msgs); /* one slim line: the item's options (when something is selected) and the messages */
    [row1, tbar, $("sk-stage"), bar2, vbar].forEach(function (n) { main.appendChild(n); }); /* the item options and messages sit under the sheet, kept small */
    var lay = mk("div", "sk-layout"); lay.appendChild(side); lay.appendChild(main);
    head.remove(); app.innerHTML = ""; app.appendChild(lay);
    top.id = "sk-head"; /* the bar above the sheet: kept in view on wide screens */
  })();
  function status(msg) { var el = $("sk-status"); el.textContent = msg || ""; el.title = msg || ""; }

  /* ---------- Rendering ---------- */
  function contentStr(forExport) {
    var d = doc(), pats = {}, s = "";
    d.items.forEach(function (it) {
      if (it.type === "hatch") pats[patId(it.pat, it.c, it.ps, it.ha)] = patDef(it.pat, it.c, it.ps, it.ha);
      if (it.type === "inset") s += forExport ? insetBody(it) : '<g pointer-events="none">' + insetBody(it) + "</g>";
      var opA = it.op != null && it.op < 1 ? ' opacity="' + it.op + '"' : "";
      var rt = rotT(it), dr = rt ? "<g" + rt + ">" + draw(it) + "</g>" : draw(it), ht = rt ? "<g" + rt + ">" + hit(it) + "</g>" : hit(it);
      s += forExport ? (opA ? "<g" + opA + ">" + dr + "</g>" : dr) : '<g data-id="' + it.id + '"' + (isOn(it) ? ' class="sk-on"' : "") + '><g class="v"' + opA + ">" + dr + "</g>" + ht + "</g>";
    });
    return { s: s, defs: Object.keys(pats).map(function (p) { return pats[p]; }).join("") };
  }
  function gridDefs() {
    return '<pattern id="sk-g1" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e1e8e7" stroke-width="0.8"/></pattern>' +
      '<pattern id="sk-g5" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="url(#sk-g1)"/><path d="M100 0H0V100" fill="none" stroke="#c9d4d3" stroke-width="1"/></pattern>';
  }
  function fineGrid() { /* the finer snap steps while zoomed in, drawn faintly under the grid on screen only */
    var gs = gStep(), d = doc(); if (!d.grid || gs >= GRID) return "";
    var g = geo().inner, n = r1(gs); return '<pattern id="sk-gf" width="' + n + '" height="' + n + '" patternUnits="userSpaceOnUse"><path d="M' + n + " 0H0V" + n + '" fill="none" stroke="#eef2f1" stroke-width="0.6" vector-effect="non-scaling-stroke"/></pattern><rect x="' + g.x + '" y="' + g.y + '" width="' + g.w + '" height="' + g.h + '" fill="url(#sk-gf)" pointer-events="none"/>';
  }
  var fineAt = null; function syncFine() { var gs = doc().grid ? gStep() : GRID; if (gs === fineAt) return; fineAt = gs; gGrid.innerHTML = doc().grid ? fineGrid() + gridStr() : ""; }
  function gridStr() { var g = geo().inner; return '<rect x="' + g.x + '" y="' + g.y + '" width="' + g.w + '" height="' + g.h + '" fill="url(#sk-g5)"/>'; }
  function tbGet(key) { var d = doc(), m = /^r\.(\d+)\.(\w+)$/.exec(key); if (m) return ((d.revs || [])[+m[1]] || {})[m[2]] || ""; if (key === "note") return d.tb.note == null ? (d.dscale ? NOTE_SC : NOTE) : d.tb.note; if (key === "scale") return d.tb.scale == null ? (d.dscale ? nS(d.dscale) + " at " + (d.paper || "A4") : "NTS") : d.tb.scale; return d.tb[key] || ""; }
  function tbSet(key, v) { var d = doc(), m = /^r\.(\d+)\.(\w+)$/.exec(key); if (m) { d.revs = d.revs || []; while (d.revs.length <= +m[1]) d.revs.push({ rev: "", date: "", desc: "", by: "" }); d.revs[+m[1]][m[2]] = v; } else d.tb[key] = v; }
  /* Scale bar: a round length of about 60 to 100 mm on paper, in alternate black and white blocks. */
  function scaleBar(G, d) { return sbarAt(G.inner.x + 10, G.inner.y + G.inner.h - 12, d.dscale, 320, " at " + (d.paper || "A4"), true, credOnBar(d) ? mapAttr(d.map) : ""); } /* always on a white box, so it reads over a map, set flush into the bottom-left corner of the frame */
  function mapAttr(m) { return [m.osm !== false ? (m.base === "sat" ? "Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community" + (m.rlab !== false ? "; road names © Esri and its data partners" : "") : "Map © OpenStreetMap contributors") : "", m.cont !== false && m.c ? "Contours " + m.c.iv + " m from " + (m.c.src || "EA LiDAR DTM © Environment Agency (OGL)") + ", indicative" : "", m.hsOn && m.hs ? "Hillshade from " + (m.hs.src || "EA LiDAR DTM © Environment Agency (OGL)") : ""].concat(layerAttr(m)).filter(Boolean).join(" · "); }
  function credOnBar(d) { var m = d.map; return !!(m && m.show !== false && !m.box && d.dscale && d.sbar !== false && mapAttr(m)); }
  function sbarAt(x0, y0, N, maxW, extra, mask, cred) {
    var mPerU = N / 4000, target = maxW * mPerU, p10 = Math.pow(10, Math.floor(Math.log10(target))), L = [1, 2, 5, 10].map(function (x) { return x * p10; }).filter(function (x) { return x <= target * 1.25; }).pop() || p10;
    var n = /^[15]/.test(String(L / p10)) ? 5 : 4, seg = L / n / mPerU, c = "#15233a", o = '<g class="sk-sbar">';
    var bw = n * seg + 24 + tw(nS(N) + (extra || ""), 8.5), cl = [], CF = 6.5, LH = 8;
    if (cred) { /* map credits, small, wrapped to the width of the box, under the bar */
      var cur = ""; String(cred).split(" · ").forEach(function (part) { part.split(" ").forEach(function (w0, wi) { var t1 = cur ? cur + (wi ? " " : " · ") + w0 : w0; if (cur && tw(t1, CF) > bw - 12) { cl.push(cur); cur = w0; } else cur = t1; }); }); if (cur) cl.push(cur);
      y0 -= cl.length * LH;
    }
    if (mask) o += '<rect x="' + r1(x0 - 10) + '" y="' + r1(y0 - 17) + '" width="' + r1(bw) + '" height="' + (29 + cl.length * LH) + '" fill="#fff" stroke="' + c + '" stroke-width="0.6"/>';
    cl.forEach(function (l, i0) { o += txt(x0 - 4, y0 + 18 + i0 * LH, l, "#5a6677", CF, "start"); });
    for (var i = 0; i < n; i++) o += '<rect x="' + r1(x0 + i * seg) + '" y="' + y0 + '" width="' + r1(seg) + '" height="6" fill="' + (i % 2 ? "#fff" : c) + '" stroke="' + c + '" stroke-width="0.8"/>';
    var lab = function (v) { return v >= 1000 ? v / 1000 + " km" : v >= 1 ? +v.toFixed(2) + " m" : Math.round(v * 1000) + " mm"; };
    o += txt(x0, y0 - 4, "0", c, 9, "middle") + txt(x0 + n * seg / 2, y0 - 4, lab(L / 2), c, 9, "middle") + txt(x0 + n * seg, y0 - 4, lab(L), c, 9, "middle") + txt(x0 + n * seg + 10, y0 + 6, nS(N) + (extra || ""), "#5a6677", 8.5, "start");
    return o + "</g>";
  }
  function frameStr(forExport) {
    var G = geo(), d = doc(), c = "#15233a", o = "";
    if (!forExport) legBox.map = legBox.frame = null; /* set again by whichever legend is drawn */
    if (d.wm) { /* watermark: big, pale and diagonal across the drawing area */
      var wi = G.inner, wcx = wi.x + wi.w / 2, wcy = wi.y + wi.h / 2, wang = -Math.atan2(wi.h, wi.w) * 180 / Math.PI, wlen = Math.hypot(wi.w, wi.h) * 0.8, wsz = Math.min(wi.h * 0.22, wlen / Math.max(4, d.wm.length * 0.62));
      o += '<g class="sk-wm" opacity="0.13" pointer-events="none" transform="rotate(' + r1(wang) + " " + r1(wcx) + " " + r1(wcy) + ')">' + txt(wcx, wcy + wsz * 0.35, d.wm, "#7a1f1f", r1(wsz), "middle", ' font-weight="bold" letter-spacing="2"') + "</g>";
    }
    if (d.dscale && d.sbar !== false) o += scaleBar(G, d);
    if (mapLegOn()) o += legendStr(d.map, mapArea(d.map), forExport); /* drawn with the frame, over the map, grid and drawing, on solid white */
    else if (d.legItems && d.legItems.length) o += legendStr(null, G.inner, forExport);
    if (d.frame !== false) o += '<rect x="' + G.inner.x + '" y="' + G.inner.y + '" width="' + G.inner.w + '" height="' + G.inner.h + '" fill="none" stroke="' + c + '" stroke-width="2"/>';
    if (G.tb.off) return o;
    var K = G.k, t = G.tbBlock, rh = G.rh, lw = Math.max(1, 1.6 * K);
    function cell(key, label, x, y, w, h, sz, bold, ph) {
      var v = tbGet(key), shown = v, maxw = w - 12 * K;
      while (shown && tw(shown, sz, bold) > maxw) shown = shown.slice(0, -2) + "…";
      var g = '<g data-tb="' + key + '"' + (forExport ? "" : ' class="sk-tbcell"') + ">" + (forExport ? "" : '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '" fill="transparent"/>');
      if (label) g += txt(x + 5 * K, y + 10 * K, label, "#5a6677", r1(7.5 * K), "start", ' letter-spacing="0.6"');
      if (v) g += txt(x + 5 * K, y + h - 7 * K, shown, c, r1(sz), "start", bold ? ' font-weight="bold"' : "");
      else if (!forExport && ph) g += txt(x + 5 * K, y + h - 7 * K, ph, "#a3adb8", r1(11 * K), "start", ' font-style="italic"');
      return g + "</g>";
    }
    o += '<rect x="' + r1(t.x) + '" y="' + r1(t.y) + '" width="' + r1(t.w) + '" height="' + r1(t.h) + '" fill="#fff" stroke="' + c + '" stroke-width="' + lw + '"/>';
    for (var i = 1; i <= 3; i++) o += ln(t.x, t.y + i * rh, t.x + t.w, t.y + i * rh, c, 0.8);
    var c1 = t.w * 0.36, c2 = t.w * 0.28;
    o += ln(t.x + c1, t.y + 2 * rh, t.x + c1, t.y + 3 * rh, c, 0.8) + ln(t.x + c1 + c2, t.y + 2 * rh, t.x + c1 + c2, t.y + 3 * rh, c, 0.8);
    o += cell("project", "PROJECT", t.x, t.y, t.w, rh, 13 * K, false, "Click to add project name");
    o += cell("title", "SKETCH TITLE", t.x, t.y + rh, t.w, rh, 14 * K, true, "Click to add a title");
    o += cell("ref", "SKETCH NO.", t.x, t.y + 2 * rh, c1, rh, 13 * K, false, "Number");
    o += cell("scale", "SCALE", t.x + c1, t.y + 2 * rh, c2, rh, 13 * K, false, "Scale");
    o += cell("date", "DATE", t.x + c1 + c2, t.y + 2 * rh, t.w - c1 - c2, rh, 13 * K, false, "Date");
    /* disclaimer: wraps onto two lines */
    var nv = tbGet("note"), nsz = 9 * K, words = nv.split(/\s+/), lines = [""], ny = t.y + 3 * rh;
    words.forEach(function (w) { var tr = lines[lines.length - 1] ? lines[lines.length - 1] + " " + w : w; if (tw(tr, nsz, false) > t.w - 12 * K && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = tr; });
    lines = lines.slice(0, 2);
    o += '<g data-tb="note"' + (forExport ? "" : ' class="sk-tbcell"') + ">" + (forExport ? "" : '<rect x="' + r1(t.x) + '" y="' + r1(ny) + '" width="' + r1(t.w) + '" height="' + r1(G.nh) + '" fill="transparent"/>') +
      (nv ? lines.map(function (l, j) { var bold = j === 0 && /^NOT TO SCALE/i.test(l); return txt(t.x + 5 * K, ny + 13 * K + j * 11.5 * K, l, c, r1(nsz), "start", bold ? ' font-weight="bold"' : ""); }).join("") : forExport ? "" : txt(t.x + 5 * K, ny + 18 * K, "Click to add a note or disclaimer", "#a3adb8", r1(10 * K), "start", ' font-style="italic"')) + "</g>";
    if (G.rev) {
      var R = G.rev, rr = G.rr, cols = [["rev", "REV", 0.12], ["date", "DATE", 0.22], ["desc", "DESCRIPTION", 0.5], ["by", "BY", 0.16]], revs = d.revs && d.revs.length ? d.revs : [{}];
      o += '<rect x="' + r1(R.x) + '" y="' + r1(R.y) + '" width="' + r1(R.w) + '" height="' + r1(R.h) + '" fill="#fff" stroke="' + c + '" stroke-width="' + lw + '"/>';
      var x = R.x;
      cols.forEach(function (cl, ci) {
        var w = R.w * cl[2];
        if (ci) o += ln(x, R.y, x, R.y + R.h, c, 0.8);
        o += txt(x + 4 * K, R.y + rr - 5 * K, cl[1], "#5a6677", r1(7.5 * K), "start", ' letter-spacing="0.6"');
        revs.forEach(function (rv, ri) { o += cell("r." + ri + "." + cl[0], "", x, R.y + rr * (ri + 1), w, rr, 10 * K, false, ri === 0 && ci === 0 ? "+" : ""); });
        x += w;
      });
      for (var j = 1; j <= revs.length; j++) o += ln(R.x, R.y + j * rr, R.x + R.w, R.y + j * rr, c, 0.8);
    }
    return o;
  }
  function underStr() {
    return doc().under.map(function (im) {
      return '<g data-uid="' + im.id + '" transform="translate(' + im.x + " " + im.y + ") rotate(" + (im.rot || 0) + ')" opacity="' + (im.op == null ? 0.5 : im.op) + '"><image href="' + im.src + '" x="' + r1(-im.w / 2) + '" y="' + r1(-im.h / 2) + '" width="' + r1(im.w) + '" height="' + r1(im.h) + '" preserveAspectRatio="none"/></g>';
    }).join("");
  }
  /* Keep the whole sheet in view under the sticky toolbars on a desktop screen. */
  /* keep the sketch pad fixed in the window on wide screens while it is the page on show */
  function isMob() { return window.innerWidth <= 1000; }
  function lockPage() {
    var shown = !view.hidden && !isFull(), on = shown && !isMob(), mob = !view.hidden && isMob(), h = document.documentElement, was = h.classList.contains("sk-lock");
    if (on !== was) h.classList.toggle("sk-lock", on);
    var ph = mob && typeof isPhone === "function" && isPhone(); if (ph !== h.classList.contains("sk-phone")) { h.classList.toggle("sk-phone", ph); if (!ph && typeof PH !== "undefined") PH.close(); }
    if (mob !== h.classList.contains("sk-mob")) { h.classList.toggle("sk-mob", mob); if (!mob) side0().classList.remove("sk-drawer"); }
    placeTools();
    if (on || (mob && !isFull())) { if (window.scrollY) window.scrollTo(0, 0); var lay = app.querySelector(".sk-layout"); if (lay) app.style.setProperty("--sk-avail", Math.max(360, Math.floor(window.innerHeight - lay.getBoundingClientRect().top - 10)) + "px"); }
  }
  /* Starred tools: on wide screens they sit in a toolbar along the top of the sheet (one or two rows). Drag
     its grip to float it anywhere; it stays where you leave it, can stand up as a column, and ⤒ docks it again.
     On phones they stay in the strip along the bottom. */
  /* Docked at the left of the drawing (the default), along its top or bottom, or floating. Drag the grip near
     an edge of the drawing to snap it there. */
  function tbState() { var w; try { w = JSON.parse(localStorage.getItem("cp-sketch-tbar2")); } catch (e) {} w = w || {}; if (!/^(left|top|bottom)$/.test(w.dock)) w.dock = "left"; return w; }
  function tbSave(w) { try { localStorage.setItem("cp-sketch-tbar2", JSON.stringify(w)); } catch (e) {} }
  function placeTools() {
    var t = $("sk-tools"), slot = $("sk-tbslot"), bar = $("sk-tbar"); if (!t || !slot) return;
    var row = app.querySelector(".sk-toolrow");
    var act = $("sk-head"), side = $("sk-side"), r1w = app.querySelector(".sk-row1"); /* undo, redo, clear, export and full screen: under Layers and map on wide screens */
    if (act && side && r1w) { if (isMob()) { if (act.parentNode !== r1w) r1w.appendChild(act); act.classList.remove("sk-sideacts"); } else { if (act.parentNode !== side) side.appendChild(act); act.classList.add("sk-sideacts"); } }
    var lt = $("sk-laytogs"), ls = app.querySelector(".sk-layers"), tl = $("sk-tblay");
    if (lt && ls && tl) { if (isMob()) { if (lt.parentNode !== ls) ls.insertBefore(lt, ls.children[1] || null); } else if (lt.parentNode !== tl) tl.appendChild(lt); } /* drawing and underlay show / lock: toolbar icons on wide screens */
    var xb = $("sk-img-btn"); /* Xref: its own button in the toolbar's Utilities on wide screens, back in the layers bar on phones */
    if (xb && ls && tl) { if (isMob()) { if (xb.parentNode !== ls) ls.insertBefore(xb, $("sk-img")); } else if (xb.parentNode !== tl) tl.appendChild(xb); }
    var sw = $("sk-snapwrap"), gsq = $("sk-gsq"); /* snapping sits with them */
    if (sw && tl && gsq) { if (isMob()) { if (sw.previousElementSibling !== gsq) gsq.parentNode.insertBefore(sw, gsq.nextSibling); } else if (sw.parentNode !== tl) tl.appendChild(sw); }
    var tba = $("sk-tball"), tbe = app.querySelector("#sk-tbar .sk-tbar-end"); /* All tools: last in Utilities on wide screens */
    if (tba && tl && tbe) { if (isMob()) { if (tba.parentNode !== tbe) tbe.insertBefore(tba, tbe.firstChild); } else if (tl.lastElementChild !== tba) tl.appendChild(tba); }
    var vo = $("sk-viewopts"), vb = $("sk-vbar"), vin = app.querySelector('[data-sec="view"] .sk-sec-in');
    if (vo && vb && vin) { if (isMob()) { if (vo.parentNode !== vin) vin.appendChild(vo); vb.hidden = true; } else { if (vo.parentNode !== vb) vb.appendChild(vo); vb.hidden = false; } }
    var tt = $("sk-ttools"), tsl = $("sk-lp-tslot"), stg = $("sk-stage"); /* terrain tools: a small side panel at the edge of the drawing, beside the toolbar, on wide screens; in the Layers panel on phones */
    if (tt && tsl && stg) { if (isMob()) { if (tt.parentNode !== tsl) tsl.appendChild(tt); } else if (tt.parentNode !== stg) stg.appendChild(tt); }
    var lay = app.querySelector(".sk-layout"), main = $("sk-main");
    if (isMob()) { if (t.parentNode !== row) row.insertBefore(t, row.firstChild); bar.hidden = true; if (lay) { lay.classList.remove("sk-tl"); lay.classList.remove("sk-tl2"); var sd = $("sk-side"); if (sd && sd.parentNode !== lay) lay.insertBefore(sd, lay.firstChild); } if (bar.parentNode !== main) main.insertBefore(bar, $("sk-stage")); return; }
    if (t.parentNode !== slot) slot.appendChild(t);
    bar.hidden = false; var w = tbState(), fl = !!w.float, dk = fl ? "" : w.dock;
    if (dk === "left") { if (bar.parentNode !== lay) lay.insertBefore(bar, main); }
    else if (dk === "bottom") { if (bar.parentNode !== main || bar.previousElementSibling !== $("sk-stage")) main.insertBefore(bar, $("sk-stage").nextSibling); }
    else if (dk === "top" && (bar.parentNode !== main || bar.nextElementSibling !== $("sk-stage"))) main.insertBefore(bar, $("sk-stage")); /* floating: left where it is, so a drag in progress keeps hold of it */
    lay.classList.toggle("sk-tl", dk === "left");
    var sideEl = $("sk-side"); /* docked at the left, the side panel folds into the toolbar column, between the tools and the locks */
    if (sideEl) { if (dk === "left") { if (sideEl.parentNode !== bar) bar.insertBefore(sideEl, $("sk-tblay")); } else if (sideEl.parentNode !== lay) lay.insertBefore(sideEl, lay.firstChild); bar.classList.toggle("sk-tbar-side", dk === "left"); lay.classList.toggle("sk-tl2", dk === "left"); }
    bar.classList.toggle("sk-tbar-float", fl); bar.classList.toggle("sk-tbar-vert", fl && !!w.vert); bar.classList.toggle("sk-tbar-left", dk === "left"); bar.classList.toggle("sk-tbar-bottom", dk === "bottom");
    $("sk-tbvert").hidden = !fl; $("sk-tbvert").setAttribute("aria-pressed", !!w.vert);
    Array.prototype.forEach.call(bar.querySelectorAll("[data-dock]"), function (b) { b.setAttribute("aria-pressed", b.dataset.dock === dk); });
    if (fl) { var bw = bar.offsetWidth || 200, bh = bar.offsetHeight || 50; bar.style.left = Math.max(4, Math.min(w.x || 0, window.innerWidth - bw - 4)) + "px"; bar.style.top = Math.max(4, Math.min(w.y || 0, window.innerHeight - bh - 4)) + "px"; }
    else { bar.style.left = ""; bar.style.top = ""; }
  }
  (function () {
    var grip = $("sk-tbgrip"), bar = $("sk-tbar");
    grip.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return; e.preventDefault();
      var r = bar.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, moved = false, snap = "", stg = $("sk-stage"); grip.setPointerCapture(e.pointerId);
      var mv = function (ev) {
        if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
        if (!moved) { moved = true; var w = tbState(); w.float = true; tbSave(w); placeTools(); fitSheet(); var r2 = bar.getBoundingClientRect(); ox = Math.min(ox, r2.width - 10); oy = Math.min(oy, r2.height - 10); }
        var br = bar.getBoundingClientRect(); bar.style.left = Math.max(4, Math.min(window.innerWidth - br.width - 4, ev.clientX - ox)) + "px"; bar.style.top = Math.max(4, Math.min(window.innerHeight - br.height - 4, ev.clientY - oy)) + "px";
        var sr = stg.getBoundingClientRect(), x = ev.clientX, y = ev.clientY, inX = x > sr.left - 80 && x < sr.right, inY = y > sr.top - 60 && y < sr.bottom + 60; /* near an edge of the drawing: snap there */
        snap = inY && x < sr.left + 50 && x > sr.left - 120 ? "left" : inX && Math.abs(y - sr.top) < 45 ? "top" : inX && Math.abs(y - sr.bottom) < 45 ? "bottom" : "";
        stg.dataset.snap = snap;
      };
      var up = function () { grip.removeEventListener("pointermove", mv); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); stg.dataset.snap = ""; if (moved) { var w = tbState(); if (snap) { w.float = false; w.dock = snap; tbSave(w); placeTools(); fitSheet(); } else { w.x = parseFloat(bar.style.left); w.y = parseFloat(bar.style.top); tbSave(w); } } };
      grip.addEventListener("pointermove", mv); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
    });
    Array.prototype.forEach.call(bar.querySelectorAll("[data-dock]"), function (b) { b.addEventListener("click", function () { var w = tbState(); w.float = false; w.dock = b.dataset.dock; tbSave(w); placeTools(); fitSheet(); }); });
    $("sk-tbvert").addEventListener("click", function () { var w = tbState(); w.vert = !w.vert; tbSave(w); placeTools(); });
    $("sk-tball").addEventListener("click", function () { var d = app.querySelector('details.sk-sec[data-sec="alltools"]'); if (!d) return; if (isMob()) { d.open = true; setDrawer(true); return; } if (d.open) closeWin(d); else openWin(d); });
  })();
  /* Right-click a tool on the toolbar: its style options (colour, weight, line type, text size,
     transparency) open in a small pop-out beside it. On wide screens this replaces the Style window. */
  (function () {
    var pop = document.createElement("div"); pop.className = "sk-toolpop"; pop.id = "sk-toolpop"; pop.hidden = true; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Tool options");
    pop.innerHTML = '<div class="sk-toolpop-h"><span id="sk-toolpop-t"></span><button type="button" class="sk-win-b" data-tp="x" aria-label="Close">×</button></div>';
    app.appendChild(pop); var stEl = app.querySelector(".sk-style:not(.sk-sheetopts)"), home = null, at = null;
    var close = function () { if (pop.hidden) return; pop.hidden = true; stEl.classList.remove("sk-nostyle"); if (home && stEl.parentNode === pop) home.appendChild(stEl); at = null; };
    var open = function (btn) {
      var t = btn.dataset.tool, box = btn.closest("#sk-tools2") || $("sk-tbar"); if (t !== tool[mode]) { setTool(t); btn = box.querySelector('.sk-tool[data-tool="' + t + '"]') || $("sk-tools").querySelector('.sk-tool[data-tool="' + t + '"]') || btn; } updateCtx(); /* the toolbar redraws when the tool changes */
      if (stEl.parentNode !== pop) { home = stEl.parentNode; pop.appendChild(stEl); }
      stEl.classList.toggle("sk-nostyle", /^(eraser|window|offset|trim|calib)$/.test(t)); /* nothing to colour or weigh: only the tool's own options show */
      $("sk-toolpop-t").textContent = (btn.textContent || "").trim() + (t === "select" || t === "xform" ? ": selected items" : ""); pop.hidden = false; at = btn;
      var md = $("sk-tpmode"); if (!md) { md = document.createElement("div"); md.className = "sk-tpmode"; md.id = "sk-tpmode"; pop.insertBefore(md, pop.children[1] || null); }
      md.innerHTML = t === "line" ? '<div class="sk-seg sk-seg-sm" role="group" aria-label="Line type"><button type="button" data-lm="single" aria-pressed="' + (style.lmode !== "poly") + '">Single line</button><button type="button" data-lm="poly" aria-pressed="' + (style.lmode === "poly") + '">Polyline</button></div><label class="sk-check"><input type="checkbox" data-ml' + (style.ml ? " checked" : "") + "> Show length</label>"
        : t === "curve" ? '<div class="sk-seg sk-seg-sm" role="group" aria-label="Curve type"><button type="button" data-cm="curve" aria-pressed="' + (style.cmode !== "arc") + '">Curve</button><button type="button" data-cm="arc" aria-pressed="' + (style.cmode === "arc") + '">Arc</button></div><label class="sk-check"><input type="checkbox" data-ml' + (style.ml ? " checked" : "") + "> Show length</label>"
        : t === "text" || t === "leader" ? (t === "text" ? '<label class="sk-check"><input type="checkbox" data-tborder' + (style.tborder ? " checked" : "") + "> Border round the text</label>" : "")
        : t === "contour" ? '<label class="sk-check">Next level <input type="number" data-clev step="0.1" value="' + (style.clev == null ? 100 : style.clev) + '" style="width:6em"> m</label><label class="sk-check">Step <select data-cstep>' + [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10].map(function (v) { return '<option value="' + v + '"' + ((style.cstep || 0.5) === v ? " selected" : "") + ">" + v + " m</option>"; }).join("") + "</select></label>"
        : t === "veg" ? '<label class="sk-check" title="Size of each new stamp: its canopy across for a tree, or its spread. Leave blank to drag each one out.">Canopy diameter <input type="number" data-vcan min="0" step="any" style="width:5.5em" value="' + (style.vcan || "") + '" placeholder="drag"> ' + (measured() ? "m" : "mm") + '</label><label class="sk-check" title="Trees only. Leave blank for a simple dot at the centre.">Trunk diameter <input type="number" data-vtr min="0" step="any" style="width:5em" value="' + (style.vtr || "") + '" placeholder="dot"> ' + (measured() ? "m" : "mm") + "</label>"
        : t === "fig" ? '<label class="sk-check">Figure <select data-fk>' + FIG.map(function (x) { return '<option value="' + x[0] + '"' + ((style.fig || "personel") === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></label>" + '<label class="sk-check" title="The name under each figure or vehicle. Changing this sets it for new ones and for all already on this sheet."><input type="checkbox" data-flab' + (style.flab === false ? "" : " checked") + '> Name labels</label>'
        : t === "eraser" ? '<div class="sk-seg sk-seg-sm" role="group" aria-label="Erase"><button type="button" data-em="whole" aria-pressed="' + ($("sk-erm").value !== "part") + '">Whole item</button><button type="button" data-em="part" aria-pressed="' + ($("sk-erm").value === "part") + '">Part of a line</button></div>'
        : t === "rect" ? '<div class="sk-seg sk-seg-sm" role="group" aria-label="Shape"><button type="button" data-rm="rect" aria-pressed="' + (style.rmode !== "sq") + '">Rectangle</button><button type="button" data-rm="sq" aria-pressed="' + (style.rmode === "sq") + '">Square</button></div>'
        : t === "offset" ? ofsDistHtml("data-odist")
        : t === "trim" ? trmBarHtml("data-trm")
        : t === "dim" ? '<div class="sk-seg sk-seg-sm" role="group" aria-label="Dimension type"><button type="button" data-dm="len" aria-pressed="' + (style.dmode !== "ang") + '">Length</button><button type="button" data-dm="ang" aria-pressed="' + (style.dmode === "ang") + '">Angle</button></div>' : "";
      md.hidden = !md.innerHTML; figPicker(md.querySelector("[data-fk]"));
      var r = btn.getBoundingClientRect(), bar = $("sk-tbar"), pw = pop.offsetWidth, ph = pop.offsetHeight, VW = window.innerWidth, VH = window.innerHeight, x, y;
      if (bar.classList.contains("sk-tbar-left") || bar.classList.contains("sk-tbar-vert")) { x = r.right + 6; y = r.top; }
      else if (bar.classList.contains("sk-tbar-bottom")) { x = r.left; y = r.top - ph - 6; }
      else { x = r.left; y = r.bottom + 6; if (y + ph > VH - 8 && r.top - ph - 6 >= 8) y = r.top - ph - 6; } /* no room below (the strip under the sheet): open above */
      pop.style.left = Math.max(8, Math.min(x, VW - pw - 8)) + "px"; pop.style.top = Math.max(8, Math.min(y, VH - ph - 8)) + "px";
    };
    /* the toolbar, the strip of tools under the sheet on narrow screens and tablets in portrait, and All tools:
       right-click, or press and hold on a touch screen, opens the same options (the only place for polyline, arc,
       square and so on) */
    app.addEventListener("contextmenu", function (e) { var b = e.target.closest && e.target.closest(".sk-tool[data-tool]"); if (!b || !b.closest("#sk-tbar, #sk-tools, #sk-tools2")) return; if (b.dataset.tool === "legend") { e.preventDefault(); openLeg(true); return; } if (/^(image|select|window)$/.test(b.dataset.tool)) { e.preventDefault(); return; } /* nothing to format */ e.preventDefault(); open(b); });
    pop.addEventListener("click", function (e) {
      if (e.target.closest('[data-tp="x"]')) return close();
      var lm = e.target.closest("[data-lm]"), dm = e.target.closest("[data-dm]");
      if (lm) { style.lmode = lm.dataset.lm; pop.querySelectorAll("[data-lm]").forEach(function (b) { b.setAttribute("aria-pressed", b === lm); }); status(style.lmode === "poly" ? "Polyline: click each point, then press Enter or double-click to finish." : HINTS.line); }
      var cm = e.target.closest("[data-cm]"); if (cm) { style.cmode = cm.dataset.cm === "arc" ? "arc" : ""; pop.querySelectorAll("[data-cm]").forEach(function (b) { b.setAttribute("aria-pressed", b === cm); }); status(style.cmode === "arc" ? HINTS.arc : HINTS.curve); }
      var rm = e.target.closest("[data-rm]"); if (rm) { style.rmode = rm.dataset.rm === "sq" ? "sq" : ""; pop.querySelectorAll("[data-rm]").forEach(function (b) { b.setAttribute("aria-pressed", b === rm); }); status(style.rmode === "sq" ? "Square: drag from one corner. The sides stay equal (hold Shift for any rectangle)." : HINTS.rect); }
      var em = e.target.closest("[data-em]"); if (em) { $("sk-erm").value = em.dataset.em; pop.querySelectorAll("[data-em]").forEach(function (b) { b.setAttribute("aria-pressed", b === em); }); status(em.dataset.em === "part" ? "Drag across a line to rub out just that part of it." : HINTS.eraser); }
      if (dm) { style.dmode = dm.dataset.dm; pop.querySelectorAll("[data-dm]").forEach(function (b) { b.setAttribute("aria-pressed", b === dm); }); status(style.dmode === "ang" ? "Angle: click the end of the first line, then the corner, then the end of the second line." : HINTS.dim); }
    });
    pop.addEventListener("change", function (e) { if (false) { begin(); if (e.target.checked) doc().caps = true; else delete doc().caps; commit(); renderAll(); renderProps(); status(e.target.checked ? "All text on this sheet is shown in capitals." : "Text is shown as typed."); }
      if (e.target.matches("[data-flab]")) { style.flab = e.target.checked; var figs = doc().items.filter(function (x) { return x.type === "fig" && !locked(x); }); if (figs.length) { begin(); figs.forEach(function (x) { if (style.flab) delete x.lab; else x.lab = false; }); commit(); renderProps(); } status((style.flab ? "Name labels on" : "Name labels off") + (figs.length ? " for the " + figs.length + " figure" + (figs.length > 1 ? "s" : "") + " on this sheet and new ones." : " for new figures.")); }
      if (e.target.matches("[data-vcan], [data-vtr]")) { var vv = parseFloat(e.target.value), vkey = e.target.matches("[data-vcan]") ? "vcan" : "vtr"; if (vv > 0) style[vkey] = vv; else { delete style[vkey]; e.target.value = ""; } }
      if (e.target.matches("[data-odist]")) ofsSetDist(e.target.value); if (e.target.matches("[data-ml]")) style.ml = e.target.checked; if (e.target.matches("[data-tborder]")) { style.tborder = e.target.checked; var ti = sel && byId(sel.id); if (ti && ti.type === "text" && !locked(ti)) { begin(); if (style.tborder) ti.border = true; else delete ti.border; commit(); renderProps(); } } if (e.target.matches("[data-clev]") && e.target.value !== "") style.clev = +e.target.value; if (e.target.matches("[data-cstep]")) style.cstep = +e.target.value; if (e.target.matches("[data-fk]")) { style.fig = e.target.value; status("Next figure: " + e.target.options[e.target.selectedIndex].text + ". Click to place it."); } });
    document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target) && !(at && at.contains(e.target)) && !(e.target.closest && e.target.closest(".sk-figlist"))) close(); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    window.addEventListener("resize", close);
  })();
  /* Right-click the Drawing or Xref toggle on the toolbar for its locks: the whole drawing, just text,
     just notes (leaders), or the xref. These replace the separate lock buttons. */
  (function () {
    var pop = document.createElement("div"); pop.className = "sk-toolpop sk-lockpop"; pop.id = "sk-lockpop"; pop.hidden = true; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Layer options");
    app.appendChild(pop); var at = null;
    var close = function () { pop.hidden = true; at = null; };
    var row = function (k, label, hint) { return '<label class="sk-check" title="' + hint + '"><input type="checkbox" data-lk="' + k + '"' + (doc()[k] ? " checked" : "") + "> " + label + "</label>"; };
    var open = function (lb, under) {
      pop.innerHTML = '<div class="sk-toolpop-h"><span>' + (under ? "Xref" : "Drawing") + '</span><button type="button" class="sk-win-b" data-lp="x" aria-label="Close">×</button></div><div class="sk-lockrows">' +
        (under ? row("lockUnder", "Lock the xref", "The xref image can't be picked or moved")
          : row("lockDraw", "Lock everything", "Nothing on the drawing can be picked or moved") + row("lockText", "Lock text", "Text can't be picked, moved or rubbed out") + row("lockNote", "Lock notes (leaders)", "Leader notes can't be picked, moved or rubbed out")) + "</div>";
      pop.hidden = false; at = lb;
      var r = lb.getBoundingClientRect(), bar = $("sk-tbar"), pw = pop.offsetWidth, ph = pop.offsetHeight, x, y;
      if (bar.classList.contains("sk-tbar-left") || bar.classList.contains("sk-tbar-vert")) { x = r.right + 6; y = r.top; } else if (bar.classList.contains("sk-tbar-bottom")) { x = r.left; y = r.top - ph - 6; } else { x = r.left; y = r.bottom + 6; }
      pop.style.left = Math.max(8, Math.min(x, innerWidth - pw - 8)) + "px"; pop.style.top = Math.max(8, Math.min(y, innerHeight - ph - 8)) + "px";
    };
    $("sk-tbar").addEventListener("contextmenu", function (e) { var lb = e.target.closest("label.sk-ltog"); if (!lb || isMob()) return; var under = !!lb.querySelector("#sk-show-under, #sk-lock-under"); if (!under && !lb.querySelector("#sk-show-draw, #sk-lock-draw")) return; e.preventDefault(); open(lb, under); });
    pop.addEventListener("click", function (e) { if (e.target.closest('[data-lp="x"]')) close(); });
    pop.addEventListener("change", function (e) { var k = e.target.dataset.lk; if (!k) return; doc()[k] = e.target.checked; persist(); if (k === "lockUnder") { if (sel && sel.k === "img") sel = null; } else sel = null; syncControls(); renderProps(); renderAll();
      status(e.target.checked ? (k === "lockText" ? "Text is locked." : k === "lockNote" ? "Notes are locked." : k === "lockUnder" ? "The xref is locked." : "The drawing is locked.") + " Right-click the toggle again to unlock." : "Unlocked."); });
    document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target)) close(); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  })();
  /* The Snaps list in the toolbar opens as a fixed pop-out, so the toolbar's own scrolling can't clip it. */
  (function () {
    var sm = app.querySelector(".sk-snapmenu"); if (!sm) return;
    document.addEventListener("pointerdown", function (e) { if (sm.open && !sm.contains(e.target)) sm.open = false; }, true); /* clicking anywhere else closes the Snaps list */
    $("sk-tbar").addEventListener("contextmenu", function (e) { var lb = e.target.closest("label.sk-ltog"); if (!lb || !lb.querySelector("#sk-snap") || isMob()) return; e.preventDefault(); sm.open = !sm.open; }); /* right-click the magnet for what to snap to */
    sm.addEventListener("toggle", function () {
      var dv = sm.querySelector(":scope > div"); if (!dv) return;
      if (!sm.open || !sm.closest("#sk-tbar")) { dv.style.position = dv.style.left = dv.style.top = dv.style.right = dv.style.bottom = ""; return; }
      var smr = sm.querySelector("summary"), mag = $("sk-snap") && $("sk-snap").closest("label"), r = (smr && smr.offsetParent ? smr : mag || smr).getBoundingClientRect(), bar = $("sk-tbar"), VW = window.innerWidth, VH = window.innerHeight;
      dv.style.position = "fixed"; dv.style.right = "auto"; dv.style.bottom = "auto"; var w = dv.offsetWidth || 220, h = dv.offsetHeight || 320, x, y;
      if (bar.classList.contains("sk-tbar-left")) { x = bar.getBoundingClientRect().right + 6; y = r.bottom - h; } else if (bar.classList.contains("sk-tbar-bottom")) { x = r.right - w; y = r.top - h - 4; } else { x = r.right - w; y = r.bottom + 4; }
      dv.style.left = Math.max(8, Math.min(x, VW - w - 8)) + "px"; dv.style.top = Math.max(8, Math.min(y, VH - h - 8)) + "px";
    });
  })();
  /* the site bar and tool links stay at the top; only the sketch pad's own panels scroll */
  window.addEventListener("scroll", function () { var hc = document.documentElement.classList; if ((hc.contains("sk-lock") || hc.contains("sk-mob")) && window.scrollY) window.scrollTo(0, 0); });
  function side0() { return $("sk-side") || document.createElement("div"); }
  new MutationObserver(function () { lockPage(); if (!view.hidden) setTimeout(fitSheet, 0); }).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  function fitSheet() {
    lockPage();
    var G = geo(), full = isFull(), top = full || document.documentElement.classList.contains("sk-lock") ? null : document.querySelector(".topbar"), /* rolled up while the sketch pad is open */ th = top ? top.offsetHeight : 0, wide = window.innerWidth > 1000, hh = wide ? $("sk-head").offsetHeight + $("sk-props").offsetHeight + 16 : window.innerWidth > 760 ? $("sk-head").offsetHeight : 0;
    app.style.setProperty("--sk-top", th + "px");
    var avail = window.innerHeight - th - hh - $("sk-tabs").offsetHeight - (full ? 24 : 36);
    svg.style.maxWidth = Math.max(320, avail * G.W / G.H) + "px";
    if (document.documentElement.classList.contains("sk-lock") || document.documentElement.classList.contains("sk-mob") || full) { var sh = stage.clientHeight - (isMob() ? 10 : 22); if (sh > 120) svg.style.maxWidth = Math.max(320, sh * G.W / G.H) + "px"; } /* the stage fills what's left of the column */
    flyCheck();
  }
  /* On wide screens each side section opens as a small window beside the side bar instead of dropping
     down inside it. Drag its title bar to move it; the pin keeps it open while you draw (otherwise it closes
     when you click on the sheet or open another section); × closes it. Position and pin are remembered. */
  var winZ = 40;
  /* Style starts pinned open; the rest start closed */
  function winState(name) { var w = null; try { w = JSON.parse(localStorage.getItem("cp-sketch-win2-" + name)); } catch (e) {} w = w || {}; if (w.pin == null) w.pin = name === "style"; return w; }
  function winSave(dd, patch) { var w = winState(dd.dataset.sec); for (var k in patch) w[k] = patch[k]; try { localStorage.setItem("cp-sketch-win2-" + dd.dataset.sec, JSON.stringify(w)); } catch (e) {} }
  /* the map panel's collapsible groups; open or shut is remembered */
  function unfly(d) { var b = d.querySelector(".sk-sec-body"), n = d.querySelector(".sk-sec-in"); d.classList.remove("sk-fly", "sk-attached"); if (b) { b.removeAttribute("style"); b._moved = null; } if (n) n.removeAttribute("style"); }
  function openWin(dd) {
    Array.prototype.forEach.call(document.querySelectorAll(".sk-side > details.sk-sec[open]"), function (o) { if (o !== dd && !winState(o.dataset.sec).pin) closeWin(o); });
    dd.classList.add("sk-fly"); dd.open = true; placeWin(dd); /* laid out before the browser paints, so it never shows dropping down first */
  }
  function closeWin(dd) { dd.open = false; unfly(dd); dd.querySelector(".sk-sec-body")._moved = null; }
  function placeWin(dd) {
    var b = dd.querySelector(".sk-sec-body"), n = dd.querySelector(".sk-sec-in"), h = dd.querySelector(".sk-win-h"), side = $("sk-side"), w = winState(dd.dataset.sec);
    var pin = h.querySelector('[data-win="pin"]'); pin.setAttribute("aria-pressed", !!w.pin);
    var r = side.getBoundingClientRect(), VW = window.innerWidth, VH = window.innerHeight, x = w.x, y = w.y, left = dd.dataset.sec !== "style";
    var sm = dd.dataset.sec === "alltools" && $("sk-tball") && $("sk-tball").offsetParent ? $("sk-tball") : dd.querySelector(":scope > summary"), sr = sm && sm.offsetParent ? sm.getBoundingClientRect() : null, hasBtn = !!sr && sr.width > 0 && !isMob(), att = hasBtn && !b._moved; /* opens joined to the button that opened it, in every dock and in full screen */
    if (hasBtn) { x = b._moved ? b._moved[0] : null; y = b._moved ? b._moved[1] : null; } /* a window dragged off its button stays put until it is closed, then opens on its button again */
    if (att) y = sr.top;
    if (y == null) { var tb = $("sk-tbar"), tr = tb && !tb.hidden && !/sk-tbar-(float|left|bottom)/.test(tb.className) ? tb.getBoundingClientRect() : null; var tlb = tb && !tb.hidden && tb.classList.contains("sk-tbar-left") ? tb.getBoundingClientRect() : null; y = tr ? tr.bottom + 8 : tlb ? Math.max(tlb.top, 8) : Math.max($("sk-stage").getBoundingClientRect().top, 8); } /* first time: under the toolbar */
    y = Math.max(8, Math.min(y, VH - 160));
    b.style.zIndex = ++winZ; b._placing = true;
    var hh0 = h.offsetHeight || 34;
    if (w.w && w.h) { /* a size she chose by dragging the corner */
      var W0 = Math.min(w.w, VW - 16), H0 = Math.min(w.h, VH - 16); b.style.width = W0 + "px"; b.style.height = H0 + "px"; n.style.height = Math.max(60, H0 - hh0 - 2) + "px";
    } else {
      b.style.height = ""; b.style.left = "0px"; b.style.top = "0px"; b.style.width = Math.max(320, VW - 16) + "px";
      var hh = h.offsetHeight, H = Math.max(140, VH - y - 8 - hh - 2); n.style.height = H + "px"; /* fits below where it opens, flowing into more columns if it must */
      var mx = 0, my = 0, n0 = n.getBoundingClientRect(); Array.prototype.forEach.call(n.querySelectorAll("*"), function (c) { var q = c.getBoundingClientRect(); if (q.width) { if (q.right > mx) mx = q.right; if (q.bottom > my) my = q.bottom; } });
      var cw = /^(sheet|layers|alltools)$/.test(dd.dataset.sec) ? Math.min(VW - 16, 340) : Math.min(VW - 16, 560, Math.max(300, mx - n0.left + 30)); /* the toolbar windows share one width */ /* no wider than two columns to start with: drag the corner for more */
      n.style.height = Math.min(H, Math.max(60, my - n0.top + 16)) + "px"; b.style.width = cw + "px";
    }
    if (dd.dataset.sec === "layers" && att) { /* Layers and map has the most in it: it opens as a full-height side panel beside the toolbar */
      var tbr = $("sk-tbar").getBoundingClientRect(), top0 = Math.max(8, Math.min(sr.top, tbr.top || sr.top)), PW = Math.min(VW - sr.right - 8, Math.max(380, w.w || 480));
      y = top0; b.style.width = PW + "px"; b.style.height = ""; n.style.height = Math.max(140, VH - top0 - 8 - (h.offsetHeight || 34) - 2) + "px";
    }
    var bw = b.offsetWidth, bh = b.offsetHeight;
    if (x == null) { var tbl = $("sk-tbar"), tl = tbl && !tbl.hidden && tbl.classList.contains("sk-tbar-left") ? tbl.getBoundingClientRect() : null; x = left ? (tl ? tl.left : r.right + 8) : VW - bw - 16; } /* left-hand windows open over the toolbar column, leaving the drawing clear */ /* Style opens at the right; the others at the left, beside the side bar */
    if (att) x = sr.right - 1;
    x = Math.max(8, Math.min(x, VW - bw - 8)); y = Math.max(8, Math.min(y, VH - bh - 8));
    if (att && (x !== sr.right - 1 || y > sr.top || y + bh < sr.bottom)) att = false; /* no room beside the button: float as before */
    dd.classList.toggle("sk-attached", att);
    b.style.left = x + "px"; b.style.top = y + "px";
    b._size = [b.offsetWidth, b.offsetHeight]; setTimeout(function () { b._placing = false; }, 0);
  }
  function wireWin(dd, head) {
    var body = head.parentNode;
    if (window.ResizeObserver) new ResizeObserver(function () { /* remember a size dragged by hand */
      if (body._placing || !dd.classList.contains("sk-fly") || !body._size) return;
      var W = body.offsetWidth, H = body.offsetHeight; if (Math.abs(W - body._size[0]) < 3 && Math.abs(H - body._size[1]) < 3) return;
      body._size = [W, H]; var n = body.querySelector(".sk-sec-in"); n.style.height = Math.max(60, H - head.offsetHeight - 2) + "px"; winSave(dd, { w: W, h: H });
    }).observe(body);
    body.addEventListener("pointerdown", function () { if (dd.classList.contains("sk-fly")) body.style.zIndex = ++winZ; });
    head.addEventListener("click", function (e) { var b = e.target.closest("[data-win]"); if (!b) return;
      if (b.dataset.win === "x") closeWin(dd); else { var on = !winState(dd.dataset.sec).pin; winSave(dd, { pin: on }); b.setAttribute("aria-pressed", on); } });
    head.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest("[data-win]") || !dd.classList.contains("sk-fly")) return; e.preventDefault();
      var r = body.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; head.setPointerCapture(e.pointerId); head.classList.add("sk-drag");
      var mv = function (ev) { var x = Math.max(4, Math.min(window.innerWidth - r.width - 4, ev.clientX - ox)), y = Math.max(4, Math.min(window.innerHeight - r.height - 4, ev.clientY - oy)); body.style.left = x + "px"; body.style.top = y + "px"; if (Math.abs(x - r.left) + Math.abs(y - r.top) > 3) { moved = true; dd.classList.remove("sk-attached"); } };
      var moved = false, up = function () { head.removeEventListener("pointermove", mv); head.removeEventListener("pointerup", up); head.removeEventListener("pointercancel", up); head.classList.remove("sk-drag"); if (moved) { var sm = dd.querySelector(":scope > summary"); if (sm && sm.offsetParent && !isMob()) body._moved = [parseFloat(body.style.left), parseFloat(body.style.top)]; else winSave(dd, { x: parseFloat(body.style.left), y: parseFloat(body.style.top) }); } };
      head.addEventListener("pointermove", mv); head.addEventListener("pointerup", up); head.addEventListener("pointercancel", up);
    });
  }
  function flyCheck() {
    var side = $("sk-side"); if (!side) return;
    Array.prototype.forEach.call(side.querySelectorAll(".sk-side > details.sk-sec"), function (o) {
      if (isMob()) { if (o.classList.contains("sk-fly")) unfly(o); return; }
      if (!o.open) { if (o.classList.contains("sk-fly")) unfly(o); return; }
      var z = o.querySelector(".sk-sec-body").style.zIndex; o.classList.add("sk-fly"); placeWin(o); if (z) o.querySelector(".sk-sec-body").style.zIndex = z;
    });
  }
  function measureK() { svg.style.setProperty("--skz", zv ? zv.s : 1); var w = svg.getBoundingClientRect().width; k = w ? geo().W / w : 1; syncFine(); }
  /* Zoom and pan move the sheet itself about the grey desk, like sliding a sheet of paper: the wheel (or a
     trackpad pinch) zooms about the pointer; drag with the middle button, or hold Space and drag, to slide it;
     press 0 or use Fit sheet to put it back. zv is {s, tx, ty}: a scale and a shift in screen pixels. */
  var zv = null, zvSheet = null, spaceDown = false, lastMid = null;
  /* Outlines and grips use non-scaling strokes, which still grow with the CSS zoom: zw() gives a width in screen px at any zoom. */
  function zw(n) { return Math.round(n / (zv ? zv.s : 1) * 1000) / 1000; }
  function vbStr() { var G = geo(); if (zv && zvSheet !== doc()) { zv = null; svg.style.transform = ""; } return "0 0 " + G.W + " " + G.H; }
  function svgHome() { var r = svg.getBoundingClientRect(), v = zv || { s: 1, tx: 0, ty: 0 }; return { x: r.left - v.tx, y: r.top - v.ty, w: r.width / v.s, h: r.height / v.s }; }
  function clampView(v) {
    var o = svgHome(), sr = stage.getBoundingClientRect(), m = 60;
    v.tx = Math.min(Math.max(v.tx, sr.left + m - o.x - o.w * v.s), sr.right - m - o.x);
    v.ty = Math.min(Math.max(v.ty, sr.top + m - o.y - o.h * v.s), sr.bottom - m - o.y);
    return v;
  }
  function applyView() {
    if (zv && Math.abs(zv.s - 1) < 0.01 && Math.abs(zv.tx) < 1 && Math.abs(zv.ty) < 1) zv = null;
    svg.style.transformOrigin = "0 0"; svg.style.transform = zv ? "translate(" + r1(zv.tx) + "px," + r1(zv.ty) + "px) scale(" + zv.s + ")" : "";
    measureK(); renderUI(); var fb = $("sk-fit"); if (fb) fb.disabled = !zv; /* always shown, so the bar doesn't jump about while zooming */
  }
  function zoomAt(c, f) {
    var v = zv || { s: 1, tx: 0, ty: 0 }, o = svgHome(), ns = Math.min(40, Math.max(0.3, v.s / f)), q = ns / v.s;
    zv = clampView({ s: ns, tx: c.x - o.x - (c.x - o.x - v.tx) * q, ty: c.y - o.y - (c.y - o.y - v.ty) * q }); zvSheet = doc();
    applyView(); status(zv ? "Zoom " + Math.round(zv.s * 100) + "%. Drag with the middle button, or hold Space and drag, to slide the sheet; press 0 or double-click the wheel to fit it." : "");
  }
  function panBy(dx, dy, v0) { v0 = v0 || zv || { s: 1, tx: 0, ty: 0 }; zv = clampView({ s: v0.s, tx: v0.tx + dx, ty: v0.ty + dy }); zvSheet = doc(); applyView(); }
  function fitView() { zv = null; applyView(); status(""); }
  var underKey = "";
  function renderAll() { legBox.frame = null; syncLp(); syncXrefBtn(); autoTerrain();
    var d = doc(), G = geo();
    svg.setAttribute("viewBox", vbStr()); fitSheet(); var fb0 = $("sk-fit"); if (fb0) fb0.disabled = !zv;
    stage.classList.toggle("port", d.orient === "port");
    $("sk-bg").setAttribute("width", G.W); $("sk-bg").setAttribute("height", G.H);
    measureK();
    var uk = d.under.map(function (im) { return im.id + im.src.length; }).join() + d.showUnder;
    if (uk !== underKey) { gUnder.innerHTML = d.showUnder ? underStr() : ""; underKey = uk; } else d.under.forEach(updImg);
    gUnder.style.pointerEvents = d.lockUnder ? "none" : "";
    var mk = mapKey(); if (mk !== mapKeyV) { legBox.map = null; $("sk-mapg").innerHTML = mapStr(false); mapKeyV = mk; if (d.map && legWant(d.map) && !mapPanning) updateBgsLegend(); }
    fineAt = d.grid ? gStep() : GRID; gGrid.innerHTML = d.grid ? fineGrid() + gridStr() : "";
    renderContent();
    gFrame.innerHTML = frameStr(false);
    renderWarn();
    syncControls();
  }
  function renderContent() {
    var d = doc(), c = contentStr(false);
    gDefs.innerHTML = gridDefs() + c.defs;
    gContent.innerHTML = d.showDraw ? c.s : "";
    renderUI();
  }
  function updImg(im) {
    var g = gUnder.querySelector('[data-uid="' + im.id + '"]'); if (!g) return;
    g.setAttribute("transform", "translate(" + im.x + " " + im.y + ") rotate(" + (im.rot || 0) + ")"); g.setAttribute("opacity", im.op == null ? 0.5 : im.op);
    var i = g.firstChild; i.setAttribute("x", r1(-im.w / 2)); i.setAttribute("y", r1(-im.h / 2)); i.setAttribute("width", r1(im.w)); i.setAttribute("height", r1(im.h));
  }
  function moveGrip(gx, gy, gr, tip) {
    var ga = gr * 0.62, gh = gr * 0.24;
    var arr = function (dx, dy) { var tx = gx + dx * ga, ty = gy + dy * ga, bx0 = gx + dx * (ga - gh * 1.6), by0 = gy + dy * (ga - gh * 1.6); return "M" + r1(tx) + " " + r1(ty) + "L" + r1(bx0 - dy * gh) + " " + r1(by0 - dx * gh) + "L" + r1(bx0 + dy * gh) + " " + r1(by0 + dx * gh) + "Z"; };
    return '<g data-h="gmv" class="sk-gmv"><title>' + tip + '</title><circle cx="' + r1(gx) + '" cy="' + r1(gy) + '" r="' + r1(gr) + '"/><path class="ar" d="M' + r1(gx - ga * 0.7) + " " + r1(gy) + "H" + r1(gx + ga * 0.7) + "M" + r1(gx) + " " + r1(gy - ga * 0.7) + "V" + r1(gy + ga * 0.7) + '"/><path class="hd" d="' + arr(1, 0) + arr(-1, 0) + arr(0, 1) + arr(0, -1) + '"/></g>';
  }
  /* A padlock off the top-right corner of the selection: click to lock what's selected, or unlock it. */
  function lockGrip(gx, gy, gr, on) {
    var sc = gr * 1.55 / 24, tf = "translate(" + r1(gx - 12 * sc) + " " + r1(gy - 12 * sc) + ") scale(" + (Math.round(sc * 1000) / 1000) + ")";
    return '<g data-h="glk" class="sk-gmv sk-glk' + (on ? " on" : "") + '"><title>' + (on ? "Locked. Click to unlock" : "Lock it so it can't be picked or moved by accident") + '</title><circle cx="' + r1(gx) + '" cy="' + r1(gy) + '" r="' + r1(gr) + '"/><g transform="' + tf + '"><rect class="ar" x="6" y="11" width="12" height="9" rx="1.6"/><path class="ar" d="' + (on ? "M8.5 11V8a3.5 3.5 0 0 1 7 0v3" : "M8.5 11V8a3.5 3.5 0 0 1 6.6-1.6") + '"/></g></g>';
  }
  function hnd(name, x, y, shape) {
    var r = 7 * GS * k;
    return shape === "sq" ? '<rect data-h="' + name + '" x="' + r1(x - r) + '" y="' + r1(y - r) + '" width="' + r1(2 * r) + '" height="' + r1(2 * r) + '" class="sk-h"/>' : '<circle data-h="' + name + '" cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" class="sk-h"/>';
  }
  /* Drawing checklist warnings: small orange markers, numbered like the checks in Guidance > Drawing
     checklist, where the sheet seems to miss something the checklist asks for. On screen only. */
  function warnList() {
    var d = doc(), G = geo(), I = G.inner, out = [], t = G.tbBlock, tbOff = G.tb.off;
    var at = function (id, x, y, why) { out.push({ id: id, x: x, y: y, why: why }); };
    var tbAt = function (row, col) { return tbOff ? { x: I.x + I.w - 24 - col * 30, y: I.y + I.h - 20 } : { x: t.x - 18, y: t.y + row * G.rh + G.rh / 2 }; }; /* just left of the title block row */
    var p;
    if (!tbGet("project")) { p = tbAt(0, 0); at("tb2", p.x, p.y, "No project name in the title block."); }
    if (!tbGet("title")) { p = tbAt(1, 0); at("tb3", p.x, p.y, "No title in the title block."); }
    if (!tbGet("ref")) { p = tbAt(2, 0); at("tb4", p.x, p.y, "No sketch number in the title block."); }
    if (d.dscale && d.sbar === false) at("sc1", I.x + 24, I.y + I.h - 24, "Drawn to scale but the scale bar is off.");
    if (d.map && d.map.show !== false && !d.items.some(function (it) { return it.type === "north"; })) at("sc4", I.x + I.w - 26, I.y + 24, "There's a map but no north arrow.");
    var styles = {}, hasHatch = false; d.items.forEach(function (it) { if (it.type === "hatch") hasHatch = true; if (it.type === "slope") styles[legKey({ kind: "slope", c: it.c || "#15233a" })] = 1; if (/^(line|stroke|poly|rect|circle|arrow|cloud|hatch)$/.test(it.type)) styles[legKey(it.type === "hatch" ? { kind: "hatch", pat: it.pat, c: it.c, ps: it.ps || 1, ha: it.ha || 0, bg: it.bg, bo: it.bo } : { kind: "line", c: it.c, w: it.w || 2, ls: it.ls || "solid" })] = 1; });
    var legOn = (d.legItems || []).length || mapLegOn(), lx = I.x + I.w - 26, ly = tbOff ? I.y + I.h - 50 : t.y - 26;
    if (!legOn && (hasHatch || Object.keys(styles).length > 2)) at("lg1", lx, ly, "Hatches or several line types are used but there's no legend.");
    if (legOn) { var have = {}; (d.legItems || []).forEach(function (L) { have[legKey(L)] = 1; }); var miss = Object.keys(styles).filter(function (k2) { return !have[k2]; }).length; if (miss) at("lg2", lx - 34, ly, miss + " line type" + (miss > 1 ? "s or hatches aren't" : " or hatch isn't") + " in the legend."); }
    d.items.forEach(function (it) { var tx = it.type === "text" || it.type === "leader" ? it.text || "" : ""; if (/\b(TBC|TBA|XX+)\b|\?\?/i.test(tx)) { var bx = it.type === "leader" ? it.x : it.x; at("an10", (bx || 0) - 14, (it.y || 0) - 14, "Draft text left in: \"" + tx.slice(0, 40) + "\"."); } });
    return out;
  }
  /* The warnings sit in a narrow bar down the right of the sheet area. Hovering or clicking a row
     shows its marker on the sheet, so the drawing itself stays clear. */
  /* Spelling: British English, using the SCOWL en_GB Hunspell dictionary with Typo.js (js/vendor/spell).
     Both load from this site the first time they're needed; no text leaves the browser. */
  var SPELL = { st: 0, t: null, ok: {} };
  var SP_OK = ("viewport viewports kn knm kpa mpa udl udls aod osgb bng lidar dtm dsm geotextile geogrid geocomposite benching precast insitu cl il fl gl ffl sfl tbc tba nts rev dia suds hdpe upvc pvc mdpe rc rcc gga dpc dpm csa dwg dxf pdf png svg jpeg sssi rofrs ea bgs os osm cbr spt cpt ssl mh ic ch chainage kerb kerbs kerbing gully gullies soakaway soakaways culvert culverts headwall headwalls attenuation outfall outfalls invert inverts formwork rebar blinding sulfate sulphate thk approx typ nom ctrs crs exg exist reinf conc bldg ugl rwp svp fw sw ic/mh freeboard bankfull bankside thalweg riprap gabion gabions swale swales culverted culverting desilt desilting desludging penstock penstocks hydrobrake floodwall floodwalls headloss soffit soffits geocell geocells geomembrane geomembranes geogrids geotextiles geocomposites catchpit catchpits downpipe downpipes hardstanding kerbline kerblines rodding bioretention raingarden raingardens greywater hydrograph hydrographs qbar feh refh spr bfihost urbext saar ogee wingwall wingwalls cill cills underdrain underdrains backfill backfilled backfilling subbase subgrade estuarine overtopping overtopped sheetpile sheetpiles sheetpiling dewatering wellpoint wellpoints flapvalve trashscreen trashscreens trashrack trashracks hydrostatic drawdown rewetting flowmeter piezometer piezometers aod maod").split(" ");
  function spellMine() { try { return JSON.parse(localStorage.getItem("cp-sketch-dict")) || []; } catch (e) { return []; } }
  function spellLoad() {
    if (SPELL.st) return; SPELL.st = 1; var base = "js/vendor/spell/";
    var get = function (u) { return fetch(base + u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); };
    var go = function () { Promise.all([get("en_GB.aff"), get("en_GB.dic")]).then(function (a) { setTimeout(function () { try { SPELL.t = new window.Typo("en_GB", a[0], a[1]); SPELL.st = 2; } catch (e) { SPELL.st = 3; } renderWarn(); }, 0); }).catch(function () { SPELL.st = 3; status("Couldn't load the spelling dictionary."); }); };
    if (window.Typo) { go(); return; }
    var js = document.createElement("script"); js.src = base + "typo.js"; js.onload = go; js.onerror = function () { SPELL.st = 3; status("Couldn't load the spell checker."); }; document.head.appendChild(js);
  }
  function spellOk(w) {
    if (SPELL.ok[w] != null) return SPELL.ok[w];
    var lw = w.toLowerCase().replace(/’/g, "'"), r;
    if (/\d/.test(w) || w.length < 2 || /[a-z][A-Z]/.test(w) || SP_OK.indexOf(lw) > -1 || spellMine().indexOf(lw) > -1) r = true; /* numbers, codes like kNm, and known engineering words */
    else { r = SPELL.t.check(w) || SPELL.t.check(lw) || SPELL.t.check(lw.charAt(0).toUpperCase() + lw.slice(1)); if (!r && /^[A-Z]+s?$/.test(w) && w.length <= 5) r = true; /* short capitals: abbreviations */ if (!r && /'s$/i.test(lw)) r = spellOk(w.slice(0, -2)); }
    return (SPELL.ok[w] = r);
  }
  function spellList() {
    var d = doc(), texts = [], out = [], seen = {}, G = geo(), t = G.tbBlock;
    d.items.forEach(function (it) { var s0 = [it.text, it.label].filter(function (v) { return typeof v === "string" && v; }).join(" "); if (s0) texts.push({ s: s0, id: it.id }); });
    [["project", 0], ["title", 1], ["note", 4]].forEach(function (f) { var v = f[0] === "note" ? (d.tb.note == null ? "" : d.tb.note) : tbGet(f[0]); if (v) texts.push({ s: v, x: G.tb.off ? G.inner.x + G.inner.w - 40 : t.x - 18, y: G.tb.off ? G.inner.y + G.inner.h - 20 : t.y + Math.min(f[1], 3) * G.rh + G.rh / 2 }); });
    if (!texts.length) return out;
    if (SPELL.st !== 2) { spellLoad(); return out; }
    texts.forEach(function (tx) {
      (tx.s.match(/[A-Za-z][A-Za-z'’]*[A-Za-z]|[A-Za-z]/g) || []).forEach(function (w) {
        if (seen[w.toLowerCase()] || spellOk(w) || out.length >= 15) return; seen[w.toLowerCase()] = 1;
        var x = tx.x, y = tx.y; if (tx.id) { var e = gContent.querySelector('[data-id="' + tx.id + '"] .v'); try { var bb = e.getBBox(); x = bb.x - 12; y = bb.y - 10; } catch (er) { x = 0; y = 0; } }
        out.push({ id: "sp", word: w, x: x, y: y, why: "\"" + w + "\" isn't in the dictionary." });
      });
    });
    return out;
  }
  var warnCur = [], warnShow = null;
  function wRef(w) { return w.id === "sp" ? "Sp" : window.CPDrawCheck.ref(w.id); }
  function warnTxt(w) { return w.id === "sp" ? "Spelling: " + w.why : window.CPDrawCheck.ref(w.id) + " " + window.CPDrawCheck.text(w.id) + ". " + w.why; }
  function warnStr() {
    if (warnShow == null || !warnCur[warnShow]) return "";
    var w = warnCur[warnShow], rf = wRef(w), wd = 10 + rf.length * 6.4, tt = warnTxt(w);
    return '<g class="sk-warn" data-warn="' + esc(tt) + '" transform="translate(' + r1(w.x) + " " + r1(w.y) + ')"><title>' + esc(tt) + '</title><circle r="16" fill="none" stroke="#f08a00" stroke-width="2" opacity=".6"/><rect x="' + r1(-wd / 2) + '" y="-9" width="' + r1(wd) + '" height="18" rx="9" fill="#f08a00" stroke="#fff" stroke-width="1.5"/>' + txt(0, 4, rf, "#fff", 10.5, "middle", ' font-weight="bold"') + "</g>";
  }
  function renderWarn() {
    var bar = $("sk-warnbar"), on = S.chkw !== false && !!window.CPDrawCheck;
    warnCur = (on ? warnList() : []).concat(S.spell !== false ? spellList() : []);
    if (warnShow != null && !warnCur[warnShow]) warnShow = null;
    $("sk-warng").innerHTML = warnStr();
    bar.hidden = !warnCur.length;
    if (!warnCur.length) { bar.innerHTML = ""; bar._key = ""; return; }
    var key = JSON.stringify(warnCur.map(function (w) { return w.id + w.why; })) + !!S.chkwc;
    if (bar._key === key) return; bar._key = key;
    bar.classList.toggle("sk-warnbar-min", !!S.chkwc);
    bar.innerHTML = '<button type="button" class="sk-warnbar-h" id="sk-warnmin" aria-expanded="' + !S.chkwc + '" title="' + (S.chkwc ? "Show the checklist warnings" : "Fold the checklist warnings away") + '"><span class="sk-warnpill">' + warnCur.length + "</span>" + (S.chkwc ? "" : "<span>Checks</span><span aria-hidden=\"true\">›</span>") + "</button>" +
      (S.chkwc ? "" : '<ol class="sk-warnlist">' + warnCur.map(function (w, i) { return '<li><button type="button" data-wi="' + i + '" title="' + esc(warnTxt(w)) + '"><span class="sk-warnpill' + (w.id === "sp" ? " sp" : "") + '">' + esc(wRef(w)) + "</span><span>" + esc(w.why) + "</span></button>" + (w.id === "sp" ? '<button type="button" class="sk-addw" data-addw="' + esc(w.word) + '" title="Add &quot;' + esc(w.word) + '&quot; to your dictionary (kept in this browser)">+</button>' : "") + "</li>"; }).join("") + "</ol>");
  }
  /* the topmost xref under a point on the sheet, allowing for its rotation */
  function underAt(p) { var L = doc().under; for (var i = L.length - 1; i >= 0; i--) { var im = L[i], a = -(im.rot || 0) * Math.PI / 180, dx = p.x - im.x, dy = p.y - im.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(lx) <= im.w / 2 && Math.abs(ly) <= im.h / 2) return im; } return null; }
  function renderUI() {
    var o = "", vg = "", sw = zw(1.5); /* screen px: these outlines use non-scaling strokes. vg: corner grips, drawn last so the box grips never cover them */
    if (sel && sel.k === "img") {
      var im = imgById(sel.id);
      if (im) {
        var a = (im.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cr = function (x, y) { return { x: im.x + x * ca - y * sa, y: im.y + x * sa + y * ca }; };
        var c4 = [cr(-im.w / 2, -im.h / 2), cr(im.w / 2, -im.h / 2), cr(im.w / 2, im.h / 2), cr(-im.w / 2, im.h / 2)], top = cr(0, -im.h / 2 - 34 * k), tm = cr(0, -im.h / 2);
        o += '<path d="M' + c4.map(function (p) { return r1(p.x) + " " + r1(p.y); }).join("L") + 'Z" class="sk-sel" stroke-width="' + sw + '"/>';
        if (!doc().lockUnder) o += '<line x1="' + r1(tm.x) + '" y1="' + r1(tm.y) + '" x2="' + r1(top.x) + '" y2="' + r1(top.y) + '" class="sk-sel" stroke-width="' + sw + '"/>' + hnd("irot", top.x, top.y) + hnd("isc", c4[2].x, c4[2].y, "sq");
      }
    } else if (isSet()) {
      var bx = null, gl = selList(), anyLock = gl.some(locked);
      gl.forEach(function (gi) { var e2 = gContent.querySelector('[data-id="' + gi.id + '"] .v'); if (!e2) return; try { var b2 = e2.getBBox(); if (!b2.width && !b2.height) return; if (!bx) bx = { x1: b2.x, y1: b2.y, x2: b2.x + b2.width, y2: b2.y + b2.height }; else { bx.x1 = Math.min(bx.x1, b2.x); bx.y1 = Math.min(bx.y1, b2.y); bx.x2 = Math.max(bx.x2, b2.x + b2.width); bx.y2 = Math.max(bx.y2, b2.y + b2.height); } } catch (er) {} });
      if (bx) { var pg = 8 * k; o += '<rect x="' + r1(bx.x1 - pg) + '" y="' + r1(bx.y1 - pg) + '" width="' + r1(bx.x2 - bx.x1 + 2 * pg) + '" height="' + r1(bx.y2 - bx.y1 + 2 * pg) + '" class="sk-sel' + (sel.k === "group" ? " grp" : "") + (anyLock ? " lk" : "") + '" stroke-width="' + sw + '"/>';
        if (!anyLock) { /* a grip in the middle to drag the whole selection */
          o += moveGrip((bx.x1 + bx.x2) / 2, (bx.y1 + bx.y2) / 2, 13 * GS * k, "Drag to move the selection");
        }
        if (!doc().lockDraw) { var lgr = 10 * GS * k, lgo = pg + lgr + 3 * k; o += lockGrip(bx.x2 + lgo, bx.y1 - lgo, lgr, gl.some(function (x) { return x.lock; })); }
      }
    } else if (sel) {
      var it = byId(sel.id), el = gContent.querySelector('[data-id="' + sel.id + '"] .v');
      if (it && el) {
        var bb; try { bb = el.getBBox(); } catch (e) { bb = null; }
        if (bb) { var p = 6 * k; o += '<rect x="' + r1(bb.x - p) + '" y="' + r1(bb.y - p) + '" width="' + r1(bb.width + 2 * p) + '" height="' + r1(bb.height + 2 * p) + '" class="sk-sel' + (locked(it) ? " lk" : "") + '" stroke-width="' + sw + '"/>'; }
        if (bb && !doc().lockDraw) { var lgr1 = 10 * GS * k, lgo1 = p + lgr1 + 3 * k; o += lockGrip(bb.x + bb.width + lgo1, bb.y - lgo1, lgr1, !!it.lock); }
        if (!locked(it)) {
          if (bb) { var mgr = 10 * GS * k, mgo = p + mgr + 3 * k; o += moveGrip(bb.x - mgo, bb.y - mgo, mgr, "Drag to move. Arrow keys nudge it."); } /* a move grip off the top-left corner, clear of the item's own grips */
          if (isSeg(it)) { o += hnd("p1", it.x1, it.y1) + hnd("p2", it.x2, it.y2); if (it.type === "dim") { var n = norm(it), off = it.o == null ? 30 : it.o; o += hnd("off", (it.x1 + it.x2) / 2 + n.nx * off, (it.y1 + it.y2) / 2 + n.ny * off, "sq"); } }
          if (it.type === "poly" && it.arc && it.pts.length >= 3) [0, (it.pts.length - 1) / 2 | 0, it.pts.length - 1].forEach(function (i) { o += hnd("v" + i, it.pts[i][0], it.pts[i][1]); }); /* an arc: its two ends and its middle */
          else if ((it.type === "hatch" && !it.seed) || it.type === "poly") { /* every corner has a grip (click one, then Delete, or right-click it, to remove it); the small grips halfway along each side add a corner when dragged */
            var vOn = vSel && vSel.id === it.id ? vSel.i : -1, np = it.pts.length, nseg = it.type === "poly" && it.open ? np - 1 : np, rm = 4.5 * GS * k;
            if (!it.arc && !it.curve) for (var si = 0; si < nseg; si++) { var qa0 = it.pts[si], qb0 = it.pts[(si + 1) % np]; vg += '<circle data-h="m' + si + '" cx="' + r1((qa0[0] + qb0[0]) / 2) + '" cy="' + r1((qa0[1] + qb0[1]) / 2) + '" r="' + r1(rm) + '" class="sk-h sk-hmid"><title>Drag to add a corner here</title></circle>'; }
            it.pts.forEach(function (q, i) { vg += hnd("v" + i, q[0], q[1]).replace('class="sk-h"', 'class="sk-h' + (i === vOn ? " sk-hon" : "") + '"'); });
          }
          if (it.type === "leader") { var A = anchorOf(it); o += hnd("anc", A.x, A.y); }
          if (it.type === "north") { var nr = (it.rot || 0) * Math.PI / 180, nL = 58 * (it.s || 1), hx = it.x + Math.sin(nr) * nL, hy = it.y - Math.cos(nr) * nL; o += '<line x1="' + it.x + '" y1="' + it.y + '" x2="' + r1(hx) + '" y2="' + r1(hy) + '" class="sk-sel" stroke-width="' + zw(1) + '"/>' + hnd("nrot", hx, hy); }
          if (it.type === "image" || it.type === "inset") o += hnd("isz", it.x + it.w, it.y + it.h, "sq");
          if (it.type === "leader") { var lbx = leaderBox(it); o += hnd("tw", lbx.x + lbx.w, lbx.y + lbx.h / 2, "sq"); } /* drag to set the note box width: the words wrap to it, the box keeps its top-left corner */
          if (it.type === "text") { var tbx = textBox(it); o += hnd("tw", tbx.x + tbx.w + (it.border ? 6 : 4), tbx.y + tbx.h / 2, "sq"); } /* drag to set the box width: the words wrap to it */
          if (it.type === "brk") { var zn = norm(it), zs = it.s || 1; o += hnd("zsz", (it.x1 + it.x2) / 2 - zn.dx * 4 * zs + zn.nx * 16 * zs, (it.y1 + it.y2) / 2 - zn.dy * 4 * zs + zn.ny * 16 * zs, "sq"); } /* drag the zigzag's peak to make it bigger or smaller */
          if (it.type === "section") { var sn3 = norm(it), sd3 = it.side === -1 ? -1 : 1, sa3 = 28 * (it.s || 1); o += hnd("zsz", it.x2 + sn3.nx * sd3 * sa3, it.y2 + sn3.ny * sd3 * sa3, "sq"); } /* drag the arrow tip to size the marker */
          if (it.type === "veg") { var vh = vegHandle(it); o += hnd("vr", vh.x, vh.y, "sq"); }
          if (it.type === "inset" && !it.blank) o += '<line x1="' + r1(it.x + it.w / 2) + '" y1="' + r1(it.y + it.h / 2) + '" x2="' + it.sx + '" y2="' + it.sy + '" class="sk-sel" stroke-width="' + zw(1) + '"/>' + hnd("isrc", it.sx, it.sy) + hnd("isrs", r1(it.sx + it.w / (2 * (it.k || 2))), r1(it.sy + it.h / (2 * (it.k || 2))), "sq"); /* the corner of the area it enlarges: drag to take in more or less */
        }
      }
    }
    xbox = null;
    if (sel && sel.k !== "img" && (tool[mode] === "select" || tool[mode] === "xform")) { /* Select moves, resizes and rotates: a box with corner grips and a rotate grip */
      var xl = selList(), one = !isSet() && xl.length === 1 ? xl[0] : null, boxGrips = !one || (/^(stroke|hatch|poly|cloud)$/.test(one.type) && !one.arc); /* an arc resizes from its own end and middle handles, or its radius */
      if (xl.length && !xl.some(locked) && !(one && one.type === "inset")) {
        var xb = null; xl.forEach(function (gi) { var e3 = gContent.querySelector('[data-id="' + gi.id + '"] .v'); if (!e3) return; try { var b3 = e3.getBBox(); if (!xb) xb = { x1: b3.x, y1: b3.y, x2: b3.x + b3.width, y2: b3.y + b3.height }; else { xb.x1 = Math.min(xb.x1, b3.x); xb.y1 = Math.min(xb.y1, b3.y); xb.x2 = Math.max(xb.x2, b3.x + b3.width); xb.y2 = Math.max(xb.y2, b3.y + b3.height); } } catch (er) {} });
        if (xb && xb.x2 - xb.x1 + xb.y2 - xb.y1 > 2) {
          if (one && one.xr) boxGrips = true; xbox = xb; if (!one || one.xr) { o = o.replace(/<(circle|rect) data-h="(?!xs)[^"]*"[^>]*\/>/g, ""); vg = ""; }
          if (boxGrips) { o += '<rect x="' + r1(xb.x1) + '" y="' + r1(xb.y1) + '" width="' + r1(xb.x2 - xb.x1) + '" height="' + r1(xb.y2 - xb.y1) + '" class="sk-sel" stroke-width="' + zw(1.5) + '"/>';
            [[xb.x1, xb.y1], [xb.x2, xb.y1], [xb.x2, xb.y2], [xb.x1, xb.y2]].forEach(function (q, i) { o += hnd("xs" + i, q[0], q[1], "sq"); }); }
          var rgx = (xb.x1 + xb.x2) / 2, rgy = xb.y1 - 30 * k;
          o += '<line x1="' + r1(rgx) + '" y1="' + r1(xb.y1) + '" x2="' + r1(rgx) + '" y2="' + r1(rgy) + '" class="sk-sel" stroke-width="' + zw(1) + '"/>' + hnd("xrot", rgx, rgy);
        }
      }
    }
    if (dPick) { var dpi = byId(dPick.id); ((dpi && dpi.hid) || []).forEach(function (id) { var e4 = gContent.querySelector('[data-id="' + id + '"] .v'); if (!e4) return; try { var b4 = e4.getBBox(); o += '<rect x="' + r1(b4.x - 4) + '" y="' + r1(b4.y - 4) + '" width="' + r1(b4.width + 8) + '" height="' + r1(b4.height + 8) + '" fill="rgba(200,85,61,0.08)" stroke="#c8553d" stroke-width="' + zw(1.5) + '" stroke-dasharray="' + zw(5) + ' ' + zw(4) + '" vector-effect="non-scaling-stroke"/>'; } catch (er) {} }); }
    o += vg;
    var LB = legBox.map || legBox.frame; /* the legend's width grip, on its free side */
    if (LB && legSel && tool[mode] === "select" && !doc().lockDraw) o += '<rect x="' + r1(LB.x - 4) + '" y="' + r1(LB.y - 4) + '" width="' + r1(LB.w + 8) + '" height="' + r1(LB.h + 8) + '" class="sk-sel" stroke-width="' + zw(1.5) + '"/>';
    if (LB && legSel && tool[mode] === "select" && !doc().lockDraw && !drag) o += '<g class="sk-legw"><title>Drag to make the legend wider or narrower; the entries wrap to fit. Double-click the legend to edit it.</title>' + hnd("legw", LB.right ? LB.x : LB.x + LB.w, LB.y + LB.h / 2, "sq") + "</g>";
    gUI.innerHTML = o;
  }
  var xbox = null;
  function renderLive() {
    var o = "";
    if (pend && pend.pts.length) {
      var pts = pend.pts.concat(pend.cur ? [[pend.cur.x, pend.cur.y]] : []);
      o += '<path d="' + (pend.curve ? cmr(pts, false) : "M" + pts.map(function (p) { return p[0] + " " + p[1]; }).join("L")) + '" fill="' + (pend.curve || pend.adim ? "none" : style.c) + '" fill-opacity="0.08" stroke="' + style.c + '" stroke-width="' + r1(1.5 * k) + '" stroke-dasharray="6 4"/>';
      if (pend.arc && pts.length === 3) { var lp3 = arcThrough(pts[0], pts[2], pts[1]); if (lp3) o = '<path d="M' + lp3.map(function (q) { return q[0] + " " + q[1]; }).join("L") + '" fill="none" stroke="' + style.c + '" stroke-width="' + r1(Math.max(style.w, 1.5) * k * 0.8) + '" stroke-dasharray="6 4"/>' + hnd("first", pts[1][0], pts[1][1]); }
      if (pend.adim && pts.length === 3) o += '<g opacity="0.7">' + adimStr({ pts: [pts[1], pts[0], pts[2]], w: 1.2 }, style.c) + "</g>"; /* live angle while placing the third point */
      o += hnd("first", pend.pts[0][0], pend.pts[0][1]);
    }
    if (drag && drag.temp) o += draw(drag.temp);
    if (ofs) o += ofsLive();
    if (tool[mode] === "trim") o += trmLive();
    if (tool[mode] === "calib") o += calLive();
    gLive.innerHTML = o;
  }

  /* ---------- Toolbar ---------- */
  /* Show only the style options that matter for the active tool or the selected items. */
  var CTX_TOOL = { veg: /^veg$/, line: /^(pen|line|curve|contour|arrow|rect|circle|poly|member|brk|cloud|hatch)$/, text: /^(text|leader|dim|udl|pload|moment|section|wl)$/, hatch: /^hatch$/ };
  var CTX_TYPE = { veg: /^veg$/, line: /^(stroke|line|arrow|rect|circle|poly|member|brk|cloud|hatch)$/, text: /^(text|leader|dim|udl|pload|moment|section|wl)$/, hatch: /^hatch$/ };
  function updateCtx() {
    var t = tool[mode], l = sel && sel.k !== "img" ? selList() : [], any = false;
    Array.prototype.forEach.call(app.querySelectorAll("[data-ctx]"), function (el) {
      var c = el.dataset.ctx, on = (CTX_TOOL[c].test(t) && !(c === "line" && t === "hatch" && hatchBy !== "shape")) || l.some(function (it) { return CTX_TYPE[c].test(it.type) && !(c === "line" && it.type === "hatch" && !it.outline); }); el.hidden = !on; if (on) any = true; /* a hatch's weight and line type only draw its outline, so they show only when it has one */
    });
    var hint = $("sk-ctxhint"); if (hint) hint.hidden = any;
  }
  /* Pinned tools sit at the top of the side bar; every tool is under "All tools", where the pin on each
     one adds it to or removes it from the pinned set. The set is remembered per mode. */
  var PIN_DEF = { free: ["select", "offset", "trim", "calib", "pen", "line", "rect", "text", "dim", "leader", "hatch", "eraser", "legend"], struct: ["select", "member", "pin", "roller", "pload", "udl", "dim", "text", "eraser"] };
  function pinsFor(md) { S.pins = S.pins || {}; if (!S.pinLeg) { S.pinLeg = 1; for (var k in S.pins) if (S.pins[k] && S.pins[k].indexOf("legend") < 0) S.pins[k].push("legend"); } if (!S.pinOfs) { S.pinOfs = 1; for (var k2 in S.pins) if (S.pins[k2] && k2 === "free" && S.pins[k2].indexOf("offset") < 0) S.pins[k2].push("offset"); } if (!S.pinTrim) { S.pinTrim = 1; if (S.pins.free && S.pins.free.indexOf("trim") < 0) S.pins.free.push("trim"); } if (!S.pinCal) { S.pinCal = 1; if (S.pins.free && S.pins.free.indexOf("calib") < 0) S.pins.free.splice(Math.max(S.pins.free.indexOf("trim") + 1, 1), 0, "calib"); } return S.pins[md] || PIN_DEF[md].slice(); } /* the Legend button joins toolbars set up before it existed, once */
  function togglePin(id) { var p = pinsFor(mode), i = p.indexOf(id); if (i > -1) { if (p.length > 1) p.splice(i, 1); } else p.push(id); S.pins[mode] = p; persist(); renderTools(); }
  function renderTools() {
    if (typeof PH !== "undefined" && PH) setTimeout(PH.sync, 0);
    var tb = function (t, pinUI) { var pinned = pinUI && pinsFor(mode).indexOf(t[0]) > -1; return '<button type="button" class="sk-tool' + "" + '" data-tool="' + t[0] + '" aria-pressed="' + (tool[mode] === t[0]) + '" title="' + esc(HINTS[t[0]] + (pinUI ? "" : " Right-click for its colour, width, line type, text size and transparency.")) + '">' + iconSvg(t[0]) + "<span>" + t[1] + "</span>" + (pinUI ? '<span class="sk-pin' + (pinned ? " on" : "") + '" data-pin="' + t[0] + '" role="button" tabindex="0" title="' + (pinned ? "Unpin from" : "Pin to") + ' the tools at the top" aria-label="' + (pinned ? "Unpin " : "Pin ") + t[1] + '">' + (pinned ? "★" : "☆") + "</span>" : "") + "</button>"; };
    var all = TOOLS.free.concat(TOOLS.shapes, TOOLS.kit), byT = {}; all.forEach(function (t) { byT[t[0]] = t; });
    var pins = pinsFor(mode), bar = [];
    TGRP.forEach(function (g) { var inG = g[2].filter(function (id) { return byT[id] && pins.indexOf(id) > -1; }); if (!inG.length) return; bar.push('<span class="sk-tsep" aria-hidden="true">' + g[3] + "</span>"); inG.forEach(function (id) { bar.push(tb(byT[id])); }); });
    $("sk-tools").innerHTML = bar.join(""); /* starred tools, in their groups, a thin rule between groups */
    var kitAll = KIT.every(function (k) { return pinsFor(mode).indexOf(k) > -1; });
    $("sk-tools2").innerHTML = TGRP.filter(function (g) { return g[0] !== "kit"; }).map(function (g) { return (g[1] ? '<span class="sk-tgh">' + g[1] + "</span>" : "") + g[2].filter(function (id) { return byT[id]; }).map(function (id) { return tb(byT[id], true); }).join(""); }).join("") +
      '<div class="sk-kit"><label class="sk-check sk-kith" title="Star the whole beam and frame kit onto the toolbar, or take it all off"><input type="checkbox" id="sk-kit"' + (kitAll ? " checked" : "") + '> Beam and frame kit</label><div class="sk-kitt">' + TOOLS.kit.map(function (t) { return tb(t, true); }).join("") + "</div></div>";
    $("sk-ermode").hidden = tool[mode] !== "eraser" || !isMob(); /* on a computer it's in the eraser's right-click options */
    Array.prototype.forEach.call(app.querySelectorAll("[data-mode]"), function (b) { b.setAttribute("aria-pressed", b.dataset.mode === mode); });
    Array.prototype.forEach.call(app.querySelectorAll("[data-only]"), function (el) { el.hidden = el.dataset.only !== mode; });
    stage.dataset.tool = tool[mode]; stage.style.setProperty("--sk-cur", toolCursor(tool[mode]));
    updateCtx();
    var aw = app.querySelector('details.sk-sec[data-sec="alltools"]'); if (aw && aw.open && aw.classList.contains("sk-fly")) { var z = aw.querySelector(".sk-sec-body").style.zIndex; placeWin(aw); aw.querySelector(".sk-sec-body").style.zIndex = z; }
    iconBar();
  }
  /* The toolbar shows icons only; each one's name pops up beside it on hover (or keyboard focus). */
  var TBI = (function () { var S = function (d) { return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    return { alltools: S('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
      sheet: S('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 17h7"/>'),
      layers: S('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
      "sk-img-btn": S('<path d="M4 7l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4" stroke-dasharray="2.2 2"/><path d="M15 17.5l2 2 4-4.5"/>'),
      "sk-maprefresh": S('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
      "sk-undo": S('<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2"/>'),
      "sk-redo": S('<path d="M15 7l5 5-5 5"/><path d="M20 12H9a5 5 0 0 0 0 10h2"/>'),
      "sk-clear": S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
      "sk-fit": S('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>'),
      "sk-full": S('<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>'),
      "sk-help": S('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>'),
      "sk-fullx": S('<path d="M8 3v5H3M16 3v5h5M21 16h-5v5M3 16h5v5"/>'),
      "sk-tball": S('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M17 14v6M14 17h6"/>'),
      snaps: S('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>') }; })();
  function iconBar() {
    var bar = $("sk-tbar"); if (!bar) return;
    var tip = function (el, t) { el.setAttribute("data-tip", t); if (el.title && !el.dataset.hint) el.dataset.hint = el.title; el.removeAttribute("title"); if (!el.getAttribute("aria-label") && el.tagName !== "LABEL") el.setAttribute("aria-label", t); };
    bar.querySelectorAll(".sk-tool").forEach(function (b) { if (b.closest(".sk-sec-body")) return; var sp = b.querySelector("span:not(.sk-pin)"); if (sp) tip(b, sp.textContent); });
    bar.querySelectorAll(".sk-ltog").forEach(function (l) { var sp = l.querySelector("span"); if (sp) tip(l, sp.textContent + (l.querySelector("#sk-show-draw, #sk-show-under") ? " (right-click to lock)" : "")); });
    var wrap = function (el, key) { if (!el || el.dataset.ib) return; el.dataset.ib = "1"; var t = el.textContent.replace(/[\u25BE\u25B8]/g, "").trim(); el.innerHTML = TBI[key] + '<span class="sk-tlab">' + el.innerHTML + "</span>"; tip(el, t); };
    bar.querySelectorAll(".sk-side > details.sk-sec > summary").forEach(function (sm) { var k = sm.parentNode.dataset.sec; if (TBI[k]) wrap(sm, k); });
    ["sk-undo", "sk-redo", "sk-clear", "sk-maprefresh", "sk-fit", "sk-full", "sk-help", "sk-tball"].forEach(function (id) { wrap($(id), id); });
    var xr = $("sk-img-btn"); if (xr && bar.contains(xr) && !xr.dataset.ib) { xr.dataset.ib = "1"; xr.innerHTML = TBI["sk-img-btn"] + '<span class="sk-tlab">Xref</span>'; tip(xr, "Xref: add a picture or plan, to trace over or to place on the drawing"); }
    var sn = bar.querySelector(".sk-snapmenu > summary"); if (sn) wrap(sn, "snaps");
    var tp = $("sk-tpl"); if (tp && bar.contains(tp)) tip(tp, "Insert a typical detail");
    var head = function (before, t) { if (!before || !before.parentNode || (before.previousElementSibling && before.previousElementSibling.classList.contains("sk-tsep"))) return; var h = document.createElement("span"); h.className = "sk-tsep sk-tsep-x"; h.setAttribute("aria-hidden", "true"); h.textContent = t; before.parentNode.insertBefore(h, before); };
    var side = bar.querySelector(":scope > .sk-side"); if (side) { head(side.querySelector(':scope > details.sk-sec[data-sec="alltools"]'), "Sheet"); head(side.querySelector(":scope > .sk-sideacts"), "Actions"); }
    var lay = $("sk-tblay"); if (lay && lay.firstElementChild && !lay.querySelector(".sk-tsep")) { var hl = document.createElement("span"); hl.className = "sk-tsep sk-tsep-x"; hl.setAttribute("aria-hidden", "true"); hl.textContent = "Utilities"; lay.insertBefore(hl, lay.firstElementChild); }
    var ex = $("sk-export"); if (ex) { ex.setAttribute("data-tip", "Export"); ex.removeAttribute("title"); }
  }
  setTimeout(iconBar, 0);
  (function () {
    var tipEl = null, cur = null;
    var hide = function () { if (tipEl) tipEl.hidden = true; cur = null; };
    /* a button whose window or options pop-up is open already has its label on that window, so it gets no hover label */
    var vis = function (id) { var e = document.getElementById(id); return !!(e && !e.hidden); };
    var hasWin = function (el) {
      var d = el.parentElement; if (el.tagName === "SUMMARY" && d && d.tagName === "DETAILS" && d.open) return true;
      var t = el.dataset && el.dataset.tool;
      if (t && vis("sk-toolpop") && t === tool[mode]) return true;
      if (t === "legend" && document.querySelector(".sk-legpop")) return true;
      if (el.matches("label.sk-ltog") && vis("sk-lockpop")) { var h = (document.querySelector("#sk-lockpop .sk-toolpop-h span") || {}).textContent; if (el.querySelector(h === "Xref" ? "#sk-show-under, #sk-lock-under" : "#sk-show-draw, #sk-lock-draw")) return true; }
      return false;
    };
    var show = function (el) {
      if (isMob() || !el || hasWin(el)) return hide(); var bar = $("sk-tbar"), inProps = $("sk-props") && $("sk-props").contains(el); if (!inProps && (!bar || !bar.contains(el))) return hide();
      if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "sk-tip"; tipEl.setAttribute("role", "tooltip"); }
      if (tipEl.parentNode !== popHost()) popHost().appendChild(tipEl);
      cur = el; tipEl.textContent = el.getAttribute("data-tip"); tipEl.hidden = false;
      var r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, x, y;
      if (inProps) { x = r.left + r.width / 2 - w / 2; y = r.top - h - 6; if (y < 4) y = r.bottom + 6; } /* selection bar: above the button */
      else if (bar.classList.contains("sk-tbar-left") || bar.classList.contains("sk-tbar-vert")) { x = r.right + 8; y = r.top + r.height / 2 - h / 2; if (x + w > innerWidth - 4) x = r.left - w - 8; }
      else { x = r.left + r.width / 2 - w / 2; y = bar.classList.contains("sk-tbar-bottom") ? r.top - h - 6 : r.bottom + 6; }
      tipEl.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px"; tipEl.style.top = Math.max(4, y) + "px";
    };
    var muted = null; /* the button just clicked: its label stays hidden until the pointer leaves it, so it doesn't sit over the window it opened */
    document.addEventListener("pointerover", function (e) { var el = e.target.closest && e.target.closest("#sk-tbar [data-tip], #sk-props [data-tip]"); if (el && el.closest(".sk-sec-body")) el = null; if (el !== muted) muted = null; else el = null; if (el !== cur) { if (el) show(el); else hide(); } });
    document.addEventListener("focusin", function (e) { var el = e.target.closest && e.target.closest("#sk-tbar [data-tip], #sk-props [data-tip]"); if (el && !el.closest(".sk-sec-body") && e.target.matches(":focus-visible")) show(el); else hide(); });
    document.addEventListener("pointerdown", function (e) { muted = e.target.closest && e.target.closest("#sk-tbar [data-tip], #sk-props [data-tip]"); hide(); }, true); window.addEventListener("scroll", hide, true);
  })();
  $("sk-swatches").innerHTML = COLORS.map(function (c) { return '<button type="button" class="sk-sw" data-color="' + c[0] + '" style="background:' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '"></button>'; }).join("");
  $("sk-widths").innerHTML = WIDTHS.map(function (w) { return '<button type="button" class="sk-chip" data-w="' + w[0] + '" title="' + w[1] + '" aria-label="' + w[1] + '"><i style="height:' + Math.min(w[0], 10) + 'px"></i></button>'; }).join("");
  function syncControls() {
    if (typeof PH !== "undefined" && PH) setTimeout(PH.sync, 0);
    var d = doc();
    Array.prototype.forEach.call(app.querySelectorAll("[data-color]"), function (b) { b.setAttribute("aria-pressed", b.dataset.color === style.c); });
    Array.prototype.forEach.call(app.querySelectorAll("[data-w]"), function (b) { b.setAttribute("aria-pressed", +b.dataset.w === style.w); });
    Array.prototype.forEach.call(app.querySelectorAll("[data-orient]"), function (b) { b.setAttribute("aria-pressed", b.dataset.orient === d.orient); });
    $("sk-color").value = style.c; if (document.activeElement !== $("sk-hex")) $("sk-hex").value = style.c; $("sk-ls").value = style.ls; $("sk-op").value = String(style.op || 1); $("sk-pat").value = style.pat; if ($("sk-pat")._fpPaint) $("sk-pat")._fpPaint();
    $("sk-grid").checked = d.grid; $("sk-chkw").checked = S.chkw !== false; $("sk-spell").checked = S.spell !== false; $("sk-snap").checked = d.snap; $("sk-scale").value = d.scale; $("sk-dscale").value = d.dscale || 0; $("sk-sbar-l").hidden = !d.dscale; $("sk-sbar").checked = d.sbar !== false;
    $("sk-gsq").hidden = !!d.dscale || !kitOn(); $("sk-mapshow-l").hidden = !d.map; if (d.map) { $("sk-mapshow").checked = d.map.show !== false; $("sk-mapleg").checked = !!d.map.leg; $("sk-mapbase").value = d.map.base || "osm"; $("sk-mapflow").checked = !!d.map.fl && d.map.flow !== false; $("sk-mapflow").disabled = !d.map.fl; $("sk-maplegpos").value = d.map.legpos || "br"; $("sk-maposm").checked = d.map.osm !== false; $("sk-mapcont").checked = d.map.cont !== false; $("sk-mapgrey").checked = d.map.grey !== false; if (document.activeElement !== $("sk-maprot")) $("sk-maprot").value = d.map.rot || 0; $("sk-maprot-r").value = d.map.rot || 0; $("sk-mapop").value = d.map.op || 0.55; $("sk-mapcop").value = d.map.cop || 1; $("sk-mapclab").checked = d.map.clab !== false; if (!(terrain && terrain.sheet === d)) $("sk-ivprev").hidden = true; $("sk-maphs").checked = !!d.map.hsOn; $("sk-maphsu").checked = !!d.map.hsUnder; $("sk-maphop").value = d.map.hop || 0.5; }
    renderMapExtra();
    Array.prototype.forEach.call(app.querySelectorAll("[data-ml]"), function (c) { c.checked = !!(d.map && d.map.on && d.map.on[c.dataset.ml]); });
    syncLp(); $("sk-gridinfo").textContent = d.dscale ? "grid " + fmtM(toM(GRID)) : "";
    Array.prototype.forEach.call(app.querySelectorAll("[data-snap]"), function (c) { c.checked = !!S.snaps[c.dataset.snap]; c.disabled = !d.snap; });
    $("sk-show-draw").checked = d.showDraw; $("sk-lock-draw").checked = d.lockDraw; $("sk-show-under").checked = d.showUnder; $("sk-lock-under").checked = d.lockUnder; if (typeof syncXrefBtn === "function") syncXrefBtn();
    Array.prototype.forEach.call(app.querySelectorAll("[data-paper]"), function (b) { b.setAttribute("aria-pressed", b.dataset.paper === (d.paper || "A4")); });
    $("sk-showframe").checked = d.frame !== false; $("sk-tbs").value = d.tbs || "medium"; $("sk-rev").checked = !!d.showRev; $("sk-caps").checked = !!d.caps; $("sk-addrev").hidden = !d.showRev || geo().tb.off; $("sk-delrev").hidden = $("sk-addrev").hidden || !(d.revs && d.revs.length > 1); $("sk-fs").value = style.fs; $("sk-hsc").value = style.hsc || 1; $("sk-hang").value = style.ha || 0; $("sk-hbg").value = style.hbg || ""; if ($("sk-hbg")._fpPaint) $("sk-hbg")._fpPaint(); $("sk-hbo").value = style.hbo == null ? 1 : style.hbo;
    $("sk-wm").value = d.wmc ? "*" : (d.wm || ""); $("sk-wmtext").hidden = !d.wmc; if (d.wmc && document.activeElement !== $("sk-wmtext")) $("sk-wmtext").value = d.wm || "";
    $("sk-tabs").innerHTML = S.sheets.map(function (s, i) {
      var on = i === S.cur;
      return '<span class="sk-tab' + (on ? " on" : "") + '" draggable="true" data-si="' + i + '"><button type="button" role="tab" data-sheet="' + i + '" aria-selected="' + on + '" title="' + esc(s.tb.title || "") + '">' + esc(s.tb.ref || "Sheet " + (i + 1)) + (s.tb.title ? '<small>' + esc(s.tb.title.length > 22 ? s.tb.title.slice(0, 21) + "…" : s.tb.title) + "</small>" : "") + "</button>" +
        (on && S.sheets.length > 1 ? '<button type="button" class="sk-tabx" id="sk-del" aria-label="Delete this sheet" title="Delete this sheet">×</button>' : "") + "</span>";
    }).join("") + '<button type="button" class="sk-tabadd" id="sk-new" title="New sheet">+ New sheet</button><button type="button" class="sk-tabadd" id="sk-dup" title="Copy this sheet, with everything drawn on it, its map, layers and page settings, as a new sheet next to it">Duplicate sheet</button>';
    $("sk-undo").disabled = !H().u.length; $("sk-redo").disabled = !H().r.length;
  }
  function setMode(m) { mode = m; S.mode = m; pend = null; sel = null; ofs = null; persist(); renderTools(); renderAll(); renderLive(); renderProps(); }
  function setTool(t) { if (drag && drag.click) { drag = null; gLive.innerHTML = ""; } if (fmtSrc && t !== "select") endFmt(true); if (mapMode) setMapMode(mapMode); if (!spaceDown) stage.classList.remove("sk-panning"); if (pend && (pend.adim || pend.arc)) { pend = null; renderLive(); } else if (pend && pend.poly && t !== "poly" && t !== "curve" && t !== "line") finishPoly(); else if (pend && !pend.poly && !pend.adim && t !== "hatch") finishHatch(); if (ofs) { ofs = null; renderLive(); } if (cal) { cal = null; renderLive(); } if (t !== tool[mode]) { trm = trmHov = null; trmPick = false; trmEdges = []; } tool[mode] = t; snapHit = null; showSnap(); renderTools(); if (t !== "select" && t !== "xform") sel = null; renderUI(); renderProps(); }

  /* Turning the sheet keeps everything on it, shifted so it stays centred on the new sheet. */
  function setOrient(o, paper) {
    var d = doc(), s0 = size(); begin(); if (o) d.orient = o; if (paper) d.paper = paper; var s1 = size();
    var dx = Math.round((s1[0] - s0[0]) / 2 / GRID) * GRID, dy = Math.round((s1[1] - s0[1]) / 2 / GRID) * GRID;
    d.items = d.items.map(function (it) { var n = shifted(it, dx, dy); if (n.type === "leader" && n.att) { n.ax += dx; n.ay += dy; } return n; });
    d.under.forEach(function (im) { im.x += dx; im.y += dy; });
    commit();
  }
  /* Applying a colour, weight, line type or pattern also restyles the selected item. */
  /* Copy formatting (format painter): pick up the look of one item, then click others to give them the same.
     Colour, weight, line type, opacity and text size carry across any types; the rest (bold, border, mask,
     arrowheads, hatch pattern and fill...) only between items of the same kind. */
  var fmtSrc = null, LS_RE = /^(stroke|line|member|hatch|arrow|rect|circle|poly)$/, FMT_SAME = ["bold", "border", "mask", "nobox", "ah", "fill", "pat", "ps", "ha", "bg", "bo", "outline", "oc", "s", "flab", "lab"];
  function txtFs(it) { return it.type === "text" ? it.size || 18 : it.type === "clab" || it.type === "leader" || it.type === "dim" || it.label != null ? it.fs || style.fs : null; }
  function startFmt(it) { fmtSrc = clone(it); stage.classList.add("sk-painting"); renderProps(); status("Copy formatting: click the items to restyle. Right-click or press Esc when you are done."); }
  function endFmt(quiet) { if (!fmtSrc) return; fmtSrc = null; stage.classList.remove("sk-painting"); renderProps(); if (!quiet) status("Copy formatting off."); }
  function applyFmt(it) {
    var f = fmtSrc; if (!f || !it || it === f || locked(it)) return;
    if (f.c) it.c = f.c;
    if ("w" in it && f.w != null) it.w = f.w;
    if (LS_RE.test(it.type) && LS_RE.test(f.type)) { if (f.ls) it.ls = f.ls; else delete it.ls; }
    if (f.op != null) it.op = f.op; else delete it.op;
    var fs = txtFs(f); if (fs != null && txtFs(it) != null) { if (it.type === "text") it.size = fs; else keepTL(it, function (x) { x.fs = fs; }); }
    if (it.type === f.type) FMT_SAME.forEach(function (k) { if (k in f) it[k] = clone(f[k]); else delete it[k]; });
  }
  function restyle(fn) { var l = selList().filter(function (it) { return !locked(it); }); if (!l.length) return; begin(); l.forEach(fn); commit(); }
  app.addEventListener("click", function (e) {
    var pb = e.target.closest("[data-pin]"); if (pb && app.contains(pb)) { e.stopPropagation(); togglePin(pb.dataset.pin); return; }
    var b = e.target.closest("button"); if (!b || !app.contains(b)) return;
    if (b.dataset.mode) return setMode(b.dataset.mode);
    if (b.dataset.tool === "image") { $("sk-img2").click(); return; }
    if (b.dataset.tool === "legend") { if (legDlg && legAt) closeLeg(); else openLeg(true); return; }
    if (b.dataset.tool) { setTool(b.dataset.tool); var tt = b.dataset.tool; if (tt !== "select" && tt !== "xform") status((HINTS[tt] || "") + " It stays on: right-click on the drawing to go back to Select."); return; } /* a tool stays on until you right-click on the drawing */
    if (b.dataset.color) { style.c = b.dataset.color; restyle(function (it) { it.c = style.c; }); syncControls(); return; }
    if (b.dataset.w) { style.w = +b.dataset.w; restyle(function (it) { if ("w" in it) it.w = style.w; }); syncControls(); return; }
    if (b.dataset.paper) { if ((doc().paper || "A4") !== b.dataset.paper) setOrient(null, b.dataset.paper); return; }
    if (b.dataset.orient) { if (doc().orient !== b.dataset.orient) setOrient(b.dataset.orient); return; }
  });
  $("sk-fs").addEventListener("change", function () { style.fs = +this.value; restyle(function (it) { if (it.type === "text") it.size = style.fs; else if (it.type === "clab") it.fs = style.fs; else if (it.type === "leader" || it.label != null || it.type === "dim") keepTL(it, function (x) { x.fs = style.fs; }); }); renderProps(); });
  $("sk-hbg").addEventListener("change", function () { style.hbg = this.value; restyle(function (it) { if (it.type === "hatch") { if (style.hbg) { it.bg = style.hbg; it.bo = style.hbo == null ? 1 : style.hbo; } else { delete it.bg; delete it.bo; } } }); renderProps(); });
  $("sk-hbo").addEventListener("change", function () { style.hbo = +this.value; restyle(function (it) { if (it.type === "hatch" && it.bg) it.bo = style.hbo; }); renderProps(); });
  $("sk-hang").addEventListener("change", function () { style.ha = +this.value; restyle(function (it) { if (it.type === "hatch") { if (style.ha) it.ha = style.ha; else delete it.ha; } }); renderProps(); });
  $("sk-hsc").addEventListener("change", function () { style.hsc = +this.value; restyle(function (it) { if (it.type === "hatch") it.ps = style.hsc; }); renderProps(); });
  $("sk-wm").addEventListener("change", function () { var v = this.value; $("sk-wmtext").hidden = v !== "*"; begin(); doc().wm = v === "*" ? ($("sk-wmtext").value || "COPY") : v; doc().wmc = v === "*"; commit(); if (v === "*") $("sk-wmtext").focus({ preventScroll: true }); });
  $("sk-wmtext").addEventListener("input", function () { doc().wm = this.value; persist(); renderAll(); });
  $("sk-color").addEventListener("input", function () { style.c = this.value; syncControls(); });
  $("sk-hex").addEventListener("change", function () { var v = this.value.trim().replace(/^#?/, "#"); if (/^#[0-9a-f]{3}$/i.test(v)) v = "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]; if (!/^#[0-9a-f]{6}$/i.test(v)) { this.value = style.c; status("Type a colour as six hex digits, such as #3f6fd1."); return; } v = v.toLowerCase(); this.value = v; var ci = $("sk-color"); ci.value = v; ci.dispatchEvent(new Event("change")); });
  $("sk-hex").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); this.blur(); } });
  $("sk-color").addEventListener("change", function () { style.c = this.value; restyle(function (it) { it.c = style.c; }); });
  app.addEventListener("change", function (e) { if (e.target.id !== "sk-kit") return; var p = pinsFor(mode).slice(), on = e.target.checked; KIT.forEach(function (k) { var i = p.indexOf(k); if (on && i < 0) p.push(k); if (!on && i > -1) p.splice(i, 1); }); S.pins[mode] = p; persist(); renderTools(); syncControls(); status(on ? "Beam and frame kit added to the toolbar: members, supports and loads. Lengths read from the grid square until you set a drawing scale." : "Beam and frame kit taken off the toolbar."); });
  $("sk-op").addEventListener("change", function () { style.op = +this.value; restyle(function (it) { if (style.op < 1) it.op = style.op; else delete it.op; }); });
  $("sk-ls").addEventListener("change", function () { style.ls = this.value; restyle(function (it) { if (/^(stroke|line|member|hatch|arrow|rect|circle|poly)$/.test(it.type)) it.ls = style.ls; }); });
  vegPicker($("sk-veg"));
  $("sk-veg").addEventListener("change", function () { style.veg = this.value; vegPicker(this); if (tool[mode] === "veg") return; /* while placing, it just sets the next stamp */ if (!(sel && byId(sel.id) && byId(sel.id).type === "veg")) { setTool("veg"); return; } restyle(function (it) { if (it.type === "veg") it.kind = style.veg; }); renderProps(); });
  hatPicker($("sk-pat")); fillPicker($("sk-hbg")); /* the hatch list shows a swatch of each pattern, the fill list just the colours */
  $("sk-pat").addEventListener("change", function () { style.pat = this.value; if (tool[mode] !== "hatch" && !(sel && byId(sel.id) && byId(sel.id).type === "hatch")) setTool("hatch"); restyle(function (it) { if (it.type === "hatch") it.pat = style.pat; }); renderProps(); });
  function opt(id, key, after) { $(id).addEventListener("change", function () { doc()[key] = this.type === "checkbox" ? this.checked : +this.value || doc()[key]; persist(); if (after) after(); renderAll(); }); }
  opt("sk-showframe", "frame"); 
  $("sk-caps").addEventListener("change", function () { begin(); if (this.checked) doc().caps = true; else delete doc().caps; commit(); renderAll(); renderProps(); status(this.checked ? "All text on this sheet is shown in capitals." : "Text is shown as typed."); });
  $("sk-tbs").addEventListener("change", function () { begin(); doc().tbs = this.value; commit(); });
  $("sk-rev").addEventListener("change", function () { begin(); var d = doc(); d.showRev = this.checked; if (d.showRev && !(d.revs && d.revs.length)) d.revs = [{ rev: "P01", date: today(), desc: "First issue", by: "" }]; commit(); });
  $("sk-delrev").addEventListener("click", function () { var d = doc(); if (!d.revs || d.revs.length < 2) return; begin(); var r0 = d.revs.pop(); commit(); status("Removed revision " + (r0.rev || "") + ". Undo brings it back."); });
  $("sk-addrev").addEventListener("click", function () {
    var d = doc(), last = (d.revs || []).slice(-1)[0], m = last && /^([A-Za-z]*)(\d+)$/.exec(last.rev || ""), nr = m ? m[1] + ("0" + (+m[2] + 1)).slice(-Math.max(2, m[2].length)) : "";
    begin(); d.revs = (d.revs || []).concat([{ rev: nr, date: today(), desc: "", by: last ? last.by : "" }]); commit(); setTimeout(function () { openTB("r." + (d.revs.length - 1) + ".desc"); }, 0);
  });
  $("sk-sbar").addEventListener("change", function () { begin(); doc().sbar = this.checked; commit(); });
  $("sk-chkw").addEventListener("change", function () { S.chkw = this.checked; persist(); renderAll(); });
  $("sk-spell").addEventListener("change", function () { S.spell = this.checked; persist(); renderAll(); });
  (function () {
    var bar = $("sk-warnbar"), show = function (i) { if (warnShow === i) return; warnShow = i; $("sk-warng").innerHTML = warnStr(); };
    bar.addEventListener("click", function (e) {
      if (e.target.closest("#sk-warnmin")) { S.chkwc = !S.chkwc; persist(); renderWarn(); return; }
      var aw = e.target.closest("[data-addw]"); if (aw) { var mine = spellMine(), lw = aw.dataset.addw.toLowerCase(); if (mine.indexOf(lw) < 0) mine.push(lw); try { localStorage.setItem("cp-sketch-dict", JSON.stringify(mine)); } catch (er) {} SPELL.ok = {}; show(null); renderWarn(); status("\"" + aw.dataset.addw + "\" added to your dictionary in this browser."); return; }
      var b = e.target.closest("[data-wi]"); if (!b) return; var i = +b.dataset.wi, w = warnCur[i]; show(i);
      if (w.id === "sp") { var sg = []; try { sg = SPELL.t.suggest(w.word, 4); } catch (er) {} status("Spelling: \"" + w.word + "\"" + (sg.length ? ". Did you mean " + sg.join(", ") + "?" : " isn't in the dictionary.") + " Click + to add it to your dictionary."); }
      else status("Drawing checklist " + warnTxt(w) + " See Guidance › Drawing checklist.");
    });
    bar.addEventListener("pointerover", function (e) { var b = e.target.closest("[data-wi]"); if (b) show(+b.dataset.wi); });
    bar.addEventListener("pointerleave", function () { show(null); });
    bar.addEventListener("focusin", function (e) { var b = e.target.closest("[data-wi]"); if (b) show(+b.dataset.wi); });
  })();
  $("sk-warng").addEventListener("click", function (e) { var g = e.target.closest("[data-warn]"); if (g) status("Drawing checklist " + g.dataset.warn + " See Guidance › Drawing checklist."); });
  opt("sk-grid", "grid"); opt("sk-snap", "snap", syncControls); opt("sk-scale", "scale");
  $("sk-dscale").addEventListener("change", function () { begin(); var d = doc(); d.dscale = +this.value || 0; commit(); syncControls(); renderProps(); status(d.dscale ? "Drawing at 1:" + d.dscale + " on " + (d.paper || "A4") + ". One grid square is " + fmtM(toM(GRID)) + ". Dimensions and lengths now read true." : "Not to scale."); });
  app.addEventListener("change", function (e) { var c = e.target; if (c.dataset && c.dataset.snap) { S.snaps[c.dataset.snap] = c.checked; persist(); } });
  opt("sk-show-draw", "showDraw"); opt("sk-lock-draw", "lockDraw", function () { sel = null; renderProps(); });
  opt("sk-show-under", "showUnder", function () { underKey = ""; if (sel && sel.k === "img") { sel = null; renderProps(); } });
  opt("sk-lock-under", "lockUnder", function () { if (sel && sel.k === "img") { sel = null; renderProps(); } });
  $("sk-undo").addEventListener("click", undo); $("sk-redo").addEventListener("click", redo);
  $("sk-clear").addEventListener("click", function () { if (!doc().items.length) return; begin(); doc().items = doc().items.filter(function (it) { return it.lock; }); sel = null; commit(); renderProps(); status("Cleared the drawing (locked items kept). Undo brings it back."); });

  /* ---------- Sheets ---------- */
  /* Duplicate: a full copy of the current sheet (drawing, traced images, map, layers, title block, page settings)
     goes in right after it and becomes the current sheet. It takes the next free SK- number; a reference that
     isn't SK-nn gets " copy" added. Undo histories follow their sheets; the copy starts with none. */
  function dupSheet() {
    var src = doc(), n = clone(src), refs = {}; S.sheets.forEach(function (s) { refs[(s.tb && s.tb.ref) || ""] = 1; });
    var ref = (src.tb && src.tb.ref) || "", m = /^(.*?)(\d+)$/.exec(ref), nr;
    if (m) { var k2 = S.sheets.length + 1; do { nr = "SK-" + pad(k2++); } while (refs[nr]); if (!/^SK-$/i.test(m[1])) { k2 = +m[2] + 1; do { nr = m[1] + ("000000" + k2++).slice(-m[2].length); } while (refs[nr]); } }
    else { nr = (ref || "Sheet " + (S.cur + 1)) + " copy"; var c = 2; while (refs[nr]) nr = (ref || "Sheet " + (S.cur + 1)) + " copy " + c++; }
    n.tb = n.tb || {}; n.tb.ref = nr;
    var at = S.cur + 1, up = function (o) { var o2 = {}; Object.keys(o).forEach(function (k0) { o2[+k0 >= at ? +k0 + 1 : k0] = o[k0]; }); return o2; }; hist = up(hist); lastS = up(lastS);
    S.sheets.splice(at, 0, n); S.cur = at; sel = null; pend = null; underKey = ""; persist(); renderAll(); renderProps();
    status("Sheet " + (ref || "") + " duplicated as " + nr + ". Change its number or title in the title block.");
  }
  var dragSheet = null;
  $("sk-tabs").addEventListener("dragstart", function (e) { var t = e.target.closest("[data-si]"); if (!t) return; dragSheet = +t.dataset.si; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", "sheet"); } catch (er) {} t.classList.add("dragging"); });
  $("sk-tabs").addEventListener("dragover", function (e) { if (dragSheet === null) return; var t = e.target.closest("[data-si]"); if (!t) return; e.preventDefault(); Array.prototype.forEach.call($("sk-tabs").querySelectorAll(".dropl,.dropr"), function (x) { x.classList.remove("dropl", "dropr"); }); var r = t.getBoundingClientRect(); t.classList.add(e.clientX < r.left + r.width / 2 ? "dropl" : "dropr"); });
  $("sk-tabs").addEventListener("dragend", function () { dragSheet = null; syncControls(); });
  $("sk-tabs").addEventListener("drop", function (e) {
    var t = e.target.closest("[data-si]"); if (dragSheet === null || !t) return; e.preventDefault();
    var to = +t.dataset.si, r = t.getBoundingClientRect(); if (e.clientX >= r.left + r.width / 2) to++; var from = dragSheet; dragSheet = null; if (to > from) to--;
    if (to === from) { syncControls(); return; }
    var curSheet = S.sheets[S.cur], mv = S.sheets.splice(from, 1)[0]; S.sheets.splice(to, 0, mv); S.cur = S.sheets.indexOf(curSheet); hist = {}; persist(); syncControls();
  });
  $("sk-tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (tbKey) closeTB(true);
    if (b.dataset.sheet) { S.cur = +b.dataset.sheet; sel = null; pend = null; underKey = ""; persist(); renderAll(); renderProps(); return; }
    if (b.id === "sk-new") { var n = blankSheet(S.sheets.length + 1, doc()); n.paper = doc().paper; n.frame = doc().frame; n.tbs = doc().tbs; S.sheets.push(n); S.cur = S.sheets.length - 1; sel = null; underKey = ""; persist(); renderAll(); renderProps(); status("New sheet " + doc().tb.ref + " added."); return; }
    if (b.id === "sk-dup") { dupSheet(); return; }
    if (b.id === "sk-del") {
      if (S.sheets.length < 2) return;
      if (!window.confirm("Delete sheet " + (doc().tb.ref || "") + "? This can't be undone.")) return;
      S.sheets.splice(S.cur, 1); hist = {}; S.cur = Math.max(0, S.cur - 1); sel = null; underKey = ""; persist(); renderAll(); renderProps();
    }
  });

  /* ---------- Properties bar ---------- */
  var ROT_TYPES = { support: 90, pload: 45, north: 45 };
  /* The selection bar's actions and toggles as icons, named on hover, so the bar stays short. */
  var PI = (function () {
    var S = function (d) { return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    var lock = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', anchor = '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8M5 14a7 7 0 0 0 14 0"/>';
    return {
      fmt: S('<rect x="4" y="3" width="14" height="6" rx="1.2"/><path d="M18 6h2v5h-8v3"/><rect x="10.5" y="14" width="3" height="7" rx="1"/>'),
      del: S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'), dup: S('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
      lock: S(lock), unlock: S('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>'),
      detach: S('<path d="M9 15l-2 2a3 3 0 0 1-4-4l2-2M15 9l2-2a3 3 0 0 1 4 4l-2 2M4 4l3 3M17 17l3 3M8 2v3M2 8h3M16 22v-3M22 16h-3"/>'),
      "o-front": S('<rect x="4" y="4" width="11" height="11" rx="1" fill="currentColor" fill-opacity="0.35"/><path d="M9 15v4a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-4"/>'),
      "o-fwd": S('<path d="M12 19V5M6 11l6-6 6 6"/>'), "o-bwd": S('<path d="M12 5v14M6 13l6 6 6-6"/>'),
      "o-back": S('<rect x="9" y="9" width="11" height="11" rx="1" fill="currentColor" fill-opacity="0.35"/><path d="M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4"/>'),
      rot: S('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>'), irot90: S('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>'), dir: S('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'), flip: S('<path d="M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z"/>'),
      group: S('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M2 2h20v20H2z" stroke-dasharray="2 2"/>'), ungroup: S('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
      ireset: S('<path d="M4 20h16M4 20V4"/>'), mklabel: S('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.5"/>'),
      "skp-la": S(anchor + '<path d="M18 2l3 0 0 3" stroke-width="1.4"/>'), "skp-lb": S(anchor.replace('r="2"', 'r="2"') + '<rect x="15" y="1.5" width="7" height="5" rx="0.5" stroke-width="1.3"/>'),
      "skp-a1": S(anchor), "skp-a2": S(anchor), "skp-box": S('<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M8 12h8" stroke-width="1.3"/>'), "skp-border": S('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 12h10" stroke-width="1.3"/>'),
      "skp-mask": S('<rect x="3" y="5" width="18" height="14" rx="1" fill="currentColor" fill-opacity="0.15"/><path d="M7 12h10" stroke-width="1.3"/>')
    };
  })();
  function iconProps(pe) {
    if (isMob()) return;
    Array.prototype.forEach.call(pe.querySelectorAll("button[data-act]"), function (b) { var k = b.dataset.act.replace(/^g(?=del|lock|unlock)/, ""); if (!PI[k] || b.dataset.ib) return; var t = b.textContent.trim(); b.dataset.ib = "1"; b.dataset.tip = !b.title ? t : b.title.toLowerCase().indexOf(t.toLowerCase().split(" ")[0]) > -1 ? b.title : t + ": " + b.title; b.removeAttribute("title"); b.setAttribute("aria-label", t); b.innerHTML = PI[k]; b.classList.add("sk-ibtn", "sk-pib"); if (k === "del") b.classList.add("sk-pdel"); });
    Array.prototype.forEach.call(pe.querySelectorAll("label.sk-check"), function (l) { var cb = l.querySelector('input[type="checkbox"]'); if (!cb || !PI[cb.id] || l.dataset.ib) return; var t = l.textContent.trim(); l.dataset.ib = "1"; l.dataset.tip = l.title ? (l.title.toLowerCase().indexOf(t.toLowerCase().split(" ")[0]) > -1 ? l.title : t + ": " + l.title) : t; l.removeAttribute("title"); cb.setAttribute("aria-label", t); Array.prototype.slice.call(l.childNodes).forEach(function (n) { if (n.nodeType === 3) l.removeChild(n); }); l.insertAdjacentHTML("beforeend", PI[cb.id]); l.classList.add("sk-picheck"); });
  }
  function renderProps() { updateCtx(); renderProps0(); var pe = $("sk-props"); if (ctxEl && pe.closest(".sk-ctx") && !selList().length && !(sel && sel.k === "img")) closeCtx(); iconProps(pe); if (!pe.innerHTML) pe.innerHTML = '<span class="sk-props-none">Nothing selected. Click an item to change it, or drag a box round several.</span>'; pe.hidden = false; var hn = $("sk-hint"); if (hn) { hn.textContent = HINTS[tool[mode] === "curve" && style.cmode === "arc" ? "arc" : tool[mode]] || ""; hn.title = hn.textContent; } if (window.innerWidth > 1000) fitSheet(); }
  function renderProps0() {
    var p = $("sk-props"), it = sel && sel.k === "item" ? byId(sel.id) : null, im = sel && sel.k === "img" ? imgById(sel.id) : null;
    if (im) {
      p.innerHTML = '<span class="sk-lab">Xref</span><label class="sk-check">Opacity <input type="range" id="skp-op" min="0.1" max="1" step="0.05" value="' + (im.op == null ? 0.5 : im.op) + '"></label>' +
        '<button type="button" class="sk-btn" data-act="irot90">Rotate 90°</button><button type="button" class="sk-btn" data-act="ireset">Straighten</button><button type="button" class="sk-btn danger" data-act="del">Remove image</button>' +
        '<span class="small">Drag to move, the square handle to scale, the round one to rotate. Tick "Lock xref" when it is in place.</span>';
      return;
    }
    if (isSet()) {
      var gl = selList(), lk = gl.some(locked), grp = sel.k === "group";
      p.innerHTML = '<span class="sk-lab">' + (grp ? "Group" : gl.length + " selected") + '</span><span class="small">' + (grp ? gl.length + " parts, moving together. " : "") +
        (lk ? (doc().lockDraw ? "The drawing is locked." : "Some of these are locked.") : grp ? "Click a part again to edit just that part." : "Drag any of them to move them all. Colour, weight and line type apply to all of them.") + "</span>" +
        (lk ? (doc().lockDraw ? "" : '<button type="button" class="sk-btn" data-act="gunlock">Unlock</button>') :
          (grp ? '<button type="button" class="sk-btn" data-act="ungroup">Ungroup</button>' : '<button type="button" class="sk-btn" data-act="group">Group</button>') +
          ORDER_BTNS + '<button type="button" class="sk-btn" data-act="dup" title="Duplicate (Ctrl+D)">Duplicate</button><button type="button" class="sk-btn" data-act="glock">Lock</button><button type="button" class="sk-btn danger" data-act="gdel">Delete</button>');
      return;
    }
    if (!it && !isSet() && tool[mode] === "trim") { p.innerHTML = '<span class="sk-ofsbar"><span class="sk-lab">Trim</span>' + trmBarHtml("data-trm") + "</span>"; return; }
    if (!it && !isSet() && tool[mode] === "calib") { p.innerHTML = calBar(); return; }
    if (!it && !isSet() && tool[mode] === "offset") { p.innerHTML = '<span class="sk-ofsbar"><span class="sk-lab">Offset</span>' + ofsDistHtml('id="skp-odist"') + '<span class="small">Blank: through the point you click. Then click a line or shape, and the side.</span></span>'; return; }
    if (!it) { p.innerHTML = ""; return; }
    updateCtx();
    var NAMES = { inset: "Detail or viewport", image: "Image", arrow: "Arrow", rect: "Rectangle", circle: "Circle", poly: "Polygon", curve: "Curve", fig: "Scale figure", adim: "Angle dimension", cloud: "Revision cloud", brk: "Break line", slope: "Slope marker", xhair: "Crosshair", section: "Section marker", clab: "Contour label", veg: "Vegetation", north: "North arrow", wl: "Water level", stroke: "Pen stroke", line: "Line", member: "Member", support: "Support", pload: "Point load", udl: "Distributed load", moment: "Moment", dim: "Dimension", text: "Text", leader: "Leader note", hatch: "Hatched area" };
    var h = '<span class="sk-lab">' + itemName(it) + "</span>";
    if (it.type === "poly" && it.arc) { var AF = arcOf(it); if (AF) h += '<label class="sk-check" title="Type a radius: the arc keeps its two ends and bends to suit">Radius <input type="number" id="skp-arcr" step="any" min="0" style="width:6.5em" value="' + (measured() ? r3(toM(AF.r)) : Math.round(AF.r * 10) / 10) + '"> ' + (measured() ? "m" : "units") + '</label><span class="small">' + Math.round(Math.abs(AF.sw) * 180 / Math.PI) + "°, " + (measured() ? fmtM(toM(AF.r * Math.abs(AF.sw))) + " long" : "") + "</span>"; }
    if (locked(it)) {
      h += '<span class="small">' + (doc().lockDraw ? "The drawing is locked. Right-click the Drawing toggle (the eye) to unlock it." : "Locked in place. Click the padlock to unlock it.") + "</span>";
      if (it.lock && !doc().lockDraw) h += '<button type="button" class="sk-btn" data-act="unlock">Unlock</button>';
      p.innerHTML = h; return;
    }
    if (it.type === "support") h += '<select id="skp-kind" aria-label="Support type"><option value="pin">Pinned</option><option value="roller">Roller</option><option value="fixed">Fixed</option></select>';
    if (it.type === "text" || it.type === "leader") h += '<textarea id="skp-text" rows="2" aria-label="Text" spellcheck="true" lang="en-GB">' + esc(it.text) + "</textarea>";
    if (it.type === "text") h += '<select id="skp-size" aria-label="Text size">' + [12, 14, 18, 24, 32, 44].map(function (s) { return '<option value="' + s + '"' + ((it.size || 18) === s ? " selected" : "") + ">" + s + " pt</option>"; }).join("") + '</select><label class="sk-check"><input type="checkbox" id="skp-bold"' + (it.bold ? " checked" : "") + "> Bold</label>";
    if (measured() && /^(line|member|arrow|dim|section|slope|brk)$/.test(it.type)) h += '<label class="sk-check">Length <input type="number" id="skp-len" step="0.01" min="0" style="width:6.5em" value="' + r3(toM(Math.hypot(it.x2 - it.x1, it.y2 - it.y1))) + '"> m</label>';
    if (measured() && (it.type === "rect" || it.type === "cloud")) h += '<label class="sk-check">W <input type="number" id="skp-rw" step="0.01" min="0" style="width:6em" value="' + r3(toM(Math.abs(it.x2 - it.x1))) + '"></label><label class="sk-check">H <input type="number" id="skp-rh" step="0.01" min="0" style="width:6em" value="' + r3(toM(Math.abs(it.y2 - it.y1))) + '"> m</label>';
    if (measured() && it.type === "circle") h += '<label class="sk-check">Radius <input type="number" id="skp-rad" step="0.01" min="0" style="width:6em" value="' + r3(toM(Math.hypot(it.x2 - it.x1, it.y2 - it.y1))) + '"> m</label>';
    if ((it.type === "poly" && it.lev != null) || it.type === "clab") h += '<label class="sk-check">Level <input type="number" id="skp-lev" step="0.1" value="' + it.lev + '" style="width:6em"> m</label>';
    if (it.type === "poly" && it.lev != null) h += '<button type="button" class="sk-btn" data-act="clab" title="Then click on the contour wherever you want its level shown">Add label</button>';
    if (it.type === "section" || it.type === "wl") h += '<input type="text" id="skp-label" spellcheck="true" lang="en-GB" value="' + esc(it.label || "") + '" aria-label="Label" style="width:' + (it.type === "wl" ? 11 : 4) + 'em">';
    if (it.type === "fig") h += '<select id="skp-fig" aria-label="Figure">' + FIG.map(function (x) { return '<option value="' + x[0] + '"' + ((it.kind || "person") === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><label class="sk-check"><input type="checkbox" id="skp-flab"' + (it.lab !== false ? " checked" : "") + "> Label</label>";
    if (it.type === "veg") h += '<select id="skp-veg" aria-label="Planting type">' + VEG.map(function (x) { return '<option value="' + x[0] + '"' + ((it.kind || "tree") === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><label class="sk-check">' + (/^(tree|conifer|treel)$/.test(it.kind || "tree") ? "Canopy diameter" : measured() ? "Spread" : "Size") + ' <input type="number" id="skp-vr" min="0.01" step="any" style="width:5.5em" value="' + (measured() ? r3(toM(2 * (it.r || 40))) : Math.round(2 * (it.r || 40) / 4)) + '"> ' + (measured() ? "m" : "mm") + "</label>" + (/^(tree|conifer|treel)$/.test(it.kind || "tree") ? '<label class="sk-check" title="Leave blank for a simple dot">Trunk diameter <input type="number" id="skp-vt" min="0" step="any" style="width:5em" value="' + (it.tr ? (measured() ? r3(toM(2 * it.tr)) : Math.round(2 * it.tr / 4)) : "") + '" placeholder="' + (measured() ? "m" : "mm") + '"> ' + (measured() ? "m" : "mm") + "</label>" : "");
    if (it.type === "xhair") h += '<span class="sk-seg" role="group" aria-label="Crosshair shape"><button type="button" data-xk="plus" aria-pressed="' + (it.kind !== "x") + '" title="Upright cross">+</button><button type="button" data-xk="x" aria-pressed="' + (it.kind === "x") + '" title="Diagonal cross">×</button></span>';
    if (/^(slope|north|wl|brk|section|xhair)$/.test(it.type)) { var sv = [0.5, 0.75, 1, 1.5, 2, 3], scur = it.s || 1; if (sv.indexOf(scur) < 0) sv = sv.concat([scur]).sort(function (a, b) { return a - b; }); h += '<label class="sk-check" title="' + (it.type === "brk" ? "Size of the zigzag. You can also drag its square grip." : it.type === "section" ? "Size of the arrows and end bars. You can also drag the square grip on the arrow tip." : "Size") + '">' + (it.type === "brk" ? "Zigzag" : "Size") + ' <select id="skp-s">' + sv.map(function (v) { return '<option value="' + v + '"' + (scur === v ? " selected" : "") + ">×" + v + "</option>"; }).join("") + "</select></label>"; }
    if (it.type === "section" || it.type === "slope") h += '<button type="button" class="sk-btn" data-act="flip">Flip side</button>';
    if (it.type === "leader" || it.type === "arrow") h += '<label class="sk-check">Arrowhead <select id="skp-ah">' + (it.type === "leader" ? [[0, "None"], [-1, "Dot"], [7, "Small"], [11, "Medium"], [16, "Large"]] : [[8, "Small"], [11, "Medium"], [16, "Large"], [22, "Extra large"]]).map(function (x) { var cur = it.ah == null ? (it.type === "leader" ? 11 : 11) : it.ah; return '<option value="' + x[0] + '"' + (cur === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></label>";
    if (it.type === "line" || (it.type === "poly" && it.open)) h += '<label class="sk-check"><input type="checkbox" id="skp-ml"' + (it.ml ? " checked" : "") + "> Show length</label>";
    if (it.type === "leader") h += '<label class="sk-check" title="Lock the arrow point onto the feature it points at, so it follows when that moves"><input type="checkbox" id="skp-la"' + (it.att ? " checked" : "") + '> Anchor arrow end</label><label class="sk-check" title="Lock the note box to the feature too, so it keeps its place beside it when that moves"><input type="checkbox" id="skp-lb"' + (it.ba ? " checked" : "") + "> Anchor note box</label>";
    if (it.type === "arrow") h += '<label class="sk-check" title="Lock the tail end onto the feature it sits on, so it follows when that moves"><input type="checkbox" id="skp-a1"' + (it.a1 ? " checked" : "") + '> Anchor tail</label><label class="sk-check" title="Lock the arrowhead end onto the feature it points at, so it follows when that moves"><input type="checkbox" id="skp-a2"' + (it.a2 ? " checked" : "") + "> Anchor head</label>";
    if (it.type === "pload" || it.type === "udl" || it.type === "moment" || it.type === "dim") h += '<input type="text" id="skp-label" spellcheck="true" lang="en-GB" value="' + esc(it.label || "") + '" placeholder="' + (it.type === "dim" ? esc(dimAuto(it)) : "Value") + '" aria-label="Label" style="width:9em">';
    if (it.type === "north") h += '<label class="sk-check">Angle <input type="number" id="skp-nrot" min="0" max="360" step="any" style="width:4.5em" value="' + (it.rot || 0) + '">°</label>' + (doc().map ? '<label class="sk-check" title="Turn with the map when it is rotated"><input type="checkbox" id="skp-nfol"' + (it.rotSet ? "" : " checked") + "> Follow the map</label>" : "");
    if (rotKind(it) === "abs") h += '<label class="sk-check" title="Its angle, clockwise. Or drag the round grip above it; hold Shift for 15° steps.">Angle <input type="number" id="skp-xr" step="any" style="width:4.5em" value="' + curRot(it) + '">°</label>';
    else if (rotKind(it) === "by") h += '<label class="sk-check" title="Type an angle and press Enter to turn it about its middle, clockwise. Or drag the round grip above it; hold Shift for 15° steps.">Rotate by <input type="number" id="skp-xrby" step="any" style="width:4.5em" placeholder="0">°</label>';
    if (ROT_TYPES[it.type]) h += '<button type="button" class="sk-btn" data-act="rot">Rotate' + (it.type === "north" ? " 45°" : "") + "</button>";
    if (it.type === "udl" || it.type === "dim") h += '<button type="button" class="sk-btn" data-act="flip">Flip side</button>';
    if (it.type === "moment") h += '<button type="button" class="sk-btn" data-act="dir">Reverse</button>';
    if (it.type === "hatch") h += '<select id="skp-pat" aria-label="Hatch pattern">' + PATS.map(function (x) { return '<option value="' + x[0] + '"' + (it.pat === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><label class="sk-check"><input type="checkbox" id="skp-outline"' + (it.outline ? " checked" : "") + "> Outline</label>" +
      '<label class="sk-check">Scale <select id="skp-hsc">' + [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map(function (v) { return '<option value="' + v + '"' + ((it.ps || 1) === v ? " selected" : "") + ">×" + v + "</option>"; }).join("") + "</select></label>" +
      '<label class="sk-check">Fill <select id="skp-hbg">' + hfillOpts(it.bg) + '</select></label><select id="skp-hbo" aria-label="Fill strength">' + hopOpts(it.bo) + "</select>" +
      '<label class="sk-check">Angle <select id="skp-ha">' + [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map(function (v) { return '<option value="' + v + '"' + ((it.ha || 0) === v ? " selected" : "") + ">" + v + "°</option>"; }).join("") + "</select></label>";
    if (it.type === "leader") h += '<label class="sk-check"><input type="checkbox" id="skp-box"' + (it.nobox ? "" : " checked") + "> Box</label>";
    if (it.type === "leader" && it.att) h += '<button type="button" class="sk-btn" data-act="detach">Detach arrow</button>';
    if ((it.type === "text" || it.type === "leader") && it.tw) h += '<button type="button" class="sk-btn" data-twauto title="Let the box fit the longest line again">Auto width</button>';
    if (it.type === "text") h += '<label class="sk-check"><input type="checkbox" id="skp-border"' + (it.border ? " checked" : "") + "> Border</label>";
    if (it.type === "text" || it.type === "dim" || (it.type === "leader" && it.nobox)) h += '<label class="sk-check"><input type="checkbox" id="skp-mask"' + (it.mask !== false ? " checked" : "") + "> Mask behind</label>";
    if (it.type === "dim") h += '<label class="sk-check">Units <select id="skp-unit"><option value="">Auto</option><option value="m"' + (it.unit === "m" ? " selected" : "") + '>m</option><option value="mm"' + (it.unit === "mm" ? " selected" : "") + ">mm</option></select></label>";
    if (it.type === "rect") h += '<label class="sk-check"><input type="checkbox" id="skp-rfill"' + (it.fill ? " checked" : "") + "> White fill</label>";
    if (it.type === "inset" && it.blank) {
      h += '<label class="sk-check">Title <input type="text" id="skp-ilabel" spellcheck="true" lang="en-GB" size="12" value="' + esc(it.label || "") + '"></label><label class="sk-check">Scale <select id="skp-iN">' + SCALES.map(function (n) { return '<option value="' + n + '"' + (n === it.N ? " selected" : "") + ">" + nS(n) + "</option>"; }).join("") + "</select></label>" +
        '<label class="sk-check"><input type="checkbox" id="skp-isbar"' + (it.sbar === false ? "" : " checked") + "> Scale bar</label>";
    }
    if (it.type === "inset" && !it.blank) {
      var N0 = doc().dscale, ks = N0 ? SCALES.filter(function (n) { return n < N0; }).map(function (n) { return [N0 / n, nS(n)]; }) : [1.5, 2, 3, 4, 5, 10].map(function (v) { return [v, "×" + v]; });
      if (!ks.some(function (q) { return Math.abs(q[0] - it.k) < 1e-6; })) ks.push([it.k, insetScale(it)]);
      h += '<label class="sk-check">Detail <input type="text" id="skp-ilabel" spellcheck="true" lang="en-GB" size="4" value="' + esc(it.label || "") + '"></label><label class="sk-check">Scale <select id="skp-ik">' + ks.map(function (q) { return '<option value="' + q[0] + '"' + (Math.abs(q[0] - it.k) < 1e-6 ? " selected" : "") + ">" + q[1] + "</option>"; }).join("") + "</select></label>" +
        '<label class="sk-check"><input type="checkbox" id="skp-isrc"' + (it.nosrc ? "" : " checked") + '> Mark the area on the drawing</label><label class="sk-check"><input type="checkbox" id="skp-imap"' + (it.map === false ? "" : " checked") + "> Show map</label>" + (N0 ? '<label class="sk-check"><input type="checkbox" id="skp-isbar"' + (it.sbar === false ? "" : " checked") + "> Scale bar</label>" : "");
      var nh = (it.hid || []).filter(byId).length, hk = it.hk || {};
      h += '<span class="sk-lab">Freeze in this detail</span>' + [["text", "Text and notes"], ["dims", "Dimensions"], ["hatch", "Hatches"]].map(function (q) { return '<label class="sk-check"><input type="checkbox" data-dhk="' + q[0] + '"' + (hk[q[0]] ? " checked" : "") + "> " + q[1] + "</label>"; }).join("") +
        '<button type="button" class="sk-btn sk-icbtn" data-dhide="pick" aria-pressed="' + (dPick && dPick.id === it.id) + '" title="Freeze: then click items on the drawing to hide them in this detail only. Click a frozen item again to thaw it">' + SNOW + "<span>" + (dPick && dPick.id === it.id ? "Done freezing" : "Freeze") + "</span></button>" +
        (nh ? '<span class="small">' + nh + " item" + (nh > 1 ? "s" : "") + ' frozen</span><button type="button" class="sk-btn" data-dhide="clear" title="Show every frozen item in this detail again">Thaw all</button>' : "");
    }
    if (it.type === "image") h += '<label class="sk-check"><input type="checkbox" id="skp-border"' + (it.border ? " checked" : "") + "> Border</label>";
    if (measured() && /^(rect|circle|poly|cloud|hatch)$/.test(it.type) && !it.open) { var A0 = areaOf(it), cA = centroidOf(it), NA = scaleAt(cA.x, cA.y); h += '<span class="small sk-area">Area ' + fmtArea(A0, NA) + ", perimeter " + fmtM(toM(perimOf(it), NA)) + "</span>" + (byId(it.alab) ? '<button type="button" class="sk-btn" data-act="mklabel" title="Write the current area into its label again">Update area label</button><button type="button" class="sk-btn" data-act="rmlabel">Remove area label</button>' : '<button type="button" class="sk-btn" data-act="mklabel">Label area</button>'); } /* the shape stays selected, so these stay to hand */
    h += '<button type="button" class="sk-btn" data-act="fmt" aria-pressed="' + (fmtSrc ? "true" : "false") + '" title="Copy formatting: then click other items to give them this colour, weight, line type and text style. Right-click or Esc to stop">Copy formatting</button>';
    h += ORDER_BTNS + '<button type="button" class="sk-btn" data-act="dup" title="Duplicate (Ctrl+D)">Duplicate</button><button type="button" class="sk-btn" data-act="lock" title="Lock it so it cannot be picked or moved by accident. Right-click it to unlock">Lock</button><button type="button" class="sk-btn danger" data-act="del">Delete</button>';
    p.innerHTML = h;
    if ($("skp-kind")) $("skp-kind").value = it.kind;
  }
  /* A leader's note box grows to the right and down when its text changes, rather than from its centre. */
  function keepTL(it, fn) { if (it.type !== "leader") return fn(it); var b0 = leaderBox(it); fn(it); var b1 = leaderBox(it); it.bx = r1(it.bx + (b1.w - b0.w) / 2); it.by = r1(it.by + (b1.h - b0.h) / 2); }
  /* Drawing order: later items draw on top. Pick-point hatches can be moved too. */
  function orderSel(how) {
    var l = selList().filter(function (it) { return !locked(it); }); if (!l.length) return;
    var a = doc().items, ids = {}; l.forEach(function (x) { ids[x.id] = 1; }); begin();
    if (how === "front" || how === "back") { var pick = a.filter(function (x) { return ids[x.id]; }), rest = a.filter(function (x) { return !ids[x.id]; }); doc().items = how === "front" ? rest.concat(pick) : pick.concat(rest); }
    else if (how === "fwd") { for (var i = a.length - 2; i >= 0; i--) if (ids[a[i].id] && !ids[a[i + 1].id]) { var t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
    else { for (var j = 1; j < a.length; j++) if (ids[a[j].id] && !ids[a[j - 1].id]) { var t2 = a[j]; a[j] = a[j - 1]; a[j - 1] = t2; } }
    commit(); status({ front: "Brought to the front.", back: "Sent to the back.", fwd: "Brought forward.", bwd: "Sent backward." }[how]);
  }
  var ORDER_BTNS = '<span class="sk-order" role="group" aria-label="Order"><button type="button" class="sk-btn" data-act="o-front" title="Bring to front (Ctrl+Shift+])">To front</button><button type="button" class="sk-btn" data-act="o-fwd" title="Bring forward (Ctrl+])">Forward</button><button type="button" class="sk-btn" data-act="o-bwd" title="Send backward (Ctrl+[)">Backward</button><button type="button" class="sk-btn" data-act="o-back" title="Send to back (Ctrl+Shift+[)">To back</button></span>';
  function liveEdit(id, fn) {
    var el = $(id); if (!el) return;
    el.addEventListener("focus", begin);
    el.addEventListener("input", function () { var it = sel && byId(sel.id); if (!it) return; keepTL(it, function (x) { fn(x, el); }); renderContent(); });
    el.addEventListener("change", function () { var it = sel && byId(sel.id); if (!it) return; keepTL(it, function (x) { fn(x, el); }); commit(); });
    el.addEventListener("blur", function () { if (before !== null) commit(); });
  }
  var propsEl = $("sk-props");
  app.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-trm]"); if (b) trmCmd(b.dataset.trm); }); /* Trim's options, in the bar or the tool's pop-out */
  propsEl.addEventListener("change", function (e) { if (e.target.id === "skp-odist") ofsSetDist(e.target.value); });
  propsEl.addEventListener("input", function (e) { if (cal && e.target.id === "skp-callen") cal.len = e.target.value; });
  propsEl.addEventListener("change", function (e) { if (cal && e.target.id === "skp-calto") cal.to = e.target.value; });
  propsEl.addEventListener("keydown", function (e) { if (e.target.id !== "skp-callen") return; if (e.key === "Enter") { e.preventDefault(); calApply(); } else if (e.key === "Escape") { e.preventDefault(); cal = null; renderLive(); renderProps(); status(calHint()); } });
  propsEl.addEventListener("click", function (e) { var b = e.target.closest("[data-cal]"); if (!b) return; if (b.dataset.cal === "go") calApply(); else { cal = null; renderLive(); renderProps(); status(calHint()); } });
  propsEl.addEventListener("keydown", function (e) { if (e.target.id === "skp-odist" && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); if (e.key === "Escape") e.target.value = style.odist || ""; e.target.blur(); ofsSetDist(e.target.value); } });
  new MutationObserver(function () {
    liveEdit("skp-text", function (it, el) { it.text = el.value; });
    liveEdit("skp-label", function (it, el) { it.label = el.value; });
    liveEdit("skp-arcr", function (it, el) { var v = parseFloat(el.value); if (v > 0 && it.arc) arcSetR(it, measured() ? fromM(v) : v); });
    liveEdit("skp-lev", function (it, el) { if (el.value !== "" && isFinite(+el.value)) it.lev = +el.value; });
    liveEdit("skp-size", function (it, el) { it.size = +el.value; });
    liveEdit("skp-s", function (it, el) { it.s = +el.value; });
    liveEdit("skp-ml", function (it, el) { if (el.checked) it.ml = true; else delete it.ml; if (el.checked && !measured()) status("Set a drawing scale in Page settings to show lengths."); });
    liveEdit("skp-vt", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) { delete it.tr; return; } it.tr = r1(measured() ? fromM(v) / 2 : v * 4 / 2); });
    liveEdit("skp-vr", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) return; it.r = r1(measured() ? fromM(v) / 2 : v * 4 / 2); });
    var fsel = $("skp-fig"); if (fsel) figPicker(fsel); if (fsel) fsel.addEventListener("change", function () { var it = byId(sel.id); if (!it) return; begin(); it.kind = this.value; style.fig = this.value; commit(); renderProps(); });
    liveEdit("skp-flab", function (it, el) { it.lab = el.checked; });
    var vsel = $("skp-veg"); if (vsel) vegPicker(vsel); if (vsel) vsel.addEventListener("change", function () { var it = byId(sel.id); if (!it) return; begin(); it.kind = this.value; style.veg = this.value; commit(); renderProps(); });
    liveEdit("skp-mask", function (it, el) { it.mask = el.checked; });
    liveEdit("skp-border", function (it, el) { if (it.type !== "text") return; if (el.checked) it.border = true; else delete it.border; style.tborder = el.checked; });
    liveEdit("skp-unit", function (it, el) { it.unit = el.value || undefined; });
    liveEdit("skp-border", function (it, el) { it.border = el.checked; });
    liveEdit("skp-xr", function (it, el) { var v = parseFloat(el.value); if (isFinite(v)) turnInPlace(it, v - curRot(it)); });
    (function (el) { if (!el) return; var go = function () { var v = parseFloat(el.value), it = sel && byId(sel.id); if (!it || !isFinite(v) || !v) return; begin(); turnInPlace(it, v); el.value = ""; commit(); status("Rotated " + v + "°"); }; el.addEventListener("change", go); el.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } }); })($("skp-xrby"));
    liveEdit("skp-nrot", function (it, el) { var v = parseFloat(el.value); if (isFinite(v)) { it.rot = Math.round(((v % 360) + 360) % 360 * 10) / 10; it.rotSet = true; } });
    liveEdit("skp-nfol", function (it, el) { if (el.checked) { delete it.rotSet; it.rot = doc().map && doc().map.rot ? (doc().map.rot + 360) % 360 : 0; } else it.rotSet = true; });
    liveEdit("skp-rfill", function (it, el) { it.fill = el.checked; });
    liveEdit("skp-ilabel", function (it, el) { it.label = el.value; });
    liveEdit("skp-ik", function (it, el) { it.k = +el.value; });
    liveEdit("skp-iN", function (it, el) { it.N = +el.value; });
    liveEdit("skp-isbar", function (it, el) { it.sbar = el.checked; });
    liveEdit("skp-isrc", function (it, el) { it.nosrc = !el.checked; });
    liveEdit("skp-imap", function (it, el) { it.map = el.checked; });
    liveEdit("skp-len", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) return; var n = norm(it), L = fromM(v); it.x2 = r1(it.x1 + n.dx * L); it.y2 = r1(it.y1 + n.dy * L); });
    liveEdit("skp-rw", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) return; it.x2 = r1(it.x1 + (it.x2 >= it.x1 ? 1 : -1) * fromM(v)); });
    liveEdit("skp-rh", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) return; it.y2 = r1(it.y1 + (it.y2 >= it.y1 ? 1 : -1) * fromM(v)); });
    liveEdit("skp-rad", function (it, el) { var v = parseFloat(el.value); if (!(v > 0)) return; var n = norm(it), L = fromM(v); it.x2 = r1(it.x1 + n.dx * L); it.y2 = r1(it.y1 + n.dy * L); });
    liveEdit("skp-ah", function (it, el) { it.ah = +el.value; });
    [["la", "att", "arrow end", "ax", "ay"], ["lb", "ba", "note box", "bx", "by"]].forEach(function (L) { var cb = $("skp-" + L[0]); if (!cb) return; cb.addEventListener("change", function () {
      var it = sel && byId(sel.id); if (!it) return; var pt = L[1] === "att" ? anchorOf(it) : { x: it.bx, y: it.by };
      if (cb.checked) { var tg = L[1] === "att" ? itemAtPt(pt, it.id) : (it.att && byId(it.att.id)) || itemAtPt(pt, it.id), at = makeAttach(tg, pt, L[1] === "ba"); if (!at) { cb.checked = false; status(L[1] === "att" ? "There's nothing under the leader's arrow to anchor to. Drag its point onto a line, shape or symbol first." : "Anchor the arrow end first, or put the box on a feature: the box follows whatever the arrow points at."); return; } begin(); it[L[1]] = at; commit(); status("Leader " + L[2] + " anchored: it follows that feature when you move it."); }
      else { begin(); it[L[1]] = null; commit(); status("Leader " + L[2] + " no longer anchored."); }
    }); });
    ["1", "2"].forEach(function (k) { var cb = $("skp-a" + k); if (!cb) return; cb.addEventListener("change", function () {
      var it = sel && byId(sel.id); if (!it) return; var end = k === "1" ? "tail" : "head", pt = { x: it["x" + k], y: it["y" + k] };
      if (cb.checked) { var tg = itemAtPt(pt, it.id), at = makeAttach(tg, pt, true); if (!at) { cb.checked = false; status("There's nothing under the arrow's " + end + " to anchor to. Drag that end onto a line, shape or symbol first."); return; } begin(); it["a" + k] = at; commit(); status("Arrow " + end + " anchored: it follows that feature when you move it."); }
      else { begin(); it["a" + k] = null; commit(); status("Arrow " + end + " no longer anchored."); }
    }); });

    liveEdit("skp-hsc", function (it, el) { it.ps = +el.value; });
    liveEdit("skp-hbg", function (it, el) { if (el.value) { it.bg = el.value; if (it.bo == null) it.bo = 1; } else { delete it.bg; delete it.bo; } });
    liveEdit("skp-hbo", function (it, el) { it.bo = +el.value; if (!it.bg) it.bg = it.c || "#15233a"; });
    liveEdit("skp-ha", function (it, el) { if (+el.value) it.ha = +el.value; else delete it.ha; });
    liveEdit("skp-bold", function (it, el) { it.bold = el.checked; });
    liveEdit("skp-kind", function (it, el) { it.kind = el.value; });
    hatPicker($("skp-pat")); fillPicker($("skp-hbg"));
    liveEdit("skp-pat", function (it, el) { it.pat = el.value; });
    liveEdit("skp-outline", function (it, el) { it.outline = el.checked; setTimeout(updateCtx, 0); });
    liveEdit("skp-box", function (it, el) { it.nobox = !el.checked; });
    var op = $("skp-op");
    if (op) { op.addEventListener("pointerdown", begin); op.addEventListener("focus", begin); op.addEventListener("input", function () { var im = imgById(sel.id); im.op = +op.value; updImg(im); }); op.addEventListener("change", commit); }
  }).observe(propsEl, { childList: true });
  propsEl.addEventListener("change", function (e) { var t0 = e.target; if (!t0.dataset || !t0.dataset.dhk || !sel) return; var di = byId(sel.id); if (!di || di.type !== "inset") return; begin(); di.hk = di.hk || {}; if (t0.checked) di.hk[t0.dataset.dhk] = 1; else delete di.hk[t0.dataset.dhk]; commit(); renderAll(); });
  /* Freezing items in a detail (as in CAD viewports): each click on the drawing toggles one item in or out of the detail. */
  var dPick = null, SNOW = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.4l3.4-1-1-3.4M20.4 13.6l-3.4 1 1 3.4M3.6 13.6l3.4 1-1 3.4M20.4 10.4l-3.4-1 1-3.4"/></svg>';
  function startDPick(di) { dPick = { id: di.id }; renderProps(); renderUI(); status("Freeze: click items on the drawing to hide them in detail " + (di.label || "") + ". Click a frozen one again to thaw it. Esc or Done freezing to finish."); }
  function endDPick() { if (!dPick) return; var di = byId(dPick.id); dPick = null; renderUI(); renderProps(); if (di) status((di.hid || []).length ? (di.hid.length + " item" + (di.hid.length > 1 ? "s" : "") + " frozen in detail " + (di.label || "") + ".") : ""); }
  svg.addEventListener("pointerdown", function (e) {
    if (!dPick || e.button !== 0) return; var di = byId(dPick.id); if (!di) { dPick = null; return; }
    if (e.target.closest && e.target.closest("[data-h]")) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var o = itemAt(e, di.id); if (!o || o.type === "inset") { endDPick(); return; }
    begin(); var L0 = (di.hid || []).filter(byId), i0 = L0.indexOf(o.id); if (i0 >= 0) L0.splice(i0, 1); else L0.push(o.id); if (L0.length) di.hid = L0; else delete di.hid; commit();
    sel = { k: "item", id: di.id }; renderAll(); renderProps(); status(itemName(o) + (i0 >= 0 ? " thawed" : " frozen") + " in detail " + (di.label || "") + ". " + (L0.length ? L0.length + " frozen. " : "") + "Click more, or Esc to finish.");
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dPick) endDPick(); if (e.key === "Escape" && legSel) { legSel = false; renderUI(); } });
  propsEl.addEventListener("click", function (e) {
    if (e.target.closest("[data-twauto]") && sel && sel.k === "item") { var ti0 = byId(sel.id); if (ti0 && ti0.tw) { begin(); keepTL(ti0, function (x) { delete x.tw; }); if (ti0.ba && byId(ti0.ba.id)) ti0.ba = makeAttach(byId(ti0.ba.id), { x: ti0.bx, y: ti0.by }, true); commit(); renderAll(); renderProps(); } return; }
    var dh = e.target.closest("[data-dhide]"); if (dh && sel && sel.k === "item") { var di = byId(sel.id); if (!di || di.type !== "inset") return;
      if (dh.dataset.dhide === "clear") { begin(); delete di.hid; commit(); endDPick(); renderAll(); renderProps(); status("Everything is thawed in detail " + (di.label || "") + "."); }
      else if (dPick && dPick.id === di.id) endDPick(); else startDPick(di); return; }
    var xk = e.target.closest("[data-xk]"); if (xk && sel && sel.k === "item") { var xi = byId(sel.id); if (xi && xi.type === "xhair") { begin(); xi.kind = xk.dataset.xk; style.xk = xi.kind; commit(); renderAll(); renderProps(); } return; }
    var b = e.target.closest("[data-act]"); if (!b || !sel) return; var a = b.dataset.act;
    if (/^o-/.test(a)) { orderSel(a.slice(2)); return; }
    if (a === "mklabel") { var it0 = byId(sel.id); if (!it0) return; var ar = areaOf(it0), c0 = centroidOf(it0), txt0 = fmtArea(ar, scaleAt(c0.x, c0.y)), tl0 = byId(it0.alab), had0 = !!tl0;
      begin(); if (tl0) tl0.text = txt0; else { tl0 = base("text", { x: r1(c0.x - 30), y: r1(c0.y - 9), text: txt0, size: Math.max(style.fs, 12), mask: true }); doc().items.push(tl0); it0.alab = tl0.id; } commit();
      renderAll(); renderProps(); status(!had0 ? "Area label added. Drag it to move it, or double-click it to change the text." : "Area label updated to " + txt0 + "."); return; }
    if (a === "rmlabel") { var it1 = byId(sel.id), tl1 = it1 && byId(it1.alab); if (!it1) return; begin(); if (tl1) doc().items = doc().items.filter(function (x) { return x !== tl1; }); delete it1.alab; commit(); renderAll(); renderProps(); status("Area label removed."); return; }
    if (sel.k === "img") {
      var im = imgById(sel.id); if (!im) return; begin();
      if (a === "irot90") im.rot = ((im.rot || 0) + 90) % 360; else if (a === "ireset") im.rot = 0; else if (a === "del") { doc().under = doc().under.filter(function (x) { return x.id !== im.id; }); sel = null; }
      commit(); renderProps(); return;
    }
    if (isSet()) {
      var gl = selList(), ids = gl.map(function (x) { return x.id; });
      if (a === "dup") { syncLeaders(); paste(clone(gl), GRID); return; }
      begin();
      if (a === "ungroup") { gl.forEach(function (x) { delete x.g; }); sel = { k: "multi", ids: ids }; }
      else if (a === "group") { var ng = newId("g"); gl.forEach(function (x) { x.g = ng; }); sel = { k: "group", g: ng }; }
      else if (a === "glock") gl.forEach(function (x) { x.lock = true; });
      else if (a === "gunlock") gl.forEach(function (x) { x.lock = false; });
      else if (a === "gdel") { deleteSel(); }
      commit(); renderProps(); return;
    }
    var it = byId(sel.id); if (!it) return;
    if (a === "fmt") { if (fmtSrc) endFmt(); else startFmt(it); return; }
    if (a === "dup") { syncLeaders(); paste([clone(it)], GRID); return; }
    begin();
    if (a === "rot" && it.type === "north") it.rotSet = true;
    if (a === "rot") it[it.type === "pload" ? "ang" : "rot"] = (((it.type === "pload" ? (it.ang == null ? 90 : it.ang) : (it.rot || 0)) + ROT_TYPES[it.type]) % 360);
    else if (a === "clab") { setTool("clab"); status(HINTS.clab); return; }
    else if (a === "flip") { if (it.type === "udl" || it.type === "section" || it.type === "slope") it.side = it.side === -1 ? 1 : -1; else it.o = -(it.o == null ? 30 : it.o); }
    else if (a === "dir") it.dir = it.dir === "ccw" ? "cw" : "ccw";
    else if (a === "detach") it.att = null;
    else if (a === "lock") { it.lock = true; status("Locked: it can't be picked or moved now. Right-click it to unlock."); }
    else if (a === "unlock") it.lock = false;
    else if (a === "del") { removeItem(it.id); sel = null; }
    commit(); renderProps();
  });

  /* ---------- Title block editing in place ---------- */
  var tbEdit = $("sk-tb-edit"), tbKey = null;
  function openTB(key) {
    var cell = gFrame.querySelector('[data-tb="' + key + '"] rect'); if (!cell) return;
    var r = cell.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    tbKey = key; tbEdit.hidden = false;
    tbEdit.style.left = (r.left - sr.left) + "px"; tbEdit.style.top = (r.top - sr.top) + "px"; tbEdit.style.width = r.width + "px"; tbEdit.style.height = r.height + "px";
    tbEdit.value = tbGet(key); tbEdit.placeholder = { project: "Project name", title: "Sketch title", ref: "e.g. SK-01", date: "e.g. " + today(), scale: "e.g. NTS or 1:100 at A3", note: "Disclaimer, e.g. NOT TO SCALE" }[key] || "";
    tbEdit.style.fontSize = Math.max(12, Math.min(15, r.height * 0.45)) + "px";
    begin(); tbEdit.focus({ preventScroll: true }); tbEdit.select();
  }
  function closeTB(keep) {
    if (!tbKey) return; var key = tbKey; tbKey = null; tbEdit.hidden = true;
    if (keep) tbSet(key, tbEdit.value.trim());
    commit();
  }
  tbEdit.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); closeTB(true); } else if (e.key === "Escape") { e.preventDefault(); closeTB(false); } else if (e.key === "Tab") { e.preventDefault(); var order = Array.prototype.map.call(gFrame.querySelectorAll("[data-tb]"), function (g) { return g.dataset.tb; }), nx = order[(order.indexOf(tbKey) + (e.shiftKey ? order.length - 1 : 1)) % order.length]; closeTB(true); openTB(nx); } });
  tbEdit.addEventListener("blur", function () { closeTB(true); });

  /* ---------- Pointer handling ---------- */
  /* Where the sheet sits on screen, worked out from the drawing's box and its viewBox rather than getScreenCTM:
     Safari on iPad and iPhone leaves the zoom (a CSS transform on the drawing) and page scroll or pinch out of
     getScreenCTM, which put points far from the finger. The box always matches the pointer's clientX/Y. */
  function scr() {
    var r = svg.getBoundingClientRect(), vb = svg.viewBox && svg.viewBox.baseVal; if (!vb || !vb.width || !vb.height || !r.width || !r.height) return null;
    var s = Math.min(r.width / vb.width, r.height / vb.height); /* the sheet is fitted, centred, inside the box */
    return { s: s, x: r.left + (r.width - vb.width * s) / 2 - vb.x * s, y: r.top + (r.height - vb.height * s) / 2 - vb.y * s };
  }
  function world(e) { var q = scr(); if (!q) return { x: 0, y: 0 }; return { x: (e.clientX - q.x) / q.s, y: (e.clientY - q.y) / q.s }; }
  function itemAt(e, skip) {
    var els = document.elementsFromPoint(e.clientX, e.clientY);
    for (var i = 0; i < els.length; i++) { var g = els[i].closest && els[i].closest("[data-id]"); if (g && svg.contains(g) && g.dataset.id !== skip) return byId(g.dataset.id); }
    return null;
  }
  /* Items lying wholly inside a dragged box; locked items are left out. */
  function inBox(a, b) {
    var x1 = Math.min(a.x, b.x), y1 = Math.min(a.y, b.y), x2 = Math.max(a.x, b.x), y2 = Math.max(a.y, b.y);
    if (!doc().showDraw) return [];
    return doc().items.filter(function (it) {
      if (locked(it)) return false;
      var el = gContent.querySelector('[data-id="' + it.id + '"] .v'); if (!el) return false;
      try { var bb = el.getBBox(); if (!el.getAttribute("transform") && (bb.x > x2 || bb.y > y2 || bb.x + bb.width < x1 || bb.y + bb.height < y1)) return false; return touches(el); } catch (er) { return false; }
    });
    /* An item is picked when the box touches any part of what's drawn, not only when it's wholly inside:
       points along each line or outline are tested, and text, images and filled areas count by their extent. */
    function touches(el) {
      var inv = gContent.getCTM(); if (!inv) return true; inv = inv.inverse();
      var parts = [el].concat([].slice.call(el.querySelectorAll("*")));
      for (var i = 0; i < parts.length; i++) {
        var e = parts[i], m = e.getCTM && e.getCTM(); if (!m) continue; m = inv.multiply(m);
        var tp = function (x, y) { return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; }, inb = function (q) { return q.x >= x1 && q.x <= x2 && q.y >= y1 && q.y <= y2; };
        if (/^(text|tspan|image|use|foreignObject)$/.test(e.tagName)) { var tb = e.getBBox(), c1 = tp(tb.x, tb.y), c2 = tp(tb.x + tb.width, tb.y + tb.height); if (!(Math.min(c1.x, c2.x) > x2 || Math.max(c1.x, c2.x) < x1 || Math.min(c1.y, c2.y) > y2 || Math.max(c1.y, c2.y) < y1)) return true; continue; }
        if (!e.getTotalLength || e.tagName === "g") continue;
        var L = 0; try { L = e.getTotalLength(); } catch (er) { continue; }
        var n = Math.min(400, Math.max(2, Math.ceil(L / 3)));
        for (var k = 0; k <= n; k++) { var pt = e.getPointAtLength(L * k / n); if (inb(tp(pt.x, pt.y))) return true; }
        var f = e.getAttribute("fill"); if (f && f !== "none" && f !== "transparent" && e.isPointInFill) { /* a filled area also counts when the box sits wholly inside it */
          var mi = m.inverse(), cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, lp = { x: mi.a * cx + mi.c * cy + mi.e, y: mi.b * cx + mi.d * cy + mi.f }, sp = svg.createSVGPoint(); sp.x = lp.x; sp.y = lp.y; try { if (e.isPointInFill(sp)) return true; } catch (er) {} }
      }
      return false;
    }
  }
  function deleteSel() { var l = selList().filter(function (x) { return !locked(x); }), ids = l.map(function (x) { return x.id; }); syncLeaders(); doc().items = doc().items.filter(function (x) { return ids.indexOf(x.id) < 0; }); sel = null; }
  function selectItem(it) { sel = it ? { k: "item", id: it.id } : null; renderContent(); renderProps(); }
  function base(type, extra) { var o = { id: newId(), type: type, c: style.c }; if (style.op && style.op < 1) o.op = style.op; if (/^(leader|pload|udl|moment|dim)$/.test(type)) o.fs = style.fs; if (type === "hatch" && style.hsc && style.hsc !== 1) o.ps = style.hsc; if (type === "hatch" && style.ha) o.ha = style.ha; if (type === "hatch" && style.hbg) { o.bg = style.hbg; o.bo = style.hbo == null ? 1 : style.hbo; } for (var p in extra) o[p] = extra[p]; return o; }
  /* Polyline, polygon and hatch corners: the picked corner (vSel) can be deleted, leaving at least a line or a triangle */
  var vSel = null;
  function delVertex(it, i) {
    if (!it || !it.pts || locked(it) || it.arc || i < 0 || i >= it.pts.length) return false;
    var min = it.type === "poly" && it.open ? 2 : 3; if (it.pts.length <= min) { status("It needs at least " + min + " corners. Delete the whole " + itemName(it).toLowerCase() + " instead."); return true; }
    begin(); it.pts.splice(i, 1); delete it.seed; delete it.bids; commit(); vSel = null; renderAll(); renderProps(); status("Corner removed. Ctrl+Z puts it back."); return true;
  }
  function addItem(it) { begin(); doc().items.push(it); if (it.type === "slope") legAddSlope(it); commit(); return it; }
  /* The first slope marker on a sheet adds a Slope entry to the legend; edit or remove it in the legend editor. */
  function legAddSlope(it) { var d = doc(), L = { kind: "slope", c: it.c || "#15233a" }; d.legItems = d.legItems || []; if (d.legItems.some(function (x) { return x.kind === "slope"; })) return; L.t = legDefault(L); d.legItems = d.legItems.concat([L]); mapKeyV = ""; }
  function constrain(a, p) { var dx = p.x - a.x, dy = p.y - a.y, ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(dx, dy); return { x: r1(a.x + Math.cos(ang) * L), y: r1(a.y + Math.sin(ang) * L) }; }
  function nextSectionLetter() { var used = doc().items.filter(function (x) { return x.type === "section"; }).map(function (x) { return x.label; }), L = "ABCDEFGHJKLMNPQRSTUVWXYZ"; for (var i = 0; i < L.length; i++) if (used.indexOf(L[i]) < 0) return L[i]; return "A"; }
  /* Arcs: a true circular arc through a start, an end and a point on the arc. Kept as an open polyline of
     points evenly spaced round the circle (an odd number, so the middle point is the arc's midpoint); its
     ends and middle are the handles, and its radius can be typed in. */
  function itemName(it) { if (it.type === "poly") { if (it.lev != null) return "Contour"; if (it.arc) return "Arc"; if (it.curve) return "Curve"; if (it.open) return "Polyline"; } return NAMES_ALL[it.type] || NAMES[it.type] || it.type; }
  function arcFit(a, m, b) {
    var ax = a[0], ay = a[1], bx = m[0], by = m[1], cx = b[0], cy = b[1], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-6) return null;
    var a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, ox = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, oy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    var r = Math.hypot(ax - ox, ay - oy), t0 = Math.atan2(ay - oy, ax - ox), tm = Math.atan2(by - oy, bx - ox), t1 = Math.atan2(cy - oy, cx - ox), TP = 2 * Math.PI;
    var ccw = function (f, t) { return ((t - f) % TP + TP) % TP; }, sw = ccw(t0, t1); if (ccw(t0, tm) > sw) sw = sw - TP; /* go the way that passes the middle point */
    return { cx: ox, cy: oy, r: r, t0: t0, sw: sw };
  }
  function arcPts(F) { var n = Math.max(8, Math.min(120, Math.ceil(Math.abs(F.sw) * 180 / Math.PI / 3))); if (n % 2) n++; var o = []; for (var i = 0; i <= n; i++) { var t = F.t0 + F.sw * i / n; o.push([r1(F.cx + F.r * Math.cos(t)), r1(F.cy + F.r * Math.sin(t))]); } return o; }
  function arcThrough(a, m, b) { var F = arcFit(a, m, b); return F ? arcPts(F) : null; }
  function arcOf(it) { var P = it.pts, n = P.length; return n >= 3 ? arcFit(P[0], P[(n - 1) / 2 | 0], P[n - 1]) : null; }
  /* a new radius keeps the two ends and the side the arc bulges to (and whether it's more than a half circle) */
  function arcSetR(it, R) {
    var F = arcOf(it); if (!F) return; var P = it.pts, a = P[0], b = P[P.length - 1], c = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(R > c / 2 + 1e-6)) R = c / 2 + 1e-6;
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / c, uy = (b[1] - a[1]) / c, nx = -uy, ny = ux, m0 = P[(P.length - 1) / 2 | 0], side = (m0[0] - mx) * nx + (m0[1] - my) * ny < 0 ? -1 : 1, big = Math.abs(F.sw) > Math.PI;
    var h = Math.sqrt(R * R - c * c / 4), sag = big ? R + h : R - h; it.pts = arcThrough(a, [mx + nx * side * sag, my + ny * side * sag], b) || it.pts;
  }
  function arcKeepR(O, A0, B0) { var F = arcFit(O[0], O[(O.length - 1) / 2 | 0], O[O.length - 1]); if (!F) return null; var t = { pts: [A0, [(A0[0] + B0[0]) / 2, (A0[1] + B0[1]) / 2], B0] }, m0 = O[(O.length - 1) / 2 | 0], a = O[0], b = O[O.length - 1], c = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = ((m0[0] - (a[0] + b[0]) / 2) * -(b[1] - a[1]) + (m0[1] - (a[1] + b[1]) / 2) * (b[0] - a[0])) / c < 0 ? -1 : 1, c2 = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]) || 1;
    var R = Math.max(F.r, c2 / 2 + 0.5), h = Math.sqrt(Math.max(0, R * R - c2 * c2 / 4)), big = Math.abs(F.sw) > Math.PI, sag = big ? R + h : R - h, nx = -(B0[1] - A0[1]) / c2, ny = (B0[0] - A0[0]) / c2;
    return arcThrough(A0, [(A0[0] + B0[0]) / 2 + nx * side * sag, (A0[1] + B0[1]) / 2 + ny * side * sag], B0); }
  function arcStatus(it) { var F = arcOf(it); if (F) status("Arc radius " + (measured() ? fmtM(toM(F.r)) : Math.round(F.r) + " units") + ", length " + (measured() ? fmtM(toM(F.r * Math.abs(F.sw))) : Math.round(F.r * Math.abs(F.sw))) + ", " + Math.round(Math.abs(F.sw) * 180 / Math.PI) + "°."); }
  function finishPoly(close) { if (!pend) return; var pts = pend.pts, cv = pend.curve, pl = pend.pl, ct = pend.cont; pend = null; renderLive();
    if (ct) { if (pts.length >= 2) { var lv = style.clev == null ? 100 : style.clev, ci = addItem(base("poly", { pts: pts, w: Math.min(style.w, 1.5), ls: style.ls, curve: true, open: !close, lev: lv, c: style.c === COLORS[0][0] ? "#8a5a2b" : style.c })); style.clev = Math.round((lv + (style.cstep || 0.5)) * 1000) / 1000; selectAfterCreate(ci); status("Contour at " + fmtLev(lv) + " m. The next one will be " + fmtLev(style.clev) + " m: right-click the Contour tool to change it."); } return; }
    if (cv) { if (pts.length >= 2) selectAfterCreate(addItem(base("poly", { pts: pts, w: style.w, ls: style.ls, curve: true, open: !close, ml: style.ml || undefined }))); return; }
    if (pl) { if (pts.length >= 2) selectAfterCreate(addItem(base("poly", { pts: pts, w: style.w, ls: style.ls, open: !close, ml: style.ml || undefined }))); return; }
    if (pts.length >= 3) selectAfterCreate(addItem(base("poly", { pts: pts, w: style.w, ls: style.ls }))); }
  function finishHatch() {
    if (!pend || pend.adim || pend.arc) return; var pts = pend.pts; pend = null; renderLive();
    if (pts.length >= 3) { var it = addItem(base("hatch", { pts: pts, pat: style.pat, outline: true, w: Math.min(style.w, 4), ls: style.ls })); selectAfterCreate(it); }
  }
  function selectAfterCreate(it) { sel = { k: "item", id: it.id }; renderContent(); renderProps(); backToSelect(); }
  /* A tool stays on after placing something, so you can place several in a row. Right-click on the
     drawing (away from any window) to go back to Select. */
  var toolLock = null;
  function backToSelect() { /* tools stay on until a right-click on the drawing */ }
  var lastToolClick = {};

  var lastDown = {};
  /* A click on the drawing while a pop-up or window is open only closes it: nothing gets drawn, and the
     tool stays on. Checked before the pop-ups' own click-away handlers close them. */
  var swallowDown = false;
  window.addEventListener("pointerdown", function (e) {
    if (lpReplay) return; /* a touch press handed on after the hold check: it was weighed when the finger went down */
    swallowDown = false; if (e.button !== 0 || !e.target || !e.target.closest || !e.target.closest("#sk-svg")) return;
    var open = function (id) { var el = $(id); return el && !el.hidden; }, sm = app.querySelector(".sk-snapmenu");
    var flyOpen = Array.prototype.some.call(document.querySelectorAll(".sk-sec.sk-fly[open]"), function (d) { return !winState(d.dataset.sec).pin && d.dataset.sec !== "alltools"; }); /* a tool picked from All tools is meant to be used straight away */
    if (open("sk-toolpop") || open("sk-lockpop") || open("sk-expmenu") || ctxEl || (sm && sm.open) || flyOpen || (legDlg && legAt)) swallowDown = true;
  }, true);
  svg.addEventListener("pointerdown", function (e) { if (swallowDown && e.button === 0) { swallowDown = false; closeFly(); closeCtx(); return; } /* clicking away only closes the pop-up: the tool stays on */ closeFly(); closeCtx(); if (e.button === 2) return;
    if (drag && drag.click && drag.type === "seg" && e.button === 0) { segEnd(e); return; } /* the second click of a click-click line ends it here (a finger has no hover to bring the end along first); it finishes when the button comes up */
    /* double-click with Select on an item: text opens for editing, anything else opens its formatting window
       where you clicked. Detected here because the item is redrawn after the first click, so the browser's
       own dblclick event doesn't reach it. */
    var nowD = Date.now(), gD = e.target.closest && e.target.closest("[data-id]"), dblD = e.button === 0 && tool[mode] === "select" && gD && lastDown.id === gD.dataset.id && nowD - lastDown.at < 450 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 6;
    lastDown = dblD ? {} : { id: gD && gD.dataset.id, at: nowD, x: e.clientX, y: e.clientY };
    if (dblD) { var itD = byId(gD.dataset.id); if (itD && !locked(itD)) { e.preventDefault(); if (drag) { drag = null; } if (itD.type === "text" || itD.type === "leader") { selectItem(itD); focusText(); } else { setSel([itD]); var ev = { target: gD, clientX: e.clientX, clientY: e.clientY, preventDefault: function () {} }; setTimeout(function () { ctxMenu(ev); }, 0); } return; } }
    if (e.button === 1) { /* double-click the middle button (the wheel) to fit the sheet, as zoom extents does in CAD; browsers don't send dblclick for it */
      var mt = Date.now(), lm = lastMid; lastMid = { t: mt, x: e.clientX, y: e.clientY };
      if (lm && mt - lm.t < 450 && Math.abs(e.clientX - lm.x) < 8 && Math.abs(e.clientY - lm.y) < 8) { e.preventDefault(); lastMid = null; drag = null; fitView(); status("Fitted the sheet."); return; }
    }
    if (e.button === 1 || (e.button === 0 && spaceDown)) { e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (er) {} drag = { type: "zpan", cx: e.clientX, cy: e.clientY, v: zv ? { s: zv.s, tx: zv.tx, ty: zv.ty } : null }; stage.classList.add("sk-panning"); return; }
    if (e.button !== 0) return;
    measureK();
    var p = world(e), d = doc(), t = tool[mode];
    if (mapMode && d.map) { e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (er) {} if (mapMode === "catch") { setMapMode("catch"); findCatchment(p); return; } if (mapMode === "fall") { getFine(function (g) { fallArrowAt(p, g); }); return; } drag = mapMode === "pan" ? { type: "mappan", start: p, e0: d.map.e, n0: d.map.n } : mapMode === "sect" ? { type: "mapsect", start: p } : { type: "mapbox", start: p }; return; }
    var tbc = e.target.closest("[data-tb]"); if (tbc && !pend) { e.preventDefault(); openTB(tbc.dataset.tb); return; }
    if (tbKey) closeTB(true);
    try { svg.setPointerCapture(e.pointerId); } catch (er) {}
    e.preventDefault();
    var h = e.target.closest("[data-h]");
    if (h && h.dataset.h === "legw") { var LB0 = legBox.map || legBox.frame; if (LB0) { begin(); drag = { type: "legw", LB: { x: LB0.x, w: LB0.w, right: LB0.right } }; } return; }
    /* a click on the legend selects it, showing its width grip; a click anywhere else lets it go */
    var onLeg = t === "select" && !h && [legBox.map, legBox.frame].some(function (b) { return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; });
    if (onLeg) { legSel = true; if (sel) { sel = null; renderProps(); } renderUI(); status("Legend: drag its square grip to make it wider or narrower. Double-click it to edit the entries."); return; }
    if (legSel) { legSel = false; renderUI(); }
    if (h && /^xs\d$/.test(h.dataset.h) && sel && xbox) { begin(); var ci = +h.dataset.h[2], cx0 = ci === 0 || ci === 3 ? xbox.x2 : xbox.x1, cy0 = ci < 2 ? xbox.y2 : xbox.y1; drag = { type: "xs", orig: clone(selList()), ax: cx0, ay: cy0, cx: ci === 0 || ci === 3 ? xbox.x1 : xbox.x2, cy: ci < 2 ? xbox.y1 : xbox.y2 }; return; }
    if (h && h.dataset.h === "xrot" && sel && xbox) { begin(); var rcx = (xbox.x1 + xbox.x2) / 2, rcy = (xbox.y1 + xbox.y2) / 2; drag = { type: "xrot", orig: clone(selList()), cx: rcx, cy: rcy, a0: Math.atan2(p.y - rcy, p.x - rcx) }; return; }
    if (h && h.dataset.h === "glk" && sel && !doc().lockDraw) { var lkl = selList(), lkOn = !lkl.some(function (x) { return x.lock; }); begin(); lkl.forEach(function (x) { x.lock = lkOn; }); commit(); renderProps(); status(lkOn ? "Locked. Click the padlock, or right-click it, to unlock." : "Unlocked."); return; }
    if (h && h.dataset.h === "gmv" && !isSet() && sel && sel.k === "item") { var gmi = byId(sel.id); if (gmi && !locked(gmi)) { begin(); drag = { type: "move", orig: clone(gmi), start: p }; } return; }
    if (h && h.dataset.h === "gmv" && isSet()) { var gml = selList(); if (!gml.some(locked)) { begin(); drag = { type: "gmove", orig: clone(gml), start: p }; } return; }
    if (h && h.dataset.h !== "first" && sel) {
      begin();
      if (sel.k === "img") { var im = imgById(sel.id); drag = { type: "ih", h: h.dataset.h, orig: clone(im), d0: Math.hypot(p.x - im.x, p.y - im.y) || 1 }; }
      else { drag = { type: "h", h: h.dataset.h, orig: clone(byId(sel.id)) }; vSel = /^v\d+$/.test(h.dataset.h) ? { id: sel.id, i: +h.dataset.h.slice(1) } : null; if (vSel) status("Corner " + (vSel.i + 1) + " picked. Drag it to move it, or press Delete to remove it (right-click it does the same)."); }
      return;
    }
    if (fmtSrc && t === "select") { /* painting: each click restyles what it lands on (its whole group if grouped) */
      var fu = document.elementsFromPoint(e.clientX, e.clientY), ft = null;
      for (var fi = 0; fi < fu.length && !ft; fi++) { var fg = fu[fi].closest && fu[fi].closest("[data-id]"); if (fg && gContent.contains(fg) && !locked(byId(fg.dataset.id))) ft = byId(fg.dataset.id); }
      if (ft) { begin(); (ft.g ? groupItems(ft.g) : [ft]).forEach(applyFmt); commit(); status("Formatting copied. Click more items, or right-click to stop."); }
      return;
    }
    if (t === "select" || t === "xform") {
      var g = e.target.closest("[data-id]"), u = e.target.closest("[data-uid]");
      if (!g && !u && d.showUnder && !d.lockUnder) { var uh = underAt(p); if (uh) u = gUnder.querySelector('[data-uid="' + uh.id + '"]'); } /* the grid sits over the xref, so find it by where you clicked */
      /* locked items can be selected with a click (so the padlock can unlock them), but not dragged: the move below is skipped for them */
      var add = e.shiftKey || e.ctrlKey || e.metaKey;
      if (g && d.showDraw && add) { /* Shift or Ctrl click adds or removes an item (or its whole group) */
        var ti = byId(g.dataset.id); if (locked(ti) && !locked(selList()[0])) { status("That item is locked."); return; }
        var unit = ti.g ? groupItems(ti.g) : [ti], curL = selList(), inSel = unit.every(function (x) { return curL.indexOf(x) > -1; });
        setSel(inSel ? curL.filter(function (x) { return unit.indexOf(x) < 0; }) : curL.concat(unit)); return;
      }
      if (g && d.showDraw && sel && sel.k === "multi" && sel.ids.indexOf(g.dataset.id) > -1) {
        var ml = selList(); if (!ml.some(locked)) { begin(); drag = { type: "gmove", orig: clone(ml), start: p }; } return;
      }
      if (g && d.showDraw) {
        var it = byId(g.dataset.id), cur = sel && sel.k === "item" ? byId(sel.id) : null;
        if (it.g && !(sel && sel.k === "group" && sel.g === it.g) && !(cur && cur.g === it.g)) {
          sel = { k: "group", g: it.g }; renderContent(); renderProps();
          var gl = groupItems(it.g); if (!gl.some(locked)) { begin(); drag = { type: "gmove", orig: clone(gl), start: p }; }
          return;
        }
        selectItem(it); if (!locked(it)) { begin(); drag = { type: "move", orig: clone(it), start: p }; } return;
      }
      if (!u || add) { if (!add) { sel = null; renderContent(); renderProps(); } drag = { type: "marquee", start: p, add: add, base: add ? selList() : [] }; return; }
      if (u && d.showUnder && !d.lockUnder) { sel = { k: "img", id: u.dataset.uid }; renderUI(); renderProps(); begin(); drag = { type: "imove", orig: clone(imgById(u.dataset.uid)), start: p }; return; }
      selectItem(null); return;
    }
    if (!d.showDraw) { status("The drawing layer is hidden. Turn on Drawing (the eye in the toolbar) to draw."); return; }
    status("");
    if (t === "trim") { /* a click trims (or extends) what it lands on; a drag is a fence across several */
      if (trmPick) { var te = itemAt(e); if (te && te.type !== "text") { var tix = trmEdges.indexOf(te.id); if (tix > -1) trmEdges.splice(tix, 1); else trmEdges.push(te.id); trmCache = null; trmSync(); status(trmEdges.length + " cutting edge" + (trmEdges.length === 1 ? "" : "s") + " picked. Click more, or press Enter or Done to start trimming."); } return; }
      trm = { start: p, cur: p, down: true, shift: e.shiftKey, it: trmPickAt(e) }; trmHov = null; renderLive(); return;
    }
    if (t === "calib") { /* two clicks, then the true length in the bar below */
      var cq = calPt(p);
      if (!cal || cal.b) { cal = { a: cq, uid: (function () { var u0 = doc().showUnder ? underAt(p) : null; return u0 ? u0.id : null; })() }; renderLive(); renderProps(); status("Now click the other end."); return; }
      if (dist(cq, cal.a) < 2) return;
      cal.b = cq; cal.cur = null; if (!cal.uid) { var u1 = doc().showUnder ? underAt(p) : null; if (u1) cal.uid = u1.id; }
      renderLive(); renderProps(); status("Type the true length of the line and press Enter, or pick what to set."); setTimeout(function () { var ce = $("skp-callen"); if (ce) { ce.focus({ preventScroll: true }); ce.select(); } }, 0); return;
    }
    if (t === "offset") { /* first the item, then the side: a second click, or press on the item and drag out */
      if (ofs && byId(ofs.id)) { ofsPlace(p); return; }
      var oi = ofsPick(e); if (!oi) { ofs = null; renderLive(); status("Click a line, polyline, polygon, curve, arc, rectangle or circle to offset it."); return; }
      ofs = { id: oi.id, down: true, start: p }; renderLive(); ofsStatus(); return;
    }
    if (t === "pen") { drag = { type: "pen", item: base("stroke", { pts: [[r1(p.x), r1(p.y)]], w: style.w, ls: style.ls }) }; drag.el = document.createElementNS(NS, "g"); gLive.appendChild(drag.el); drag.el.innerHTML = draw(drag.item); return; }
    if (t === "eraser") { begin(); drag = { type: "erase" }; eraseAt(e); return; }
    if (t === "inset" || t === "window") { drag = { type: "inset0", start: p, blank: t === "window" }; return; }
    if (t === "hatch") {
      var sp = snapPt(p);
      if (pend) {
        sp = orthoPt(pend.pts[pend.pts.length - 1], sp, e);
        if (pend.pts.length >= 3 && dist(sp, { x: pend.pts[0][0], y: pend.pts[0][1] }) < 14 * k) { finishHatch(); return; }
        var last = pend.pts[pend.pts.length - 1]; if (dist(sp, { x: last[0], y: last[1] }) > 2) pend.pts.push([sp.x, sp.y]); renderLive(); return;
      }
      drag = { type: "hatch0", start: sp, raw: { x: p.x, y: p.y } }; return;
    }
    if (t === "dim" && style.dmode === "ang") { /* three clicks: end of the first line, the corner, end of the second line */
      var pq = snapPt(p);
      if (pend && pend.adim) { pend.pts.push([pq.x, pq.y]); if (pend.pts.length === 3) { var ap = pend.pts; pend = null; renderLive(); selectAfterCreate(addItem(base("adim", { pts: [ap[1], ap[0], ap[2]], w: Math.min(style.w, 1.5) }))); return; } status(pend.pts.length === 2 ? "Now click the end of the second line." : ""); renderLive(); return; }
      pend = { pts: [[pq.x, pq.y]], cur: pq, adim: true }; status("Angle: now click the corner, where the two lines meet."); renderLive(); return;
    }
    if (t === "curve" && style.cmode === "arc") { /* three clicks: start, end, then a point the arc passes through */
      var qa = snapPt(p);
      if (pend && pend.arc) {
        if (pend.pts.length === 1) { if (dist(qa, { x: pend.pts[0][0], y: pend.pts[0][1] }) < 2) return; pend.pts.push([qa.x, qa.y]); status("Now move to bend the arc and click to set it. Its radius shows as you go."); renderLive(); return; }
        var A3 = pend.pts, ap3 = arcThrough(A3[0], [qa.x, qa.y], A3[1]); if (!ap3) { status("That point is in line with the ends: move off the line to bend the arc."); return; }
        pend = null; renderLive(); var ai = addItem(base("poly", { pts: ap3, w: style.w, ls: style.ls, open: true, arc: true, ml: style.ml || undefined })); selectAfterCreate(ai); arcStatus(ai); return;
      }
      pend = { pts: [[qa.x, qa.y]], cur: qa, arc: true }; status("Arc: click where it ends."); renderLive(); return;
    }
    if (t === "poly" || t === "curve" || t === "contour" || (t === "line" && style.lmode === "poly")) {
      var pp = snapPt(p);
      if (pend && pend.poly) {
        pp = orthoPt(pend.pts[pend.pts.length - 1], pp, e);
        if (pend.pts.length >= 3 && dist(pp, { x: pend.pts[0][0], y: pend.pts[0][1] }) < 14 * k) { finishPoly(true); return; }
        var lp = pend.pts[pend.pts.length - 1]; if (dist(pp, { x: lp[0], y: lp[1] }) > 2) pend.pts.push([pp.x, pp.y]); renderLive(); return;
      }
      pend = { pts: [[pp.x, pp.y]], cur: pp, poly: true, curve: t === "curve" || t === "contour", cont: t === "contour", pl: t === "line" }; if (t === "line") status("Polyline: click each point, then press Enter or double-click to finish."); renderLive(); return;
    }
    if (t === "veg") { var qv = snapPt(p, { free: true }); drag = { type: "veg0", start: qv, temp: base("veg", { kind: style.veg || "tree", x: r1(qv.x), y: r1(qv.y), r: style.vcan ? r1(measured() ? fromM(style.vcan) / 2 : style.vcan * 2) : 40, sd: String(Math.floor(Math.random() * 1e9)), c: style.c === COLORS[0][0] ? "#2e7d32" : style.c }) }; if (style.vcan) drag.fixed = true; if (style.vtr && /^(tree|conifer|treel)$/.test(drag.temp.kind)) drag.temp.tr = r1(measured() ? fromM(style.vtr) / 2 : style.vtr * 2); drag.temp.id = "vtmp"; renderLive(); return; }
    if (t === "fig") { var qf = snapPt(p, { free: true }); var fg = addItem(base("fig", style.flab === false ? { x: qf.x, y: qf.y, kind: style.fig || "personel", lab: false } : { x: qf.x, y: qf.y, kind: style.fig || "personel" })); selectAfterCreate(fg); if (!measured()) status("No drawing scale is set, so it's sized from the grid square (" + (doc().scale || 0.2) + " m). Set a scale in Page settings for true size."); return; }
    if (t === "clab") { var cf = nearContour(p); if (!cf) { status("Click on a contour line to label it there."); return; } selectAfterCreate(addItem(base("clab", { x: r1(cf.x), y: r1(cf.y), ang: r1(cf.ang), lev: cf.lev, c: cf.c, fs: style.fs && style.fs !== 14 ? style.fs : 11 }))); status("Labelled at " + fmtLev(cf.lev) + " m. Drag the label to move it along the contour."); return; }
    if (t === "xhair") { var qx = snapPt(p), xh = addItem(base("xhair", { x: qx.x, y: qx.y, s: 1, w: Math.min(style.w || 1.6, 3), kind: style.xk === "x" ? "x" : "plus" })); selectAfterCreate(xh); begin(); drag = { type: "move", orig: clone(xh), start: p }; return; }
    if (t === "north" || t === "wl") { var qn = snapPt(p, { free: t === "wl" ? false : true }); var sn = addItem(base(t, t === "north" ? { x: qn.x, y: qn.y, rot: doc().map && doc().map.rot ? (doc().map.rot + 360) % 360 : 0, s: 1 } : { x: qn.x, y: qn.y, s: 1, label: "WL ___ m AOD" })); selectAfterCreate(sn); if (t === "wl") setTimeout(function () { var el = $("skp-label"); if (el) { el.focus({ preventScroll: true }); el.select(); } }, 0); else { begin(); drag = { type: "move", orig: clone(sn), start: p }; } return; }
    if (DRAG2[t]) {
      var a = snapPt(p), ex = { x1: a.x, y1: a.y, x2: a.x, y2: a.y };
      if (t !== "udl" && t !== "dim" && t !== "section" && t !== "slope") { ex.w = t === "member" ? Math.max(style.w, 4) : t === "brk" || t === "cloud" ? Math.min(style.w, 2) : style.w; ex.ls = style.ls; }
      if (t === "line" && style.ml) ex.ml = true;
      if (t === "udl") ex.label = "10 kN/m";
      if (t === "section") ex.label = nextSectionLetter();
      drag = { type: "seg", temp: base(t, ex), a: a }; if (t === "slope") { var al = itemAtPt(p); if (al && al.type !== "slope" && !locked(al)) drag.align = al.id; } renderLive(); return;
    }
    if (t === "pin" || t === "roller" || t === "fixed") { var q = snapPt(p); var s = addItem(base("support", { kind: t, x: q.x, y: q.y, rot: t === "fixed" ? 90 : 0 })); selectAfterCreate(s); begin(); drag = { type: "move", orig: clone(s), start: p }; return; }
    if (t === "pload" || t === "moment") { var q2 = snapPt(p); var s2 = addItem(base(t, t === "pload" ? { x: q2.x, y: q2.y, ang: 90, label: "20 kN" } : { x: q2.x, y: q2.y, dir: "cw", label: "15 kNm" })); selectAfterCreate(s2); begin(); drag = { type: "move", orig: clone(s2), start: p }; return; }
    if (t === "text") { var q3 = snapPt(p, { free: true }); var s3 = addItem(base("text", style.tborder ? { x: q3.x, y: q3.y, text: "Text", size: Math.max(style.fs, 12), border: true } : { x: q3.x, y: q3.y, text: "Text", size: Math.max(style.fs, 12) })); selectAfterCreate(s3); focusText(); return; }
    if (t === "leader") {
      var target = itemAt(e), ap = target ? { x: r1(p.x), y: r1(p.y) } : snapPt(p);
      var ld = base("leader", { ax: ap.x, ay: ap.y, bx: r1(ap.x + 90), by: r1(ap.y - 70), text: "Note", att: makeAttach(target, ap) });
      drag = { type: "leader", temp: ld, start: p }; renderLive(); return;
    }
  });
  var SNAP_TOOLS = { curve: 1, line: 1, arrow: 1, rect: 1, circle: 1, poly: 1, member: 1, dim: 1, udl: 1, section: 1, brk: 1, slope: 1, cloud: 1, pin: 1, roller: 1, fixed: 1, pload: 1, moment: 1, wl: 1, xhair: 1, hatch: 1, leader: 1 };
  /* while drawing to scale, the status line reads out the true length */
  function lenStatus(a, b, type) {
    if (pend && pend.arc && pend.pts.length === 2) { var Fa = arcFit(pend.pts[0], [b.x, b.y], pend.pts[1]); if (Fa) status("Arc radius " + (measured() ? fmtM(toM(Fa.r)) : Math.round(Fa.r) + " units") + ", length " + (measured() ? fmtM(toM(Fa.r * Math.abs(Fa.sw))) : Math.round(Fa.r * Math.abs(Fa.sw))) + ", " + Math.round(Math.abs(Fa.sw) * 180 / Math.PI) + "°. Click to set it."); return; }
    if (pend && pend.adim && pend.pts.length) { /* angle dimension: report the angle between the two lines at the corner, not the bearing of the leg */
      var P = pend.pts; if (P.length === 1) { status("First line: click the corner where it meets the second line."); return; }
      var v0 = P[1], t1 = Math.atan2(P[0][1] - v0[1], P[0][0] - v0[0]), t2 = Math.atan2(b.y - v0[1], b.x - v0[0]), dd = Math.abs(t2 - t1); if (dd > Math.PI) dd = 2 * Math.PI - dd;
      status("Angle between the two lines at the corner: " + Math.round(dd * 1800 / Math.PI) / 10 + "°. Click the end of the second line."); return; }
    if (!measured() || !a) return; var A = a.x != null ? a : { x: a[0], y: a[1] }, dx = b.x - A.x, dy = b.y - A.y;
    if (type === "rect" || type === "cloud") status("Width " + fmtM(toM(Math.abs(dx))) + " × height " + fmtM(toM(Math.abs(dy))));
    else if (type === "circle") status("Radius " + fmtM(toM(Math.hypot(dx, dy))));
    else status("Length " + fmtM(toM(Math.hypot(dx, dy))) + ", angle " + Math.round(((-Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360) + "°");
  }
  function focusText() { setTimeout(function () { var el = $("skp-text"); if (el) { el.focus({ preventScroll: true }); el.select(); } }, 0); }
  function eraseAt(e) {
    var it = itemAt(e); if (!it || locked(it)) { if ($("sk-erm").value === "part") partErase(world(e)); return; }
    if ($("sk-erm").value === "part" && /^(stroke|line|member|arrow)$/.test(it.type)) { partErase(world(e)); return; }
    removeItem(it.id); renderContent();
  }
  /* Rub out just the bit of a line or pen stroke under the eraser, splitting it in two if need be. */
  function partErase(p) {
    var R = 8 * k, items = doc().items, changed = false, out = [];
    items.forEach(function (it) {
      if (locked(it) || !/^(stroke|line|member|arrow)$/.test(it.type)) { out.push(it); return; }
      var pts = it.type === "stroke" ? it.pts : [[it.x1, it.y1], [it.x2, it.y2]], dense = [], i;
      for (i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[i + 1]; dense.push(a); if (!b) break;
        var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 2);
        for (var j = 1; j < n; j++) dense.push([r1(a[0] + (b[0] - a[0]) * j / n), r1(a[1] + (b[1] - a[1]) * j / n)]);
      }
      if (!dense.some(function (q) { return Math.hypot(q[0] - p.x, q[1] - p.y) < R; })) { out.push(it); return; }
      changed = true;
      var runs = [], cur = [];
      dense.forEach(function (q) { if (Math.hypot(q[0] - p.x, q[1] - p.y) < R) { if (cur.length) runs.push(cur); cur = []; } else cur.push(q); });
      if (cur.length) runs.push(cur);
      runs = runs.filter(function (r) { return r.length > 1 && Math.hypot(r[r.length - 1][0] - r[0][0], r[r.length - 1][1] - r[0][1]) > 3; });
      runs.forEach(function (r, ri) {
        var n2 = clone(it); if (ri) n2.id = newId();
        if (it.type === "stroke") { n2.pts = r.filter(function (q, qi) { return qi === 0 || qi === r.length - 1 || qi % 2 === 0; }); }
        else {
          n2.x1 = r[0][0]; n2.y1 = r[0][1]; n2.x2 = r[r.length - 1][0]; n2.y2 = r[r.length - 1][1];
          /* an arrow keeps its head only on the piece that still reaches the tip */
          if (it.type === "arrow" && Math.hypot(n2.x2 - it.x2, n2.y2 - it.y2) > 1) { n2.type = "line"; delete n2.ah; }
        }
        out.push(n2);
      });
    });
    if (changed) { doc().items = out; syncLeaders(); renderContent(); }
  }

  /* The far end of a line, rectangle, dimension and the like follows the pointer. */
  function segEnd(e) {
    var b = snapPt(world(e)); if (drag.temp.type === "rect" && (style.rmode === "sq") !== !!e.shiftKey) { var sdx = b.x - drag.a.x, sdy = b.y - drag.a.y, sz = Math.max(Math.abs(sdx), Math.abs(sdy)); b = { x: r1(drag.a.x + (sdx < 0 ? -sz : sz)), y: r1(drag.a.y + (sdy < 0 ? -sz : sz)) }; } /* Square: equal sides (Shift swaps) */
    else if (drag.temp.type !== "rect") b = orthoPt(drag.a, b, e);
    drag.temp.x2 = b.x; drag.temp.y2 = b.y; renderLive(); lenStatus(drag.a, b, drag.temp.type);
  }
  window.addEventListener("pointermove", function (e) {
    if (pend && !drag) { var sp = snapPt(world(e)); if (pend.pts && pend.pts.length && !pend.adim && !pend.arc) sp = orthoPt(pend.pts[pend.pts.length - 1], sp, e); pend.cur = sp; renderLive(); lenStatus(pend.pts[pend.pts.length - 1], sp); return; }
    if (trm && trm.down && !drag) { trm.cur = world(e); if (dist(trm.cur, trm.start) > 8 * k) trm.fence = true; if (trm.fence) { renderLive(); status((trmExt(trm.shift) ? "Extend" : "Trim") + " everything this line crosses: let go to do it."); } return; }
    if (tool[mode] === "trim" && !drag && !pend && e.target.closest && e.target.closest("#sk-svg")) { var th = trmPickAt(e), thp = world(e); trmHov = th ? { id: th.id, p: thp, shift: e.shiftKey } : null; renderLive(); if (th && !trmPick) { var tpl = trmExt(e.shiftKey) ? extendPlan(th, thp) : trimPlan(th, thp); status(tpl.err || (trmExt(e.shiftKey) ? "Click to extend this end to the line it meets." : "Click to cut away the part shown in red.")); } return; }
    if (cal && !cal.b && !drag && tool[mode] === "calib") { cal.cur = calPt(world(e)); renderLive(); status("Measures " + calRead(dist(cal.a, cal.cur), calN(cal.a)) + ". Click the other end."); return; }
    if (ofs && !drag) { var op = world(e); if (ofs.down && dist(op, ofs.start) > 6 * k) ofs.dragged = true; if (!ofs.down || ofs.dragged) { ofs.cur = op; renderLive(); ofsStatus(); } return; }
    if (!drag) { if (e.target.closest && e.target.closest("#sk-svg") && SNAP_TOOLS[tool[mode]]) snapPt(world(e)); else if (snapHit) { snapHit = null; showSnap(); } return; }
    var p = world(e), it;
    switch (drag.type) {
      case "pen":
        var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!evs.length) evs = [e];
        evs.forEach(function (ev) { var q = world(ev), l = drag.item.pts[drag.item.pts.length - 1]; if (Math.hypot(q.x - l[0], q.y - l[1]) > 1.5 * Math.max(k, 0.5)) drag.item.pts.push([r1(q.x), r1(q.y)]); });
        drag.el.innerHTML = draw(drag.item); return;
      case "erase": eraseAt(e); return;
      case "seg": segEnd(e); return;
      case "veg0": var vk0 = drag.temp.kind, vd = /^(treel|shrubl|grassl)$/.test(vk0) ? Math.abs(p.x - drag.start.x) : dist(p, drag.start); if (vd > 8 * k && !drag.fixed) { drag.temp.r = r1(vd); drag.sized = true; } renderLive(); vegStatus(drag.temp); return;
      case "hatch0": if (dist(p, drag.start) > 8 * k) drag.type = "hatchR";
      /* falls through */
      case "hatchR":
        if (drag.type !== "hatchR") return;
        var c = snapPt(p), s = drag.start; drag.temp = base("hatch", { pts: [[s.x, s.y], [c.x, s.y], [c.x, c.y], [s.x, c.y]], pat: style.pat, outline: true, w: Math.min(style.w, 4), ls: style.ls }); renderLive(); return;
      case "leader": if (dist(p, drag.start) > 10) { drag.temp.bx = r1(p.x); drag.temp.by = r1(p.y); drag.moved = true; } renderLive(); return;
      case "marquee": drag.cur = p; var m0 = drag.start, wq = Math.abs(p.x - m0.x), hq = Math.abs(p.y - m0.y);
        gLive.innerHTML = '<rect x="' + r1(Math.min(p.x, m0.x)) + '" y="' + r1(Math.min(p.y, m0.y)) + '" width="' + r1(wq) + '" height="' + r1(hq) + '" class="sk-marq" fill="rgba(11,79,108,0.06)" stroke="#0b4f6c" stroke-width="' + zw(1) + '" stroke-dasharray="' + zw(5) + ' ' + zw(4) + '" vector-effect="non-scaling-stroke"/>'; return;
      case "gmove":
        var gdx = snapDelta(p.x - drag.start.x), gdy = snapDelta(p.y - drag.start.y); drag.orig.forEach(function (o) { replaceItem(shifted(o, gdx, gdy)); }); renderContent(); return;
      case "move":
        var n = shifted(drag.orig, snapDelta(p.x - drag.start.x), snapDelta(p.y - drag.start.y)); replaceItem(n); renderContent(); return;
      case "legw": var LBd = drag.LB, nw0 = LBd.right ? LBd.x + LBd.w - p.x : p.x - LBd.x; doc().legW = r1(Math.max(90, nw0)); legBox.map = legBox.frame = null; mapKeyV = ""; renderAll(); return;
      case "h":
        it = clone(drag.orig); var hh = drag.h;
        if ((hh === "p1" || hh === "p2") && it.type === "arrow" && it["a" + hh[1]]) { var tga = itemAt(e, it.id); it["a" + hh[1]] = tga ? makeAttach(tga, p, true) : null; } /* an anchored end re-anchors where you drop it, or lets go off any feature */
        if (hh === "p1" || hh === "p2") { var q = snapPt(p, { skip: it.id }); var other = hh === "p1" ? { x: it.x2, y: it.y2 } : { x: it.x1, y: it.y1 }; if (e.shiftKey) q = constrain(other, q); it[hh === "p1" ? "x1" : "x2"] = q.x; it[hh === "p1" ? "y1" : "y2"] = q.y; }
        else if (hh === "off") { var nn = norm(it); it.o = r1((p.x - it.x1) * nn.nx + (p.y - it.y1) * nn.ny); }
        else if (hh === "anc") { var tg = itemAt(e, it.id); it.att = makeAttach(tg, p); var ap = tg ? p : snapPt(p); it.ax = r1(ap.x); it.ay = r1(ap.y); if (!tg) it.att = null; }
        else if (hh === "tw" && it.type === "leader") { var lb0 = leaderBox(drag.orig); it.tw = r1(Math.max((it.fs || 14) * 2, p.x - lb0.x - 18)); var lb1 = leaderBox(it); it.bx = r1(lb0.x + lb1.w / 2); it.by = r1(lb0.y + lb1.h / 2); if (it.ba && byId(it.ba.id)) it.ba = makeAttach(byId(it.ba.id), { x: it.bx, y: it.by }, true); }
        else if (hh === "tw" && it.type === "text") { it.tw = r1(Math.max((it.size || 18) * 2, p.x - it.x - (it.border ? 6 : 4))); }
        else if (hh === "isz" && it.type === "inset") { it.w = r1(Math.max(40, p.x - it.x)); it.h = r1(Math.max(40, p.y - it.y)); }
        else if (hh === "vr") { var vk = it.kind || "tree"; it.r = r1(Math.max(6, /^(treel|shrubl|grassl)$/.test(vk) ? Math.abs(p.x - it.x) : Math.hypot(p.x - it.x, p.y - it.y))); vegStatus(it); }
        else if (hh === "nrot") { var na = Math.atan2(p.x - it.x, -(p.y - it.y)) * 180 / Math.PI, nst = e.shiftKey ? 15 : 0.1; it.rotSet = true; it.rot = Math.round(((Math.round(na / nst) * nst) % 360 + 360) % 360 * 10) / 10; status("North arrow at " + it.rot + "°" + (e.shiftKey ? "" : ". Hold Shift to snap to 15° steps.")); }
        else if (hh === "zsz") { var zn2 = norm(it), zsd = it.type === "section" ? (it.side === -1 ? -1 : 1) : 1, zbx = it.type === "section" ? it.x2 : (it.x1 + it.x2) / 2, zby = it.type === "section" ? it.y2 : (it.y1 + it.y2) / 2, zd = ((p.x - zbx) * zn2.nx + (p.y - zby) * zn2.ny) * zsd; it.s = Math.round(Math.min(6, Math.max(0.25, Math.abs(zd) / (it.type === "section" ? 28 : 16))) * 100) / 100; status((it.type === "section" ? "Section marker" : "Zigzag") + " size ×" + it.s); }
        else if (hh === "isrc") { it.sx = r1(p.x); it.sy = r1(p.y); }
        else if (hh === "isrs") { var hw = Math.max(Math.abs(p.x - it.sx), Math.abs(p.y - it.sy) * it.w / it.h, 3); it.k = Math.round(Math.min(40, Math.max(1, it.w / (2 * hw))) * 100) / 100; }
        else if (hh === "isz") { var ar0 = drag.orig.h / drag.orig.w, nw = Math.max(10, p.x - it.x); it.w = r1(nw); it.h = r1(e.shiftKey ? Math.max(10, p.y - it.y) : nw * ar0); }
        else if (hh[0] === "v" && it.arc && it.pts.length >= 3) { var qv2 = snapPt(p), O = drag.orig.pts, on = O.length, vi = +hh.slice(1), A0 = vi === 0 ? [qv2.x, qv2.y] : O[0], B0 = vi === on - 1 ? [qv2.x, qv2.y] : O[on - 1], M0 = vi !== 0 && vi !== on - 1 ? [qv2.x, qv2.y] : O[(on - 1) / 2 | 0];
          var np = vi === 0 || vi === on - 1 ? arcKeepR(O, A0, B0) : arcThrough(A0, M0, B0); if (np) { it.pts = np; arcStatus(it); } }
        else if (hh[0] === "v") { var qv = snapPt(p); it.pts[+hh.slice(1)] = [qv.x, qv.y]; }
        else if (hh[0] === "m" && /^m\d+$/.test(hh) && it.pts) { var qm = snapPt(p, { skip: it.id }), mi = +hh.slice(1) + 1; it.pts.splice(mi, 0, [qm.x, qm.y]); vSel = { id: it.id, i: mi }; }
        replaceItem(it); renderContent(); return;
      case "xrot":
        var da = (Math.atan2(p.y - drag.cy, p.x - drag.cx) - drag.a0) * 180 / Math.PI, st = e.shiftKey ? 15 : 1; da = Math.round(da / st) * st;
        drag.orig.forEach(function (o) { replaceItem(rotateItem(o, drag.cx, drag.cy, da)); }); syncLeaders(); renderContent(); status("Rotated " + ((da % 360 + 540) % 360 - 180) + "°" + (e.shiftKey ? "" : ". Hold Shift for 15° steps.")); return;
      case "xs":
        var fx = (p.x - drag.ax) / ((drag.cx - drag.ax) || 1), fy = (p.y - drag.ay) / ((drag.cy - drag.ay) || 1);
        if (!e.shiftKey) { var uf = Math.max(0.05, (fx + fy) / 2); fx = fy = uf; } else { fx = Math.max(0.05, fx); fy = Math.max(0.05, fy); }
        drag.orig.forEach(function (o) { replaceItem(scaleItem(o, drag.ax, drag.ay, fx, fy)); }); renderContent(); status("Scale ×" + (+fx.toFixed(2)) + (fx !== fy ? " by ×" + (+fy.toFixed(2)) : "")); return;
      case "mappan": mapPanning = true; var mf = mapFrame(), mpm = doc().map, dv = unrotS({ cx: 0, cy: 0, rot: mf.rot }, p.x - drag.start.x, p.y - drag.start.y); mpm.e = Math.round(drag.e0 - dv.x * mf.mu); mpm.n = Math.round(drag.n0 + dv.y * mf.mu); renderAll(); return;
      case "zpan": panBy(e.clientX - drag.cx, e.clientY - drag.cy, drag.v); return;
      case "inset0": case "mapsect":
        drag.cur = p; gLive.innerHTML = drag.type === "inset0" ? '<rect x="' + r1(Math.min(p.x, drag.start.x)) + '" y="' + r1(Math.min(p.y, drag.start.y)) + '" width="' + r1(Math.abs(p.x - drag.start.x)) + '" height="' + r1(Math.abs(p.y - drag.start.y)) + '" fill="rgba(11,79,108,0.06)" stroke="#0b4f6c" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>' : ln(drag.start.x, drag.start.y, p.x, p.y, "#b84a32", 2, "dashed");
        if (drag.type === "mapsect") status("Section " + fmtM(toM(dist(drag.start, p))) + " long. Let go to draw it.");
        return;
      case "mapbox": drag.cur = p; gLive.innerHTML = '<rect x="' + r1(Math.min(p.x, drag.start.x)) + '" y="' + r1(Math.min(p.y, drag.start.y)) + '" width="' + r1(Math.abs(p.x - drag.start.x)) + '" height="' + r1(Math.abs(p.y - drag.start.y)) + '" fill="rgba(11,79,108,0.06)" stroke="#0b4f6c" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>'; return;
      case "imove": var im = imgById(drag.orig.id); im.x = r1(drag.orig.x + p.x - drag.start.x); im.y = r1(drag.orig.y + p.y - drag.start.y); updImg(im); renderUI(); return;
      case "ih":
        var im2 = imgById(sel.id), o = drag.orig;
        if (drag.h === "isc") {
          /* scale about the top-left corner so that corner stays put */
          var ra = (o.rot || 0) * Math.PI / 180, rc = Math.cos(ra), rs = Math.sin(ra), tlx = o.x - (o.w / 2) * rc + (o.h / 2) * rs, tly = o.y - (o.w / 2) * rs - (o.h / 2) * rc;
          var f = Math.max(0.05, Math.hypot(p.x - tlx, p.y - tly) / Math.hypot(o.w, o.h)); im2.w = o.w * f; im2.h = o.h * f;
          im2.x = r1(tlx + (im2.w / 2) * rc - (im2.h / 2) * rs); im2.y = r1(tly + (im2.w / 2) * rs + (im2.h / 2) * rc);
        }
        else { var ang = Math.atan2(p.y - o.y, p.x - o.x) * 180 / Math.PI + 90; if (e.shiftKey) ang = Math.round(ang / 15) * 15; im2.rot = r1(((ang % 360) + 360) % 360); }
        updImg(im2); renderUI(); return;
    }
  });
  window.addEventListener("pointerup", function () {
    if (snapHit) { snapHit = null; showSnap(); }
    if (trm && trm.down && !drag) { var tr0 = trm; trm = null; if (tr0.fence) trimFence(tr0.start, tr0.cur, trmExt(tr0.shift)); else if (!tr0.it) status("Click right on a line or shape to " + (trmExt(tr0.shift) ? "extend" : "trim") + " it, or drag across several."); else if (trimAt(tr0.it, tr0.start, trmExt(tr0.shift))) { renderAll(); status((trmExt(tr0.shift) ? "Extended" : "Trimmed") + ". Ctrl+Z undoes it."); } trmHov = null; renderLive(); return; }
    if (ofs && ofs.down && !drag) { ofs.down = false; if (ofs.dragged && ofs.cur) ofsPlace(ofs.cur); else ofsStatus(); return; } /* dragged out from the item: placed where it was let go; a plain click waits for the side */
    if (!drag) { if (!spaceDown) stage.classList.remove("sk-panning"); return; }
    if (drag.type === "seg" && !drag.click && !drag.align && Math.hypot(drag.temp.x2 - drag.temp.x1, drag.temp.y2 - drag.temp.y1) < 6) { drag.click = true; status("Now click where it ends. Esc cancels."); return; } /* click, move, click: the same as dragging it out */
    var d = drag; drag = null; if (d.click) status("");
    switch (d.type) {
      case "pen": d.el.remove(); addItem(d.item); backToSelect(); return;
      case "mappan": mapPanning = false; mapKeyV = ""; renderAll(); persist(); afterMapMove(); mapStatus("Map moved to " + doc().map.e + ", " + doc().map.n + "."); return;
      case "zpan": if (!spaceDown) stage.classList.remove("sk-panning"); return; /* middle-button pan done: drop the grab hand so the tool cursor comes back */
      case "inset0": gLive.innerHTML = ""; if (d.cur) (d.blank ? makeWindow : makeInset)(d.start, d.cur); return;
      case "mapsect": gLive.innerHTML = ""; setMapMode("sect"); if (d.cur && dist(d.cur, d.start) > 20) { var sa = d.start, sb = d.cur; getFine(function (g) { makeSection(sa, sb, g); }); } else mapStatus("Drag a line across the map for the section."); return;
      case "mapbox": gLive.innerHTML = ""; if (d.cur && Math.abs(d.cur.x - d.start.x) > 20 && Math.abs(d.cur.y - d.start.y) > 20) { doc().map.box = [r1(d.start.x), r1(d.start.y), r1(d.cur.x), r1(d.cur.y)]; persist(); renderAll(); afterMapMove(); } setMapMode("box"); return;
      case "marquee": gLive.innerHTML = ""; if (d.cur && Math.abs(d.cur.x - d.start.x) + Math.abs(d.cur.y - d.start.y) > 4) setSel(d.base.concat(inBox(d.start, d.cur))); else if (!d.add) setSel([]); return;
      case "veg0": var vt = d.temp; drag = null; delete vt.id; var vit = base("veg", {}); for (var vq in vt) vit[vq] = vt[vq]; renderLive(); selectAfterCreate(addItem(vit)); return;
      case "seg": renderLive();
        if (d.align && Math.hypot(d.temp.x2 - d.temp.x1, d.temp.y2 - d.temp.y1) < 6) { /* a click on a line or shape: the slope marker follows it */
          var alI = byId(d.align), alP = alI && alignPts(alI); gLive.innerHTML = "";
          if (!alP) { status("A slope marker can follow a line, polyline, curve, arc, rectangle or circle. Click one of those, or drag to draw a straight one."); return; }
          selectAfterCreate(addItem(base("slope", { pts: alP, s: 1, side: 1 }))); status("Slope marker along the " + itemName(alI).toLowerCase() + ". Use Flip side if the ticks hang the wrong way."); return;
        }
        if (Math.hypot(d.temp.x2 - d.temp.x1, d.temp.y2 - d.temp.y1) < 6) return; var it = addItem(d.temp); if (it.type !== "line") selectAfterCreate(it); else backToSelect(); if (it.type === "udl" || it.type === "dim") setTimeout(function () { var el = $("skp-label"); if (el) el.focus({ preventScroll: true }); }, 0); return;
      case "hatch0":
        if (hatchBy === "pick") { pickHatch(d.raw || d.start); return; }
        if (hatchBy === "outline") { outlineHatch(d.raw || d.start); return; }
        pend = { pts: [[d.start.x, d.start.y]], cur: d.start }; renderLive(); return;
      case "hatchR": renderLive(); var w = Math.abs(d.temp.pts[2][0] - d.temp.pts[0][0]), h = Math.abs(d.temp.pts[2][1] - d.temp.pts[0][1]); if (w > 4 && h > 4) selectAfterCreate(addItem(d.temp)); return;
      case "leader": renderLive(); selectAfterCreate(addItem(d.temp)); focusText(); return;
      case "legw": commit(); renderUI(); return;
      default:
        if (d.type === "move" && d.orig && d.orig.type === "clab") { var cl = byId(d.orig.id), cf2 = cl && nearContour({ x: cl.x, y: cl.y }, 4); if (cf2) { cl.x = r1(cf2.x); cl.y = r1(cf2.y); cl.ang = r1(cf2.ang); renderContent(); } } /* a moved contour label settles back onto the nearest contour, turned to follow it */
        commit(); renderProps();
    }
  });
  window.addEventListener("pointercancel", function () { if (drag && drag.el) drag.el.remove(); drag = null; renderLive(); if (before !== null) commit(); });
  svg.addEventListener("dblclick", function (e) {
    if (pend) { e.preventDefault(); if (pend.poly) finishPoly(); else finishHatch(); return; }
    var g = e.target.closest("[data-id]"); if (!g || !svg.contains(g)) { var hitEl = document.elementFromPoint(e.clientX, e.clientY); g = hitEl && hitEl.closest && hitEl.closest("[data-id]"); } /* the item may have been redrawn between the two clicks */
    if (!g && tool[mode] === "select") { var pw = world(e), inL = function (b) { return b && pw.x >= b.x && pw.x <= b.x + b.w && pw.y >= b.y && pw.y <= b.y + b.h; }; if (inL(legBox.map) || inL(legBox.frame)) { e.preventDefault(); openLeg(); return; } } /* double-click the legend: its editor */
    if (g) { var it = byId(g.dataset.id); if (it && (it.type === "text" || it.type === "leader") && !locked(it)) { selectItem(it); focusText(); return; }
      if (it && !locked(it) && tool[mode] === "select") { setSel([it]); ctxMenu(e); } } /* double-click anything else: its formatting window, where you clicked */
  });

  document.addEventListener("keydown", function (e) {
    if (view.hidden) return;
    var tag = (e.target.tagName || "").toLowerCase(), typing = tag === "textarea" || e.target.isContentEditable || (tag === "input" && !/^(checkbox|radio|button|color|range|submit|reset)$/.test(e.target.type));
    if (typing) return;
    if (tag === "input" || tag === "select") { if (!((e.key === "Delete" || e.key === "Backspace") && sel)) return; } /* a focused checkbox or list still lets Delete or Backspace remove the selection */
    var mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (e.key === " " && !mod) { if (!spaceDown) { spaceDown = true; stage.classList.add("sk-panning"); } e.preventDefault(); return; }
    if (tool[mode] === "offset" && !mod && !e.altKey && /^[0-9.]$/.test(e.key)) { var odi = $("skp-odist"); if (odi) { e.preventDefault(); odi.focus(); odi.value = e.key === "." ? "0." : e.key; status("Offset distance: type it and press Enter."); return; } } /* as in CAD: just type the distance */
    if (!mod && (e.key === "0" || e.key === "Home")) { e.preventDefault(); fitView(); return; }
    if (!mod && (e.key === "+" || e.key === "=" || e.key === "-")) { var sr0 = stage.getBoundingClientRect(); e.preventDefault(); zoomAt({ x: sr0.left + sr0.width / 2, y: sr0.top + sr0.height / 2 }, e.key === "-" ? 1.25 : 0.8); return; }
    if (e.key === "Enter" && pend) { e.preventDefault(); if (pend.poly) finishPoly(); else finishHatch(); return; }
    if ((e.key === "f" || e.key === "F") && !mod && !e.altKey) { e.preventDefault(); setFull(!isFull()); return; }
    if (e.key === "Escape" && app.classList.contains("sk-full") && !pend && !sel) { setFull(false); return; }
    if (e.key === "Escape" && drag && drag.click) { drag = null; gLive.innerHTML = ""; status("Cancelled."); return; }
    if (tool[mode] === "trim" && (trmPick || trmEdges.length) && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); trmCmd(e.key === "Enter" && trmPick ? "done" : "all"); return; }
    if (e.key === "Escape" && cal) { cal = null; renderLive(); renderProps(); status(calHint()); return; }
    if (e.key === "Escape" && ofs) { ofs = null; renderLive(); status(ofsHint()); return; }
    if (e.key === "Escape" && mapMode) { setMapMode(mapMode); mapStatus(""); return; }
    if (e.key === "Escape" && fmtSrc) { endFmt(); return; }
    if (e.key === "Escape") { if (pend) { pend = null; renderLive(); } else selectItem(null); return; }
    if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); if (!doc().showDraw) return; setTool("select"); setSel(doc().items.filter(function (x) { return !locked(x); })); return; }
    if (mod && e.key.toLowerCase() === "c") { if (copySel()) e.preventDefault(); return; }
    if (mod && e.key.toLowerCase() === "x") { if (copySel()) { e.preventDefault(); begin(); deleteSel(); commit(); renderProps(); } return; }
    if (mod && e.key.toLowerCase() === "v") return; /* handled by the paste event, which can also carry a screenshot */
    if (mod && (e.key === "]" || e.key === "[")) { e.preventDefault(); orderSel(e.key === "]" ? (e.shiftKey ? "front" : "fwd") : (e.shiftKey ? "back" : "bwd")); return; }
    if (mod && e.key.toLowerCase() === "d") { var dl = selList(); if (dl.length) { e.preventDefault(); syncLeaders(); paste(clone(dl), GRID); } return; }
    if (sel && sel.k !== "img" && /^Arrow/.test(e.key)) { /* nudge the selection */
      var nl = selList(); if (!nl.length || nl.some(locked)) return; e.preventDefault();
      var st = (e.shiftKey ? 5 : 1) * (kitOn() && doc().snap ? GRID : 4), ddx = e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0, ddy = e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0;
      begin(); nl.forEach(function (o) { replaceItem(shifted(o, ddx, ddy)); }); commit(); return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && pend && pend.pts && pend.pts.length > 1 && !pend.adim && !pend.arc) { e.preventDefault(); pend.pts.pop(); renderLive(); status("Last point taken off. Keep clicking to carry on, or press Backspace again."); return; } /* while drawing a polyline, polygon or curve */
    if ((e.key === "Delete" || e.key === "Backspace") && sel && sel.k === "item" && vSel && vSel.id === sel.id && delVertex(byId(sel.id), vSel.i)) { e.preventDefault(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && sel) {
      e.preventDefault(); begin();
      if (sel.k === "img") { if (!doc().lockUnder) doc().under = doc().under.filter(function (x) { return x.id !== sel.id; }); sel = null; }
      else deleteSel();
      commit(); renderProps();
    }
  });

  /* ---------- Xref (image under the drawing) ---------- */
  function addImageFile(file, asItem) {
    if (!file || !/^image\//.test(file.type)) { status("That file isn't an image."); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height)), cw = Math.round(img.width * sc), ch = Math.round(img.height * sc);
        var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch; var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cw, ch); cx.drawImage(img, 0, 0, cw, ch);
        var src = cv.toDataURL("image/jpeg", 0.85), G = geo(), f;
        if (asItem) { /* a picture or screenshot placed on the drawing like any other item */
          if (/png/.test(file.type) && cw * ch < 1.2e6) { var png = cv.toDataURL("image/png"); if (png.length < src.length * 1.6) src = png; }
          f = Math.min(G.inner.w * 0.45 / cw, G.inner.h * 0.45 / ch);
          var ni = base("image", { src: src, x: r1(G.inner.x + G.inner.w / 2 - cw * f / 2), y: r1(G.inner.y + G.inner.h / 2 - ch * f / 2), w: r1(cw * f), h: r1(ch * f) });
          addItem(ni); setTool("select"); selectItem(ni); status("Image added to the drawing. Drag to move it and the square handle to resize (Shift to stretch). It stays in this browser."); return;
        }
        f = Math.min(G.inner.w * 0.8 / cw, G.inner.h * 0.8 / ch);
        var im = { id: newId("u"), src: src, x: r1(G.inner.x + G.inner.w / 2), y: r1(G.inner.y + G.inner.h / 2), w: r1(cw * f), h: r1(ch * f), rot: 0, op: 0.5 };
        begin(); doc().under.push(im); doc().showUnder = true; doc().lockUnder = false; commit();
        setTool("select"); sel = { k: "img", id: im.id }; renderUI(); renderProps();
        status("Xref added behind the drawing. Drag to place it, then tick Lock xref. It stays in this browser and isn't uploaded.");
      };
      img.onerror = function () { status("Couldn't read that image."); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  /* Browsers drop full screen when the file picker opens. Keep the sketch filling the window while it is open,
     then go back to true full screen once a file is picked or the picker is closed. */
  var xrefFull = false;
  function xrefBack() { if (!xrefFull) return; xrefFull = false; if (document.fullscreenElement === app || !app.classList.contains("sk-full") || !app.requestFullscreen) return; app.requestFullscreen().then(function () { app.classList.remove("sk-full"); afterFull(); }).catch(function () {}); }
  /* One button for pictures: the Xref button asks whether the picture goes under the drawing to trace over,
     or onto the drawing as an object (this replaced the separate Add image tool). */
  var xrefPop = document.createElement("div"); xrefPop.className = "sk-xrefpop"; xrefPop.hidden = true; xrefPop.setAttribute("role", "menu");
  /* With an xref on the sheet, the same button also shows, hides, locks, selects and removes it. */
  function xrefMenu() {
    var d = doc(), has = d.under.length > 0, I = function (path) { return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>"; };
    var row = function (k, icon, label, tip, role, on, cls) { return '<button type="button" role="' + (role || "menuitem") + '"' + (role ? ' aria-checked="' + !!on + '"' : "") + ' data-xr="' + k + '" class="sk-xr-row' + (cls ? " " + cls : "") + '" title="' + tip + '">' + I(icon) + "<span>" + label + "</span>" + (role ? '<i class="sk-xr-ck" aria-hidden="true">' + (on ? "✓" : "") + "</i>" : "") + "</button>"; };
    xrefPop.innerHTML = (has ? '<div class="sk-xr-h">Xref</div>' +
        row("show", '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', "Show", "Show or hide the xref under the drawing", "menuitemcheckbox", d.showUnder) +
        row("lock", '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', "Lock", "Lock it so it can't be picked or moved", "menuitemcheckbox", d.lockUnder) +
        row("sel", '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>', "Move, resize, rotate", "Select it, with handles to move, resize and rotate") +
        row("del", '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', "Remove", "Remove the xref" + (d.under.length > 1 ? "s" : "") + " from this sheet (undo brings it back)", "", false, "sk-xr-del") +
        '<div class="sk-xr-sep"></div>' : "") +
      row("under", '<path d="M4 7l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4" stroke-dasharray="2.2 2"/>', has ? "Add another xref" : "Xref to trace over", "Sits faded under the drawing, to trace over") +
      row("item", '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>', "Picture on the drawing", "An object you can move, resize, lock and export");
  }
  function xrefAct(k) {
    var d = doc(), flip = function (id) { var c = $(id); c.checked = !c.checked; c.dispatchEvent(new Event("change", { bubbles: true })); };
    xrefPop.hidden = true;
    if (k === "show") { flip("sk-show-under"); status(d.showUnder ? "Xref shown." : "Xref hidden."); }
    else if (k === "lock") { flip("sk-lock-under"); status(d.lockUnder ? "The xref is locked." : "The xref is unlocked: click it to move, resize or rotate it."); }
    else if (k === "sel") { var im = d.under[d.under.length - 1]; if (!im) return; if (!d.showUnder) flip("sk-show-under"); if (d.lockUnder) flip("sk-lock-under"); setTool("select"); sel = { k: "img", id: im.id }; renderUI(); renderProps(); status("Xref selected. Drag it to move, the square handle to resize and the round one to rotate. Lock it from the Xref button when it's in place."); }
    else if (k === "del") { if (!d.under.length) return; begin(); d.under = []; commit(); if (sel && sel.k === "img") sel = null; underKey = ""; renderAll(); renderProps(); status("Xref removed. Undo brings it back."); }
    syncXrefBtn();
  }
  function syncXrefBtn() { var b = $("sk-img-btn"), d = doc(); if (b) b.setAttribute("aria-pressed", d.under.length > 0 && d.showUnder !== false); }
  app.appendChild(xrefPop);
  function pickXref(asItem) { xrefPop.hidden = true; xrefFull = document.fullscreenElement === app || app.classList.contains("sk-full"); if (xrefFull) window.addEventListener("focus", function () { setTimeout(xrefBack, 0); }, { once: true }); $(asItem ? "sk-img2" : "sk-img").click(); }
  $("sk-img-btn").addEventListener("click", function () {
    if (isMob()) { pickXref(false); return; }
    if (!xrefPop.hidden) { xrefPop.hidden = true; return; }
    xrefMenu(); xrefPop.hidden = false; var r = this.getBoundingClientRect(), pw = xrefPop.offsetWidth, ph = xrefPop.offsetHeight;
    var tbr = $("sk-tbar").getBoundingClientRect(), lx = tbr.width < 300 && r.right <= tbr.right + 1 ? tbr.right : r.right; xrefPop.style.left = Math.max(8, Math.min(lx + 8, innerWidth - pw - 8)) + "px"; xrefPop.style.top = Math.max(8, Math.min(r.top, innerHeight - ph - 8)) + "px";
    var f0 = xrefPop.querySelector("button"); if (f0) f0.focus({ preventScroll: true });
  });
  xrefPop.addEventListener("click", function (e) { var b = e.target.closest("[data-xr]"); if (!b) return; var k = b.dataset.xr; if (k === "under" || k === "item") pickXref(k === "item"); else xrefAct(k); });
  $("sk-img-btn").addEventListener("contextmenu", function (e) { if (isMob()) return; e.preventDefault(); this.click(); });
  document.addEventListener("pointerdown", function (e) { if (!xrefPop.hidden && !xrefPop.contains(e.target) && !e.target.closest("#sk-img-btn")) xrefPop.hidden = true; }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") xrefPop.hidden = true; });
  $("sk-img").addEventListener("change", function () { if (this.files[0]) addImageFile(this.files[0]); this.value = ""; xrefBack(); });
  $("sk-img").addEventListener("cancel", xrefBack);
  $("sk-img2").addEventListener("change", function () { if (this.files[0]) addImageFile(this.files[0], true); this.value = ""; xrefBack(); });
  $("sk-img2").addEventListener("cancel", xrefBack);
  /* paste: a copied screenshot or picture becomes an image item; otherwise items copied in the sketch pad */
  document.addEventListener("paste", function (e) {
    if (view.hidden) return; var tag = (e.target.tagName || "").toLowerCase(); if (tag === "input" || tag === "textarea") return;
    var fl = e.clipboardData && Array.prototype.filter.call(e.clipboardData.items || [], function (x) { return x.kind === "file" && /^image\//.test(x.type); })[0];
    if (fl) { e.preventDefault(); addImageFile(fl.getAsFile(), true); return; }
    if (clip) { e.preventDefault(); pasteN++; paste(clip, GRID * pasteN); }
  });
  stage.addEventListener("dragover", function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") > -1) { e.preventDefault(); $("sk-drop").hidden = false; } });
  stage.addEventListener("dragleave", function (e) { if (!stage.contains(e.relatedTarget)) $("sk-drop").hidden = true; });
  stage.addEventListener("drop", function (e) { e.preventDefault(); $("sk-drop").hidden = true; var f = e.dataTransfer.files[0]; if (f) addImageFile(f); });

  /* ---------- Export ---------- */
  /* Strict XML (what an exported SVG, and the image the PNG and PDF are drawn from, must be) refuses a tag that sets
     the same attribute twice, which browsers forgive on screen. Keep the last one, as the screen does. */
  function dedupeAttrs(str) {
    return str.replace(/<([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")+)\s*(\/?)>/g, function (all, tag, attrs, sl) {
      var seen = {}, list = [], re = /\s+([\w:-]+)="([^"]*)"/g, m, dup = false;
      while ((m = re.exec(attrs))) { if (seen[m[1]] != null) { list[seen[m[1]]] = null; dup = true; } seen[m[1]] = list.length; list.push(" " + m[1] + '="' + m[2] + '"'); }
      return !dup ? all : "<" + tag + list.filter(Boolean).join("") + (sl ? "/" : "") + ">";
    });
  }
  function exportSvg() { return dedupeAttrs(exportSvg0()); }
  function exportSvg0() {
    var d = doc(), G = geo(), c = contentStr(true);
    return '<svg xmlns="' + NS + '" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + G.W + '" height="' + G.H + '" viewBox="0 0 ' + G.W + " " + G.H + '">' +
      "<defs>" + (d.grid ? gridDefs() : "") + c.defs + "</defs>" + '<rect width="' + G.W + '" height="' + G.H + '" fill="#fff"/>' +
      '<g id="sk-mapg">' + mapStr(true) + "</g>" + (d.showUnder ? underStr() : "") + (d.grid ? gridStr() : "") + (d.showDraw ? c.s : "") + frameStr(true) + "</svg>";
  }
  function onSheet(i, fn) { var keep = S.cur; S.cur = i; try { return fn(); } finally { S.cur = keep; } }
  function fname(ext, all) { var t = doc().tb, s = all ? (t.project || "sketches") : [t.ref, t.title].filter(Boolean).join(" "); s = s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-"); return (s || "sketch") + "." + ext; }
  function download(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  /* Draws an exported sheet onto a canvas at the given scale, then hands back a blob of the chosen type. */
  function raster(svgStr, W, Hh, sc, type, q, cb) {
    var img = new Image(), url = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml" }));
    img.onload = function () { var cv = document.createElement("canvas"); cv.width = Math.round(W * sc); cv.height = Math.round(Hh * sc); var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); cv.toBlob(function (b) { cb(b, cv.width, cv.height); }, type, q); };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }
  function toPng(cb) { var G = geo(); raster(exportSvg(), G.W, G.H, fitSc(G.W, G.H, 2), "image/png", undefined, cb); }
  /* Browsers cap the size of a canvas (Safari and iPads at about 16.7 million pixels), so a big sheet is drawn at
     a scale that fits, and PDF pages are built from bands, each its own canvas, to keep full detail on A2 to A0. */
  var MAXPX = 16e6;
  function fitSc(W, Hh, sc) { return Math.min(sc, Math.sqrt(MAXPX / (W * Hh))); }
  function bandSvg(svgStr, W, y0, bh) { return svgStr.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*" viewBox="[^"]*"/, '<svg$1 width="' + W + '" height="' + bh + '" viewBox="0 ' + y0 + " " + W + " " + bh + '"'); }
  function rasterBands(svgStr, W, Hh, sc, cb) {
    var bh = Math.max(50, Math.floor(MAXPX * 0.75 / (W * sc * sc))), n = Math.ceil(Hh / bh), out = [], k = 0;
    (function next() {
      if (k >= n) return cb(out);
      var y0 = k * bh, h0 = Math.min(bh, Hh - y0); k++;
      raster(bandSvg(svgStr, W, y0, h0), W, h0, sc, "image/jpeg", 0.92, function (b, w, h) {
        if (!b) return sc > 1.1 ? rasterBands(svgStr, W, Hh, Math.max(1, sc * 0.6), cb) : cb(null); /* try again smaller */
        b.arrayBuffer().then(function (ab) { out.push({ bytes: new Uint8Array(ab), w: w, h: h, y0: y0 / Hh, hf: h0 / Hh }); next(); });
      });
    })();
  }
  /* A minimal PDF writer: one A4 page per sheet, each page a full-bleed JPEG of the sheet. No library needed. */
  function buildPdf(pages) {
    var enc = function (str) { var u = new Uint8Array(str.length); for (var i = 0; i < str.length; i++) u[i] = str.charCodeAt(i) & 255; return u; };
    var chunks = [], offs = [], len = 0, nxt = 3, kids = pages.map(function (p) { var o = { po: nxt, co: nxt + 1, io: nxt + 2 }; nxt += 2 + p.bands.length; return o; }), n = nxt - 1;
    function push(u) { chunks.push(u); len += u.length; }
    function obj(i, body, stream) { offs[i] = len; push(enc(i + " 0 obj\n" + body + (stream ? "\nstream\n" : "\nendobj\n"))); if (stream) { push(stream); push(enc("\nendstream\nendobj\n")); } }
    push(enc("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"));
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + kids.map(function (o) { return o.po + " 0 R"; }).join(" ") + "] >>");
    pages.forEach(function (p, i) {
      var K = kids[i], f = function (v) { return (+v.toFixed(3)).toString(); };
      var cs = p.bands.map(function (b, k) { return "q " + f(p.ptW) + " 0 0 " + f(b.hf * p.ptH) + " 0 " + f(p.ptH * (1 - b.y0 - b.hf)) + " cm /Im" + k + " Do Q"; }).join("\n");
      obj(K.po, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + p.ptW + " " + p.ptH + "] /Resources << /XObject << " + p.bands.map(function (b, k) { return "/Im" + k + " " + (K.io + k) + " 0 R"; }).join(" ") + " >> >> /Contents " + K.co + " 0 R >>");
      obj(K.co, "<< /Length " + cs.length + " >>", enc(cs));
      p.bands.forEach(function (b, k) { obj(K.io + k, "<< /Type /XObject /Subtype /Image /Width " + b.w + " /Height " + b.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + b.bytes.length + " >>", b.bytes); });
    });
    var xref = len, x = "xref\n0 " + (n + 1) + "\n0000000000 65535 f \n";
    for (var i = 1; i <= n; i++) x += ("000000000" + offs[i]).slice(-10) + " 00000 n \n";
    push(enc(x + "trailer\n<< /Size " + (n + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n"));
    return new Blob(chunks, { type: "application/pdf" });
  }
  function exportPdf(all, cb) {
    var idx = all ? S.sheets.map(function (s, i) { return i; }) : [S.cur];
    var jobs = idx.map(function (i) { return onSheet(i, function () { var G = geo(); return { svg: exportSvg(), W: G.W, H: G.H, land: doc().orient !== "port", pt: PT[doc().paper] || PT.A4 }; }); });
    var pages = [], j = 0;
    (function next() {
      if (j >= jobs.length) { cb(buildPdf(pages)); return; }
      var jb = jobs[j++];
      rasterBands(jb.svg, jb.W, jb.H, 2.5, function (bands) {
        if (!bands) { cb(null); return; }
        pages.push({ bands: bands, ptW: jb.pt[jb.land ? 0 : 1], ptH: jb.pt[jb.land ? 1 : 0] }); next();
      });
    })();
  }
  /* Before exporting: if the drawing has a legend and some of its line types or hatches aren't in it,
     say which, with a choice to add them, open the legend editor, or export as it is. */
  /* Export is one button with its formats in a drop-down menu */
  var expMenu = document.createElement("div"); expMenu.className = "sk-expmenu"; expMenu.id = "sk-expmenu"; expMenu.setAttribute("role", "menu"); expMenu.hidden = true;
  expMenu.innerHTML = EXPF.map(function (f) { return '<button type="button" role="menuitem" data-f="' + f[0] + '">' + f[1] + "</button>"; }).join("") +
    '<button type="button" role="menuitem" class="sk-exp-sv" data-sv="save" title="Download every sheet as one file you can open here later to carry on">Save sketch file</button><button type="button" role="menuitem" data-sv="open" title="Open a .cpsketch file you saved earlier">Open sketch file…</button>';
  document.body.appendChild(expMenu);
  function expClose() { expMenu.hidden = true; $("sk-export").setAttribute("aria-expanded", "false"); }
  $("sk-export").addEventListener("click", function () {
    if (!expMenu.hidden) return expClose();
    if (expMenu.parentNode !== popHost()) popHost().appendChild(expMenu);
    var r = this.getBoundingClientRect(); expMenu.hidden = false; this.setAttribute("aria-expanded", "true");
    var mh = expMenu.offsetHeight, mw = expMenu.offsetWidth;
    expMenu.style.left = Math.max(8, Math.min(r.left, innerWidth - mw - 8)) + "px";
    expMenu.style.top = (r.bottom + 4 + mh > innerHeight - 8 ? Math.max(8, r.top - 4 - mh) : r.bottom + 4) + "px";
    var cur = expMenu.querySelector('[data-f="' + $("sk-fmt").value + '"]') || expMenu.firstChild; cur.focus();
  });
  expMenu.addEventListener("click", function (e) { var v = e.target.closest("[data-sv]"); if (v) { expClose(); return v.dataset.sv === "save" ? saveSketch() : openSketch(); } var b = e.target.closest("[data-f]"); if (!b) return; $("sk-fmt").value = b.dataset.f; expClose(); startExport(); });
  expMenu.addEventListener("keydown", function (e) {
    var bs = [].slice.call(expMenu.children), i = bs.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); bs[(i + (e.key === "ArrowDown" ? 1 : bs.length - 1)) % bs.length].focus(); }
    else if (e.key === "Escape") { expClose(); $("sk-export").focus(); }
  });
  document.addEventListener("pointerdown", function (e) { if (!expMenu.hidden && !expMenu.contains(e.target) && !e.target.closest("#sk-export")) expClose(); });
  window.addEventListener("resize", expClose);
  function startExport() {
    var d = doc(), off = false; try { off = localStorage.getItem("cp-sketch-legwarn") === "off"; } catch (e) {}
    var inUse = (d.legItems || []).length || mapLegOn(), have = {}; (d.legItems || []).forEach(function (L) { have[legKey(L)] = 1; });
    var miss = inUse && !off ? legFound().filter(function (F) { return !have[legKey(F.L)]; }) : [];
    if (!miss.length) return doExport();
    closeCtx(); closeFly(); var dl = document.createElement("div"); dl.className = "sk-dlg sk-legwarn"; dl.setAttribute("role", "dialog"); dl.setAttribute("aria-label", "Check the legend");
    dl.innerHTML = '<div class="sk-dlg-h"><b>Check the legend before exporting</b><button type="button" class="sk-win-b" data-lw="x" aria-label="Close">×</button></div><p class="small">' + miss.length + " line type" + (miss.length > 1 ? "s or hatches on the drawing aren't" : " or hatch on the drawing isn't") + ' in the legend:</p><div class="sk-lg-list">' +
      miss.map(function (F) { return '<div class="sk-lg-row">' + legSvg(F.L) + '<span class="sk-lg-t">' + esc(legDefault(F.L)) + " <i>(" + esc(Object.keys(F.types).join(", ")) + ")</i></span></div>"; }).join("") +
      '</div><div class="sk-lg-foot" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn" data-lw="add">Add them and export</button><button type="button" class="sk-btn" data-lw="edit">Open the legend editor</button><button type="button" class="sk-btn" data-lw="go">Export as it is</button><label class="sk-check"><input type="checkbox" data-lw="off"> Don\'t check again</label></div>';
    app.appendChild(dl);
    var lwAway = function (e) { if (!dl.isConnected) { document.removeEventListener("pointerdown", lwAway, true); return; } if (!dl.contains(e.target)) { dl.remove(); document.removeEventListener("pointerdown", lwAway, true); } }; /* clicking away cancels, as the × does */
    setTimeout(function () { document.addEventListener("pointerdown", lwAway, true); }, 0);
    dl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lw]"); if (!b || b.tagName === "INPUT") return;
      if (dl.querySelector('input[data-lw="off"]').checked) try { localStorage.setItem("cp-sketch-legwarn", "off"); } catch (er) {}
      dl.remove(); var w = b.dataset.lw;
      if (w === "add") { begin(); d.legItems = (d.legItems || []).concat(miss.map(function (F) { var L = {}; for (var k in F.L) L[k] = F.L[k]; L.t = legDefault(F.L); return L; })); commit(); renderAll(); setTimeout(doExport, 50); }
      else if (w === "edit") openLeg(); else if (w === "go") doExport();
    });
  }
  function doExport() {
    var f = $("sk-fmt").value, G = geo(), fail = function () { status("Couldn't export in this browser. Try SVG instead."); };
    if (f === "svg") return download(new Blob([exportSvg()], { type: "image/svg+xml" }), fname("svg"));
    if (f === "dxf") { try { var dx = exportDxf(); download(new Blob([dx.text], { type: "application/dxf" }), fname("dxf")); status(dx.note); } catch (er) { status("Couldn't build the DXF: " + er.message); } return; }
    status("Preparing your export…"); exportSvg(); var miss = mapMissing;
    if (miss) setTimeout(function () { status(miss + " map tile" + (miss > 1 ? "s hadn't" : " hadn't") + " finished loading, so they're blank in this export. Wait a moment and export again."); }, 1500);
    if (f === "png" || f === "jpeg") { var sc0 = fitSc(G.W, G.H, 2), dpi = Math.round(sc0 * 4 * 25.4); raster(exportSvg(), G.W, G.H, sc0, "image/" + f, 0.92, function (b) { if (!b) return fail(); status(sc0 < 2 ? "Saved at about " + dpi + " dpi: browsers limit how big an image can be. For full detail on a sheet this size, export PDF or SVG." : ""); download(b, fname(f === "jpeg" ? "jpg" : "png")); }); }
    else exportPdf(f === "pdfall", function (b) { if (!b) return fail(); status(f === "pdfall" ? S.sheets.length + " sheets saved as one PDF, each page at its sheet's own paper size." : ""); download(b, fname("pdf", f === "pdfall")); });
  }

  /* ---------- Sketch files: save everything to one file and open it again later ----------
     A .cpsketch file is JSON: { app, format, saved, sketch: { cur, sheets } }. Each sheet carries its items,
     xref images (as data URLs), page settings, title block, legend and map settings, including the contours,
     hillshade and layer features already fetched. format goes up only when old files need converting, so
     a file from an older version always opens; a newer one is refused with a clear message. Nothing is
     uploaded: the file is built and read in this browser. */
  var SKF_APP = "civilcharteredpath-sketch", SKF_VER = 1;
  function saveSketch() {
    var t = doc().tb, nm = (t.project || [t.ref, t.title].filter(Boolean).join(" ") || "sketch").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "sketch";
    var body = JSON.stringify({ app: SKF_APP, format: SKF_VER, saved: new Date().toISOString(), sketch: { cur: S.cur, sheets: S.sheets } });
    download(new Blob([body], { type: "application/json" }), nm + ".cpsketch");
    status(S.sheets.length + " sheet" + (S.sheets.length > 1 ? "s" : "") + " saved to " + nm + ".cpsketch (" + Math.max(1, Math.round(body.length / 1024)) + " KB). Open it from Export, Open sketch file, to carry on.");
  }
  var skfIn = document.createElement("input"); skfIn.type = "file"; skfIn.accept = ".cpsketch,.json,application/json"; skfIn.hidden = true; skfIn.id = "sk-skfile"; app.appendChild(skfIn);
  function openSketch() { skfIn.value = ""; skfIn.click(); }
  function skfSheets(o) {
    if (!o || o.app !== SKF_APP || !o.sketch) throw new Error("This isn't a sketch file from this site.");
    if (!(o.format >= 1)) throw new Error("This sketch file has no version number, so it can't be read.");
    if (o.format > SKF_VER) throw new Error("This file was saved by a newer version of the sketch pad. Reload the page to get the latest version, then open it again.");
    var sh = o.sketch.sheets; if (!Array.isArray(sh) || !sh.length) throw new Error("This sketch file has no sheets in it.");
    return sh.map(function (x, i) {
      if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("Sheet " + (i + 1) + " in this file is damaged.");
      var b = blankSheet(i + 1); for (var k in x) b[k] = x[k];
      if (!Array.isArray(b.items)) b.items = []; if (!Array.isArray(b.under)) b.under = []; if (!b.tb || typeof b.tb !== "object") b.tb = blankSheet(i + 1).tb;
      b.seq = b.items.concat(b.under).reduce(function (m, it) { var q = parseInt(String(it && it.id).replace(/^\D+/, ""), 10); return q >= m ? q + 1 : m; }, +b.seq > 0 ? +b.seq : 1);
      return b;
    });
  }
  function skfApply(sh, cur, add) {
    if (add) { var at = S.sheets.length; S.sheets = S.sheets.concat(sh); S.cur = at; }
    else { S.sheets = sh; S.cur = cur >= 0 && cur < sh.length ? cur : 0; }
    hist = {}; sel = null; pend = null; underKey = ""; mapKeyV = ""; closeCtx(); persist(); renderAll(); syncControls(); renderProps();
  }
  skfIn.addEventListener("change", function () {
    var f = skfIn.files && skfIn.files[0]; skfIn.value = ""; if (!f) return;
    var rd = new FileReader();
    rd.onerror = function () { status("Couldn't read " + f.name + "."); };
    rd.onload = function () {
      var o, sh; try { o = JSON.parse(rd.result); sh = skfSheets(o); } catch (er) { status(er instanceof SyntaxError ? f.name + " isn't a sketch file: it couldn't be read as one." : er.message); return; }
      var cur = +o.sketch.cur || 0, n = sh.length, what = n + " sheet" + (n > 1 ? "s" : "");
      var done = function (add) { skfApply(sh, cur, add); status("Opened " + f.name + ": " + what + (add ? " added after your own." : ".") + (sh.some(function (x) { return x.map; }) ? " Map tiles and layer pictures load again from their sources." : "")); };
      var empty = S.sheets.every(function (x) { return !x.items.length && !x.under.length && !x.map; });
      if (empty) return done(false);
      closeCtx(); closeFly(); var old = app.querySelector(".sk-skfdlg"); if (old) old.remove();
      var dl = document.createElement("div"); dl.className = "sk-dlg sk-skfdlg"; dl.setAttribute("role", "dialog"); dl.setAttribute("aria-label", "Open sketch file");
      dl.innerHTML = '<div class="sk-dlg-h"><b>Open ' + esc(f.name) + '</b><button type="button" class="sk-win-b" data-skf="x" aria-label="Close">×</button></div>' +
        '<p class="small">It has ' + what + (o.saved ? ", saved " + esc(new Date(o.saved).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })) : "") + '. You have ' + S.sheets.length + " sheet" + (S.sheets.length > 1 ? "s" : "") + " open now. Replacing them can't be undone, so save a sketch file of your own first if you need them.</p>" +
        '<div class="sk-lg-foot" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn" data-skf="rep">Replace my sheets</button><button type="button" class="sk-btn" data-skf="add">Add as new sheets</button><button type="button" class="sk-btn" data-skf="save">Save mine first</button><button type="button" class="sk-btn" data-skf="x">Cancel</button></div>';
      app.appendChild(dl); dl.querySelector(".btn").focus();
      dl.addEventListener("click", function (e) {
        var b = e.target.closest("[data-skf]"); if (!b) return; var w = b.dataset.skf;
        if (w === "save") { saveSketch(); return; }
        dl.remove(); if (w === "rep") done(false); else if (w === "add") done(true);
      });
      dl.addEventListener("keydown", function (e) { if (e.key === "Escape") dl.remove(); });
      var skfAway = function (e) { if (!dl.isConnected) { document.removeEventListener("pointerdown", skfAway, true); return; } if (!dl.contains(e.target)) { dl.remove(); document.removeEventListener("pointerdown", skfAway, true); } }; /* clicking away cancels, and changes nothing */
      setTimeout(function () { document.addEventListener("pointerdown", skfAway, true); }, 0);
    };
    rd.readAsText(f);
  });

  /* ---------- Map backdrop: OpenStreetMap tiles and EA LiDAR contours ----------
     The sheet is laid out in British National Grid, grid north up, with the centre of the drawing frame
     at the chosen point and the drawing scale setting metres per sheet unit. OSM tiles (Web Mercator) are
     placed with one affine transform worked out at the centre, which is accurate to well under a pixel
     across a sheet. Contours are traced from an EA 1 m LiDAR DTM grid fetched for the sheet's extent
     (the same service the catchment tool uses) and stored in metres, so they follow scale changes. */
  var mapKeyV = "", tileCache = {}, tilePending = {};
  function RO() { return window.Runoff; }
  function mapFrame() { var d = doc(), G = geo(), mu = (d.dscale || 0) / 4000; return { cx: G.inner.x + G.inner.w / 2, cy: G.inner.y + G.inner.h / 2, mu: mu, inner: G.inner, rot: (d.map && d.map.rot) || 0 }; }
  /* Map rotation: the map is drawn north-up in its own frame, then turned by rot degrees (clockwise) about the
     centre of the drawing frame. rotS takes a map-frame point to the sheet and unrotS back; a sheet rectangle
     needs the map-frame box that covers it once turned. */
  function rotS(F, x, y, sg) { var a = (sg || 1) * F.rot * Math.PI / 180, c = Math.cos(a), s2 = Math.sin(a), dx = x - F.cx, dy = y - F.cy; return { x: F.cx + dx * c - dy * s2, y: F.cy + dx * s2 + dy * c }; }
  function unrotS(F, x, y) { return rotS(F, x, y, -1); }
  function rotBox(F, I) { if (!F.rot) return I; var cs = [[I.x, I.y], [I.x + I.w, I.y], [I.x, I.y + I.h], [I.x + I.w, I.y + I.h]].map(function (q) { return unrotS(F, q[0], q[1]); }), x0 = Math.min.apply(null, cs.map(function (q) { return q.x; })), x1 = Math.max.apply(null, cs.map(function (q) { return q.x; })), y0 = Math.min.apply(null, cs.map(function (q) { return q.y; })), y1 = Math.max.apply(null, cs.map(function (q) { return q.y; })); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
  function mapKey() { var d = doc(), m = d.map; return m ? [m.e, m.n, m.rot || 0, m.legOff, d.legW, d.dscale, d.paper, d.orient, d.tbs, m.show, m.osm, m.base, m.rlab, m.cont, m.op, m.cop, m.clab, m.grey, m.box, m.c ? m.c.lines.length + ":" + m.c.iv + ":" + m.c.oe : "", JSON.stringify(m.on || {}), Object.keys(m.L || {}).map(function (k2) { return k2 + (m.L[k2].f || []).length; }).join(), m.leg, m.legpos, legVer, JSON.stringify(d.legItems || []), m.flow, m.fl ? m.fl.lines.length + ":" + m.fl.oe + ":" + m.fl.on : "", m.hsOn, m.hsUnder, m.hop, m.hs ? m.hs.x0 + ":" + m.hs.yt + ":" + m.hs.w : ""].join("|") : ""; }
  /* contours and vector layers are stored in metres from their own origin, so the map can move under them */
  function cOff(m, c) { return [(c.oe == null ? m.e : c.oe) - m.e, (c.on == null ? m.n : c.on) - m.n]; }
  function mapLayers() { return MAPL.concat(doc().map && doc().map.extra || []); }
  function layerAttr(m) { var seen = {}, out = []; mapLayers().forEach(function (L) { if (m.on && m.on[L.id] && L.attr && !seen[L.attr]) { seen[L.attr] = 1; out.push(L.attr); } }); return out; }
  function mapClipM() { /* the map area in BNG metres */
    var d = doc(), m = d.map, F = mapFrame(), I = rotBox(F, m.box ? { x: Math.min(m.box[0], m.box[2]), y: Math.min(m.box[1], m.box[3]), w: Math.abs(m.box[2] - m.box[0]), h: Math.abs(m.box[3] - m.box[1]) } : F.inner);
    return { x0: m.e + (I.x - F.cx) * F.mu, x1: m.e + (I.x + I.w - F.cx) * F.mu, y0: m.n - (I.y + I.h - F.cy) * F.mu, y1: m.n - (I.y - F.cy) * F.mu, I: I };
  }
  function mapLayersStr(m, F, I, forExport) {
    var o = ""; if (!m.on) return o; m.L = m.L || {};
    mapLayers().forEach(function (L) {
      if (!m.on[L.id]) return;
      if (L.kind === "wms") {
        if (mapPanning) return; /* fetched again when the drag ends */
        /* BGS draws the 1:50k geology only at 1:25,000 or smaller, so ask for no more than about 6 m per pixel */
        var url = wmsUrl(L);
        if (!forExport && !wmsState(L, url)) return;
        var src = tileCache[url] || (forExport ? "" : url); if (!src) { mapMissing++; return; }
        o += '<image href="' + esc(src) + '" x="' + r1(I.x) + '" y="' + r1(I.y) + '" width="' + r1(I.w) + '" height="' + r1(I.h) + '" preserveAspectRatio="none" opacity="' + (m.lop || 0.6) + '"/>';
        return;
      }
      var lay = m.L[L.id]; if (!lay || !lay.f) return; var oO = cOff(m, lay), P = function (q) { return r1(F.cx + (q[0] + oO[0]) / F.mu) + " " + r1(F.cy - (q[1] + oO[1]) / F.mu); };
      o += '<g fill="' + (L.line ? "none" : L.fill || "#3f6fd1") + '" fill-opacity="' + (L.fo || 0.12) + '" fill-rule="evenodd" stroke="' + (L.stroke || "#3f6fd1") + '" stroke-width="' + (L.line ? 1.6 : 1.1) + '"' + (L.dash ? ' stroke-dasharray="' + L.dash + '"' : "") + ' stroke-linejoin="round">';
      lay.f.forEach(function (f) { if (f.p) { var pp = P(f.p).split(" "); o += '<circle cx="' + pp[0] + '" cy="' + pp[1] + '" r="4" fill-opacity="0.85"/>'; return; } o += '<path d="' + f.r.map(function (rg) { return "M" + rg.map(P).join("L") + (L.line ? "" : "Z"); }).join("") + '"/>'; });
      o += "</g>";
      if (lay.f.length <= 200) lay.f.forEach(function (f) { if (f.n && !L.line && f.r && f.r[0] && f.r[0].length > 3) { var c = f.r[0].reduce(function (a, q) { return [a[0] + q[0] / f.r[0].length, a[1] + q[1] / f.r[0].length]; }, [0, 0]), xy = P(c).split(" "); o += txt(+xy[0], +xy[1], f.n.length > 40 ? f.n.slice(0, 39) + "…" : f.n, L.stroke || "#333", 8.5, "middle", ' stroke="#fff" stroke-width="2.5" paint-order="stroke"'); } });
    });
    return o;
  }
  /* ArcGIS feature service query for the map area, in British National Grid, simplified to the drawing scale */
  /* How each layer is doing (loading, how many features, nothing here, or why it failed), shown beside
     its tick box, plus a result line under Add layer for the one just added. */
  var layerSt = {};
  function setLSt(id, st, t) { layerSt[id] = { s: st, t: t }; badges(); }
  function badges() {
    var m = doc().map;
    Array.prototype.forEach.call(app.querySelectorAll("[data-mls]"), function (el) { var id = el.dataset.mls, q = layerSt[id], on = m && m.on && m.on[id] && q; el.className = on ? "sk-mls sk-mls-" + q.s : "sk-mls"; el.textContent = on ? (q.s === "ok" ? "✓ " : q.s === "err" ? "✗ " : "") + q.t : ""; el.title = on && q.why ? q.why : ""; });
  }
  function mlMsg(st, t) { var el = $("sk-mlmsg"); if (!el) return; el.hidden = !t; el.className = "sk-mlmsg sk-mlmsg-" + st; el.textContent = t || ""; if (t && st !== "busy") mapStatus(t); }
  function netWhy(er) { return er && er.name === "TypeError" ? "the service couldn't be reached. It may be offline, need a sign-in, or not let other websites read it" : er && er.name === "SyntaxError" ? "the address didn't return map data" : (er && er.message) || "unknown error"; }
  function fetchLayer(L) {
    var d = doc(), m = d.map; if (!m || !d.dscale) return; var C = mapClipM(), F = mapFrame();
    var url = L.url + "/query?where=1%3D1&geometry=" + [C.x0, C.y0, C.x1, C.y1].map(function (v) { return Math.round(v); }).join(",") + "&geometryType=esriGeometryEnvelope&inSR=27700&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=true&outSR=27700&maxAllowableOffset=" + (+(F.mu * 0.8).toFixed(2)) + "&geometryPrecision=1&resultRecordCount=2000&f=json";
    mapStatus("Fetching " + L.name + "…"); setLSt(L.id, "busy", "loading…"); var sheet = d;
    fetch(url).then(function (r) { if (!r.ok) throw new Error("the service answered " + r.status); return r.json(); }).then(function (j) {
      if (j.error) throw new Error(j.error.message || "the service refused the request");
      var nameF = null; (j.fields || []).some(function (f) { if (/^(name|.*_name|sssi_name|name1)$/i.test(f.name) && f.type === "esriFieldTypeString") { nameF = f.name; return true; } return false; });
      if (j.geometryType === "esriGeometryPolyline" && !L.line) L.line = true;
      (j.features || []).forEach(function (f) { var g = f.geometry; if (g && g.points && g.points.length && g.x == null) { g.x = g.points[0][0]; g.y = g.points[0][1]; } }); /* multipoints, such as listed buildings: drawn at their first point */
      var pts = (j.features || []).filter(function (f) { return f.geometry && f.geometry.x != null; }).slice(0, 3000).map(function (f) { return { n: nameF ? f.attributes[nameF] : null, p: [Math.round((f.geometry.x - m.e) * 10) / 10, Math.round((f.geometry.y - m.n) * 10) / 10] }; });
      var feats = (j.features || []).filter(function (f) { return !(f.geometry && f.geometry.x != null); }).map(function (f) { var g = f.geometry || {}, rings = g.rings || g.paths || []; return { n: nameF ? f.attributes[nameF] : null, r: rings.map(function (rg) { return rg.map(function (q) { return [Math.round((q[0] - m.e) * 10) / 10, Math.round((q[1] - m.n) * 10) / 10]; }); }) }; }).filter(function (f) { return f.r.length; });
      feats = feats.concat(pts);
      if (!sheet.map) return; sheet.map.L = sheet.map.L || {}; sheet.map.L[L.id] = { f: feats, oe: m.e, on: m.n }; persist(); renderAll();
      var okMsg = feats.length ? feats.length + " " + L.name + " feature" + (feats.length > 1 ? "s" : "") + " in the map area." + (j.exceededTransferLimit ? " There are more than this; zoom in to see them all." : "") : "No " + L.name + " in the map area. The layer works, there's just nothing from it here: move the map or check the layer covers this place.";
      mapStatus(okMsg); setLSt(L.id, feats.length ? "ok" : "none", feats.length ? feats.length + (j.exceededTransferLimit ? "+" : "") + " shown" : "none here");
      if (L.announce) { delete L.announce; mlMsg(feats.length ? "ok" : "none", (feats.length ? "Added " + L.name + ": " : "Added " + L.name + ". ") + okMsg.replace(/^No .*? in the map area\./, "Nothing from it in the map area yet.")); }
    }).catch(function (err) { var why = netWhy(err); mapStatus("Couldn't fetch " + L.name + ": " + why + "."); setLSt(L.id, "err", "failed"); layerSt[L.id].why = why; badges(); if (L.announce) { delete L.announce; mlMsg("err", "Added " + L.name + " to the list, but its features didn't load: " + why + "."); } });
  }
  $("sk-maprefresh").addEventListener("click", function () {
    var m = doc().map; if (!m) { status("There's no map on this sheet to refresh."); return; }
    tileCache = {}; tilePending = {}; if (typeof layerSt === "object") for (var lk in layerSt) delete layerSt[lk]; /* fetch everything afresh rather than from what's held */
    mapKeyV = ""; renderAll(); afterMapMove(); status("Refreshing the map: tiles, contours and layers."); mapStatus("Refreshing the map.");
  });
  function refreshLayers() { var m = doc().map; if (!m || !m.on) return; mapLayers().forEach(function (L) { if (m.on[L.id] && L.kind !== "wms" && !L.local) fetchLayer(L); }); }
  function merc(lat, lon, z) { var n = 256 * Math.pow(2, z), la = lat * Math.PI / 180; return [(lon + 180) / 360 * n, (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n]; }
  function cacheTile(url, cb) {
    if (tileCache[url]) { if (cb) cb(null, tileCache[url]); return; }
    if (tilePending[url] || !window.fetch) return; tilePending[url] = 1;
    fetch(url).then(function (r) { if (!r.ok) throw new Error("the service answered " + r.status); return r.blob(); }).then(function (b) {
      if (cb && b.type && !/^image\//.test(b.type)) return b.text().then(function (t) { var mm = /<(?:ows:)?(?:ServiceException|ExceptionText)[^>]*>([\s\S]*?)<\//.exec(t); throw new Error(mm ? "the service said: " + plain(mm[1]).slice(0, 160) : "the service didn't send a map image"); });
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { tileCache[url] = fr.result; res(fr.result); }; fr.readAsDataURL(b); });
    }).then(function (src) { if (cb) cb(null, src); }).catch(function (er) { if (cb) cb(er); }).then(function () { delete tilePending[url]; });
  }
  /* A WMS layer's state: once its image arrives, count the drawn pixels so "nothing here" can be told apart from "shown". */
  function wmsState(L, url) {
    var q = layerSt[L.id]; if (q && q.key === url) return q.s !== "err";
    layerSt[L.id] = { s: "busy", t: "loading…", key: url }; badges();
    cacheTile(url, function (er, src) {
      if (er && er.name === "TypeError") { /* the service may just not allow scripts to read it: try it as a plain image, which the map can still show (exports may leave it out) */
        var pr = new Image(); pr.onload = function () { layerSt[L.id] = { s: "ok", t: "shown", key: url, why: "Shown straight from the service. Its image can't be copied into exports." }; badges(); mapKeyV = ""; renderAll(); };
        pr.onerror = function () { layerSt[L.id] = { s: "err", t: "failed", why: netWhy(er), key: url }; badges(); mapStatus("Couldn't load " + L.name + ": " + netWhy(er) + "."); mapKeyV = ""; renderAll(); }; pr.src = url; return;
      }
      if (er) { layerSt[L.id] = { s: "err", t: "failed", why: netWhy(er), key: url }; badges(); mapStatus("Couldn't load " + L.name + ": " + netWhy(er) + "."); mapKeyV = ""; renderAll(); return; }
      var im = new Image(); im.onload = function () {
        var n = 0; try { var cv = document.createElement("canvas"), w = cv.width = Math.min(256, im.naturalWidth), h = cv.height = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), cx = cv.getContext("2d"); cx.drawImage(im, 0, 0, w, h); var px = cx.getImageData(0, 0, w, h).data; for (var i = 3; i < px.length; i += 4) if (px[i] > 24) n++; } catch (e2) { n = 1; }
        var far = L.maxN && doc().dscale > L.maxN;
        layerSt[L.id] = n ? { s: "ok", t: "shown", key: url } : { s: "none", t: far ? "zoom in" : "none here", why: far ? "The EA only draws this layer at 1:" + L.maxN.toLocaleString("en-GB") + " or larger scales." : "The layer loaded but has nothing in the map area.", key: url };
        badges(); if (!n) mapStatus(L.name + ": " + layerSt[L.id].why); legVer++; mapKeyV = ""; renderAll();
      };
      im.src = src;
    });
    return true;
  }
  var mapMissing = 0;
  function mapArea(m, F) { return m.box ? { x: Math.min(m.box[0], m.box[2]), y: Math.min(m.box[1], m.box[3]), w: Math.abs(m.box[2] - m.box[0]), h: Math.abs(m.box[3] - m.box[1]) } : (F || mapFrame()).inner; }
  function mapStr(forExport) {
    var d = doc(), m = d.map; mapMissing = 0; if (!m || m.show === false || !d.dscale || !RO()) return "";
    var F = mapFrame(), I = mapArea(m, F), o = '<clipPath id="sk-mapclipg' + (forExport ? "x" : "") + '"><rect x="' + I.x + '" y="' + I.y + '" width="' + I.w + '" height="' + I.h + '"/></clipPath><g clip-path="url(#sk-mapclipg' + (forExport ? "x" : "") + ')">';
    var I0 = I; I = rotBox(F, I0); /* the map-frame area that covers the clip once turned */
    if (F.rot) o += '<g transform="rotate(' + r1(F.rot) + " " + r1(F.cx) + " " + r1(F.cy) + ')">';
    var oB = o.length; /* the base map's tiles: kept aside so the hillshade can go under or over them */
    if (m.osm !== false) {
      var ll = RO().bngToWgs(m.e, m.n), z = Math.round(Math.log2(156543.034 * Math.cos(ll.lat * Math.PI / 180) / (F.mu * 1.2))); z = Math.max(8, Math.min(19, z));
      for (var zTry = 0; zTry < 4; zTry++) { /* big sheets (A1, A0): step down a zoom level rather than ask for hundreds of tiles */
      var p1 = RO().bngToWgs(m.e + 200, m.n), p2 = RO().bngToWgs(m.e, m.n + 200), m0 = merc(ll.lat, ll.lon, z), m1 = merc(p1.lat, p1.lon, z), m2 = merc(p2.lat, p2.lon, z);
      var a1 = [m1[0] - m0[0], m1[1] - m0[1]], a2 = [m2[0] - m0[0], m2[1] - m0[1]], det = a1[0] * a2[1] - a2[0] * a1[1], s2 = 200 / F.mu;
      /* world = A · mercator + t, with A taking a1 to (s2, 0) and a2 to (0, -s2) */
      var iv = [[a2[1] / det, -a2[0] / det], [-a1[1] / det, a1[0] / det]], A = [[s2 * iv[0][0], s2 * iv[0][1]], [-s2 * iv[1][0], -s2 * iv[1][1]]];
      var tx = F.cx - (A[0][0] * m0[0] + A[0][1] * m0[1]), ty = F.cy - (A[1][0] * m0[0] + A[1][1] * m0[1]);
      var dA = A[0][0] * A[1][1] - A[0][1] * A[1][0], inv = function (x, y) { x -= tx; y -= ty; return [(A[1][1] * x - A[0][1] * y) / dA, (-A[1][0] * x + A[0][0] * y) / dA]; };
      var cs = [inv(I.x, I.y), inv(I.x + I.w, I.y), inv(I.x, I.y + I.h), inv(I.x + I.w, I.y + I.h)], X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
      cs.forEach(function (c) { X0 = Math.min(X0, c[0]); X1 = Math.max(X1, c[0]); Y0 = Math.min(Y0, c[1]); Y1 = Math.max(Y1, c[1]); });
      /* tile positions go in relative to a local origin: browsers lose precision on huge coordinates */
      var Ox = Math.floor(m0[0]), Oy = Math.floor(m0[1]), ltx = tx + A[0][0] * Ox + A[0][1] * Oy, lty = ty + A[1][0] * Ox + A[1][1] * Oy;
      var t0x = Math.floor(X0 / 256), t1x = Math.floor(X1 / 256), t0y = Math.floor(Y0 / 256), t1y = Math.floor(Y1 / 256);
      if ((t1x - t0x + 1) * (t1y - t0y + 1) <= 120 || z <= 8) break; z--; }
      if ((t1x - t0x + 1) * (t1y - t0y + 1) <= 120) {
        var rlab = m.base === "sat" && m.rlab !== false, mtx = ' transform="matrix(' + [A[0][0], A[1][0], A[0][1], A[1][1], ltx, lty].map(function (v) { return +v.toFixed(6); }).join(" ") + ')"', ro = "";
        o += '<filter id="sk-mapfx' + (forExport ? "x" : "") + '"><feColorMatrix type="saturate" values="0"/></filter><g opacity="' + (m.op || 0.55) + '"' + (m.grey !== false ? ' filter="url(#sk-mapfx' + (forExport ? "x" : "") + ')"' : "") + ' transform="matrix(' + [A[0][0], A[1][0], A[0][1], A[1][1], ltx, lty].map(function (v) { return +v.toFixed(6); }).join(" ") + ')">';
        for (var X = t0x; X <= t1x; X++) for (var Y = t0y; Y <= t1y; Y++) {
          var url = m.base === "sat" ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + Y + "/" + X : "https://tile.openstreetmap.org/" + z + "/" + X + "/" + Y + ".png", src = tileCache[url] || (forExport ? "" : url);
          if (!forExport) cacheTile(url); if (!src) { mapMissing++; continue; }
          o += '<image href="' + src + '" x="' + (X * 256 - Ox) + '" y="' + (Y * 256 - Oy) + '" width="256.6" height="256.6" preserveAspectRatio="none"/>';
          if (rlab) { /* road names over the satellite picture: Esri's transportation reference tiles, drawn at full strength */
            var ru = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/" + z + "/" + Y + "/" + X, rs = tileCache[ru] || (forExport ? "" : ru);
            if (!forExport) cacheTile(ru); if (rs) ro += '<image href="' + rs + '" x="' + (X * 256 - Ox) + '" y="' + (Y * 256 - Oy) + '" width="256.6" height="256.6" preserveAspectRatio="none"/>';
          }
        }
        o += "</g>"; if (ro) o += "<g" + mtx + ">" + ro + "</g>";
      }
    }
    var baseS = o.slice(oB), hsS = ""; o = o.slice(0, oB);
    if (m.hsOn && m.hs) hsS = '<image href="' + m.hs.url + '" x="' + r1(F.cx + (m.hs.x0 - m.e) / F.mu) + '" y="' + r1(F.cy - (m.hs.yt - m.n) / F.mu) + '" width="' + r1(m.hs.w / F.mu) + '" height="' + r1(m.hs.h / F.mu) + '" preserveAspectRatio="none" opacity="' + (m.hop || 0.5) + '"/>';
    o += m.hsUnder ? hsS + baseS : baseS + hsS;
    o += mapLayersStr(m, F, I, forExport);
    if (m.cont !== false && m.c && m.c.lines.length) {
      var cO = cOff(m, m.c), W2 = function (q) { return r1(F.cx + (q[0] + cO[0]) / F.mu) + " " + r1(F.cy - (q[1] + cO[1]) / F.mu); }, idx = m.c.iv * 5, lab = "";
      var anyMajor = m.c.lines.some(function (l) { return Math.abs(l.z / idx - Math.round(l.z / idx)) < 1e-6 && l.p.length > 4; });
      o += '<g opacity="' + (m.cop || 1) + '"><g fill="none" stroke="#8a5a2b" stroke-linejoin="round">';
      m.c.lines.forEach(function (l) {
        var major = Math.abs(l.z / idx - Math.round(l.z / idx)) < 1e-6;
        o += '<path d="M' + l.p.map(W2).join("L") + '" stroke-width="' + (major ? 1.3 : 0.6) + '"/>';
        if (m.clab !== false && (major || !anyMajor) && l.p.length > 4) { var q = l.p[Math.floor(l.p.length / 2)], q2 = l.p[Math.floor(l.p.length / 2) + 1], x = F.cx + (q[0] + cO[0]) / F.mu, y = F.cy - (q[1] + cO[1]) / F.mu, ang = Math.atan2(-(q2[1] - q[1]), q2[0] - q[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
          var lt = String(+l.z.toFixed(2)), lw = tw(lt, 9) + 6; /* each label on a white mask, so the line breaks round it */
          lab += '<g transform="rotate(' + r1(ang) + " " + r1(x) + " " + r1(y) + ')"><rect x="' + r1(x - lw / 2) + '" y="' + r1(y - 6) + '" width="' + r1(lw) + '" height="12" fill="#fff"/><text x="' + r1(x) + '" y="' + r1(y + 3) + '" font-family="' + FONT + '" font-size="9" fill="#8a5a2b" text-anchor="middle">' + lt + "</text></g>"; }
      });
      o += "</g>" + lab + "</g>";
    }
    o += flowStr(m, F);
    if (F.rot) o += "</g>";
    I = I0;
    var attr = credOnBar(doc()) ? "" : mapAttr(m); /* with a scale bar, the credits sit in its box */
    if (m.box) o += '<rect x="' + r1(I.x) + '" y="' + r1(I.y) + '" width="' + r1(I.w) + '" height="' + r1(I.h) + '" fill="none" stroke="#15233a" stroke-width="1.2"/>';
    if (attr) o += txt(I.x + 6, I.y + I.h - 6, attr, "#5a6677", 8, "start", ' stroke="#fff" stroke-width="3" paint-order="stroke"');
    return o + "</g>";
  }
  /* ---------- Map legend ----------
     One entry per layer that is switched on. Vector layers use the colours they're drawn in. For BGS
     geology the units actually showing are found by matching the colours in the fetched map image to
     the BGS service's own renderer (its published key), and listed by their BGS LEX-RCS codes. */
  var bgsRend = {}, bgsUnits = {}, legVer = 0, legImgs = {}, lexN = {}, lexFail = 0;
  /* Unit names from the BGS Lexicon of Named Rock Units (its linked-data pages, in Turtle): the part of a
     LEX-RCS code before the dash is the lexicon code, e.g. PET is the Peterborough Member. */
  function lexName(cd) {
    var lx = String(cd).split("-")[0].toUpperCase(); if (!/^[A-Z0-9]{1,8}$/.test(lx)) return "";
    var q = lexN[lx]; if (q) return q.n || "";
    try { var st = JSON.parse(localStorage.getItem("cp-lex") || "{}"); if (st[lx]) { lexN[lx] = { n: st[lx] }; return st[lx]; } } catch (e) {}
    lexN[lx] = { busy: 1 };
    fetch("https://data.bgs.ac.uk/id/Lexicon/NamedRockUnit/" + lx, { headers: { Accept: "text/turtle" } }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
      var mm = /skos:prefLabel\s+"([^"]+)"(?:@en)?/.exec(t) || /rdfs:label\s+"([^"]+)"/.exec(t); if (!mm) throw 0;
      var nm = mm[1].replace(/\s*\[Obsolete[^\]]*\]/i, "").trim(); lexN[lx] = { n: nm };
      try { var st2 = JSON.parse(localStorage.getItem("cp-lex") || "{}"); st2[lx] = nm; localStorage.setItem("cp-lex", JSON.stringify(st2)); } catch (e) {}
      legVer++; mapKeyV = ""; renderAll();
    }).catch(function () { if (lexN[lx] && lexN[lx].n) return; lexN[lx] = { n: "" }; lexFail = Date.now(); setTimeout(function () { if (lexN[lx] && !lexN[lx].n) delete lexN[lx]; }, 300000); legVer++; mapKeyV = ""; renderAll(); }); /* try again in five minutes */
    return "";
  }
  function legImg(u) { /* the service's own key image: fetched once, measured, then drawn into the legend */
    if (legImgs[u]) return; legImgs[u] = { busy: 1 };
    var done = function (src) { var im = new Image(); im.onload = function () { legImgs[u] = { w: im.naturalWidth, h: im.naturalHeight }; legVer++; mapKeyV = ""; renderAll(); }; im.onerror = function () { legImgs[u] = { w: 0, err: 1 }; }; im.src = src; };
    cacheTile(u, function (er, src) { done(er ? u : src); });
  }
  function mapLegOn() { var d = doc(), m = d.map; return !!(m && m.show !== false && d.dscale && legWant(m) && RO()); }
  /* The map legend follows the layers: it shows once an overlay is on or the legend has entries of your own,
     unless it was turned off in the legend editor (legOff). m.leg is the old "Legend for the layers" tick. */
  function legWant(m) { if (!m || m.legOff) return false; if (m.leg || (doc().legItems || []).length) return true; for (var k in m.on || {}) if (m.on[k]) return true; return false; }
  function legSwatch(L, x, y, sw, lh) { /* a legend entry's sample, drawn with the item renderer so it matches the drawing */
    if (L.kind === "slope") return draw({ type: "slope", x1: r1(x), y1: r1(y + lh - 3), x2: r1(x + sw), y2: r1(y + lh - 3), c: L.c, s: Math.max(0.2, (lh - 5) / 36), side: 1 }); /* ticks rise from a line along the foot of the row */
    if (L.kind === "hatch") return '<defs>' + patDef(L.pat, L.c, L.ps, L.ha) + '</defs>' + draw({ type: "hatch", pts: [[x, y + 2], [x + sw, y + 2], [x + sw, y + lh - 3], [x, y + lh - 3]], pat: L.pat, c: L.c, ps: L.ps, ha: L.ha, bg: L.bg, bo: L.bo, outline: true, w: 1, ls: "solid" });
    return draw({ type: "line", x1: r1(x), y1: r1(y + lh / 2), x2: r1(x + sw), y2: r1(y + lh / 2), c: L.c, w: Math.min(L.w || 2, 8), ls: L.ls || "solid" });
  }
  function legendStr(m, I, forExport) {
    var which = m ? "map" : "frame";
    var rows = [], fs = 10, sw = 22;
    if (!m) m = { legpos: doc().legpos };
    if (m.cont !== false && m.c && m.c.lines.length) rows.push({ kind: "line", c: "#8a5a2b", w: 1.3, t: "Contour, every " + m.c.iv + " m (m AOD)" });
    if (m.flow !== false && m.fl && m.fl.lines.length) rows.push({ kind: "line", c: "#2f7fd6", w: 1.6, t: "Flow line from LiDAR (drains over " + (m.fl.thr >= 10000 ? (m.fl.thr / 10000).toFixed(1) + " ha" : m.fl.thr + " m²") + ")" });
    mapLayers().forEach(function (L) {
      if (!m.on || !m.on[L.id]) return;
      if (L.kind === "wms" && L.leg) {
        rows.push({ kind: "head", t: L.name + " (Environment Agency)" });
        var q = layerSt[L.id], li = legImgs[L.leg];
        if (q && (q.s === "none" || q.s === "err")) rows.push({ kind: "note", t: q.s === "err" ? "Not loaded: " + (q.why || "failed") : q.why || "Nothing in the map area" });
        else if (li && li.w) { var src = tileCache[L.leg] || (forExport ? "" : L.leg); if (src) rows.push({ kind: "img", src: src, w: li.w * 0.8, h: li.h * 0.8, t: "" }); else rows.push({ kind: "note", t: "Key as published by the EA (not included in this export)" }); }
        else { legImg(L.leg); rows.push({ kind: "note", t: "Reading the EA key…" }); }
        return;
      }
      if (L.kind === "wms") {
        var u = bgsUnits[L.id];
        var nm = L.name.replace(/^BGS /, ""); rows.push({ kind: "head", t: nm.charAt(0).toUpperCase() + nm.slice(1) + " geology (BGS 1:50,000)" });
        if (u && u.key === mapClipKey(L)) {
          if (!u.list.length) rows.push({ kind: "note", t: "No mapped units in this area" + (doc().dscale < 25000 ? " (BGS shows it only at 1:25,000 or smaller)" : "") });
          var anyName = false;
          u.list.slice(0, 14).forEach(function (q) { var labs = q.labels.slice(0, 2).map(function (cd) { var nm = lexName(cd); if (nm) anyName = true; return nm ? nm + " (" + cd + ")" : cd; }); rows.push({ kind: "fill", c: q.c, fo: m.lop || 0.6, t: labs.join("; ") + (q.labels.length > 2 ? " …" : "") }); });
          if (u.list.length > 14) rows.push({ kind: "note", t: "+ " + (u.list.length - 14) + " more units" });
        } else rows.push({ kind: "note", t: u && u.err ? "Key unavailable: " + u.err : "Reading the BGS key…" });
        return;
      }
      rows.push(L.line ? { kind: "line", c: L.stroke || "#3f6fd1", w: 1.6, t: L.name } : { kind: "fill", c: L.fill || "#3f6fd1", fo: L.fo || 0.12, st: L.stroke, dash: L.dash, t: L.name });
    });
    (doc().legItems || []).forEach(function (L) { rows.push({ kind: "item", L: L, t: L.t || "" }); });
    if (!rows.length) return "";
    if (rows.some(function (r) { return r.kind === "item" && (r.L.kind === "hatch" || r.L.kind === "slope"); })) sw = 30;
    var w = 0; rows.forEach(function (r) { w = Math.max(w, r.kind === "img" ? r.w : tw(r.t, r.kind === "head" ? fs + 0.5 : r.kind === "note" ? fs - 1.5 : fs, r.kind === "head") + (r.kind === "head" || r.kind === "note" ? 0 : sw + 8)); });
    var lW = doc().legW, W = Math.min(I.w - 20, lW ? Math.max(90, lW) : w + 20);
    var fsOf = function (r) { return r.kind === "head" ? fs + 0.5 : r.kind === "note" ? fs - 1.5 : fs; };
    rows.forEach(function (r) { if (r.kind === "img") return; var av = W - 20 - (r.kind === "line" || r.kind === "fill" || r.kind === "item" ? sw + 8 : 0); r.lines = wrapWords(r.t, Math.max(30, av), fsOf(r), r.kind === "head"); }); /* each row wraps to the legend's width */
    var lh = 15, rh = function (r) { return r.kind === "img" ? r.h + 4 : lh * (r.lines ? r.lines.length : 1); }, H = 26 + rows.reduce(function (a, r) { return a + rh(r); }, 0), pos = m.legpos || "br";
    var x = pos[1] === "l" ? I.x + 10 : I.x + I.w - W - 10, y = pos[0] === "t" ? I.y + 10 : I.y + I.h - H - 22;
    var TB = geo().tb; if (pos === "br" && doc().frame !== false && !TB.off && x + W > TB.x && y + H > TB.y) y = Math.max(I.y + 10, TB.y - H - 10); /* keep clear of the title block */
    var D0 = doc(), G0 = geo(); if (D0.dscale && D0.sbar !== false && pos[0] === "b") { /* and stack above the sheet scale bar, never on it */
      var sbm = /<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)"/.exec(scaleBar(G0, D0)), sbY = sbm ? +sbm[2] : G0.inner.y + G0.inner.h - 40, sbX1 = sbm ? +sbm[1] + +sbm[3] + 8 : G0.inner.x + 516;
      if (x < sbX1 && y + H > sbY) y = Math.max(I.y + 10, sbY - H - 8);
    }
    if (!forExport) legBox[which] = { x: x, y: y, w: W, h: H, right: pos[1] !== "l" }; /* for double-click to open the legend editor */
    var o = '<g><rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(W) + '" height="' + r1(H) + '" fill="#fff" stroke="#15233a" stroke-width="1"/>' + txt(x + 10, y + 16, "LEGEND", "#15233a", fs + 1, "start", ' font-weight="bold"');
    var yc = y + 24;
    rows.forEach(function (r) {
      var yy = yc, tx = x + 10; yc += rh(r);
      if (r.kind === "img") { o += '<image href="' + esc(r.src) + '" x="' + r1(tx) + '" y="' + r1(yy + 2) + '" width="' + r1(r.w) + '" height="' + r1(r.h) + '"/>'; return; }
      if (r.kind === "line") o += '<line x1="' + r1(tx) + '" y1="' + r1(yy + lh / 2) + '" x2="' + r1(tx + sw) + '" y2="' + r1(yy + lh / 2) + '" stroke="' + r.c + '" stroke-width="' + r.w + '"/>';
      if (r.kind === "fill") o += '<rect x="' + r1(tx) + '" y="' + r1(yy + 2) + '" width="' + sw + '" height="' + (lh - 5) + '" fill="' + r.c + '" fill-opacity="' + r.fo + '" stroke="' + (r.st || r.c) + '" stroke-width="' + (r.st ? 1.1 : 0.4) + '"' + (r.dash ? ' stroke-dasharray="' + r.dash + '"' : "") + "/>";
      if (r.kind === "item") o += legSwatch(r.L, tx, yy, sw, lh);
      if (r.kind === "line" || r.kind === "fill" || r.kind === "item") tx += sw + 8;
      (r.lines || [r.t]).forEach(function (ln0, j) { o += txt(tx, yy + lh / 2 + 3.5 + j * lh, ln0, r.kind === "note" ? "#5a6677" : "#15233a", r.kind === "head" ? fs + 0.5 : r.kind === "note" ? fs - 1.5 : fs, "start", r.kind === "head" ? ' font-weight="bold"' : r.kind === "note" ? ' font-style="italic"' : ""); });
    });
    return o + "</g>";
  }
  function wmsUrl(L) { var C = mapClipM(), I = C.I, px = Math.max(2, Math.min(2048, Math.round((C.x1 - C.x0) / Math.max(L.mpp || 6, (C.x1 - C.x0) / 2048)))), py = Math.max(2, Math.round(px * I.h / I.w)); return L.url + "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=" + encodeURIComponent(L.layer) + "&STYLES=&CRS=EPSG:27700&BBOX=" + [C.x0, C.y0, C.x1, C.y1].map(function (v) { return Math.round(v); }).join(",") + "&WIDTH=" + px + "&HEIGHT=" + py + "&FORMAT=image/png&TRANSPARENT=TRUE"; }
  function mapClipKey(L) { return wmsUrl(L); }
  /* Find which BGS units are on the map: colours in the WMS image matched to the service renderer. */
  function updateBgsLegend() {
    var m = doc().map; if (!m || !legWant(m) || !m.on) return;
    mapLayers().forEach(function (L) {
      if (L.kind !== "wms" || !m.on[L.id] || !L.rest) return;
      var key = mapClipKey(L), u = bgsUnits[L.id]; if (u && (u.key === key || u.busy === key)) return;
      bgsUnits[L.id] = { busy: key };
      var fail = function (er) { bgsUnits[L.id] = { key: "", err: er }; legVer++; mapKeyV = ""; renderAll(); };
      var rend = bgsRend[L.id] ? Promise.resolve(bgsRend[L.id]) : fetch(L.rest + "?f=json").then(function (r) { if (!r.ok) throw new Error("BGS answered " + r.status); return r.json(); }).then(function (j) {
        var rd = (j.drawingInfo && j.drawingInfo.renderer) || {}, infos = (rd.uniqueValueInfos || []).slice();
        (rd.uniqueValueGroups || []).forEach(function (gp) { (gp.classes || []).forEach(function (c) { infos.push({ label: c.label || String(((c.values || [])[0] || [])[0] || ""), symbol: c.symbol }); }); }); /* newer services group the classes */
        if (!infos.length) throw new Error("no key in the BGS service");
        return (bgsRend[L.id] = infos.map(function (v) { var c = v.symbol && v.symbol.color || [0, 0, 0, 0]; return { label: v.label || String(v.value), rgb: [c[0], c[1], c[2]] }; }));
      });
      var img = new Promise(function (res, rej) {
        var tries = 0, wait = function () { if (tileCache[key]) return res(tileCache[key]); if (++tries > 60) return rej(new Error("the geology map didn't load")); cacheTile(key); setTimeout(wait, 500); }; wait();
      }).then(function (src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error("couldn't read the geology map")); }; im.src = src; }); });
      Promise.all([rend, img]).then(function (r) {
        var R = r[0], im = r[1], cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        var cx = cv.getContext("2d"); cx.drawImage(im, 0, 0); var px = cx.getImageData(0, 0, cv.width, cv.height).data, cnt = {}, tot = 0, at = {};
        for (var i = 0; i < px.length; i += 4) { if (px[i + 3] < 250) continue; tot++; var k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] === 8) at[k] = i / 4; } /* a pixel well inside each colour, to ask the service about */
        var list = [];
        Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).forEach(function (k) {
          if (cnt[k] < Math.max(12, tot * 0.002)) return; var rr = (k >> 16) & 255, gg = (k >> 8) & 255, bb = k & 255, labs = [];
          R.forEach(function (q) { if (Math.abs(q.rgb[0] - rr) + Math.abs(q.rgb[1] - gg) + Math.abs(q.rgb[2] - bb) <= 6 && labs.indexOf(q.label) < 0) labs.push(q.label); });
          if (labs.length) list.push({ c: "rgb(" + rr + "," + gg + "," + bb + ")", labels: labs, n: cnt[k], at: at[k] != null ? [at[k] % cv.width, Math.floor(at[k] / cv.width)] : null });
        });
        if (mapClipKey(L) !== key) return; bgsUnits[L.id] = { key: key, list: list }; legVer++; mapKeyV = ""; renderAll();
        namesFromService(L); namesFromWms(L, key, list);
      }).catch(function (er) { fail(er.message || "couldn't read the BGS key"); });
    });
  }
  /* Unit names straight from the BGS map service: its features carry the lexicon code and description, so the
     legend can name the units even when the Lexicon site doesn't answer this browser. */
  var namesTried = {};
  function namesFromService(L) {
    var C = mapClipM(), k0 = L.id + ":" + Math.round(C.x0) + ":" + Math.round(C.y0); if (namesTried[k0]) return; namesTried[k0] = 1;
    var url = L.rest + "/query?where=1%3D1&geometry=" + [C.x0, C.y0, C.x1, C.y1].map(Math.round).join("%2C") + "&geometryType=esriGeometryEnvelope&inSR=27700&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=false&resultRecordCount=400&f=json";
    fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var got = 0;
      (j.features || []).forEach(function (f) {
        var a = f.attributes || {}, ks = Object.keys(a), fk = function (re) { for (var i = 0; i < ks.length; i++) if (re.test(ks[i])) return a[ks[i]]; return null; };
        var code = fk(/^LEX$/i) || String(fk(/^LEX_RCS$/i) || "").split("-")[0], nm = fk(/^LEX_D$/i) || fk(/^LEX_?(DESC|NAME)$/i);
        if (code && nm && !(lexN[code] && lexN[code].n)) { lexN[code] = { n: String(nm).replace(/\s*\[Obsolete[^\]]*\]/i, "").trim() }; got++; }
      });
      if (got) { legVer++; mapKeyV = ""; renderAll(); }
    }).catch(function () {});
  }
  /* Unit names from the geology map itself: a WMS GetFeatureInfo at one pixel of each unit's colour returns
     that unit's attributes, LEX_D (its name) among them. Same server as the map image, so if the map shows,
     this works even when the Lexicon site and the feature query don't answer. */
  var wmsNameTried = {};
  function namesFromWms(L, key, list) {
    var W = +(/WIDTH=(\d+)/.exec(key) || [])[1], H = +(/HEIGHT=(\d+)/.exec(key) || [])[1]; if (!W || !H) return;
    list.slice(0, 14).forEach(function (q) {
      if (!q.at) return; var lx = String(q.labels[0]).split("-")[0].toUpperCase(); if (lexN[lx] && lexN[lx].n) return;
      var k1 = key + "|" + q.at.join(","); if (wmsNameTried[k1]) return; wmsNameTried[k1] = 1;
      var u = key.replace("REQUEST=GetMap", "REQUEST=GetFeatureInfo") + "&QUERY_LAYERS=" + encodeURIComponent(L.layer) + "&INFO_FORMAT=text%2Fxml&FEATURE_COUNT=1&I=" + q.at[0] + "&J=" + q.at[1];
      fetch(u).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var get = function (f) { var m1 = new RegExp("\\b" + f + '="([^"]*)"', "i").exec(t) || new RegExp("<(?:\\w+:)?" + f + ">([^<]*)<", "i").exec(t); return m1 ? plain(m1[1]).trim() : ""; };
        var nm = get("LEX_D"), cd = (get("LEX") || get("LEX_RCS").split("-")[0] || lx).toUpperCase(); if (!nm) return;
        nm = nm.replace(/\s*\[Obsolete[^\]]*\]/i, "").trim(); lexN[cd] = { n: nm }; if (cd !== lx && !(lexN[lx] && lexN[lx].n)) lexN[lx] = { n: nm };
        try { var st = JSON.parse(localStorage.getItem("cp-lex") || "{}"); st[cd] = nm; localStorage.setItem("cp-lex", JSON.stringify(st)); } catch (e) {}
        legVer++; mapKeyV = ""; renderAll();
      }).catch(function () {});
    });
  }
  /* marching squares over the terrain grid, joined into polylines and simplified */
  function traceContours(g, iv, e0, n0) {
    var mn = Infinity, mx = -Infinity, i, j; for (i = 0; i < g.z.length; i++) { var v = g.z[i]; if (v === v) { if (v < mn) mn = v; if (v > mx) mx = v; } }
    if (!(mx >= mn)) return null;
    while ((mx - mn) / iv > 150) iv = iv < 1 ? iv * 2 : iv < 5 ? 5 : iv * 2;
    var nx = g.nx, ny = g.ny, out = [], X = function (ii) { return g.x0 + (ii + 0.5) * g.cell - e0; }, Y = function (jj) { return g.y0 + (ny - jj - 0.5) * g.cell - n0; };
    for (var L = Math.ceil(mn / iv) * iv; L <= mx; L += iv) {
      var segs = {}, ends = [];
      var key = function (p) { return Math.round(p[0] * 100) + "," + Math.round(p[1] * 100); };
      for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
        var a = g.z[j * nx + i], b = g.z[j * nx + i + 1], c = g.z[(j + 1) * nx + i + 1], dd = g.z[(j + 1) * nx + i];
        if (a !== a || b !== b || c !== c || dd !== dd) continue;
        var cse = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (dd > L ? 1 : 0); if (!cse || cse === 15) continue;
        var t = function (p, q) { return (L - p) / (q - p); };
        var eT = [X(i) + t(a, b) * g.cell, Y(j)], eR = [X(i + 1), Y(j) - t(b, c) * g.cell], eB = [X(i) + t(dd, c) * g.cell, Y(j + 1)], eL = [X(i), Y(j) - t(a, dd) * g.cell];
        var S2 = { 1: [[eL, eB]], 2: [[eB, eR]], 3: [[eL, eR]], 4: [[eT, eR]], 5: [[eL, eT], [eB, eR]], 6: [[eT, eB]], 7: [[eL, eT]], 8: [[eL, eT]], 9: [[eT, eB]], 10: [[eT, eR], [eL, eB]], 11: [[eT, eR]], 12: [[eL, eR]], 13: [[eB, eR]], 14: [[eL, eB]] }[cse];
        S2.forEach(function (sg) { var k1 = key(sg[0]), k2 = key(sg[1]); (segs[k1] || (segs[k1] = [])).push([k2, sg[1], sg[0]]); (segs[k2] || (segs[k2] = [])).push([k1, sg[0], sg[1]]); });
      }
      /* join */
      var used = {};
      var take = function (k1) { var l = segs[k1]; if (!l) return null; while (l.length) { var s3 = l.pop(); var id = k1 < s3[0] ? k1 + "|" + s3[0] : s3[0] + "|" + k1; if (!used[id]) { used[id] = 1; return s3; } } return null; };
      Object.keys(segs).forEach(function (k0) {
        var first;
        while ((first = take(k0))) {
          var line = [first[2], first[1]], kk = first[0], nxt2;
          while ((nxt2 = take(kk))) { line.push(nxt2[1]); kk = nxt2[0]; }
          kk = k0; var back = [];
          while ((nxt2 = take(kk))) { back.push(nxt2[1]); kk = nxt2[0]; }
          line = back.reverse().concat(line);
          if (line.length > 2) out.push({ z: +L.toFixed(3), p: dpS(line, g.cell * 0.35).map(function (q) { return [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]; }) });
        }
      });
    }
    return { iv: iv, lines: out, oe: e0, on: n0 };
  }
  function dpS(P, eps) {
    if (P.length < 3) return P;
    if (Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-6) { /* closed loop: simplify each half */
      var far = 0, fd = -1; P.forEach(function (q, i) { var d2 = Math.hypot(q[0] - P[0][0], q[1] - P[0][1]); if (d2 > fd) { fd = d2; far = i; } });
      if (far > 0 && far < P.length - 1) return dpS(P.slice(0, far + 1), eps).concat(dpS(P.slice(far), eps).slice(1));
    } var keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1;
    while (st.length) { var r = st.pop(), a = P[r[0]], b = P[r[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9, md = 0, mi = -1;
      for (var i = r[0] + 1; i < r[1]; i++) { var dd = Math.abs((P[i][0] - a[0]) * dy - (P[i][1] - a[1]) * dx) / L; if (dd > md) { md = dd; mi = i; } }
      if (md > eps) { keep[mi] = 1; st.push([r[0], mi], [mi, r[1]]); } }
    return P.filter(function (q, i) { return keep[i]; });
  }
  function parseLoc(t) {
    var m = /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/.exec(t || "");
    if (m && +m[1] > 49 && +m[1] < 61) return RO().wgsToBng(+m[1], +m[2]);
    return RO().parseLocation(t);
  }
  function mapStatus(msg) { status(msg); }
  (function () { var al = app.querySelector('details.sk-sec[data-sec="alltools"]'); if (al) al.addEventListener("toggle", function () { $("sk-tball").setAttribute("aria-pressed", al.open && !isMob()); }); })(); /* the All tools button shows as on while its window is open */
  (function () { var ly = app.querySelector('details.sk-sec[data-sec="layers"]'); if (ly) ly.addEventListener("toggle", function () { var m = doc().map; if (ly.open && m && !$("sk-maploc").value) $("sk-maploc").value = Math.round(m.e) + ", " + Math.round(m.n); }); })();
  $("sk-map-btn").addEventListener("click", function () { var pn = $("sk-mappanel"); pn.hidden = !pn.hidden; this.setAttribute("aria-expanded", !pn.hidden); if (!pn.hidden) { var m = doc().map; if (m && !$("sk-maploc").value) $("sk-maploc").value = Math.round(m.e) + ", " + Math.round(m.n); fitSheet(); } });
  $("sk-mapgeo").addEventListener("click", function () {
    if (!navigator.geolocation || !RO()) { mapStatus("This browser can't share its location. Type a grid reference instead."); return; }
    mapStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(function (pos) { var b = RO().wgsToBng(pos.coords.latitude, pos.coords.longitude); $("sk-maploc").value = Math.round(b.e) + ", " + Math.round(b.n); mapStatus(""); }, function () { mapStatus("Couldn't get your location. Type a grid reference instead."); });
  });
  function mapSet(fn) { var m = doc().map; if (!m) return; fn(m); persist(); renderAll(); }
  $("sk-maposm").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.osm = v; }); });
  $("sk-mapbase").addEventListener("change", function () { var v = this.value; mapSet(function (m) { m.base = v; m.osm = true; if (v === "sat") { m.grey = false; if ((m.op || 0.55) < 0.8) m.op = 0.85; } }); syncControls(); if (v === "sat") mapStatus("Satellite imagery from Esri World Imagery, credited on the sheet. It's shown in colour; tick Greyscale or use Fade to tone it down. The date of the imagery varies by area."); });
  $("sk-mapleg").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.leg = v; }); });
  $("sk-maplegpos").addEventListener("change", function () { var v = this.value; mapSet(function (m) { m.legpos = v; }); });
  /* Rotating the map turns everything drawn from it (tiles, layers, contours, flow lines) about the frame
     centre; north arrows that haven't been set by hand turn with it. */
  function setMapRot(v, final) {
    var d = doc(), m = d.map; if (!m) { mapStatus("Place the map first."); return; }
    v = Math.round(((((+v || 0) + 180) % 360) + 360) % 360 - 180); if (v === (m.rot || 0) && !final) return;
    if (!rotDrag) { begin(); rotDrag = true; }
    m.rot = v; d.items.forEach(function (it) { if (it.type === "north" && !it.rotSet) it.rot = (v + 360) % 360; });
    if (final) { rotDrag = false; commit(); afterMapMove(); mapStatus(v ? "Map turned " + Math.abs(v) + "° " + (v > 0 ? "clockwise" : "anticlockwise") + ". North arrows that you haven't set by hand follow it." : "Map is north up."); }
    else { mapKeyV = ""; renderAll(); }
  }
  var rotDrag = false;
  $("sk-maprot-r").addEventListener("input", function () { setMapRot(this.value, false); });
  $("sk-maprot-r").addEventListener("change", function () { setMapRot(this.value, true); });
  $("sk-maprot").addEventListener("change", function () { setMapRot(this.value, true); });
  $("sk-maprot0").addEventListener("click", function () { setMapRot(0, true); });
  $("sk-mapgrey").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.grey = v; }); });
  $("sk-maprl").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.rlab = v; }); });
  $("sk-mapop").addEventListener("input", function () { var v = +this.value; mapSet(function (m) { m.op = v; }); });
  $("sk-mapcont").addEventListener("change", function () { var v = this.checked; if (v && !doc().map) { terrMsg(doc(), "Contours come from the map area. Place the map first: type a location above and press Go."); return; } mapSet(function (m) { m.cont = v; }); if (v && doc().map && !doc().map.c && !terrBusy) fetchContours(); });
  $("sk-mapcop").addEventListener("input", function () { var v = +this.value; mapSet(function (m) { m.cop = v; }); });
  $("sk-mapclab").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.clab = v; }); });
  $("sk-maphop").addEventListener("input", function () { var v = +this.value; mapSet(function (m) { m.hop = v; }); });
  $("sk-maphsu").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.hsUnder = v; }); });
  $("sk-maphs").addEventListener("change", function () {
    var v = this.checked, d = doc(); if (!d.map) { this.checked = false; mapStatus("Place the map first."); return; }
    mapSet(function (m) { m.hsOn = v; });
    if (!v) return;
    var hsMsg = function () { mapStatus("Hillshade from the LiDAR, lit from the north-west with heights exaggerated 2× so gentle slopes show. Use Fade to make it lighter or stronger."); };
    if (d.map.csrc === "file") { if (terrain && terrain.sheet === d && terrain.fine) { setHs(d, terrain.fine); hsMsg(); } else mapStatus("Load your LiDAR file again: files aren't kept once the page reloads."); }
    else fetchContours(function () { setTimeout(hsMsg, 0); }); /* fresh terrain for the map area as it is now */
  });
  /* Hillshade: shaded relief from a terrain grid (Horn's method, sun in the north-west at 45°), kept as a small greyscale PNG with the sheet */
  function hillshade(g) {
    var nx = g.nx, ny = g.ny, z = g.z, cv = document.createElement("canvas"); cv.width = nx; cv.height = ny;
    var cx = cv.getContext("2d"), im = cx.createImageData(nx, ny), D = im.data, zen = Math.PI / 4, az = 135 * Math.PI / 180;
    var at = function (i, j) { i = Math.max(0, Math.min(nx - 1, i)); j = Math.max(0, Math.min(ny - 1, j)); return z[j * nx + i]; };
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var e = z[j * nx + i], k = (j * nx + i) * 4; if (!isFinite(e)) { D[k + 3] = 0; continue; }
      var nb = function (di, dj) { var v = at(i + di, j + dj); return isFinite(v) ? v : e; };
      var a = nb(-1, -1), b = nb(0, -1), c = nb(1, -1), dd = nb(-1, 0), f = nb(1, 0), gg = nb(-1, 1), h = nb(0, 1), ii = nb(1, 1);
      var dx = 2 * ((c + 2 * f + ii) - (a + 2 * dd + gg)) / (8 * g.cell), dy = 2 * ((gg + 2 * h + ii) - (a + 2 * b + c)) / (8 * g.cell); /* heights × 2 */
      var sl = Math.atan(Math.hypot(dx, dy)), asp = Math.atan2(dy, -dx);
      var v = 255 * (Math.cos(zen) * Math.cos(sl) + Math.sin(zen) * Math.sin(sl) * Math.cos(az - asp));
      v = Math.max(0, Math.min(255, Math.round(v))); D[k] = D[k + 1] = D[k + 2] = v; D[k + 3] = 255;
    }
    cx.putImageData(im, 0, 0);
    return { url: cv.toDataURL("image/png"), x0: g.x0, yt: g.y0 + ny * g.cell, w: nx * g.cell, h: ny * g.cell, cell: g.cell };
  }
  function setHs(sheet, g, src) { if (!sheet.map) return; try { sheet.map.hs = hillshade(g); sheet.map.hs.src = src || (sheet.map.csrc === "file" && sheet.map.c ? sheet.map.c.src : ""); } catch (e) { mapStatus("Couldn't draw the hillshade in this browser."); return; } persist(); renderAll(); }
  $("sk-mapea").addEventListener("click", function () { if (!doc().map) { mapStatus("Place the map first."); return; } fetchContours(); });
  $("sk-mapfile-b").addEventListener("click", function () { $("sk-mapfile").click(); });
  $("sk-mapfile").addEventListener("change", function () { var f = this.files[0]; this.value = ""; if (f) loadTerrainFile(f); });
  app.addEventListener("change", function (e) {
    var id = e.target.dataset && e.target.dataset.ml; if (!id) return; var m = doc().map; if (!m) { e.target.checked = false; mapStatus("Place the map first."); return; }
    m.on = m.on || {}; m.on[id] = e.target.checked; persist(); renderAll(); badges();
    var L = mapLayers().filter(function (x) { return x.id === id; })[0]; if (e.target.checked && L && L.kind === "fs" && !L.local) fetchLayer(L);
  });
  /* Add a layer from an ArcGIS FeatureServer/MapServer address, or from an ArcGIS Hub or ArcGIS Online
     dataset page: the item's details (title, credits, licence) come from ArcGIS Online's public item API. */
  var XCOL = ["#6a3fa0", "#c2185b", "#00838f", "#ef6c00", "#5d4037", "#1565c0"];
  function addArcLayer(u, meta) {
    var m = doc().map; if (!m) return;
    mlMsg("busy", "Checking the layer…");
    fetch(u + "?f=json").then(function (r) { if (!r.ok) throw new Error("the service answered " + r.status); return r.json(); }).then(function (info) {
      if (info.error) throw new Error(info.error.code === 499 || info.error.code === 498 ? "it needs a sign-in, so it isn't public" : info.error.code === 400 && /exist|invalid/i.test(info.error.message || "") ? "there's no layer at that address" : (info.error.message || "the service refused the request"));
      if (/group layer/i.test(info.type || "")) throw new Error("that's a group of layers. Add one of these instead: " + (info.subLayers || []).slice(0, 6).map(function (q) { return q.name + " (" + u.replace(/\/\d+$/, "/" + q.id) + ")"; }).join(", "));
      if (/^table$/i.test(info.type || "")) throw new Error("it's a table with no map shapes");
      if (/raster/i.test(info.type || "")) throw new Error("it's a raster image layer, which the sketch pad can't draw as shapes");
      if (info.capabilities && !/query/i.test(info.capabilities)) throw new Error("the service doesn't allow its features to be queried");
      if (!meta || !meta.title) { meta = meta || {}; meta.title = info.name; meta.credit = meta.credit || plain(info.copyrightText).slice(0, 160); }
      addArcLayer0(u, meta);
    }).catch(function (er) { mlMsg("err", "Couldn't add that layer: " + netWhy(er) + "."); });
  }
  function addArcLayer0(u, meta) {
    var m = doc().map; if (!m) return;
    var n = (m.extra || []).length, col = XCOL[n % XCOL.length], host = u.split("/")[2];
    var L = { id: "x" + Date.now().toString(36), name: (meta && meta.title) || u.split("/").slice(-3, -2)[0].replace(/_/g, " "), kind: "fs", url: u, src: (meta && meta.page) || u, stroke: col, fill: col, fo: 0.1, attr: (meta && meta.credit) ? meta.credit : "Layer: " + host };
    m.extra = (m.extra || []).concat([L]); m.on = m.on || {}; m.on[L.id] = true; persist(); L.announce = true; renderMapExtra(); mlMsg("busy", "Added " + L.name + ". Loading its features for the map area…"); fetchLayer(L); $("sk-mlurl").value = "";
    if (meta && meta.lic) setTimeout(function () { mapStatus("Added " + L.name + (meta.credit ? " (" + meta.credit + ")" : "") + ". Licence: " + meta.lic.slice(0, 260) + (meta.lic.length > 260 ? "…" : /[.!?]$/.test(meta.lic) ? "" : ".") + " Check it allows your use."); }, 1800);
  }
  function plain(h) { var dv = document.createElement("div"); dv.innerHTML = String(h || ""); return (dv.textContent || "").replace(/\s+/g, " ").trim(); }
  $("sk-mladd").addEventListener("click", function () {
    var raw = ($("sk-mlurl").value || "").trim(), u = raw.replace(/\/query.*$/, "").replace(/[?#].*$/, "").replace(/\/+$/, ""), m = doc().map;
    if (!m) { mapStatus("Place the map first."); return; }
    var hub = /(?:datasets|items?|item\.html\?id=|id=)\/?([0-9a-f]{32})(?:_(\d+))?/i.exec(raw);
    if (/^https:\/\/[^\s]+\/(FeatureServer|MapServer)$/i.test(u)) u += "/0";
    if (/^https:\/\/[^\s]+\/(FeatureServer|MapServer)\/\d+$/i.test(u)) { addArcLayer(u); return; }
    if (!hub) { mlMsg("err", "That isn't a layer address the sketch pad knows. Paste an ArcGIS layer address ending in /FeatureServer/0 or /MapServer/0, or an ArcGIS Hub or ArcGIS Online dataset page address."); return; }
    mlMsg("busy", "Looking up that dataset on ArcGIS Online…");
    fetch("https://www.arcgis.com/sharing/rest/content/items/" + hub[1] + "?f=json").then(function (r) { return r.json(); }).then(function (it) {
      if (it.error) throw new Error(it.error.message || "not found or not public");
      var su = (it.url || "").replace(/[?#].*$/, "").replace(/\/+$/, "");
      if (!/\/(FeatureServer|MapServer)(\/\d+)?$/i.test(su)) throw new Error("it's a " + (it.type || "item") + ", not a feature layer the sketch pad can draw" + (/csv|shapefile|geojson|file/i.test(it.type || "") ? ". Download it and use Load GeoJSON if it's GeoJSON" : ""));
      if (!/\/\d+$/.test(su)) su += "/" + (hub[2] || 0);
      addArcLayer(su, { title: it.title, credit: plain(it.accessInformation).slice(0, 160), lic: plain(it.licenseInfo), page: raw });
    }).catch(function (er) { mlMsg("err", "Couldn't add that dataset: " + netWhy(er) + "."); });
  });
  $("sk-mlgj-b").addEventListener("click", function () { $("sk-mlgj").click(); });
  $("sk-mlgj").addEventListener("change", function () { var f = this.files[0]; this.value = ""; if (f) f.text().then(loadGeoJson).catch(function (er) { mapStatus("Couldn't read that file: " + er.message); }); });
  function loadGeoJson(t) {
    var m = doc().map; if (!m) { mapStatus("Place the map first."); return; }
    var j = JSON.parse(t), feats = [], ll = null;
    function conv(q) { if (ll === null) ll = Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 90; var b = ll ? RO().wgsToBng(q[1], q[0]) : { e: q[0], n: q[1] }; return [Math.round((b.e - m.e) * 10) / 10, Math.round((b.n - m.n) * 10) / 10]; }
    var line = false;
    (j.features || [j]).forEach(function (f) {
      var g = f.geometry || f, nm = f.properties ? f.properties.name || f.properties.NAME || f.properties.name1 || null : null, cs = g.coordinates; if (!cs) return;
      var add = function (rings) { feats.push({ n: nm, r: rings.map(function (rg) { return rg.map(conv); }) }); };
      if (g.type === "Polygon") add(cs); else if (g.type === "MultiPolygon") cs.forEach(add); else if (g.type === "LineString") { line = true; add([cs]); } else if (g.type === "MultiLineString") { line = true; add(cs); }
    });
    if (!feats.length) { mapStatus("No lines or areas found in that GeoJSON."); return; }
    if (feats.length > 5000) feats = feats.slice(0, 5000);
    var L = { id: "g" + Date.now().toString(36), name: "GeoJSON layer", kind: "fs", local: true, line: line, stroke: line ? "#3f6fd1" : "#6a3fa0", fill: "#6a3fa0", fo: 0.1, src: "Loaded from a file", attr: "" };
    m.extra = (m.extra || []).concat([L]); m.on = m.on || {}; m.on[L.id] = true; m.L = m.L || {}; m.L[L.id] = { f: feats, oe: m.e, on: m.n }; persist(); renderMapExtra(); renderAll();
    mapStatus(feats.length + " features loaded" + (ll ? " (converted from lat/long)" : " (read as British National Grid)") + ". Add an attribution in a note if the data needs one.");
  }
  function renderMapExtra() { var m = doc().map, ex = m && m.extra || []; $("sk-mlextra").innerHTML = ex.map(function (L) { return '<div class="sk-lp-own">' + lpEye('data-ml="' + L.id + '"', !!(m.on && m.on[L.id]), esc(L.name), ' <span data-mls="' + L.id + '"></span>', L.src) + '<button type="button" class="sk-lp-dots" data-mlx="' + L.id + '" title="Remove this layer" aria-label="Remove layer">×</button></div>'; }).join(""); badges(); }
  function lpReplace() { var w = app.querySelector('details.sk-sec[data-sec="layers"]'); if (w && w.classList.contains("sk-fly")) { var z = w.querySelector(".sk-sec-body").style.zIndex; placeWin(w); w.querySelector(".sk-sec-body").style.zIndex = z; } }
  Array.prototype.forEach.call(app.querySelectorAll(".sk-lp-grp"), function (g) { g.addEventListener("toggle", function () { try { localStorage.setItem("cp-sketch-lpg-" + g.dataset.lpg, g.open ? "1" : "0"); } catch (e) {} lpReplace(); }); });
  app.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-lpx]"); if (b) { var el = $(b.dataset.lpx); if (el) { el.hidden = !el.hidden; b.setAttribute("aria-expanded", !el.hidden); lpReplace(); } return; }
    var c = e.target.closest && e.target.closest("[data-bm]"); if (!c) return;
    var v = c.dataset.bm, osm = $("sk-maposm"), sel = $("sk-mapbase");
    if (v === "none") { if (osm.checked) { osm.checked = false; osm.dispatchEvent(new Event("change", { bubbles: true })); } }
    else if (sel.value !== v || !osm.checked) { sel.value = v; if (!doc().map) osm.checked = true; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    syncLp();
  });
  /* keeps the panel's summaries in step: which base map, the contour interval, counts of layers on, and
     the terrain tools, which show in the bar under the drawing only once LiDAR has been loaded */
  (function () { var b = $("sk-ttools-k"), tt = $("sk-ttools"), set = function (min) { tt.classList.toggle("sk-tt-min", min); b.setAttribute("aria-expanded", !min); };
    try { set(localStorage.getItem("cp-sketch-ttmin") === "1"); } catch (e) {}
    b.addEventListener("click", function () { var min = !tt.classList.contains("sk-tt-min"); set(min); try { localStorage.setItem("cp-sketch-ttmin", min ? "1" : "0"); } catch (e) {} }); })();
  function syncLp() { syncTerrMsg();
    var d = doc(), m = d.map, el = $("sk-lp-csub"); if (!el) return;
    var osm = m ? m.osm !== false : $("sk-maposm").checked, bm = osm ? (m ? m.base || "osm" : $("sk-mapbase").value) : "none";
    Array.prototype.forEach.call(app.querySelectorAll("[data-bm]"), function (c) { c.setAttribute("aria-checked", c.dataset.bm === bm); });
    $("sk-lp-baserow").classList.toggle("sk-lp-off", bm === "none"); $("sk-maprl-l").hidden = bm !== "sat"; $("sk-maprl").checked = !(m && m.rlab === false);
    var lid = !!(m && (m.c || m.hs));
    el.textContent = m && m.c ? "every " + m.c.iv + " m" + (m.clab !== false ? ", labelled" : "") : "not loaded yet";
    $("sk-lp-hsub").textContent = m && m.hs ? "" : "from the same LiDAR";
    var on = function (id) { return !!(m && m.on && m.on[id]); }, n = MAPL.filter(function (L) { return on(L.id); }).length;
    $("sk-mlcount").textContent = n + " of " + MAPL.length + " on";
    MLG.forEach(function (G) { var k = G[3].filter(on).length, s0 = app.querySelector('[data-lpn="' + G[0] + '"]'); if (s0) s0.textContent = k ? k + " on" : ""; });
    var ex = m && m.extra || [], ko = ex.filter(function (L) { return on(L.id); }).length, so = app.querySelector('[data-lpn="own"]'); if (so) so.textContent = ex.length ? ko + " of " + ex.length + " on" : "";
    var tt = $("sk-ttools"); if (tt.hidden === lid) { tt.hidden = !lid; if (!lid && /^(sect|catch|fall)$/.test(mapMode || "")) setMapMode(mapMode); }
    $("sk-lp-tlab").hidden = !lid || !isMob(); $("sk-lp-ttip").hidden = lid || isMob() || !m;
  }
  $("sk-mlextra").addEventListener("click", function (e) { var b = e.target.closest("[data-mlx]"); if (!b) return; var m = doc().map, id = b.dataset.mlx; m.extra = m.extra.filter(function (x) { return x.id !== id; }); if (m.L) delete m.L[id]; if (m.on) delete m.on[id]; persist(); renderMapExtra(); renderAll(); });
  /* contours from a terrain file: ESRI ASCII grid, or GeoTIFF read with geotiff.js (loaded on first use) */
  function loadTerrainFile(f) {
    var iv = +$("sk-mapiv").value;
    mapStatus("Reading " + f.name + "…");
    var done = function (g) {
      if (g.x0 < 0 || g.x0 > 800000 || g.y0 < 0 || g.y0 > 1400000) { mapStatus("That grid isn't in British National Grid (EPSG:27700) metres, so it can't be placed. Reproject it first, e.g. in QGIS."); return; }
      var d = doc(), ce = g.x0 + g.nx * g.cell / 2, cn = g.y0 + g.ny * g.cell / 2, placed = !!d.map;
      if (!d.map) {
        var G = geo(), need = Math.max(g.nx * g.cell / (G.inner.w / 4000), g.ny * g.cell / (G.inner.h / 4000)); d.dscale = SCALES.filter(function (n) { return n >= need; })[0] || 200000;
        d.map = { e: Math.round(ce), n: Math.round(cn), osm: $("sk-maposm").checked, cont: true, op: +$("sk-mapop").value, grey: true, show: true };
      }
      var m = d.map, C = mapClipM(), g2 = cropGrid(g, C.x0, C.y0, C.x1, C.y1);
      if (!g2) { mapStatus("That terrain grid doesn't overlap the map area. Recentre the map on " + Math.round(ce) + ", " + Math.round(cn) + " or remove the map and load the file again."); return; }
      var c = traceContours(g2, iv, m.e, m.n);
      if (!c) { mapStatus("The grid has no values in the map area."); return; }
      var Wd = C.x1 - C.x0, Hd = C.y1 - C.y0; terrain = { sheet: d, fine: g2, wide: cropGrid(g, C.x0 - Wd, C.y0 - Hd, C.x1 + Wd, C.y1 + Hd) || g2, file: true };
      c.src = f.name; m.c = c; m.cont = true; m.csrc = "file"; if (m.hsOn) setHs(d, g2, f.name); persist(); setTimeout(ivPreview, 0); syncControls(); renderAll(); renderProps();
      mapStatus(c.lines.length + " contours every " + c.iv + " m from " + f.name + " (" + g.cell + " m cells)" + (placed ? "." : ", with the map placed over it at 1:" + d.dscale + "."));
    };
    if (/\.tiff?$/i.test(f.name)) {
      loadGeoTiff(function (ok) {
        if (!ok) { mapStatus("Couldn't load the GeoTIFF reader. Check your connection, or convert the file to .asc."); return; }
        f.arrayBuffer().then(function (buf) { return window.GeoTIFF.fromArrayBuffer(buf); }).then(function (tf) { return tf.getImage(); }).then(function (img) {
          var w = img.getWidth(), h = img.getHeight(), o = img.getOrigin(), r = img.getResolution(), st = Math.max(1, Math.ceil(Math.sqrt(w * h / 2.5e6))), nw = Math.floor(w / st), nh = Math.floor(h / st), nod = img.getGDALNoData();
          return img.readRasters({ samples: [0], interleave: true, width: nw, height: nh }).then(function (rs) {
            var z = new Float32Array(nw * nh); for (var i = 0; i < z.length; i++) { var v = rs[i]; z[i] = (nod != null && v === nod) || !isFinite(v) || v < -1000 ? NaN : v; }
            var cell = Math.abs(r[0]) * w / nw; done({ nx: nw, ny: nh, x0: o[0], y0: o[1] - Math.abs(r[1]) * h, cell: cell, z: z });
          });
        }).catch(function (er) { mapStatus("Couldn't read that GeoTIFF: " + er.message); });
      });
    } else f.text().then(function (t) { done(RO().parseAsc(t)); }).catch(function (er) { mapStatus("Couldn't read that grid: " + er.message); });
  }
  var gtState = 0, gtWait = [];
  function loadGeoTiff(cb) {
    if (window.GeoTIFF) return cb(true); gtWait.push(cb); if (gtState) return; gtState = 1;
    var sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/geotiff@2.1.3/dist-browser/geotiff.js";
    sc.onload = function () { gtWait.splice(0).forEach(function (f) { f(!!window.GeoTIFF); }); gtState = 0; }; sc.onerror = function () { gtWait.splice(0).forEach(function (f) { f(false); }); gtState = 0; };
    document.head.appendChild(sc);
  }
  function cropGrid(g, x0, y0, x1, y1) {
    var i0 = Math.max(0, Math.floor((x0 - g.x0) / g.cell) - 1), i1 = Math.min(g.nx - 1, Math.ceil((x1 - g.x0) / g.cell) + 1);
    var top = g.y0 + g.ny * g.cell, j0 = Math.max(0, Math.floor((top - y1) / g.cell) - 1), j1 = Math.min(g.ny - 1, Math.ceil((top - y0) / g.cell) + 1);
    if (i1 - i0 < 2 || j1 - j0 < 2) return null;
    var st = Math.max(1, Math.ceil(Math.sqrt((i1 - i0 + 1) * (j1 - j0 + 1) / 400000))), nx = Math.floor((i1 - i0) / st) + 1, ny = Math.floor((j1 - j0) / st) + 1, z = new Float32Array(nx * ny);
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) z[j * nx + i] = g.z[(j0 + j * st) * g.nx + i0 + i * st];
    return { nx: nx, ny: ny, cell: g.cell * st, x0: g.x0 + i0 * g.cell, y0: top - (j0 + ny * st) * g.cell, z: z };
  }
  /* moving the map and limiting it to an area are done by dragging on the sheet */
  var mapMode = null, mapPanning = false;
  function closeFly() { Array.prototype.forEach.call(document.querySelectorAll(".sk-sec.sk-fly[open]"), function (d) { if (!winState(d.dataset.sec).pin) closeWin(d); }); }
  /* a click anywhere outside an unpinned window closes it (its own toggle buttons, menus and dialogs excepted) */
  document.addEventListener("pointerdown", function (e) { if (isMob() || !document.querySelector(".sk-sec.sk-fly[open]")) return; var t = e.target; if (t && t.closest && t.closest(".sk-sec.sk-fly, #sk-tball, .sk-ctx, .sk-dlg, .sk-figlist")) return; closeFly(); }, true);
  function setMapMode(mm) { mapMode = mapMode === mm ? null : mm; if (mapMode) closeFly(); $("sk-mappan").setAttribute("aria-pressed", mapMode === "pan"); $("sk-mapbox").setAttribute("aria-pressed", mapMode === "box"); $("sk-mapsect").setAttribute("aria-pressed", mapMode === "sect"); $("sk-mapcatch").setAttribute("aria-pressed", mapMode === "catch"); $("sk-mapfall").setAttribute("aria-pressed", mapMode === "fall"); stage.dataset.map = mapMode || ""; if (mapMode === "sect" || mapMode === "catch" || mapMode === "fall") mapStatus(mapMode === "sect" ? "Drag a line across the map where you want the ground section." : mapMode === "fall" ? "Click on the map to add a fall arrow there." : "Finding the flow lines. Then click on one where you want the outlet."); else if (mapMode) mapStatus(mapMode === "pan" ? "Drag on the sheet to move the map. Your drawing stays where it is. Click Move map again to finish." : "Drag a box on the sheet for the map area."); }
  $("sk-mappan").addEventListener("click", function () { if (!doc().map) { mapStatus("Place the map first."); return; } setMapMode("pan"); });
  $("sk-mapbox").addEventListener("click", function () { if (!doc().map) { mapStatus("Place the map first."); return; } setMapMode("box"); });
  $("sk-mapall").addEventListener("click", function () { var m = doc().map; if (!m) return; delete m.box; persist(); renderAll(); afterMapMove(); });
  function afterMapMove() { var m = doc().map; if (!m) return; if ((m.cont !== false || m.hsOn) && m.csrc !== "file") fetchContours(); refreshLayers(); }
  $("sk-mapiv").addEventListener("change", function () { var m = doc().map; if (!m) return; m.ivSet = true; if (m.cont !== false) { if (terrain && terrain.sheet === doc() && terrain.fine) retrace(+this.value); else fetchContours(); } });
  /* A sensible interval for the drawing scale: about 1 m at 1:2,500, finer for larger scales, coarser for smaller */
  function defIv(N) { var want = (N || 2500) / 2500, L = [0.1, 0.25, 0.5, 1, 2, 5, 10]; for (var i = 0; i < L.length; i++) if (L[i] >= want * 0.8) return L[i]; return 10; }
  function retrace(iv) { var d = doc(), m = d.map, g = terrain && terrain.sheet === d && terrain.fine; if (!m || !g) return; var c = traceContours(g, iv, m.e, m.n); if (!c) return; c.src = m.c && m.c.src; m.c = c; persist(); renderAll(); ivPreview(); mapStatus(c.lines.length + " contour lines every " + c.iv + " m" + (c.iv !== iv ? " (widened from " + iv + " m: the ground is steep here)" : "") + "."); }
  /* Little previews of the terrain contoured at each interval: click one to use it */
  function ivPreview() {
    var box = $("sk-ivprev"), d = doc(), m = d.map, g = terrain && terrain.sheet === d && terrain.fine; if (!box) return;
    if (!m || m.cont === false || !g) { box.hidden = true; return; }
    var cur = m.c ? m.c.iv : +$("sk-mapiv").value, W = 96, Hh = 64, sx = W / (g.nx * g.cell), sy = Hh / (g.ny * g.cell), sc = Math.min(sx, sy), ox = (W - g.nx * g.cell * sc) / 2, oy = (Hh - g.ny * g.cell * sc) / 2;
    var gx0 = g.x0 - m.e, gyt = g.y0 + g.ny * g.cell - m.n;
    box.innerHTML = '<span class="sk-lab">Interval: click a preview</span><div class="sk-ivrow">' + [0.25, 0.5, 1, 2, 5, 10].map(function (iv) {
      var c = traceContours(g, iv, m.e, m.n), n = c ? c.lines.length : 0, dd = c ? c.lines.map(function (l) { return "M" + l.p.map(function (q) { return r1(ox + (q[0] - gx0) * sc) + " " + r1(oy + (gyt - q[1]) * sc); }).join("L"); }).join("") : "";
      var same = c && c.iv !== iv;
      return '<button type="button" class="sk-ivb' + (cur === iv ? " on" : "") + '" data-iv="' + iv + '"' + (same ? ' disabled title="Too many lines at this spacing: the ground is steep"' : "") + '><svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '"><rect width="' + W + '" height="' + Hh + '" fill="#fff"/><path d="' + dd + '" fill="none" stroke="#8a5a2b" stroke-width="0.6"/></svg><span>' + iv + " m" + (same ? "" : " · " + n) + "</span></button>";
    }).join("") + "</div>";
    box.hidden = false;
  }
  $("sk-ivprev").addEventListener("click", function (e) { var b = e.target.closest("[data-iv]"); if (!b || b.disabled) return; var v = +b.dataset.iv; $("sk-mapiv").value = String(v); if (doc().map) doc().map.ivSet = true; retrace(v); });
  $("sk-mapshow").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.show = v; }); });
  $("sk-mapdel").addEventListener("click", function () { if (!doc().map) return; delete doc().map; persist(); renderAll(); mapStatus("Map removed."); });
  $("sk-maploc").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("sk-mapgo").click(); } }); /* Enter places the map: no separate button */
  $("sk-mapgo").addEventListener("click", function () {
    if (!RO()) { mapStatus("The map helpers didn't load. Reload the page and try again."); return; }
    var raw = $("sk-maploc").value, pc = /^\s*([A-Za-z]{1,2}\d[A-Za-z\d]?)\s*(\d[A-Za-z]{2})\s*$/.exec(raw);
    if (pc) {
      mapStatus("Looking up " + raw.toUpperCase() + "…");
      fetch("https://api.postcodes.io/postcodes/" + encodeURIComponent(pc[1] + pc[2])).then(function (r) { return r.json(); }).then(function (j) {
        if (!j.result || j.result.eastings == null) throw new Error(j.error || "postcode not found");
        $("sk-maploc").value = j.result.postcode + " (" + j.result.eastings + ", " + j.result.northings + ")"; placeMap({ e: j.result.eastings, n: j.result.northings });
      }).catch(function (er) { mapStatus("Couldn't find that postcode: " + er.message + ". Try a grid reference instead."); });
      return;
    }
    var mm2 = /\((\d{5,6}), (\d{5,7})\)\s*$/.exec(raw); placeMap(mm2 ? { e: +mm2[1], n: +mm2[2] } : parseLoc(raw));
  });
  function placeMap(c) {
    if (!c || !(c.e > 0 && c.e < 700000 && c.n > 0 && c.n < 1300000)) { mapStatus("That location wasn't understood. Try a grid reference like SK 012 813, eastings and northings like 401200, 381300, or a latitude and longitude."); return; }
    var d = doc(), auto = !d.dscale; if (auto) d.dscale = 500;
    if (d.map) { /* recentre: keep layers, area and settings; file contours stay put on the ground */
      d.map.e = Math.round(c.e); d.map.n = Math.round(c.n);
    } else d.map = { e: Math.round(c.e), n: Math.round(c.n), osm: $("sk-maposm").checked, base: $("sk-mapbase").value, cont: $("sk-mapcont").checked, op: +$("sk-mapop").value, grey: $("sk-mapgrey").checked, show: true };
    persist(); renderAll(); renderProps();
    mapStatus((auto ? "The sketch was not to scale, so it is now 1:500; change the scale to zoom the map. " : "") + "Map centred on " + d.map.e + ", " + d.map.n + ".");
    if (d.map.cont !== false) { if (d.map.csrc !== "file") fetchContours(); } refreshLayers();
  }
  /* When contours can't be made at the drawing scale, say so where it can't be missed, with a way to change it. */
  var scaleAlertEl = null;
  function scaleAlert(msg) {
    if (!scaleAlertEl) {
      scaleAlertEl = document.createElement("div"); scaleAlertEl.className = "sk-alert"; scaleAlertEl.setAttribute("role", "alert"); $("sk-stage").appendChild(scaleAlertEl);
      scaleAlertEl.addEventListener("click", function (e) { var a = e.target.closest("[data-sa]"); if (!a) return; scaleAlertEl.hidden = true; if (a.dataset.sa === "go") { var ds = $("sk-dscale"); if (ds) { ds.focus(); ds.classList.add("sk-flash"); setTimeout(function () { ds.classList.remove("sk-flash"); }, 1600); try { ds.showPicker(); } catch (er) {} } } });
      $("sk-dscale").addEventListener("change", function () { scaleAlertEl.hidden = true; });
    }
    scaleAlertEl.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/></svg><span><b>Contours not drawn.</b> ' + msg + '</span><button type="button" class="btn" data-sa="go">Change scale</button><button type="button" class="sk-win-b" data-sa="x" aria-label="Dismiss">×</button>';
    scaleAlertEl.hidden = false; mapStatus("Contours not drawn. " + msg);
  }
  function fetchContours(cb) {
    var d = doc(), m = d.map, F = mapFrame(); if (!m) return; if (!d.dscale) { terrMsg(d, "LiDAR needs a drawing scale. Pick one, such as 1:500, in Scale along the bottom, and it loads by itself."); scaleAlert("The drawing is set to Not to scale, and LiDAR contours need a scale. Pick one, such as 1:500 or 1:1250, in Scale along the bottom."); return; }
    var CM = mapClipM(), Wm = CM.x1 - CM.x0, Hm = CM.y1 - CM.y0, mcx = (CM.x0 + CM.x1) / 2, mcy = (CM.y0 + CM.y1) / 2;
    if (Math.max(Wm, Hm) > 30000) { terrMsg(d, "At this scale the sheet covers more than 30 km, too much LiDAR to fetch. Pick a larger scale and it loads by itself."); scaleAlert("At 1:" + d.dscale.toLocaleString("en-GB") + " the sheet covers " + Math.round(Math.max(Wm, Hm) / 1000) + " km, more LiDAR than can be fetched (30 km at most). Pick a larger scale, a smaller number such as 1:" + (SCALES.filter(function (n) { return n < d.dscale && (Math.max(Wm, Hm) * n / d.dscale) <= 30000; }).pop() || 2500).toLocaleString("en-GB") + ", in Scale along the bottom."); return; }
    /* about 300 cells across the sheet: 1 m LiDAR on small areas, thinned to a round spacing (2, 5, 10, 20, 50 or 100 m) on big ones */
    var cell = terrCell(Math.max(Wm, Hm)), x0 = Math.floor(mcx - Wm / 2 - cell), y0 = Math.floor(mcy - Hm / 2 - cell), nx = Math.ceil((Wm + 2 * cell) / cell), ny = Math.ceil((Hm + 2 * cell) / cell);
    var R = RO(), url = R.EA_WCS + "?service=WCS&version=2.0.1&request=GetCoverage&coverageId=" + R.EA_COVERAGE + "&subset=E(" + x0 + "," + (x0 + nx * cell) + ")&subset=N(" + y0 + "," + (y0 + ny * cell) + ")&scaleSize=i(" + nx + "),j(" + ny + ")&format=text%2Fplain";
    if (!m.ivSet) $("sk-mapiv").value = String(defIv(d.dscale)); /* until she picks one, the interval follows the scale */
    var iv = +$("sk-mapiv").value, sheet = d, key = m.e + "," + m.n;
    mapStatus("Fetching LiDAR terrain from the Environment Agency (" + nx + " × " + ny + " cells at " + cell + " m)…");
    terrBusy = true; terrMsg(sheet, "Fetching LiDAR from the Environment Agency…", false, true);
    fetch(url).then(function (r) { if (!r.ok) throw new Error("the EA service answered " + r.status); return r.text(); }).then(function (t) {
      terrBusy = false;
      var g = R.parseWcsText(t); if (noTerrain(g)) { terrMsg(sheet, "No EA LiDAR here: it covers England only. Use Load file with a DTM for Wales or Scotland."); mapStatus(NO_LIDAR); return; } var c = traceContours(g, iv, m.e, m.n);
      if (!sheet.map || sheet.map.e + "," + sheet.map.n !== key) { terrMsg(sheet, ""); autoTerrain(); return; }
      terrMsg(sheet, "");
      terrain = { sheet: sheet, fine: g, wide: terrain && terrain.sheet === sheet && !terrain.file ? terrain.wide : null };
      if (cb) cb(g);
      if (!c) { terrMsg(sheet, "No LiDAR came back for this spot. The EA's LiDAR covers England only, and has a few gaps."); mapStatus("No LiDAR came back for this spot. The EA's LiDAR covers England only, and has a few gaps."); return; }
      c.ext = [x0, y0, x0 + nx * cell, y0 + ny * cell]; c.cell = cell; c.src = "EA LiDAR DTM © Environment Agency (OGL)"; sheet.map.c = c; sheet.map.csrc = "ea"; if (sheet.map.hsOn) setHs(sheet, g, c.src); persist(); renderAll(); ivPreview();
      if (sheet.map.cont === false) mapStatus("Hillshade from the EA's LiDAR terrain model at " + cell + " m spacing.");
      else mapStatus(c.lines.length + " contour lines every " + c.iv + " m" + (c.iv !== iv ? " (widened from " + iv + " m: the ground is steep here)" : "") + ", from the EA's LiDAR terrain model" + (cell > 1 ? ", thinned to " + cell + " m spacing to cover this big an area, so they're smoother than the 1 m data" : " at 1 m spacing") + ".");
    }).catch(function (err) { terrBusy = false; terrMsg(sheet, "Couldn't fetch LiDAR: " + err.message + ". The EA service may be busy, or this connection may block it.", true); mapStatus("Couldn't fetch LiDAR: " + err.message + ". The EA service may be busy; try again. LiDAR covers England only."); });
  }
  /* LiDAR loads by itself: whenever the sheet has a map with contours or hillshade on and the terrain it has
     doesn't cover the map area (never fetched, an earlier fetch failed, or the scale, paper or map area changed),
     it is fetched once for that area. A failure isn't retried on its own: the Layers panel says what happened,
     with Try again. A loaded LiDAR file is never replaced. */
  function terrCell(W) { return [1, 2, 5, 10, 20, 50, 100].filter(function (c0) { return c0 >= W / 300; })[0] || 100; }
  var terrBusy = false, terrTried = new WeakMap(), terrNote = new WeakMap(), terrT = 0;
  function terrMsg(sheet, t, retry, busy) { if (t) terrNote.set(sheet, { t: t, retry: !!retry, busy: !!busy }); else terrNote.delete(sheet); if (sheet === doc()) syncTerrMsg(); }
  function syncTerrMsg() {
    var el = $("sk-lp-tmsg"); if (!el) return; var n = terrNote.get(doc());
    el.hidden = !n; if (!n) return; el.className = "sk-lp-tmsg" + (n.busy ? " is-busy" : n.retry ? " is-err" : "");
    el.innerHTML = '<span>' + esc(n.t) + "</span>" + (n.retry ? '<button type="button" class="sk-lp-link" data-tretry="1">Try again</button>' : "");
  }
  $("sk-lp-tmsg").addEventListener("click", function (e) { if (!e.target.closest("[data-tretry]") || terrBusy) return; terrTried.delete(doc()); fetchContours(); });
  function terrWant() {
    var d = doc(), m = d.map; if (!m || !d.dscale || m.csrc === "file" || m.show === false || !(m.cont !== false || m.hsOn)) return "";
    var C = mapClipM(), c = m.c, need = (m.cont !== false && !c) || (m.hsOn && !m.hs);
    if (!need && c && c.ext) need = C.x0 < c.ext[0] - 1 || C.y0 < c.ext[1] - 1 || C.x1 > c.ext[2] + 1 || C.y1 > c.ext[3] + 1 || terrCell(Math.max(C.x1 - C.x0, C.y1 - C.y0)) < c.cell;
    return need ? [m.e, m.n, d.dscale, Math.round(C.x0), Math.round(C.y0), Math.round(C.x1), Math.round(C.y1), m.cont !== false, !!m.hsOn].join(",") : "";
  }
  function autoTerrain() {
    clearTimeout(terrT);
    terrT = setTimeout(function () { if (terrBusy || mapPanning || rotDrag) return; var d = doc(), k = terrWant(); if (!k || terrTried.get(d) === k) return; terrTried.set(d, k); fetchContours(); }, 700);
  }

  /* ---------- From the terrain: sections, catchments and fall arrows ----------
     The last terrain grid is kept in memory (not saved): "fine" is the one the contours came from,
     "wide" a larger, coarser one fetched round a clicked point for catchments. */
  var terrain = null;
  function w2bng(p) { var m = doc().map, F = mapFrame(), q = unrotS(F, p.x, p.y); return { e: m.e + (q.x - F.cx) * F.mu, n: m.n - (q.y - F.cy) * F.mu }; }
  function bng2w(e, n) { var m = doc().map, F = mapFrame(); return rotS(F, F.cx + (e - m.e) / F.mu, F.cy - (n - m.n) / F.mu); }
  function zAt(g, E, N) { /* bilinear, NaN off the grid or in a gap */
    var top = g.y0 + g.ny * g.cell, fx = (E - g.x0) / g.cell - 0.5, fy = (top - N) / g.cell - 0.5, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= g.nx - 1 || j >= g.ny - 1) return NaN;
    var tx = fx - i, ty = fy - j, z = g.z, n = g.nx, a = z[j * n + i], b = z[j * n + i + 1], c = z[(j + 1) * n + i], d = z[(j + 1) * n + i + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  function niceStep(range, n) { var t = range / Math.max(1, n), L = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]; for (var i = 0; i < L.length; i++) if (L[i] >= t) return L[i]; return 10000; }
  function getFine(cb) {
    var d = doc(); if (!d.map) { mapStatus("Place the map first."); return; }
    if (terrain && terrain.sheet === d && terrain.fine) return cb(terrain.fine);
    if (d.map.csrc === "file") { mapStatus("Load your LiDAR file again: files aren't kept once the page reloads."); return; }
    fetchContours(cb);
  }
  function getWide(c, cb, ext0) {
    var d = doc();
    if (terrain && terrain.sheet === d && terrain.file) return cb(terrain.wide);
    var w = terrain && terrain.sheet === d && terrain.wide;
    if (w && !ext0) { var fx = (c.e - w.x0) / (w.nx * w.cell), fy = (c.n - w.y0) / (w.ny * w.cell); if (fx > 0.25 && fx < 0.75 && fy > 0.25 && fy < 0.75) return cb(w); }
    var CM = mapClipM(), ext = ext0 || Math.max(800, Math.min(5000, 3 * Math.max(CM.x1 - CM.x0, CM.y1 - CM.y0))), cell = Math.max(1, Math.ceil(ext / 450)), n = Math.ceil(ext / cell), x0 = Math.round(c.e - n * cell / 2), y0 = Math.round(c.n - n * cell / 2);
    var R = RO(), url = R.EA_WCS + "?service=WCS&version=2.0.1&request=GetCoverage&coverageId=" + R.EA_COVERAGE + "&subset=E(" + x0 + "," + (x0 + n * cell) + ")&subset=N(" + y0 + "," + (y0 + n * cell) + ")&scaleSize=i(" + n + "),j(" + n + ")&format=text%2Fplain";
    mapStatus("Fetching " + (n * cell / 1000).toFixed(1) + " km of LiDAR round that point from the Environment Agency (" + cell + " m cells)…");
    fetch(url).then(function (r) { if (!r.ok) throw new Error("the EA service answered " + r.status); return r.text(); }).then(function (t) {
      var g = R.parseWcsText(t); if (noTerrain(g)) { mapStatus(NO_LIDAR); return; } terrain = { sheet: d, fine: terrain && terrain.sheet === d ? terrain.fine : null, wide: g }; cb(g);
    }).catch(function (er) { mapStatus("Couldn't fetch LiDAR: " + er.message + ". The EA's LiDAR covers England only."); });
  }
  /* Outside England the EA service still answers, but with zeros or blanks: a flat sheet of water that would
     send flow lines everywhere. Treat that as no terrain. */
  var NO_LIDAR = "The Environment Agency has no LiDAR there: it covers England only. For Wales or Scotland, download a DTM (for example Natural Resources Wales LiDAR from DataMapWales, or the Scottish remote sensing portal) as an .asc file and use Load LiDAR file.";
  function noTerrain(g) {
    var n = 0, lo = Infinity, hi = -Infinity, step = Math.max(1, Math.floor(g.z.length / 20000));
    for (var q = 0; q < g.z.length; q += step) { var v = g.z[q]; if (v === v && v !== 0) { n++; if (v < lo) lo = v; if (v > hi) hi = v; } }
    return n < 0.02 * g.z.length / step || hi - lo < 0.05; /* a coastal sheet can be mostly sea: only refuse when almost nothing is land */
  }
  function terrainSrc() { var m = doc().map; return m && m.csrc === "file" && m.c && m.c.src ? m.c.src : "EA LiDAR DTM © Environment Agency (OGL)"; }

  /* A ground section along a line drawn on the map: horizontal at the drawing scale (or smaller, to fit),
     vertical exaggerated so the relief reads, with chainage and level rows. */
  function secKey(m) { return [m.x1, m.y1, m.x2, m.y2, m.label].join(","); }
  function makeSection(A, B, g) {
    var d = doc(); if (!d.map || !g) return;
    var lab = nextSectionLetter(), gid = "sec" + Date.now().toString(36), r = buildSection(A, B, g, lab, gid);
    if (!r) { mapStatus("There's no terrain along that line. Fetch EA LiDAR or load a LiDAR file that covers it."); return; }
    var mk = base("section", { x1: r1(A.x), y1: r1(A.y), x2: r1(B.x), y2: r1(B.y), label: lab, sg: gid });
    mk.sk = secKey(mk);
    begin(); d.items.push(mk); r.out.forEach(function (x) { d.items.push(x); }); commit(); persist();
    setSel(r.out);
    mapStatus("Section " + lab + "–" + lab + " drawn: " + r.msg + ". It's selected, so drag it where you want it. Move or flip the section marker and the view redraws to match.");
  }
  /* Keep each section view tied to its marker: when the marker's line or letter changes, redraw the
     profile in place (top-left of the old view kept). Runs inside commit, so it's one undo step. */
  var secWait = false;
  function syncSections() {
    var d = doc(); if (!d.map) return;
    var stale = d.items.filter(function (m) { return m.type === "section" && m.sg && m.sk !== secKey(m); });
    if (!stale.length) return;
    if (!(terrain && terrain.sheet === d && terrain.fine)) {
      if (secWait || d.map.csrc === "file") { if (d.map.csrc === "file") mapStatus("Load your LiDAR file again to update the section view."); return; }
      secWait = true; getFine(function () { secWait = false; begin(); commit(); }); return;
    }
    stale.forEach(function (m) { resection(d, m, terrain.fine); });
  }
  function resection(d, m, g) {
    var old = d.items.filter(function (x) { return x.g === m.sg; });
    if (!old.length) { delete m.sg; delete m.sk; return; }
    var r = buildSection({ x: m.x1, y: m.y1 }, { x: m.x2, y: m.y2 }, g, m.label || "A", m.sg);
    m.sk = secKey(m);
    if (!r) { mapStatus("There's no terrain along the moved section line, so section " + (m.label || "") + " wasn't redrawn."); return; }
    var f0 = old.filter(function (x) { return x.type === "rect"; })[0], f1 = r.out[0], dx = f0 ? Math.min(f0.x1, f0.x2) - Math.min(f1.x1, f1.x2) : 0, dy = f0 ? Math.min(f0.y1, f0.y2) - Math.min(f1.y1, f1.y2) : 0;
    var at = d.items.indexOf(old[0]);
    d.items = d.items.filter(function (x) { return x.g !== m.sg; });
    var neu = r.out.map(function (x) { var n = shifted(x, dx, dy); n.id = x.id; return n; });
    Array.prototype.splice.apply(d.items, [Math.min(at, d.items.length), 0].concat(neu));
    if (sel && ((sel.k === "item" && !byId(sel.id)) || (sel.k === "multi" && sel.ids.some(function (id) { return !byId(id); })))) sel = null;
    mapStatus("Section " + m.label + "–" + m.label + " redrawn: " + r.msg + ".");
  }
  function buildSection(A, B, g, lab, gid) {
    var d = doc();
    var a = w2bng(A), b = w2bng(B), Lm = Math.hypot(b.e - a.e, b.n - a.n), nS = Math.max(20, Math.min(400, Math.round(Lm / (g.cell / 2)))), pr = [], i;
    var zf = function (ch) { var t = ch / Lm; return zAt(g, a.e + (b.e - a.e) * t, a.n + (b.n - a.n) * t); };
    for (i = 0; i <= nS; i++) pr.push([Lm * i / nS, zf(Lm * i / nS)]);
    var zs = pr.map(function (q) { return q[1]; }).filter(function (z) { return z === z; });
    if (zs.length < 2) return null;
    var zmn = Math.min.apply(null, zs), zmx = Math.max.apply(null, zs), I = geo().inner, N = d.dscale || 500;
    var Hs = N; if (Lm * 4000 / Hs > I.w * 0.75) Hs = SCALES.filter(function (n) { return Lm * 4000 / n <= I.w * 0.75; })[0] || 200000;
    var R = Math.max(zmx - zmn, 0.5), Vs = SCALES.filter(function (n) { return R * 4000 / n <= 160; })[0] || Hs; if (Vs > Hs) Vs = Hs;
    var hu = 4000 / Hs, vu = 4000 / Vs, ls = niceStep(R, Math.max(2, Math.floor(R * vu / 24))), datum = Math.floor((zmn - ls * 0.5) / ls) * ls, ztop = Math.ceil((zmx + ls * 0.2) / ls) * ls;
    var W = Lm * hu, Hh = (ztop - datum) * vu, x0 = I.x + (I.w - W) / 2 + 50, yb = r1((A.y + B.y) / 2 < I.y + I.h / 2 ? I.y + I.h - 130 : I.y + 50 + Hh); /* on the other half of the sheet from the line */
    var X = function (ch) { return r1(x0 + ch * hu); }, Y = function (z) { return r1(yb - (z - datum) * vu); };
    var C = "#15233a", G2 = "#8a94a6", out = [];
    var add = function (type, ex) { ex.g = gid; if (!ex.c) ex.c = C; out.push(base(type, ex)); };
    var addT = function (x, y, t, sz, ex) { ex = ex || {}; ex.x = r1(x); ex.y = r1(y); ex.text = t; ex.size = sz; add("text", ex); };
    add("rect", { x1: r1(X(0) - 150), y1: r1(Y(ztop) - 24), x2: r1(X(Lm) + 24), y2: r1(yb + 72), w: 1, ls: "solid", c: "#c9d1dc", fill: true });
    var run = [], flush = function () { if (run.length > 1) add("poly", { pts: run, open: true, w: 4, ls: "solid" }); run = []; };
    pr.forEach(function (q) { if (q[1] === q[1]) run.push([X(q[0]), Y(q[1])]); else flush(); }); flush();
    add("line", { x1: X(0), y1: yb, x2: X(Lm), y2: yb, w: 1, ls: "solid" });
    add("line", { x1: X(0), y1: yb, x2: X(0), y2: Y(ztop), w: 1, ls: "solid" });
    for (var z = datum + ls; z <= ztop + 1e-6; z += ls) { var zl = z.toFixed(ls < 1 ? 2 : 1); add("line", { x1: X(0) - 8, y1: Y(z), x2: X(0), y2: Y(z), w: 1, ls: "solid" }); addT(X(0) - 12 - tw(zl, 11), Y(z) - 5, zl, 11); }
    var cs = niceStep(Lm, Math.max(2, Math.floor(W / 70)));
    for (var ch = 0; ch <= Lm + 1e-6; ch += cs) {
      var zc = zf(ch), cl = ch.toFixed(cs < 1 ? 1 : 0);
      add("line", { x1: X(ch), y1: yb, x2: X(ch), y2: yb + 6, w: 1, ls: "solid" });
      if (zc === zc && ch > 0) add("line", { x1: X(ch), y1: Y(zc), x2: X(ch), y2: yb, w: 1, ls: "dotted", c: G2 });
      addT(X(ch) - tw(cl, 10) / 2, yb + 10, cl, 10);
    }
    addT(X(0) - 30 - tw("Chainage (m)", 10), yb + 10, "Chainage (m)", 10);
    var ve = Hs / Vs;
    addT(X(0), yb + 32, "SECTION " + lab + "–" + lab, 16, { bold: true });
    addT(X(0), yb + 54, "Ground from " + terrainSrc() + ". Horizontal 1:" + Hs + ", vertical 1:" + Vs + (ve > 1 ? " (×" + (Math.round(ve * 10) / 10) + ")" : "") + ". Datum " + datum.toFixed(2) + " m AOD. Indicative only.", 10);
    return { out: out, msg: Math.round(Lm) + " m long, ground from " + zmn.toFixed(2) + " to " + zmx.toFixed(2) + " m AOD" + (zs.length < pr.length ? ", with gaps where there's no LiDAR" : "") };
  }

  function clipRect(P, x0, y0, x1, y1) { /* Sutherland–Hodgman against an axis-aligned box */
    [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].forEach(function (E) {
      var a = E[0], v = E[1], sg = E[2], out = [], ins = function (q) { return (q[a] - v) * sg >= 0; };
      for (var i = 0; i < P.length; i++) {
        var cur = P[i], prev = P[(i + P.length - 1) % P.length], ci = ins(cur), pi = ins(prev);
        if (ci !== pi) { var t = (v - prev[a]) / (cur[a] - prev[a]), q = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]; out.push([r1(q[0]), r1(q[1])]); }
        if (ci) out.push(cur);
      }
      P = out;
    });
    return P;
  }
  /* Flow lines: cells whose upstream area passes a threshold (as in the Catchment runoff tool), traced
     downstream from each head or junction into polylines kept in metres from the map origin. */
  var DXc = [1, 1, 0, -1, -1, -1, 0, 1], DYc = [0, 1, 1, 1, 0, -1, -1, -1];
  function flowLines(g) {
    if (!g.an) g.an = RO().analyse(g);
    var an = g.an, nx = g.nx, ny = g.ny, n = nx * ny, thr = Math.max(40, an.maxAcc / 150), m = doc().map, top = g.y0 + ny * g.cell;
    var on = new Uint8Array(n), up = new Uint8Array(n), down = new Int32Array(n).fill(-1), i;
    for (i = 0; i < n; i++) if (an.acc[i] >= thr && an.dir[i] >= 0) on[i] = 1;
    for (i = 0; i < n; i++) if (on[i]) { var x = i % nx + DXc[an.dir[i]], y = ((i / nx) | 0) + DYc[an.dir[i]]; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; var j = x + y * nx; down[i] = j; if (on[j] && up[j] < 255) up[j]++; }
    var P = function (k) { return [Math.round((g.x0 + (k % nx + 0.5) * g.cell - m.e) * 10) / 10, Math.round((top - (Math.floor(k / nx) + 0.5) * g.cell - m.n) * 10) / 10]; }, lines = [];
    for (i = 0; i < n; i++) {
      if (!on[i] || up[i] === 1) continue;
      var pts = [i], k2 = i, nxt;
      while ((nxt = down[k2]) >= 0) { pts.push(nxt); if (!on[nxt] || up[nxt] !== 1) break; k2 = nxt; }
      if (pts.length > 1) lines.push({ p: dpS(pts.map(P), g.cell * 0.5), a: Math.round(an.acc[pts[pts.length - 2]] * g.cell * g.cell) });
    }
    return { lines: lines, oe: m.e, on: m.n, thr: Math.round(thr * g.cell * g.cell), src: terrainSrc() };
  }
  function showFlow(g, then) {
    var d = doc(); if (!d.map) return;
    if (terrain && terrain.flowG === g && d.map.fl) { if (then) then(); return; }
    mapStatus("Tracing the flow lines…");
    setTimeout(function () {
      if (doc() !== d || !d.map) return;
      d.map.fl = flowLines(g); d.map.flow = true; if (terrain) terrain.flowG = g; persist(); renderAll(); syncControls();
      if (then) then(); else mapStatus("Flow lines shown in blue (each drains at least " + fmtArea(fromM(1) * fromM(1) * d.map.fl.thr).replace(/ \(.*\)$/, "") + "). Click on one where you want the outlet.");
    }, 20);
  }
  function flowStr(m, F) {
    if (!m.fl || m.flow === false || !m.fl.lines.length) return "";
    var o2 = cOff(m, m.fl), W2 = function (q) { return r1(F.cx + (q[0] + o2[0]) / F.mu) + " " + r1(F.cy - (q[1] + o2[1]) / F.mu); }, o = '<g fill="none" stroke="#2f7fd6" stroke-linejoin="round" stroke-linecap="round">';
    m.fl.lines.forEach(function (l) { o += '<path d="M' + l.p.map(W2).join("L") + '" stroke-width="' + r1(0.7 + 1.8 * Math.min(1, Math.log(Math.max(1, l.a / m.fl.thr)) / 5)) + '"/>'; });
    return o + "</g>";
  }

  /* The land draining to a clicked point, from a depression-filled D8 flow model of the LiDAR, as in the
     Catchment runoff tool: outline, longest flow path, outlet and the numbers that tool reports. */
  function findCatchment(p, tries) {
    var d = doc(); if (!d.map) return; var c = p.e != null ? p : w2bng(p);
    var run = function (g) {
      if (doc() !== d || !d.map) return;
      var R = RO(), top = g.y0 + g.ny * g.cell, i = Math.floor((c.e - g.x0) / g.cell), j = Math.floor((top - c.n) / g.cell);
      if (i < 0 || j < 0 || i >= g.nx || j >= g.ny || isNaN(g.z[j * g.nx + i])) { mapStatus("There's no terrain at that point. EA LiDAR covers England only."); return; }
      showFlow(g, function () { mapStatus("Working out where the water goes…"); setTimeout(function () { outline(g, R, top, i, j); }, 20); });
    };
    var outline = function (g, R, top, i, j) {
        var outlet = R.snap(g, g.an, j * g.nx + i, tries ? 2 : Math.max(2, Math.round(10 / g.cell))), cat = R.catchment(g, g.an, outlet);
        if (cat.cells < 4) { mapStatus("Hardly any land drains to that point. Click on one of the blue flow lines."); return; }
        var cE = function (k2) { return g.x0 + (k2 % g.nx + 0.5) * g.cell; }, cN = function (k2) { return top - (Math.floor(k2 / g.nx) + 0.5) * g.cell; };
        if (cat.touchesEdge && !terrain.file && (tries || 0) < 2) { /* fetch a bigger area centred upstream and try again, as the runoff tool does */
          var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (var q = 0; q < cat.mask.length; q++) if (cat.mask[q]) { var qe = cE(q), qn = cN(q); if (qe < x0) x0 = qe; if (qe > x1) x1 = qe; if (qn < y0) y0 = qn; if (qn > y1) y1 = qn; }
          var oE = cE(outlet), oN = cN(outlet), ext = Math.min(12000, g.nx * g.cell * 2.2), bc = { e: (x0 + x1) / 2, n: (y0 + y1) / 2 }, ce = { e: bc.e + (bc.e - oE) * 0.6, n: bc.n + (bc.n - oN) * 0.6 }, lim = ext / 2 * 0.85;
          ce.e = Math.min(Math.max(ce.e, oE - lim), oE + lim); ce.n = Math.min(Math.max(ce.n, oN - lim), oN + lim);
          if (ext > g.nx * g.cell * 1.2) { mapStatus("The catchment runs off the terrain fetched, so fetching a bigger area upstream…"); getWide(ce, function (g2) { c = { e: oE, n: oN }; tries = (tries || 0) + 1; run(g2); }, ext); return; }
        }
        var nx = g.nx + 2, ny = g.ny + 2, z = new Float32Array(nx * ny).fill(-0.5);
        for (var jj = 0; jj < g.ny; jj++) for (var ii = 0; ii < g.nx; ii++) if (cat.mask[jj * g.nx + ii]) z[(jj + 1) * nx + ii + 1] = 0.5;
        var tc = traceContours({ nx: nx, ny: ny, cell: g.cell, x0: g.x0 - g.cell, y0: g.y0 - g.cell, z: z }, 1, 0, 0);
        var loops = (tc ? tc.lines : []).map(function (l) { return l.p.map(function (q2) { var w = bng2w(q2[0], q2[1]); return [r1(w.x), r1(w.y)]; }); }).filter(function (l) { return l.length > 3; });
        var CI = mapClipM().I, inI = function (q2) { return q2[0] >= CI.x && q2[0] <= CI.x + CI.w && q2[1] >= CI.y && q2[1] <= CI.y + CI.h; };
        loops = loops.map(function (l) { return clipRect(l, CI.x, CI.y, CI.x + CI.w, CI.y + CI.h); }).filter(function (l) { return l.length > 2; });
        if (!loops.length) { mapStatus("That catchment lies outside the map area."); return; }
        loops.sort(function (a2, b2) { return shoelace(b2) - shoelace(a2); });
        var gid = "cat" + Date.now().toString(36), B = "#0d6b78", RED = "#d6452f", out = [], cw = function (k2) { var w = bng2w(cE(k2), cN(k2)); return [r1(w.x), r1(w.y)]; };
        out.push(base("hatch", { pts: loops[0], holes: loops.slice(1), pat: "none", bg: B, bo: 0.3, outline: true, w: 2, ls: "solid", c: B, g: gid })); /* shaded like the Catchment runoff tool */
        var fp = dpS(cat.path.map(cw).filter(inI), Math.max(1, g.cell / mapFrame().mu * 0.6));
        if (fp.length > 1) out.push(base("poly", { pts: fp, open: true, w: 3, ls: "solid", c: RED, g: gid }));
        var ow = cw(outlet), rO = 9;
        out.push(base("circle", { x1: ow[0], y1: ow[1], x2: r1(ow[0] + rO), y2: ow[1], w: 2.5, ls: "solid", c: "#15233a", fill: "#f2b705", g: gid }));
        out.push(base("text", { x: r1(ow[0] + 13), y: r1(ow[1] - 8), text: "Outlet " + cat.zOut.toFixed(2) + " m AOD", size: 11, bold: true, mask: true, c: "#15233a", g: gid }));
        var A = cat.area, s1085 = isFinite(cat.slope1085) && cat.slope1085 > 0 ? cat.slope1085 : cat.slope, at = (A / 10000).toFixed(A >= 1e5 ? 1 : 2) + " ha";
        var tl = ["Catchment " + at + " (" + cat.cells.toLocaleString("en-GB") + " cells)", "Longest flow path " + Math.round(cat.L) + " m, " + cat.zTop.toFixed(1) + " to " + cat.zOut.toFixed(1) + " m AOD", "Slope along path " + (s1085 * 100).toFixed(2) + " % (10–85%)", "Outlet E " + Math.round(cE(outlet)) + ", N " + Math.round(cN(outlet))];
        var cx = 0, cy = 0; loops[0].forEach(function (q2) { cx += q2[0]; cy += q2[1]; }); cx /= loops[0].length; cy /= loops[0].length;
        var twm = 0; tl.forEach(function (t) { twm = Math.max(twm, tw(t, 12)); });
        out.push(base("text", { x: r1(cx - twm / 2), y: r1(cy - 30), text: tl.join("\n"), size: 12, mask: true, c: "#15233a", g: gid }));
        begin(); out.forEach(function (x) { d.items.push(x); }); commit(); persist(); setSel(out);
        mapStatus("Catchment of " + at + " from " + g.cell + " m LiDAR cells: catchment shaded, longest flow path in red, outlet in yellow. " + (cat.touchesEdge ? "It still runs off the edge of the terrain, so the real catchment is bigger" + (terrain.file ? ": load a larger LiDAR file." : ".") + " " : "") + "Indicative only: drains, culverts and buildings aren't in the terrain model, so check it on site.");
    };
    getWide(c, run);
  }

  /* A single fall arrow where you click, pointing down the steepest slope and labelled with the gradient. */
  function fallArrowAt(p, g) {
    var d = doc(); if (!d.map) return;
    var F = mapFrame(), c = w2bng(p), hm = Math.max(g.cell * 2, 30 * F.mu / 4), C = "#0d6b78";
    var zx1 = zAt(g, c.e - hm, c.n), zx2 = zAt(g, c.e + hm, c.n), zy1 = zAt(g, c.e, c.n - hm), zy2 = zAt(g, c.e, c.n + hm);
    if (!(zx1 === zx1 && zx2 === zx2 && zy1 === zy1 && zy2 === zy2)) { mapStatus("There's no terrain there."); return; }
    var gx = (zx2 - zx1) / (2 * hm), gy = (zy2 - zy1) / (2 * hm), s = Math.hypot(gx, gy);
    if (s < 0.002) { mapStatus("The ground is flat there (flatter than 1:500)."); return; }
    var uv = rotS({ cx: 0, cy: 0, rot: F.rot }, -gx / s, gy / s), ux = uv.x, uy = uv.y, L = 28, n = 1 / s, lab = "1:" + (n < 10 ? (Math.round(n * 10) / 10) : Math.round(n)), gid = "fa" + Date.now().toString(36);
    var out = [base("arrow", { x1: r1(p.x - ux * L), y1: r1(p.y - uy * L), x2: r1(p.x + ux * L), y2: r1(p.y + uy * L), w: 2, ls: "solid", c: C, g: gid }),
      base("text", { x: r1(p.x - uy * 16 - tw(lab, 11) / 2), y: r1(p.y + ux * 16 - 6), text: lab, size: 11, mask: true, c: C, g: gid })];
    begin(); out.forEach(function (it) { d.items.push(it); }); commit(); persist(); renderContent();
    mapStatus("Fall arrow added: " + lab + " (" + (s * 100).toFixed(1) + " %) over about " + Math.round(2 * hm) + " m. Click to add more; Esc or Fall arrow again to stop.");
  }
  $("sk-mapsect").addEventListener("click", function () { if (!doc().map) { mapStatus("Place the map first."); return; } setMapMode("sect"); });
  $("sk-mapcatch").addEventListener("click", function () {
    var d = doc(); if (!d.map) { mapStatus("Place the map first."); return; } if (!d.dscale) { mapStatus("Set a drawing scale first."); return; }
    setMapMode("catch"); if (mapMode !== "catch") return;
    getWide({ e: d.map.e, n: d.map.n }, function (g) { showFlow(g); });
  });
  $("sk-mapfall").addEventListener("click", function () { if (!doc().map) { mapStatus("Place the map first."); return; } setMapMode("fall"); if (mapMode === "fall") getFine(function () { mapStatus("Click on the map to add a fall arrow there."); }); });
  $("sk-mapflow").addEventListener("change", function () { var v = this.checked; mapSet(function (m) { m.flow = v; }); });

  /* ---------- DXF export ----------
     Writes an AutoCAD R12 (AC1009) ASCII DXF, which every CAD package reads. Each item is drawn to a
     hidden SVG and its lines, shapes and text are read back with their transforms applied, so symbols
     come out exactly as on screen. Units are millimetres: real-world mm at the drawing scale, or paper
     mm when the sketch is not to scale. Layers follow the kind of item; colours map to the nearest
     AutoCAD colour; line types are carried. Hatches are written as their boundary plus pattern lines. */
  var DXF_LAYER = { stroke: "SK-SKETCH", line: "SK-LINES", arrow: "SK-LINES", rect: "SK-LINES", circle: "SK-LINES", poly: "SK-LINES", brk: "SK-LINES",
    cloud: "SK-REVISION", member: "SK-STRUCTURE", support: "SK-STRUCTURE", pload: "SK-LOADS", udl: "SK-LOADS", moment: "SK-LOADS", dim: "SK-DIMS",
    text: "SK-TEXT", leader: "SK-NOTES", hatch: "SK-HATCH", section: "SK-SYMBOLS", north: "SK-SYMBOLS", slope: "SK-SYMBOLS", wl: "SK-SYMBOLS", xhair: "SK-SYMBOLS" };
  var DXF_LT = { dashed: "DASHED", dashdot: "DASHDOT", dotted: "DOTTED", centre: "CENTER" };
  function aci(col) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(col || ""), rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(col || ""), r, g, b;
    if (m) { r = parseInt(m[1], 16); g = parseInt(m[2], 16); b = parseInt(m[3], 16); } else if (rgb) { r = +rgb[1]; g = +rgb[2]; b = +rgb[3]; } else return 256;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, sat = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (sat < 0.25 || mx - mn < 40) return l > 0.75 ? 9 : l > 0.35 ? 8 : 7;
    var h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h *= 60;
    return h < 18 || h >= 330 ? 1 : h < 48 ? 30 : h < 70 ? 2 : h < 165 ? 3 : h < 200 ? 4 : h < 260 ? 5 : 6;
  }
  function dxfText(t) { return String(t).replace(/[^\x20-\x7e]/g, function (ch) { return "\\U+" + ("000" + ch.charCodeAt(0).toString(16).toUpperCase()).slice(-4); }); }
  function exportDxf() {
    var d = doc(), G = geo(), N = d.dscale || 1, f = 0.25 * N, out = [], n = 0, ext = [1e9, 1e9, -1e9, -1e9];
    function X(x) { return x * f; } function Y(y) { return (G.H - y) * f; }
    function num(v) { return (Math.round(v * 1e4) / 1e4).toString(); }
    function pair(code, x, y) { var px = X(x), py = Y(y); ext[0] = Math.min(ext[0], px); ext[1] = Math.min(ext[1], py); ext[2] = Math.max(ext[2], px); ext[3] = Math.max(ext[3], py); out.push(code, num(px), code + 10, num(py), code + 20, "0"); }
    function head0(type, L, col, lt) { out.push("0", type, "8", L); if (lt) out.push("6", lt); if (col !== 256) out.push("62", String(col)); n++; }
    function line(a, b, L, col, lt) { head0("LINE", L, col, lt); pair(10, a[0], a[1]); pair(11, b[0], b[1]); }
    function pline(pts, closed, L, col, lt, elev) {
      if (pts.length < 2) return; if (pts.length === 2 && !closed && elev == null) return line(pts[0], pts[1], L, col, lt);
      head0("POLYLINE", L, col, lt); out.push("66", "1", "70", closed ? "1" : "0", "10", "0", "20", "0", "30", elev == null ? "0" : num(elev * 1000));
      pts.forEach(function (q) { out.push("0", "VERTEX", "8", L); pair(10, q[0], q[1]); }); out.push("0", "SEQEND", "8", L);
    }
    function solid(pts, L, col) { head0("SOLID", L, col); var q = pts.length === 3 ? [pts[0], pts[1], pts[2], pts[2]] : [pts[0], pts[1], pts[3], pts[2]]; q.forEach(function (v, i) { pair(10 + i, v[0], v[1]); }); }
    function circle(c, r, L, col) { head0("CIRCLE", L, col); pair(10, c[0], c[1]); out.push("40", num(r * f)); }
    function text(p, h, s2, rot, just, L, col) {
      head0("TEXT", L, col); pair(10, p[0], p[1]); out.push("40", num(h * f), "1", dxfText(s2)); if (rot) out.push("50", num(rot));
      if (just) { out.push("72", String(just)); pair(11, p[0], p[1]); }
    }
    /* walk an SVG fragment drawn into a hidden sheet-sized SVG */
    var host = document.createElementNS(NS, "svg"); host.setAttribute("viewBox", "0 0 " + G.W + " " + G.H); host.setAttribute("width", G.W); host.setAttribute("height", G.H);
    host.style.cssText = "position:absolute;left:-100000px;top:0;visibility:hidden"; document.body.appendChild(host);
    function walk(markup, L0, ls) {
      host.innerHTML = markup;
      Array.prototype.forEach.call(host.querySelectorAll("line,rect,circle,path,polygon,polyline,text"), function (el) {
        var L = el.closest(".sk-wm") ? "SK-WATERMARK" : L0, cs = getComputedStyle(el), st = cs.stroke, fl = cs.fill, hasS = st && st !== "none", hasF = fl && fl !== "none" && !/url\(/.test(fl);
        var col = aci(hasS ? st : fl), white = !hasS && hasF && aci(fl) === 9 && /255, 255, 255/.test(fl);
        if (white) return; if (L === "SK-WATERMARK") col = 9;
        var M = el.getCTM(), T = function (x, y) { return [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]; }, sc = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));
        var da = el.getAttribute("stroke-dasharray"), lt = da ? (DXF_LT[ls] || "CENTER") : null, tag = el.tagName.toLowerCase(), A = function (k2) { return +el.getAttribute(k2) || 0; };
        if (tag === "text") {
          var fs = parseFloat(el.getAttribute("font-size")) || 14, an = el.getAttribute("text-anchor"), rot = -Math.atan2(M.b, M.a) * 180 / Math.PI;
          text(T(A("x"), A("y")), fs * 0.72 * sc, el.textContent, Math.abs(rot) > 0.01 ? rot : 0, an === "middle" ? 1 : an === "end" ? 2 : 0, L, col); return;
        }
        if (tag === "line") { line(T(A("x1"), A("y1")), T(A("x2"), A("y2")), L, col, lt); return; }
        if (tag === "circle") { var r = A("r") * sc; if (r > 0) circle(T(A("cx"), A("cy")), r, L, col); return; }
        if (tag === "rect") { var x = A("x"), y = A("y"), w = A("width"), h = A("height"); if (!w || !h) return; pline([T(x, y), T(x + w, y), T(x + w, y + h), T(x, y + h)], true, L, col, lt); return; }
        var dd = tag === "path" ? el.getAttribute("d") || "" : "M" + (el.getAttribute("points") || "") + (tag === "polygon" ? "Z" : "");
        var loops = [];
        if (/[ACQSTacqst]/.test(dd)) { /* curves: sample along the path */
          var tl = el.getTotalLength(), steps = Math.max(8, Math.ceil(tl / 3)), pts = [];
          for (var i = 0; i <= steps; i++) { var q = el.getPointAtLength(tl * i / steps); pts.push(T(q.x, q.y)); }
          loops.push({ pts: pts, closed: /[Zz]\s*$/.test(dd) });
        } else {
          var tok = dd.match(/[MLHVZmlhvz]|-?[\d.]+(?:e-?\d+)?/g) || [], cur = null, cx2 = 0, cy2 = 0, cmd = "M", sx = 0, sy = 0;
          for (var j = 0; j < tok.length;) {
            var t2 = tok[j]; if (/[A-Za-z]/.test(t2)) { cmd = t2; j++; if (cmd === "Z" || cmd === "z") { if (cur) { cur.closed = true; } cx2 = sx; cy2 = sy; cur = null; } continue; }
            var rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
            if (C === "H") { cx2 = (rel ? cx2 : 0) + +tok[j++]; } else if (C === "V") { cy2 = (rel ? cy2 : 0) + +tok[j++]; } else { cx2 = (rel ? cx2 : 0) + +tok[j++]; cy2 = (rel ? cy2 : 0) + +tok[j++]; }
            if (C === "M" || !cur) { cur = { pts: [], closed: false }; loops.push(cur); sx = cx2; sy = cy2; if (C === "M") cmd = rel ? "l" : "L"; }
            cur.pts.push(T(cx2, cy2));
          }
        }
        loops.forEach(function (lp) {
          if (hasF && !hasS && lp.pts.length >= 3 && lp.pts.length <= 4) solid(lp.pts, L, col);
          else pline(lp.pts, lp.closed || (hasF && !hasS), L, col, lt);
        });
      });
    }
    /* hatch pattern lines: parallel lines clipped to the hatch loops (even-odd) */
    var HP = { diag: [[-45, 14]], cross: [[-45, 14], [45, 14]], steel: [[-45, 6]], earth: [[-45, 10]] };
    function hatchLines(it, L, col) {
      var spec = HP[it.pat]; if (!spec) return; var loops = [it.pts].concat(it.holes || []), ps = it.ps || 1;
      spec.forEach(function (sp) {
        var a = sp[0] * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), gap = sp[1] / Math.SQRT2 * ps;
        var rot = loops.map(function (lp) { return lp.map(function (q) { return [q[0] * ca + q[1] * sa, -q[0] * sa + q[1] * ca]; }); });
        var y0 = 1e9, y1 = -1e9; rot.forEach(function (lp) { lp.forEach(function (q) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); });
        for (var yy = Math.ceil(y0 / gap) * gap; yy <= y1; yy += gap) {
          var xs = [];
          rot.forEach(function (lp) { for (var i = 0; i < lp.length; i++) { var p1 = lp[i], p2 = lp[(i + 1) % lp.length]; if ((p1[1] <= yy) !== (p2[1] <= yy)) xs.push(p1[0] + (yy - p1[1]) / (p2[1] - p1[1]) * (p2[0] - p1[0])); } });
          xs.sort(function (u, v) { return u - v; });
          for (var k2 = 0; k2 + 1 < xs.length; k2 += 2) line([xs[k2] * ca - yy * sa, xs[k2] * sa + yy * ca], [xs[k2 + 1] * ca - yy * sa, xs[k2 + 1] * sa + yy * ca], L, col);
        }
      });
    }
    var layers = {}, skipped = 0, insetSkipped = 0;
    try {
      if (d.showDraw) d.items.forEach(function (it) {
        var L = DXF_LAYER[it.type] || "SK-OTHER", col = aci(it.c || "#15233a"); layers[L] = 1;
        if (it.type === "hatch") {
          [it.pts].concat(it.holes || []).forEach(function (lp) { if (it.outline) pline(lp, true, L, col, DXF_LT[it.ls]); else pline(lp, true, "SK-HATCH-BOUNDARY", col); });
          if (!it.outline) layers["SK-HATCH-BOUNDARY"] = 1;
          hatchLines(it, L, col); if (!HP[it.pat]) skipped++;
          return;
        }
        if (it.type === "inset") { insetSkipped++; layers["SK-DETAILS"] = 1; walk(insetFrame(it), "SK-DETAILS"); return; }
        walk(draw(it), L, it.ls);
      });
      if (d.map && d.map.show !== false && d.map.cont !== false && d.map.c && d.dscale) {
        var MF = mapFrame(); layers["SK-CONTOURS"] = 1;
        var dO = cOff(d.map, d.map.c); d.map.c.lines.forEach(function (l) { pline(l.p.map(function (q) { var w = rotS(MF, MF.cx + (q[0] + dO[0]) / MF.mu, MF.cy - (q[1] + dO[1]) / MF.mu); return [w.x, w.y]; }), false, "SK-CONTOURS", 34, null, l.z); });
        if (d.map.on) mapLayers().forEach(function (L) { var lay = d.map.L && d.map.L[L.id]; if (!d.map.on[L.id] || !lay || !lay.f) return; var lo = cOff(d.map, lay), LN = "SK-MAP-" + L.id.toUpperCase(); layers[LN] = 1; lay.f.forEach(function (f) { (f.r || (f.p ? [[f.p, [f.p[0] + 0.5, f.p[1]]]] : [])).forEach(function (rg) { pline(rg.map(function (q) { var w = rotS(MF, MF.cx + (q[0] + lo[0]) / MF.mu, MF.cy - (q[1] + lo[1]) / MF.mu); return [w.x, w.y]; }), !L.line, LN, aci(L.stroke)); }); }); });
      }
      walk(frameStr(true), "SK-FRAME"); layers["SK-FRAME"] = 1; if (d.wm) layers["SK-WATERMARK"] = 1;
    } finally { host.remove(); }
    /* the file */
    var LT = [["CONTINUOUS", "Solid line", []], ["DASHED", "Dashed __ __ __", [5, -3]], ["DASHDOT", "Dash dot __ . __ .", [8, -3, 0, -3]], ["DOTTED", "Dotted . . . .", [0, -2.4]], ["CENTER", "Centre ____ _ ____", [14, -3, 3, -3]]];
    var hd = ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "9", "$INSBASE", "10", "0", "20", "0", "30", "0",
      "9", "$EXTMIN", "10", num(ext[0]), "20", num(ext[1]), "30", "0", "9", "$EXTMAX", "10", num(ext[2]), "20", num(ext[3]), "30", "0",
      "9", "$LIMMIN", "10", "0", "20", "0", "9", "$LIMMAX", "10", num(G.W * f), "20", num(G.H * f), "9", "$LTSCALE", "40", num(N * 1.5), "9", "$INSUNITS", "70", "4", "0", "ENDSEC"];
    var tb = ["0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LTYPE", "70", String(LT.length)];
    LT.forEach(function (l) { tb.push("0", "LTYPE", "2", l[0], "70", "0", "3", l[1], "72", "65", "73", String(l[2].length), "40", num(l[2].reduce(function (a, b) { return a + Math.abs(b); }, 0))); l[2].forEach(function (v) { tb.push("49", num(v)); }); });
    tb.push("0", "ENDTAB", "0", "TABLE", "2", "LAYER", "70", String(Object.keys(layers).length + 1), "0", "LAYER", "2", "0", "70", "0", "62", "7", "6", "CONTINUOUS");
    Object.keys(layers).forEach(function (L) { tb.push("0", "LAYER", "2", L, "70", "0", "62", L === "SK-WATERMARK" ? "9" : L === "SK-HATCH" || L === "SK-HATCH-BOUNDARY" ? "8" : "7", "6", "CONTINUOUS"); });
    tb.push("0", "ENDTAB", "0", "TABLE", "2", "STYLE", "70", "1", "0", "STYLE", "2", "STANDARD", "70", "0", "40", "0", "41", "1", "50", "0", "71", "0", "42", "2.5", "3", "txt", "4", "", "0", "ENDTAB", "0", "ENDSEC");
    var all = hd.concat(tb, ["0", "SECTION", "2", "ENTITIES"], out, ["0", "ENDSEC", "0", "EOF"]);
    var note = (d.map && d.map.osm !== false ? "The " + (d.map.base === "sat" ? "satellite" : "OpenStreetMap") + " backdrop isn't included in the DXF. " : "") + "DXF saved: " + n + " objects on " + Object.keys(layers).length + " layers, in millimetres " + (d.dscale ? "at true size (1:" + N + ")." : "at paper size (the sketch is not to scale).") + " Line weights, images and the xref aren't included." + (insetSkipped ? " Detail windows go in as their frame and title only." : "") + (skipped ? " Concrete, sand, granular and solid hatches come out as their boundary only." : "");
    return { text: all.join("\r\n") + "\r\n", note: note, count: n };
  }

  /* ---------- Pick-point hatch ----------
     Rasterises the lines and strokes (thickened by a small gap tolerance), flood-fills from the clicked point
     inside the drawing frame, then traces the filled region back into outline loops. Loops inside the region
     (islands) become holes. The hatch remembers the point and the items that bound it, and is traced again
     whenever one of those items changes. */
  var hatchBy = "pick", GAP = 4; /* 4 units = 1 mm on the printed sheet */
  $("sk-hby").addEventListener("change", function () { hatchBy = this.value; setTimeout(updateCtx, 0); pend = null; renderLive(); setTool("hatch"); if (hatchBy === "outline") status("Click a rectangle, circle, polygon, cloud or closed pen stroke, on its line or inside it, to hatch it."); });
  /* Each item's outline as polylines, for working out which items bound a hatch. */
  function outlineOf(it) {
    if (it.type === "rect") { var a = Math.min(it.x1, it.x2), b = Math.min(it.y1, it.y2), c = Math.max(it.x1, it.x2), d = Math.max(it.y1, it.y2); return [[a, b], [c, b], [c, d], [a, d], [a, b]]; }
    if (it.type === "circle") { var R = Math.hypot(it.x2 - it.x1, it.y2 - it.y1), o = [], n = Math.max(16, Math.ceil(R / 4)); for (var i = 0; i <= n; i++) o.push([it.x1 + R * Math.cos(i / n * 2 * Math.PI), it.y1 + R * Math.sin(i / n * 2 * Math.PI)]); return o; }
    if (it.type === "stroke") return it.pts;
    if (it.type === "hatch" || it.type === "poly") return it.pts.concat([it.pts[0]]);
    return [[it.x1, it.y1], [it.x2, it.y2]];
  }
  function bndCandidates() { return doc().items.filter(function (it) { return /^(stroke|line|member|rect|circle|poly|arrow)$/.test(it.type) || (it.type === "hatch" && it.outline && !it.seed); }); }
  function strokeItem(cx, it) {
    cx.lineWidth = (it.w || 2) + 2 * GAP; cx.beginPath();
    if (it.type === "rect") { cx.rect(Math.min(it.x1, it.x2), Math.min(it.y1, it.y2), Math.abs(it.x2 - it.x1), Math.abs(it.y2 - it.y1)); }
    else if (it.type === "circle") { cx.arc(it.x1, it.y1, Math.hypot(it.x2 - it.x1, it.y2 - it.y1), 0, Math.PI * 2); }
    else if (it.type === "stroke" || it.type === "hatch" || it.type === "poly") {
      var loops = [it.pts].concat(it.holes || []);
      loops.forEach(function (pts) { pts.forEach(function (q, i) { if (i) cx.lineTo(q[0], q[1]); else cx.moveTo(q[0], q[1]); }); if (it.type !== "stroke") cx.closePath(); if (pts.length === 1) cx.lineTo(pts[0][0] + 0.01, pts[0][1]); });
    } else { cx.moveTo(it.x1, it.y1); cx.lineTo(it.x2, it.y2); }
    cx.stroke();
  }
  function traceRegion(seed) {
    var G = geo(), W = G.W, Hh = G.H, cv = document.createElement("canvas"); cv.width = W; cv.height = Hh;
    var cx = cv.getContext("2d"); cx.lineCap = "round"; cx.lineJoin = "round"; cx.strokeStyle = "#000";
    var cands = bndCandidates(); cands.forEach(function (it) { strokeItem(cx, it); });
    var px = cx.getImageData(0, 0, W, Hh).data, wall = new Uint8Array(W * Hh), i;
    for (i = 0; i < W * Hh; i++) wall[i] = px[i * 4 + 3] > 40 ? 1 : 0;
    var x0 = Math.ceil(G.inner.x), y0 = Math.ceil(G.inner.y), x1 = Math.floor(G.inner.x + G.inner.w) - 1, y1 = Math.floor(G.inner.y + G.inner.h) - 1;
    var sx = Math.round(seed.x), sy = Math.round(seed.y);
    if (sx < x0 || sx > x1 || sy < y0 || sy > y1) return { err: "Click inside the drawing frame." };
    if (wall[sy * W + sx]) return { err: "That's on a line. Click inside the area you want hatched." };
    /* scanline flood fill */
    var fill = new Uint8Array(W * Hh), stack = [sx, sy], open = false, count = 0;
    while (stack.length) {
      var y = stack.pop(), x = stack.pop(), xl = x, xr = x;
      if (fill[y * W + x]) continue;
      while (xl > x0 && !wall[y * W + xl - 1] && !fill[y * W + xl - 1]) xl--;
      while (xr < x1 && !wall[y * W + xr + 1] && !fill[y * W + xr + 1]) xr++;
      if (xl === x0 || xr === x1 || y === y0 || y === y1) { open = true; break; }
      for (var xx = xl; xx <= xr; xx++) {
        fill[y * W + xx] = 1; count++;
        if (!wall[(y - 1) * W + xx] && !fill[(y - 1) * W + xx]) stack.push(xx, y - 1);
        if (!wall[(y + 1) * W + xx] && !fill[(y + 1) * W + xx]) stack.push(xx, y + 1);
      }
    }
    if (open) return { err: "That area isn't closed, so the hatch would spill across the sheet. Close the gap (gaps under about 2 mm are bridged) or drag a rectangle instead." };
    if (count < 30) return { err: "That area is too small to hatch." };
    /* grow the region back out to the line centres, which also closes the bridged gaps */
    var r = GAP + 1, tmp = new Uint8Array(W * Hh), grown = new Uint8Array(W * Hh), yy;
    for (yy = 0; yy < Hh; yy++) { var run = -1e9; for (xx = 0; xx < W; xx++) { if (fill[yy * W + xx]) run = xx; if (xx - run <= r) tmp[yy * W + xx] = 1; } run = 1e9; for (xx = W - 1; xx >= 0; xx--) { if (fill[yy * W + xx]) run = xx; if (run - xx <= r) tmp[yy * W + xx] = 1; } }
    for (xx = 0; xx < W; xx++) { var rn = -1e9; for (yy = 0; yy < Hh; yy++) { if (tmp[yy * W + xx]) rn = yy; if (yy - rn <= r) grown[yy * W + xx] = 1; } rn = 1e9; for (yy = Hh - 1; yy >= 0; yy--) { if (tmp[yy * W + xx]) rn = yy; if (rn - yy <= r) grown[yy * W + xx] = 1; } }
    /* which items bound it: any sample along an item that the grown region reaches */
    var bids = cands.filter(function (it) {
      var segs = outlineOf(it), d = (it.w || 2) / 2 + 1;
      for (var j = 0; j < segs.length; j++) {
        var a = segs[j], b = segs[j + 1] || a, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
        for (var t = 0; t <= n; t++) { var qx = Math.round(a[0] + (b[0] - a[0]) * t / n), qy = Math.round(a[1] + (b[1] - a[1]) * t / n);
          for (var o = -d; o <= d; o += d) { var ix = Math.min(W - 1, Math.max(0, qx + Math.round(o))), iy = Math.min(Hh - 1, Math.max(0, qy)); if (grown[iy * W + ix]) return true; ix = Math.min(W - 1, Math.max(0, qx)); iy = Math.min(Hh - 1, Math.max(0, qy + Math.round(o))); if (grown[iy * W + ix]) return true; } }
        if (!segs[j + 1]) break;
      }
      return false;
    }).map(function (it) { return it.id; });
    return { loops: contours(grown, W, Hh), bids: bids };
  }
  /* Pixel-edge contour tracing, then straight runs merged and the outline simplified. */
  function contours(m, W, Hh) {
    var nxt = {}, x, y, W1 = W + 1;
    function add(ax, ay, bx, by) { var k1 = ay * W1 + ax; (nxt[k1] || (nxt[k1] = [])).push(by * W1 + bx); }
    for (y = 1; y < Hh - 1; y++) for (x = 1; x < W - 1; x++) {
      if (!m[y * W + x]) continue;
      if (!m[(y - 1) * W + x]) add(x, y, x + 1, y);
      if (!m[y * W + x + 1]) add(x + 1, y, x + 1, y + 1);
      if (!m[(y + 1) * W + x]) add(x + 1, y + 1, x, y + 1);
      if (!m[y * W + x - 1]) add(x, y + 1, x, y);
    }
    var loops = [];
    Object.keys(nxt).forEach(function (sk) {
      var start = +sk;
      while (nxt[start] && nxt[start].length) {
        var loop = [], cur = start, guard = 0;
        do { loop.push([cur % W1, Math.floor(cur / W1)]); var l = nxt[cur]; var nk = l.pop(); if (!l.length) delete nxt[cur]; cur = nk; } while (cur !== start && nxt[cur] && ++guard < 2e6);
        if (loop.length > 3) loops.push(loop);
      }
    });
    function area(L) { var a = 0; for (var i = 0; i < L.length; i++) { var p = L[i], q = L[(i + 1) % L.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
    function dp(P, eps) {
      if (P.length < 3) return P;
      var a = P[0], b = P[P.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, md = 0, mi = 0;
      for (var i = 1; i < P.length - 1; i++) { var d = L > 1e-9 ? Math.abs(dy * P[i][0] - dx * P[i][1] + b[0] * a[1] - b[1] * a[0]) / L : Math.hypot(P[i][0] - a[0], P[i][1] - a[1]); if (d > md) { md = d; mi = i; } }
      if (md <= eps) return [a, b];
      return dp(P.slice(0, mi + 1), eps).slice(0, -1).concat(dp(P.slice(mi), eps));
    }
    return loops.filter(function (L) { return area(L) > 12; }).map(function (L) {
      var far = 0, fd = 0; L.forEach(function (p, i) { var d = Math.hypot(p[0] - L[0][0], p[1] - L[0][1]); if (d > fd) { fd = d; far = i; } });
      var s1 = dp(L.slice(0, far + 1), 0.9), s2 = dp(L.slice(far).concat([L[0]]), 0.9);
      return s1.slice(0, -1).concat(s2.slice(0, -1));
    }).sort(function (a, b) { return area(b) - area(a); });
  }
  function sigOf(ids) { var s = ids.map(function (id) { var it = byId(id); return it ? JSON.stringify([it.pts, it.holes, it.x1, it.y1, it.x2, it.y2, it.w]) : "x"; }).join("|"), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }
  function pickHatch(p) {
    var t0 = Date.now(), r = traceRegion(p);
    if (r.err) { status(r.err); return; }
    var it = base("hatch", { pts: r.loops[0], holes: r.loops.slice(1), pat: style.pat, outline: false, w: Math.min(style.w, 4), ls: style.ls, seed: { x: r1(p.x), y: r1(p.y) }, bids: r.bids, sig: sigOf(r.bids) });
    begin(); doc().items.unshift(it); commit(); selectAfterCreate(it); /* picked hatches sit under the lines that bound them */
    status("Hatched " + (r.loops.length > 1 ? "the area, leaving " + (r.loops.length - 1) + (r.loops.length === 2 ? " island" : " islands") + " clear" : "the area") + ". It follows its boundary if you edit those lines." + (Date.now() - t0 > 1500 ? "" : ""));
  }
  /* Select an outline: click a closed shape (rectangle, circle, polygon, cloud or a closed pen stroke), on its
     line or inside it, and the hatch fills it exactly. The hatch follows the shape when it is edited. */
  function closedPts(it) {
    if (!it) return null;
    if (it.type === "rect" || it.type === "cloud") return outlineOf({ type: "rect", x1: it.x1, y1: it.y1, x2: it.x2, y2: it.y2 }).slice(0, -1);
    if (it.type === "circle") { var R = Math.hypot(it.x2 - it.x1, it.y2 - it.y1), n = Math.max(48, Math.ceil(R / 2)), o = []; for (var i = 0; i < n; i++) o.push([it.x1 + R * Math.cos(i / n * 2 * Math.PI), it.y1 + R * Math.sin(i / n * 2 * Math.PI)]); return o; } /* smooth enough to sit on the drawn circle */
    if (it.type === "poly" && it.pts && it.pts.length > 2 && !it.open) return it.pts.slice();
    if (it.type === "stroke" && it.pts && it.pts.length > 2) { var a = it.pts[0], b = it.pts[it.pts.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 8) return it.pts.slice(0, -1); }
    return null;
  }
  function inPoly(P, x, y) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; } return c; }
  function polyArea(P) { var a = 0; for (var i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return Math.abs(a / 2); }
  function outlineHatch(p) {
    var hit = itemAtPt(p), src = closedPts(hit) ? hit : null;
    if (!src) { var best = null, ba = Infinity; doc().items.forEach(function (it) { if (it.type === "hatch") return; var P = closedPts(it); if (P && inPoly(P, p.x, p.y)) { var A = polyArea(P); if (A < ba) { ba = A; best = it; } } }); src = best; } /* inside several: the smallest */
    if (!src) { status(hit ? "That " + itemName(hit).toLowerCase() + " isn't a closed outline. Click a rectangle, circle, polygon, cloud or closed pen stroke." : "Click the line of a closed shape, or inside it, to hatch it."); return; }
    var it = base("hatch", { pts: closedPts(src).map(function (q) { return [r1(q[0]), r1(q[1])]; }), pat: style.pat, outline: false, w: Math.min(style.w, 4), ls: style.ls, src: src.id, sig: sigOf([src.id]) });
    begin(); var ix = doc().items.indexOf(src); doc().items.splice(Math.max(0, ix), 0, it); commit(); selectAfterCreate(it); /* just under its shape */
    status("Hatched the " + itemName(src).toLowerCase() + ". The hatch follows it if you edit the shape.");
  }
  /* Called on every commit: re-trace any picked hatch whose boundary items have changed. */
  function reHatch() {
    var warn = false;
    doc().items.forEach(function (it) {
      if (it.type === "hatch" && it.src) { var so = byId(it.src), sg0 = sigOf([it.src]); if (so && sg0 !== it.sig) { var P0 = closedPts(so); if (P0) it.pts = P0.map(function (q) { return [r1(q[0]), r1(q[1])]; }); it.sig = sg0; } return; } /* an outline hatch follows its shape */
      if (it.type !== "hatch" || !it.seed || !it.bids) return;
      var sg = sigOf(it.bids); if (sg === it.sig) return;
      var r = traceRegion(it.seed);
      if (r.err) { it.sig = sg; warn = true; return; }
      it.pts = r.loops[0]; it.holes = r.loops.slice(1); it.bids = r.bids; it.sig = sigOf(r.bids);
    });
    if (warn) status("A hatch kept its last shape because its boundary is no longer closed.");
  }

  /* ---------- Typical details ---------- */
  var TPL = window.CPSketchTemplates || [];
  (function () {
    var groups = [], o = '<option value="">Insert typical detail…</option>';
    TPL.forEach(function (t) { if (groups.indexOf(t.group) < 0) groups.push(t.group); });
    groups.forEach(function (g) { o += '<optgroup label="' + esc(g) + '">' + TPL.map(function (t, i) { return t.group === g ? '<option value="' + i + '">' + esc(t.name) + "</option>" : ""; }).join("") + "</optgroup>"; });
    $("sk-tpl").innerHTML = o;
  })();
  function buildTemplate(t) {
    var items = [], K = "#15233a", GREY = "#7a7f87";
    function add(type, o) { o.type = type; o.c = o.c || K; items.push(o); return o; }
    function wOf(o, d) { return o && o.w != null ? o.w : d; }
    var T = {
      L: function (x1, y1, x2, y2, o) { o = o || {}; return add("line", { x1: x1, y1: y1, x2: x2, y2: y2, w: wOf(o, 2), ls: o.ls || "solid", c: o.c }); },
      PL: function (pts, o) { for (var i = 1; i < pts.length; i++) T.L(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o); },
      R: function (x1, y1, x2, y2) { return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]; },
      H: function (pts, pat, o) { o = o || {}; return add("hatch", { pts: pts, pat: pat, outline: o.outline !== false, w: wOf(o, 1.6), ls: o.ls || "solid", c: o.c || GREY, oc: o.oc || K }); },
      circ: function (cx, cy, r, n) { var p = []; n = n || 36; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; p.push([r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))]); } return p; },
      C: function (cx, cy, r, pat, o) { return T.H(T.circ(cx, cy, r), pat || "solid", o); },
      X: function (x, y, text, size, bold, c) { return add("text", { x: x, y: y, text: text, size: size || 14, bold: !!bold, c: c }); },
      N: function (ax, ay, tx, ty, text, right) { var w = 0; String(text).split("\n").forEach(function (l) { w = Math.max(w, tw(l, 14)); }); var W = w + 18, bx = right ? tx - W / 2 : tx + W / 2; return add("leader", { ax: ax, ay: ay, bx: r1(bx), by: ty, text: text, nobox: true }); },
      D: function (x1, y1, x2, y2, off, label) { return add("dim", { x1: x1, y1: y1, x2: x2, y2: y2, o: off, label: label || "" }); },
      B: function (x1, y1, x2, y2) { return add("member", { x1: x1, y1: y1, x2: x2, y2: y2, w: 4, ls: "solid" }); },
      S: function (kind, x, y, rot) { return add("support", { kind: kind, x: x, y: y, rot: rot || 0 }); },
      F: function (x, y, ang, label) { return add("pload", { x: x, y: y, ang: ang, label: label }); },
      U: function (x1, y1, x2, y2, label, side) { return add("udl", { x1: x1, y1: y1, x2: x2, y2: y2, label: label, side: side || 1 }); },
      M: function (x, y, dir, label) { return add("moment", { x: x, y: y, dir: dir, label: label }); }
    };
    t.build(T);
    return items;
  }
  function insertTemplate(i) {
    var t = TPL[i]; if (!t) return;
    var items = buildTemplate(t), G = geo(), g = newId("g");
    var xs = [], ys = [];
    items.forEach(function (it) {
      if (it.pts) it.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); });
      if ("x1" in it) { xs.push(it.x1, it.x2); ys.push(it.y1, it.y2); }
      if ("x" in it) { xs.push(it.x); ys.push(it.y); }
      if (it.type === "leader") { xs.push(it.ax, it.bx); ys.push(it.ay, it.by); }
    });
    var mx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, my = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var area = { x: G.inner.x, y: G.inner.y, w: G.inner.w, h: G.inner.h - G.tb.h };
    var dx = Math.round((area.x + area.w / 2 - mx) / GRID) * GRID, dy = Math.round((area.y + area.h / 2 - my) / GRID) * GRID;
    begin();
    items.forEach(function (it) { var n = shifted(it, dx, dy); n.id = newId(); n.g = g; doc().items.push(n); });
    commit();
    setTool("select"); sel = { k: "group", g: g }; renderContent(); renderProps();
    status(t.name + " added as an indicative sketch. Drag the middle grip to move it or a corner to resize it. Click a part twice to edit its label, or Ungroup it. Check it against the governing standard before you rely on it.");
  }
  $("sk-tpl").addEventListener("change", function () { var v = this.value; this.value = ""; if (v !== "") insertTemplate(+v); });

  /* Other tools (for example the manhole generator) can send a finished SVG detail here.
     It lands on the xref layer as an image, sized from its viewBox in paper millimetres. */
  function importDetail(o) {
    if (!o || !o.svg) return false;
    var m = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(o.svg), G = geo();
    var wmm = m ? +m[3] : 200, hmm = m ? +m[4] : 150, w = wmm * 4, h = hmm * 4, ah = G.inner.h - G.tb.h, f = Math.min(1, G.inner.w * 0.94 / w, ah * 0.94 / h);
    var svgStr = /xmlns=/.test(o.svg) ? o.svg : o.svg.replace("<svg", '<svg xmlns="' + NS + '"');
    var src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgStr)));
    var im = { id: newId("u"), src: src, x: r1(G.inner.x + G.inner.w / 2), y: r1(G.inner.y + ah / 2), w: r1(w * f), h: r1(h * f), rot: 0, op: 1, from: o.source || "" };
    begin(); doc().under.push(im); doc().showUnder = true; doc().lockUnder = false;
    if (o.title && !doc().tb.title) doc().tb.title = String(o.title);
    commit();
    if (location.hash !== "#sketch") location.hash = "#sketch";
    tool[mode] = "select"; renderTools(); sel = { k: "img", id: im.id }; renderUI(); renderProps();
    status((o.title || "Detail") + " added to sheet " + (doc().tb.ref || "") + (f < 1 ? ", scaled to fit the sheet" : o.scale ? " (" + o.scale + ")" : "") + ". Tick \"Lock xref\" to draw over it.");
    return true;
  }

  /* For tests and the example sheet */
  /* Right-click menu: formatting and actions for whatever is under the pointer (or the selection). The
     controls drive the same side-bar style controls and properties-bar buttons, so they behave alike. */
  var ctxEl = null;
  /* On wide screens the item's own options and actions (length, label, size, flip, order, copy, lock, delete)
     move from the bar under the drawing into this window while it is open, so everything for the item is in one place. */
  var propsHome = null;
  function propsBack() { if (propsHome && propsEl.parentNode !== propsHome) propsHome.insertBefore(propsEl, propsHome.firstChild); propsEl.classList.remove("sk-props-in"); }
  function closeCtx() { if (ctxEl) { propsBack(); ctxEl.remove(); ctxEl = null; } }
  function ctxMenu(e) {
    if (tool[mode] !== "select" && e.type === "contextmenu" && !mapMode) { /* right-click on the drawing with a tool on: finish what's in hand and go back to Select */
      e.preventDefault(); closeCtx(); if (drag && drag.type !== "xs") drag = null; setTool("select"); status("Back to Select."); return;
    }
    var g = e.target.closest && e.target.closest("[data-id]"), it = g && svg.contains(g) ? byId(g.dataset.id) : null;
    if (it && selList().indexOf(it) < 0) setSel([it]);
    var l = selList(); if (!l.length) { closeCtx(); return; }
    e.preventDefault(); closeCtx(); renderProps();
    var has = function (re) { return l.some(function (x) { return re.test(x.type); }); };
    var o = '<div class="sk-ctx-h">' + esc(l.length === 1 ? itemName(l[0]) : l.length + " items") + "</div>";
    o += '<div class="sk-ctx-row"><span>Colour</span>' + COLORS.map(function (c) { return '<button type="button" class="sk-sw" data-cc="' + c[0] + '" style="background:' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '"></button>'; }).join("") + '<input type="color" data-cin value="' + (l[0].c || style.c) + '" aria-label="Any colour"><input type="text" class="sk-hex" data-chex maxlength="7" spellcheck="false" autocomplete="off" value="' + (l[0].c || style.c) + '" aria-label="Colour as hex" title="Type any colour as a hex code"></div>';
    if (l.some(function (x) { return "w" in x && !(x.type === "hatch" && !x.outline); })) o += '<div class="sk-ctx-row"><span>Weight</span>' + WIDTHS.map(function (w) { return '<button type="button" class="sk-chip' + (l[0].w === w[0] ? " on" : "") + '" data-cw="' + w[0] + '" title="' + w[1] + '" aria-label="' + w[1] + '"><i style="height:' + Math.min(w[0], 10) + 'px"></i></button>'; }).join("") + "</div>";
    if (has(/^(stroke|line|member|arrow|rect|circle|poly)$/) || l.some(function (x) { return x.type === "hatch" && x.outline; })) o += '<div class="sk-ctx-row"><span>Line</span><select data-cs="sk-ls">' + LINES.map(function (x) { return '<option value="' + x[0] + '"' + ((l[0].ls || "solid") === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></div>";
    if (l.some(function (x) { return x.type === "text" || x.type === "leader" || x.type === "dim" || x.label != null; })) o += '<div class="sk-ctx-row"><span>Text size</span><select data-cs="sk-fs">' + [8, 10, 12, 14, 16, 18, 24, 32].map(function (v) { var cur = l[0].size || l[0].fs || style.fs; return '<option value="' + v + '"' + (cur === v ? " selected" : "") + ">" + v + "</option>"; }).join("") + "</select></div>";
    if (has(/^hatch$/) && (isMob() || l.length > 1)) { var h0 = l.filter(function (x) { return x.type === "hatch"; })[0]; o += '<div class="sk-ctx-row"><span>Hatch</span><select data-cs="sk-pat">' + PATS.map(function (x) { return '<option value="' + x[0] + '"' + (h0.pat === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + '</select><select data-cs="sk-hsc" aria-label="Hatch scale">' + [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map(function (v) { return '<option value="' + v + '"' + ((h0.ps || 1) === v ? " selected" : "") + ">×" + v + "</option>"; }).join("") + '</select><select data-cs="sk-hang" aria-label="Hatch angle">' + [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165].map(function (v) { return '<option value="' + v + '"' + ((h0.ha || 0) === v ? " selected" : "") + ">" + v + "°</option>"; }).join("") + "</select></div>" +
      '<div class="sk-ctx-row"><span>Fill</span><select data-cs="sk-hbg">' + hfillOpts(h0.bg) + '</select><select data-cs="sk-hbo" aria-label="Fill strength">' + hopOpts(h0.bo) + "</select></div>"; }
    var inWin = !isMob();
    if (!inWin) { var acts = Array.prototype.map.call(propsEl.querySelectorAll("button[data-act]"), function (b) { return '<button type="button" class="sk-ctx-act' + (b.dataset.act === "del" || b.dataset.act === "gdel" ? " del" : "") + '" data-ca="' + esc(b.dataset.act) + '">' + esc(b.textContent) + "</button>"; });
      if (acts.length) o += '<div class="sk-ctx-acts">' + acts.join("") + "</div>"; }
    ctxEl = document.createElement("div"); ctxEl.className = "sk-ctx"; ctxEl.setAttribute("role", "menu"); ctxEl.innerHTML = o;
    if (inWin) { if (!propsHome) propsHome = propsEl.parentNode; var ib = document.createElement("div"); ib.className = "sk-ctx-item"; ib.appendChild(propsEl); propsEl.classList.add("sk-props-in"); ctxEl.appendChild(ib); }
    app.appendChild(ctxEl); Array.prototype.forEach.call(ctxEl.querySelectorAll('select[data-cs="sk-pat"], #skp-pat'), hatPicker); Array.prototype.forEach.call(ctxEl.querySelectorAll('select[data-cs="sk-hbg"], #skp-hbg'), fillPicker);
    var r = ctxEl.getBoundingClientRect(), x = Math.min(e.clientX, window.innerWidth - r.width - 8), y = Math.min(e.clientY, window.innerHeight - r.height - 8);
    ctxEl.style.left = Math.max(4, x) + "px"; ctxEl.style.top = Math.max(4, y) + "px";
    ctxEl.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.cc) { var sw = $("sk-swatches").querySelector('[data-color="' + b.dataset.cc + '"]'); if (sw) sw.click(); }
      else if (b.dataset.cw) { var wb = $("sk-widths").querySelector('[data-w="' + b.dataset.cw + '"]'); if (wb) wb.click(); ctxEl.querySelectorAll("[data-cw]").forEach(function (q) { q.classList.toggle("on", q === b); }); return; }
      else if (b.dataset.ca) { var pb = propsEl.querySelector('button[data-act="' + b.dataset.ca + '"]'); closeCtx(); if (pb) pb.click(); return; }
    });
    ctxEl.addEventListener("change", function (ev) {
      var t = ev.target;
      if (t.dataset.cs) { var c = $(t.dataset.cs); c.value = t.value; c.dispatchEvent(new Event("change")); }
      else if (t.hasAttribute("data-cin")) { var ci = $("sk-color"); ci.value = t.value; ci.dispatchEvent(new Event("change")); var hx = ctxEl.querySelector("[data-chex]"); if (hx) hx.value = t.value; }
      else if (t.hasAttribute("data-chex")) { var hb = $("sk-hex"); hb.value = t.value; hb.dispatchEvent(new Event("change")); t.value = style.c; var cn2 = ctxEl.querySelector("[data-cin]"); if (cn2) cn2.value = style.c; }
    });
  }
  /* Legend editor: the line types and hatches used on the drawing, to add to the legend with your own words. */
  function legKey(L) { if (L.kind === "slope") return "s|" + L.c; return L.kind === "hatch" ? ["h", L.pat, L.c, L.ps || 1, L.ha || 0, L.bg || "", L.bg ? (L.bo == null ? 1 : L.bo) : ""].join("|") : ["l", L.c, L.w, L.ls || "solid"].join("|"); }
  function legFound() {
    var f = {}, out = [];
    doc().items.forEach(function (it) {
      var L = it.type === "slope" ? { kind: "slope", c: it.c || "#15233a" } : it.type === "hatch" ? { kind: "hatch", pat: it.pat, c: it.c, ps: it.ps || 1, ha: it.ha || 0, bg: it.bg, bo: it.bo } : /^(line|member|stroke|poly|rect|circle|arrow|cloud|brk)$/.test(it.type) ? { kind: "line", c: it.c, w: it.w || 2, ls: it.ls || "solid" } : null;
      if (!L) return; var k2 = legKey(L);
      if (!f[k2]) { f[k2] = { L: L, n: 0, types: {} }; out.push(f[k2]); }
      f[k2].n++; f[k2].types[NAMES_ALL[it.type] || it.type] = 1;
    });
    return out;
  }
  function legDefault(L) {
    var cn = (COLORS.filter(function (c) { return c[0] === L.c; })[0] || [0, ""])[1];
    if (L.kind === "slope") return "Slope (long ticks at the top)";
    if (L.kind === "hatch") return (PATS.filter(function (p) { return p[0] === L.pat; })[0] || [0, "Hatch"])[1];
    var ln = (LINES.filter(function (x) { return x[0] === L.ls; })[0] || [0, "Solid"])[1], wn = (WIDTHS.filter(function (x) { return x[0] === L.w; })[0] || [0, ""])[1];
    return ((wn ? wn + " " : "") + (ln === "Solid" ? "" : ln.toLowerCase() + " ") + (cn ? cn.toLowerCase() + " " : "") + "line").replace(/^./, function (c) { return c.toUpperCase(); });
  }
  function legSvg(L) { return '<svg width="46" height="18" viewBox="-2 -1 34 16" aria-hidden="true">' + legSwatch(L, 0, 0, 30, 15) + "</svg>"; }
  var legDlg = null;
  var legAt = false; /* opened from the toolbar's Legend button: sits beside it like the tools' right-click options */
  function closeLeg() { if (legDlg) { legDlg.remove(); legDlg = null; } legAt = false; }
  function placeLeg() {
    var b = legAt && $("sk-tbar").querySelector('.sk-tool[data-tool="legend"]'); if (!legDlg) return; legDlg.classList.toggle("sk-legpop", !!b); if (!b || !b.getClientRects().length) { legDlg.style.left = legDlg.style.top = legDlg.style.right = ""; return; }
    var r = b.getBoundingClientRect(), bar = $("sk-tbar"), pw = legDlg.offsetWidth, ph = legDlg.offsetHeight, x, y;
    if (bar.classList.contains("sk-tbar-left") || bar.classList.contains("sk-tbar-vert")) { x = Math.max(r.right, bar.getBoundingClientRect().right) + 6; y = r.top; } else if (bar.classList.contains("sk-tbar-bottom")) { x = r.left; y = r.top - ph - 6; } else { x = r.left; y = r.bottom + 6; }
    legDlg.style.right = "auto"; legDlg.style.left = Math.max(8, Math.min(x, innerWidth - pw - 8)) + "px"; legDlg.style.top = Math.max(8, Math.min(y, innerHeight - ph - 8)) + "px";
  }
  function openLeg(fromBar) {
    if (fromBar === true) legAt = true; else if (fromBar !== undefined && fromBar !== false && !legDlg) legAt = false;
    closeCtx(); closeFly(); if (!legDlg) { legDlg = document.createElement("div"); legDlg.className = "sk-dlg"; legDlg.setAttribute("role", "dialog"); legDlg.setAttribute("aria-label", "Legend editor"); app.appendChild(legDlg); wireLeg(); }
    var d = doc(), items = d.legItems || [], have = {}; items.forEach(function (L) { have[legKey(L)] = 1; });
    var found = legFound(), pos = mapLegOn() ? d.map.legpos || "br" : d.legpos || "br";
    var o = '<div class="sk-toolpop-h"><span>Legend editor</span><button type="button" class="sk-win-b" data-lg="close" aria-label="Close">×</button></div>';
    o += '<p class="small">Pick line types and hatches from the drawing, then type what each one means.' + (mapLegOn() ? " They're added under the map layers in the map legend." : "") + "</p>";
    o += '<h4>On the drawing</h4>' + (found.length ? '<div class="sk-lg-list">' + found.map(function (F, i) {
      var k2 = legKey(F.L); return '<div class="sk-lg-row">' + legSvg(F.L) + '<span class="sk-lg-t">' + esc(Object.keys(F.types).join(", ")) + ' <i>×' + F.n + '</i></span>' + (have[k2] ? '<span class="small">In legend</span>' : '<input type="text" data-lgnew="' + i + '" value="' + esc(legDefault(F.L)) + '" aria-label="Legend label"><button type="button" class="sk-btn" data-lg="add" data-i="' + i + '">Add</button>') + "</div>";
    }).join("") + "</div>" : '<p class="small">Nothing yet: draw some lines or hatches first.</p>');
    o += '<h4>In the legend</h4>' + (items.length ? '<div class="sk-lg-list">' + items.map(function (L, i) {
      return '<div class="sk-lg-row">' + legSvg(L) + '<input type="text" data-lgt="' + i + '" value="' + esc(L.t || "") + '" aria-label="Legend label"><button type="button" class="sk-btn" data-lg="up" data-i="' + i + '"' + (i ? "" : " disabled") + ' aria-label="Move up">↑</button><button type="button" class="sk-btn" data-lg="down" data-i="' + i + '"' + (i < items.length - 1 ? "" : " disabled") + ' aria-label="Move down">↓</button><button type="button" class="sk-btn" data-lg="del" data-i="' + i + '" aria-label="Remove">✕</button></div>';
    }).join("") + "</div>" : '<p class="small">Empty. Add entries from the list above.</p>');
    if (d.map) o += '<label class="sk-check" style="margin-top:8px" title="Geology, flood and the other layers you turn on are listed in the legend by themselves"><input type="checkbox" data-lgmap' + (d.map.legOff ? "" : " checked") + "> List the map layers in the legend</label>";
    o += '<div class="sk-lg-foot"><label class="sk-check">Position <select data-lgpos><option value="br">bottom right</option><option value="bl">bottom left</option><option value="tr">top right</option><option value="tl">top left</option></select></label>' + (items.length ? '<button type="button" class="sk-btn" data-lg="clear">Remove all</button>' : "") + (d.legW ? '<button type="button" class="sk-btn" data-lg="autow" title="Let the legend fit its longest entry again">Auto width</button>' : "") + "</div>";
    legDlg.innerHTML = o; legDlg.querySelector("[data-lgpos]").value = pos; legDlg._found = found; placeLeg();
  }
  function wireLeg() {
    legDlg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-lg]"); if (!b) return; var a = b.dataset.lg, i = +b.dataset.i, d = doc();
      if (a === "close") { closeLeg(); return; }
      if (a === "autow") { begin(); delete d.legW; commit(); mapKeyV = ""; renderAll(); openLeg(); return; }
      begin(); d.legItems = (d.legItems || []).slice();
      if (a === "add") { var F = legDlg._found[i], inp = legDlg.querySelector('[data-lgnew="' + i + '"]'), L = clone(F.L); L.t = inp ? inp.value : legDefault(F.L); d.legItems.push(L); }
      else if (a === "del") d.legItems.splice(i, 1);
      else if (a === "up" && i > 0) d.legItems.splice(i - 1, 0, d.legItems.splice(i, 1)[0]);
      else if (a === "down") d.legItems.splice(i + 1, 0, d.legItems.splice(i, 1)[0]);
      else if (a === "clear") d.legItems = [];
      commit(); openLeg();
    });
    legDlg.addEventListener("change", function (e) {
      var t = e.target, d = doc();
      if (t.dataset.lgt != null) { begin(); d.legItems[+t.dataset.lgt].t = t.value; commit(); }
      else if (t.hasAttribute("data-lgmap")) { if (!d.map) return; begin(); if (t.checked) delete d.map.legOff; else { d.map.legOff = true; d.map.leg = false; } commit(); renderAll(); }
      else if (t.hasAttribute("data-lgpos")) { begin(); d.legpos = t.value; if (d.map) d.map.legpos = t.value; commit(); syncControls(); }
    });
  }
  $("sk-legedit").addEventListener("click", openLeg);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && legDlg) closeLeg(); });
  document.addEventListener("pointerdown", function (e) { if (legDlg && !legDlg.contains(e.target) && !(e.target.closest && e.target.closest('#sk-tbar .sk-tool[data-tool="legend"], #sk-legedit, .sk-legwarn'))) closeLeg(); }, true); /* like the other pop-outs, clicking away closes it */
  var NAMES_ALL = { line: "Line", member: "Member", stroke: "Pen stroke", text: "Text", dim: "Dimension", leader: "Leader", hatch: "Hatch", udl: "UDL", pload: "Point load", moment: "Moment", support: "Support", inset: "Detail or viewport", image: "Image", arrow: "Arrow", rect: "Rectangle", circle: "Circle", poly: "Polygon", curve: "Curve", fig: "Scale figure", adim: "Angle dimension", cloud: "Revision cloud", brk: "Break line", slope: "Slope marker", xhair: "Crosshair", section: "Section marker", clab: "Contour label", veg: "Vegetation", north: "North arrow", wl: "Water level" };
  svg.addEventListener("contextmenu", function (e) { if (fmtSrc) { e.preventDefault(); endFmt(); return; }
    var vh = e.target.closest && e.target.closest('[data-h^="v"]'); if (vh && /^v\d+$/.test(vh.dataset.h) && sel && sel.k === "item") { e.preventDefault(); delVertex(byId(sel.id), +vh.dataset.h.slice(1)); return; } /* right-click a corner grip to remove that corner */
    ctxMenu(e); });
  document.addEventListener("pointerdown", function (e) { if (ctxEl && !ctxEl.contains(e.target) && !(e.target.closest && e.target.closest(".sk-figlist"))) closeCtx(); }, true); /* a pattern or figure list opened from it counts as inside */
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ctxEl) closeCtx(); }, true);
  window.addEventListener("wheel", function (e) { if (ctxEl && !ctxEl.contains(e.target) && !(e.target.closest && e.target.closest(".sk-figlist"))) closeCtx(); }, { passive: true });
  /* Phones and tablets: the side bar is a strip of pinned tools under the sheet; More opens the rest as a drawer. */
  function setDrawer(on) { var sd = side0(); sd.classList.toggle("sk-drawer", on); var mb = $("sk-more"); if (mb) { mb.setAttribute("aria-expanded", on); mb.textContent = on ? "Close" : "More"; } }
  $("sk-more").addEventListener("click", function () { setDrawer(!side0().classList.contains("sk-drawer")); });
  side0().addEventListener("click", function (e) { var b = e.target.closest("[data-tool]"); if (b && side0().classList.contains("sk-drawer") && !e.target.closest("[data-pin]")) setTimeout(function () { setDrawer(false); }, 0); });
  svg.addEventListener("pointerdown", function () { if (side0().classList.contains("sk-drawer")) setDrawer(false); }, true);
  /* Touch: two fingers pinch to zoom and drag to slide the sheet. A second finger cancels whatever the first one started. */
  var touches = {}, pinch = null;
  function tN() { return Object.keys(touches).length; }
  svg.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch" || lpReplay) return; /* a held-back press handed on later was counted when the finger went down */
    touches[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (tN() === 2 && !pinch) {
      if (drag) { drag = null; gLive.innerHTML = ""; if (before !== null) { restore(before); before = null; } renderAll(); renderProps(); }
      var ids = Object.keys(touches), a = touches[ids[0]], b = touches[ids[1]], v = zv || { s: 1, tx: 0, ty: 0 };
      pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v0: { s: v.s, tx: v.tx, ty: v.ty }, o: svgHome() };
    }
    if (pinch) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "touch" || !touches[e.pointerId]) return;
    touches[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!pinch) return;
    e.stopImmediatePropagation();
    var ids = Object.keys(touches); if (ids.length < 2) return;
    var a = touches[ids[0]], b = touches[ids[1]], P = pinch, dd = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    var sN = Math.min(40, Math.max(0.3, P.v0.s * dd / P.d0)), lx = (P.m0.x - P.o.x - P.v0.tx) / P.v0.s, ly = (P.m0.y - P.o.y - P.v0.ty) / P.v0.s;
    zv = clampView({ s: sN, tx: m.x - P.o.x - lx * sN, ty: m.y - P.o.y - ly * sN }); zvSheet = doc(); applyView();
  }, true);
  function tUp(e) { if (e.pointerType !== "touch") return; delete touches[e.pointerId]; if (pinch) { e.stopImmediatePropagation(); if (!tN()) { pinch = null; status(zv ? "Zoom " + Math.round(zv.s * 100) + "%. Pinch or drag with two fingers; press Fit sheet to see it all." : ""); } } }
  window.addEventListener("pointerup", tUp, true); window.addEventListener("pointercancel", tUp, true);
  /* Touch and pen: press and hold does what a right-click does. Tablets and phones have no right button, so a
     hold of LP_MS without moving sends the same contextmenu event the mouse would, to whatever is under the
     finger: item options, a corner grip, a tool's formatting, the layer locks, the snap list, and back to
     Select with a tool on. On the drawing the press is held back until it moves, lifts or is held, so a hold
     never leaves a point, a shape or a move behind; a press that moves or lifts first is passed on as it was.
     The browser's own long-press (text selection, the iPad callout, Android's context menu) is kept off. */
  var LP_MS = 500, LP_TOL = 10, hold = null, lpReplay = false, lpEat = 0;
  function lpIgnore(t) { return !t || !t.closest || !app.contains(t) || !!t.closest('input:not([type="checkbox"]):not([type="radio"]):not([type="color"]), textarea, select, [contenteditable=""], [contenteditable="true"]'); }
  function lpClear() { if (hold) { clearTimeout(hold.timer); hold = null; } }
  function lpPass() { /* it moved or lifted before the hold: hand the held-back press to the drawing as it was */
    var l = hold; hold = null; clearTimeout(l.timer); if (!l.held) return;
    var e = l.down, tg = e.target && e.target.isConnected ? e.target : document.elementFromPoint(e.clientX, e.clientY); if (!tg) return;
    var o = { bubbles: true, cancelable: true, composed: true, view: window, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: 0, buttons: 1, pressure: e.pressure || 0.5, width: e.width, height: e.height, tiltX: e.tiltX, tiltY: e.tiltY, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey };
    lpReplay = true; try { tg.dispatchEvent(new PointerEvent("pointerdown", o)); } finally { lpReplay = false; }
  }
  function lpFire() {
    var l = hold; if (!l) return; l.fired = true; clearTimeout(l.timer);
    var x = l.down.clientX, y = l.down.clientY, at = document.elementFromPoint(x, y);
    if (!at || !app.contains(at)) at = l.down.target && l.down.target.isConnected ? l.down.target : null;
    if (!at) return;
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (er) {}
    at.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, view: window, button: 2, buttons: 0, clientX: x, clientY: y, screenX: l.down.screenX, screenY: l.down.screenY }));
  }
  window.addEventListener("pointerdown", function (e) {
    if (lpReplay) return; lpEat = 0;
    if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
    if (hold) { lpClear(); return; } /* a second finger: the pinch takes over and the first press is dropped */
    if (!e.isPrimary || e.button !== 0 || pinch || view.hidden || lpIgnore(e.target)) return;
    hold = { id: e.pointerId, down: e, fired: false, held: svg.contains(e.target), timer: setTimeout(lpFire, LP_MS) };
  }, true);
  /* On the drawing the press is held back here: after the click-away checks and the pinch counter above have seen
     it, before any tool does. */
  svg.addEventListener("pointerdown", function (e) { if (!lpReplay && hold && hold.held && hold.down === e) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  window.addEventListener("pointermove", function (e) {
    if (!hold || e.pointerId !== hold.id || lpReplay) return;
    if (hold.fired) { e.stopImmediatePropagation(); return; } /* after a hold, sliding the finger does nothing until it lifts */
    if (Math.hypot(e.clientX - hold.down.clientX, e.clientY - hold.down.clientY) > LP_TOL) lpPass(); /* a drag: start it where the finger went down */
  }, true);
  window.addEventListener("pointerup", function (e) {
    if (!hold || e.pointerId !== hold.id) return;
    if (hold.fired) { hold = null; lpEat = Date.now(); e.stopImmediatePropagation(); e.preventDefault(); return; } /* the hold has done its job: no tap, no point */
    lpPass(); /* a tap: the press goes down and comes straight back up */
  }, true);
  window.addEventListener("pointercancel", function (e) { if (hold && e.pointerId === hold.id) { if (hold.fired) lpEat = Date.now(); lpClear(); } }, true);
  window.addEventListener("click", function (e) { if (lpEat && Date.now() - lpEat < 700) { lpEat = 0; e.stopImmediatePropagation(); e.preventDefault(); } }, true); /* nor the click the browser adds after it */
  window.addEventListener("contextmenu", function (e) { if (e.isTrusted && (hold || Date.now() - lpEat < 700) && !lpIgnore(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); /* Android and Windows send their own on a hold: ours is the one that counts */
  /* A short tour for first-time visitors: a small card that points at each part in turn. Shown once; Tour reopens it. */
  var TOUR = [
    [null, "Welcome to the sketch pad", "A quick look round in a few steps. Skip it any time, and reopen it from the ? button in the toolbar."],
    ["#sk-tools", "Draw with the tools", "Pick a tool from the toolbar. Point at an icon to see its name. Tools are grouped: lines, shapes and fills, text and dimensions, objects and symbols."],
    ["#sk-tools", "Right-click a tool for formatting", "Here is the Line tool's formatting window, opened with a right-click. On a tablet or phone, press and hold instead of right-clicking, here and everywhere else in the sketch pad. Right-click any tool on the toolbar to open its formatting: colour, weight, line type, text size and transparency, and its mode, such as polyline, angle dimension or erasing part of a line. Right-click the sheet to go back to Select. Double-click anything you've drawn to change it.", "fmt"],
    ["#sk-tools", "Tools stay on", "A tool stays on after each thing you place, so you can place several in a row. Right-click on the drawing, away from any window, to go back to Select."],
    ["#sk-tpl", "Typical details", "Drop in a starting sketch of a common detail, then edit it to suit."],
    ['.sk-side > details.sk-sec[data-sec="layers"] > summary', "Layers and map", "Place a map under the drawing, with LiDAR contours, hillshade, geology, flood and designation layers. The map's location is sent to the services listed there."],
    ["#sk-ttools", "LiDAR tools", "Once LiDAR is loaded under the map (EA LiDAR in England, or a file of your own), this panel appears beside the toolbar. Section draws a ground section along a line you drag. Catchment shows the flow lines, then outlines the land draining to a point you click, with its longest flow path and outlet. Fall arrow marks which way the ground falls where you click, with its gradient. Flow lines shows where water runs. Click the panel's heading to fold it down to icons.", "lidar"],
    ["#sk-export", "Export", "Save as PNG, JPEG, SVG, PDF or DXF for CAD. Your drawing stays in this browser: nothing is uploaded."],
    ['#sk-tblay', "Utilities", "Hide or show the drawing with the eye. Right-click it to lock the whole drawing, just text, or just notes. The Xref button adds a picture or plan, under the drawing to trace over or onto it as an object. Once an xref is on the sheet, the same button shows, hides, locks, selects or removes it."],
    ["#sk-snap", "Snapping", "Snap ties points to the grid and to ends, middles and crossings of what you've drawn. Right-click the magnet to choose which. Hold Alt to draw freely."],
    ["#sk-tball", "All tools", "Every tool is in here. Click the star on a tool to put it on the toolbar."],
    ["#sk-vbar", "View settings", "Grid, the checks list, spelling, scale, scale bar and watermark sit along the bottom. Checks flags drawing checklist items the sheet seems to miss."]
  ];
  var tourEl = null, tourI = 0, tourRing = null, tourOne = false;
  /* The ? button opens a list of topics: look up one thing, or take the whole tour. */
  function tourTopics() {
    tourOne = true; tourRing.hidden = true; tourEl.hidden = false;
    tourEl.innerHTML = '<div class="sk-tour-n">Help</div><h4>How do I…</h4><div class="sk-tour-list">' + TOUR.map(function (t, i) { return i ? '<button type="button" class="sk-tour-t" data-topic="' + i + '">' + t[1] + "</button>" : ""; }).join("") + '</div><div class="sk-tour-b"><button type="button" class="sk-btn" data-tour="skip">Close</button><span></span><button type="button" class="btn" data-tour="all">Take the tour</button></div>';
    var W = tourEl.offsetWidth, H = tourEl.offsetHeight, hb = $("sk-help").getBoundingClientRect(), x = Math.max(hb.right, $("sk-tbar").getBoundingClientRect().right) + 10, y = hb.top - H / 2;
    if (x + W > innerWidth - 8) x = (innerWidth - W) / 2;
    tourEl.style.left = Math.max(8, Math.min(innerWidth - W - 8, x)) + "px"; tourEl.style.top = Math.max(8, Math.min(innerHeight - H - 8, y)) + "px";
    var f = tourEl.querySelector(".sk-tour-t"); if (f) f.focus({ preventScroll: true });
  }
  /* The formatting step shows it working: the Line tool's formatting window opens beside the card. */
  function tourDemo(k) {
    var lt = $("sk-ttools"); /* the LiDAR step shows the terrain tools panel even before any LiDAR is loaded, then hides it again */
    if (lt && k === "lidar" && !isMob() && lt.parentNode === stage) { if (lt.hidden) { lt.hidden = false; lt.dataset.tourShown = "1"; } return lt; }
    if (lt && lt.dataset.tourShown) { delete lt.dataset.tourShown; lt.hidden = !(doc().map && (doc().map.c || doc().map.hs)); }
    var tp = $("sk-toolpop"); if (!tp) return null;
    if (k === "fmt" && !isMob()) {
      var lb = document.querySelector('#sk-tbar .sk-tool[data-tool="line"]'); if (!lb || !lb.getClientRects().length) return null;
      if (tp.hidden) { var r0 = lb.getBoundingClientRect(); lb.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r0.left + 4, clientY: r0.top + 4 })); }
      tp.classList.add("sk-tour-demo"); return tp.hidden ? null : tp;
    }
    if (tp.classList.contains("sk-tour-demo")) { tp.classList.remove("sk-tour-demo"); var xb = tp.querySelector('[data-tp="x"]'); if (!tp.hidden && xb) xb.click(); }
    return null;
  }
  function tourEnd() { tourDemo(null); if (tourEl) tourEl.hidden = true; if (tourRing) tourRing.hidden = true; try { localStorage.setItem("cp-sketch-tour", "1"); } catch (e) {} window.removeEventListener("resize", tourShow); }
  function tourShow() {
    if (!tourEl || tourEl.hidden) return; var st = TOUR[tourI], tg = st[0] ? document.querySelector(st[0]) : null; if (tg && (!tg.getClientRects().length || tg.closest("[hidden]"))) tg = tg.closest("label") || null; if (tg && !tg.getClientRects().length) tg = null;
    tg = tourDemo(st[3]) || tg;
    tourEl.innerHTML = '<div class="sk-tour-n">' + (tourOne ? "Help" : (tourI + 1) + " of " + TOUR.length) + '</div><h4>' + st[1] + "</h4><p>" + st[2] + '</p><div class="sk-tour-b">' + (tourOne ? '<button type="button" class="sk-btn" data-tour="topics">All topics</button><span></span><button type="button" class="btn" data-tour="skip">Done</button>' : (tourI < TOUR.length - 1 ? '<button type="button" class="sk-btn" data-tour="skip">Skip tour</button>' : "") + '<span></span>' + (tourI ? '<button type="button" class="sk-btn" data-tour="prev">Back</button>' : "") + (tourI < TOUR.length - 1 ? '<button type="button" class="btn" data-tour="next">Next</button>' : '<button type="button" class="btn" data-tour="skip">Start drawing</button>')) + "</div>";
    var W = tourEl.offsetWidth, H = tourEl.offsetHeight, VW = innerWidth, VH = innerHeight, x, y;
    if (tg) { var r = tg.getBoundingClientRect(); tourRing.hidden = false; tourRing.style.left = (r.left - 4) + "px"; tourRing.style.top = (r.top - 4) + "px"; tourRing.style.width = (r.width + 8) + "px"; tourRing.style.height = (r.height + 8) + "px";
      x = r.right + 14; y = r.top; if (x + W > VW - 8) { x = r.left - W - 14; } if (x < 8) { x = Math.min(VW - W - 8, Math.max(8, r.left)); y = r.bottom + 12 + H > VH ? r.top - H - 12 : r.bottom + 12; } }
    else { tourRing.hidden = true; x = (VW - W) / 2; y = (VH - H) / 2; }
    tourEl.style.left = Math.max(8, Math.min(VW - W - 8, x)) + "px"; tourEl.style.top = Math.max(8, Math.min(VH - H - 8, y)) + "px";
    var nb = tourEl.querySelector('[data-tour="next"]') || tourEl.querySelector(".btn"); if (nb) nb.focus({ preventScroll: true });
  }
  function tourStart(topics) {
    if (!tourEl) { tourEl = document.createElement("div"); tourEl.className = "sk-tour"; tourEl.setAttribute("role", "dialog"); tourEl.setAttribute("aria-label", "Sketch pad tour"); tourRing = document.createElement("div"); tourRing.className = "sk-tour-ring"; app.appendChild(tourRing); app.appendChild(tourEl);
      tourEl.addEventListener("click", function (e) { var tp = e.target.closest("[data-topic]"); if (tp) { tourOne = true; tourI = +tp.dataset.topic; tourShow(); return; } var b = e.target.closest("[data-tour]"); if (!b) return; var a = b.dataset.tour; if (a === "topics") { tourTopics(); return; } if (a === "all") { tourOne = false; tourI = 0; tourShow(); return; } if (a === "skip") tourEnd(); else { tourI = Math.max(0, Math.min(TOUR.length - 1, tourI + (a === "next" ? 1 : -1))); tourShow(); } });
      tourEl.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); tourEnd(); } else if (e.key === "ArrowRight" && tourI < TOUR.length - 1) { tourI++; tourShow(); } else if (e.key === "ArrowLeft" && tourI) { tourI--; tourShow(); } }); }
    closeFly(); closeCtx(); tourI = 0; tourOne = false; tourEl.hidden = false; window.addEventListener("resize", tourShow); if (topics) tourTopics(); else tourShow();
  }
  $("sk-help").addEventListener("click", function () { if (tourEl && !tourEl.hidden) tourEnd(); else tourStart(true); }); /* the button opens and closes it */
  document.addEventListener("pointerdown", function (e) { if (!tourEl || tourEl.hidden) return; var t = e.target; if (tourEl.contains(t) || (t.closest && t.closest("#sk-help, .sk-toolpop.sk-tour-demo"))) return; tourEnd(); }, true); /* clicking away closes Help and the tour, like the other pop-outs */
  (function () { var seen = null; try { seen = localStorage.getItem("cp-sketch-tour"); } catch (e) {} if (!seen) setTimeout(function () { if (app.offsetParent || document.fullscreenElement === app) tourStart(); }, 900); })();
  /* ---------- Colour check: can the drawing be read with colour blindness? ----------
     Every colour on the sheet is run through simulations of the three kinds of colour blindness (Machado,
     Oliveira and Fernandes 2009, full strength). Pairs that look clearly different to normal vision but close
     together in a simulation are flagged, as are colours too faint against white paper, with a fix for each.
     The preview tints the view only: exports are untouched. Everything is worked out in this browser. */
  var CVD = (function () {
    var M = { protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900] };
    var NAMES = { protan: "red-blind (protanopia)", deutan: "green-blind (deuteranopia)", tritan: "blue-blind (tritanopia)" };
    var SAFE = ["#0072b2", "#d55e00", "#009e73", "#e69f00", "#cc79a7", "#56b4e9"].concat(COLORS.map(function (c) { return c[0]; })); /* the Okabe and Ito set, made for colour blindness, then the sheet's own colours, in order of preference */
    var CN = {}; COLORS.forEach(function (c) { CN[c[0]] = c[1]; }); CN["#0072b2"] = "Strong blue"; CN["#d55e00"] = "Vermilion"; CN["#009e73"] = "Bluish green"; CN["#cc79a7"] = "Pink"; CN["#e69f00"] = "Orange"; CN["#56b4e9"] = "Sky blue"; CN["#000000"] = "Black";
    function hex(h) { h = String(h || "").toLowerCase(); if (/^#[0-9a-f]{3}$/.test(h)) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return /^#[0-9a-f]{6}$/.test(h) ? h : null; }
    function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    function rgbL(h) { return [lin(parseInt(h.slice(1, 3), 16)), lin(parseInt(h.slice(3, 5), 16)), lin(parseInt(h.slice(5, 7), 16))]; }
    function sim(L, k) { if (!k) return L; var m = M[k]; return [0, 1, 2].map(function (i) { return Math.max(0, Math.min(1, m[i * 3] * L[0] + m[i * 3 + 1] * L[1] + m[i * 3 + 2] * L[2])); }); }
    function lab(L) { var X = (0.4124 * L[0] + 0.3576 * L[1] + 0.1805 * L[2]) / 0.95047, Y = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2], Z = (0.0193 * L[0] + 0.1192 * L[1] + 0.9505 * L[2]) / 1.08883; var f = function (t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }; return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; }
    function dE(a, b, k) { var p = lab(sim(rgbL(a), k)), q = lab(sim(rgbL(b), k)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
    function contrast(h) { var L = rgbL(h), Y = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]; return 1.05 / (Y + 0.05); } /* against white paper */
    function toHex(L) { return "#" + L.map(function (v) { v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ("0" + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); }).join(""); }
    function darken(h) { var L = rgbL(h), s = 1; while (s > 0.05 && contrast(toHex(L.map(function (v) { return v * s; }))) < 4.5) s -= 0.05; return toHex(L.map(function (v) { return v * s; })); }
    function cname(h) { return CN[h] || h; }
    function worst(a, b) { var w = null; ["protan", "deutan", "tritan"].forEach(function (k) { var d = dE(a, b, k); if (!w || d < w.d) w = { k: k, d: d }; }); return w; }
    function used() {
      var m = {}, add = function (h, it, how) { h = hex(h); if (!h) return; var u = m[h] || (m[h] = { c: h, items: [], line: {}, n: 0 }); if (u.items.indexOf(it) < 0) u.items.push(it); u.n++; if (how) u.line[how] = 1; };
      doc().items.forEach(function (it) { if (it.type === "image") return; add(it.c || "#15233a", it, /^(stroke|line|member|arrow|rect|circle|poly|cloud|brk)$/.test(it.type) ? it.ls || "solid" : null); if (it.type === "hatch" && it.bg) add(it.bg, it); if (it.oc) add(it.oc, it); });
      return Object.keys(m).map(function (k) { return m[k]; });
    }
    function suggest(bad, others) { /* the colour that stays furthest apart from every other colour on the sheet, for normal vision and all three simulations: a real colour first, black only if nothing else works */
      var sc = SAFE.filter(function (c) { return c !== bad && contrast(c) >= 3 && others.indexOf(c) < 0; }).map(function (c) { var L = lab(rgbL(c)); return { c: c, chroma: Math.hypot(L[1], L[2]), s: Math.min.apply(null, others.map(function (o) { return Math.min(dE(c, o), worst(c, o).d); }).concat([99])) }; });
      var pick = function (l) { return l.reduce(function (a, b) { return !a || b.s > a.s ? b : a; }, null); }, col = pick(sc.filter(function (x) { return x.chroma >= 20; }));
      if (col && col.s >= 15) return col.c; var any = pick(sc); return any && any.s >= 12 ? any.c : null; }
    function findings() {
      var U = used(), out = [], cols = U.map(function (u) { return u.c; });
      for (var i = 0; i < U.length; i++) for (var j = i + 1; j < U.length; j++) {
        var a = U[i], b = U[j], d0 = dE(a.c, b.c), w = worst(a.c, b.c);
        if (d0 >= 15 && w.d < 12) {
          var sameLine = Object.keys(a.line).some(function (k) { return b.line[k]; }), lo = a.n <= b.n ? a : b, hi = lo === a ? b : a;
          out.push({ kind: "pair", a: hi, b: lo, k: w.k, d: w.d, same: sameLine, fix: suggest(lo.c, cols.filter(function (c) { return c !== lo.c; })) });
        }
      }
      U.forEach(function (u) { var r = contrast(u.c); if (r < 3) out.push({ kind: "faint", a: u, r: r, fix: darken(u.c) }); });
      var lineCols = U.filter(function (u) { return Object.keys(u.line).length; });
      if (lineCols.length >= 3 && !(doc().legItems || []).length) out.push({ kind: "legend", n: lineCols.length });
      return out;
    }
    /* The preview: SVG colour-matrix filters on the view, in linear light like the simulation above. */
    var fs = document.createElementNS(NS, "svg"); fs.setAttribute("width", "0"); fs.setAttribute("height", "0"); fs.setAttribute("aria-hidden", "true"); fs.style.position = "absolute";
    fs.innerHTML = Object.keys(M).map(function (k) { var m = M[k]; return '<filter id="sk-cvd-' + k + '" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="' + [m[0], m[1], m[2], 0, 0, m[3], m[4], m[5], 0, 0, m[6], m[7], m[8], 0, 0, 0, 0, 0, 1, 0].join(" ") + '"/></filter>'; }).join("") + '<filter id="sk-cvd-grey" color-interpolation-filters="linearRGB"><feColorMatrix type="saturate" values="0"/></filter>';
    app.appendChild(fs);
    var dl = null, view = "";
    function setView(k) { view = k; ["protan", "deutan", "tritan", "grey"].forEach(function (x) { stage.classList.toggle("sk-cvd-" + x, x === k); }); if (dl) Array.prototype.forEach.call(dl.querySelectorAll("[data-cv]"), function (b) { b.setAttribute("aria-pressed", b.dataset.cv === k); }); }
    function sw(h) { return '<i class="sk-cvd-sw" style="background:' + h + '" title="' + h + '"></i>'; }
    function render() {
      var F = findings(), U = used();
      var h = '<div class="sk-dlg-h"><b>Colour check</b><button type="button" class="sk-win-b" data-cx="x" aria-label="Close">×</button></div>' +
        '<p class="small">Checks whether the colours on this sheet can still be told apart by people with colour blindness, and whether any are too faint on white paper. Worked out in this browser.</p>' +
        '<h4>Preview the sheet as</h4><div class="sk-seg sk-seg-sm sk-cvd-seg" role="group" aria-label="Preview">' + [["", "Normal"], ["protan", "Red-blind"], ["deutan", "Green-blind"], ["tritan", "Blue-blind"], ["grey", "Greyscale"]].map(function (x) { return '<button type="button" data-cv="' + x[0] + '" aria-pressed="' + (view === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        '<p class="small">The preview changes only what you see here. Exports keep the real colours.</p>';
      if (!U.length) h += "<h4>Results</h4><p>Nothing is drawn yet. Run the check when the drawing is finished.</p>";
      else if (!F.length) h += "<h4>Results</h4><p><b>No problems found.</b> The " + U.length + " colour" + (U.length > 1 ? "s" : "") + " on this sheet stay distinct for all three kinds of colour blindness, and all show clearly on white.</p>";
      else {
        h += "<h4>" + F.length + " thing" + (F.length > 1 ? "s" : "") + " to look at</h4>";
        F.forEach(function (f, i) {
          if (f.kind === "pair") h += '<div class="sk-cvd-row">' + sw(f.a.c) + sw(f.b.c) + '<div><b>' + esc(cname(f.a.c)) + " and " + esc(cname(f.b.c)) + "</b> look almost the same to someone " + NAMES[f.k] + "." + (f.same ? " They're also drawn with the same line type, so nothing else tells them apart." : " Their line types differ, which helps, but text and fills in these colours may still be confused.") +
            '<div class="sk-cvd-acts">' + (f.fix ? '<button type="button" class="sk-btn" data-cf="' + i + '" data-how="colour">Change ' + esc(cname(f.b.c)) + " to " + sw(f.fix) + " " + esc(cname(f.fix)) + "</button>" : "") +
            (f.same && Object.keys(f.b.line).length ? '<button type="button" class="sk-btn" data-cf="' + i + '" data-how="dash">Make ' + esc(cname(f.b.c)) + " lines dashed</button>" : "") +
            '<button type="button" class="sk-btn" data-cf="' + i + '" data-how="sel">Select the ' + esc(cname(f.b.c)) + " items</button></div></div></div>";
          else if (f.kind === "faint") h += '<div class="sk-cvd-row">' + sw(f.a.c) + '<div><b>' + esc(cname(f.a.c)) + "</b> is faint on white (contrast " + f.r.toFixed(1) + ":1, aim for at least 3:1). It may disappear for people with low vision or on a poor print." +
            '<div class="sk-cvd-acts"><button type="button" class="sk-btn" data-cf="' + i + '" data-how="colour">Darken it to ' + sw(f.fix) + " " + f.fix + '</button><button type="button" class="sk-btn" data-cf="' + i + '" data-how="sel">Select those items</button></div></div></div>';
          else h += '<div class="sk-cvd-row"><i class="sk-cvd-sw sk-cvd-i">i</i><div>' + f.n + " line colours are used and the sheet has no legend. Say what each one means in a legend, and where you can, vary the line type or add a label too, so the drawing doesn't rely on colour alone." +
            '<div class="sk-cvd-acts"><button type="button" class="sk-btn" data-cf="' + i + '" data-how="legend">Open the legend editor</button></div></div></div>';
        });
      }
      dl.innerHTML = h; dl._F = F;
    }
    function open() {
      closeCtx(); closeFly();
      if (!dl) {
        dl = document.createElement("div"); dl.className = "sk-dlg sk-cvd"; dl.setAttribute("role", "dialog"); dl.setAttribute("aria-label", "Colour check"); app.appendChild(dl);
        dl.addEventListener("click", function (e) {
          var b = e.target.closest("button"); if (!b) return;
          if (b.dataset.cx === "x") return close();
          if (b.dataset.cv != null) return setView(b.dataset.cv);
          var f = dl._F[+b.dataset.cf]; if (!f) return; var how = b.dataset.how, tgt = f.kind === "pair" ? f.b : f.a;
          if (how === "legend") { openLeg(); return; }
          if (how === "sel") { var ls = tgt.items.filter(function (it) { return !locked(it); }); setTool("select"); setSel(ls); status(ls.length + " item" + (ls.length === 1 ? "" : "s") + " in " + cname(tgt.c) + " selected."); return; }
          begin();
          tgt.items.forEach(function (it) { if (locked(it)) return; if (how === "colour") { if (hex(it.c || "#15233a") === tgt.c) it.c = f.fix; if (hex(it.bg) === tgt.c) it.bg = f.fix; if (hex(it.oc) === tgt.c) it.oc = f.fix; } else if (how === "dash" && /^(stroke|line|member|arrow|rect|circle|poly)$/.test(it.type) && (it.ls || "solid") === "solid") it.ls = "dashed"; });
          commit(); renderAll(); renderProps(); status(how === "dash" ? "Those lines are dashed now." : "Colour changed. Undo with Ctrl+Z."); render();
        });
      }
      render(); dl.hidden = false; $("sk-cvd").checked = true;
    }
    function close() { if (dl) dl.hidden = true; setView(""); $("sk-cvd").checked = false; }
    return { open: open, close: close, findings: findings, refresh: function () { if (dl && !dl.hidden) render(); } };
  })();
  $("sk-cvd").addEventListener("change", function () { if (this.checked) CVD.open(); else CVD.close(); });
  /* ---------- Phone: a simplified, full-screen sketch pad for drawing on site ----------
     The sheet fills the screen. Along the top: back, undo, redo, the sheet name (tap for sheets and more),
     a camera button that takes a photo to trace over, and a menu. Along the bottom: four colours and three
     weights, then six big tools. Everything else is in the menu, and "All tools and settings" opens the full
     panel. Desktop and tablets are unchanged, and it is the same drawing either way. */
  var PH = (function () {
    var I = function (d) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
    var IC = { back: I('<path d="M15 5l-7 7 7 7"/>'), undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'), redo: I('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
      cam: I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'), menu: I('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
      select: I('<path d="M5 3l14 8-6 1.5L10 19z"/>'), pen: I('<path d="M4 20l4-1 11-11-3-3L5 16z"/>'), line: I('<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>'),
      rect: I('<rect x="4" y="6" width="16" height="12" rx="1"/>'), circle: I('<circle cx="12" cy="12" r="7.5"/>'), text: I('<path d="M5 5h14M12 5v14"/>'), eraser: I('<path d="M8 20h12M5 15l8-9 6 6-7 8H9z"/>') };
    var TL = [["select", "Select"], ["pen", "Pen"], ["line", "Line"], ["shape", "Shape"], ["text", "Text"], ["eraser", "Erase"]];
    var PCOL = [COLORS[0], COLORS[1], COLORS[3], COLORS[4]], PW = [[2, "Fine"], [4, "Medium"], [7, "Heavy"]];
    var top = document.createElement("div"), bot = document.createElement("div"), menu = document.createElement("div"), cam = document.createElement("input"), done = document.createElement("button");
    top.className = "sk-ph-top"; top.id = "sk-ph-top"; bot.className = "sk-ph-bot"; bot.id = "sk-ph-bot"; menu.className = "sk-ph-menu"; menu.id = "sk-ph-menu"; menu.hidden = true; menu.setAttribute("role", "dialog"); menu.setAttribute("aria-label", "Sketch menu");
    cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.hidden = true; cam.id = "sk-ph-cam";
    done.type = "button"; done.className = "btn sk-ph-done"; done.id = "sk-ph-done"; done.textContent = "Done"; done.hidden = true;
    top.innerHTML = '<button type="button" class="sk-ph-ib" data-ph="back" aria-label="Leave the sketch pad">' + IC.back + '</button><button type="button" class="sk-ph-ib" data-ph="undo" aria-label="Undo">' + IC.undo + '</button><button type="button" class="sk-ph-ib" data-ph="redo" aria-label="Redo">' + IC.redo + "</button>" +
      '<button type="button" class="sk-ph-name" data-ph="menu" aria-haspopup="dialog"><span id="sk-ph-sheet">SK-01</span> ▾</button>' +
      '<button type="button" class="sk-ph-ib" data-ph="cam" aria-label="Take a photo to trace over">' + IC.cam + '</button><button type="button" class="sk-ph-ib" data-ph="menu" aria-label="More: sheets, tools, export">' + IC.menu + "</button>";
    bot.innerHTML = '<div class="sk-ph-sty">' + PCOL.map(function (c) { return '<button type="button" class="sk-ph-dot" data-phc="' + c[0] + '" style="background:' + c[0] + '" aria-label="' + c[1] + '"></button>'; }).join("") +
      '<label class="sk-ph-dot sk-ph-any" aria-label="Any colour"><input type="color" id="sk-ph-color"></label><span class="sk-ph-gap"></span>' +
      PW.map(function (w) { return '<button type="button" class="sk-ph-wt" data-phw="' + w[0] + '" aria-label="' + w[1] + ' line"><i style="height:' + Math.max(1.5, w[0] * 0.75) + 'px"></i></button>'; }).join("") + "</div>" +
      '<div class="sk-ph-bar" role="toolbar" aria-label="Drawing tools">' + TL.map(function (t) { return '<button type="button" class="sk-ph-tool" data-pht="' + t[0] + '" aria-pressed="false">' + (IC[t[0]] || IC.rect) + "<span>" + t[1] + "</span></button>"; }).join("") + "</div>";
    app.insertBefore(top, app.firstChild); app.appendChild(bot); app.appendChild(menu); app.appendChild(cam); app.appendChild(done);
    var shape = "rect";
    function on() { return document.documentElement.classList.contains("sk-phone"); }
    function sync() {
      if (!on()) return; var t = tool[mode], d = doc();
      if (t === "rect" || t === "circle") shape = t;
      Array.prototype.forEach.call(bot.querySelectorAll("[data-pht]"), function (b) { var k = b.dataset.pht, pr = k === "shape" ? t === "rect" || t === "circle" : t === k; b.setAttribute("aria-pressed", pr); if (k === "shape") b.firstElementChild.outerHTML = IC[shape]; });
      Array.prototype.forEach.call(bot.querySelectorAll("[data-phc]"), function (b) { b.classList.toggle("on", b.dataset.phc === style.c); });
      var anyB = bot.querySelector(".sk-ph-any"); anyB.classList.toggle("on", !PCOL.some(function (c) { return c[0] === style.c; })); anyB.style.background = anyB.classList.contains("on") ? style.c : ""; $("sk-ph-color").value = /^#[0-9a-f]{6}$/i.test(style.c) ? style.c : "#15233a";
      Array.prototype.forEach.call(bot.querySelectorAll("[data-phw]"), function (b) { b.classList.toggle("on", +b.dataset.phw === style.w); });
      $("sk-ph-sheet").textContent = (d.tb && d.tb.ref) || "Sheet " + (S.cur + 1);
      top.querySelector('[data-ph="undo"]').disabled = !H().u.length; top.querySelector('[data-ph="redo"]').disabled = !H().r.length;
      done.hidden = !side0().classList.contains("sk-drawer");
    }
    function setColour(c) { style.c = c; restyle(function (it) { it.c = style.c; }); syncControls(); }
    function closeMenu() { menu.hidden = true; }
    function openMenu() {
      var mi = function (attr, label, sub) { return '<button type="button" class="sk-ph-mi" ' + attr + ">" + label + (sub ? "<small>" + sub + "</small>" : "") + "</button>"; };
      menu.innerHTML = '<div class="sk-ph-mh"><b>Sketch pad</b><button type="button" class="sk-ph-ib" data-phm="x" aria-label="Close">×</button></div>' +
        '<div class="sk-ph-ms"><span class="sk-lab">Sheets</span>' + S.sheets.map(function (s, i) { return mi('data-phs="' + i + '"' + (i === S.cur ? ' aria-current="true"' : ""), esc(s.tb.ref || "Sheet " + (i + 1)), s.tb.title ? esc(s.tb.title) : ""); }).join("") + mi('data-phm="new"', "+ New sheet") + mi('data-phm="dup"', "Duplicate this sheet", "A copy of everything on it, as a new sheet") + "</div>" +
        '<div class="sk-ph-ms"><span class="sk-lab">More tools</span><div class="sk-ph-mgrid">' + [["dim", "Dimension"], ["leader", "Note with arrow"], ["arrow", "Arrow"], ["hatch", "Hatch"], ["circle", "Circle"], ["rect", "Rectangle"]].map(function (t) { return mi('data-pht="' + t[0] + '"', t[1]); }).join("") + "</div>" + mi('data-phm="all"', "All tools and settings", "Scale, map, title block, layers and every tool") + "</div>" +
        '<div class="sk-ph-ms"><span class="sk-lab">Trace over</span>' + mi('data-phm="cam"', "Take a photo") + mi('data-phm="file"', "Choose a photo or plan") + "</div>" +
        '<div class="sk-ph-ms"><span class="sk-lab">Save</span><div class="sk-ph-mgrid">' + EXPF.map(function (f) { return mi('data-phx="' + f[0] + '"', f[1]); }).join("") + "</div>" + mi('data-phm="skfsave"', "Save sketch file", "Every sheet in one file, to open here later") + mi('data-phm="skfopen"', "Open sketch file") + "</div>" +
        '<div class="sk-ph-ms">' + mi('data-phm="checks"', (document.documentElement.classList.contains("sk-ph-warn") ? "Hide" : "Show") + " drawing checks") + mi('data-phm="clear" class="danger"', "Clear this sheet") + "</div>" +
        '<p class="small">Your sketch stays in this browser. Nothing is uploaded.</p>';
      menu.hidden = false; var f = menu.querySelector(".sk-ph-mi"); if (f) f.focus({ preventScroll: true });
    }
    top.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ph]"); if (!b) return; var a = b.dataset.ph;
      if (a === "back") { location.hash = "#tools"; return; }
      if (a === "undo" || a === "redo") { $("sk-" + a).click(); sync(); return; }
      if (a === "cam") { cam.click(); return; }
      if (a === "menu") { if (menu.hidden) openMenu(); else closeMenu(); }
    });
    bot.addEventListener("click", function (e) {
      var t = e.target.closest("[data-pht]"), c = e.target.closest("[data-phc]"), w = e.target.closest("[data-phw]");
      if (t) { var k = t.dataset.pht; if (k === "shape") { var cur = tool[mode]; k = cur === "rect" ? "circle" : cur === "circle" ? "rect" : shape; } setTool(k); if (k === "rect" || k === "circle") status((k === "rect" ? "Rectangle" : "Circle") + ". Tap Shape again for a " + (k === "rect" ? "circle." : "rectangle.")); sync(); return; }
      if (c) { setColour(c.dataset.phc); sync(); return; }
      if (w) { style.w = +w.dataset.phw; restyle(function (it) { if ("w" in it) it.w = style.w; }); syncControls(); sync(); }
    });
    $("sk-ph-color").addEventListener("change", function () { setColour(this.value); sync(); });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
      if (d.phm === "x") return closeMenu();
      closeMenu();
      if (d.phs != null) { var tb = $("sk-tabs").querySelector('[data-sheet="' + d.phs + '"]'); if (tb) tb.click(); }
      else if (d.pht) setTool(d.pht);
      else if (d.phx) { $("sk-fmt").value = d.phx; startExport(); }
      else if (d.phm === "new") $("sk-new").click();
      else if (d.phm === "dup") $("sk-dup").click();
      else if (d.phm === "skfsave") saveSketch();
      else if (d.phm === "skfopen") openSketch();
      else if (d.phm === "all") { var al = app.querySelector('details.sk-sec[data-sec="alltools"]'); if (al) al.open = true; setDrawer(true); }
      else if (d.phm === "cam") cam.click();
      else if (d.phm === "file") $("sk-img").click();
      else if (d.phm === "checks") document.documentElement.classList.toggle("sk-ph-warn");
      else if (d.phm === "clear") $("sk-clear").click();
      sync();
    });
    document.addEventListener("pointerdown", function (e) { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('#sk-ph-top [data-ph="menu"]')) closeMenu(); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) closeMenu(); });
    cam.addEventListener("change", function () { if (this.files[0]) addImageFile(this.files[0]); this.value = ""; });
    done.addEventListener("click", function () { setDrawer(false); sync(); });
    new MutationObserver(sync).observe(side0(), { attributes: true, attributeFilter: ["class"] });
    return { sync: sync, close: closeMenu };
  })();
  function isPhone() { return isMob() && Math.min(window.innerWidth, window.innerHeight) <= 600; }
  window.CPSketch = { importDetail: importDetail, exportSvg: exportSvg, exportDxf: exportDxf, toPng: toPng, exportPdf: exportPdf, insertTemplate: insertTemplate, state: function () { return S; }, setMode: setMode, setTool: setTool, render: function () { underKey = ""; renderAll(); renderProps(); } };

  window.addEventListener("resize", function () { if (!view.hidden) { renderAll(); if (tbKey) closeTB(true); } });
  /* On opening, scroll so the toolbars sit at the top of the window with the sheet below them. */
  /* Pop-ups made outside the sketch pad (drop-down lists, the export menu, tooltips) go inside it while it is
     full screen: the browser shows only the full-screen element, and the fallback full-screen sits on top of the page. */
  function popHost() { return isFull() ? app : document.body; }
  function isFull() { return document.fullscreenElement === app || app.classList.contains("sk-full"); }
  function setFull(on) {
    if (on) { if (app.requestFullscreen) app.requestFullscreen().catch(function () { app.classList.add("sk-full"); afterFull(); }); else { app.classList.add("sk-full"); afterFull(); } }
    else { if (document.fullscreenElement) document.exitFullscreen(); app.classList.remove("sk-full"); afterFull(); }
  }
  function afterFull() { var f = isFull(); $("sk-full").setAttribute("aria-pressed", f); var fb = $("sk-full"), fl = f ? "Exit full screen" : "Full screen", fsp = fb.querySelector(".sk-tlab"); if (fsp) { fsp.textContent = f ? "Exit full" : fl; var fsv = fb.querySelector("svg"); if (fsv && TBI) fsv.outerHTML = TBI[f ? "sk-fullx" : "sk-full"]; } else fb.textContent = fl; fb.setAttribute("data-tip", fl); fb.setAttribute("aria-label", fl); app.style.setProperty("--sk-top", f ? "0px" : ((document.querySelector(".topbar") || {}).offsetHeight || 0) + "px"); setTimeout(function () { renderAll(); measureK(); renderUI(); }, 60); }
  $("sk-full").addEventListener("click", function () { setFull(!isFull()); });
  svg.addEventListener("wheel", function (e) {
    if (e.shiftKey && !e.ctrlKey) { e.preventDefault(); panBy(-(e.deltaY || e.deltaX), 0); return; } /* Shift+wheel pans sideways */
    e.preventDefault();
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; zoomAt({ x: e.clientX, y: e.clientY }, Math.exp(Math.max(-1, Math.min(1, dy * (e.ctrlKey ? 0.01 : 0.0015)))));
  }, { passive: false });
  svg.addEventListener("auxclick", function (e) { if (e.button === 1) e.preventDefault(); });
  document.addEventListener("keyup", function (e) { if (e.key === " " && spaceDown) { spaceDown = false; stage.classList.remove("sk-panning"); } });
  window.addEventListener("blur", function () { if (spaceDown) { spaceDown = false; stage.classList.remove("sk-panning"); } }); /* space let go in another window: don't leave the grab hand stuck on */
  $("sk-fit").addEventListener("click", fitView);
  document.addEventListener("fullscreenchange", function () { if (xrefFull && !document.fullscreenElement) app.classList.add("sk-full"); afterFull(); });
  function toTop() { var top = document.querySelector(".topbar"), th = top ? top.offsetHeight : 0; window.scrollTo(0, Math.max(0, app.getBoundingClientRect().top + window.scrollY - th - 8)); }
  new MutationObserver(function () { if (!view.hidden) setTimeout(function () { renderAll(); if (window.innerWidth > 760) toTop(); }, 30); }).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  renderTools(); renderAll(); renderProps();
})();
