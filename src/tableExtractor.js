/* eslint-disable */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TableExtractor = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  function isDebugEnabled() {
    try {
      return !!(typeof self !== "undefined" && self.__FORM_EXPORTER_DEBUG__);
    } catch (_) {}
    return false;
  }

  function dbg() {
    if (!isDebugEnabled()) return;
    try {
      console.log.apply(console, arguments);
    } catch (_) {}
  }

  function normalizeText(t) {
    return String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  }

  function normalizeExportText(t) {
    return String(t == null ? "" : t)
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t\f\v]+/g, " ")
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/\n[ \t\n]*\n/g, "\n")
      .replace(/[ \t]*->[ \t]*/g, " -> ")
      .replace(/[ \t]*<-[ \t]*/g, " <- ")
      .replace(/[ \t]*<->[ \t]*/g, " <-> ")
      .trim();
  }

  function firstMatch(root, selectors) {
    if (!root || !root.querySelector || !selectors) return null;
    for (var i = 0; i < selectors.length; i++) {
      try {
        var found = root.querySelector(selectors[i]);
        if (found) return found;
      } catch (_) {}
    }
    return null;
  }

  function allMatches(root, selectors) {
    var out = [];
    var seen = [];
    if (!root || !root.querySelectorAll || !selectors) return out;
    selectors.forEach(function (selector) {
      try {
        Array.prototype.slice.call(root.querySelectorAll(selector)).forEach(function (el) {
          if (seen.indexOf(el) >= 0) return;
          seen.push(el);
          out.push(el);
        });
      } catch (_) {}
    });
    return out;
  }

  function hasClass(el, className) {
    try {
      return !!(el && el.classList && el.classList.contains(className));
    } catch (_) {}
    return false;
  }

  function hasAnyClass(el, classNames) {
    if (!el || !classNames) return false;
    for (var i = 0; i < classNames.length; i++) {
      if (hasClass(el, classNames[i])) return true;
    }
    return false;
  }

  function safeAttr(el, name) {
    try {
      return (el && el.getAttribute && el.getAttribute(name)) || "";
    } catch (_) {}
    return "";
  }

  function safeTagName(el) {
    return String((el && el.tagName) || "").toLowerCase();
  }

  function isBlockLikeElement(el) {
    var tag = safeTagName(el);
    return (
      tag === "div" ||
      tag === "p" ||
      tag === "section" ||
      tag === "article" ||
      tag === "header" ||
      tag === "footer" ||
      tag === "main" ||
      tag === "aside" ||
      tag === "ul" ||
      tag === "ol" ||
      tag === "li" ||
      tag === "tr" ||
      tag === "table"
    );
  }

  function elementTextForDecision(el) {
    return normalizeText((el && el.textContent) || "");
  }

  function looksLikeDisclosureText(text) {
    var s = normalizeText(text).toLowerCase();
    if (!s) return false;
    s = s.replace(/^【|】$/g, "").replace(/^\[|\]$/g, "").trim();
    if (/^(?:\.{3}|…)\s*(?:展开|更多|详情|查看更多|show more|more|details|detail|expand)$/i.test(s)) return true;
    if (/^(查看)?更多(?:\(\d+\))?$/.test(s)) return true;
    if (/^查看更多(?:\(\d+\))?$/.test(s)) return true;
    if (/^(详情|展开|收起|展开详情|查看详情|显示更多|隐藏|show more|more|details|detail|expand|collapse)$/i.test(s)) {
      return true;
    }
    return false;
  }

  function isInteractiveDisclosure(el) {
    if (!el || !el.getAttribute) return false;
    var tag = safeTagName(el);
    var role = safeAttr(el, "role").toLowerCase();
    var cls = safeClassName(el).toLowerCase();
    var text = elementTextForDecision(el);
    var isControl =
      tag === "button" ||
      role === "button" ||
      role === "switch" ||
      role === "tab" ||
      cls.indexOf("button") >= 0 ||
      cls.indexOf("btn") >= 0 ||
      cls.indexOf("toggle") >= 0 ||
      cls.indexOf("expand") >= 0 ||
      cls.indexOf("collapse") >= 0 ||
      cls.indexOf("more") >= 0 ||
      safeAttr(el, "aria-expanded") !== "";
    return isControl && looksLikeDisclosureText(text);
  }

  function sanitizeTextNodeForExport(text) {
    var s = String(text == null ? "" : text);
    if (!s) return "";
    if (/^\s+$/.test(s)) return " ";
    if (looksLikeDisclosureText(s)) return "";
    return s
      .replace(/(?:【|\[)?(?:\.{3}|…)\s*(?:展开|更多|详情|查看更多|show more|more|details|detail|expand)(?:】|\])?/gi, "")
      .replace(/[ \t]{2,}/g, " ");
  }

  function isHiddenFromExport(el) {
    if (!el || !el.getAttribute) return false;
    var tag = safeTagName(el);
    if (tag === "script" || tag === "style" || tag === "template" || tag === "noscript") {
      return true;
    }
    if (safeAttr(el, "hidden") !== "") return true;
    if (safeAttr(el, "aria-hidden") === "true") return true;
    if (tag === "input" && String(safeAttr(el, "type")).toLowerCase() === "hidden") return true;
    var style = String(safeAttr(el, "style") || "").toLowerCase();
    if (/(^|;)\s*display\s*:\s*none\b/.test(style)) return true;
    if (/(^|;)\s*visibility\s*:\s*hidden\b/.test(style)) return true;
    if (/(^|;)\s*opacity\s*:\s*0\b/.test(style)) return true;
    var cls = safeClassName(el).toLowerCase();
    if (/(^|\s)(hidden|sr-only|visually-hidden)(\s|$)/.test(cls)) return true;
    if (isInteractiveDisclosure(el)) return true;
    return false;
  }

  function markerText(el) {
    if (!el) return "";
    return (
      safeClassName(el) +
      " " +
      safeAttr(el, "aria-label") +
      " " +
      safeAttr(el, "title") +
      " " +
      safeAttr(el, "data-role") +
      " " +
      safeAttr(el, "data-type") +
      " " +
      safeAttr(el, "data-direction") +
      " " +
      safeAttr(el, "direction")
    ).toLowerCase();
  }

  function connectorDirectionFromText(text) {
    var marker = String(text || "").toLowerCase();
    if (/(both|bidirectional|double|two-way|twoway|双向|左右|双箭头)/.test(marker)) return "both";
    if (/(left|reverse|backward|prev|previous|start|向左|左箭头|反向)/.test(marker)) return "left";
    if (/(right|forward|next|end|向右|右箭头|正向)/.test(marker)) return "right";
    return "";
  }

  function svgConnectorDirection(el) {
    if (!el || safeTagName(el) !== "svg") return "";
    try {
      if (safeAttr(el, "marker-start") || (el.querySelector && el.querySelector("[marker-start]"))) return "left";
      if (safeAttr(el, "marker-end") || (el.querySelector && el.querySelector("[marker-end]"))) return "right";
      var line = el.querySelector && el.querySelector("line");
      if (line) {
        var x1 = parseFloat(safeAttr(line, "x1"));
        var x2 = parseFloat(safeAttr(line, "x2"));
        if (isFinite(x1) && isFinite(x2) && x1 !== x2) return x2 < x1 ? "left" : "right";
      }
      var poly = el.querySelector && el.querySelector("polyline, polygon");
      var points = poly && safeAttr(poly, "points");
      if (points) {
        var nums = points.match(/-?\d+(?:\.\d+)?/g) || [];
        if (nums.length >= 4) {
          var firstX = parseFloat(nums[0]);
          var lastX = parseFloat(nums[nums.length - 2]);
          if (isFinite(firstX) && isFinite(lastX) && firstX !== lastX) return lastX < firstX ? "left" : "right";
        }
      }
    } catch (_) {}
    return "";
  }

  function connectorToken(el) {
    if (!el) return "";
    var tag = safeTagName(el);
    var marker = markerText(el);
    var isConnector = /(arrow|line|edge|connector|connect|relation|path|flow|link-line|linkline|箭头|连线|连接线|关系线)/.test(marker);
    if (isConnector && !elementTextForDecision(el)) {
      var dir = connectorDirectionFromText(marker) || svgConnectorDirection(el) || "right";
      if (dir === "left") return " <- ";
      if (dir === "both") return " <-> ";
      return " -> ";
    }
    if (tag === "svg") {
      try {
        if (el.querySelector && el.querySelector("line, polyline, marker")) {
          var svgDir = connectorDirectionFromText(marker) || svgConnectorDirection(el) || "right";
          if (svgDir === "left") return " <- ";
          if (svgDir === "both") return " <-> ";
          return " -> ";
        }
      } catch (_) {}
    }
    return "";
  }

  function fullTextAttribute(el) {
    if (!el || !el.getAttribute) return "";
    var attrs = [
      "data-full-text",
      "data-original-title",
      "data-title",
      "data-content",
      "title",
      "aria-label"
    ];
    for (var i = 0; i < attrs.length; i++) {
      var value = normalizeText(safeAttr(el, attrs[i]));
      if (value && !looksLikeDisclosureText(value)) return value;
    }
    return "";
  }

  function shouldUseFullTextAttribute(el, visibleText, fullText) {
    if (!fullText) return false;
    if (!visibleText) return true;
    if (fullText === visibleText) return false;
    if (visibleText.indexOf("...") >= 0 || visibleText.indexOf("…") >= 0) return true;
    if (fullText.indexOf(visibleText) >= 0 && fullText.length > visibleText.length + 4) return true;
    return false;
  }

  function extractCellText(cell) {
    var tokens = [];

    function push(token) {
      if (token == null) return;
      var s = String(token);
      if (!s) return;
      tokens.push(s);
    }

    function pushBoundary() {
      if (tokens.length && tokens[tokens.length - 1] !== "\n") push("\n");
    }

    function visit(node) {
      if (!node) return;
      if (node.nodeType === 3) {
        push(sanitizeTextNodeForExport(node.nodeValue || ""));
        return;
      }
      if (node.nodeType !== 1) return;
      var connector = connectorToken(node);
      if (connector) {
        push(connector);
        return;
      }
      if (isHiddenFromExport(node)) return;

      var tag = safeTagName(node);
      if (tag === "br") {
        pushBoundary();
        return;
      }

      var directText = elementTextForDecision(node);
      var fullText = fullTextAttribute(node);
      if (shouldUseFullTextAttribute(node, directText, fullText)) {
        push(fullText);
        return;
      }

      var isBlock = isBlockLikeElement(node);
      if (isBlock) pushBoundary();
      Array.prototype.forEach.call(node.childNodes || [], visit);
      if (isBlock) pushBoundary();
    }

    visit(cell);
    return normalizeExportText(tokens.join(""));
  }

  function isInsideClass(el, classNames, stopAt) {
    var node = el;
    while (node && node !== stopAt) {
      if (hasAnyClass(node, classNames)) return true;
      node = node.parentElement;
    }
    return false;
  }

  function firstNotInside(root, selectors, excludedClasses) {
    var matches = allMatches(root, selectors);
    for (var i = 0; i < matches.length; i++) {
      if (!isInsideClass(matches[i].parentElement, excludedClasses, root)) return matches[i];
    }
    return matches[0] || null;
  }

  function splitPath(path) {
    return String(path || "")
      .split(".")
      .map(function (p) {
        return normalizeText(p);
      })
      .filter(Boolean);
  }

  function getByPath(obj, path) {
    var parts = Array.isArray(path) ? path : splitPath(path);
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function getByPathCalling(obj, path) {
    var parts = Array.isArray(path) ? path : splitPath(path);
    var cur = obj;
    var ctx = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      var next = cur[parts[i]];
      if (typeof next === "function") {
        try {
          next = next.call(cur);
        } catch (_) {
          try {
            next = next();
          } catch (__) {
            next = undefined;
          }
        }
      }
      ctx = cur;
      cur = next;
    }
    return cur;
  }

  function valueFromRecord(record, path) {
    var v = getByPath(record, path);
    if (v == null) return "";
    if (typeof v === "object") {
      try {
        if (v.text != null) return v.text;
        if (v.label != null) return v.label;
        if (v.value != null) return v.value;
      } catch (_) {}
      try {
        return JSON.stringify(v);
      } catch (_) {
        return String(v);
      }
    }
    return v;
  }

  function normalizeColumn(col, idx) {
    if (!col || typeof col !== "object") {
      return {
        title: col == null ? "列" + (idx + 1) : String(col),
        field: String(idx),
        visible: true
      };
    }
    var definition = col;
    if (typeof col.getDefinition === "function") {
      try {
        definition = col.getDefinition() || col;
      } catch (_) {}
    }
    var titleFromMethod = "";
    try {
      if (typeof col.getTitle === "function") titleFromMethod = col.getTitle();
    } catch (_) {}
    var fieldFromMethod = "";
    try {
      if (typeof col.getField === "function") fieldFromMethod = col.getField();
    } catch (_) {}
    var title =
      titleFromMethod ||
      (definition.title != null
        ? definition.title
        : definition.label != null
          ? definition.label
          : definition.headerName != null
            ? definition.headerName
            : definition.name != null
              ? definition.name
              : definition.caption != null
                ? definition.caption
                : definition.text != null
                  ? definition.text
                  : definition.field || definition.dataIndex || definition.key || definition.dataField || definition.id || "列" + (idx + 1));
    var field =
      fieldFromMethod ||
      definition.dataIndex ||
      definition.field ||
      definition.key ||
      definition.dataField ||
      definition.name ||
      definition.id ||
      String(idx);
    return {
      title: normalizeText(title),
      field: field,
      visible:
        definition.visible !== false &&
        definition.hidden !== true &&
        definition.hide !== true &&
        definition.show !== false &&
        definition.isVisible !== false,
      raw: definition
    };
  }

  function arrayFromMaybe(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value.toArray === "function") {
      try {
        var arr = value.toArray();
        if (Array.isArray(arr)) return arr;
      } catch (_) {}
    }
    if (typeof value === "object") {
      var keys = ["items", "data", "rows", "records", "fullData", "visibleData", "tableData", "sourceData", "currentViewData"];
      for (var i = 0; i < keys.length; i++) {
        var v = value[keys[i]];
        if (Array.isArray(v)) return v;
      }
      if (Array.isArray(value.result)) return value.result;
      if (Array.isArray(value.value)) return value.value;
    }
    return [];
  }

  function normalizeRecordRows(records, columns) {
    if (!records || !records.length) return [];
    var cols = columns || [];
    if (!cols.length && records[0] && typeof records[0] === "object" && !Array.isArray(records[0])) {
      cols = Object.keys(records[0]).map(function (key, idx) {
        return normalizeColumn({ title: key, field: key }, idx);
      });
    }
    return records.map(function (record) {
      if (Array.isArray(record)) return record.map(inferType);
      return cols.map(function (col) {
        return inferType(valueFromRecord(record, col.field));
      });
    });
  }

  function normalizeDeepTable(table, fallback) {
    if (!table) return null;
    var columns = arrayFromMaybe(table.columns || []).map(normalizeColumn);
    if ((!columns || !columns.length) && table.headers && table.headers.length) {
      columns = table.headers.map(function (h, idx) {
        return normalizeColumn({ title: h, field: String(idx) }, idx);
      });
    }
    var includeHidden = table.includeHidden === true;
    var visibleColumns = includeHidden
      ? columns
      : columns.filter(function (col) {
          return col.visible !== false;
        });
    var records = arrayFromMaybe(table.records || table.data || table.rows || []);
    var rows = Array.isArray(records) && records.length && Array.isArray(records[0])
      ? records.map(function (row) {
          return row.map(inferType);
        })
      : normalizeRecordRows(records, visibleColumns);
    return {
      id: table.id || (fallback && fallback.id) || "deep_" + Math.floor(Math.random() * 1e6),
      title: table.title || table.id || (fallback && fallback.title) || "深度表格",
      sourceType: table.sourceType || (fallback && fallback.sourceType) || "framework-api-table",
      framework: table.framework || (fallback && fallback.framework) || "framework-api",
      headers: visibleColumns.map(function (col) { return col.title; }),
      rows: rows,
      deepExtracted: true,
      dataCompleteness: table.dataCompleteness || "api",
      hiddenColumns: columns
        .filter(function (col) { return col.visible === false; })
        .map(function (col) { return col.title; }),
      renderedRowCount: fallback && fallback.rows ? fallback.rows.length : undefined
    };
  }

  function inferType(val) {
    var s = normalizeExportText(val);
    if (s === "") return "";
    // Only convert to Number when the round-trip is lossless. This preserves
    // leading zeros ("007", "01" — IDs / zip codes / order numbers) and very
    // large integers that would lose precision through Number().
    if (/^\d+$/.test(s)) {
      var n = Number(s);
      if (s === String(n)) return n;
      return s;
    }
    if (/^\d+\.\d+$/.test(s)) {
      var nf = Number(s);
      if (s === String(nf)) return nf;
      return s;
    }
    var d = new Date(s);
    if (!isNaN(d.getTime()) && /\d{4}/.test(s)) return s; // keep as date string
    if (s.toLowerCase() === "true" || s.toLowerCase() === "false")
      return s.toLowerCase() === "true";
    return s;
  }

  // ===== 非数据列过滤（selection/expand 等控件列）：通用兜底 =====
  function safeClassName(el) {
    try {
      return String((el && el.className) || "");
    } catch (_) {}
    return "";
  }

  function hasSelectionControl(el) {
    if (!el || !el.querySelector) return false;
    return !!el.querySelector(
      'input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"]'
    );
  }

  function hasExpandControl(el) {
    if (!el || !el.querySelector) return false;
    // AntD: button.ant-table-row-expand-icon / span.ant-table-row-expand-icon
    // Element: .el-table__expand-icon
    // Generic: aria-label includes expand/展开
    return !!el.querySelector(
      '.ant-table-row-expand-icon, .ant-table-row-expand-icon-cell, .el-table__expand-icon, [aria-label*="Expand"], [aria-label*="expand"], [aria-label*="展开"]'
    );
  }

  function isSelectionColumnHeaderCell(el) {
    if (!el) return false;
    var cn = safeClassName(el).toLowerCase();
    // 常见选择列 class：AntD/Element/Vuetify 等
    if (cn.indexOf("selection") >= 0) return true;
    // 展开列：AntD/Element 常见 class
    if (cn.indexOf("expand") >= 0) {
      // 精确匹配一些常见 expand 列 class
      if (
        cn.indexOf("row-expand-icon") >= 0 ||
        cn.indexOf("expand-icon") >= 0 ||
        cn.indexOf("expand-column") >= 0 ||
        cn.indexOf("el-table__expand-column") >= 0
      )
        return true;
    }
    if (cn.indexOf("checkbox") >= 0 || cn.indexOf("radio") >= 0) return true;
    // header 内有全选 checkbox / radio
    if (hasSelectionControl(el)) return true;
    // header 内有展开控件（通常无业务含义）
    if (hasExpandControl(el)) return true;
    try {
      var aria = (el.getAttribute && el.getAttribute("aria-label")) || "";
      var title = (el.getAttribute && el.getAttribute("title")) || "";
      var t = (aria + " " + title).toLowerCase();
      if (t.indexOf("select") >= 0 || t.indexOf("选择") >= 0) return true;
      if (t.indexOf("expand") >= 0 || t.indexOf("展开") >= 0) return true;
    } catch (_) {}
    return false;
  }

  function isSelectionColumnBodyCell(el) {
    if (!el) return false;
    var cn = safeClassName(el).toLowerCase();
    if (cn.indexOf("selection") >= 0) return true;
    if (cn.indexOf("expand") >= 0) {
      if (
        cn.indexOf("row-expand-icon") >= 0 ||
        cn.indexOf("expand-icon") >= 0 ||
        cn.indexOf("expand-column") >= 0 ||
        cn.indexOf("el-table__expand-column") >= 0
      )
        return true;
    }
    if (cn.indexOf("checkbox") >= 0 || cn.indexOf("radio") >= 0) return true;
    if (hasSelectionControl(el)) {
      var text = normalizeText(el.textContent || "");
      if (text === "" || text === "✓") return true;
    }
    if (hasExpandControl(el)) {
      var text2 = normalizeText(el.textContent || "");
      if (text2 === "" || text2 === "+" || text2 === "-" || text2 === "▸" || text2 === "▾")
        return true;
    }
    return false;
  }

  function buildSelectionIndexSetFromHeaders(headerCells) {
    var drop = new Set();
    if (!headerCells || !headerCells.length) return drop;
    for (var i = 0; i < headerCells.length; i++) {
      if (isSelectionColumnHeaderCell(headerCells[i])) drop.add(i);
    }
    return drop;
  }

  function maybeDetectSelectionByRows(dropSet, rowCellMatrix, maxProbeRows) {
    if (!rowCellMatrix || !rowCellMatrix.length) return dropSet || new Set();
    var probeN = Math.min(maxProbeRows || 5, rowCellMatrix.length);
    var colCount = 0;
    for (var r = 0; r < probeN; r++) {
      colCount = Math.max(colCount, (rowCellMatrix[r] || []).length);
    }
    var drop = dropSet || new Set();
    for (var c = 0; c < colCount; c++) {
      if (drop.has(c)) continue;
      var allSelection = true;
      for (var rr = 0; rr < probeN; rr++) {
        var cellEl = rowCellMatrix[rr] && rowCellMatrix[rr][c];
        if (!cellEl || !isSelectionColumnBodyCell(cellEl)) {
          allSelection = false;
          break;
        }
      }
      if (allSelection) drop.add(c);
    }
    return drop;
  }

  function filterByDropIndices(headers, rows, dropSet) {
    if (!dropSet || dropSet.size === 0) return { headers: headers, rows: rows };
    var newHeaders = [];
    for (var i = 0; i < (headers || []).length; i++) {
      if (!dropSet.has(i)) newHeaders.push(headers[i]);
    }
    var newRows = [];
    (rows || []).forEach(function (row) {
      var r = Array.isArray(row) ? row : [];
      var nr = [];
      for (var j = 0; j < r.length; j++) {
        if (!dropSet.has(j)) nr.push(r[j]);
      }
      if (nr.length) newRows.push(nr);
    });
    return { headers: newHeaders, rows: newRows };
  }

  function getSpanCount(el, attr) {
    var value = 1;
    try {
      value = parseInt(el && el.getAttribute && el.getAttribute(attr), 10);
    } catch (_) {}
    if (!isFinite(value) || value < 1) return 1;
    return Math.min(value, 1000);
  }

  function getTableCellText(cell) {
    return extractCellText(cell);
  }

  function expandColspanCells(cellEls, textFn) {
    var expanded = [];
    var cells = cellEls || [];
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var value = inferType((textFn || getTableCellText)(cell));
      var span = getSpanCount(cell, "colspan");
      for (var c = 0; c < span; c++) {
        expanded.push(c === 0 ? value : "");
      }
    }
    return expanded;
  }

  function expandTableRows(rowEls, options) {
    var opts = options || {};
    var rows = [];
    var rawCellMatrix = [];
    var carry = [];
    Array.prototype.forEach.call(rowEls || [], function (tr, ridx) {
      if (opts.skipRow && opts.skipRow(tr, ridx)) return;
      var sourceCells = Array.prototype.slice.call(
        (tr && tr.querySelectorAll && tr.querySelectorAll(opts.cellSelector || "td,th")) || []
      );
      if (rawCellMatrix.length < 5) rawCellMatrix.push(sourceCells);

      var out = [];
      var col = 0;

      function consumeCarry() {
        while (carry[col] && carry[col].remaining > 0) {
          out[col] = "";
          carry[col].remaining -= 1;
          if (carry[col].remaining <= 0) carry[col] = null;
          col++;
        }
      }

      sourceCells.forEach(function (cell) {
        consumeCarry();
        var colspan = getSpanCount(cell, "colspan");
        var rowspan = getSpanCount(cell, "rowspan");
        var expanded = expandColspanCells([cell], opts.textFn);
        for (var c = 0; c < colspan; c++) {
          out[col + c] = expanded[c] == null ? "" : expanded[c];
          if (rowspan > 1) {
            carry[col + c] = { remaining: rowspan - 1 };
          }
        }
        col += colspan;
      });
      consumeCarry();

      if (opts.expectedLength) {
        if (out.length > opts.expectedLength) out = out.slice(0, opts.expectedLength);
        while (out.length < opts.expectedLength) out.push("");
      }
      if (out.length) rows.push(out);
    });
    return { rows: rows, rawCellMatrix: rawCellMatrix };
  }

  var KNOWN_UI_TABLE_CLASSES = [
    "ant-table",
    "el-table",
    "n-data-table",
    "arco-table",
    "semi-table",
    "t-table",
    "vxe-table",
    "layui-table-view",
    "p-datatable",
    "q-table__container",
    "dx-datagrid",
    "k-grid",
    "e-grid",
    "handsontable",
    "tabulator",
    "slickgrid-container"
  ];

  var FRAMEWORK_TABLE_ADAPTERS = [
    {
      selector: ".n-data-table",
      framework: "naive-ui",
      sourceType: "naive-ui-table",
      headerRoot: [".n-data-table-thead", ".n-data-table-base-table-header"],
      bodyRoot: [".n-data-table-tbody", ".n-data-table-base-table-body"],
      fixedClasses: ["n-data-table-base-table-fixed-left", "n-data-table-base-table-fixed-right"],
      headerCell: ["th", ".n-data-table-th"],
      row: ["tr", ".n-data-table-tr"],
      cell: ["td", ".n-data-table-td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__naiveDataTable"],
      globalNames: ["__NAIVE_DATA_TABLE__", "__FORM_EXPORTER_NAIVE_TABLE__"],
      dataPaths: ["data", "dataSource", "paginatedData", "mergedData"],
      columnPaths: ["columns", "mergedColumns"]
    },
    {
      selector: ".arco-table",
      framework: "arco-design",
      sourceType: "arco-table",
      headerRoot: [".arco-table-header", ".arco-table-container"],
      bodyRoot: [".arco-table-body", ".arco-table-container"],
      fixedClasses: ["arco-table-col-fixed-left", "arco-table-col-fixed-right", "arco-table-fixed-left", "arco-table-fixed-right"],
      headerCell: ["th", ".arco-table-th"],
      row: ["tbody tr", ".arco-table-tr"],
      cell: ["td", ".arco-table-td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__arcoTable"],
      globalNames: ["__ARCO_TABLE__", "__FORM_EXPORTER_ARCO_TABLE__"],
      dataPaths: ["data", "dataSource", "flattenData", "tableData"],
      columnPaths: ["columns", "flattenColumns"]
    },
    {
      selector: ".semi-table",
      framework: "semi-ui",
      sourceType: "semi-table",
      headerRoot: [".semi-table-header", ".semi-table-container"],
      bodyRoot: [".semi-table-body", ".semi-table-container"],
      fixedClasses: ["semi-table-fixed-left", "semi-table-fixed-right", "semi-table-cell-fixed-left", "semi-table-cell-fixed-right"],
      headerCell: ["th", ".semi-table-row-head"],
      row: ["tbody tr", ".semi-table-row"],
      cell: ["td", ".semi-table-row-cell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__semiTable"],
      globalNames: ["__SEMI_TABLE__", "__FORM_EXPORTER_SEMI_TABLE__"],
      dataPaths: ["dataSource", "data", "flattenData"],
      columnPaths: ["columns", "flattenColumns"]
    },
    {
      selector: ".t-table",
      framework: "tdesign",
      sourceType: "tdesign-table",
      headerRoot: [".t-table__header", ".t-table"],
      bodyRoot: [".t-table__body", ".t-table"],
      fixedClasses: ["t-table__cell--fixed-left", "t-table__cell--fixed-right", "t-table__fixed-left", "t-table__fixed-right"],
      headerCell: ["th", ".t-table__th-cell"],
      row: ["tbody tr", ".t-table__row"],
      cell: ["td", ".t-table__td-cell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__tdesignTable"],
      globalNames: ["__TDESIGN_TABLE__", "__FORM_EXPORTER_TDESIGN_TABLE__"],
      dataPaths: ["data", "dataSource", "tableData"],
      columnPaths: ["columns", "leafColumns"]
    },
    {
      selector: ".vxe-table",
      framework: "vxe-table",
      sourceType: "vxe-table",
      headerRoot: [".vxe-table--header-wrapper", ".vxe-table--header"],
      bodyRoot: [".vxe-table--body-wrapper", ".vxe-table--body"],
      fixedClasses: ["fixed-left--wrapper", "fixed-right--wrapper", "col--fixed"],
      headerCell: ["th", ".vxe-header--column"],
      row: ["tbody tr", ".vxe-body--row"],
      cell: ["td", ".vxe-body--column"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__vxeTable"],
      globalNames: ["$table", "__VXE_TABLE__", "__FORM_EXPORTER_VXE_TABLE__"],
      dataMethodPaths: ["getTableData", "getData", "getFullData"],
      columnMethodPaths: ["getColumns", "getTableColumn"],
      dataPaths: ["tableFullData", "afterFullData", "fullData"],
      columnPaths: ["visibleColumn", "tableColumn", "columns"]
    },
    {
      selector: ".layui-table-view",
      framework: "layui-table",
      sourceType: "layui-table",
      headerRoot: [".layui-table-header"],
      bodyRoot: [".layui-table-body"],
      fixedClasses: ["layui-table-fixed", "layui-table-fixed-l", "layui-table-fixed-r"],
      headerCell: ["th"],
      row: ["tbody tr"],
      cell: ["td"],
      cellContent: [".layui-table-cell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__layuiTable"],
      globalNames: ["__LAYUI_TABLE__", "__FORM_EXPORTER_LAYUI_TABLE__"],
      dataPaths: ["data", "cache", "table.cache"],
      columnPaths: ["cols", "columns"]
    },
    {
      selector: ".p-datatable",
      framework: "prime-datatable",
      sourceType: "prime-datatable",
      headerRoot: [".p-datatable-thead", ".p-datatable-wrapper"],
      bodyRoot: [".p-datatable-tbody", ".p-datatable-wrapper"],
      fixedClasses: ["p-frozen-column", "p-datatable-frozen-view"],
      headerCell: ["th"],
      row: ["tr"],
      cell: ["td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__primeDataTable"],
      globalNames: ["__PRIME_DATATABLE__", "__FORM_EXPORTER_PRIME_TABLE__"],
      dataPaths: ["value", "props.value", "data", "filteredValue"],
      columnPaths: ["columns", "props.columns"]
    },
    {
      selector: ".q-table__container",
      framework: "quasar-qtable",
      sourceType: "quasar-qtable",
      headerRoot: [".q-table thead", ".q-table__middle"],
      bodyRoot: [".q-table tbody", ".q-table__middle"],
      fixedClasses: ["q-table--col-auto-width"],
      headerCell: ["th"],
      row: ["tr"],
      cell: ["td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__quasarTable"],
      globalNames: ["__QUASAR_TABLE__", "__FORM_EXPORTER_QUASAR_TABLE__"],
      dataPaths: ["rows", "filteredSortedRows", "computedRows", "data"],
      columnPaths: ["columns", "computedCols"]
    },
    {
      selector: ".dx-datagrid",
      framework: "devextreme-datagrid",
      sourceType: "devextreme-datagrid",
      headerRoot: [".dx-datagrid-headers"],
      bodyRoot: [".dx-datagrid-rowsview"],
      fixedClasses: ["dx-datagrid-content-fixed", "dx-command-select", "dx-command-expand"],
      headerCell: [".dx-header-row td", "td"],
      row: [".dx-data-row"],
      cell: ["td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__dxDataGrid"],
      globalNames: ["__DX_DATAGRID__", "__FORM_EXPORTER_DX_DATAGRID__"],
      dataMethodPaths: ["getDataSource.items", "getVisibleRows"],
      columnMethodPaths: ["getVisibleColumns", "getController.columns.getColumns"],
      dataPaths: ["option.dataSource", "dataSource.items", "items"],
      columnPaths: ["columns"]
    },
    {
      selector: ".k-grid",
      framework: "kendo-grid",
      sourceType: "kendo-grid",
      headerRoot: [".k-grid-header", ".k-table-thead"],
      bodyRoot: [".k-grid-content", ".k-table-tbody"],
      fixedClasses: ["k-grid-content-locked", "k-command-cell", "k-hierarchy-cell", "k-checkbox-cell"],
      headerCell: ["th", ".k-table-th"],
      row: ["tbody tr", ".k-table-row"],
      cell: ["td", ".k-table-td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__kendoGrid"],
      globalNames: ["__KENDO_GRID__", "__FORM_EXPORTER_KENDO_GRID__"],
      dataMethodPaths: ["dataSource.data", "dataSource.view"],
      columnPaths: ["columns"]
    },
    {
      selector: ".e-grid",
      framework: "syncfusion-grid",
      sourceType: "syncfusion-grid",
      headerRoot: [".e-gridheader"],
      bodyRoot: [".e-gridcontent"],
      fixedClasses: ["e-leftfreeze", "e-rightfreeze", "e-freezeleftborder", "e-freezerightborder", "e-detailrowcollapse", "e-detailrowexpand"],
      headerCell: ["th", ".e-headercell"],
      row: [".e-row", "tbody tr"],
      cell: ["td", ".e-rowcell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "ej2_instances"],
      globalNames: ["__SYNCFUSION_GRID__", "__FORM_EXPORTER_SYNCFUSION_GRID__"],
      dataPaths: ["dataSource", "currentViewData"],
      columnPaths: ["columns"]
    },
    {
      selector: ".handsontable",
      framework: "handsontable",
      sourceType: "handsontable",
      headerRoot: [".ht_clone_top", ".ht_master"],
      bodyRoot: [".ht_master"],
      fixedClasses: ["ht_clone_left", "ht_clone_top_left_corner", "ht_clone_bottom_left_corner"],
      headerCell: ["thead th", "th"],
      row: ["tbody tr"],
      cell: ["td"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__handsontable"],
      globalNames: ["__HANDSONTABLE__", "__FORM_EXPORTER_HANDSONTABLE__"],
      dataMethodPaths: ["getSourceData", "getData"],
      columnMethodPaths: ["getSettings.columns"],
      dataPaths: ["sourceData", "data"],
      columnPaths: ["columns"]
    },
    {
      selector: ".tabulator",
      framework: "tabulator",
      sourceType: "tabulator",
      headerRoot: [".tabulator-header"],
      bodyRoot: [".tabulator-tableholder", ".tabulator-table"],
      fixedClasses: ["tabulator-row-handle", "tabulator-row-handle-box", "tabulator-frozen"],
      headerCell: [".tabulator-col"],
      row: [".tabulator-row"],
      cell: [".tabulator-cell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__tabulator__", "tabulator"],
      globalNames: ["__TABULATOR__", "__FORM_EXPORTER_TABULATOR__"],
      dataMethodPaths: ["getData", "getDataCount"],
      columnMethodPaths: ["getColumns"],
      dataPaths: ["rowManager.activeRows", "options.data"],
      columnPaths: ["columnManager.columns"]
    },
    {
      selector: ".slickgrid-container",
      framework: "slickgrid",
      sourceType: "slickgrid",
      headerRoot: [".slick-header-columns"],
      bodyRoot: [".grid-canvas", ".slick-viewport"],
      fixedClasses: ["slick-cell-checkboxsel", "slick-row-handle"],
      headerCell: [".slick-header-column"],
      row: [".slick-row"],
      cell: [".slick-cell"],
      instanceProps: ["__FORM_EXPORTER_TABLE_API__", "__slickGrid"],
      globalNames: ["__SLICKGRID__", "__FORM_EXPORTER_SLICKGRID__"],
      dataMethodPaths: ["getData.getItems", "getData"],
      columnMethodPaths: ["getColumns"],
      dataPaths: ["data", "dataView.items"],
      columnPaths: ["columns"]
    }
  ];

  /**
   * 检查元素是否在已知 UI 框架的表格容器内
   * 用于避免重复提取框架表格的内部 table 元素
   */
  function isInKnownUITable(el) {
    if (!el) return false;
    var node = el.parentElement;
    while (node && node.tagName && node.tagName.toLowerCase() !== "body") {
      var cls = node.classList;
      if (cls) {
        for (var i = 0; i < KNOWN_UI_TABLE_CLASSES.length; i++) {
          if (cls.contains(KNOWN_UI_TABLE_CLASSES[i])) return true;
        }
      }
      var role = node.getAttribute && (node.getAttribute("role") || "");
      if (role === "grid" || role === "treegrid") {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  /**
   * 验证是否为有效的数据表格（可滚动的数据表）
   * 判断标准：
   * 1. 有明确的表头结构
   * 2. 至少有 2 行数据（排除单行装饰表格）
   * 3. 表头和数据行列数匹配
   */
  function isValidDataTable(table) {
    if (!table) return false;

    // 检查表头
    var hasHeader = false;
    var hasTheadHeader = false;
    var headerRows = table.querySelectorAll("thead tr");
    var headerRow = headerRows.length ? headerRows[headerRows.length - 1] : null;
    if (headerRow && headerRow.querySelectorAll("th, td").length > 0) {
      hasHeader = true;
      hasTheadHeader = true;
    } else {
      // 检查第一行是否为表头
      var firstRow = table.querySelector("tr");
      if (firstRow && firstRow.querySelectorAll("th").length > 0) {
        hasHeader = true;
      }
    }

    if (!hasHeader) return false;

    // 检查数据行数量（至少 2 行才算数据表格）
    var dataRowCount = 0;
    var bodyRows = table.querySelectorAll("tbody tr");

    if (bodyRows.length > 0) {
      // 有 tbody，直接统计其中的行数
      dataRowCount = bodyRows.length;
    } else {
      // 没有 tbody，统计所有 tr，排除表头行
      var allRows = table.querySelectorAll("tr");
      dataRowCount = hasTheadHeader
        ? Math.max(0, allRows.length - headerRows.length)
        : Math.max(0, allRows.length - 1);
    }

    return dataRowCount >= 2;
  }

  function parseHtmlTableElement(table, options) {
    var opts = options || {};
    var id = opts.id != null ? opts.id : table.id || "";
    var headers = [];
    var headerRows = table.querySelectorAll("thead tr");
    var headerRow = headerRows.length ? headerRows[headerRows.length - 1] : null;
    var headerCellEls = [];

    if (headerRow) {
      headerCellEls = Array.prototype.slice.call(
        headerRow.querySelectorAll("th,td") || []
      );
    } else {
      var firstRow = table.querySelector("tr");
      if (firstRow) {
        headerCellEls = Array.prototype.slice.call(
          firstRow.querySelectorAll("th,td") || []
        );
      }
    }
    headers = expandColspanCells(headerCellEls, getTableCellText);

    var bodyRows = table.querySelectorAll("tbody tr");
    var dataRows;
    if (bodyRows.length) {
      dataRows = bodyRows;
    } else if (headerRow) {
      dataRows = Array.prototype.filter.call(table.querySelectorAll("tr"), function (tr) {
        var parent = tr.parentElement;
        while (parent && parent !== table) {
          if (parent.tagName && String(parent.tagName).toLowerCase() === "thead") {
            return false;
          }
          parent = parent.parentElement;
        }
        return true;
      });
    } else {
      dataRows = table.querySelectorAll("tr");
    }

    var expanded = expandTableRows(dataRows, {
      cellSelector: "td,th",
      expectedLength: headers.length || 0,
      skipRow: function (_, ridx) {
        return !headerRow && ridx === 0;
      }
    });
    var rows = expanded.rows;
    var rawCellMatrix = expanded.rawCellMatrix;

    var dropSet = buildSelectionIndexSetFromHeaders(headerCellEls);
    dropSet = maybeDetectSelectionByRows(dropSet, rawCellMatrix, 5);
    if (dropSet && dropSet.size) {
      var filtered = filterByDropIndices(headers, rows, dropSet);
      headers = filtered.headers;
      rows = filtered.rows;
    }

    return {
      id: id,
      title: opts.title != null ? opts.title : id,
      sourceType: "html-table",
      framework: "html",
      headers: headers,
      rows: rows,
    };
  }

  /**
   * 提取标准 HTML 表格（仅提取有效的数据表格）
   * 过滤规则：
   * 1. 排除在 UI 框架容器内的表格
   * 2. 排除非数据表格（无表头或行数过少）
   */
  function extractHtmlTables(doc) {
    var tables = Array.prototype.slice.call(doc.querySelectorAll("table"));
    var results = [];
    tables.forEach(function (table, idx) {
      // 跳过 UI 框架内部表格
      if (isInKnownUITable(table)) return;

      // 验证是否为有效数据表格
      if (!isValidDataTable(table)) return;

      var id = table.id || "table_" + (idx + 1);
      var parsed = parseHtmlTableElement(table, { id: id, title: id });

      if (parsed.headers.length && parsed.rows.length) {
        results.push(parsed);
      }
    });
    return results;
  }

  function extractAriaGrids(doc) {
    var grids = Array.prototype.slice.call(
      doc.querySelectorAll('[role="grid"], [role="table"], [role="treegrid"]')
    );
    var results = [];
    grids.forEach(function (grid, idx) {
      var id = grid.id || "grid_" + (idx + 1);
      var framework = "";
      try {
        var cls = grid.classList;
        if (cls) {
          // Material UI DataGrid
          if (
            cls.contains("MuiDataGrid-root") ||
            Array.prototype.some.call(cls, function (c) {
              return String(c || "").indexOf("MuiDataGrid-") === 0;
            })
          ) {
            framework = "mui-datagrid";
          }
          // AG Grid
          if (
            !framework &&
            (cls.contains("ag-root") ||
              cls.contains("ag-theme-alpine") ||
              cls.contains("ag-theme-balham") ||
              cls.contains("ag-theme-material"))
          ) {
            framework = "ag-grid";
          }
          // Vuetify (often wraps a real table, but aria-based grids also appear)
          if (!framework && cls.contains("v-data-table")) {
            framework = "vuetify";
          }
        }
      } catch (_) {}
      if (!framework) framework = "aria";
      var headersEls = grid.querySelectorAll('[role="columnheader"]');
      var headers = [];
      var headerCellEls = [];
      if (headersEls.length) {
        headerCellEls = Array.prototype.slice.call(headersEls || []);
        headers = Array.prototype.map.call(headerCellEls, function (h) {
          return extractCellText(h);
        });
      } else {
        var firstRow = grid.querySelector('[role="row"]');
        if (firstRow) {
          headerCellEls = Array.prototype.slice.call(
            firstRow.querySelectorAll(
              '[role="gridcell"], [role="columnheader"], td, th'
            ) || []
          );
          headers = Array.prototype.map.call(headerCellEls, function (c) {
            return extractCellText(c);
          });
        }
      }
      var rows = [];
      var rawCellMatrix = [];
      var rowEls = grid.querySelectorAll('[role="row"]');
      Array.prototype.forEach.call(rowEls, function (row, ridx) {
        // skip header-like row when no explicit headers
        if (!headersEls.length && ridx === 0) return;
        var cellEls = Array.prototype.slice.call(
          row.querySelectorAll('[role="gridcell"], td') || []
        );
        if (rawCellMatrix.length < 5) rawCellMatrix.push(cellEls);
        var cells = Array.prototype.map.call(cellEls, function (cell) {
          return inferType(extractCellText(cell));
        });
        if (cells.length) rows.push(cells);
      });

      // 过滤 selection-column
      var dropSet = buildSelectionIndexSetFromHeaders(headerCellEls);
      dropSet = maybeDetectSelectionByRows(dropSet, rawCellMatrix, 5);
      if (dropSet && dropSet.size) {
        var filtered = filterByDropIndices(headers, rows, dropSet);
        headers = filtered.headers;
        rows = filtered.rows;
      }

      if (headers.length || rows.length) {
        results.push({
          id: id,
          title: id,
          sourceType: "aria-grid",
          framework: framework,
          headers: headers,
          rows: rows,
        });
      }
    });
    return results;
  }

  function textFromCell(cell, contentSelectors) {
    if (!cell) return "";
    var content = firstMatch(cell, contentSelectors || [
      ".cell",
      ".vxe-cell",
      ".layui-table-cell",
      ".q-table__grid-content",
      ".dx-datagrid-text-content",
      ".k-cell-inner",
      ".e-headertext",
      ".tabulator-col-title"
    ]);
    return extractCellText(content || cell);
  }

  function uniqueRowsByElement(rows) {
    var seen = [];
    return (rows || []).filter(function (row) {
      if (!row || seen.indexOf(row) >= 0) return false;
      seen.push(row);
      return true;
    });
  }

  function extractConfiguredTable(container, config) {
    if (!container || !config) return null;

    var headerRoot = firstNotInside(
      container,
      config.headerRoot || [],
      config.fixedClasses || []
    ) || container;
    var bodyRoot = firstNotInside(
      container,
      config.bodyRoot || [],
      config.fixedClasses || []
    ) || container;

    var headerCellEls = allMatches(headerRoot, config.headerCell || ["th"]);
    headerCellEls = headerCellEls.filter(function (cell) {
      return !isInsideClass(cell, config.fixedClasses || [], container);
    });
    var headers = headerCellEls.map(function (cell) {
      return textFromCell(cell, config.cellContent);
    });

    var rowEls = uniqueRowsByElement(allMatches(bodyRoot, config.row || ["tbody tr"]));
    rowEls = rowEls.filter(function (row) {
      return !isInsideClass(row, config.fixedClasses || [], container);
    });

    var rows = [];
    var rawCellMatrix = [];
    rowEls.forEach(function (row) {
      if (!row || isSelectionColumnBodyCell(row)) return;
      var cellEls = allMatches(row, config.cell || ["td"]);
      cellEls = cellEls.filter(function (cell) {
        return !isInsideClass(cell, config.fixedClasses || [], container);
      });
      if (!cellEls.length) return;
      if (rawCellMatrix.length < 5) rawCellMatrix.push(cellEls);
      var cells = cellEls.map(function (cell) {
        return inferType(textFromCell(cell, config.cellContent));
      });
      if (headers.length) {
        if (cells.length > headers.length) cells = cells.slice(0, headers.length);
        if (cells.length < headers.length) {
          cells = cells.concat(new Array(headers.length - cells.length).fill(""));
        }
      }
      if (cells.length) rows.push(cells);
    });

    var dropSet = buildSelectionIndexSetFromHeaders(headerCellEls);
    dropSet = maybeDetectSelectionByRows(dropSet, rawCellMatrix, 5);
    if (dropSet && dropSet.size) {
      var filtered = filterByDropIndices(headers, rows, dropSet);
      headers = filtered.headers;
      rows = filtered.rows;
    }

    var fallback = {
      id: container.id || config.sourceType + "_" + Math.floor(Math.random() * 1e6),
      title: container.id || config.framework,
      sourceType: config.sourceType,
      framework: config.framework,
      headers: headers,
      rows: rows,
    };
    return mergeWithDeepExtraction(container, config, fallback);
  }

  function extractConfiguredFrameworkTables(doc) {
    var documentRef = doc || (typeof document !== "undefined" ? document : null);
    var results = [];
    if (!documentRef) return results;
    FRAMEWORK_TABLE_ADAPTERS.forEach(function (config) {
      var containers = [];
      try {
        containers = Array.prototype.slice.call(
          documentRef.querySelectorAll(config.selector)
        );
      } catch (_) {}
      containers.forEach(function (container) {
        var table = extractConfiguredTable(container, config);
        if (table && ((table.headers && table.headers.length) || (table.rows && table.rows.length))) {
          results.push(table);
        }
      });
    });
    return results;
  }

  function getConfiguredAdapterForElement(el) {
    if (!el) return null;
    for (var i = 0; i < FRAMEWORK_TABLE_ADAPTERS.length; i++) {
      var config = FRAMEWORK_TABLE_ADAPTERS[i];
      try {
        if (el.matches && el.matches(config.selector)) return config;
      } catch (_) {}
    }
    return null;
  }

  function findNearestWindowNamedInstance(container, names) {
    var root =
      container && container.ownerDocument && container.ownerDocument.defaultView
        ? container.ownerDocument.defaultView
        : (typeof window !== "undefined" ? window : null);
    if (!root || !names) return null;
    var candidates = [];
    for (var i = 0; i < names.length; i++) {
      try {
        if (root[names[i]]) candidates.push(root[names[i]]);
      } catch (_) {}
    }
    return candidates.length ? candidates[0] : null;
  }

  function findFrameworkInstance(container, config) {
    if (!container || !config) return null;
    var instanceProps = config.instanceProps || [];
    for (var i = 0; i < instanceProps.length; i++) {
      try {
        var v = container[instanceProps[i]];
        if (v) return v;
      } catch (_) {}
    }
    var attrNames = config.instanceIdAttrs || [];
    for (var j = 0; j < attrNames.length; j++) {
      try {
        var id = container.getAttribute && container.getAttribute(attrNames[j]);
        if (!id) continue;
        var byId = findNearestWindowNamedInstance(container, [id]);
        if (byId) return byId;
      } catch (_) {}
    }
    return findNearestWindowNamedInstance(container, config.globalNames || []);
  }

  function callMaybe(fn, ctx) {
    if (typeof fn !== "function") return undefined;
    try {
      return fn.call(ctx);
    } catch (_) {
      try {
        return fn();
      } catch (__) {}
    }
    return undefined;
  }

  function firstValueFromInstance(instance, paths, methodPaths) {
    if (!instance) return undefined;
    var i;
    for (i = 0; i < (methodPaths || []).length; i++) {
      var called = getByPathCalling(instance, methodPaths[i]);
      if (called != null) return called;
    }
    for (i = 0; i < (paths || []).length; i++) {
      var v = getByPathCalling(instance, paths[i]);
      if (v != null) return v;
    }
    return undefined;
  }

  function extractDeepFromInstance(container, config, fallback) {
    var instance = findFrameworkInstance(container, config);
    if (!instance) return null;
    var records = firstValueFromInstance(instance, config.dataPaths, config.dataMethodPaths);
    var columns = firstValueFromInstance(instance, config.columnPaths, config.columnMethodPaths);
    if ((!records || !records.length) && config.customData) {
      try {
        records = config.customData(instance);
      } catch (_) {}
    }
    if ((!columns || !columns.length) && config.customColumns) {
      try {
        columns = config.customColumns(instance);
      } catch (_) {}
    }
    records = arrayFromMaybe(records);
    columns = arrayFromMaybe(columns);
    if (!records || !records.length) return null;
    return normalizeDeepTable({
      id: container.id || (fallback && fallback.id),
      title: container.id || (fallback && fallback.title),
      sourceType: config.sourceType,
      framework: config.framework,
      columns: columns || [],
      records: records,
      includeHidden: false,
      dataCompleteness: "framework-api"
    }, fallback);
  }

  function mergeWithDeepExtraction(container, config, fallback) {
    var deep = extractDeepFromInstance(container, config, fallback);
    if (!deep) return fallback;
    if (!deep.headers.length && fallback && fallback.headers) deep.headers = fallback.headers;
    if ((!deep.rows || !deep.rows.length) && fallback) return fallback;
    return deep;
  }

  /**
   * 精确提取 Ant Design 表格的滚动区域数据（排除固定列）
   * 关键点：
   * 1. 只从 .ant-table-body（主滚动体）提取，排除 .ant-table-fixed-left/right
   * 2. 表头从 .ant-table-header（非固定区）提取
   * 3. 确保只获取可滚动的主数据区域
   */
  function extractAntdFromContainer(container) {
    // 查找主滚动区域的表头（不在固定列容器内）
    // AntD 不同版本 DOM 差异大：.ant-table-header 可能不存在，因此做多级 fallback
    function isInFixed(node) {
      try {
        return !!(
          node &&
          node.closest &&
          node.closest(".ant-table-fixed-left, .ant-table-fixed-right")
        );
      } catch (_) {}
      return false;
    }

    var scrollableHeaderWrapper = null;
    try {
      var headerCandidates = container.querySelectorAll(".ant-table-header");
      for (var i = 0; i < headerCandidates.length; i++) {
        if (!isInFixed(headerCandidates[i])) {
          scrollableHeaderWrapper = headerCandidates[i];
          break;
        }
      }
    } catch (_) {}

    // fallback：从 .ant-table-content 内找
    if (!scrollableHeaderWrapper) {
      try {
        scrollableHeaderWrapper = container.querySelector(
          ".ant-table-content .ant-table-header"
        );
      } catch (_) {}
    }

    // fallback：有些页面没有 .ant-table-header，只有 thead
    if (!scrollableHeaderWrapper) {
      try {
        scrollableHeaderWrapper =
          container.querySelector(".ant-table-content thead") ||
          container.querySelector("thead") ||
          null;
      } catch (_) {}
    }

    var headers = [];
    var headerCellEls = [];
    if (scrollableHeaderWrapper) {
      // For multi-level AntD headers use only the LAST <tr> in <thead> — that
      // row contains the leaf-level <th> elements that align with body <td>s.
      // Using all <th> from all header rows would inflate the column count and
      // cause body rows to be padded with spurious empty trailing columns.
      var theadEls = scrollableHeaderWrapper.querySelectorAll("thead");
      var theadEl = theadEls && theadEls.length ? theadEls[0] : scrollableHeaderWrapper;
      var headerTrs = theadEl.querySelectorAll("tr");
      var leafHeaderTr = headerTrs.length ? headerTrs[headerTrs.length - 1] : null;
      var headerCells = leafHeaderTr
        ? leafHeaderTr.querySelectorAll("th, .ant-table-cell")
        : (scrollableHeaderWrapper.querySelectorAll("th") ||
           scrollableHeaderWrapper.querySelectorAll(".ant-table-cell"));
      if (!headerCells || !headerCells.length) {
        headerCells = container.querySelectorAll("thead th");
      }
      headerCellEls = Array.prototype.slice.call(headerCells || []);
      headers = headerCellEls.map(function (h) {
        return extractCellText(h);
      });
    }

    // 查找主滚动区域的表体（排除固定列）
    var scrollableBodyWrapper = null;
    try {
      var bodyCandidates = container.querySelectorAll(".ant-table-body");
      for (var j = 0; j < bodyCandidates.length; j++) {
        if (!isInFixed(bodyCandidates[j])) {
          scrollableBodyWrapper = bodyCandidates[j];
          break;
        }
      }
    } catch (_) {}

    // 备用方案：从 .ant-table-content 提取
    if (!scrollableBodyWrapper) {
      scrollableBodyWrapper = container.querySelector(
        ".ant-table-content .ant-table-body"
      );
    }

    // 再兜底：找 tbody（主表）
    if (!scrollableBodyWrapper) {
      try {
        scrollableBodyWrapper =
          container.querySelector(".ant-table-content tbody") ||
          container.querySelector("tbody") ||
          null;
      } catch (_) {}
    }

    var rows = [];
    if (scrollableBodyWrapper) {
      var bodyRows = scrollableBodyWrapper.querySelectorAll("tr");
      var rawCellMatrix = [];
      Array.prototype.forEach.call(bodyRows, function (tr) {
        // Skip AntD artifact rows that must never appear as data:
        //   ant-table-measure-row  — zero-width column-width measuring row
        //   ant-table-placeholder  — empty-state "no data" row
        // Also skip any <tr> that is inside <thead> (can happen in some fallback
        // paths where scrollableBodyWrapper resolves to a container that also
        // wraps the header).
        if (tr.classList) {
          if (tr.classList.contains("ant-table-measure-row")) return;
          if (tr.classList.contains("ant-table-placeholder")) return;
        }
        try {
          if (tr.closest && tr.closest("thead")) return;
        } catch (_) {}
        // 避免重复：优先取 td
        var cellEls = tr.querySelectorAll("td");
        if (!cellEls || !cellEls.length) {
          cellEls = tr.querySelectorAll(".ant-table-cell");
        }
        var cellArr = Array.prototype.slice.call(cellEls || []);
        if (rawCellMatrix.length < 5) rawCellMatrix.push(cellArr);
        var cells = cellArr.map(function (cell) {
          return inferType(extractCellText(cell));
        });
        // 对齐列数
        if (headers.length && cells.length) {
          if (cells.length > headers.length)
            cells = cells.slice(0, headers.length);
          if (cells.length < headers.length)
            cells = cells.concat(
              new Array(headers.length - cells.length).fill("")
            );
        }
        if (cells.length) rows.push(cells);
      });

      // 过滤 selection-column（复选/单选列）
      var dropSet = buildSelectionIndexSetFromHeaders(headerCellEls);
      dropSet = maybeDetectSelectionByRows(dropSet, rawCellMatrix, 5);
      if (dropSet && dropSet.size) {
        var filtered = filterByDropIndices(headers, rows, dropSet);
        headers = filtered.headers;
        rows = filtered.rows;
      }
    }

    var id = container.id || "antd_" + Math.floor(Math.random() * 1e6);
    return {
      id: id,
      title: id,
      sourceType: "antd-table",
      framework: "ant-design",
      headers: headers,
      rows: rows,
    };
  }

  /**
   * 精确提取 Element UI 表格的滚动区域数据（排除固定列）
   * 关键点：
   * 1. 只从主 .el-table__body-wrapper 提取（非 .el-table__fixed 内）
   * 2. 表头从主 .el-table__header-wrapper 提取（非固定列表头）
   * 3. 固定列在 .el-table__fixed 和 .el-table__fixed-right 中，需要排除
   */
  function extractElementUIFromContainer(container) {
    // 查找主滚动区域的表头（排除固定列表头）
    var mainHeaderWrapper = null;
    var headerWrappers = container.querySelectorAll(
      ".el-table__header-wrapper"
    );

    dbg("[Element UI] headerWrappers:", headerWrappers.length);

    // 过滤掉在固定列容器内的表头
    for (var i = 0; i < headerWrappers.length; i++) {
      var hw = headerWrappers[i];
      var isInFixed = false;
      var parent = hw.parentElement;
      while (parent && parent !== container) {
        if (
          parent.classList &&
          (parent.classList.contains("el-table__fixed") ||
            parent.classList.contains("el-table__fixed-right"))
        ) {
          isInFixed = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!isInFixed) {
        mainHeaderWrapper = hw;
        dbg("[Element UI] mainHeaderWrapper found");
        break;
      }
    }

    var headers = [];
    var headerThEls = [];
    if (mainHeaderWrapper) {
      var allThEls = Array.prototype.slice.call(
        mainHeaderWrapper.querySelectorAll("th") || []
      );
      // For multi-level Element UI headers, the <thead> contains multiple <tr>s:
      // group rows (th[colspan>1]) and the leaf row (th[colspan<=1]).
      // Using all <th> would inflate the column count — body <td>s only align
      // with leaf columns. Keep only leaf-level <th> (colspan absent or == 1).
      headerThEls = allThEls.filter(function (th) {
        var cs = parseInt(th.getAttribute("colspan") || "1", 10);
        return cs <= 1;
      });
      // If all headers have colspan > 1 (unusual but safe to handle), fall back
      if (!headerThEls.length) headerThEls = allThEls;
      headers = headerThEls.map(function (th) {
        var cell = th.querySelector && th.querySelector(".cell");
        return extractCellText(cell || th);
      });
      dbg("[Element UI] headers(th):", headers);
    } else {
      dbg("[Element UI] mainHeaderWrapper not found");
    }

    // 查找主滚动区域的表体（排除固定列表体）
    var mainBodyWrapper = null;
    var bodyWrappers = container.querySelectorAll(".el-table__body-wrapper");

    dbg("[Element UI] bodyWrappers:", bodyWrappers.length);

    // 过滤掉在固定列容器内的表体
    for (var j = 0; j < bodyWrappers.length; j++) {
      var bw = bodyWrappers[j];
      var isInFixedBody = false;
      var parentBody = bw.parentElement;
      while (parentBody && parentBody !== container) {
        if (
          parentBody.classList &&
          (parentBody.classList.contains("el-table__fixed") ||
            parentBody.classList.contains("el-table__fixed-right"))
        ) {
          isInFixedBody = true;
          break;
        }
        parentBody = parentBody.parentElement;
      }
      if (!isInFixedBody) {
        mainBodyWrapper = bw;
        dbg("[Element UI] mainBodyWrapper found");
        break;
      }
    }

    var rows = [];
    if (mainBodyWrapper) {
      var rowSelectorUsed = ".el-table__body tr";
      var bodyRows = mainBodyWrapper.querySelectorAll(rowSelectorUsed);
      if (!bodyRows.length) {
        // 备用方案：直接查找 tbody tr
        rowSelectorUsed = "tbody tr";
        bodyRows = mainBodyWrapper.querySelectorAll(rowSelectorUsed);
      }
      dbg("[Element UI] bodyRows(selector=" + rowSelectorUsed + "):", bodyRows.length);

      var rawCellMatrix2 = [];
      Array.prototype.forEach.call(bodyRows, function (row) {
        // 用 td 作为“列”基础（selection 列通常是 td 上有 class/checkbox）
        var tdEls = row.querySelectorAll("td");
        var tdArr = Array.prototype.slice.call(tdEls || []);
        if (rawCellMatrix2.length < 5) rawCellMatrix2.push(tdArr);

        var cells = tdArr.map(function (td) {
          var c = td.querySelector && td.querySelector(".cell");
          return inferType(extractCellText(c || td));
        });

        // 对齐列数
        if (headers.length && cells.length) {
          if (cells.length > headers.length)
            cells = cells.slice(0, headers.length);
          if (cells.length < headers.length)
            cells = cells.concat(
              new Array(headers.length - cells.length).fill("")
            );
        }
        if (cells.length) rows.push(cells);
      });

      dbg("[Element UI] extractedRows:", rows.length);

      // 过滤 selection-column（复选/单选列）
      var dropSet2 = buildSelectionIndexSetFromHeaders(headerThEls);
      dropSet2 = maybeDetectSelectionByRows(dropSet2, rawCellMatrix2, 5);
      if (dropSet2 && dropSet2.size) {
        var filtered2 = filterByDropIndices(headers, rows, dropSet2);
        headers = filtered2.headers;
        rows = filtered2.rows;
      }
    } else {
      dbg("[Element UI] mainBodyWrapper not found");
    }

    var id = container.id || "element_" + Math.floor(Math.random() * 1e6);
    return {
      id: id,
      title: id,
      sourceType: "element-ui-table",
      framework: "element-ui",
      headers: headers,
      rows: rows,
    };
  }

  function extractAllTables(doc) {
    var documentRef =
      doc || (typeof document !== "undefined" ? document : null);
    if (!documentRef) return [];
    var res = [];

    // Ant Design 表格
    var antdContainers = Array.prototype.slice.call(
      documentRef.querySelectorAll(".ant-table")
    );
    dbg("[TableExtractor] antdContainers:", antdContainers.length);
    antdContainers.forEach(function (c) {
      res.push(extractAntdFromContainer(c));
    });

    // Element UI 表格
    var elementUiContainers = Array.prototype.slice.call(
      documentRef.querySelectorAll(".el-table")
    );
    dbg("[TableExtractor] elementUiContainers:", elementUiContainers.length);
    elementUiContainers.forEach(function (c) {
      var table = extractElementUIFromContainer(c);
      dbg("[TableExtractor] elementUiExtracted:", {
        id: table.id,
        headers: table.headers ? table.headers.length : 0,
        rowCount: table.rows ? table.rows.length : 0,
      });
      res.push(table);
    });

    res = res.concat(extractConfiguredFrameworkTables(documentRef));
    res = res.concat(extractHtmlTables(documentRef));
    res = res.concat(extractAriaGrids(documentRef));

    dbg("[TableExtractor] totalExtracted(beforeDedupe):", res.length);

    // dedupe by id
    var seen = new Set();
    return res.filter(function (t) {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }
  function extractFromElement(el) {
    if (!el) return null;
    var tag = (el.tagName || "").toLowerCase();
    if (el.classList && el.classList.contains("ant-table")) {
      return extractAntdFromContainer(el);
    }
    if (el.classList && el.classList.contains("el-table")) {
      return extractElementUIFromContainer(el);
    }
    var configuredAdapter = getConfiguredAdapterForElement(el);
    if (configuredAdapter) {
      return extractConfiguredTable(el, configuredAdapter);
    }
    if (tag === "table") {
      return parseHtmlTableElement(el, { id: el.id || "", title: el.id || "" });
    }
    var role = el.getAttribute && (el.getAttribute("role") || "");
    if (role === "grid" || role === "table" || role === "treegrid") {
      var headersEls = el.querySelectorAll('[role="columnheader"]');
      var headerCellEls2 = [];
      var headers2 = [];
      if (headersEls.length) {
        headerCellEls2 = Array.prototype.slice.call(headersEls || []);
        headers2 = Array.prototype.map.call(headerCellEls2, function (h) {
          return extractCellText(h);
        });
      } else {
        var firstRow2 = el.querySelector('[role="row"]');
        if (firstRow2)
          headerCellEls2 = Array.prototype.slice.call(
            firstRow2.querySelectorAll(
              '[role="gridcell"], [role="columnheader"], td, th'
            ) || []
          );
        if (headerCellEls2.length) {
          headers2 = Array.prototype.map.call(headerCellEls2, function (c) {
            return extractCellText(c);
          });
        }
      }
      var rows2 = [];
      var rawCellMatrix2 = [];
      var rowEls = el.querySelectorAll('[role="row"]');
      Array.prototype.forEach.call(rowEls, function (row, ridx) {
        if (!headersEls.length && ridx === 0) return;
        var cellEls2 = Array.prototype.slice.call(
          row.querySelectorAll('[role="gridcell"], td') || []
        );
        if (rawCellMatrix2.length < 5) rawCellMatrix2.push(cellEls2);
        var cells = Array.prototype.map.call(cellEls2, function (cell) {
          return inferType(extractCellText(cell));
        });
        if (headers2.length) {
          if (cells.length > headers2.length)
            cells = cells.slice(0, headers2.length);
          if (cells.length < headers2.length) {
            var pad2 = new Array(headers2.length - cells.length).fill("");
            cells = cells.concat(pad2);
          }
        }
        if (cells.length) rows2.push(cells);
      });

      var dropSet2 = buildSelectionIndexSetFromHeaders(headerCellEls2);
      dropSet2 = maybeDetectSelectionByRows(dropSet2, rawCellMatrix2, 5);
      if (dropSet2 && dropSet2.size) {
        var filtered2 = filterByDropIndices(headers2, rows2, dropSet2);
        headers2 = filtered2.headers;
        rows2 = filtered2.rows;
      }

      return {
        id: el.id || "",
        title: el.id || "",
        sourceType: "aria-grid",
        framework:
          (el.classList && el.classList.contains("MuiDataGrid-root") && "mui-datagrid") ||
          (el.classList && el.classList.contains("ag-root") && "ag-grid") ||
          "aria",
        headers: headers2,
        rows: rows2,
      };
    }
    return null;
  }

  return {
    extractAllTables: extractAllTables,
    extractHtmlTables: extractHtmlTables,
    extractAriaGrids: extractAriaGrids,
    extractConfiguredFrameworkTables: extractConfiguredFrameworkTables,
    extractAntdFromContainer: extractAntdFromContainer,
    extractElementUIFromContainer: extractElementUIFromContainer,
    extractFromElement: extractFromElement,
    isInKnownUITable: isInKnownUITable,
    isValidDataTable: isValidDataTable,
  };
});
