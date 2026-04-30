# Element UI 表格识别调试指南

## 🐛 已修复的问题

### 问题 1：collectedRows 一直显示 0

**原因**：进度更新时没有读取 localStorage 中的累计数据

**修复**：在 `autoPaginationProgress` 消息处理中添加了实时查询 localStorage 的逻辑

```javascript
if (message.type === "autoPaginationProgress") {
  // 获取当前已收集的行数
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
```

### 问题 2：Element UI 表格识别增强

**增强内容**：

1. **添加备用选择器**

   - 表头：`th .cell` → 备用 `th`
   - 数据行：`td .cell` → 备用 `td`
   - 表体：`.el-table__body tr` → 备用 `tbody tr`

2. **增加详细日志**
   - 表头包装器数量
   - 表体包装器数量
   - 找到的数据行数
   - 提取的表头内容
   - 最终提取的行数

## 🔍 调试方法

### 1. 打开开发者工具

在测试页面按 `F12` 打开 Console

### 2. 查看日志输出

**识别阶段**：

```
[TableExtractor] 找到 Element UI 表格数量: 1
[Element UI] 找到表头包装器数量: 1 (或更多)
[Element UI] 找到主表头包装器
[Element UI] 提取表头: ["列1", "列2", "列3", ...]
[Element UI] 找到表体包装器数量: 1 (或更多)
[Element UI] 找到主表体包装器
[Element UI] 找到数据行数: 20
[Element UI] 提取数据行数: 20
[TableExtractor] Element UI 表格提取结果: {id: "element_123", headers: [...], rowCount: 20}
```

### 3. 常见问题诊断

#### 问题 A：找不到表格

```
[TableExtractor] 找到 Element UI 表格数量: 0
```

**原因**：页面没有使用 Element UI，或使用了自定义类名

**解决**：

1. 检查页面 DOM，确认是否有 `.el-table` 类
2. 如果使用了其他类名，需要修改选择器

#### 问题 B：找不到表头

```
[Element UI] 找到表头包装器数量: 0
```

**原因**：表格结构与预期不同

**排查步骤**：

1. 在 Console 执行：
   ```javascript
   document.querySelectorAll(".el-table__header-wrapper");
   ```
2. 检查返回结果
3. 查看 Elements 面板中的 DOM 结构

#### 问题 C：表头为空

```
[Element UI] 提取表头: []
```

**原因**：表头单元格选择器不匹配

**排查步骤**：

1. 检查表头 DOM 结构：
   ```javascript
   var header = document.querySelector(".el-table__header-wrapper");
   console.log(header.querySelectorAll("th .cell")); // 主选择器
   console.log(header.querySelectorAll("th")); // 备用选择器
   ```
2. 如果两者都为空，说明 DOM 结构特殊，需要自定义选择器

#### 问题 D：找不到数据行

```
[Element UI] 找到数据行数: 0
```

**原因**：表体选择器不匹配

**排查步骤**：

1. 检查表体 DOM 结构：
   ```javascript
   var body = document.querySelector(".el-table__body-wrapper");
   console.log(body.querySelectorAll(".el-table__body tr")); // 主选择器
   console.log(body.querySelectorAll("tbody tr")); // 备用选择器
   ```

#### 问题 E：固定列被提取

```
[Element UI] 找到表头包装器数量: 3
```

**说明**：可能有左固定、中间主表、右固定三个表头

**确认**：查看日志中是否有"找到主表头包装器"

- 如果有，说明过滤逻辑正常
- 如果没有，说明所有表头都在固定列内（特殊情况）

## 🧪 测试步骤

### 测试 1：常规 Element UI 表格

**测试页面**：Element UI 官方文档的表格示例

- https://element.eleme.cn/#/zh-CN/component/table

**操作**：

1. 打开测试页面
2. 打开 Console（F12）
3. 点击插件图标 → "导出当前页"
4. 查看 Console 日志

**预期结果**：

```
[TableExtractor] 找到 Element UI 表格数量: 1+
[Element UI] 找到主表头包装器
[Element UI] 提取表头: ["日期", "姓名", "地址"]
[Element UI] 找到数据行数: 3+
[Element UI] 提取数据行数: 3+
```

### 测试 2：带固定列的 Element UI 表格

**测试页面**：Element UI 固定列示例

- https://element.eleme.cn/#/zh-CN/component/table#gu-ding-lie

**操作**：同测试 1

**预期结果**：

```
[Element UI] 找到表头包装器数量: 2 或 3 (左固定/主表/右固定)
[Element UI] 找到主表头包装器 (应该只找到一个主表头)
[Element UI] 提取表头: ["姓名", "省份", "市区", ...] (不包含固定列)
```

### 测试 3：自动翻页

**测试页面**：带分页的 Element UI 表格

**操作**：

1. 打开测试页面，确保在第 1 页
2. 打开 Console（F12）
3. 点击插件图标 → "🚀 开始自动翻页"
4. 观察 Console 日志和进度显示

**预期结果**：

- ✅ "当前页" 实时更新（1 → 2 → 3 ...）
- ✅ "已收集" 实时更新（20 → 40 → 60 ...）
- ✅ 每一页都有对应的日志输出
- ✅ 最后自动导出 Excel

## 🔧 手动测试命令

### 测试表格识别

在 Console 中执行：

```javascript
// 1. 查找 Element UI 表格
var tables = document.querySelectorAll(".el-table");
console.log("找到表格数量:", tables.length);

// 2. 查看第一个表格的 DOM 结构
var table = tables[0];
console.log("表头包装器:", table.querySelectorAll(".el-table__header-wrapper"));
console.log("表体包装器:", table.querySelectorAll(".el-table__body-wrapper"));

// 3. 查看表头单元格
var header = table.querySelector(".el-table__header-wrapper");
console.log("th .cell:", header.querySelectorAll("th .cell"));
console.log("th:", header.querySelectorAll("th"));

// 4. 查看数据行
var body = table.querySelector(".el-table__body-wrapper");
console.log("数据行:", body.querySelectorAll("tr"));
console.log("单元格:", body.querySelectorAll("tr")[0]?.querySelectorAll("td"));
```

### 测试数据提取

```javascript
// 使用插件的提取函数
if (window.TableExtractor) {
  var result = window.TableExtractor.extractAllTables(document);
  console.log("提取结果:", result);
  result.forEach(function (t) {
    console.log("表格ID:", t.id);
    console.log("表头:", t.headers);
    console.log("行数:", t.rows.length);
    console.log("前3行:", t.rows.slice(0, 3));
  });
}
```

## 📝 报告问题

如果 Element UI 表格仍然无法识别，请提供以下信息：

1. **页面 URL**（如果是公开网站）
2. **Console 日志截图**
3. **DOM 结构截图**（Elements 面板）
4. **表格截图**
5. **手动测试命令的输出**

可以执行以下命令收集调试信息：

```javascript
// 收集调试信息
var debugInfo = {
  tables: document.querySelectorAll(".el-table").length,
  headers: [],
  bodies: [],
};

document.querySelectorAll(".el-table").forEach(function (table, idx) {
  var header = table.querySelector(".el-table__header-wrapper");
  var body = table.querySelector(".el-table__body-wrapper");

  debugInfo.headers.push({
    index: idx,
    exists: !!header,
    thCellCount: header?.querySelectorAll("th .cell").length,
    thCount: header?.querySelectorAll("th").length,
    html: header?.outerHTML.substring(0, 200),
  });

  debugInfo.bodies.push({
    index: idx,
    exists: !!body,
    rowCount: body?.querySelectorAll("tr").length,
    html: body?.outerHTML.substring(0, 200),
  });
});

console.log(JSON.stringify(debugInfo, null, 2));
```

复制输出内容并提供给开发者。

---

## ✅ 验证修复

### 重新加载插件

1. 打开 `chrome://extensions/`
2. 找到"表格数据导出"插件
3. 点击"重新加载"按钮 🔄

### 测试清单

- [ ] Ant Design 表格识别正常
- [ ] Element UI 表格识别正常
- [ ] 自动翻页时"当前页"实时更新
- [ ] 自动翻页时"已收集"实时更新（不再是 0）
- [ ] 导出的 Excel 数据完整
- [ ] 导出的 Excel 合并到单个 sheet
- [ ] Console 有详细日志输出

---

**🎉 修复完成！现在可以正确识别 Element UI 表格并实时显示已收集的行数了！**
