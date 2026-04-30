describe("page bridge deep extraction", () => {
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
