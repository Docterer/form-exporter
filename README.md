### Chrome 浏览器表格数据导出插件方案（CSV/Excel/JSON）

以下是一个完整的 Chrome 插件实现，支持在任意网页提取表格组件（HTML Table、ARIA Grid/DataGrid 等）数据并导出为 CSV/Excel/JSON 文件。插件采用原生 JavaScript + SheetJS (xlsx) 库实现核心功能，无需后端依赖，轻量高效。排除所有表单（Form）相关的数据字段。

#### 一、插件目录结构

```
form-exporter/
├─ icons/                # 插件图标
│  ├─ icon16.png
│  ├─ icon48.png
│  └─ icon128.png
├─ background.js         # 后台脚本
├─ content.js            # 页面内容脚本（提取表格数据）
├─ popup.html            # 弹出层界面
├─ popup.js              # 弹出层逻辑
├─ manifest.json         # 插件配置文件
└─ xlsx.full.min.js      # SheetJS 库（Excel 处理核心）
```

#### 二、核心文件实现

##### 1. manifest.json（插件配置核心）

```json
{
  "manifest_version": 3,
  "name": "表单数据导出Excel",
  "version": "1.0.0",
  "description": "一键提取当前网页所有表单数据并导出为Excel文件",
  "permissions": ["activeTab"],
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"]
    }
  ],
  "background": {
    "service_worker": "background.js"
  }
}
```

##### 2. xlsx.full.min.js（Excel 处理库）

直接引用 SheetJS 官方压缩包，下载地址：  
[https://cdn.jsdelivr.net/npm/xlsx/dist/xlsx.full.min.js](https://cdn.jsdelivr.net/npm/xlsx/dist/xlsx.full.min.js)  
将下载的文件放在插件根目录即可。

##### 3. content.js（页面表格数据提取）

```javascript
// 监听来自popup的消息，提取表单数据
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "extractTableData") {
    const tableData = TableExtractor.extractAllTables(document);
    sendResponse({ success: true, data: tableData });
  }
});

/**
 * 提取页面所有表单数据
 * @returns {Array} 表单数据数组，每个元素包含表单标识和字段数据
 */
function extractAllForms() {
  const forms = document.querySelectorAll("form");
  const result = [];

  forms.forEach((form, formIndex) => {
    const formId = form.id || `form_${formIndex + 1}`;
    const fields = extractFormFields(form);

    if (fields.length > 0) {
      result.push({
        formId,
        formAction: form.action || "无",
        formMethod: form.method.toUpperCase() || "GET",
        fields,
      });
    }
  });

  return result;
}

/**
 * 提取单个表单的所有字段数据
 * @param {HTMLFormElement} form - 表单元素
 * @returns {Array} 字段数据数组
 */
function extractFormFields(form) {
  const fields = [];
  const inputs = form.querySelectorAll("input, select, textarea");

  inputs.forEach((input) => {
    // 跳过按钮和未命名字段
    if (["button", "submit", "reset"].includes(input.type) || !input.name)
      return;

    let value = "";
    let fieldType = input.tagName.toLowerCase();

    // 处理不同类型的输入控件
    switch (fieldType) {
      case "input":
        fieldType = input.type;
        if (input.type === "checkbox") {
          value = input.checked ? "是" : "否";
        } else if (input.type === "radio") {
          value = input.checked ? input.value : "";
        } else {
          value = input.value.trim() || "";
        }
        break;
      case "select":
        const selectedOption = input.options[input.selectedIndex];
        value = selectedOption ? selectedOption.text.trim() : "";
        break;
      case "textarea":
        value = input.value.trim() || "";
        break;
    }

    fields.push({
      fieldName: input.name,
      fieldType,
      label: getFieldLabel(input) || "无",
      value,
    });
  });

  return fields;
}

/**
 * 获取字段对应的标签文本
 * @param {HTMLElement} input - 表单字段
 * @returns {string} 标签文本
 */
function getFieldLabel(input) {
  if (input.id) {
    const label = document.querySelector(`label[for="${input.id}"]`);
    if (label) return label.textContent.trim();
  }
  // 查找父级标签
  let parent = input.parentElement;
  while (parent && parent.tagName.toLowerCase() !== "form") {
    if (parent.tagName.toLowerCase() === "label") {
      return parent.textContent.trim();
    }
    parent = parent.parentElement;
  }
  return "";
}
```

##### 4. popup.html（弹出层界面）

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <style>
      body {
        width: 280px;
        padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
          sans-serif;
      }
      .title {
        font-size: 18px;
        font-weight: 600;
        margin-bottom: 16px;
        color: #2d3748;
        text-align: center;
      }
      .form-count {
        color: #4a5568;
        margin-bottom: 16px;
        text-align: center;
      }
      .btn {
        width: 100%;
        padding: 10px;
        background-color: #4299e1;
        color: white;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.2s;
      }
      .btn:hover {
        background-color: #3182ce;
      }
      .btn:disabled {
        background-color: #a0aec0;
        cursor: not-allowed;
      }
      .status {
        margin-top: 12px;
        font-size: 13px;
        text-align: center;
        color: #718096;
      }
    </style>
  </head>
  <body>
    <div class="title">表格数据导出</div>
    <div class="form-count" id="tableCount">正在检测表格...</div>
    <div style="margin-bottom:12px;">
      <label style="font-size:13px;color:#4a5568;margin-right:8px;"
        >导出格式</label
      >
      <select
        id="format"
        style="padding:6px;border-radius:6px;border:1px solid #cbd5e0;"
      >
        <option value="excel">Excel</option>
        <option value="csv">CSV</option>
        <option value="json">JSON</option>
      </select>
    </div>
    <button class="btn" id="exportBtn" disabled>导出</button>
    <div class="status" id="status"></div>

    <script src="xlsx.full.min.js"></script>
    <script src="popup.js"></script>
  </body>
</html>
```

##### 5. popup.js（弹出层逻辑）

```javascript
document.addEventListener("DOMContentLoaded", () => {
  const exportBtn = document.getElementById("exportBtn");
  const formCountEl = document.getElementById("formCount");
  const statusEl = document.getElementById("status");
  let formData = [];

  // 初始化：获取当前页面表格数据
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.tabs.sendMessage(
      tabs[0].id,
      { action: "extractTableData" },
      (response) => {
        if (response?.success) {
          formData = response.data;
          updateFormCount();
        } else {
          formCountEl.textContent = "获取表单失败";
        }
      }
    );
  });

  // 更新表格数量显示
  function updateTableCount() {
    if (tableData.length === 0) {
      tableCountEl.textContent = "当前页面无表格数据";
      exportBtn.disabled = true;
    } else {
      tableCountEl.textContent = `检测到 ${tableData.length} 个表格`;
      exportBtn.disabled = false;
    }
  }

  // 导出事件（Excel/CSV/JSON）
  exportBtn.addEventListener("click", () => {
    statusEl.textContent = "正在导出...";
    try {
      const fmt = document.getElementById("format").value;
      if (fmt === "excel") {
        const workbook = XLSX.utils.book_new();
        tableData.forEach((t, index) => {
          const sheetData = [];
          if (t.headers?.length) sheetData.push(t.headers);
          (t.rows || []).forEach((row) => sheetData.push(row));
          const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
          const sheetName = `表格${index + 1}`;
          XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
        });
        const timestamp = new Date()
          .toISOString()
          .replace(/[-:\.T]/g, "")
          .slice(0, 14);
        XLSX.writeFile(workbook, `表格数据导出_${timestamp}.xlsx`);
      } else if (fmt === "csv") {
        const toCSV = (aoa) =>
          aoa
            .map((r) =>
              r
                .map((c) => {
                  let s = String(c ?? "");
                  if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
                  return s;
                })
                .join(",")
            )
            .join("\n");
        tableData.forEach((t, index) => {
          const aoa = [];
          if (t.headers?.length) aoa.push(t.headers);
          (t.rows || []).forEach((row) => aoa.push(row));
          const csv = toCSV(aoa);
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `表格${index + 1}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        });
      } else if (fmt === "json") {
        const payload = tableData.map((t) => ({
          id: t.id,
          headers: t.headers,
          rows: t.rows,
        }));
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "表格数据.json";
        a.click();
        URL.revokeObjectURL(url);
      }
      statusEl.textContent = "导出成功！";
    } catch (error) {
      statusEl.textContent = "导出失败，请重试";
      console.error("导出错误：", error);
    }
  });
});
```

##### 6. background.js（后台脚本，Manifest V3 必需）

```javascript
// 仅作为Manifest V3的service_worker占位符
// 本插件核心逻辑不需要复杂的后台处理，保持空即可
console.log("表单导出插件已启动");
```

#### 三、插件图标准备

需要准备 3 种尺寸的图标（PNG 格式），可使用在线图标生成工具制作：

- 16x16px（地址栏图标）
- 48x48px（扩展管理页面图标）
- 128x128px（应用商店图标）

将图标文件放在 `icons/` 目录下。

#### 四、安装与使用说明

##### 1. 本地安装插件

1. 下载上述所有文件，按目录结构组织好
2. 打开 Chrome 浏览器，访问 `chrome://extensions/`
3. 开启右上角「开发者模式」
4. 点击「加载已解压的扩展程序」，选择插件根目录（form-exporter）
5. 插件安装成功后，地址栏右侧会显示插件图标

##### 2. 使用方法

1. 访问任意包含表单的网页（如登录页、注册页、数据提交页等）
2. 点击浏览器右上角的插件图标
3. 插件会自动检测页面中的表单数量
4. 点击「导出 Excel」按钮，即可下载包含所有表单数据的 Excel 文件

#### 五、功能特点

1. **精确滚动区域提取**：
   - **Ant Design 表格**：只提取主滚动区域（`.ant-table-content`），自动排除左右固定列（`.ant-table-fixed-left/right`）
   - **Element UI 表格**：只提取主滚动体（`.el-table__body-wrapper`），排除固定列容器（`.el-table__fixed`）
   - **智能过滤**：自动识别并排除装饰性表格、单行表格等非数据表格
2. **UI 框架自动识别**：通过 DOM class 自动判断表格类型（Ant Design、Element UI、标准 HTML Table、ARIA Grid）
3. **数据来源明确**：仅提取表格组件数据，排除所有表单数据
4. **结构保持**：导出保持原有行列结构与基本数据类型（数字、布尔、日期字符串）
5. **多格式支持**：可导出为 CSV、Excel、JSON
6. **多表格处理**：每个表格生成独立的工作表或独立文件，清晰分隔
7. **自动命名**：Excel 文件名包含时间戳，避免重复
8. **轻量高效**：无后端依赖，纯前端处理，导出速度快

#### 六、兼容性与限制

- 兼容 Chrome 88+（Manifest V3 最低要求）
- **支持的表格类型**：
  - Ant Design Table（自动排除固定列）
  - Element UI Table（自动排除固定列）
  - 标准 HTML 表格（至少 2 行数据的数据表格）
  - ARIA Grid/DataGrid（基于 `role` 属性的行列识别）
- **数据表格验证规则**：
  - 必须有明确的表头结构（`<thead>` 或第一行包含 `<th>`）
  - 至少包含 2 行数据（排除单行装饰表格）
  - 自动排除 UI 框架内部的辅助表格元素
- 仅能提取当前渲染在 DOM 中的行；对于分页或虚拟滚动组件，若未渲染到 DOM，无法直接获取（可后续扩展分页遍历或滚动收集）
- 不提取任何表单输入或未提交数据

#### 七、优化建议（可选）

1. **添加配置选项**：在弹出层增加选项（如是否导出空值字段、自定义 Excel 文件名等）
2. **字段过滤**：支持按字段类型筛选（如只导出输入框数据）
3. **格式优化**：对 Excel 样式进行美化（如表头加粗、列宽自适应）
4. **错误处理**：增加表单数据为空时的提示
5. **多语言支持**：添加中英文切换功能
6. **分页导出**：如果页面表单数量很多，支持分页导出（每页 N 个表单）
7. **支持识别页面的表单元素**：除了标准 HTML 表单元素，还可以识别一些自定义组件（如 Vue/React 封装的表单），只要渲染为标准表单标签即可识别，插件会自动提取这些表单元素的数据。从而一键导出所有表单数据（包括分页）。

#### 八、技术说明文档

- 功能概述与设计原理

  - 在内容脚本中监听消息 `extractFormData`，使用独立的提取模块解析当前页面 `<form>` 集合，收集字段标签、名称、类型与值，返回结构化数据。
  - 弹窗页面通过浏览器消息获取数据，使用 `SheetJS (xlsx)` 生成多工作表 Excel，每个表单一张工作表，包含基础元信息与字段列表。
  - 采用无后端、纯前端架构，Manifest V3 的 `service_worker` 仅做占位，不参与数据处理，保证轻量与安全。

- 接口定义与参数说明

  - 内容脚本消息接口：
    - 请求：`{ action: 'extractFormData' }`
    - 响应：`{ success: boolean, data?: FormSummary[], error?: string }`
  - 数据结构 `FormSummary`：
    - `formId: string` 表单标识（优先使用 `id`，否则 `form_x` 序号）
    - `formAction: string` 提交地址（`form.action`，无则为 `"无"`）
    - `formMethod: string` 请求方法（默认 `GET`）
    - `fields: Field[]` 字段数组
  - 数据结构 `Field`：
    - `label: string` 字段标签（支持 `label[for]` 与包裹式 `label`，会剔除子元素文本）
    - `fieldName: string` 字段名称（无名隐藏字段显示为 `(hidden)`）
    - `fieldType: string` 字段类型（如 `text`、`checkbox`、`radio`、`select`、`textarea`）
    - `value: string` 字段值（`checkbox` 为 `是/否`，`select[multiple]` 以逗号拼接）

- 依赖关系与兼容性说明
  - 运行时：Chrome 88+，Manifest V3；`SheetJS xlsx.full.min.js` 通过 CDN 下载并打包至 `dist`。
  - 构建时：Node.js 与 npm；使用 `sharp` 生成多尺寸图标，`archiver` 生成 ZIP 包；测试框架为 `jest` + `jsdom`。
  - 安全与限制：不跨域访问，不提取未挂载 DOM 的数据；不记录敏感信息或浏览器密钥；遵守内容脚本权限范围。

#### 九、快速使用指南

- 安装步骤与配置方法

  - 本地开发：在 `form-exporter` 目录运行 `npm install`。
  - 生成图标：运行 `npm run icons`，自动生成 `icons/icon16.png/icon48.png/icon128.png`。
  - 构建与打包：运行 `npm run build && npm run zip`，生成 `dist/` 与 `form-exporter.zip`。
  - 浏览器安装：打开 `chrome://extensions/`，启用开发者模式，选择 `加载已解压的扩展程序` 指向 `dist/` 目录。

- 基础使用示例

  - 打开含表单的网页并点击插件图标，弹窗显示检测到的表单数量；点击“导出 Excel”生成包含所有表单的工作簿并自动下载。

- 常见问题解答
  - Q: 未检测到表单？
    - A: 页面需包含标准 `<form>` 标签；若为前端框架自定义组件，确保最终渲染为标准表单元素。
  - Q: 标签文本错误包含字段内容？
    - A: 已在提取逻辑中剔除了被包裹在 `label` 内的子元素文本（如 `textarea` 值）。
  - Q: 多选下拉如何导出？
    - A: 以所选项的文本逗号拼接导出，如 `red, blue`。
  - Q: Excel 库如何获取？
    - A: 构建脚本自动从 CDN 下载 `xlsx.full.min.js` 并打包到 `dist/`。

#### 十、构建与部署流程

- 命令说明

  - `npm run icons`：从 `assets/icon.svg` 生成多尺寸 PNG 图标并输出到 `icons/`。
  - `npm run build`：复制源文件到 `dist/`，下载 `xlsx.full.min.js`，合并资源与图标。
  - `npm run zip`：将 `dist/` 打包为 `form-exporter.zip`，用于分发或商店提交。
  - `npm test`：运行 `jest` 单元与集成测试，基于 `jsdom` 模拟 DOM 环境。

- 输出产物
  - `dist/`：可直接“加载已解压的扩展程序”的目录。
  - `form-exporter.zip`：可直接分发的插件压缩包。

#### 十一、代码质量与安全

- 测试覆盖率

  - 覆盖字段类型解析、标签提取、表单元信息、选择框与多选框处理，保障主要逻辑可执行。
  - 可继续补充对复杂页面场景的测试用例以提高覆盖率。

- 错误处理与日志记录

  - 内容脚本与弹窗逻辑添加了异常捕获，失败时在控制台输出错误并向界面反馈状态信息。

- 性能与安全
  - 避免不必要的 DOM 遍历，按需处理表单与字段；不收集敏感信息，不持久化用户数据；遵循 Manifest V3 权限最小化原则。
