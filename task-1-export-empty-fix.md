## Task 1：导出为空/偶发报错兜底 + 诊断日志（最高优先级）

### 背景问题
- 页面表格有数据，但点击弹窗「导出当前页」后导出的 Excel 打开为空。
- 偶发页面报错，且缺少足够日志定位问题。

### 目标
- 导出前做**强兜底**：不再生成“空 Excel”，并给出明确提示。
- 打通端到端诊断：popup/content/extractor 输出结构化日志，方便你后续把 Console 日志发我定位。

### 已实现（本次完成）
- **popup 端导出强校验**
  - 导出前校验 `tables`、`headers/rows`、以及生成的 AOA 是否有有效单元格。
  - `XLSX` 未加载时直接提示并阻断导出（避免“导出成功但文件空/报错”）。
- **导出前“重新提取一次表格数据”**
  - 每次点击「导出当前页」都会重新向 content script 请求 `extractTableData`，避免 popup 打开后页面数据变化导致导出为空。
  - 兼容 content script 未注入/页面限制：检测 `chrome.runtime.lastError`，并回退使用缓存数据（同时输出诊断日志）。
- **Debug 开关**
  - popup 增加 Debug 复选框，开启后输出详细提取/导出日志。
  - 通过消息 `setDebug` 同步到 content script，并写入 `self.__FORM_EXPORTER_DEBUG__`，让提取模块按需打印。
- **content.js 诊断 meta**
  - `extractTableData` 响应增加 `meta`：`href/title`、以及按 `sourceType` 的计数。
  - 捕获 TableExtractor 抛错并返回 `errorStack`，方便定位偶发报错。
- **tableExtractor 可控 debug**
  - 默认不刷屏，只有 `__FORM_EXPORTER_DEBUG__=true` 才会打印 Element UI 选择器命中等细节。

### 涉及文件
- `public/popup.html`：新增 Debug 开关 UI（并修复可访问性 label）
- `src/popup.js`：兜底校验/结构化日志/导出前重新提取/lastError 处理
- `src/content.js`：返回 meta + errorStack；新增 setDebug
- `src/tableExtractor.js`：debug 可控化（基于 `self.__FORM_EXPORTER_DEBUG__`）

### 验证步骤（你本地）
1. 重新加载插件：`chrome://extensions/` → 重新加载。
2. 打开有表格数据的页面。
3. 打开插件弹窗，勾选 Debug。
4. 点击「导出当前页」。
5. 若仍为空：把 Console 中 `[form-exporter]` 开头的日志完整复制给我（尤其是 export blocked / extractTableData meta / errorStack）。

### 后续（若仍有问题需要你补充）
- 提供 Console 报错堆栈 或 `TableExtractor.extractAllTables(document)` 输出（任一即可）。


