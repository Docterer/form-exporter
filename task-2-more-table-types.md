## Task 2：支持更多表格类型（扩展识别与提取）

### 目标
- 在现有（Ant Design / Element UI / HTML Table / ARIA Grid）的基础上，支持更多常见表格组件。
- 仍遵循：**只提取主滚动区域**、尽可能排除固定列/装饰表格/重复内部表格。

### 候选支持范围（优先级）
- React：
  - Material UI Table（纯 table）
  - Material UI DataGrid（虚拟化 + aria grid）
- Vue：
  - Vuetify data-table（常见结构）
- 其它：
  - Bootstrap Table（标准 table）
  - AG Grid（aria + div grid）

### 实施思路
- 将 `src/tableExtractor.js` 进一步“注册式”改造：
  - `detectors[]`：识别容器（by class/role）
  - `extractors[]`：给定容器提取 headers/rows
  - 在 `extractAllTables` 中按优先级跑 detectors，避免重复提取

### 验证方式
- 为每种新增类型准备最小 DOM fixture（tests + 文档）。
- 在真实页面手测：多表格、固定列、分页、虚拟滚动等典型场景。


