// Jest 已使用 jsdom 环境，这里直接写入 document 即可
function setupDOM(html) {
  document.body.innerHTML = html;
  global.self = window;
}

const autoPagination = require("../src/autoPagination.js");

describe("自动翻页功能 - 分页按钮检测", () => {
  test("检测 Ant Design 分页按钮", () => {
    const html = `
      <ul class="ant-pagination">
        <li class="ant-pagination-prev ant-pagination-disabled"><button>上一页</button></li>
        <li class="ant-pagination-item ant-pagination-item-1 ant-pagination-item-active">1</li>
        <li class="ant-pagination-item ant-pagination-item-2">2</li>
        <li class="ant-pagination-next"><button>下一页</button></li>
      </ul>`;

    setupDOM(html);

    const nextInfo = autoPagination.findNextButton();
    expect(nextInfo).not.toBeNull();
    expect(nextInfo.type).toBe("antd");
    expect(nextInfo.isDisabled).toBe(false);
  });

  test("检测 Element UI 分页按钮", () => {
    const html = `
      <div class="el-pagination">
        <button class="btn-prev disabled">上一页</button>
        <ul class="el-pager">
          <li class="number is-active">1</li>
          <li class="number">2</li>
        </ul>
        <button class="btn-next">下一页</button>
      </div>`;

    setupDOM(html);

    const nextInfo = autoPagination.findNextButton();
    expect(nextInfo).not.toBeNull();
    expect(nextInfo.type).toBe("element-ui");
    expect(nextInfo.isDisabled).toBe(false);
  });

  test("检测最后一页（Ant Design）", () => {
    const html = `
      <ul class="ant-pagination">
        <li class="ant-pagination-prev"><button>上一页</button></li>
        <li class="ant-pagination-next ant-pagination-disabled"><button disabled>下一页</button></li>
      </ul>`;

    setupDOM(html);

    const nextInfo = autoPagination.findNextButton();
    expect(nextInfo).not.toBeNull();
    expect(nextInfo.isDisabled).toBe(true);
  });

  test("检测最后一页（Element UI）", () => {
    const html = `
      <div class="el-pagination">
        <button class="btn-prev">上一页</button>
        <button class="btn-next disabled">下一页</button>
      </div>`;

    setupDOM(html);

    const nextInfo = autoPagination.findNextButton();
    expect(nextInfo).not.toBeNull();
    expect(nextInfo.isDisabled).toBe(true);
  });
});

describe("自动翻页功能 - 页码检测", () => {
  test("检测是否为第一页（Ant Design）", () => {
    const html = `
      <ul class="ant-pagination">
        <li class="ant-pagination-prev ant-pagination-disabled">上一页</li>
        <li class="ant-pagination-item ant-pagination-item-active">1</li>
      </ul>`;

    setupDOM(html);

    expect(autoPagination.isFirstPage()).toBe(true);
  });

  test("检测是否为第一页（Element UI）", () => {
    const html = `
      <div class="el-pagination">
        <button class="btn-prev disabled">上一页</button>
        <ul class="el-pager">
          <li class="number is-active">1</li>
        </ul>
      </div>`;

    setupDOM(html);

    expect(autoPagination.isFirstPage()).toBe(true);
  });

  test("获取当前页码（Ant Design）", () => {
    const html = `
      <ul class="ant-pagination">
        <li class="ant-pagination-item ant-pagination-item-1">1</li>
        <li class="ant-pagination-item ant-pagination-item-2">2</li>
        <li class="ant-pagination-item ant-pagination-item-3 ant-pagination-item-active">3</li>
      </ul>`;

    setupDOM(html);

    expect(autoPagination.getCurrentPage()).toBe(3);
  });

  test("获取当前页码（Element UI）", () => {
    const html = `
      <div class="el-pagination">
        <ul class="el-pager">
          <li class="number">1</li>
          <li class="number">2</li>
          <li class="number is-active">5</li>
        </ul>
      </div>`;

    setupDOM(html);

    expect(autoPagination.getCurrentPage()).toBe(5);
  });
});

describe("自动翻页功能 - 数据存储", () => {
  beforeEach(() => {
    // 设置基础 DOM
    setupDOM("<div></div>");
    localStorage.clear();
  });

  test("保存第一页数据（包含表头）", () => {
    // 模拟第一页
    const html = `
      <ul class="ant-pagination">
        <li class="ant-pagination-prev ant-pagination-disabled">上一页</li>
        <li class="ant-pagination-item ant-pagination-item-active">1</li>
      </ul>`;

    setupDOM(html);

    // 模拟 TableExtractor
    global.self = window;
    self.TableExtractor = {
      extractAllTables: () => [
        {
          id: "test_table",
          headers: ["列1", "列2", "列3"],
          rows: [
            ["A1", "A2", "A3"],
            ["B1", "B2", "B3"],
          ],
        },
      ],
    };

    autoPagination.saveTableData(true);

    const stored = localStorage.getItem("table_pagination_data");
    expect(stored).not.toBeNull();

    const data = JSON.parse(stored);
    expect(data.test_table).toBeDefined();
    expect(data.test_table.headers).toEqual(["列1", "列2", "列3"]);
    expect(data.test_table.rows.length).toBe(2);
  });

  test("清空存储的数据", () => {
    setupDOM("<div></div>");

    localStorage.setItem("table_pagination_data", JSON.stringify({ test: {} }));
    localStorage.setItem("table_pagination_meta", JSON.stringify({ page: 1 }));

    autoPagination.clearStoredData();

    expect(localStorage.getItem("table_pagination_data")).toBeNull();
    expect(localStorage.getItem("table_pagination_meta")).toBeNull();
  });

  test("第二页与第一页尾部重叠的行被去重", () => {
    setupDOM(`<ul class="ant-pagination"><li class="ant-pagination-item ant-pagination-item-active">1</li></ul>`);
    global.self = window;
    autoPagination.clearStoredData();

    // Page 1: rows A, B, C
    self.TableExtractor = {
      extractAllTables: () => [{
        id: "dedup_table",
        headers: ["名称", "分数"],
        rows: [["A", 1], ["B", 2], ["C", 3]],
      }],
    };
    autoPagination.saveTableData(true);

    // Page 2: rows C, D, E — "C" overlaps with last row of page 1
    self.TableExtractor = {
      extractAllTables: () => [{
        id: "dedup_table",
        headers: [],
        rows: [["C", 3], ["D", 4], ["E", 5]],
      }],
    };
    autoPagination.saveTableData(false);

    const data = autoPagination.getAllStoredData();
    expect(data.length).toBe(1);
    // Overlap row "C" should be removed; total should be 5 unique rows
    expect(data[0].rows).toEqual([["A", 1], ["B", 2], ["C", 3], ["D", 4], ["E", 5]]);
  });

  test("存储内容损坏时不会阻断本次保存或读取", () => {
    setupDOM(`
      <ul class="ant-pagination">
        <li class="ant-pagination-item ant-pagination-item-active">1</li>
      </ul>`);
    global.self = window;
    self.TableExtractor = {
      extractAllTables: () => [
        {
          id: "safe_table",
          headers: ["列1"],
          rows: [["A1"]],
        },
      ],
    };

    localStorage.setItem("table_pagination_data", "{broken json");
    expect(autoPagination.getAllStoredData()).toBeNull();

    autoPagination.saveTableData(true);
    const data = autoPagination.getAllStoredData();
    expect(data.length).toBe(1);
    expect(data[0].id).toBe("safe_table");
    expect(data[0].rows).toEqual([["A1"]]);
  });
});
