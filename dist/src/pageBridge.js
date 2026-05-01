/* eslint-disable */
(function () {
  var REQUEST_EVENT = "__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__";
  var RESPONSE_EVENT = "__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__";

  function normalizeText(v) {
    return String(v == null ? "" : v).replace(/[ \t\r]+/g, " ").trim();
  }

  function getByPath(obj, path) {
    var parts = String(path || "").split(".").filter(Boolean);
    var cur = obj;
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
      cur = next;
    }
    return cur;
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
      var keys = ["items", "data", "rows", "records", "fullData", "sourceData", "currentViewData"];
      for (var i = 0; i < keys.length; i++) {
        if (Array.isArray(value[keys[i]])) return value[keys[i]];
      }
    }
    return [];
  }

  function normalizeColumn(col, idx) {
    var raw = col || {};
    if (typeof raw.getDefinition === "function") {
      try {
        raw = raw.getDefinition() || raw;
      } catch (_) {}
    }
    var title = raw.title || raw.label || raw.headerName || raw.caption || raw.text || raw.field || raw.dataIndex || raw.key || raw.dataField || raw.name || raw.id || "列" + (idx + 1);
    var field = raw.dataIndex || raw.field || raw.key || raw.dataField || raw.name || raw.id || String(idx);
    return {
      title: normalizeText(title),
      field: field,
      visible: raw.visible !== false && raw.hidden !== true && raw.hide !== true && raw.show !== false
    };
  }

  function valueFromRecord(record, path) {
    if (Array.isArray(record)) return record[Number(path)] == null ? "" : record[Number(path)];
    var v = getByPath(record, path);
    if (v == null) return "";
    if (typeof v === "object") {
      if (v.text != null) return v.text;
      if (v.label != null) return v.label;
      if (v.value != null) return v.value;
      try {
        return JSON.stringify(v);
      } catch (_) {}
    }
    return v;
  }

  // nodeIdx: per-selector DOM position for anonymous-table IDs (see mergeDeepTables).
  // completeness: "page-api" (full data) or "viewport-only" (virtual-scroll limited).
  function toTable(container, framework, sourceType, records, columns, nodeIdx, completeness) {
    records = arrayFromMaybe(records);
    columns = arrayFromMaybe(columns).map(normalizeColumn);
    if (!records.length) return null;
    if (!columns.length && records[0] && typeof records[0] === "object" && !Array.isArray(records[0])) {
      columns = Object.keys(records[0]).map(function (key, idx) {
        return normalizeColumn({ title: key, field: key }, idx);
      });
    }
    var visible = columns.filter(function (col) {
      return col.visible !== false;
    });
    var rows = records.map(function (record) {
      if (Array.isArray(record)) return record;
      return visible.map(function (col) {
        return valueFromRecord(record, col.field);
      });
    });
    // Use the container's HTML id when present; otherwise fall back to a
    // deterministic per-selector index (e.g. "ag-grid_0", "ag-grid_1").
    // Using plain sourceType as a fallback caused all anonymous tables of the
    // same framework to share the same id, losing tables in mergeDeepTables.
    var id = container.id || (sourceType + "_" + (nodeIdx != null ? nodeIdx : 0));
    return {
      id: id,
      title: container.id || framework,
      sourceType: sourceType,
      framework: framework,
      headers: visible.map(function (col) { return col.title; }),
      rows: rows,
      deepExtracted: true,
      dataCompleteness: completeness || "page-api",
      hiddenColumns: columns.filter(function (col) { return col.visible === false; }).map(function (col) { return col.title; })
    };
  }

  function byGlobal(names) {
    for (var i = 0; i < names.length; i++) {
      try {
        if (window[names[i]]) return window[names[i]];
      } catch (_) {}
    }
    return null;
  }

  var adapters = [
    {
      selector: ".tabulator",
      framework: "tabulator",
      sourceType: "tabulator",
      instance: function (el) { return el.__tabulator__ || el.tabulator || byGlobal(["__TABULATOR__", "__FORM_EXPORTER_TABULATOR__"]); },
      records: ["getData", "options.data"],
      columns: ["getColumns", "columnManager.columns"]
    },
    {
      selector: ".handsontable",
      framework: "handsontable",
      sourceType: "handsontable",
      instance: function (el) { return el.__handsontable || byGlobal(["__HANDSONTABLE__", "__FORM_EXPORTER_HANDSONTABLE__"]); },
      records: ["getSourceData", "getData", "sourceData", "data"],
      columns: ["getSettings.columns", "columns"]
    },
    {
      selector: ".dx-datagrid",
      framework: "devextreme-datagrid",
      sourceType: "devextreme-datagrid",
      instance: function (el) { return el.__dxDataGrid || byGlobal(["__DX_DATAGRID__", "__FORM_EXPORTER_DX_DATAGRID__"]); },
      records: ["getDataSource.items", "getVisibleRows", "dataSource.items", "items"],
      columns: ["getVisibleColumns", "columns"]
    },
    {
      selector: ".k-grid",
      framework: "kendo-grid",
      sourceType: "kendo-grid",
      instance: function (el) { return el.__kendoGrid || byGlobal(["__KENDO_GRID__", "__FORM_EXPORTER_KENDO_GRID__"]); },
      records: ["dataSource.data", "dataSource.view", "data"],
      columns: ["columns"]
    },
    {
      selector: ".vxe-table",
      framework: "vxe-table",
      sourceType: "vxe-table",
      instance: function (el) { return el.__vxeTable || byGlobal(["$table", "__VXE_TABLE__", "__FORM_EXPORTER_VXE_TABLE__"]); },
      records: ["getFullData", "getData", "getTableData.fullData", "tableFullData", "fullData"],
      columns: ["getColumns", "visibleColumn", "tableColumn", "columns"]
    },
    {
      selector: ".ag-root, .ag-theme-alpine, .ag-theme-balham, .ag-theme-material",
      framework: "ag-grid",
      sourceType: "ag-grid",
      instance: function (el) { return el.__agGridApi || byGlobal(["__AG_GRID_API__", "__FORM_EXPORTER_AG_GRID_API__"]); },
      extractRecords: function (instance) {
        if (typeof instance.forEachNode === "function") {
          var all = [];
          try {
            instance.forEachNode(function (node) {
              if (node && node.data != null) all.push(node.data);
            });
            if (all.length) return { rows: all, completeness: "page-api" };
          } catch (_) {}
        }
        var nodes = firstValue(instance, ["getRenderedNodes", "rowModel.rowsToDisplay"]);
        var partial = [];
        nodes.forEach(function (node) {
          if (node && node.data != null) partial.push(node.data);
          else if (node && typeof node === "object") partial.push(node);
        });
        return { rows: partial, completeness: partial.length ? "viewport-only" : "page-api" };
      },
      columns: ["columnModel.displayedColumns", "getColumns"]
    }
  ];

  function firstValue(instance, paths) {
    for (var i = 0; i < paths.length; i++) {
      var value = getByPath(instance, paths[i]);
      var arr = arrayFromMaybe(value);
      if (arr.length) return arr;
    }
    return [];
  }

  function extractAll() {
    var out = [];
    adapters.forEach(function (adapter) {
      var nodes = [];
      try {
        nodes = Array.prototype.slice.call(document.querySelectorAll(adapter.selector));
      } catch (_) {}
      nodes.forEach(function (el, nodeIdx) {
        var instance = adapter.instance(el);
        if (!instance) return;
        var records, completeness;
        if (typeof adapter.extractRecords === "function") {
          var result = adapter.extractRecords(instance);
          records = result.rows;
          completeness = result.completeness;
        } else {
          records = firstValue(instance, adapter.records);
          completeness = "page-api";
        }
        var columns = firstValue(instance, adapter.columns);
        var table = toTable(el, adapter.framework, adapter.sourceType, records, columns, nodeIdx, completeness);
        if (table) out.push(table);
      });
    });
    return out;
  }

  window.addEventListener(REQUEST_EVENT, function (event) {
    var requestId = event && event.detail && event.detail.requestId;
    var detail = { requestId: requestId, tables: [] };
    try {
      detail.tables = extractAll();
    } catch (error) {
      detail.error = String(error && error.message ? error.message : error);
    }
    window.dispatchEvent(new CustomEvent(RESPONSE_EVENT, { detail: detail }));
  });
})();
