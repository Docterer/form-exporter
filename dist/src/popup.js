/* eslint-disable */
document.addEventListener("DOMContentLoaded", function () {
  var exportBtn = document.getElementById("exportBtn");
  var exportAllBtn = document.getElementById("exportAllBtn");
  var tableCountEl = document.getElementById("tableCount");
  var statusEl = document.getElementById("status");
  var formatEl = document.getElementById("format");
  var autoPaginationBtn = document.getElementById("autoPaginationBtn");
  var stopPaginationBtn = document.getElementById("stopPaginationBtn");
  var progressInfo = document.getElementById("progressInfo");
  var currentPageEl = document.getElementById("currentPage");
  var collectedRowsEl = document.getElementById("collectedRows");
  var debugToggleEl = document.getElementById("debugToggle");

  var tableData = [];
  var currentTabId = null;
  var isCollecting = false;
  var debugEnabled = false;

  function safeConsole(method, args) {
    try {
      (console && console[method] ? console[method] : console.log).apply(
        console,
        args
      );
    } catch (_) {}
  }

  function debugLog(tag, payload) {
    if (!debugEnabled) return;
    try {
      console.groupCollapsed("[form-exporter] " + tag);
      console.log(payload);
      console.groupEnd();
    } catch (e) {
      safeConsole("log", ["[form-exporter] " + tag, payload]);
    }
  }

  function isXlsxReady() {
    return typeof XLSX !== "undefined" && XLSX && XLSX.utils && XLSX.writeFile;
  }

  function sanitizeRow(row) {
    if (!row) return [];
    if (Array.isArray(row)) return row;
    // best-effort: object -> values
    if (typeof row === "object") {
      try {
        return Object.keys(row).map(function (k) {
          return row[k];
        });
      } catch (_) {}
    }
    return [row];
  }

  function hasAnyNonEmptyCell(aoa) {
    if (!aoa || !aoa.length) return false;
    for (var i = 0; i < aoa.length; i++) {
      var r = aoa[i] || [];
      for (var j = 0; j < r.length; j++) {
        var v = r[j];
        if (v === 0 || v === false) return true;
        if (v == null) continue;
        if (String(v).trim() !== "") return true;
      }
    }
    return false;
  }

  function rowHasAnyValue(row) {
    var r = sanitizeRow(row);
    if (!r || !r.length) return false;
    for (var i = 0; i < r.length; i++) {
      var v = r[i];
      if (v == null) continue;
      if (typeof v === "string") {
        if (String(v).trim() !== "") return true;
      } else {
        return true;
      }
    }
    return false;
  }

  function summarizeTables(tables) {
    var list = (tables || []).map(function (t) {
      return {
        id: t && t.id,
        sourceType: t && t.sourceType,
        framework: t && t.framework,
        headers: t && t.headers ? t.headers.length : 0,
        rows: t && t.rows ? t.rows.length : 0,
      };
    });
    var totalRows = list.reduce(function (sum, it) {
      return sum + (it.rows || 0);
    }, 0);
    return { count: list.length, totalRows: totalRows, tables: list };
  }

  function validateTablesBeforeExport(tables, mode) {
    if (!tables || !tables.length) {
      return { ok: false, reason: "未提取到可导出的表格数据（tables 为空）" };
    }
    // 至少有一个表格有表头或行
    var any = false;
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i] || {};
      if ((t.headers && t.headers.length) || (t.rows && t.rows.length)) {
        any = true;
        break;
      }
    }
    if (!any) {
      return { ok: false, reason: "已识别表格，但表头/数据行均为空" };
    }
    if (mode === "excel" && !isXlsxReady()) {
      return {
        ok: false,
        reason: "XLSX 库未加载，无法导出 Excel（请重新加载插件或重建 dist）",
      };
    }
    return { ok: true };
  }

  function updateTableCount() {
    if (!tableData || tableData.length === 0) {
      tableCountEl.textContent = "当前页面无表格数据";
      exportBtn.disabled = true;
      if (exportAllBtn) exportAllBtn.disabled = true;
    } else {
      tableCountEl.textContent = "检测到 " + tableData.length + " 个表格";
      exportBtn.disabled = false;
      if (exportAllBtn) exportAllBtn.disabled = false;
      var hasViewportOnly = tableData.some(function (t) {
        return t && t.dataCompleteness === "viewport-only";
      });
      if (hasViewportOnly && statusEl) {
        statusEl.textContent = "⚠ 含虚拟滚动表格，导出数据可能不完整";
      }
    }
  }

  // 初始化：获取当前页面表格数据
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs || !tabs[0]) {
      tableCountEl.textContent = "无法获取当前标签页";
      return;
    }
    currentTabId = tabs[0].id;
    chrome.tabs.sendMessage(
      tabs[0].id,
      { action: "extractTableData" },
      function (response) {
        var lastErr = chrome && chrome.runtime ? chrome.runtime.lastError : null;
        if (lastErr) {
          tableCountEl.textContent = "获取表格失败（页面限制/未注入）";
          debugLog("init.extractTableData.lastError", {
            message: String(lastErr && lastErr.message ? lastErr.message : lastErr),
          });
          return;
        }
        if (response && response.success) {
          tableData = response.data || [];
          debugLog("init.extractTableData.response", {
            meta: response.meta,
            summary: summarizeTables(tableData),
          });
          updateTableCount();
        } else {
          tableCountEl.textContent = "获取表格失败";
          debugLog("init.extractTableData.error", response);
        }
      }
    );
  });

  function setDebugEnabled(next) {
    debugEnabled = !!next;
    if (debugToggleEl) debugToggleEl.checked = debugEnabled;
    if (currentTabId) {
      chrome.tabs.sendMessage(
        currentTabId,
        { action: "setDebug", enabled: debugEnabled },
        function (resp) {
          debugLog("debug.set", resp);
        }
      );
    }
  }

  if (debugToggleEl) {
    debugToggleEl.addEventListener("change", function () {
      setDebugEnabled(!!debugToggleEl.checked);
    });
  }

  function sendToActiveTab(payload, cb) {
    if (!currentTabId) {
      cb && cb({ ok: false, error: "无法获取当前标签页" });
      return;
    }
    chrome.tabs.sendMessage(currentTabId, payload, function (resp) {
      var lastErr = chrome && chrome.runtime ? chrome.runtime.lastError : null;
      if (lastErr) {
        cb &&
          cb({
            ok: false,
            error: String(lastErr && lastErr.message ? lastErr.message : lastErr),
          });
        return;
      }
      cb && cb({ ok: true, resp: resp });
    });
  }

  function exportAsExcel(tables, mergeSingleSheet) {
    var workbook = XLSX.utils.book_new();

    // 如果只有一个表格，或者明确要求合并到单个 sheet
    if (tables.length === 1 || mergeSingleSheet) {
      // 合并所有表格到一个 sheet
      var mergedAoa = [];
      var hasAddedHeader = false;

      tables.forEach(function (t) {
        // 只添加一次表头（使用第一个表格的表头）
        if (!hasAddedHeader && t.headers && t.headers.length) {
          mergedAoa.push(t.headers);
          hasAddedHeader = true;
        }
        // 添加所有数据行
        (t.rows || []).forEach(function (row) {
          if (!rowHasAnyValue(row)) return;
          mergedAoa.push(sanitizeRow(row));
        });
      });

      if (!hasAnyNonEmptyCell(mergedAoa)) {
        throw new Error("导出内容为空（AOA 无有效单元格）");
      }
      var ws = XLSX.utils.aoa_to_sheet(mergedAoa);
      XLSX.utils.book_append_sheet(workbook, ws, "表格数据");
    } else {
      // 多个表格，每个表格一个 sheet
      tables.forEach(function (t, idx) {
        var aoa = [];
        if (t.headers && t.headers.length) aoa.push(t.headers);
        (t.rows || []).forEach(function (row) {
          aoa.push(sanitizeRow(row));
        });
        if (!hasAnyNonEmptyCell(aoa)) {
          // 跳过完全空的 sheet，避免导出“看起来没数据”
          return;
        }
        var ws = XLSX.utils.aoa_to_sheet(aoa);
        XLSX.utils.book_append_sheet(workbook, ws, "表格" + (idx + 1));
      });
    }

    var timestamp = new Date()
      .toISOString()
      .replace(/[-:\.T]/g, "")
      .slice(0, 14);
    XLSX.writeFile(workbook, "表格数据导出_" + timestamp + ".xlsx");
  }

  function sheetNameSafe(name) {
    var s = String(name || "表格").replace(/[\[\]\*\/\\\?\:]/g, " ").trim();
    if (s.length > 31) s = s.slice(0, 31);
    return s || "表格";
  }

  async function exportAllTables(tables, fmt, meta) {
    var summary = summarizeTables(tables);
    debugLog("export.all.start", { fmt: fmt, meta: meta, summary: summary });

    if (fmt === "excel") {
      if (!isXlsxReady()) throw new Error("XLSX 库未加载，无法导出 Excel");
      var wb = XLSX.utils.book_new();
      for (var i = 0; i < tables.length; i++) {
        var t = tables[i] || {};
        var display =
          "表格" +
          (i + 1) +
          (t.sourceType ? "(" + t.sourceType + ")" : "");
        statusEl.textContent = "正在导出：" + display;
        // 让 UI 有机会刷新
        await new Promise(function (r) {
          setTimeout(r, 0);
        });

        var aoa = [];
        if (t.headers && t.headers.length) {
          // 第一行必须是表头（按你的要求）
          aoa.push(t.headers);
        }
        (t.rows || []).forEach(function (row) {
          aoa.push(sanitizeRow(row));
        });
        if (!hasAnyNonEmptyCell(aoa)) continue;

        var ws = XLSX.utils.aoa_to_sheet(aoa);
        var sheetName = sheetNameSafe(display);
        // sheet 名重名处理
        var finalName = sheetName;
        var suffix = 2;
        while (wb.SheetNames.indexOf(finalName) >= 0) {
          finalName = sheetNameSafe(sheetName + "_" + suffix);
          suffix++;
        }
        XLSX.utils.book_append_sheet(wb, ws, finalName);
      }
      var timestamp = new Date()
        .toISOString()
        .replace(/[-:\.T]/g, "")
        .slice(0, 14);
      XLSX.writeFile(wb, "表格数据_全部_" + timestamp + ".xlsx");
      return;
    }

    if (fmt === "csv") {
      // 多表格：分别下载多个 CSV
      tables.forEach(function (t, idx) {
        var aoa = [];
        if (t.headers && t.headers.length) aoa.push(t.headers);
        (t.rows || []).forEach(function (row) {
          aoa.push(sanitizeRow(row));
        });
        if (!hasAnyNonEmptyCell(aoa)) return;
        var csv = aoa
          .map(function (r) {
            return r
              .map(function (c) {
                var s = String(c == null ? "" : c);
                if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
                return s;
              })
              .join(",");
          })
          .join("\n");
        var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "表格" + (idx + 1) + ".csv";
        a.click();
        URL.revokeObjectURL(url);
      });
      return;
    }

    if (fmt === "json") {
      var payload = tables.map(function (t, idx) {
        return {
          index: idx + 1,
          id: t.id,
          sourceType: t.sourceType,
          framework: t.framework,
          headers: t.headers,
          rows: t.rows,
        };
      });
      var blob2 = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      var url2 = URL.createObjectURL(blob2);
      var a2 = document.createElement("a");
      a2.href = url2;
      a2.download = "表格数据_全部.json";
      a2.click();
      URL.revokeObjectURL(url2);
    }
  }

  function exportAsCSV(tables, mergeSingleSheet) {
    function toCSV(aoa) {
      return aoa
        .map(function (row) {
          return row
            .map(function (cell) {
              var s = String(cell == null ? "" : cell);
              if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
              return s;
            })
            .join(",");
        })
        .join("\n");
    }

    // 如果只有一个表格，或者明确要求合并
    if (tables.length === 1 || mergeSingleSheet) {
      var mergedAoa = [];
      var hasAddedHeader = false;

      tables.forEach(function (t) {
        if (!hasAddedHeader && t.headers && t.headers.length) {
          mergedAoa.push(t.headers);
          hasAddedHeader = true;
        }
        (t.rows || []).forEach(function (row) {
          if (!rowHasAnyValue(row)) return;
          mergedAoa.push(sanitizeRow(row));
        });
      });

      if (!hasAnyNonEmptyCell(mergedAoa)) {
        throw new Error("导出内容为空（CSV 无有效单元格）");
      }
      var csv = toCSV(mergedAoa);
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "表格数据.csv";
      a.click();
      URL.revokeObjectURL(url);
    } else {
      // 多个表格，分别导出
      tables.forEach(function (t, idx) {
        var aoa = [];
        if (t.headers && t.headers.length) aoa.push(t.headers);
        (t.rows || []).forEach(function (row) {
          aoa.push(sanitizeRow(row));
        });
        if (!hasAnyNonEmptyCell(aoa)) return;
        var csv = toCSV(aoa);
        var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "表格" + (idx + 1) + ".csv";
        a.click();
        URL.revokeObjectURL(url);
      });
    }
  }

  function exportAsJSON(tables, mergeSingleSheet) {
    var payload;

    // 如果只有一个表格，或者明确要求合并
    if (tables.length === 1 || mergeSingleSheet) {
      // 合并所有表格数据
      var mergedHeaders = [];
      var mergedRows = [];

      tables.forEach(function (t, idx) {
        if (idx === 0 && t.headers && t.headers.length) {
          mergedHeaders = t.headers;
        }
        (t.rows || []).forEach(function (row) {
          mergedRows.push(sanitizeRow(row));
        });
      });

      payload = {
        headers: mergedHeaders,
        rows: mergedRows,
        totalRows: mergedRows.length,
      };
    } else {
      // 多个表格，保持原格式
      payload = tables.map(function (t) {
        return { id: t.id, headers: t.headers, rows: t.rows };
      });
    }

    var blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "表格数据.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  // 常规导出按钮
  exportBtn.addEventListener("click", function () {
    var fmt = (formatEl && formatEl.value) || "excel";
    statusEl.textContent = "正在提取表格...";

    // 兜底：每次点击导出都重新提取一次（解决 popup 打开后页面数据变化导致导出为空）
    sendToActiveTab({ action: "extractTableData" }, function (r) {
      var freshTables = tableData;
      var meta = null;
      if (!r.ok) {
        // content script 未注入/页面限制等情况，回退使用缓存
        debugLog("export.currentPage.extractTableData.lastError", r);
        statusEl.textContent = "提取失败，尝试使用缓存数据导出...";
      } else if (r.resp && r.resp.success) {
        freshTables = r.resp.data || [];
        meta = r.resp.meta || null;
        tableData = freshTables;
        updateTableCount();
        debugLog("export.currentPage.extractTableData.ok", {
          meta: meta,
          summary: summarizeTables(freshTables),
        });
        statusEl.textContent = "正在导出...";
      } else {
        debugLog("export.currentPage.extractTableData.fail", r.resp);
        statusEl.textContent = "提取失败，尝试使用缓存数据导出...";
      }

      try {
        var check = validateTablesBeforeExport(freshTables, fmt);
        debugLog("export.currentPage.start", {
          fmt: fmt,
          meta: meta,
          summary: summarizeTables(freshTables),
        });
        if (!check.ok) {
          statusEl.textContent = check.reason;
          safeConsole("error", [
            "[form-exporter] export blocked",
            {
              reason: check.reason,
              fmt: fmt,
              meta: meta,
              summary: summarizeTables(freshTables),
            },
          ]);
          return;
        }

        if (fmt === "excel") exportAsExcel(freshTables, false);
        else if (fmt === "csv") exportAsCSV(freshTables, false);
        else if (fmt === "json") exportAsJSON(freshTables, false);

        statusEl.textContent = "导出成功！";
        debugLog("export.currentPage.done", { fmt: fmt });
      } catch (error) {
        statusEl.textContent = "导出失败，请重试";
        try {
          console.error("导出错误：", error);
          console.error("[form-exporter] export context", {
            fmt: fmt,
            meta: meta,
            summary: summarizeTables(freshTables),
          });
        } catch (_) {}
      }
    });
  });

  // 一键导出全部表格（多 sheet）
  if (exportAllBtn) {
    exportAllBtn.addEventListener("click", function () {
      var fmt = (formatEl && formatEl.value) || "excel";
      statusEl.textContent = "正在提取全部表格...";

      sendToActiveTab({ action: "extractTableData" }, function (r) {
        var meta = null;
        var tables = tableData;
        if (r.ok && r.resp && r.resp.success) {
          tables = r.resp.data || [];
          meta = r.resp.meta || null;
          tableData = tables;
          updateTableCount();
        }

        var check = validateTablesBeforeExport(tables, fmt);
        if (!check.ok) {
          statusEl.textContent = check.reason;
          safeConsole("error", [
            "[form-exporter] exportAll blocked",
            { reason: check.reason, fmt: fmt, meta: meta, summary: summarizeTables(tables) },
          ]);
          return;
        }

        (async function () {
          try {
            await exportAllTables(tables, fmt, meta);
            statusEl.textContent = "导出全部表格成功！";
          } catch (e) {
            statusEl.textContent = "导出失败: " + String(e && e.message ? e.message : e);
            safeConsole("error", ["[form-exporter] exportAll error", e]);
          }
        })();
      });
    });
  }

  // 自动翻页按钮
  autoPaginationBtn.addEventListener("click", function () {
    if (!currentTabId) {
      statusEl.textContent = "无法获取当前标签页";
      return;
    }

    // 禁用开始按钮，显示停止按钮
    autoPaginationBtn.disabled = true;
    stopPaginationBtn.classList.remove("hidden");
    progressInfo.classList.remove("hidden");
    isCollecting = true;
    statusEl.textContent = "正在自动翻页收集数据...";

    // 发送启动自动翻页的消息
    chrome.tabs.sendMessage(
      currentTabId,
      { action: "startAutoPagination" },
      function (response) {
        if (!response || !response.success) {
          statusEl.textContent = "启动失败: " + (response?.error || "未知错误");
          resetUI();
        }
      }
    );
  });

  // 停止按钮
  stopPaginationBtn.addEventListener("click", function () {
    if (!currentTabId) return;
    isCollecting = false;

    chrome.tabs.sendMessage(
      currentTabId,
      { action: "stopAutoPagination" },
      function () {
        chrome.tabs.sendMessage(
          currentTabId,
          { action: "getStoredData" },
          function (response) {
            var tables =
              response && response.success && response.data
                ? response.data
                : [];
            try {
              var check = validateTablesBeforeExport(tables, "excel");
              debugLog("export.stopAndExport.start", {
                summary: summarizeTables(tables),
              });
              if (!check.ok) {
                statusEl.textContent = check.reason;
                safeConsole("error", [
                  "[form-exporter] stop export blocked",
                  { reason: check.reason, summary: summarizeTables(tables) },
                ]);
                resetUI();
                return;
              }
              exportAsExcel(tables, true);
              var totalRows = tables.reduce(function (sum, t) {
                return sum + (t.rows ? t.rows.length : 0);
              }, 0);
              collectedRowsEl.textContent = totalRows;
              statusEl.textContent =
                "已停止自动翻页，已导出 " + totalRows + " 行数据";
            } catch (error) {
              statusEl.textContent =
                "导出失败: " +
                (error && error.message ? error.message : String(error));
            }
            chrome.tabs.sendMessage(currentTabId, {
              action: "clearStoredData",
            });
            resetUI();
          }
        );
      }
    );
  });

  function resetUI() {
    autoPaginationBtn.disabled = false;
    stopPaginationBtn.classList.add("hidden");
    progressInfo.classList.add("hidden");
  }

  // 监听来自 background 的消息（自动翻页进度）
  chrome.runtime.onMessage.addListener(function (
    message,
    sender,
    sendResponse
  ) {
    if (!isCollecting) return;
    if (message.type === "autoPaginationProgress") {
      // 更新进度
      var data = message.data;
      currentPageEl.textContent = data.page || "?";
      statusEl.textContent = "正在收集第 " + data.page + " 页数据...";

      // 获取当前已收集的行数
      if (currentTabId) {
        chrome.tabs.sendMessage(
          currentTabId,
          { action: "getStoredData" },
          function (response) {
            if (response && response.success && response.data) {
              var totalRows = response.data.reduce(function (sum, t) {
                return sum + (t.rows ? t.rows.length : 0);
              }, 0);
              collectedRowsEl.textContent = totalRows;
            }
          }
        );
      }
    } else if (message.type === "autoPaginationComplete") {
      // 完成，导出数据
      var result = message.data;
      statusEl.textContent =
        "收集完成！共 " + result.totalPages + " 页，正在导出...";

      try {
        var fmt = (formatEl && formatEl.value) || "excel";
        // 自动翻页模式：强制合并到单个 sheet（传入 true）
        if (fmt === "excel") exportAsExcel(result.tables, true);
        else if (fmt === "csv") exportAsCSV(result.tables, true);
        else if (fmt === "json") exportAsJSON(result.tables, true);

        // 计算总行数
        var totalRows = result.tables.reduce(function (sum, t) {
          return sum + (t.rows ? t.rows.length : 0);
        }, 0);
        collectedRowsEl.textContent = totalRows;

        statusEl.textContent =
          "导出成功！共 " + result.totalPages + " 页，" + totalRows + " 行数据";

        // 清空 localStorage 中的缓存数据
        chrome.tabs.sendMessage(currentTabId, { action: "clearStoredData" });
      } catch (error) {
        statusEl.textContent = "导出失败: " + error.message;
        console.error("导出错误:", error);
      }

      isCollecting = false;
      resetUI();
    } else if (message.type === "autoPaginationError") {
      statusEl.textContent = "出错: " + message.error;
      isCollecting = false;
      resetUI();
    }
  });
});
