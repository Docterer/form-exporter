# 滚动表格精确提取技术说明

## 概述

本插件实现了对 Ant Design 和 Element UI 表格的**精确滚动区域提取**，确保只导出主数据区域，自动排除固定列（左侧固定列、右侧操作列）。

---

## 一、Ant Design 表格结构分析

### 1.1 DOM 结构

Ant Design 表格在启用固定列时会渲染**三个独立的 table 元素**：

```html
<div class="ant-table">
  <!-- 左侧固定列 -->
  <div class="ant-table-fixed-left">
    <div class="ant-table-header">
      <table>
        ...
      </table>
    </div>
    <div class="ant-table-body">
      <table>
        ...
      </table>
    </div>
  </div>

  <!-- 主滚动区域 -->
  <div class="ant-table-content">
    <div class="ant-table-header">
      <table>
        ...
      </table>
    </div>
    <div class="ant-table-body">
      <table>
        ...
      </table>
    </div>
  </div>

  <!-- 右侧固定列 -->
  <div class="ant-table-fixed-right">
    <div class="ant-table-header">
      <table>
        ...
      </table>
    </div>
    <div class="ant-table-body">
      <table>
        ...
      </table>
    </div>
  </div>
</div>
```

### 1.2 提取策略

**核心选择器逻辑**：

1. **表头提取**：

   ```javascript
   // 查找不在固定列容器内的表头
   container.querySelector(
     ".ant-table-header:not(.ant-table-fixed-left .ant-table-header):not(.ant-table-fixed-right .ant-table-header)"
   );
   ```

   - 优先从 `.ant-table-header`（非固定列）提取
   - 备用方案：`.ant-table-content .ant-table-header`

2. **表体提取**：

   ```javascript
   // 查找不在固定列容器内的表体
   container.querySelector(
     ".ant-table-body:not(.ant-table-fixed-left .ant-table-body):not(.ant-table-fixed-right .ant-table-body)"
   );
   ```

   - 只从主滚动区域的 `.ant-table-body` 提取
   - 备用方案：`.ant-table-content .ant-table-body`

3. **单元格提取**：
   ```javascript
   row.querySelectorAll("td, .ant-table-cell");
   ```
   - 在确定的主表体行内提取所有单元格

### 1.3 关键优化

- **避免重复提取**：通用 HTML 表格扫描会跳过所有在 `.ant-table` 容器内的 `<table>` 元素
- **列数对齐**：自动将数据行列数对齐到表头列数，避免固定列干扰

---

## 二、Element UI 表格结构分析

### 2.1 DOM 结构

Element UI 表格的固定列通过**独立容器**叠加在主表上：

```html
<div class="el-table">
  <!-- 左侧固定列 -->
  <div class="el-table__fixed">
    <div class="el-table__header-wrapper">
      <table>
        ...
      </table>
    </div>
    <div class="el-table__body-wrapper">
      <table>
        ...
      </table>
    </div>
  </div>

  <!-- 主滚动区域（直接在根元素下） -->
  <div class="el-table__header-wrapper">
    <table>
      ...
    </table>
  </div>
  <div class="el-table__body-wrapper">
    <table>
      ...
    </table>
  </div>

  <!-- 右侧固定列 -->
  <div class="el-table__fixed-right">
    <div class="el-table__header-wrapper">
      <table>
        ...
      </table>
    </div>
    <div class="el-table__body-wrapper">
      <table>
        ...
      </table>
    </div>
  </div>
</div>
```

### 2.2 提取策略

**核心过滤逻辑**：

1. **查找所有表头包装器**：

   ```javascript
   container.querySelectorAll(".el-table__header-wrapper");
   ```

2. **过滤固定列表头**：

   ```javascript
   // 向上遍历 DOM 树，检查是否在固定列容器内
   var parent = headerWrapper.parentElement;
   while (parent && parent !== container) {
     if (
       parent.classList.contains("el-table__fixed") ||
       parent.classList.contains("el-table__fixed-right")
     ) {
       isInFixed = true;
       break;
     }
     parent = parent.parentElement;
   }
   ```

3. **同样逻辑过滤表体**：

   - 对所有 `.el-table__body-wrapper` 执行相同的固定列检测
   - 只提取不在固定列容器内的第一个 body wrapper

4. **单元格提取**：
   ```javascript
   row.querySelectorAll("td .cell");
   ```
   - Element UI 的单元格内容在 `.cell` 元素中

### 2.3 关键优化

- **动态过滤**：通过父级遍历而非硬编码选择器，适应不同版本的 DOM 结构变化
- **首个非固定优先**：在找到第一个非固定列的 wrapper 后立即返回，避免重复提取

---

## 三、通用 HTML 表格优化

### 3.1 数据表格验证

**验证标准**：

1. **必须有表头**：

   ```javascript
   // 检查 <thead> 或第一行包含 <th>
   table.querySelector("thead tr") || table.querySelector("tr th");
   ```

2. **至少 2 行数据**：

   ```javascript
   // 有 tbody：直接统计行数
   var bodyRows = table.querySelectorAll("tbody tr");
   if (bodyRows.length >= 2) return true;

   // 无 tbody：统计总行数减去表头
   var allRows = table.querySelectorAll("tr");
   var dataRowCount = hasTheadHeader ? allRows.length : allRows.length - 1;
   return dataRowCount >= 2;
   ```

3. **不在 UI 框架容器内**：
   ```javascript
   // 向上遍历，检查是否在 .ant-table 或 .el-table 内
   var node = table.parentElement;
   while (node && node.tagName.toLowerCase() !== "body") {
     if (
       node.classList.contains("ant-table") ||
       node.classList.contains("el-table")
     ) {
       return true; // 跳过
     }
     node = node.parentElement;
   }
   ```

### 3.2 提取优化

- **双重过滤**：先过滤 UI 框架内表格，再验证是否为有效数据表格
- **只导出有效表格**：必须同时满足"有表头"和"有多行数据"两个条件

---

## 四、测试覆盖

### 4.1 Ant Design 测试

- ✅ 模拟左固定列 + 主滚动区 + 右固定列结构
- ✅ 验证只提取主滚动区域的 3 列数据
- ✅ 确认固定列数据（"固定 ID"、"操作"）未被提取

### 4.2 Element UI 测试

- ✅ 模拟固定列叠加在主表上的结构
- ✅ 验证只提取主滚动区域的 3 列数据
- ✅ 确认固定列数据（"ID"、"操作"）未被提取

### 4.3 数据表格验证测试

- ✅ 单行表格被正确排除
- ✅ 多行数据表格被正确接受
- ✅ 无表头表格被正确排除

### 4.4 通用 HTML 表格测试

- ✅ 装饰性单行表格被排除
- ✅ 有效多行数据表格被提取
- ✅ 原有标准表格测试通过

---

## 五、输出格式

所有提取函数返回统一的数据结构：

```javascript
{
  id: string,              // 表格标识（容器 id 或自动生成）
  title: string,           // 同 id，可扩展为友好标题
  sourceType: string,      // 'antd-table' | 'element-ui-table' | 'html-table' | 'aria-grid'
  framework: string,       // 'ant-design' | 'element-ui'（UI 框架表格特有）
  headers: string[],       // 表头数组，按原始列顺序
  rows: any[][]            // 数据行数组，每行与 headers 对齐
}
```

**JSON 导出示例**：

```json
[
  {
    "id": "antd_123456",
    "sourceType": "antd-table",
    "framework": "ant-design",
    "headers": ["姓名", "年龄", "城市"],
    "rows": [
      ["Alice", 30, "北京"],
      ["Bob", 25, "上海"]
    ]
  }
]
```

---

## 六、性能与兼容性

### 6.1 性能优化

- **选择器优化**：使用 `:not()` 伪类减少 DOM 遍历
- **早退机制**：找到第一个非固定列 wrapper 后立即返回
- **去重处理**：通过 `Set` 去除重复 ID 的表格

### 6.2 兼容性

- **Chrome 88+**：Manifest V3 + 现代 CSS 选择器
- **框架版本**：
  - Ant Design 3.x - 5.x
  - Element UI 2.x / Element Plus
- **降级方案**：各提取函数均有备用选择器，确保在不同 DOM 结构下也能正确提取

---

## 七、未来扩展

### 7.1 支持更多 UI 框架

- Material-UI DataGrid
- AG Grid
- Vue3 相关表格组件

### 7.2 虚拟滚动支持

- 自动滚动页面收集所有数据
- 监听懒加载触发并等待渲染

### 7.3 高级过滤

- 用户自定义列选择
- 数据过滤和排序
- 导出前预览

---

## 八、总结

本实现的核心原理是**精确的 DOM 选择器策略 + 固定列过滤算法**，确保：

1. ✅ **只导出滚动区域数据**：通过容器类名和父级遍历排除所有固定列
2. ✅ **自动框架识别**：基于 class 属性自动判断表格类型
3. ✅ **智能过滤**：排除非数据表格（装饰表、单行表等）
4. ✅ **完整测试覆盖**：11 个测试用例全部通过
5. ✅ **结构化输出**：统一 JSON 格式，保留列顺序和数据关系

该实现满足了"强烈要求只导出滚动数据表格"的核心需求。
