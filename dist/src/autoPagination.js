/* eslint-disable */
/**
 * 自动翻页模块
 * 功能：自动点击下一页按钮，收集所有页面的表格数据并导出
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AutoPagination = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  // LocalStorage 键名
  var STORAGE_KEY = "table_pagination_data";
  var STORAGE_META_KEY = "table_pagination_meta";

  /**
   * 查找分页组件的"下一页"按钮
   * 支持 Ant Design、Element UI，以及常见自定义分页（基于“下一页/Next/data-index/共N页”等特征）
   */
  function normalizeText(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  }

  function isElementDisabled(el) {
    if (!el) return true;
    try {
      if (el.disabled) return true;
      var aria = el.getAttribute && el.getAttribute("aria-disabled");
      if (aria === "true") return true;
      var cls = (el.className || "").toLowerCase();
      if (cls.indexOf("disabled") >= 0) return true;
      if (cls.indexOf("notallowed") >= 0) return true;
      if (cls.indexOf("not_allowed") >= 0) return true;
      if (cls.indexOf("notallowed_prev") >= 0) return true;
      if (cls.indexOf("notallowed_next") >= 0) return true;
      var style = el.style;
      if (style && (style.pointerEvents === "none" || style.display === "none"))
        return true;
    } catch (_) {}
    return false;
  }

  function getTotalPages() {
    // 常见中文：共3页
    try {
      var sum = document.querySelector(".pag-sum");
      if (sum) {
        var m = normalizeText(sum.textContent).match(/共\s*(\d+)\s*页/);
        if (m) return parseInt(m[1], 10);
      }
    } catch (_) {}
    // 兜底：全文扫描（避免太重，只取前 50 个候选）
    try {
      var candidates = document.querySelectorAll(".pag-sum, [class*='pag'], [class*='page'], [class*='paging']");
      for (var i = 0; i < Math.min(candidates.length, 50); i++) {
        var t = normalizeText(candidates[i].textContent);
        var mm = t.match(/共\s*(\d+)\s*页/);
        if (mm) return parseInt(mm[1], 10);
      }
    } catch (_) {}
    return null;
  }

  function findNextButton() {
    // Ant Design 分页：.ant-pagination-next
    var antdNext = document.querySelector(".ant-pagination-next");
    if (antdNext) {
      return {
        button: antdNext,
        type: "antd",
        isDisabled:
          antdNext.classList.contains("ant-pagination-disabled") ||
          isElementDisabled(antdNext) ||
          !!(antdNext.querySelector && antdNext.querySelector("button[disabled]")),
      };
    }

    // Element UI 分页：.btn-next
    var elNext = document.querySelector(".el-pagination .btn-next, .btn-next");
    if (elNext) {
      return {
        button: elNext,
        type: "element-ui",
        isDisabled:
          elNext.getAttribute("disabled") === "disabled" || isElementDisabled(elNext),
      };
    }

    // 自定义分页（示例：.paging__btn__next + “下一页” + data-index）
    var customNext = null;
    try {
      customNext = document.querySelector(
        ".paging .paging__btn__next, .paging__btn__next, .page-next .paging__btn__next"
      );
    } catch (_) {}
    if (customNext) {
      var label = normalizeText(customNext.textContent);
      var looksLikeNext =
        label.indexOf("下一页") >= 0 ||
        label.toLowerCase() === "next" ||
        (customNext.getAttribute &&
          normalizeText(customNext.getAttribute("aria-label")).toLowerCase() ===
            "next");
      if (looksLikeNext) {
        return {
          button: customNext,
          type: "custom",
          isDisabled: isElementDisabled(customNext),
        };
      }
    }

    // 通用分页按钮（备用方案）
    var genericNext = document.querySelector('[aria-label="Next"]');
    if (genericNext) {
      return {
        button: genericNext,
        type: "generic",
        isDisabled:
          genericNext.disabled || genericNext.classList.contains("disabled"),
      };
    }

    // 兜底：在疑似分页容器里按文本找“下一页/Next”
    try {
      var containers = document.querySelectorAll(
        ".pagination, .paging, [class*='pagination'], [class*='paging'], [class*='pager'], [class*='page-']"
      );
      for (var c = 0; c < Math.min(containers.length, 20); c++) {
        var btns = containers[c].querySelectorAll("a,button,[role='button']");
        for (var b = 0; b < Math.min(btns.length, 200); b++) {
          var bt = btns[b];
          var tt = normalizeText(bt.textContent).toLowerCase();
          if (tt === "下一页" || tt === "next" || tt.indexOf("下一页") >= 0) {
            return {
              button: bt,
              type: "generic-text",
              isDisabled: isElementDisabled(bt),
            };
          }
        }
      }
    } catch (_) {}

    return null;
  }

  /**
   * 检测当前是否为第一页
   */
  function isFirstPage() {
    // Ant Design：检查"上一页"按钮是否禁用
    var antdPrev = document.querySelector(".ant-pagination-prev");
    if (antdPrev) {
      return (
        antdPrev.classList.contains("ant-pagination-disabled") ||
        isElementDisabled(antdPrev) ||
        !!(antdPrev.querySelector && antdPrev.querySelector("button[disabled]"))
      );
    }

    // Element UI：检查"上一页"按钮是否禁用
    var elPrev = document.querySelector(".el-pagination .btn-prev, .btn-prev");
    if (elPrev) {
      return elPrev.classList.contains("disabled") || isElementDisabled(elPrev);
    }

    // 通用：检查当前页码是否为 1
    var activePageAntd = document.querySelector(
      ".ant-pagination-item-active"
    );
    if (activePageAntd) {
      return activePageAntd.textContent.trim() === "1";
    }

    var activePageEl = document.querySelector(
      ".el-pagination .is-active, .el-pager .is-active, .number.is-active"
    );
    if (activePageEl) {
      return activePageEl.textContent.trim() === "1";
    }

    // 自定义分页：active + data-index
    try {
      var customActive = document.querySelector(
        ".paging a.active[data-index], .paging a.active, a.active[data-index]"
      );
      if (customActive) {
        var idx = customActive.getAttribute("data-index");
        if (idx) return parseInt(idx, 10) === 1;
        var t = normalizeText(customActive.textContent);
        if (/^\d+$/.test(t)) return parseInt(t, 10) === 1;
      }
    } catch (_) {}

    return true; // 默认认为是第一页
  }

  /**
   * 获取当前页码
   */
  function getCurrentPage() {
    // Ant Design
    var antdActive = document.querySelector(".ant-pagination-item-active");
    if (antdActive) {
      return parseInt(antdActive.textContent.trim(), 10);
    }

    // Element UI
    var elActive = document.querySelector(
      ".el-pagination .el-pager .is-active, .el-pager .is-active, .number.is-active"
    );
    if (elActive) {
      return parseInt(elActive.textContent.trim(), 10);
    }

    // 自定义分页：active + data-index / 文本数字
    try {
      var customActive = document.querySelector(
        ".paging a.active[data-index], .paging a.active, a.active[data-index]"
      );
      if (customActive) {
        var idx = customActive.getAttribute("data-index");
        if (idx) return parseInt(idx, 10);
        var t = normalizeText(customActive.textContent);
        if (/^\d+$/.test(t)) return parseInt(t, 10);
      }
    } catch (_) {}

    return 1;
  }

  /**
   * 提取表格数据（使用已有的 TableExtractor）
   */
  function extractTableData() {
    if (typeof self.TableExtractor !== "undefined") {
      return self.TableExtractor.extractAllTables(document);
    }
    return [];
  }

  /**
   * 保存表格数据到 localStorage
   * @param {boolean} isFirst 是否为第一页（需要保存表头）
   */
  function saveTableData(isFirst) {
    var tables = extractTableData();
    if (!tables || tables.length === 0) return;

    var currentPage = getCurrentPage();
    var storedData = localStorage.getItem(STORAGE_KEY);
    var existingData = {};
    if (storedData) {
      try {
        existingData = JSON.parse(storedData) || {};
      } catch (_) {
        existingData = {};
      }
    }

    tables.forEach(function (table) {
      var tableId = table.id || "table_" + Math.floor(Math.random() * 1e6);

      if (!existingData[tableId]) {
        // 第一次遇到这个表格，初始化
        existingData[tableId] = {
          id: tableId,
          sourceType: table.sourceType,
          framework: table.framework,
          headers: isFirst ? table.headers : [],
          rows: [],
          pages: [],
        };
      }

      // 保存当前页的数据
      if (isFirst && table.headers && table.headers.length > 0) {
        existingData[tableId].headers = table.headers;
      }

      if (table.rows && table.rows.length > 0) {
        var newRows = table.rows;
        if (!isFirst && existingData[tableId].rows.length > 0) {
          var acc = existingData[tableId].rows;
          var maxOverlap = Math.min(acc.length, newRows.length, 5);
          for (var ovl = maxOverlap; ovl > 0; ovl--) {
            var tailMatch = true;
            for (var k = 0; k < ovl; k++) {
              if (rowFingerprint(acc[acc.length - ovl + k]) !== rowFingerprint(newRows[k])) {
                tailMatch = false;
                break;
              }
            }
            if (tailMatch) {
              newRows = newRows.slice(ovl);
              break;
            }
          }
        }
        existingData[tableId].rows = existingData[tableId].rows.concat(newRows);
        existingData[tableId].pages.push({
          page: currentPage,
          rowCount: newRows.length,
        });
      }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(existingData));

    // 保存元数据
    var meta = {
      lastPage: currentPage,
      lastUpdate: new Date().toISOString(),
      tableCount: Object.keys(existingData).length,
    };
    localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));

    return existingData;
  }

  /**
   * 获取存储的所有表格数据
   */
  function getAllStoredData() {
    var storedData = localStorage.getItem(STORAGE_KEY);
    if (!storedData) return null;

    var data = null;
    try {
      data = JSON.parse(storedData);
    } catch (_) {
      return null;
    }
    if (!data || typeof data !== "object") return null;
    // 转换为数组格式
    return Object.keys(data).map(function (key) {
      return data[key];
    });
  }

  /**
   * 清空存储的数据
   */
  function clearStoredData() {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_META_KEY);
  }

  /**
   * 等待一段时间（带抖动）
   * @param {number} baseMs 基础等待时间（毫秒）
   * @param {number} jitterMs 抖动范围（毫秒）
   */
  function waitWithJitter(baseMs, jitterMs) {
    var jitter = Math.random() * jitterMs;
    var totalMs = baseMs + jitter;
    return new Promise(function (resolve) {
      setTimeout(resolve, totalMs);
    });
  }

  /**
   * 等待表格数据加载完成
   * 通过检测 loading 状态或 DOM 变化
   */
  function waitForTableLoad() {
    return new Promise(function (resolve) {
      // 检查 loading 状态
      function checkLoading() {
        // Ant Design loading
        var antdLoading = document.querySelector(
          ".ant-table-wrapper .ant-spin-spinning"
        );
        if (antdLoading) {
          setTimeout(checkLoading, 100);
          return;
        }

        // Element UI loading
        var elLoading = document.querySelector(".el-table .el-loading-mask");
        if (elLoading && elLoading.style.display !== "none") {
          setTimeout(checkLoading, 100);
          return;
        }

        // 等待额外 200ms 确保数据渲染完成
        setTimeout(resolve, 200);
      }

      checkLoading();
    });
  }

  function getTableSignature() {
    try {
      var t = document.querySelector("table");
      if (!t) return "";
      var scope = t.querySelector("tbody") || t;
      var rows = scope.querySelectorAll("tr");
      if (!rows.length) return "";
      var sig = "n=" + rows.length + "|";
      sig += normalizeText(rows[0].textContent).slice(0, 120) + "|";
      if (rows.length > 1) {
        sig += normalizeText(rows[rows.length - 1].textContent).slice(0, 120) + "|";
      }
      return sig;
    } catch (_) {}
    return "";
  }

  function rowFingerprint(row) {
    if (!row) return "";
    if (Array.isArray(row)) {
      return row.slice(0, 6).map(function (v) { return String(v == null ? "" : v); }).join("|");
    }
    return "";
  }

  function waitForPageChange(prevPage, prevSig) {
    return new Promise(function (resolve) {
      var start = Date.now();
      (function poll() {
        var nowPage = getCurrentPage();
        var nowSig = getTableSignature();
        if ((nowPage && nowPage !== prevPage) || (prevSig && nowSig !== prevSig)) {
          resolve(true);
          return;
        }
        if (Date.now() - start > 8000) {
          resolve(false);
          return;
        }
        setTimeout(poll, 100);
      })();
    });
  }

  /**
   * 点击下一页按钮
   */
  function clickNextButton(nextInfo) {
    if (!nextInfo || !nextInfo.button) return false;

    try {
      var el = nextInfo.button;
      // 兼容 AntD：next 可能是 li，真正可点击的是内部 button/a
      try {
        if (
          el &&
          el.tagName &&
          String(el.tagName).toLowerCase() === "li" &&
          el.querySelector
        ) {
          var inner = el.querySelector("button,a,[role='button']");
          if (inner) el = inner;
        }
      } catch (_) {}

      // 避免 <a href="javascript:..."> 触发 CSP 拦截：临时 preventDefault，但不阻断框架 onClick
      var needsPreventDefault = false;
      try {
        if (el && el.tagName && String(el.tagName).toLowerCase() === "a") {
          var href = el.getAttribute && el.getAttribute("href");
          if (
            href &&
            String(href).trim().toLowerCase().indexOf("javascript:") === 0
          ) {
            needsPreventDefault = true;
          }
        }
      } catch (_) {}

      var preventer = null;
      if (needsPreventDefault && el && el.addEventListener) {
        preventer = function (e) {
          try {
            if (e && e.preventDefault) e.preventDefault();
          } catch (_) {}
        };
        // capture=true 保证能拦住默认导航，但不 stopPropagation（让页面 onClick 正常执行）
        el.addEventListener("click", preventer, true);
      }

      try {
        if (el && typeof el.click === "function") {
          el.click();
        } else {
          // fallback：模拟真实点击
          var event = new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window,
          });
          el.dispatchEvent(event);
        }
      } finally {
        if (preventer && el && el.removeEventListener) {
          el.removeEventListener("click", preventer, true);
        }
      }
      return true;
    } catch (e) {
      console.error("点击下一页失败:", e);
      return false;
    }
  }

  /**
   * 自动翻页并收集所有数据
   * @param {function} onProgress 进度回调
   * @param {function} onComplete 完成回调
   * @param {function} onError 错误回调
   */
  async function startAutoPagination(onProgress, onComplete, onError) {
    try {
      // 清空之前的数据
      clearStoredData();
      stopFlag = false;

      // 注意：用户可能从第 N 页开始点击“自动翻页导出”
      // 本次导出的“起始页”必须写入表头；后续页只追加 rows，不重复写表头
      var currentPage = getCurrentPage() || 1;

      // 保存起始页数据（强制保存表头）
      saveTableData(true);
      if (onProgress) onProgress({ page: currentPage, isFirst: true });

      // 开始翻页循环
      while (true) {
        if (stopFlag) {
          console.log("已手动停止，结束自动翻页");
          break;
        }
        var nextInfo = findNextButton();
        var totalPages = getTotalPages();

        // 检查是否为最后一页
        if (
          (totalPages && currentPage >= totalPages) ||
          !nextInfo ||
          nextInfo.isDisabled
        ) {
          console.log("已到达最后一页，页码:", currentPage);
          break;
        }

        // 等待随机时间（500-600ms）
        await waitWithJitter(500, 100);
        if (stopFlag) {
          console.log("停止信号，取消下一页点击");
          break;
        }

        var prevPage = getCurrentPage();
        var prevSig = getTableSignature();

        // 点击下一页
        var clicked = clickNextButton(nextInfo);
        if (!clicked) {
          throw new Error("点击下一页失败");
        }

        // 等待页码/表格发生变化（自定义分页通常没有 loading）
        await waitForPageChange(prevPage, prevSig);

        // 等待表格加载（如有 loading 指示）
        await waitForTableLoad();

        var observedPage = getCurrentPage();
        if (observedPage && observedPage !== prevPage) {
          currentPage = observedPage;
        } else {
          currentPage++;
        }

        // 保存当前页数据（不保存表头）
        saveTableData(false);

        if (onProgress) onProgress({ page: currentPage, isFirst: false });

        console.log("已收集第", currentPage, "页数据");
      }

      // 获取所有收集的数据
      var allData = getAllStoredData();

      if (!allData || allData.length === 0) {
        throw new Error("未收集到任何数据");
      }

      console.log("数据收集完成，共", currentPage, "页");

      if (onComplete) {
        onComplete({
          totalPages: currentPage,
          tables: allData,
        });
      }

      return allData;
    } catch (error) {
      console.error("自动翻页出错:", error);
      if (onError) onError(error);
      throw error;
    }
  }

  /**
   * 停止自动翻页（用于用户中断）
   */
  var stopFlag = false;
  function stopAutoPagination() {
    stopFlag = true;
  }

  return {
    startAutoPagination: startAutoPagination,
    stopAutoPagination: stopAutoPagination,
    findNextButton: findNextButton,
    isFirstPage: isFirstPage,
    getCurrentPage: getCurrentPage,
    saveTableData: saveTableData,
    getAllStoredData: getAllStoredData,
    clearStoredData: clearStoredData,
  };
});
