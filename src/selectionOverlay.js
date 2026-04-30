/* eslint-disable */
/**
 * Right-button drag selection for table export.
 * A loose drag rectangle is snapped to the best matching table container, then
 * exported through the same per-table pipeline used by injected buttons.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TableSelectionOverlay = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  var DRAG_THRESHOLD = 8;
  var CONTEXT_MENU_SUPPRESS_MS = 700;
  var MAX_Z_INDEX = 2147483647;

  function normalizeText(t) {
    return String(t || "").replace(/\s+/g, " ").trim();
  }

  function makeRect(left, top, width, height) {
    return {
      left: left,
      top: top,
      width: width,
      height: height,
      right: left + width,
      bottom: top + height,
    };
  }

  function normalizeRect(rect) {
    if (!rect) return makeRect(0, 0, 0, 0);
    var left = Number(rect.left || 0);
    var top = Number(rect.top || 0);
    var right = Number(rect.right);
    var bottom = Number(rect.bottom);
    if (!isFinite(right)) right = left + Number(rect.width || 0);
    if (!isFinite(bottom)) bottom = top + Number(rect.height || 0);
    var x1 = Math.min(left, right);
    var y1 = Math.min(top, bottom);
    var x2 = Math.max(left, right);
    var y2 = Math.max(top, bottom);
    return makeRect(x1, y1, x2 - x1, y2 - y1);
  }

  function rectFromPoints(x1, y1, x2, y2) {
    return normalizeRect({ left: x1, top: y1, right: x2, bottom: y2 });
  }

  function rectFromElement(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    return normalizeRect({
      left: r.left,
      top: r.top,
      width: r.width || r.right - r.left,
      height: r.height || r.bottom - r.top,
    });
  }

  function rectArea(rect) {
    rect = normalizeRect(rect);
    return Math.max(0, rect.width) * Math.max(0, rect.height);
  }

  function intersectionArea(a, b) {
    a = normalizeRect(a);
    b = normalizeRect(b);
    var left = Math.max(a.left, b.left);
    var top = Math.max(a.top, b.top);
    var right = Math.min(a.right, b.right);
    var bottom = Math.min(a.bottom, b.bottom);
    if (right <= left || bottom <= top) return 0;
    return (right - left) * (bottom - top);
  }

  function pointInRect(x, y, rect) {
    rect = normalizeRect(rect);
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function isEditableTarget(target) {
    var node = target;
    while (node && node.nodeType === 1) {
      var tag = String(node.tagName || "").toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        tag === "button"
      ) {
        return true;
      }
      if (tag === "a" && node.getAttribute && node.getAttribute("href")) {
        return true;
      }
      if (node.isContentEditable) return true;
      if (node.getAttribute) {
        var editable = node.getAttribute("contenteditable");
        var role = node.getAttribute("role");
        if (editable === "" || editable === "true") return true;
        if (role === "textbox" || role === "combobox") return true;
        if (
          node.getAttribute("data-fe-export-btn") ||
          node.getAttribute("data-fe-export-menu") ||
          node.getAttribute("data-fe-selection-ui")
        ) {
          return true;
        }
      }
      node = node.parentElement;
    }
    return false;
  }

  function hasKnownUITableAncestor(el) {
    if (!el) return false;
    try {
      if (
        typeof self !== "undefined" &&
        self.TableExtractor &&
        self.TableExtractor.isInKnownUITable
      ) {
        return self.TableExtractor.isInKnownUITable(el);
      }
    } catch (_) {}
    var node = el.parentElement;
    while (node && node.tagName && String(node.tagName).toLowerCase() !== "body") {
      if (
        node.classList &&
        (node.classList.contains("ant-table") || node.classList.contains("el-table"))
      ) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function getTableCandidates(doc) {
    var d = doc || document;
    var list = [];
    var configuredSelectors = [
      ".n-data-table",
      ".arco-table",
      ".semi-table",
      ".t-table",
      ".vxe-table",
      ".layui-table-view",
      ".p-datatable",
      ".q-table__container",
      ".dx-datagrid",
      ".k-grid",
      ".e-grid",
      ".handsontable",
      ".tabulator",
      ".slickgrid-container"
    ];

    function addAll(selector) {
      try {
        list = list.concat(Array.prototype.slice.call(d.querySelectorAll(selector)));
      } catch (_) {}
    }

    addAll(".ant-table");
    addAll(".el-table");
    configuredSelectors.forEach(addAll);
    addAll("table");
    addAll('[role="grid"], [role="table"], [role="treegrid"]');

    var seen = [];
    return list.filter(function (el) {
      if (!el || seen.indexOf(el) >= 0) return false;
      seen.push(el);
      var tag = String(el.tagName || "").toLowerCase();
      if (tag === "table" && hasKnownUITableAncestor(el)) return false;
      var rect = rectFromElement(el);
      if (!rect || rect.width < 12 || rect.height < 12) return false;
      return true;
    });
  }

  function hasExtractableData(el) {
    try {
      if (
        typeof self !== "undefined" &&
        self.TableExtractor &&
        self.TableExtractor.extractFromElement
      ) {
        var data = self.TableExtractor.extractFromElement(el);
        return !!(
          data &&
          ((data.headers && data.headers.length) || (data.rows && data.rows.length))
        );
      }
    } catch (_) {
      return true;
    }
    return true;
  }

  function scoreCandidate(selectionRect, tableRect) {
    var selectedArea = rectArea(selectionRect);
    var tableArea = rectArea(tableRect);
    if (!selectedArea || !tableArea) return 0;
    var overlap = intersectionArea(selectionRect, tableRect);
    if (!overlap) return 0;

    var overlapSelection = overlap / selectedArea;
    var overlapSmaller = overlap / Math.min(selectedArea, tableArea);
    var centerX = selectionRect.left + selectionRect.width / 2;
    var centerY = selectionRect.top + selectionRect.height / 2;
    var centerBonus = pointInRect(centerX, centerY, tableRect) ? 0.35 : 0;
    return overlapSelection * 2 + overlapSmaller + centerBonus;
  }

  function findBestTableForRect(doc, selectionRect) {
    var d = doc || document;
    var rect = normalizeRect(selectionRect);
    if (rect.width < 4 || rect.height < 4) return null;

    var candidates = getTableCandidates(d);
    var best = null;
    candidates.forEach(function (el) {
      if (!hasExtractableData(el)) return;
      var tableRect = rectFromElement(el);
      var score = scoreCandidate(rect, tableRect);
      if (score <= 0) return;
      if (!best || score > best.score) {
        best = {
          element: el,
          completedRect: tableRect,
          selectedRect: rect,
          score: score,
        };
      }
    });

    return best;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function isXlsxReady() {
    try {
      return !!(
        typeof self !== "undefined" &&
        self.XLSX &&
        self.XLSX.utils &&
        self.XLSX.writeFile
      );
    } catch (_) {}
    return false;
  }

  function exportSelected(container, fmt) {
    try {
      if (
        typeof self !== "undefined" &&
        self.TableButtonInjector &&
        self.TableButtonInjector.exportContainer
      ) {
        var options = {};
        if (shouldApplyColumnFilter() && activeSelectionRect) {
          var columnIndices = getSelectedColumnIndices(container, activeSelectionRect);
          if (columnIndices && !columnIndices.length) return false;
          if (columnIndices && columnIndices.length) {
            options.columnIndices = columnIndices;
          }
        }
        self.TableButtonInjector.exportContainer(container, fmt, options);
        return true;
      }
    } catch (_) {}
    return false;
  }

  var ui = null;
  var drag = null;
  var activeMatch = null;
  var activeSelectionRect = null;
  var activeSelectionRange = null;
  var activeSelectionAdjusted = false;
  var resizeState = null;
  var suppressContextMenuUntil = 0;
  var dismissTimer = null;

  function ensureUI(doc) {
    var d = doc || document;
    if (ui && ui.host && ui.host.isConnected) return ui;

    var host = d.createElement("div");
    host.setAttribute("data-fe-selection-ui", "1");
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.zIndex = String(MAX_Z_INDEX);
    host.style.pointerEvents = "none";

    var shadow = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var style = d.createElement("style");
    style.textContent =
      ":host{all:initial}" +
      ".layer{position:fixed;inset:0;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#0f172a}" +
      ".box{position:fixed;box-sizing:border-box;border-radius:6px;display:none}" +
      ".raw{border:1px dashed rgba(15,23,42,.55);background:rgba(15,23,42,.05)}" +
      ".snap{border:2px solid #0ea5e9;background:rgba(14,165,233,.10);box-shadow:0 0 0 1px rgba(255,255,255,.86),0 14px 36px rgba(14,165,233,.24),inset 0 0 0 1px rgba(255,255,255,.52);pointer-events:none}" +
      ".snap:after{content:'';position:absolute;inset:-5px;border:1px solid rgba(34,197,94,.72);border-radius:9px;box-shadow:0 0 0 9999px rgba(15,23,42,.10)}" +
      ".handle{position:absolute;z-index:2;width:12px;height:12px;border:2px solid #fff;border-radius:50%;background:#0ea5e9;box-shadow:0 4px 12px rgba(14,165,233,.28);pointer-events:auto;box-sizing:border-box}" +
      ".handle.e{right:-7px;top:50%;margin-top:-6px;cursor:ew-resize}.handle.w{left:-7px;top:50%;margin-top:-6px;cursor:ew-resize}" +
      ".panel{position:fixed;display:none;pointer-events:auto;min-width:248px;max-width:min(360px,calc(100vw - 24px));padding:8px;border:1px solid rgba(148,163,184,.32);border-radius:8px;background:rgba(255,255,255,.96);box-shadow:0 18px 46px rgba(15,23,42,.20);backdrop-filter:blur(14px);box-sizing:border-box}" +
      ".panel-title{display:flex;align-items:center;gap:8px;min-width:0;padding:2px 2px 8px 2px;font-size:12px;line-height:16px;color:#334155}" +
      ".dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.14);flex:0 0 auto}" +
      ".name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}" +
      ".meta{margin-left:auto;color:#64748b;white-space:nowrap}" +
      ".actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}" +
      ".btn{appearance:none;border:1px solid rgba(148,163,184,.34);background:#f8fafc;color:#0f172a;border-radius:7px;height:32px;padding:0 8px;font-size:12px;line-height:30px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .12s ease,border-color .12s ease,transform .12s ease,box-shadow .12s ease}" +
      ".btn:hover{background:#eff6ff;border-color:rgba(14,165,233,.55);box-shadow:0 4px 14px rgba(14,165,233,.14)}" +
      ".btn:active{transform:translateY(1px)}" +
      ".btn.primary{background:#0f172a;color:white;border-color:#0f172a}" +
      ".btn.primary:hover{background:#1e293b;border-color:#1e293b;box-shadow:0 8px 18px rgba(15,23,42,.22)}" +
      ".btn[disabled]{opacity:.45;cursor:not-allowed;box-shadow:none}" +
      ".toast{position:fixed;display:none;pointer-events:none;max-width:280px;padding:8px 10px;border-radius:8px;background:rgba(15,23,42,.92);color:white;font-size:12px;line-height:16px;box-shadow:0 12px 34px rgba(15,23,42,.22)}";

    var layer = d.createElement("div");
    layer.className = "layer";

    var rawBox = d.createElement("div");
    rawBox.className = "box raw";

    var snapBox = d.createElement("div");
    snapBox.className = "box snap";
    ["w", "e"].forEach(function (dir) {
      var handle = d.createElement("div");
      handle.className = "handle " + dir;
      handle.setAttribute("data-fe-resize-handle", dir);
      handle.addEventListener("mousedown", function (e) {
        startResize(e, dir, d);
      });
      snapBox.appendChild(handle);
    });

    var panel = d.createElement("div");
    panel.className = "panel";

    var toast = d.createElement("div");
    toast.className = "toast";

    layer.appendChild(rawBox);
    layer.appendChild(snapBox);
    layer.appendChild(panel);
    layer.appendChild(toast);
    shadow.appendChild(style);
    shadow.appendChild(layer);
    (d.documentElement || d.body).appendChild(host);

    ui = {
      host: host,
      rawBox: rawBox,
      snapBox: snapBox,
      panel: panel,
      toast: toast,
    };
    return ui;
  }

  function setBox(el, rect) {
    rect = normalizeRect(rect);
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.width = rect.width + "px";
    el.style.height = rect.height + "px";
    el.style.display = "block";
  }

  function hideBox(el) {
    if (el) el.style.display = "none";
  }

  function safeClassName(el) {
    try {
      return String((el && el.className) || "");
    } catch (_) {}
    return "";
  }

  function isControlColumnCell(el) {
    if (!el) return false;
    var cn = safeClassName(el).toLowerCase();
    if (
      cn.indexOf("selection") >= 0 ||
      cn.indexOf("checkbox") >= 0 ||
      cn.indexOf("radio") >= 0
    ) {
      return true;
    }
    if (
      cn.indexOf("row-expand-icon") >= 0 ||
      cn.indexOf("expand-icon") >= 0 ||
      cn.indexOf("expand-column") >= 0
    ) {
      return true;
    }
    try {
      if (
        el.querySelector &&
        el.querySelector(
          'input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"], .ant-table-row-expand-icon, .el-table__expand-icon'
        )
      ) {
        return true;
      }
      var aria = (el.getAttribute && el.getAttribute("aria-label")) || "";
      var title = (el.getAttribute && el.getAttribute("title")) || "";
      var text = (aria + " " + title).toLowerCase();
      if (
        text.indexOf("select") >= 0 ||
        text.indexOf("选择") >= 0 ||
        text.indexOf("expand") >= 0 ||
        text.indexOf("展开") >= 0
      ) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isInFixedColumn(node, container) {
    var parent = node;
    while (parent && parent !== container) {
      if (
        parent.classList &&
        (parent.classList.contains("ant-table-fixed-left") ||
          parent.classList.contains("ant-table-fixed-right") ||
          parent.classList.contains("el-table__fixed") ||
          parent.classList.contains("el-table__fixed-right"))
      ) {
        return true;
      }
      parent = parent.parentElement;
    }
    return false;
  }

  function getColumnHeaderCells(container) {
    if (!container || !container.querySelectorAll) return [];
    var tag = String(container.tagName || "").toLowerCase();
    var cells = [];

    function firstNonFixed(list) {
      for (var i = 0; i < list.length; i++) {
        if (!isInFixedColumn(list[i], container)) return list[i];
      }
      return null;
    }

    try {
      if (container.classList && container.classList.contains("ant-table")) {
        var antdHeader =
          firstNonFixed(Array.prototype.slice.call(container.querySelectorAll(".ant-table-header"))) ||
          container.querySelector(".ant-table-content .ant-table-header") ||
          container.querySelector(".ant-table-content thead") ||
          container.querySelector("thead");
        if (antdHeader) cells = Array.prototype.slice.call(antdHeader.querySelectorAll("th"));
      } else if (container.classList && container.classList.contains("el-table")) {
        var elHeader = firstNonFixed(
          Array.prototype.slice.call(container.querySelectorAll(".el-table__header-wrapper"))
        );
        if (elHeader) cells = Array.prototype.slice.call(elHeader.querySelectorAll("th"));
      } else if (tag === "table") {
        var headerRow = container.querySelector("thead tr") || container.querySelector("tr");
        if (headerRow) cells = Array.prototype.slice.call(headerRow.querySelectorAll("th,td"));
      } else {
        cells = Array.prototype.slice.call(container.querySelectorAll('[role="columnheader"]'));
        if (!cells.length) {
          var firstRow = container.querySelector('[role="row"]');
          if (firstRow) {
            cells = Array.prototype.slice.call(
              firstRow.querySelectorAll('[role="columnheader"], [role="gridcell"], th, td')
            );
          }
        }
      }
    } catch (_) {}

    return cells.filter(function (cell) {
      return cell && !isInFixedColumn(cell, container);
    });
  }

  function horizontallyOverlapsColumn(selectionRect, cellRect) {
    selectionRect = normalizeRect(selectionRect);
    cellRect = normalizeRect(cellRect);
    if (!cellRect.width) return false;
    var overlap = Math.min(selectionRect.right, cellRect.right) - Math.max(selectionRect.left, cellRect.left);
    if (overlap <= 0) return false;
    var centerX = cellRect.left + cellRect.width / 2;
    if (centerX >= selectionRect.left && centerX <= selectionRect.right) return true;
    return overlap / cellRect.width >= 0.35;
  }

  function getSelectedColumnIndices(container, selectionRect) {
    var cells = getColumnHeaderCells(container);
    if (!cells.length) return null;
    var selected = [];
    var dataIndex = 0;
    cells.forEach(function (cell) {
      if (isControlColumnCell(cell)) return;
      var cellRect = rectFromElement(cell);
      if (cellRect && horizontallyOverlapsColumn(selectionRect, cellRect)) {
        selected.push(dataIndex);
      }
      dataIndex++;
    });
    return selected;
  }

  function clearDismissTimer() {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
  }

  function clearUI() {
    clearDismissTimer();
    activeMatch = null;
    activeSelectionRect = null;
    activeSelectionRange = null;
    activeSelectionAdjusted = false;
    resizeState = null;
    if (!ui) return;
    hideBox(ui.rawBox);
    hideBox(ui.snapBox);
    ui.panel.style.display = "none";
    ui.toast.style.display = "none";
  }

  function isExportAreaNode(node) {
    if (!node || node.nodeType !== 1 || !node.getAttribute) return false;
    if (
      node.getAttribute("data-fe-selection-ui") ||
      node.getAttribute("data-fe-export-btn") ||
      node.getAttribute("data-fe-export-menu")
    ) {
      return true;
    }
    try {
      return !!(
        node.closest &&
        node.closest(
          '[data-fe-selection-ui="1"], [data-fe-export-btn="1"], [data-fe-export-menu="1"]'
        )
      );
    } catch (_) {}
    return false;
  }

  function isExportAreaEvent(e) {
    try {
      if (e && e.composedPath) {
        var path = e.composedPath();
        for (var i = 0; i < path.length; i++) {
          if (isExportAreaNode(path[i])) return true;
        }
      }
    } catch (_) {}
    return isExportAreaNode(e && e.target);
  }

  function isPointInsideActiveTable(e) {
    if (!activeMatch || !activeMatch.completedRect || !e) return false;
    return pointInRect(e.clientX, e.clientY, activeMatch.completedRect);
  }

  function showToast(doc, text, x, y) {
    var view = doc.defaultView || window;
    var current = ensureUI(doc);
    current.toast.textContent = text;
    current.toast.style.left = clamp(x || 16, 12, view.innerWidth - 292) + "px";
    current.toast.style.top = clamp(y || 16, 12, view.innerHeight - 52) + "px";
    current.toast.style.display = "block";
    clearDismissTimer();
    dismissTimer = setTimeout(function () {
      if (ui) ui.toast.style.display = "none";
    }, 1200);
  }

  function getTableSummary(container) {
    var data = null;
    try {
      if (
        typeof self !== "undefined" &&
        self.TableExtractor &&
        self.TableExtractor.extractFromElement
      ) {
        data = self.TableExtractor.extractFromElement(container);
      }
    } catch (_) {}
    var title =
      (data && normalizeText(data.title || data.id)) ||
      normalizeText((container && container.id) || "") ||
      "表格";
    var headers = data && data.headers ? data.headers.length : 0;
    var rows = data && data.rows ? data.rows.length : 0;
    return { title: title, headers: headers, rows: rows };
  }

  function rangeFromRect(selectionRect, tableRect) {
    selectionRect = normalizeRect(selectionRect);
    tableRect = normalizeRect(tableRect);
    var width = tableRect.width || 1;
    var height = tableRect.height || 1;
    return {
      left: clamp((selectionRect.left - tableRect.left) / width, 0, 1),
      top: clamp((selectionRect.top - tableRect.top) / height, 0, 1),
      right: clamp((selectionRect.right - tableRect.left) / width, 0, 1),
      bottom: clamp((selectionRect.bottom - tableRect.top) / height, 0, 1),
    };
  }

  function rectFromRange(tableRect, range) {
    tableRect = normalizeRect(tableRect);
    range = range || { left: 0, top: 0, right: 1, bottom: 1 };
    var left = tableRect.left + tableRect.width * clamp(range.left, 0, 1);
    var top = tableRect.top + tableRect.height * clamp(range.top, 0, 1);
    var right = tableRect.left + tableRect.width * clamp(range.right, 0, 1);
    var bottom = tableRect.top + tableRect.height * clamp(range.bottom, 0, 1);
    return normalizeRect({ left: left, top: top, right: right, bottom: bottom });
  }

  function clampSelectionRect(rect, tableRect) {
    rect = normalizeRect(rect);
    tableRect = normalizeRect(tableRect);
    var minWidth = Math.min(44, Math.max(18, tableRect.width));
    var minHeight = Math.min(44, Math.max(18, tableRect.height));
    var left = clamp(rect.left, tableRect.left, tableRect.right);
    var top = clamp(rect.top, tableRect.top, tableRect.bottom);
    var right = clamp(rect.right, tableRect.left, tableRect.right);
    var bottom = clamp(rect.bottom, tableRect.top, tableRect.bottom);

    if (right - left < minWidth) {
      if (rect.left !== left) left = Math.max(tableRect.left, right - minWidth);
      else right = Math.min(tableRect.right, left + minWidth);
    }
    if (bottom - top < minHeight) {
      if (rect.top !== top) top = Math.max(tableRect.top, bottom - minHeight);
      else bottom = Math.min(tableRect.bottom, top + minHeight);
    }
    return normalizeRect({ left: left, top: top, right: right, bottom: bottom });
  }

  function resizeRectForHandle(startRect, tableRect, handle, dx, dy) {
    var next = {
      left: startRect.left,
      top: startRect.top,
      right: startRect.right,
      bottom: startRect.bottom,
    };
    if (handle.indexOf("w") >= 0) next.left += dx;
    if (handle.indexOf("e") >= 0) next.right += dx;
    if (handle.indexOf("n") >= 0) next.top += dy;
    if (handle.indexOf("s") >= 0) next.bottom += dy;
    return clampSelectionRect(next, tableRect);
  }

  function updateActiveSelection(doc, rect, tableRect) {
    if (!activeMatch) return;
    activeSelectionRect = normalizeRect(rect);
    activeSelectionRange = rangeFromRect(activeSelectionRect, tableRect || rectFromElement(activeMatch.element));
    activeSelectionAdjusted = true;
    setBox(ensureUI(doc).snapBox, activeSelectionRect);
    buildPanel(doc, activeMatch);
    placePanel(doc, activeSelectionRect);
  }

  function shouldApplyColumnFilter() {
    if (!activeSelectionAdjusted || !activeSelectionRange) return false;
    return activeSelectionRange.left > 0.01 || activeSelectionRange.right < 0.99;
  }

  function refreshActiveSelection(doc) {
    if (!activeMatch || !activeSelectionRange) return;
    var tableRect = rectFromElement(activeMatch.element);
    if (!tableRect || !tableRect.width || !tableRect.height) return;
    activeSelectionRect = rectFromRange(tableRect, activeSelectionRange);
    setBox(ensureUI(doc).snapBox, activeSelectionRect);
    buildPanel(doc, activeMatch);
    placePanel(doc, activeSelectionRect);
  }

  function buildPanel(doc, match) {
    var current = ensureUI(doc);
    var panel = current.panel;
    while (panel.firstChild) panel.removeChild(panel.firstChild);

    var summary = getTableSummary(match.element);
    var selectedColumns = shouldApplyColumnFilter()
      ? getSelectedColumnIndices(match.element, activeSelectionRect || match.completedRect)
      : null;
    var title = doc.createElement("div");
    title.className = "panel-title";

    var dot = doc.createElement("span");
    dot.className = "dot";

    var name = doc.createElement("span");
    name.className = "name";
    name.textContent = summary.title;

    var meta = doc.createElement("span");
    meta.className = "meta";
    meta.textContent =
      (selectedColumns && selectedColumns.length) || summary.rows
        ? ((selectedColumns && selectedColumns.length) || summary.headers) +
          " 列 / " +
          summary.rows +
          " 行"
        : "已框选";

    title.appendChild(dot);
    title.appendChild(name);
    title.appendChild(meta);
    panel.appendChild(title);

    var actions = doc.createElement("div");
    actions.className = "actions";

    function addButton(label, fmt, primary, disabled) {
      var btn = doc.createElement("button");
      btn.type = "button";
      btn.className = primary ? "btn primary" : "btn";
      btn.textContent = label;
      if (disabled) {
        btn.disabled = true;
        btn.title = "XLSX 库未加载";
      }
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (btn.disabled) return;
        var ok = exportSelected(match.element, fmt);
        if (ok) {
          var toastRect = activeSelectionRect || match.completedRect;
          showToast(doc, "已发送导出", toastRect.left, toastRect.top);
          clearDismissTimer();
          dismissTimer = setTimeout(clearUI, 360);
        } else {
          var errorRect = activeSelectionRect || match.completedRect;
          showToast(doc, "未覆盖可导出列", errorRect.left, errorRect.top);
        }
      });
      actions.appendChild(btn);
    }

    var xlsxReady = isXlsxReady();
    addButton("Excel", "excel", true, !xlsxReady);
    addButton("分页", "excel_all_pages", false, !xlsxReady);
    addButton("CSV", "csv", false, false);
    addButton("JSON", "json", false, false);

    panel.appendChild(actions);
  }

  function placePanel(doc, rect) {
    var view = doc.defaultView || window;
    var panel = ui.panel;
    panel.style.visibility = "hidden";
    panel.style.display = "block";

    var panelRect = panel.getBoundingClientRect();
    var width = panelRect.width || 280;
    var height = panelRect.height || 82;
    var left = clamp(rect.left, 12, view.innerWidth - width - 12);
    var top = rect.top - height - 10;
    if (top < 12) top = Math.min(rect.bottom + 10, view.innerHeight - height - 12);
    top = clamp(top, 12, view.innerHeight - height - 12);

    panel.style.left = left + "px";
    panel.style.top = top + "px";
    panel.style.visibility = "visible";
  }

  function showMatch(doc, match) {
    var current = ensureUI(doc);
    activeMatch = match;
    activeSelectionRect = normalizeRect(match.completedRect);
    activeSelectionRange = rangeFromRect(activeSelectionRect, match.completedRect);
    activeSelectionAdjusted = false;
    hideBox(current.rawBox);
    setBox(current.snapBox, activeSelectionRect);
    buildPanel(doc, match);
    placePanel(doc, activeSelectionRect);
  }

  function restoreDragStyles(doc) {
    if (!drag) return;
    try {
      doc.documentElement.style.cursor = drag.prevCursor || "";
      doc.body.style.userSelect = drag.prevUserSelect || "";
    } catch (_) {}
  }

  function restoreResizeStyles(doc) {
    if (!resizeState) return;
    try {
      doc.documentElement.style.cursor = resizeState.prevCursor || "";
      if (doc.body) doc.body.style.userSelect = resizeState.prevUserSelect || "";
    } catch (_) {}
  }

  function cursorForHandle(handle) {
    return "ew-resize";
  }

  function startResize(e, handle, doc) {
    if (!activeMatch || !activeSelectionRect || !e || e.button !== 0) return;
    var tableRect = rectFromElement(activeMatch.element);
    if (!tableRect) return;
    resizeState = {
      handle: handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect: normalizeRect(activeSelectionRect),
      tableRect: tableRect,
      prevCursor: doc.documentElement.style.cursor || "",
      prevUserSelect: doc.body ? doc.body.style.userSelect || "" : "",
    };
    try {
      doc.documentElement.style.cursor = cursorForHandle(handle);
      if (doc.body) doc.body.style.userSelect = "none";
      e.preventDefault();
      e.stopPropagation();
    } catch (_) {}
  }

  function install(doc) {
    var d = doc || document;
    if (!d || install._installed) return;
    install._installed = true;

    function onMouseDown(e) {
      if (e && e.button === 0) {
        if (
          activeMatch &&
          !isExportAreaEvent(e) &&
          !isPointInsideActiveTable(e)
        ) {
          clearUI();
        }
        return;
      }
      if (!e || e.button !== 2) return;
      if (isEditableTarget(e.target)) return;
      clearUI();
      drag = {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        active: false,
        match: null,
        prevCursor: d.documentElement.style.cursor || "",
        prevUserSelect: d.body ? d.body.style.userSelect || "" : "",
      };
    }

    function onMouseMove(e) {
      if (resizeState) {
        var nextRect = resizeRectForHandle(
          resizeState.startRect,
          resizeState.tableRect,
          resizeState.handle,
          e.clientX - resizeState.startX,
          e.clientY - resizeState.startY
        );
        updateActiveSelection(d, nextRect, resizeState.tableRect);
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch (_) {}
        return;
      }
      if (!drag) return;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      var distance = Math.sqrt(dx * dx + dy * dy);
      if (!drag.active && distance < DRAG_THRESHOLD) return;

      drag.active = true;
      suppressContextMenuUntil = Date.now() + CONTEXT_MENU_SUPPRESS_MS;
      try {
        d.documentElement.style.cursor = "crosshair";
        if (d.body) d.body.style.userSelect = "none";
      } catch (_) {}

      var current = ensureUI(d);
      var rawRect = rectFromPoints(drag.startX, drag.startY, e.clientX, e.clientY);
      setBox(current.rawBox, rawRect);
      var match = findBestTableForRect(d, rawRect);
      drag.match = match;
      if (match) setBox(current.snapBox, match.completedRect);
      else hideBox(current.snapBox);

      try {
        e.preventDefault();
        e.stopPropagation();
      } catch (_) {}
    }

    function onMouseUp(e) {
      if (resizeState && e.button === 0) {
        restoreResizeStyles(d);
        resizeState = null;
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch (_) {}
        return;
      }
      if (!drag || e.button !== 2) return;
      var wasActive = drag.active;
      var match = drag.match;
      restoreDragStyles(d);
      drag = null;

      if (!wasActive) return;
      suppressContextMenuUntil = Date.now() + CONTEXT_MENU_SUPPRESS_MS;
      try {
        e.preventDefault();
        e.stopPropagation();
      } catch (_) {}

      if (match && match.element) {
        showMatch(d, match);
      } else {
        clearUI();
        showToast(d, "未识别到表格", e.clientX, e.clientY);
      }
    }

    function onContextMenu(e) {
      if (Date.now() < suppressContextMenuUntil) {
        try {
          e.preventDefault();
          e.stopPropagation();
        } catch (_) {}
      }
    }

    function onKeyDown(e) {
      if (e && e.key === "Escape") {
        restoreDragStyles(d);
        drag = null;
        clearUI();
      }
    }

    d.addEventListener("mousedown", onMouseDown, true);
    d.addEventListener("mousemove", onMouseMove, true);
    d.addEventListener("mouseup", onMouseUp, true);
    d.addEventListener("contextmenu", onContextMenu, true);
    d.addEventListener("keydown", onKeyDown, true);

    try {
      (d.defaultView || window).addEventListener(
        "scroll",
        function () {
          refreshActiveSelection(d);
        },
        true
      );
      (d.defaultView || window).addEventListener(
        "resize",
        function () {
          refreshActiveSelection(d);
        },
        true
      );
    } catch (_) {}
  }

  return {
    install: install,
    findBestTableForRect: findBestTableForRect,
    getSelectedColumnIndices: getSelectedColumnIndices,
    isEditableTarget: isEditableTarget,
    normalizeRect: normalizeRect,
    rectFromPoints: rectFromPoints,
  };
});
