/* eslint-disable */
/**
 * 在页面内为“每个表格”注入【导出】按钮（不同颜色），支持选择性导出。
 * - Ant Design：.ant-table（按钮放到 .ant-table-header 优先）
 * - Element UI：.el-table（按钮放到 .el-table__header-wrapper 优先）
 * - HTML table：table（按钮放到 thead 或 table 本身）
 * - ARIA grid/table/treegrid：role 容器（按钮放到容器本身）
 *
 * 关键行为（你强调的点）：
 * - 导出时必须包含表头：第一页导出时 Excel 第一行优先写入表头
 * - 分页导出：只在第一页读取/保存表头，第二页及后续页只追加 rows，不重复写表头
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TableButtonInjector = factory();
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

  function hslColor(i) {
    var hue = (i * 47) % 360;
    return "hsl(" + hue + " 75% 45%)";
  }

  function ensureRelative(el) {
    try {
      var cs = window.getComputedStyle(el);
      if (cs && cs.position === "static") el.style.position = "relative";
    } catch (_) {
      // ignore
    }
  }

  function normalizeText(t) {
    return (t || "").replace(/[ \t\r]+/g, " ").trim();
  }

  function sanitizeRow(row) {
    if (!row) return [];
    if (Array.isArray(row)) return row;
    if (typeof row === "object") {
      try {
        return Object.keys(row).map(function (k) {
          return row[k];
        });
      } catch (_) {}
    }
    return [row];
  }

  function rowHasAnyValue(row) {
    var r = sanitizeRow(row);
    if (!r || !r.length) return false;
    for (var i = 0; i < r.length; i++) {
      var v = r[i];
      if (v == null) continue;
      if (typeof v === "string") {
        if (normalizeText(v) !== "") return true;
      } else {
        return true;
      }
    }
    return false;
  }

  function toCSV(aoa) {
    return (aoa || [])
      .map(function (row) {
        return (row || [])
          .map(function (cell) {
            var s = String(cell == null ? "" : cell);
            if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
            return s;
          })
          .join(",");
      })
      .join("\n");
  }

  function downloadBlob(filename, mime, content) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(function () {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }, 1000);
  }

  function extractTableFor(container) {
    if (!container) return null;
    if (self.TableExtractor && self.TableExtractor.extractFromElement) {
      return self.TableExtractor.extractFromElement(container);
    }
    return null;
  }

  function filterTableDataByColumns(data, columnIndices) {
    if (!data || !columnIndices || !columnIndices.length) return data;
    var indices = columnIndices
      .map(function (idx) {
        return Number(idx);
      })
      .filter(function (idx) {
        return isFinite(idx) && idx >= 0;
      });
    if (!indices.length) return data;

    function pick(row) {
      var source = sanitizeRow(row);
      return indices.map(function (idx) {
        return idx < source.length ? source[idx] : "";
      });
    }

    var cloned = {};
    try {
      Object.keys(data).forEach(function (key) {
        cloned[key] = data[key];
      });
    } catch (_) {
      cloned = {
        id: data.id,
        title: data.title,
        sourceType: data.sourceType,
        framework: data.framework,
      };
    }

    cloned.headers = data.headers && data.headers.length ? pick(data.headers) : [];
    cloned.rows = (data.rows || []).map(pick);
    return cloned;
  }

  function applyExportOptions(data, options) {
    if (!options) return data;
    return filterTableDataByColumns(data, options.columnIndices);
  }

  function isXlsxReady() {
    return typeof self !== "undefined" && self.XLSX && self.XLSX.utils && self.XLSX.writeFile;
  }

  function sheetNameSafe(name) {
    var s = String(name || "表格").replace(/[\[\]\*\/\\\?\:]/g, " ").trim();
    if (s.length > 31) s = s.slice(0, 31);
    return s || "表格";
  }

  function exportExcelOnce(container, options) {
    if (!isXlsxReady()) return false;
    var data = applyExportOptions(extractTableFor(container), options);
    if (!data) return false;
    var title = normalizeText(data.title || data.id || "表格") || "表格";

    var aoa = [];
    if (data.headers && data.headers.length) aoa.push(data.headers); // 第一行表头
    (data.rows || []).forEach(function (r) {
      if (!rowHasAnyValue(r)) return; // 跳过全空行（常见于翻页/骨架占位）
      aoa.push(sanitizeRow(r));
    });

    var wb = self.XLSX.utils.book_new();
    var ws = self.XLSX.utils.aoa_to_sheet(aoa);
    self.XLSX.utils.book_append_sheet(wb, ws, sheetNameSafe(title));
    var ts = new Date().toISOString().replace(/[-:\.T]/g, "").slice(0, 14);
    self.XLSX.writeFile(wb, title + "_" + ts + ".xlsx");
    return true;
  }

  function sleep(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }

  function waitForChange(el, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var start = Date.now();
      var marker = (el && el.textContent ? el.textContent : "").slice(0, 2000);
      var obs = new MutationObserver(function () {
        var nowText = (el && el.textContent ? el.textContent : "").slice(0, 2000);
        if (nowText !== marker) {
          try { obs.disconnect(); } catch (_) {}
          resolve();
          return;
        }
        if (Date.now() - start > timeoutMs) {
          try { obs.disconnect(); } catch (_) {}
          reject(new Error("timeout"));
        }
      });
      try {
        obs.observe(el, { childList: true, subtree: true, characterData: true });
      } catch (_) {}
      setTimeout(function () {
        if (Date.now() - start > timeoutMs) {
          try { obs.disconnect(); } catch (_) {}
          reject(new Error("timeout"));
        }
      }, timeoutMs + 50);
    });
  }

  function findNextButtonNear(container) {
    // 优先在附近查找分页 next，避免拿到页面其它表格的分页
    var root = container;
    for (var i = 0; i < 6 && root; i++) {
      // AntD
      var antd = root.querySelector(".ant-pagination .ant-pagination-next");
      if (antd) {
        var btn = antd.querySelector("button") || antd;
        var disabled =
          antd.classList.contains("ant-pagination-disabled") ||
          btn.disabled ||
          btn.getAttribute("aria-disabled") === "true";
        return { btn: btn, disabled: disabled };
      }
      // Element UI
      var elNext = root.querySelector(".el-pagination .btn-next");
      if (elNext) {
        var disabled2 =
          elNext.classList.contains("disabled") ||
          elNext.disabled ||
          elNext.getAttribute("aria-disabled") === "true";
        return { btn: elNext, disabled: disabled2 };
      }
      // Generic
      var generic = root.querySelector(
        'button[aria-label*="Next"], button[aria-label*="下一页"], a[rel="next"], .next'
      );
      if (generic) {
        var disabled3 =
          generic.classList.contains("disabled") ||
          generic.disabled ||
          generic.getAttribute("aria-disabled") === "true";
        return { btn: generic, disabled: disabled3 };
      }
      root = root.parentElement;
    }
    return null;
  }

  function simulateClick(el) {
    if (!el) return;
    var preventer = null;
    try {
      // 避免 <a href="javascript:..."> 触发 CSP 拦截：临时 preventDefault，但不 stopPropagation
      if (el.tagName && String(el.tagName).toLowerCase() === "a") {
        var href = el.getAttribute && el.getAttribute("href");
        if (
          href &&
          String(href).trim().toLowerCase().indexOf("javascript:") === 0
        ) {
          preventer = function (e) {
            try {
              if (e && e.preventDefault) e.preventDefault();
            } catch (_) {}
          };
          el.addEventListener("click", preventer, true);
        }
      }
    } catch (_) {}

    try {
      // 优先用原生 click（更贴近真实用户行为）
      if (typeof el.click === "function") {
        el.click();
        return;
      }
    } catch (_) {}

    try {
      ["mousedown", "mouseup", "click"].forEach(function (type) {
        var evt = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          view: window,
        });
        el.dispatchEvent(evt);
      });
    } catch (_) {
      try {
        el.click();
      } catch (_) {}
    } finally {
      if (preventer) {
        try {
          el.removeEventListener("click", preventer, true);
        } catch (_) {}
      }
    }
  }

  function buildAggKey(container) {
    var idx = 0;
    try {
      var list = Array.prototype.slice.call(
        document.querySelectorAll(".ant-table, .el-table, table, [role=\"grid\"], [role=\"table\"], [role=\"treegrid\"]")
      );
      for (var i = 0; i < list.length; i++) {
        if (list[i] === container) {
          idx = i;
          break;
        }
      }
    } catch (_) {}
    var id = (container && container.id) || "idx_" + idx;
    var path = "";
    try {
      path = (location && location.pathname) || "";
    } catch (_) {}
    return "fe-agg:" + path + ":" + id;
  }

  function readAgg(key) {
    try {
      var s = localStorage.getItem(key);
      return s ? JSON.parse(s) : null;
    } catch (_) {
      return null;
    }
  }

  function writeAgg(key, payload) {
    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (_) {}
  }

  function clearAgg(key) {
    try { localStorage.removeItem(key); } catch (_) {}
  }

  async function exportAllPagesExcel(container, options) {
    if (!isXlsxReady()) return false;
    var key = buildAggKey(container);
    clearAgg(key);

    // 第 1 页：提取并保存表头 + rows
    var first = applyExportOptions(extractTableFor(container), options);
    if (!first) return false;
    var headers = (first.headers && first.headers.length) ? first.headers : [];
    var state = { headers: headers, rows: [] };
    state.rows = state.rows.concat(
      (first.rows || []).filter(function (r) {
        return rowHasAnyValue(r);
      })
    );
    writeAgg(key, state);

    var maxPages = 200;
    for (var page = 2; page <= maxPages; page++) {
      var nextInfo = findNextButtonNear(container);
      if (!nextInfo || !nextInfo.btn || nextInfo.disabled) break;

      // 0.5s + 0-0.1s jitter
      await sleep(500 + Math.floor(Math.random() * 100));
      var watchEl = container;
      try {
        simulateClick(nextInfo.btn);
        await Promise.race([waitForChange(watchEl, 4000), sleep(800)]);
      } catch (_) {
        // 如果没检测到变化，也继续尝试提取一次
      }

      var pageTbl = applyExportOptions(extractTableFor(container), options);
      if (!pageTbl) break;

      // 关键：第 2 页及后续页不再更新表头，只追加 rows
      var agg = readAgg(key) || { headers: headers, rows: [] };
      agg.headers = (agg.headers && agg.headers.length) ? agg.headers : headers;
      if (pageTbl.rows && pageTbl.rows.length) {
        var incomingRows = (pageTbl.rows || []).filter(function (r) {
          return rowHasAnyValue(r);
        });
        // 简单去重：如果首行与上一页末行完全相同，说明可能没翻页成功
        var lastRow = agg.rows && agg.rows.length ? agg.rows[agg.rows.length - 1] : null;
        var incomingFirst = incomingRows[0] || null;
        if (lastRow && incomingFirst && JSON.stringify(lastRow) === JSON.stringify(incomingFirst)) {
          // 不追加，避免无限重复
        } else {
          agg.rows = (agg.rows || []).concat(incomingRows);
        }
      }
      writeAgg(key, agg);
    }

    var finalAgg = readAgg(key) || { headers: headers, rows: [] };
    var aoa = [];
    if (finalAgg.headers && finalAgg.headers.length) aoa.push(finalAgg.headers); // 第一行表头
    (finalAgg.rows || []).forEach(function (r) {
      if (!rowHasAnyValue(r)) return;
      aoa.push(sanitizeRow(r));
    });

    var title = normalizeText(first.title || first.id || "表格") || "表格";
    var wb = self.XLSX.utils.book_new();
    var ws = self.XLSX.utils.aoa_to_sheet(aoa);
    self.XLSX.utils.book_append_sheet(wb, ws, sheetNameSafe(title));
    var ts = new Date().toISOString().replace(/[-:\.T]/g, "").slice(0, 14);
    self.XLSX.writeFile(wb, title + "_含分页_" + ts + ".xlsx");
    clearAgg(key);
    return true;
  }

  function exportContainer(container, fmt, options) {
    var data = applyExportOptions(extractTableFor(container), options);
    if (!data) return;
    var title = normalizeText(data.title || data.id || "表格") || "表格";

    if (fmt === "excel") {
      exportExcelOnce(container, options);
      return;
    }
    if (fmt === "excel_all_pages") {
      exportAllPagesExcel(container, options);
      return;
    }
    if (fmt === "json") {
      var payload = { id: data.id, headers: data.headers, rows: data.rows };
      downloadBlob(title + ".json", "application/json", JSON.stringify(payload, null, 2));
      return;
    }
    if (fmt === "csv") {
      var aoa = [];
      if (data.headers && data.headers.length) aoa.push(data.headers); // 第一行表头
      (data.rows || []).forEach(function (r) {
        aoa.push(sanitizeRow(r));
      });
      downloadBlob(title + ".csv", "text/csv;charset=utf-8;", toCSV(aoa));
    }
  }

  function findAnchor(container) {
    if (!container) return null;
    var tag = (container.tagName || "").toLowerCase();
    if (container.classList && container.classList.contains("ant-table")) {
      return (
        container.querySelector(
          ".ant-table-header:not(.ant-table-fixed-left .ant-table-header):not(.ant-table-fixed-right .ant-table-header)"
        ) ||
        container.querySelector(".ant-table-content .ant-table-header") ||
        container
      );
    }
    if (container.classList && container.classList.contains("el-table")) {
      return container.querySelector(".el-table__header-wrapper") || container;
    }
    if (tag === "table") {
      return container.querySelector("thead") || container;
    }
    var role = container.getAttribute && container.getAttribute("role");
    if (role === "grid" || role === "table" || role === "treegrid") return container;
    return container;
  }

  function createButton(anchor, container, idx) {
    ensureRelative(anchor);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "导出";
    btn.setAttribute("data-fe-export-btn", "1");
    btn.style.position = "absolute";
    btn.style.top = "6px";
    btn.style.right = "6px";
    btn.style.zIndex = "9999";
    btn.style.background = hslColor(idx);
    btn.style.color = "#fff";
    btn.style.border = "none";
    btn.style.borderRadius = "10px";
    btn.style.padding = "4px 10px";
    btn.style.fontSize = "12px";
    btn.style.cursor = "pointer";
    btn.style.userSelect = "none";
    btn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.12)";

    var menu = document.createElement("div");
    menu.setAttribute("data-fe-export-menu", "1");
    menu.style.position = "absolute";
    menu.style.top = "30px";
    menu.style.right = "6px";
    menu.style.zIndex = "9999";
    menu.style.minWidth = "96px";
    menu.style.background = "#fff";
    menu.style.border = "1px solid #e2e8f0";
    menu.style.borderRadius = "8px";
    menu.style.boxShadow = "0 6px 16px rgba(0,0,0,0.16)";
    menu.style.display = "none";

    function addItem(text, fmt) {
      var item = document.createElement("div");
      item.textContent = text;
      item.style.padding = "8px 10px";
      item.style.fontSize = "12px";
      item.style.cursor = "pointer";
      item.style.color = "#2d3748";
      item.addEventListener("mouseenter", function () {
        item.style.background = "#f7fafc";
      });
      item.addEventListener("mouseleave", function () {
        item.style.background = "#fff";
      });
      item.addEventListener("click", function (e) {
        e.stopPropagation();
        menu.style.display = "none";
        exportContainer(container, fmt);
      });
      menu.appendChild(item);
    }

    // Excel 导出（需要 content_scripts 注入 xlsx.full.min.js）
    if (isXlsxReady()) {
      addItem("Excel", "excel");
      addItem("Excel(含分页)", "excel_all_pages");
    } else {
      // 显示但不可点，提示需要重新加载插件（或页面 CSP/注入失败）
      var tip = document.createElement("div");
      tip.textContent = "Excel(需重载插件)";
      tip.style.padding = "8px 10px";
      tip.style.fontSize = "12px";
      tip.style.color = "#a0aec0";
      menu.appendChild(tip);
    }
    addItem("CSV", "csv");
    addItem("JSON", "json");

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.style.display = menu.style.display === "none" ? "block" : "none";
    });

    document.addEventListener("click", function () {
      if (menu.style.display !== "none") menu.style.display = "none";
    });

    anchor.appendChild(btn);
    anchor.appendChild(menu);

    dbg("[injectButtons] injected", { idx: idx });
  }

  function scanTargets(doc) {
    var d = doc || document;
    var targets = [];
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
    // 优先容器类
    targets = targets
      .concat(Array.prototype.slice.call(d.querySelectorAll(".ant-table")))
      .concat(Array.prototype.slice.call(d.querySelectorAll(".el-table")));
    configuredSelectors.forEach(function (selector) {
      try {
        targets = targets.concat(Array.prototype.slice.call(d.querySelectorAll(selector)));
      } catch (_) {}
    });

    // HTML table（过滤掉已知 UI 框架内部 table）
    var tables = Array.prototype.slice.call(d.querySelectorAll("table"));
    tables = tables.filter(function (t) {
      if (self.TableExtractor && self.TableExtractor.isInKnownUITable) {
        try {
          if (self.TableExtractor.isInKnownUITable(t)) return false;
        } catch (_) {}
      }
      return true;
    });
    targets = targets.concat(tables);

    // ARIA grids
    targets = targets.concat(
      Array.prototype.slice.call(
        d.querySelectorAll('[role="grid"], [role="table"], [role="treegrid"]')
      )
    );

    // 去重
    var seen = new Set();
    return targets.filter(function (t) {
      if (!t) return false;
      if (seen.has(t)) return false;
      seen.add(t);
      return true;
    });
  }

  function install(doc) {
    var d = doc || document;
    if (!d) return;

    var injected = new WeakSet();

    function doScan() {
      var targets = scanTargets(d);
      dbg("[injectButtons] scanTargets:", targets.length);
      targets.forEach(function (t, idx) {
        if (injected.has(t)) return;
        var anchor = findAnchor(t);
        if (!anchor) return;
        // 避免重复注入（同一个 anchor 上可能已有按钮）
        if (anchor.querySelector && anchor.querySelector('[data-fe-export-btn="1"]'))
          return;
        try {
          createButton(anchor, t, idx);
          injected.add(t);
        } catch (_) {}
      });
    }

    doScan();

    // 动态页面：监听新增节点
    try {
      var mo = new MutationObserver(function () {
        // 简单节流
        if (install._t) clearTimeout(install._t);
        install._t = setTimeout(doScan, 200);
      });
      mo.observe(d.body || d.documentElement, { childList: true, subtree: true });
    } catch (_) {}
  }

  return {
    install: install,
    exportContainer: exportContainer,
    filterTableDataByColumns: filterTableDataByColumns,
  };
});
