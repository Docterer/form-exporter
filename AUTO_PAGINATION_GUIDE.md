# 自动翻页功能使用指南

## 功能概述

自动翻页功能可以自动点击"下一页"按钮，收集所有分页的表格数据，最后一次性导出为 Excel/CSV/JSON 文件。

### 核心特性

✅ **自动识别分页组件**

- Ant Design Pagination（`.ant-pagination-next`）
- Element UI Pagination（`.btn-next`）
- 通用分页按钮（`[aria-label="Next"]`）

✅ **智能翻页控制**

- 自动检测最后一页（禁用状态）
- 随机延迟（500-600ms）模拟真实用户行为
- 等待表格加载完成后再提取数据

✅ **首页表头识别**

- 第一页：保存表头 + 数据行
- 后续页：只保存数据行
- 最后合并：完整的表头 + 所有页的数据

✅ **数据持久化**

- 使用 localStorage 缓存收集的数据
- 导出成功后自动清空缓存
- 支持中断后继续（手动清空缓存）

---

## 使用方法

### 1. 打开包含分页表格的页面

访问任何使用 Ant Design 或 Element UI 表格组件的网页，确保：

- 表格有分页组件
- 分页组件有"下一页"按钮
- 表格数据会随着翻页动态刷新

### 2. 点击插件图标

在浏览器右上角点击"表格数据导出"插件图标，弹窗会显示：

- 常规导出区域（导出当前页）
- 自动翻页区域（收集所有页）

### 3. 启动自动翻页

点击"🚀 开始自动翻页"按钮，插件会：

1. **第一步**：检测分页组件类型

   - 识别 Ant Design 或 Element UI 分页
   - 确认"下一页"按钮可用

2. **第二步**：保存当前页数据

   - 提取表头（仅第一页）
   - 提取所有数据行
   - 存储到 localStorage

3. **第三步**：点击下一页

   - 等待 500-600ms（随机延迟）
   - 模拟点击"下一页"按钮
   - 等待表格加载完成

4. **第四步**：循环收集

   - 重复步骤 2-3
   - 直到检测到最后一页

5. **第五步**：导出数据
   - 合并所有页的数据
   - 根据选择的格式导出
   - 清空 localStorage 缓存

### 4. 监控进度

在自动翻页过程中，弹窗会实时显示：

- **当前页**：正在收集第几页
- **已收集**：已收集的总行数
- **状态信息**：当前操作状态

### 5. 中途停止（可选）

如果需要中断自动翻页，点击"⏹ 停止翻页"按钮。

**注意**：停止后已收集的数据会保留在 localStorage 中，但不会自动导出。

---

## 技术细节

### 分页组件识别

#### Ant Design Pagination

```html
<div class="ant-pagination">
  <li class="ant-pagination-prev [ant-pagination-disabled]">上一页</li>
  <li
    class="ant-pagination-item ant-pagination-item-1 [ant-pagination-item-active]"
  >
    1
  </li>
  <li class="ant-pagination-item ant-pagination-item-2">2</li>
  <li class="ant-pagination-next [ant-pagination-disabled]">下一页</li>
</div>
```

- **下一页按钮**：`.ant-pagination-next`
- **禁用状态**：`.ant-pagination-disabled`
- **当前页**：`.ant-pagination-item-active`

#### Element UI Pagination

```html
<div class="el-pagination">
  <button class="btn-prev [disabled]">上一页</button>
  <ul class="el-pager">
    <li class="number [is-active]">1</li>
    <li class="number">2</li>
  </ul>
  <button class="btn-next [disabled]">下一页</button>
</div>
```

- **下一页按钮**：`.btn-next`
- **禁用状态**：`.disabled`
- **当前页**：`.is-active`

### 表格加载检测

插件会检测以下 loading 状态：

1. **Ant Design**：`.ant-table-wrapper .ant-spin-spinning`
2. **Element UI**：`.el-table .el-loading-mask`

等待 loading 消失后，再延迟 200ms 确保数据渲染完成。

### 数据存储结构

localStorage 键名：

- `table_pagination_data`：表格数据
- `table_pagination_meta`：元数据（页码、更新时间）

数据格式：

```javascript
{
  "table_id": {
    "id": "antd_123456",
    "sourceType": "antd-table",
    "framework": "ant-design",
    "headers": ["列1", "列2", "列3"],
    "rows": [
      ["A1", "A2", "A3"],
      ["B1", "B2", "B3"],
      // ... 所有页的数据
    ],
    "pages": [
      { "page": 1, "rowCount": 10 },
      { "page": 2, "rowCount": 10 },
      // ...
    ]
  }
}
```

---

## 常见问题

### Q1: 自动翻页启动失败？

**可能原因**：

1. 页面没有分页组件
2. 分页组件不是 Ant Design 或 Element UI
3. 已经在最后一页

**解决方案**：

- 确保页面有分页组件
- 确认"下一页"按钮存在且未禁用
- 回到第一页再启动

### Q2: 自动翻页中途停止？

**可能原因**：

1. 表格加载超时
2. 分页组件动态变化
3. 网络请求失败

**解决方案**：

- 检查浏览器控制台错误信息
- 手动刷新页面重试
- 清空 localStorage 缓存后重新开始

### Q3: 导出的数据缺少某些页？

**可能原因**：

1. 表格加载未完成就点击了下一页
2. 某些页的数据为空
3. localStorage 存储限制

**解决方案**：

- 增加延迟时间（修改代码中的 500ms）
- 检查页面网络请求是否成功
- 分批导出（每次收集 10-20 页）

### Q4: 表头数据不正确？

**可能原因**：

1. 第一页检测失败
2. 表头在翻页过程中变化

**解决方案**：

- 确保从第一页开始收集
- 检查页面表头是否动态变化
- 手动调整导出的 Excel 表头

### Q5: 如何清空 localStorage 缓存？

**方法 1**：在弹窗中点击"停止翻页"后，缓存会自动清空

**方法 2**：手动清空

- 打开浏览器开发者工具（F12）
- Application → Local Storage → 选择域名
- 删除 `table_pagination_data` 和 `table_pagination_meta`

**方法 3**：在控制台执行

```javascript
localStorage.removeItem("table_pagination_data");
localStorage.removeItem("table_pagination_meta");
```

---

## 性能优化建议

### 1. 延迟时间调整

如果表格加载较慢，可以增加延迟时间。

**修改位置**：`src/autoPagination.js` 第 294 行

```javascript
// 当前：等待 500-600ms
await waitWithJitter(500, 100);

// 建议修改为：等待 1000-1100ms
await waitWithJitter(1000, 100);
```

### 2. 分批导出

对于超过 50 页的大数据量表格，建议分批导出：

**步骤**：

1. 第 1-20 页：启动自动翻页 → 导出
2. 第 21-40 页：清空缓存 → 启动自动翻页 → 导出
3. 第 41-50 页：清空缓存 → 启动自动翻页 → 导出
4. 手动合并多个 Excel 文件

### 3. 网络监控

在自动翻页过程中，建议：

- 保持浏览器窗口激活（不要最小化）
- 避免同时打开过多标签页
- 确保网络连接稳定

---

## 高级功能

### 自定义分页按钮选择器

如果页面使用自定义分页组件，可以修改 `src/autoPagination.js`：

```javascript
function findNextButton() {
  // 添加自定义选择器
  var customNext = document.querySelector(".my-custom-next-button");
  if (customNext) {
    return {
      button: customNext,
      type: "custom",
      isDisabled: customNext.hasAttribute("disabled"),
    };
  }

  // 原有逻辑...
}
```

### 自定义加载检测

如果表格使用自定义 loading 组件：

```javascript
function waitForTableLoad() {
  return new Promise(function (resolve) {
    function checkLoading() {
      // 添加自定义 loading 检测
      var myLoading = document.querySelector(".my-custom-loading");
      if (myLoading && myLoading.style.display !== "none") {
        setTimeout(checkLoading, 100);
        return;
      }

      // 原有逻辑...
      setTimeout(resolve, 200);
    }
    checkLoading();
  });
}
```

---

## 注意事项

⚠️ **重要提示**

1. **首页开始**：自动翻页必须从第一页开始，否则表头数据可能不正确
2. **保持激活**：翻页过程中不要切换到其他标签页或最小化浏览器
3. **数据量限制**：建议单次收集不超过 50 页（约 500-1000 行数据）
4. **网站限制**：某些网站可能有反爬虫机制，频繁翻页可能被限制
5. **缓存清理**：每次导出成功后会自动清空缓存，中断后需手动清空

---

## 故障排查

### 1. 查看控制台日志

打开浏览器开发者工具（F12） → Console，查看：

- `已收集第 X 页数据`：正常翻页
- `已到达最后一页`：成功完成
- `点击下一页失败`：按钮点击失败
- `出错: XXX`：具体错误信息

### 2. 检查 localStorage

Application → Local Storage → 查看：

- `table_pagination_data`：当前收集的数据
- `table_pagination_meta`：元数据（页码、时间）

### 3. 手动测试分页

在控制台执行：

```javascript
// 测试查找下一页按钮
var nextBtn =
  document.querySelector(".ant-pagination-next") ||
  document.querySelector(".btn-next");
console.log("下一页按钮:", nextBtn);

// 测试是否禁用
console.log(
  "是否禁用:",
  nextBtn.classList.contains("ant-pagination-disabled") ||
    nextBtn.classList.contains("disabled")
);

// 测试点击
nextBtn.click();
```

---

## 更新日志

### v1.0.0（当前版本）

**新功能**：

- ✅ 自动识别 Ant Design / Element UI 分页组件
- ✅ 智能翻页控制（随机延迟、加载检测）
- ✅ 首页表头识别 + 后续页数据追加
- ✅ localStorage 数据缓存
- ✅ 自动合并导出（Excel/CSV/JSON）
- ✅ 进度实时显示

**限制**：

- 每次只能收集一个表格
- 不支持虚拟滚动表格
- 不支持无限滚动加载

---

**开始使用自动翻页功能，一键收集所有分页数据！** 🚀

如有问题或建议，请查看项目 README 或提交 Issue。
