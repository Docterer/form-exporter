# 表格数据导出插件 - 使用指南

## 快速开始

### 1. 安装插件

#### 开发模式（本地安装）

1. 打开 Chrome 浏览器，访问 `chrome://extensions/`
2. 开启右上角的「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择项目的 `dist` 目录
5. 插件安装成功，地址栏右侧会显示插件图标

#### 生产模式（从 ZIP 安装）

1. 使用项目根目录的 `form-exporter.zip` 文件
2. 解压到本地目录
3. 按照开发模式的步骤 1-5 加载

---

## 2. 使用插件

### 2.1 导出表格数据

1. **访问目标页面**：打开包含数据表格的网页
2. **点击插件图标**：浏览器右上角点击插件图标
3. **查看检测结果**：弹窗显示检测到的表格数量
4. **选择导出格式**：Excel / CSV / JSON
5. **点击导出**：文件自动下载到本地

### 2.2 支持的表格类型

✅ **Ant Design Table**
- 自动识别 `.ant-table` 容器
- 只导出主滚动区域数据
- 自动排除左右固定列

✅ **Element UI Table**
- 自动识别 `.el-table` 容器
- 只导出主滚动体数据
- 自动排除固定列容器

✅ **标准 HTML Table**
- 必须有表头（`<thead>` 或第一行含 `<th>`）
- 至少包含 2 行数据
- 自动排除装饰性单行表格

✅ **ARIA Grid/DataGrid**
- 基于 `role="grid"` 或 `role="table"` 识别
- 支持 `role="columnheader"` 和 `role="gridcell"`

---

## 3. 导出格式说明

### 3.1 Excel 格式

- 每个表格生成一个独立的工作表（Sheet）
- 工作表名称：`表格1`、`表格2`...
- 文件名：`表格数据导出_YYYYMMDDHHmmss.xlsx`
- 自动保留数据类型（数字、布尔、日期）

**示例结构**：
```
表格数据导出_20251118143000.xlsx
├── 表格1 (Ant Design Table)
├── 表格2 (Element UI Table)
└── 表格3 (HTML Table)
```

### 3.2 CSV 格式

- 每个表格生成一个独立的 CSV 文件
- 文件名：`表格1.csv`、`表格2.csv`...
- UTF-8 编码，逗号分隔
- 自动转义特殊字符（双引号、逗号、换行）

**示例内容**：
```csv
姓名,年龄,城市
Alice,30,北京
Bob,25,上海
```

### 3.3 JSON 格式

- 所有表格合并到一个 JSON 文件
- 文件名：`表格数据.json`
- 结构化数据，包含表格元信息

**示例结构**：
```json
[
  {
    "id": "antd_123456",
    "headers": ["姓名", "年龄", "城市"],
    "rows": [
      ["Alice", 30, "北京"],
      ["Bob", 25, "上海"]
    ]
  },
  {
    "id": "table_1",
    "headers": ["产品", "价格"],
    "rows": [
      ["iPhone", 5999],
      ["MacBook", 9999]
    ]
  }
]
```

---

## 4. 常见问题

### Q1: 为什么没有检测到表格？

**可能原因**：
1. 页面使用了虚拟滚动，数据未完全渲染到 DOM
2. 表格是装饰性表格（无表头或只有 1 行数据）
3. 表格由 JavaScript 动态生成，尚未加载完成

**解决方案**：
- 等待页面完全加载后再导出
- 滚动页面让虚拟滚动加载更多数据
- 检查表格是否有明确的表头结构

### Q2: 导出的表格缺少某些列？

**可能原因**：
1. 这些列是固定列（Ant Design / Element UI）
2. 列数据在固定列容器内

**说明**：
- 插件**设计上只导出滚动区域数据**，固定列会被自动排除
- 这是为了确保导出的是主数据表格，而非辅助列（如操作列）

### Q3: 某些表格没有被导出？

**检查以下条件**：
- ✅ 表格有表头（`<thead>` 或第一行包含 `<th>`）
- ✅ 至少有 2 行数据（单行表格会被排除）
- ✅ 不是嵌套在其他 UI 框架表格内的辅助表格

### Q4: 导出的 Excel 列宽不合适？

**说明**：
- 当前版本使用默认列宽
- 可以在 Excel 中手动调整或使用「自动调整列宽」功能

**未来优化**：
- 计划增加自动列宽适配功能

### Q5: 能否只导出选中的表格？

**当前版本**：
- 导出当前页面所有符合条件的数据表格

**未来功能**：
- 计划增加表格选择器，支持单独导出指定表格

---

## 5. 高级技巧

### 5.1 批量导出多页面表格

使用浏览器的"固定标签页"功能：
1. 打开所有需要导出的页面
2. 依次点击插件导出每个页面的表格
3. 文件会按时间戳自动命名，不会覆盖

### 5.2 在 Excel 中合并多个工作表

如果导出了多个 Excel 文件，可以手动合并：
1. 打开第一个 Excel 文件
2. 右键点击底部工作表标签
3. 选择「移动或复制工作表」
4. 选择要合并的文件和位置

### 5.3 使用 JSON 格式做数据分析

JSON 格式适合：
- 程序化处理表格数据
- 与后端 API 对接
- 数据清洗和转换

**示例代码（Node.js）**：
```javascript
const fs = require('fs');
const data = JSON.parse(fs.readFileSync('表格数据.json', 'utf8'));

// 统计所有表格的总行数
const totalRows = data.reduce((sum, table) => sum + table.rows.length, 0);
console.log(`总计 ${data.length} 个表格，${totalRows} 行数据`);

// 提取所有表格的第一列数据
data.forEach((table, index) => {
  const firstColumnData = table.rows.map(row => row[0]);
  console.log(`表格 ${index + 1} 第一列:`, firstColumnData);
});
```

---

## 6. 开发与测试

### 6.1 本地开发

```bash
# 安装依赖
npm install

# 生成图标
npm run icons

# 构建插件
npm run build

# 运行测试
npm test

# 打包发布版本
npm run zip
```

### 6.2 测试覆盖

- ✅ Ant Design 固定列排除
- ✅ Element UI 固定列排除
- ✅ 数据表格验证（单行排除、多行接受）
- ✅ 通用 HTML 表格提取
- ✅ ARIA Grid 提取

### 6.3 调试技巧

**在目标页面的控制台中测试提取逻辑**：

```javascript
// 检查是否检测到表格
const tables = document.querySelectorAll('.ant-table, .el-table, table');
console.log('检测到表格数量:', tables.length);

// 测试 Ant Design 表格提取
const antTable = document.querySelector('.ant-table');
if (antTable) {
  console.log('主滚动区域:', antTable.querySelector('.ant-table-content'));
  console.log('左固定列:', antTable.querySelector('.ant-table-fixed-left'));
}

// 测试 Element UI 表格提取
const elTable = document.querySelector('.el-table');
if (elTable) {
  const bodyWrappers = elTable.querySelectorAll('.el-table__body-wrapper');
  console.log('Body Wrapper 数量:', bodyWrappers.length);
  bodyWrappers.forEach((bw, i) => {
    const isFixed = bw.closest('.el-table__fixed, .el-table__fixed-right');
    console.log(`Wrapper ${i}:`, isFixed ? '固定列' : '主滚动区');
  });
}
```

---

## 7. 反馈与支持

### 7.1 遇到问题？

1. 检查浏览器控制台（F12）是否有错误信息
2. 确认页面表格是否符合提取条件（见第 4 节）
3. 查看技术文档：`SCROLLABLE_TABLE_EXTRACTION.md`

### 7.2 功能建议

欢迎提出新的功能需求：
- 支持更多 UI 框架
- 自定义导出选项
- 虚拟滚动支持
- 数据过滤和转换

---

## 8. 更新日志

### v1.0.0（当前版本）

**核心功能**：
- ✅ 精确滚动区域提取（Ant Design / Element UI）
- ✅ 自动排除固定列
- ✅ 智能数据表格验证（排除装饰表、单行表）
- ✅ 多格式导出（Excel / CSV / JSON）
- ✅ 完整测试覆盖（11 个测试用例）

**支持的表格类型**：
- Ant Design Table
- Element UI Table
- 标准 HTML Table
- ARIA Grid/DataGrid

---

## 9. 技术特性总结

| 特性 | 说明 |
|------|------|
| **精确提取** | 只导出滚动区域，排除固定列 |
| **自动识别** | 基于 DOM class 自动判断表格类型 |
| **智能过滤** | 排除装饰表、单行表等非数据表格 |
| **类型推断** | 自动识别数字、布尔、日期类型 |
| **去重机制** | 自动过滤重复表格（基于 ID） |
| **结构化输出** | JSON 格式包含完整元信息 |
| **无后端依赖** | 纯前端处理，快速高效 |
| **兼容性** | Chrome 88+ (Manifest V3) |

---

**开始使用吧！如果有任何问题，请查看技术文档或提出反馈。** 🚀

