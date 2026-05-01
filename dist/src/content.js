/* eslint-disable */
(function () {
  function safeRespond(sendResponse, payload) {
    try {
      sendResponse(payload);
    } catch (e) {
      try {
        console.error("响应消息失败", e);
      } catch (_) {}
    }
  }

  // 自动翻页状态
  var autoPaginationRunning = false;
  var debugEnabled = false;

  function getMeta() {
    var href = "";
    var title = "";
    try {
      href = String(location && location.href ? location.href : "");
    } catch (_) {}
    try {
      title = String(document && document.title ? document.title : "");
    } catch (_) {}
    return { href: href, title: title };
  }

  function tableKey(t) {
    if (!t) return "";
    return [t.id || "", t.framework || "", t.sourceType || ""].join("::");
  }

  function mergeDeepTables(domTables, deepTables) {
    if (!deepTables || !deepTables.length) return domTables || [];
    var byKey = {};
    (deepTables || []).forEach(function (t) {
      var key = tableKey(t);
      if (!byKey[key]) byKey[key] = [];
      byKey[key].push(t);
    });
    var merged = (domTables || []).map(function (t) {
      var key = tableKey(t);
      var bucket = byKey[key];
      if (bucket && bucket.length) return bucket.shift();
      return t;
    });
    Object.keys(byKey).forEach(function (key) {
      byKey[key].forEach(function (t) { merged.push(t); });
    });
    return merged;
  }

  function requestDeepTables(timeoutMs) {
    return new Promise(function (resolve) {
      if (typeof window === "undefined" || !window.dispatchEvent || !window.addEventListener) {
        resolve([]);
        return;
      }
      var requestId = "fe_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
      var done = false;
      var timer = null;
      function finish(tables) {
        if (done) return;
        done = true;
        try {
          window.removeEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", onResponse);
        } catch (_) {}
        if (timer) clearTimeout(timer);
        resolve(tables || []);
      }
      function onResponse(event) {
        var detail = event && event.detail;
        if (!detail || detail.requestId !== requestId) return;
        finish(detail.tables || []);
      }
      try {
        window.addEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", onResponse);
        timer = setTimeout(function () {
          finish([]);
        }, timeoutMs || 250);
        window.dispatchEvent(
          new CustomEvent("__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__", {
            detail: { requestId: requestId },
          })
        );
      } catch (_) {
        finish([]);
      }
    });
  }

  chrome.runtime.onMessage.addListener(function (
    request,
    sender,
    sendResponse
  ) {
    function safeSend(msg) {
      try {
        chrome.runtime.sendMessage(msg, function () {
          // popup 不存在/无接收端时会触发 lastError；这里吞掉，避免控制台 Uncaught
          try {
            void chrome.runtime.lastError;
          } catch (_) {}
        });
      } catch (_) {}
    }
    try {
      if (request && request.action === "extractTableData") {
        var meta = getMeta();
        var tables = [];
        try {
          tables =
            self.TableExtractor && self.TableExtractor.extractAllTables
              ? self.TableExtractor.extractAllTables(document)
              : [];
        } catch (e) {
          safeRespond(sendResponse, {
            success: false,
            error: String(e && e.message ? e.message : e),
            errorStack: String(e && e.stack ? e.stack : ""),
            meta: meta,
          });
          return true;
        }
        requestDeepTables(300).then(function (deepTables) {
          tables = mergeDeepTables(tables, deepTables);

          // 简单统计，帮助定位“导出为空”
          var counts = {
            antd: 0,
            element: 0,
            html: 0,
            aria: 0,
            deep: 0,
            unknown: 0,
          };
          for (var i = 0; i < tables.length; i++) {
            var t = tables[i] || {};
            var st = t.sourceType || "";
            if (st === "antd-table") counts.antd++;
            else if (st === "element-ui-table") counts.element++;
            else if (st === "html-table") counts.html++;
            else if (st === "aria-grid") counts.aria++;
            else if (t.deepExtracted) counts.deep++;
            else counts.unknown++;
          }

          safeRespond(sendResponse, {
            success: true,
            data: tables,
            meta: {
              href: meta.href,
              title: meta.title,
              counts: counts,
              debugEnabled: debugEnabled,
            },
          });
        });
      } else if (request && request.action === "extractFormData") {
        var data =
          self.FormExtractor && self.FormExtractor.extractAllForms
            ? self.FormExtractor.extractAllForms(document)
            : [];
        safeRespond(sendResponse, { success: true, data: data });
      } else if (request && request.action === "startAutoPagination") {
        // 启动自动翻页
        if (autoPaginationRunning) {
          safeRespond(sendResponse, {
            success: false,
            error: "自动翻页已在运行中",
          });
          return true;
        }

        if (!self.AutoPagination) {
          safeRespond(sendResponse, {
            success: false,
            error: "AutoPagination 模块未加载",
          });
          return true;
        }

        autoPaginationRunning = true;

        // 启动自动翻页
        self.AutoPagination.startAutoPagination(
          function onProgress(info) {
            // 发送进度更新
            safeSend({
              type: "autoPaginationProgress",
              data: info,
            });
          },
          function onComplete(result) {
            autoPaginationRunning = false;
            // 发送完成消息
            safeSend({
              type: "autoPaginationComplete",
              data: result,
            });
          },
          function onError(error) {
            autoPaginationRunning = false;
            // 发送错误消息
            safeSend({
              type: "autoPaginationError",
              error: String(error),
            });
          }
        );

        safeRespond(sendResponse, { success: true, message: "自动翻页已启动" });
      } else if (request && request.action === "stopAutoPagination") {
        // 停止自动翻页
        if (self.AutoPagination) {
          self.AutoPagination.stopAutoPagination();
          autoPaginationRunning = false;
          safeRespond(sendResponse, {
            success: true,
            message: "已停止自动翻页",
          });
        } else {
          safeRespond(sendResponse, {
            success: false,
            error: "AutoPagination 模块未加载",
          });
        }
      } else if (request && request.action === "setDebug") {
        debugEnabled = !!(request && request.enabled);
        try {
          self.__FORM_EXPORTER_DEBUG__ = debugEnabled;
        } catch (_) {}
        safeRespond(sendResponse, { success: true, enabled: debugEnabled });
      } else if (request && request.action === "getStoredData") {
        // 获取存储的数据
        if (self.AutoPagination) {
          var data = self.AutoPagination.getAllStoredData();
          safeRespond(sendResponse, { success: true, data: data });
        } else {
          safeRespond(sendResponse, {
            success: false,
            error: "AutoPagination 模块未加载",
          });
        }
      } else if (request && request.action === "clearStoredData") {
        // 清空存储的数据
        if (self.AutoPagination) {
          self.AutoPagination.clearStoredData();
          safeRespond(sendResponse, { success: true, message: "数据已清空" });
        } else {
          safeRespond(sendResponse, {
            success: false,
            error: "AutoPagination 模块未加载",
          });
        }
      }
    } catch (err) {
      try {
        console.error("处理消息失败", err);
      } catch (_) {}
      safeRespond(sendResponse, { success: false, error: String(err) });
    }
    return true;
  });

  // 右键拖拽框选表格：粗略框选后自动吸附整张表，并复用单表导出/分页导出逻辑。
  // TableButtonInjector 仍作为导出服务模块加载，但不再主动向页面表格注入可见按钮。
  try {
    if (self.TableSelectionOverlay && self.TableSelectionOverlay.install) {
      self.TableSelectionOverlay.install(document);
    }
  } catch (e2) {
    try {
      console.warn("TableSelectionOverlay 安装失败", e2);
    } catch (_) {}
  }
})();
