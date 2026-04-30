const { JSDOM } = require("jsdom");
const tableExtractor = require("../src/tableExtractor.js");

function extractOne(html) {
  const dom = new JSDOM(html);
  const res = tableExtractor.extractAllTables(dom.window.document);
  expect(res.length).toBe(1);
  return res[0];
}

describe("configured framework table adapters", () => {
  test("extracts Naive UI data table", () => {
    const table = extractOne(`
      <div class="n-data-table" id="naive">
        <div class="n-data-table-thead"><table><thead><tr><th class="n-data-table-th">姓名</th><th class="n-data-table-th">年龄</th></tr></thead></table></div>
        <div class="n-data-table-tbody"><table><tbody>
          <tr class="n-data-table-tr"><td class="n-data-table-td">Alice</td><td class="n-data-table-td">30</td></tr>
          <tr class="n-data-table-tr"><td class="n-data-table-td">Bob</td><td class="n-data-table-td">25</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("naive-ui");
    expect(table.headers).toEqual(["姓名", "年龄"]);
    expect(table.rows).toEqual([["Alice", 30], ["Bob", 25]]);
  });

  test("extracts Arco table and skips fixed columns", () => {
    const table = extractOne(`
      <div class="arco-table" id="arco">
        <div class="arco-table-fixed-left"><table><thead><tr><th>ID</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table></div>
        <div class="arco-table-header"><table><thead><tr><th class="arco-table-th">产品</th><th class="arco-table-th">库存</th></tr></thead></table></div>
        <div class="arco-table-body"><table><tbody>
          <tr class="arco-table-tr"><td class="arco-table-td">iPhone</td><td class="arco-table-td">10</td></tr>
          <tr class="arco-table-tr"><td class="arco-table-td">MacBook</td><td class="arco-table-td">3</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("arco-design");
    expect(table.headers).toEqual(["产品", "库存"]);
    expect(table.rows).toEqual([["iPhone", 10], ["MacBook", 3]]);
  });

  test("extracts Semi UI table", () => {
    const table = extractOne(`
      <div class="semi-table" id="semi">
        <div class="semi-table-header"><table><thead><tr><th class="semi-table-row-head">订单</th><th class="semi-table-row-head">金额</th></tr></thead></table></div>
        <div class="semi-table-body"><table><tbody>
          <tr class="semi-table-row"><td class="semi-table-row-cell">A001</td><td class="semi-table-row-cell">99</td></tr>
          <tr class="semi-table-row"><td class="semi-table-row-cell">A002</td><td class="semi-table-row-cell">120</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("semi-ui");
    expect(table.headers).toEqual(["订单", "金额"]);
    expect(table.rows[1]).toEqual(["A002", 120]);
  });

  test("extracts TDesign table", () => {
    const table = extractOne(`
      <div class="t-table" id="tdesign">
        <div class="t-table__header"><table><thead><tr><th>城市</th><th>人数</th></tr></thead></table></div>
        <div class="t-table__body"><table><tbody>
          <tr class="t-table__row"><td>北京</td><td>200</td></tr>
          <tr class="t-table__row"><td>上海</td><td>180</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("tdesign");
    expect(table.headers).toEqual(["城市", "人数"]);
    expect(table.rows).toEqual([["北京", 200], ["上海", 180]]);
  });

  test("extracts VXE Table main body", () => {
    const table = extractOne(`
      <div class="vxe-table" id="vxe">
        <div class="fixed-left--wrapper"><table><thead><tr><th>固定</th></tr></thead></table></div>
        <div class="vxe-table--header-wrapper"><table><thead><tr><th><div class="vxe-cell">名称</div></th><th><div class="vxe-cell">状态</div></th></tr></thead></table></div>
        <div class="vxe-table--body-wrapper"><table><tbody>
          <tr class="vxe-body--row"><td><div class="vxe-cell">任务1</div></td><td><div class="vxe-cell">完成</div></td></tr>
          <tr class="vxe-body--row"><td><div class="vxe-cell">任务2</div></td><td><div class="vxe-cell">进行中</div></td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("vxe-table");
    expect(table.headers).toEqual(["名称", "状态"]);
    expect(table.rows[0]).toEqual(["任务1", "完成"]);
  });

  test("extracts Layui table view", () => {
    const table = extractOne(`
      <div class="layui-table-view" id="layui">
        <div class="layui-table-header"><table><thead><tr><th><div class="layui-table-cell">账号</div></th><th><div class="layui-table-cell">角色</div></th></tr></thead></table></div>
        <div class="layui-table-body"><table><tbody>
          <tr><td><div class="layui-table-cell">alice</div></td><td><div class="layui-table-cell">admin</div></td></tr>
          <tr><td><div class="layui-table-cell">bob</div></td><td><div class="layui-table-cell">user</div></td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("layui-table");
    expect(table.headers).toEqual(["账号", "角色"]);
    expect(table.rows[1]).toEqual(["bob", "user"]);
  });

  test("extracts Prime DataTable", () => {
    const table = extractOne(`
      <div class="p-datatable" id="prime">
        <div class="p-datatable-wrapper"><table>
          <thead class="p-datatable-thead"><tr><th>名称</th><th>数量</th></tr></thead>
          <tbody class="p-datatable-tbody"><tr><td>铅笔</td><td>8</td></tr><tr><td>钢笔</td><td>6</td></tr></tbody>
        </table></div>
      </div>`);
    expect(table.framework).toBe("prime-datatable");
    expect(table.headers).toEqual(["名称", "数量"]);
    expect(table.rows).toEqual([["铅笔", 8], ["钢笔", 6]]);
  });

  test("extracts Quasar QTable", () => {
    const table = extractOne(`
      <div class="q-table__container" id="quasar">
        <div class="q-table__middle"><table class="q-table">
          <thead><tr><th>文件</th><th>大小</th></tr></thead>
          <tbody><tr><td>a.txt</td><td>12</td></tr><tr><td>b.txt</td><td>24</td></tr></tbody>
        </table></div>
      </div>`);
    expect(table.framework).toBe("quasar-qtable");
    expect(table.headers).toEqual(["文件", "大小"]);
    expect(table.rows[0]).toEqual(["a.txt", 12]);
  });

  test("extracts DevExtreme DataGrid", () => {
    const table = extractOne(`
      <div class="dx-datagrid" id="dx">
        <div class="dx-datagrid-headers"><table><tbody><tr class="dx-header-row"><td>客户</td><td>等级</td></tr></tbody></table></div>
        <div class="dx-datagrid-rowsview"><table><tbody>
          <tr class="dx-data-row"><td>Acme</td><td>1</td></tr>
          <tr class="dx-data-row"><td>Beta</td><td>2</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("devextreme-datagrid");
    expect(table.headers).toEqual(["客户", "等级"]);
    expect(table.rows[1]).toEqual(["Beta", 2]);
  });

  test("extracts Kendo Grid", () => {
    const table = extractOne(`
      <div class="k-grid" id="kendo">
        <div class="k-grid-header"><table><thead><tr><th class="k-table-th">地区</th><th class="k-table-th">销售额</th></tr></thead></table></div>
        <div class="k-grid-content"><table><tbody>
          <tr class="k-table-row"><td class="k-table-td">华北</td><td class="k-table-td">300</td></tr>
          <tr class="k-table-row"><td class="k-table-td">华南</td><td class="k-table-td">260</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("kendo-grid");
    expect(table.headers).toEqual(["地区", "销售额"]);
    expect(table.rows[0]).toEqual(["华北", 300]);
  });

  test("extracts Syncfusion Grid", () => {
    const table = extractOne(`
      <div class="e-grid" id="syncfusion">
        <div class="e-gridheader"><table><thead><tr><th class="e-headercell"><span class="e-headertext">商品</span></th><th class="e-headercell"><span class="e-headertext">价格</span></th></tr></thead></table></div>
        <div class="e-gridcontent"><table><tbody>
          <tr class="e-row"><td class="e-rowcell">鼠标</td><td class="e-rowcell">199</td></tr>
          <tr class="e-row"><td class="e-rowcell">键盘</td><td class="e-rowcell">399</td></tr>
        </tbody></table></div>
      </div>`);
    expect(table.framework).toBe("syncfusion-grid");
    expect(table.headers).toEqual(["商品", "价格"]);
    expect(table.rows[1]).toEqual(["键盘", 399]);
  });

  test("extracts Handsontable master table", () => {
    const table = extractOne(`
      <div class="handsontable" id="hot">
        <div class="ht_clone_left"><table><tbody><tr><td>固定</td></tr></tbody></table></div>
        <div class="ht_master"><table>
          <thead><tr><th>列A</th><th>列B</th></tr></thead>
          <tbody><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr></tbody>
        </table></div>
      </div>`);
    expect(table.framework).toBe("handsontable");
    expect(table.headers).toEqual(["列A", "列B"]);
    expect(table.rows).toEqual([["A1", "B1"], ["A2", "B2"]]);
  });

  test("extracts Tabulator", () => {
    const table = extractOne(`
      <div class="tabulator" id="tabulator">
        <div class="tabulator-header"><div class="tabulator-col"><div class="tabulator-col-title">任务</div></div><div class="tabulator-col"><div class="tabulator-col-title">分数</div></div></div>
        <div class="tabulator-tableholder"><div class="tabulator-table">
          <div class="tabulator-row"><div class="tabulator-cell">测试</div><div class="tabulator-cell">95</div></div>
          <div class="tabulator-row"><div class="tabulator-cell">发布</div><div class="tabulator-cell">88</div></div>
        </div></div>
      </div>`);
    expect(table.framework).toBe("tabulator");
    expect(table.headers).toEqual(["任务", "分数"]);
    expect(table.rows[0]).toEqual(["测试", 95]);
  });

  test("extracts SlickGrid", () => {
    const table = extractOne(`
      <div class="slickgrid-container" id="slick">
        <div class="slick-header-columns"><div class="slick-header-column">名称</div><div class="slick-header-column">完成率</div></div>
        <div class="slick-viewport"><div class="grid-canvas">
          <div class="slick-row"><div class="slick-cell">项目A</div><div class="slick-cell">80</div></div>
          <div class="slick-row"><div class="slick-cell">项目B</div><div class="slick-cell">65</div></div>
        </div></div>
      </div>`);
    expect(table.framework).toBe("slickgrid");
    expect(table.headers).toEqual(["名称", "完成率"]);
    expect(table.rows[1]).toEqual(["项目B", 65]);
  });

  test("uses Tabulator API data when virtual scrolling renders only visible rows", () => {
    const dom = new JSDOM(`
      <div class="tabulator" id="tabulator-api">
        <div class="tabulator-header"><div class="tabulator-col"><div class="tabulator-col-title">任务</div></div><div class="tabulator-col"><div class="tabulator-col-title">分数</div></div></div>
        <div class="tabulator-tableholder"><div class="tabulator-table">
          <div class="tabulator-row"><div class="tabulator-cell">测试</div><div class="tabulator-cell">95</div></div>
          <div class="tabulator-row"><div class="tabulator-cell">发布</div><div class="tabulator-cell">88</div></div>
        </div></div>
      </div>`);
    const el = dom.window.document.getElementById("tabulator-api");
    el.__tabulator__ = {
      getData() {
        return [
          { task: "测试", score: 95, internal: "x" },
          { task: "发布", score: 88, internal: "x" },
          { task: "验收", score: 91, internal: "x" },
          { task: "归档", score: 86, internal: "x" },
        ];
      },
      getColumns() {
        return [
          { getDefinition: () => ({ title: "任务", field: "task" }) },
          { getDefinition: () => ({ title: "分数", field: "score" }) },
          { getDefinition: () => ({ title: "内部", field: "internal", visible: false }) },
        ];
      },
    };

    const res = tableExtractor.extractAllTables(dom.window.document);
    expect(res.length).toBe(1);
    expect(res[0].deepExtracted).toBe(true);
    expect(res[0].dataCompleteness).toBe("framework-api");
    expect(res[0].renderedRowCount).toBe(2);
    expect(res[0].headers).toEqual(["任务", "分数"]);
    expect(res[0].hiddenColumns).toEqual(["内部"]);
    expect(res[0].rows).toEqual([
      ["测试", 95],
      ["发布", 88],
      ["验收", 91],
      ["归档", 86],
    ]);
  });

  test("uses Handsontable API data and generated columns for source arrays", () => {
    const dom = new JSDOM(`
      <div class="handsontable" id="hot-api">
        <div class="ht_master"><table>
          <thead><tr><th>列A</th><th>列B</th></tr></thead>
          <tbody><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr></tbody>
        </table></div>
      </div>`);
    const el = dom.window.document.getElementById("hot-api");
    el.__handsontable = {
      getSourceData() {
        return [
          ["A1", "B1"],
          ["A2", "B2"],
          ["A3", "B3"],
        ];
      },
      getSettings() {
        return { columns: [{ title: "列A" }, { title: "列B" }] };
      },
    };

    const res = tableExtractor.extractAllTables(dom.window.document);
    expect(res.length).toBe(1);
    expect(res[0].deepExtracted).toBe(true);
    expect(res[0].headers).toEqual(["列A", "列B"]);
    expect(res[0].rows).toEqual([
      ["A1", "B1"],
      ["A2", "B2"],
      ["A3", "B3"],
    ]);
  });
});
