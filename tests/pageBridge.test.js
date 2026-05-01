describe("page bridge deep extraction", () => {
  test("assigns unique ids to multiple anonymous tables of the same type", () => {
    document.body.innerHTML = `
      <div class="tabulator"></div>
      <div class="tabulator"></div>
    `;
    const els = document.querySelectorAll(".tabulator");
    const makeInstance = (name) => ({
      getData() { return [{ name }]; },
      getColumns() { return [{ getDefinition: () => ({ title: "Name", field: "name" }) }]; },
    });
    els[0].__tabulator__ = makeInstance("Alice");
    els[1].__tabulator__ = makeInstance("Bob");

    jest.isolateModules(() => {
      require("../src/pageBridge.js");
    });

    let detail = null;
    window.addEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", (event) => {
      detail = event.detail;
    });
    window.dispatchEvent(
      new CustomEvent("__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__", {
        detail: { requestId: "r-anon" },
      })
    );

    expect(detail.tables.length).toBe(2);
    expect(detail.tables[0].id).toBe("tabulator_0");
    expect(detail.tables[1].id).toBe("tabulator_1");
  });

  test("AG Grid: forEachNode collects all rows with dataCompleteness page-api", () => {
    document.body.innerHTML = `<div class="ag-root" id="grid1"></div>`;
    const el = document.getElementById("grid1");
    const allRows = [
      { name: "Alice", score: 10 },
      { name: "Bob", score: 20 },
      { name: "Cora", score: 30 },
    ];
    el.__agGridApi = {
      forEachNode(cb) {
        allRows.forEach((data) => cb({ data }));
      },
      columnModel: {
        displayedColumns: [
          { getDefinition: () => ({ headerName: "姓名", field: "name" }) },
          { getDefinition: () => ({ headerName: "分数", field: "score" }) },
        ],
      },
    };

    jest.isolateModules(() => {
      require("../src/pageBridge.js");
    });

    let detail = null;
    window.addEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", (event) => {
      detail = event.detail;
    });
    window.dispatchEvent(
      new CustomEvent("__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__", { detail: { requestId: "r-ag" } })
    );

    expect(detail.tables.length).toBe(1);
    expect(detail.tables[0].dataCompleteness).toBe("page-api");
    expect(detail.tables[0].headers).toEqual(["姓名", "分数"]);
    expect(detail.tables[0].rows).toEqual([["Alice", 10], ["Bob", 20], ["Cora", 30]]);
  });

  test("AG Grid: falls back to getRenderedNodes with viewport-only completeness", () => {
    document.body.innerHTML = `<div class="ag-root" id="grid2"></div>`;
    const el = document.getElementById("grid2");
    el.__agGridApi = {
      getRenderedNodes() {
        return [{ data: { name: "Alice", score: 10 } }];
      },
      columnModel: {
        displayedColumns: [
          { getDefinition: () => ({ headerName: "姓名", field: "name" }) },
          { getDefinition: () => ({ headerName: "分数", field: "score" }) },
        ],
      },
    };

    jest.isolateModules(() => {
      require("../src/pageBridge.js");
    });

    let detail = null;
    window.addEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", (event) => {
      detail = event.detail;
    });
    window.dispatchEvent(
      new CustomEvent("__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__", { detail: { requestId: "r-ag-vp" } })
    );

    expect(detail.tables.length).toBe(1);
    expect(detail.tables[0].dataCompleteness).toBe("viewport-only");
    expect(detail.tables[0].rows).toEqual([["Alice", 10]]);
  });

  test("returns page-world Tabulator API data through custom events", () => {
    document.body.innerHTML = `
      <div class="tabulator" id="orders"></div>
    `;
    const el = document.getElementById("orders");
    el.__tabulator__ = {
      getData() {
        return [
          { name: "Alice", amount: 10, secret: "x" },
          { name: "Bob", amount: 20, secret: "y" },
          { name: "Cora", amount: 30, secret: "z" },
        ];
      },
      getColumns() {
        return [
          { getDefinition: () => ({ title: "姓名", field: "name" }) },
          { getDefinition: () => ({ title: "金额", field: "amount" }) },
          { getDefinition: () => ({ title: "内部", field: "secret", visible: false }) },
        ];
      },
    };

    jest.isolateModules(() => {
      require("../src/pageBridge.js");
    });

    let detail = null;
    window.addEventListener("__FORM_EXPORTER_DEEP_EXTRACT_RESPONSE__", (event) => {
      detail = event.detail;
    });
    window.dispatchEvent(
      new CustomEvent("__FORM_EXPORTER_DEEP_EXTRACT_REQUEST__", {
        detail: { requestId: "r1" },
      })
    );

    expect(detail.requestId).toBe("r1");
    expect(detail.tables.length).toBe(1);
    expect(detail.tables[0].deepExtracted).toBe(true);
    expect(detail.tables[0].dataCompleteness).toBe("page-api");
    expect(detail.tables[0].headers).toEqual(["姓名", "金额"]);
    expect(detail.tables[0].hiddenColumns).toEqual(["内部"]);
    expect(detail.tables[0].rows).toEqual([
      ["Alice", 10],
      ["Bob", 20],
      ["Cora", 30],
    ]);
  });
});
