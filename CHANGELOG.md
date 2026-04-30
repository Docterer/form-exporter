# 更新日志

## [v1.0.1] - 2024-11-18

### 🐛 修复

**自动翻页导出合并到单个 Sheet**

- **问题**：自动翻页收集所有数据后，如果检测到多个表格（例如同一个页面的不同表格实例），会创建多个 sheet 页，导致数据分散
- **修复**：自动翻页模式下，强制将所有收集的数据合并到单个 sheet 页
- **影响范围**：
  - Excel 导出：所有数据合并到 "表格数据" sheet
  - CSV 导出：所有数据合并到单个 "表格数据.csv" 文件
  - JSON 导出：合并为单个对象，包含 `headers`、`rows` 和 `totalRows` 字段

### 📝 技术细节

#### 导出函数更新

**1. `exportAsExcel(tables, mergeSingleSheet)`**

新增 `mergeSingleSheet` 参数：

- `true`：合并所有表格到单个 sheet（自动翻页模式）
- `false` 或未传入：每个表格一个 sheet（常规导出模式）

合并逻辑：

```javascript
// 只添加一次表头（第一个表格的表头）
if (!hasAddedHeader && t.headers && t.headers.length) {
  mergedAoa.push(t.headers);
  hasAddedHeader = true;
}
// 添加所有数据行
(t.rows || []).forEach(function (row) {
  mergedAoa.push(row);
});
```

**2. `exportAsCSV(tables, mergeSingleSheet)`**

同样支持合并模式，导出为单个 CSV 文件。

**3. `exportAsJSON(tables, mergeSingleSheet)`**

合并模式下的 JSON 格式：

```json
{
  "headers": ["列1", "列2", "列3"],
  "rows": [
    ["A1", "A2", "A3"],
    ["B1", "B2", "B3"],
    ...
  ],
  "totalRows": 100
}
```

#### 调用更新

自动翻页完成后的导出调用：

```javascript
// 自动翻页模式：强制合并到单个 sheet（传入 true）
if (fmt === "excel") exportAsExcel(result.tables, true);
else if (fmt === "csv") exportAsCSV(result.tables, true);
else if (fmt === "json") exportAsJSON(result.tables, true);
```

常规导出按钮保持不变（不传入第二个参数，默认为多 sheet 模式）。

### ✅ 验证方法

**测试场景**：

1. 打开包含分页表格的页面（例如 Ant Design 表格，共 5 页）
2. 点击插件图标 → "开始自动翻页"
3. 等待收集完成（约 10 秒）
4. 自动导出 Excel 文件

**预期结果**：

- Excel 文件包含单个 sheet："表格数据"
- Sheet 内容：
  - 第 1 行：表头
  - 第 2-N 行：所有 5 页的数据行（连续排列）
- 总行数：表头（1 行）+ 所有页的数据行（例如 5 × 20 = 100 行）

### 🔄 向后兼容

**常规导出功能不受影响**：

- 点击"导出当前页"按钮时，仍然保持原有行为
- 如果当前页有多个表格，每个表格仍然导出为单独的 sheet

**自动翻页功能优化**：

- 自动翻页模式下，强制合并所有数据到单个 sheet
- 用户无需手动合并多个 sheet

---

## [v1.0.0] - 2024-11-18

### ✨ 新增功能

**自动翻页收集所有数据**

- 自动识别 Ant Design / Element UI 分页组件
- 智能点击"下一页"按钮
- 随机延迟（500-600ms）模拟真实用户
- 检测表格加载状态
- 首页表头识别 + 后续页数据追加
- localStorage 持久化缓存
- 自动合并导出（Excel/CSV/JSON）
- 实时进度显示
- 中途停止功能

### 📚 文档

- `AUTO_PAGINATION_GUIDE.md`：详细使用指南
- `AUTO_PAGINATION_SUMMARY.md`：技术实现总结
- `QUICK_START.md`：快速开始指南

### 🧪 测试

- 10 个单元测试用例
- 覆盖分页按钮检测、页码获取、数据存储等核心功能

---

## 更新说明

### 如何更新

```bash
# 拉取最新代码
git pull origin main

# 重新构建
npm run build

# 重新加载插件
# 1. 打开 chrome://extensions/
# 2. 点击插件的"重新加载"按钮
```

### 需要手动操作吗？

**不需要！** 自动翻页模式下，所有数据会自动合并到单个 sheet，无需任何额外操作。

### 常见问题

**Q1: 为什么自动翻页要合并到单个 sheet？**

A: 因为自动翻页收集的是同一个表格的所有分页数据，合并到单个 sheet 更符合用户预期，方便后续数据处理。

**Q2: 常规导出还会创建多个 sheet 吗？**

A: 是的。如果当前页面有多个不同的表格（例如一个订单表格和一个统计表格），常规导出时仍然会为每个表格创建单独的 sheet。

**Q3: 如何区分是哪种导出模式？**

- **自动翻页导出**：点击"🚀 开始自动翻页" → 自动合并到单个 sheet
- **常规导出**：点击"导出当前页" → 多表格时创建多个 sheet

---

## 联系方式

如有问题或建议，请：

1. 查看 `AUTO_PAGINATION_GUIDE.md` 的"常见问题"部分
2. 在 GitHub 提交 Issue
3. 查看浏览器控制台的错误信息

---

**🎉 享受一键导出所有分页数据的便利！**
