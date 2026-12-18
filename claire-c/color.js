/* Shared colouring canvas.
   Any <div class="paint" data-art="./media/img/page.png" data-key="slug">
   becomes a drawable colouring page: the line art sits underneath, strokes go
   on top, and the save/print buttons flatten both together. */
(function () {
  var PALETTE = [
    ["#e63946", "red"], ["#ff8c42", "orange"], ["#ffd23f", "yellow"], ["#3bb273", "green"],
    ["#2f80ed", "blue"], ["#7b61ff", "purple"], ["#ff7cb1", "pink"], ["#8d6e63", "brown"],
    ["#1f2933", "black"], ["#9aa5b1", "grey"], ["#ffffff", "white"], ["#ffd6a5", "skin"]
  ];
  var SIZES = [[10, "thin"], [22, "medium"], [40, "thick"]];

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === "class") node.className = props[k];
      else if (k === "text") node.textContent = props[k];
      else if (k.indexOf("aria-") === 0 || k === "type" || k === "title") node.setAttribute(k, props[k]);
      else node[k] = props[k];
    });
    (kids || []).forEach(function (kid) { if (kid) node.appendChild(kid); });
    return node;
  }

  function boot(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = "1";

    var art = new Image();
    art.decoding = "async";
    art.alt = "";
    art.className = "paint-art";
    art.src = root.dataset.art || "";

    var canvas = el("canvas", { id: "paintCanvas", width: 1000, height: 1000 });
    canvas.className = "paint-canvas";
    canvas.setAttribute("aria-label", "Colouring page. Pick a colour, then draw with a finger, a stylus or the mouse.");
    canvas.setAttribute("role", "img");
    canvas.tabIndex = 0;

    var stage = el("div", { class: "paint-stage" }, [art, canvas]);
    var toolbar = el("div", { class: "paint-tools" });
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var colour = PALETTE[0][0], size = SIZES[1][0], erasing = false, drawing = false, last = null;
    var undoStack = [], current = null;

    /* --- backdrop --- */
    function paintArt() {
      if (!art.complete || !art.naturalWidth) return;
      var scale = Math.max(W / art.naturalWidth, H / art.naturalHeight);
      var w = art.naturalWidth * scale, h = art.naturalHeight * scale;
      ctx.save();
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(art, (W - w) / 2, (H - h) / 2, w, h);
      ctx.restore();
    }
    art.addEventListener("load", paintArt);
    if (art.complete) paintArt();

    /* --- tools --- */
    var swatchRow = el("div", { class: "paint-swatches", role: "group", "aria-label": "Colours" });
    PALETTE.forEach(function (pair, i) {
      var b = el("button", { class: "paint-swatch", type: "button", title: pair[1], "aria-label": pair[1] });
      b.style.setProperty("--swatch", pair[0]);
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      b.addEventListener("click", function () { pick(pair[0], b); });
      swatchRow.appendChild(b);
    });

    var sizeRow = el("div", { class: "paint-sizes", role: "group", "aria-label": "Brush size" });
    var sizeBtns = SIZES.map(function (pair, i) {
      var b = el("button", { class: "paint-size", type: "button", text: pair[1], "aria-label": pair[1] + " brush" });
      b.style.setProperty("--dot", Math.min(18, Math.max(6, Math.round(pair[0] * 0.45))) + "px");
      b.setAttribute("aria-pressed", i === 1 ? "true" : "false");
      b.addEventListener("click", function () {
        size = pair[0];
        sizeBtns.forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      });
      sizeRow.appendChild(b);
      return b;
    });

    var eraserBtn = el("button", { class: "paint-btn paint-eraser", type: "button", text: "Eraser" });
    eraserBtn.setAttribute("aria-pressed", "false");
    eraserBtn.addEventListener("click", function () {
      erasing = !erasing;
      eraserBtn.setAttribute("aria-pressed", String(erasing));
      swatchRow.querySelectorAll("button").forEach(function (s) {
        s.setAttribute("aria-pressed", String(!erasing && s.style.getPropertyValue("--swatch") === colour));
      });
    });

    function pick(next, btn) {
      colour = next;
      erasing = false;
      eraserBtn.setAttribute("aria-pressed", "false");
      swatchRow.querySelectorAll("button").forEach(function (s) { s.setAttribute("aria-pressed", String(s === btn)); });
    }

    var undoBtn = el("button", { class: "paint-btn", type: "button", text: "Undo" });
    undoBtn.addEventListener("click", undo);
    var clearBtn = el("button", { class: "paint-btn", type: "button", text: "Start again" });
    clearBtn.addEventListener("click", function () { clear(); });

    var save = el("a", { class: "paint-btn paint-save", text: "Save picture" });
    save.setAttribute("role", "button");
    save.href = "#";
    save.addEventListener("click", function (e) {
      e.preventDefault();
      var url = flatten().toDataURL("image/png");
      var name = "colouring-" + (root.dataset.key || "page") + ".png";
      save.href = url;
      save.download = name;
      var link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
    });
    var print = el("button", { class: "paint-btn", type: "button", text: "Print" });
    print.addEventListener("click", function () {
      var frame = document.getElementById("paintPrint");
      if (!frame) { window.print(); return; }
      var printed = false;
      var go = function () {
        if (printed) return;
        printed = true;
        frame.onload = null;
        window.print();
      };
      frame.onload = go;
      frame.src = flatten().toDataURL("image/png");
      setTimeout(go, 250);
    });

    toolbar.appendChild(swatchRow);
    toolbar.appendChild(sizeRow);
    toolbar.appendChild(eraserBtn);
    toolbar.appendChild(undoBtn);
    toolbar.appendChild(clearBtn);
    toolbar.appendChild(save);
    toolbar.appendChild(print);

    var frame = el("img", { id: "paintPrint", class: "paint-print", alt: "" });
    root.appendChild(frame);
    root.insertBefore(stage, frame);
    root.appendChild(toolbar);

    /* --- drawing --- */
    function pos(e) {
      var box = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - box.left) * (W / box.width),
        y: (e.clientY - box.top) * (H / box.height)
      };
    }
    function segment(from, to, style) {
      var er = style && "erasing" in style ? style.erasing : erasing;
      var col = style && style.colour ? style.colour : colour;
      var sz = style && style.size ? style.size : size;
      ctx.save();
      ctx.globalCompositeOperation = er ? "destination-out" : "source-over";
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = er ? sz * 2.2 : sz;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (from.x === to.x && from.y === to.y) {
        ctx.beginPath();
        ctx.arc(to.x, to.y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    canvas.addEventListener("pointerdown", function (e) {
      drawing = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) { try { canvas.setPointerCapture(e.pointerId); } catch {} }
      last = pos(e);
      current = { points: [last], colour: colour, size: size, erasing: erasing };
      canvas.dataset.lastW = String(e.width || 1);
      segment(last, last, { w: 0 });
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drawing) return;
      var p = pos(e);
      segment(last, p, { w: 0 });
      current.points.push(p);
      last = p;
      e.preventDefault();
    });
    function stop(e) {
      if (!drawing) return;
      drawing = false;
      last = null;
      if (current && current.points.length) undoStack.push(current);
      if (undoStack.length > 60) undoStack.shift();
      current = null;
      if (e) e.preventDefault();
    }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, stop);
    });

    function undo() {
      if (!undoStack.length) return;
      undoStack.pop();
      paintArt();
      undoStack.forEach(function (stroke) {
        var style = { erasing: stroke.erasing, colour: stroke.colour, size: stroke.size };
        stroke.points.forEach(function (p, i) {
          if (!i) return;
          segment(stroke.points[i - 1], p, style);
        });
      });
    }
    function clear() {
      ctx.clearRect(0, 0, W, H);
      undoStack.length = 0;
      paintArt();
    }
    function flatten() {
      var out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      var c = out.getContext("2d");
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, W, H);
      if (art.complete && art.naturalWidth) {
        var scale = Math.max(W / art.naturalWidth, H / art.naturalHeight);
        var w = art.naturalWidth * scale, h = art.naturalHeight * scale;
        c.drawImage(art, (W - w) / 2, (H - h) / 2, w, h);
      }
      c.drawImage(canvas, 0, 0);
      return out;
    }

    paintArt();

    /* --- keyboard: arrow keys draw, space lifts --- */
    var kmap = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    canvas.addEventListener("keydown", function (e) {
      if (e.key === " ") { e.preventDefault(); last = null; return; }
      var move = kmap[e.key];
      if (!move) return;
      e.preventDefault();
      var step = e.shiftKey ? 30 : 12;
      var from = last || { x: W / 2, y: H / 2 };
      var to = { x: Math.max(0, Math.min(W, from.x + move[0] * step)), y: Math.max(0, Math.min(H, from.y + move[1] * step)) };
      segment(from, to, { w: 0 });
      var live = last ? undoStack[undoStack.length - 1] : null;
      if (live) {
        live.points.push(to);
      } else {
        undoStack.push({ points: [from, to], colour: colour, size: size, erasing: erasing });
      }
      last = to;
    });
    canvas.addEventListener("blur", function () { last = null; });

    window.addEventListener("beforeprint", function () {
      frame.src = flatten().toDataURL("image/png");
    });
    return { canvas: canvas, clear: clear };
  }

  function init() {
    document.querySelectorAll(".paint").forEach(boot);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();