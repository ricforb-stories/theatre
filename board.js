/* A case board: cards pinned on cork with red string between them. Shared by the DM panel and the projector.

   const board = TableBoard(container, {
     editable: true,                     // the DM can pan, zoom, drag cards and click them
     onSelect: function (id) {},         // a card was clicked (id, or null for the cork)
     onMove: function (id, position) {}, // a card was dragged to { x, y }
     onView: function (view) {},         // the visible part changed: { cx, cy, w, h } in board units
   });
   board.setData({ width, height, lanes, cards, strings });
   board.setMarks({ pending: Set, fresh: Set, selected: id });
   board.setView(view, animate);         // the projector shows at least this part of the board
   board.closeup(card);                  // one card large in the middle (null closes it) */
(function () {
  "use strict";

  const KIND_LABELS = {
    scene: "Place",
    ev: "Found",
    concl: "Their theory",
    steel: "Steel-Eye",
    dest: "Where it points",
    dm: "DM only",
  };
  const MIN_ZOOM = 0.15;
  const MAX_ZOOM = 2.5;
  let stylesAdded = false;

  function addStyles() {

    if (stylesAdded) {
      return;
    }

    stylesAdded = true;
    const style = document.createElement("style");
    style.textContent = [
      ".cb { position: absolute; inset: 0; overflow: hidden; background-color: #a87c4f; touch-action: none;",
      "  background-image: radial-gradient(rgba(0,0,0,0.12) 1px, transparent 1.5px), radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1.5px);",
      "  background-size: 7px 7px, 11px 11px; background-position: 0 0, 3px 5px; box-shadow: inset 0 0 60px rgba(0,0,0,0.5); }",
      ".cb.editable { cursor: grab; }",
      ".cb.editable.panning { cursor: grabbing; }",
      ".cb-board { position: absolute; left: 0; top: 0; transform-origin: 0 0; }",
      ".cb.glide .cb-board { transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }",
      ".cb svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }",
      ".cb-lane { position: absolute; font: 1.35rem 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive; color: rgba(255,247,230,0.85);",
      "  text-transform: uppercase; letter-spacing: 0.06em; transform: rotate(-1.5deg); white-space: nowrap; }",
      ".cb-card { position: absolute; width: 250px; box-sizing: border-box; padding: 14px 14px 12px; color: #2a2118; background: #f3ecdc;",
      "  box-shadow: 2px 4px 8px rgba(0,0,0,0.35); font: 0.92rem/1.35 'Segoe UI', system-ui, sans-serif; user-select: none; }",
      ".cb.editable .cb-card { cursor: pointer; }",
      ".cb-card::before { content: ''; position: absolute; top: -7px; left: 50%; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%;",
      "  background: radial-gradient(circle at 35% 35%, #ff8a8a, #b3202c 60%, #5a0d12); box-shadow: 1px 2px 2px rgba(0,0,0,0.4); }",
      ".cb-card .k { font-size: 0.66rem; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.7; display: flex; justify-content: space-between; gap: 6px; }",
      ".cb-card h3 { font: 1.02rem/1.2 'Courier New', monospace; font-weight: 700; margin: 4px 0 6px; }",
      ".cb-card p { margin: 0; }",
      ".cb-card.kind-scene { background: #d9bf8c; }",
      ".cb-card.kind-concl { background: #f2d66b; font-family: 'Segoe Print', 'Comic Sans MS', cursive; }",
      ".cb-card.kind-concl h3 { font-family: 'Segoe Print', 'Comic Sans MS', cursive; }",
      ".cb-card.kind-steel { background: #e9e2d0; border-top: 18px solid #6d6a63; width: 280px; }",
      ".cb-card.kind-dest { border: 3px solid #b3202c; }",
      ".cb-card.kind-dest h3 { color: #b3202c; }",
      ".cb-card.kind-dm { background: #2b1416; color: #ffd7da; border: 2px dashed #e05561; }",
      ".cb-card.kind-dm .k { color: #e05561; opacity: 1; }",
      ".cb-card.pending { opacity: 0.55; background-image: repeating-linear-gradient(-45deg, transparent 0 10px, rgba(0,0,0,0.06) 10px 20px); }",
      ".cb-card.pending .k b { color: #7a2b2b; }",
      ".cb-card.sel { box-shadow: 0 0 0 4px #f2d66b, 3px 6px 12px rgba(0,0,0,0.45); z-index: 3; }",
      ".cb-card.fresh { box-shadow: 0 0 0 4px #ffe27a, 0 0 28px 8px rgba(255,214,90,0.75); z-index: 2; animation: cb-fresh 2.4s ease-in-out infinite; }",
      ".cb-card .new { display: none; position: absolute; top: -12px; right: -10px; background: #b3202c; color: #fff6e6; font: 700 0.8rem/1 'Segoe UI', sans-serif;",
      "  letter-spacing: 0.12em; padding: 5px 8px; border-radius: 3px; transform: rotate(6deg); box-shadow: 1px 2px 4px rgba(0,0,0,0.4); }",
      ".cb-card.fresh .new { display: block; }",
      "@keyframes cb-fresh { 0%, 100% { box-shadow: 0 0 0 4px #ffe27a, 0 0 18px 4px rgba(255,214,90,0.5); } 50% { box-shadow: 0 0 0 4px #ffe27a, 0 0 36px 12px rgba(255,214,90,0.9); } }",
      ".cb-close { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; background: rgba(20,12,8,0.72);",
      "  opacity: 0; pointer-events: none; transition: opacity 0.5s ease; }",
      ".cb-close.visible { opacity: 1; }",
      ".cb-close .cb-card { position: relative; width: min(70vw, 120vh); padding: 5vh 5vh 4.5vh; font-size: 3.4vh; transform: scale(0.92) rotate(-0.6deg);",
      "  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1); box-shadow: 0 2vh 7vh rgba(0,0,0,0.85); }",
      ".cb-close.visible .cb-card { transform: scale(1) rotate(-0.6deg); }",
      ".cb-close .cb-card::before { top: -1.4vh; width: 2.8vh; height: 2.8vh; margin-left: -1.4vh; }",
      ".cb-close .cb-card .k { font-size: 1.8vh; }",
      ".cb-close .cb-card h3 { font-size: 5vh; margin: 1.2vh 0 2.2vh; }",
      ".cb-close .cb-card p { line-height: 1.45; }",
      "@media (prefers-reduced-motion: reduce) { .cb.glide .cb-board, .cb-close, .cb-close .cb-card { transition: none; } .cb-card.fresh { animation: none; } }",
    ].join("\n");
    document.head.appendChild(style);
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"]/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[character];
    });
  }

  function cardHtml(card, isPending) {
    const tag = isPending ? "<b>not shown yet</b>" : escapeHtml(card.session);
    return '<div class="k"><span>' + (KIND_LABELS[card.kind] || "") + "</span><span>" + tag + "</span></div>"
      + "<h3>" + escapeHtml(card.title) + "</h3><p>" + escapeHtml(card.short) + '</p><span class="new">NEW</span>';
  }

  window.TableBoard = function (container, options) {
    const settings = options || {};
    addStyles();
    const root = document.createElement("div");
    root.className = "cb" + (settings.editable ? " editable" : "");
    const surface = document.createElement("div");
    surface.className = "cb-board";
    const strings = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    surface.appendChild(strings);
    root.appendChild(surface);
    const closeLayer = document.createElement("div");
    closeLayer.className = "cb-close";
    root.appendChild(closeLayer);
    container.appendChild(root);

    let data = { width: 2440, height: 2560, lanes: [], cards: {}, strings: [] };
    let marks = { pending: new Set(), fresh: new Set(), selected: null };
    // the camera: board units at the top-left corner, and how many pixels one board unit takes
    let camera = { left: 0, top: 0, zoom: 0.5 };
    let wantedView = null;
    const cardElements = {};
    const laneElements = [];

    function applyCamera() {
      surface.style.transform = "translate(" + (-camera.left * camera.zoom) + "px, " + (-camera.top * camera.zoom) + "px) scale(" + camera.zoom + ")";
    }

    function currentView() {
      const width = root.clientWidth / camera.zoom;
      const height = root.clientHeight / camera.zoom;
      return { cx: camera.left + width / 2, cy: camera.top + height / 2, w: width, h: height };
    }

    function reportView() {

      if (settings.onView) {
        settings.onView(currentView());
      }
    }

    function fitView(view) {
      const rootWidth = root.clientWidth || 1;
      const rootHeight = root.clientHeight || 1;
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(rootWidth / view.w, rootHeight / view.h)));
      camera = { zoom: zoom, left: view.cx - rootWidth / zoom / 2, top: view.cy - rootHeight / zoom / 2 };
      applyCamera();
    }

    function positionOf(card) {
      return { x: card.x || 0, y: card.y || 0 };
    }

    function drawLanes() {
      laneElements.splice(0).forEach(function (element) {
        element.remove();
      });

      (data.lanes || []).forEach(function (lane) {
        const label = document.createElement("div");
        label.className = "cb-lane";
        label.textContent = lane[0];
        label.style.left = lane[1] + "px";
        label.style.top = lane[2] + "px";
        surface.appendChild(label);
        laneElements.push(label);
      });
    }

    function drawCards() {
      const cards = data.cards || {};

      Object.keys(cardElements).forEach(function (id) {

        if (!cards[id]) {
          cardElements[id].remove();
          delete cardElements[id];
        }
      });

      Object.keys(cards).forEach(function (id, index) {
        const card = cards[id];
        let element = cardElements[id];

        if (!element) {
          element = document.createElement("div");
          element.dataset.id = id;
          surface.appendChild(element);
          cardElements[id] = element;

          if (settings.editable) {
            attachDrag(element, id);
          }
        }

        const isPending = marks.pending.has(id);
        element.className = "cb-card kind-" + card.kind
          + (isPending ? " pending" : "")
          + (marks.fresh.has(id) ? " fresh" : "")
          + (marks.selected === id ? " sel" : "");
        const position = positionOf(card);
        element.style.left = position.x + "px";
        element.style.top = position.y + "px";
        const tilt = [0.9, -1.2, 0.5, -0.4, 1.1][index % 5];
        element.style.transform = "rotate(" + tilt + "deg)";
        const html = cardHtml(card, isPending);

        if (element.dataset.html !== html) {
          element.dataset.html = html;
          element.innerHTML = html;
        }
      });
    }

    function centerOf(id) {
      const element = cardElements[id];

      if (!element) {
        return null;
      }

      return { x: element.offsetLeft + element.offsetWidth / 2, y: element.offsetTop + element.offsetHeight / 2 };
    }

    function drawStrings() {
      const parts = [];
      const selected = marks.selected;

      (data.strings || []).forEach(function (entry) {
        const start = centerOf(entry.from);
        const end = centerOf(entry.to);

        if (!start || !end) {
          return;
        }

        const sag = Math.min(80, Math.hypot(end.x - start.x, end.y - start.y) * 0.12);
        const midX = (start.x + end.x) / 2;
        const midY = (start.y + end.y) / 2 + sag;
        const dim = marks.pending.has(entry.from) || marks.pending.has(entry.to);
        const isSelected = selected && (entry.from === selected || entry.to === selected);
        const color = entry.dm ? "#e05561" : "#b3202c";
        const width = isSelected ? 3.5 : 2;
        const dash = dim || entry.dm ? ' stroke-dasharray="7 6"' : "";
        const opacity = selected && !isSelected ? 0.3 : (dim ? 0.6 : 0.95);
        parts.push('<path d="M' + start.x + " " + start.y + " Q" + midX + " " + midY + " " + end.x + " " + end.y
          + '" fill="none" stroke="' + color + '" stroke-width="' + width + '"' + dash + ' opacity="' + opacity + '" stroke-linecap="round"/>');

        if (entry.label && (isSelected || !selected)) {
          const labelX = (start.x + 2 * midX + end.x) / 4;
          const labelY = (start.y + 2 * midY + end.y) / 4;
          parts.push('<text x="' + labelX + '" y="' + (labelY - 6) + '" text-anchor="middle" font-family="Segoe Print, Comic Sans MS, cursive" font-size="17"'
            + ' fill="#fff6e6" stroke="#5a3a20" stroke-width="4" paint-order="stroke">' + escapeHtml(entry.label) + "</text>");
        }
      });

      strings.innerHTML = parts.join("");
    }

    function draw() {
      surface.style.width = (data.width || 2440) + "px";
      surface.style.height = (data.height || 2560) + "px";
      drawCards();
      drawStrings();
    }

    // ---------- the DM's hands: pan, zoom, drag, click ----------

    function attachDrag(element, id) {
      let start = null;

      element.addEventListener("pointerdown", function (event) {
        event.stopPropagation();
        start = { x: event.clientX, y: event.clientY, left: element.offsetLeft, top: element.offsetTop, moved: false };
        element.setPointerCapture(event.pointerId);
      });

      element.addEventListener("pointermove", function (event) {

        if (!start) {
          return;
        }

        const deltaX = (event.clientX - start.x) / camera.zoom;
        const deltaY = (event.clientY - start.y) / camera.zoom;

        if (!start.moved && Math.hypot(deltaX, deltaY) < 4) {
          return;
        }

        start.moved = true;
        element.style.left = Math.max(0, start.left + deltaX) + "px";
        element.style.top = Math.max(40, start.top + deltaY) + "px";
        drawStrings();
      });

      element.addEventListener("pointerup", function () {

        if (!start) {
          return;
        }

        const moved = start.moved;
        start = null;

        if (!moved) {

          if (settings.onSelect) {
            settings.onSelect(id);
          }

          return;
        }

        const position = { x: Math.round(element.offsetLeft), y: Math.round(element.offsetTop) };
        data.cards[id].x = position.x;
        data.cards[id].y = position.y;

        if (settings.onMove) {
          settings.onMove(id, position);
        }
      });
    }

    if (settings.editable) {
      let panning = null;

      root.addEventListener("pointerdown", function (event) {

        if (event.button !== 0) {
          return;
        }

        panning = { x: event.clientX, y: event.clientY, left: camera.left, top: camera.top, moved: false };
        root.classList.add("panning");
        root.setPointerCapture(event.pointerId);
      });

      root.addEventListener("pointermove", function (event) {

        if (!panning) {
          return;
        }

        const deltaX = event.clientX - panning.x;
        const deltaY = event.clientY - panning.y;

        if (Math.hypot(deltaX, deltaY) > 3) {
          panning.moved = true;
        }

        camera.left = panning.left - deltaX / camera.zoom;
        camera.top = panning.top - deltaY / camera.zoom;
        applyCamera();
        reportView();
      });

      root.addEventListener("pointerup", function () {

        if (!panning) {
          return;
        }

        const moved = panning.moved;
        panning = null;
        root.classList.remove("panning");

        if (!moved && settings.onSelect) {
          settings.onSelect(null);
        }
      });

      root.addEventListener("wheel", function (event) {
        event.preventDefault();
        const bounds = root.getBoundingClientRect();
        zoomAround(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - bounds.left, event.clientY - bounds.top);
      }, { passive: false });
    }

    function zoomAround(factor, pixelX, pixelY) {
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
      const boardX = camera.left + pixelX / camera.zoom;
      const boardY = camera.top + pixelY / camera.zoom;
      camera = { zoom: zoom, left: boardX - pixelX / zoom, top: boardY - pixelY / zoom };
      applyCamera();
      reportView();
    }

    // the projector window can change size (full screen): keep showing the same part
    window.addEventListener("resize", function () {

      if (wantedView) {
        fitView(wantedView);
      }
    });

    applyCamera();

    return {
      setData: function (nextData) {
        data = JSON.parse(JSON.stringify(nextData || data));
        drawLanes();
        draw();
      },
      setMarks: function (nextMarks) {
        marks = {
          pending: nextMarks.pending || new Set(),
          fresh: nextMarks.fresh || new Set(),
          selected: nextMarks.selected || null,
        };
        draw();
      },
      view: currentView,
      setView: function (view, animate) {

        if (!view) {
          return;
        }

        wantedView = view;
        root.classList.toggle("glide", Boolean(animate));
        fitView(view);

        if (settings.editable) {
          reportView();
        }
      },
      fit: function () {
        const width = data.width || 2440;
        const height = data.height || 2560;
        fitView({ cx: width / 2, cy: height / 2, w: width + 40, h: height + 40 });
        reportView();
      },
      zoom: function (factor) {
        zoomAround(factor, root.clientWidth / 2, root.clientHeight / 2);
      },
      goTo: function (id) {
        const center = centerOf(id);

        if (!center) {
          return;
        }

        const view = currentView();
        root.classList.add("glide");
        fitView({ cx: center.x, cy: center.y, w: view.w, h: view.h });
        reportView();
        setTimeout(function () {
          root.classList.remove("glide");
        }, 500);
      },
      closeup: function (card) {

        if (!card) {
          closeLayer.classList.remove("visible");
          return;
        }

        closeLayer.innerHTML = '<div class="cb-card kind-' + card.kind + '">'
          + '<div class="k"><span>' + (KIND_LABELS[card.kind] || "") + "</span><span>" + escapeHtml(card.session) + "</span></div>"
          + "<h3>" + escapeHtml(card.title) + "</h3><p>" + escapeHtml(card.text || card.short) + "</p></div>";
        // read the layout once so the card grows in instead of appearing at full size
        void closeLayer.offsetWidth;
        closeLayer.classList.add("visible");
      },
    };
  };

  window.TableBoard.KIND_LABELS = KIND_LABELS;
})();
