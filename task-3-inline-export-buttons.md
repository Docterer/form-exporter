## Task 3：页面内多表格「表头右上角」注入【导出】按钮（不同颜色，选择性导出）

### 目标
- 一个 HTML 页面存在多个表格时：
  - 在每个表格的表头右上角插入【导出】按钮
  - 不同表格按钮颜色不同
  - 点击按钮只导出对应表格

### 实施思路
- 新增 `src/injectButtons.js`（并在 `manifest.json` 的 content_scripts 注入，或由 `content.js` 动态注入）：
  - 扫描可识别表格容器（`.ant-table` / `.el-table` / `table` / `[role=grid]` 等）
  - 计算每个表格“表头区域”容器并插入按钮
  - 按表格 index 生成颜色（HSL）
  - 按钮点击 → `chrome.runtime.sendMessage({action:'exportTableById', tableId})`
- `src/content.js` 处理 `exportTableById`：
  - 找到对应容器，调用 `TableExtractor.extractFromElement(container)` → 回传数据给 popup 或直接触发下载（优先复用 popup 的导出逻辑）。

### UI 约束
- 按钮应：
  - 不遮挡表头内容
  - 有 hover/active 状态
  - 兼容深色背景（尽量用边框/阴影）

### 验证方式
- 页面有 2-5 个表格时：
  - 每个表格右上角出现按钮且颜色不同
  - 点击按钮只导出该表格数据


