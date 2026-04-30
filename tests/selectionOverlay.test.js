const { JSDOM } = require("jsdom");

describe("Selection Overlay", () => {
  function rect(left, top, width, height) {
    return {
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    };
  }

  function setRect(el, bounds) {
    el.getBoundingClientRect = jest.fn(() => rect(bounds.left, bounds.top, bounds.width, bounds.height));
  }

  test("snaps a partial right-drag rectangle to the whole matching table", () => {
    const overlay = require("../src/selectionOverlay.js");
    const dom = new JSDOM(`
      <div class="toolbar"></div>
      <table id="orders">
        <thead><tr><th>Order</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>A-001</td><td>12</td><td>Paid</td></tr>
          <tr><td>A-002</td><td>24</td><td>Open</td></tr>
        </tbody>
      </table>
    `);
    const doc = dom.window.document;
    const table = doc.getElementById("orders");
    setRect(table, { left: 80, top: 120, width: 480, height: 220 });

    const match = overlay.findBestTableForRect(
      doc,
      rect(120, 150, 90, 120)
    );

    expect(match.element).toBe(table);
    expect(match.completedRect).toEqual(rect(80, 120, 480, 220));
  });

  test("prefers the table with the strongest overlap", () => {
    const overlay = require("../src/selectionOverlay.js");
    const dom = new JSDOM(`
      <table id="users"><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr><tr><td>Lin</td></tr></tbody></table>
      <table id="orders"><thead><tr><th>Order</th></tr></thead><tbody><tr><td>1</td></tr><tr><td>2</td></tr></tbody></table>
    `);
    const doc = dom.window.document;
    const users = doc.getElementById("users");
    const orders = doc.getElementById("orders");
    setRect(users, { left: 20, top: 40, width: 300, height: 160 });
    setRect(orders, { left: 20, top: 260, width: 520, height: 220 });

    const match = overlay.findBestTableForRect(
      doc,
      rect(60, 300, 180, 120)
    );

    expect(match.element).toBe(orders);
  });

  test("does not start selection from editable controls", () => {
    const overlay = require("../src/selectionOverlay.js");
    const dom = new JSDOM(`
      <input id="filter" />
      <div id="plain"></div>
    `);
    const doc = dom.window.document;

    expect(overlay.isEditableTarget(doc.getElementById("filter"))).toBe(true);
    expect(overlay.isEditableTarget(doc.getElementById("plain"))).toBe(false);
  });

  test("clears the selected table when left-clicking outside the table and export UI", () => {
    jest.isolateModules(() => {
      const overlay = require("../src/selectionOverlay.js");
      const dom = new JSDOM(`
        <div id="outside">Outside toolbar</div>
        <table id="orders">
          <thead><tr><th>Order</th><th>Total</th></tr></thead>
          <tbody>
            <tr><td>A-001</td><td>12</td></tr>
            <tr><td>A-002</td><td>24</td></tr>
          </tbody>
        </table>
      `, { pretendToBeVisual: true });
      const doc = dom.window.document;
      const table = doc.getElementById("orders");
      setRect(table, { left: 80, top: 120, width: 480, height: 220 });

      overlay.install(doc);
      table.dispatchEvent(new dom.window.MouseEvent("mousedown", {
        bubbles: true,
        button: 2,
        clientX: 120,
        clientY: 150,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mousemove", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mouseup", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));

      const host = doc.querySelector('[data-fe-selection-ui="1"]');
      const snap = host.shadowRoot.querySelector(".snap");
      const panel = host.shadowRoot.querySelector(".panel");
      expect(snap.style.display).toBe("block");
      expect(panel.style.display).toBe("block");

      doc.getElementById("outside").dispatchEvent(new dom.window.MouseEvent("mousedown", {
        bubbles: true,
        button: 0,
        clientX: 20,
        clientY: 20,
      }));

      expect(snap.style.display).toBe("none");
      expect(panel.style.display).toBe("none");
    });
  });

  test("keeps the selected table visible when the page scrolls", () => {
    jest.isolateModules(() => {
      const overlay = require("../src/selectionOverlay.js");
      const dom = new JSDOM(`
        <table id="orders">
          <thead><tr><th>Order</th><th>Total</th></tr></thead>
          <tbody>
            <tr><td>A-001</td><td>12</td></tr>
            <tr><td>A-002</td><td>24</td></tr>
          </tbody>
        </table>
      `, { pretendToBeVisual: true });
      const doc = dom.window.document;
      const table = doc.getElementById("orders");
      setRect(table, { left: 80, top: 120, width: 480, height: 220 });

      overlay.install(doc);
      table.dispatchEvent(new dom.window.MouseEvent("mousedown", {
        bubbles: true,
        button: 2,
        clientX: 120,
        clientY: 150,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mousemove", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mouseup", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));

      const host = doc.querySelector('[data-fe-selection-ui="1"]');
      const snap = host.shadowRoot.querySelector(".snap");
      expect(snap.style.display).toBe("block");

      dom.window.dispatchEvent(new dom.window.Event("scroll"));

      expect(snap.style.display).toBe("block");
    });
  });

  test("shows only left and right resize handles after selecting a table", () => {
    jest.isolateModules(() => {
      const overlay = require("../src/selectionOverlay.js");
      const dom = new JSDOM(`
        <table id="orders">
          <thead><tr><th>Order</th><th>Total</th></tr></thead>
          <tbody>
            <tr><td>A-001</td><td>12</td></tr>
            <tr><td>A-002</td><td>24</td></tr>
          </tbody>
        </table>
      `, { pretendToBeVisual: true });
      const doc = dom.window.document;
      const table = doc.getElementById("orders");
      setRect(table, { left: 80, top: 120, width: 480, height: 220 });

      overlay.install(doc);
      table.dispatchEvent(new dom.window.MouseEvent("mousedown", {
        bubbles: true,
        button: 2,
        clientX: 120,
        clientY: 150,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mousemove", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mouseup", {
        bubbles: true,
        button: 2,
        clientX: 260,
        clientY: 240,
      }));

      const host = doc.querySelector('[data-fe-selection-ui="1"]');
      const handles = Array.from(
        host.shadowRoot.querySelectorAll("[data-fe-resize-handle]")
      ).map((handle) => handle.getAttribute("data-fe-resize-handle"));

      expect(handles.sort()).toEqual(["e", "w"]);
    });
  });

  test("maps an adjusted selection rectangle to data columns and excludes operation columns outside it", () => {
    const overlay = require("../src/selectionOverlay.js");
    const dom = new JSDOM(`
      <table id="companies">
        <thead>
          <tr>
            <th><input type="checkbox" /></th>
            <th>企业名称</th>
            <th>企查分</th>
            <th>登记状态</th>
            <th>所属分组</th>
            <th>成立时间</th>
            <th>注册资本</th>
            <th>实缴资本</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><input type="checkbox" /></td>
            <td>建湖县水资源管理办公室</td>
            <td>暂无评分</td>
            <td>在业</td>
            <td>默认分组</td>
            <td>-</td>
            <td>17.7万元</td>
            <td>-</td>
            <td>移除 添加关联方</td>
          </tr>
        </tbody>
      </table>
    `);
    const doc = dom.window.document;
    const table = doc.getElementById("companies");
    const headers = Array.from(table.querySelectorAll("th"));
    setRect(table, { left: 20, top: 100, width: 900, height: 220 });
    headers.forEach((header, index) => {
      setRect(header, { left: 20 + index * 100, top: 100, width: 100, height: 44 });
    });

    const indices = overlay.getSelectedColumnIndices(
      table,
      rect(20, 100, 800, 220)
    );

    expect(indices).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  test("filters table data with selected data column indices before exporting", () => {
    const injector = require("../src/injectButtons.js");
    const filtered = injector.filterTableDataByColumns(
      {
        id: "companies",
        title: "companies",
        headers: ["企业名称", "企查分", "登记状态", "操作"],
        rows: [["建湖县水资源管理办公室", "暂无评分", "在业", "移除 添加关联方"]],
      },
      [0, 1, 2]
    );

    expect(filtered.headers).toEqual(["企业名称", "企查分", "登记状态"]);
    expect(filtered.rows).toEqual([["建湖县水资源管理办公室", "暂无评分", "在业"]]);
  });

  test("exports all columns after initial full-table snap even when some headers are outside the viewport", () => {
    jest.isolateModules(() => {
      const overlay = require("../src/selectionOverlay.js");
      const exportContainer = jest.fn();
      self.TableButtonInjector = { exportContainer };
      self.TableExtractor = {
        extractFromElement: () => ({
          id: "wide",
          headers: ["固定列", "可见列", "需横向滚动列"],
          rows: [["A", "B", "C"]],
        }),
      };

      const dom = new JSDOM(`
        <div class="ant-table" id="wide">
          <div class="ant-table-header">
            <table>
              <thead>
                <tr>
                  <th>固定列</th>
                  <th>可见列</th>
                  <th>需横向滚动列</th>
                </tr>
              </thead>
            </table>
          </div>
          <div class="ant-table-body">
            <table>
              <tbody><tr><td>A</td><td>B</td><td>C</td></tr></tbody>
            </table>
          </div>
        </div>
      `, { pretendToBeVisual: true });
      const doc = dom.window.document;
      const table = doc.getElementById("wide");
      const headers = Array.from(table.querySelectorAll("th"));
      setRect(table, { left: 20, top: 100, width: 500, height: 220 });
      setRect(headers[0], { left: 20, top: 100, width: 160, height: 44 });
      setRect(headers[1], { left: 180, top: 100, width: 160, height: 44 });
      setRect(headers[2], { left: 720, top: 100, width: 180, height: 44 });

      overlay.install(doc);
      table.dispatchEvent(new dom.window.MouseEvent("mousedown", {
        bubbles: true,
        button: 2,
        clientX: 40,
        clientY: 130,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mousemove", {
        bubbles: true,
        button: 2,
        clientX: 500,
        clientY: 260,
      }));
      doc.dispatchEvent(new dom.window.MouseEvent("mouseup", {
        bubbles: true,
        button: 2,
        clientX: 500,
        clientY: 260,
      }));

      const host = doc.querySelector('[data-fe-selection-ui="1"]');
      const csvButton = Array.from(host.shadowRoot.querySelectorAll(".btn"))
        .find((button) => button.textContent === "CSV");
      csvButton.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));

      expect(exportContainer).toHaveBeenCalledWith(table, "csv", {});
    });
  });
});
