const AutoPagination = require("../src/autoPagination");

function buildPagingDom() {
  document.body.innerHTML = `
    <div class="paging">
      <div class="page-next">
        <a href="javascript:void(0)" data-index="2" class="paging-icon paging__btn paging__btn__next">下一页</a>
      </div>
      <div class="page-content">
        <a href="javascript:void(0)" class="page_start active" data-index="1">1</a>
        <a href="javascript:void(0)" data-index="1" class="notAllowed_prev paging-icon paging__btn">上一页</a>
        <span class="pag-sum">共3页</span>
      </div>
    </div>
    <table id="t1">
      <thead><tr><th>姓名</th><th>年龄</th></tr></thead>
      <tbody></tbody>
    </table>
  `;
}

function setActivePage(p) {
  const a = document.querySelector(".page_start");
  a.classList.add("active");
  a.setAttribute("data-index", String(p));
  a.textContent = String(p);
}

function setTableRowsForPage(p) {
  const tbody = document.querySelector("#t1 tbody");
  tbody.innerHTML = `<tr><td>u${p}</td><td>${20 + p}</td></tr>`;
}

describe("AutoPagination - 自定义分页组件", () => {
  beforeEach(() => {
    buildPagingDom();
    setActivePage(1);
    setTableRowsForPage(1);

    // jsdom 下确保 self 可用
    global.self = window;

    // mock TableExtractor（按当前页返回不同数据）
    self.TableExtractor = {
      extractAllTables: () => {
        const p = AutoPagination.getCurrentPage();
        return [
          {
            id: "t1",
            headers: ["姓名", "年龄"],
            rows: [[`u${p}`, 20 + p]],
            sourceType: "html-table",
            framework: "html",
          },
        ];
      },
    };

    // 点击“下一页”时，模拟页面状态变化
    const next = document.querySelector(".paging__btn__next");
    next.addEventListener("click", () => {
      const cur = AutoPagination.getCurrentPage();
      const total = 3;
      const nxt = Math.min(cur + 1, total);
      setActivePage(nxt);
      setTableRowsForPage(nxt);
      if (nxt >= total) {
        next.classList.add("disabled");
      }
    });
  });

  test("findNextButton 能识别 .paging__btn__next", () => {
    const info = AutoPagination.findNextButton();
    expect(info).toBeTruthy();
    expect(info.type).toBe("custom");
    expect(info.isDisabled).toBe(false);
  });

  test("getCurrentPage 能读取自定义分页 active/data-index", () => {
    expect(AutoPagination.getCurrentPage()).toBe(1);
    setActivePage(2);
    expect(AutoPagination.getCurrentPage()).toBe(2);
  });

  test("startAutoPagination 可自动翻到最后一页并累计 rows", async () => {
    jest.setTimeout(15000);

    const data = await AutoPagination.startAutoPagination();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(1);
    expect(data[0].headers).toEqual(["姓名", "年龄"]);
    // 3 页各 1 行
    expect(data[0].rows.length).toBe(3);
    expect(data[0].rows[0][0]).toBe("u1");
    expect(data[0].rows[2][0]).toBe("u3");
  });
});


