## Task 4：popup 支持“一键导出全部表格” + 多 sheet + 收集/导出进度描述

### 目标
- popup 中无需选择即可“一键导出全部表格”：
  - **每个表格一个 sheet**
  - sheet 名可读，且避免重名
  - sheet 顶部增加描述行（例如：页面标题、URL、表格类型、序号）
- 自动翻页/批量导出场景：
  - 显示“当前正在收集哪个表格/第几个表格”

### 实施思路
- `src/popup.js`：
  - 新增「导出全部表格」按钮
  - 调用 `extractTableData` 拿到全部 tables
  - 逐个构建 AOA：`[descRow] + [headers] + rows`
  - 以 `safeSheetName(title|id|index)` 生成 sheetName
  - 导出前后更新 UI：当前处理表格 index / 总数

### 验证方式
- 页面存在多个表格：
  - 一键导出生成多 sheet
  - 每个 sheet 有描述行/表头/数据
  - UI 能显示当前处理进度


