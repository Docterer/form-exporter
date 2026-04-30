const { JSDOM } = require('jsdom');
const tableExtractor = require('../src/tableExtractor.js');

describe('Table Extractor - HTML table', () => {
  test('extracts headers and rows', () => {
    const html = `
      <table id="t1">
        <thead><tr><th>姓名</th><th>年龄</th><th>注册时间</th></tr></thead>
        <tbody>
          <tr><td>Alice</td><td>30</td><td>2024-01-02</td></tr>
          <tr><td>Bob</td><td>28</td><td>2023-12-31</td></tr>
        </tbody>
      </table>`;
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const res = tableExtractor.extractAllTables(doc);
    expect(res.length).toBe(1);
    expect(res[0].headers).toEqual(['姓名', '年龄', '注册时间']);
    expect(res[0].rows[0][0]).toBe('Alice');
    expect(res[0].rows[0][1]).toBe(30);
    expect(res[0].rows[1][1]).toBe(28);
  });

  test('handles colspan and rowspan consistently for full-page and selected-table extraction', () => {
    const html = `
      <table id="complex">
        <thead>
          <tr><th colspan="2">用户</th><th>城市</th></tr>
          <tr><th>姓名</th><th>年龄</th><th>城市</th></tr>
        </thead>
        <tbody>
          <tr><td rowspan="2">Alice</td><td>30</td><td>北京</td></tr>
          <tr><td>31</td><td>上海</td></tr>
        </tbody>
      </table>`;
    const dom = new JSDOM(html);
    const table = dom.window.document.querySelector('table');

    const all = tableExtractor.extractAllTables(dom.window.document);
    const selected = tableExtractor.extractFromElement(table);

    expect(all.length).toBe(1);
    expect(all[0].headers).toEqual(['姓名', '年龄', '城市']);
    expect(all[0].rows).toEqual([
      ['Alice', 30, '北京'],
      ['', 31, '上海'],
    ]);
    expect(selected.rows).toEqual(all[0].rows);
  });

  test('does not count thead rows as data when table has no tbody', () => {
    const html = `
      <table id="thead-only">
        <thead>
          <tr><th colspan="2">用户</th></tr>
          <tr><th>姓名</th><th>年龄</th></tr>
        </thead>
        <tr><td>Alice</td><td>30</td></tr>
      </table>`;
    const dom = new JSDOM(html);
    const table = dom.window.document.querySelector('table');

    expect(tableExtractor.isValidDataTable(table)).toBe(false);
    expect(tableExtractor.extractHtmlTables(dom.window.document)).toEqual([]);
  });

  test('exports cell content without disclosure controls and preserves visual relation connectors', () => {
    const html = `
      <table id="visual-cells">
        <thead><tr><th>关联路径详情</th><th>备注</th></tr></thead>
        <tbody>
          <tr>
            <td>
              <div class="relation-card">
                <span>中国建筑第五工程局有限公司</span>
                <span class="relation-line" aria-hidden="true"></span>
                <span>控制关系</span>
                <svg aria-hidden="true" width="20" height="6"><line x1="0" y1="3" x2="20" y2="3"></line></svg>
                <span>中国投资有限责任公司</span>
                <button type="button" aria-expanded="false">查看更多(0)</button>
              </div>
              <div>中交宏禹（湖南）水利工程有限公司</div>
            </td>
            <td>
              <span title="这是一段完整的很长备注内容">这是一段完整的...</span>
              <button type="button">展开</button>
            </td>
          </tr>
          <tr>
            <td>
              <span>中国建筑第五工程局有限公司</span>
              <span class="connector-arrow"></span>
              <span>浙江信达地产有限公司</span>
            </td>
            <td data-full-text="另一段完整备注">另一段...</td>
          </tr>
        </tbody>
      </table>`;
    const dom = new JSDOM(html);
    const res = tableExtractor.extractAllTables(dom.window.document);

    expect(res.length).toBe(1);
    expect(res[0].rows[0][0]).toBe(
      '中国建筑第五工程局有限公司 -> 控制关系 -> 中国投资有限责任公司\n中交宏禹（湖南）水利工程有限公司'
    );
    expect(res[0].rows[0][0]).not.toContain('查看更多');
    expect(res[0].rows[0][1]).toBe('这是一段完整的很长备注内容');
    expect(res[0].rows[0][1]).not.toContain('展开');
    expect(res[0].rows[1][0]).toBe('中国建筑第五工程局有限公司 -> 浙江信达地产有限公司');
    expect(res[0].rows[1][1]).toBe('另一段完整备注');
  });

  test('preserves connector direction and drops inline ellipsis disclosure prompts', () => {
    const html = `
      <table id="directional-cells">
        <thead><tr><th>路径</th><th>说明</th></tr></thead>
        <tbody>
          <tr>
            <td>
              <span>公司A</span>
              <span class="relation-arrow-right"></span>
              <span>公司B</span>
              <span class="relation-arrow-left"></span>
              <span>公司C</span>
              <span class="highlight">...展开</span>
            </td>
            <td>
              <span title="完整说明文本包含所有内容">完整说明...</span>
              <span class="highlight">【...展开】</span>
            </td>
          </tr>
          <tr>
            <td>
              <span>公司X</span>
              <svg aria-hidden="true" class="relation-svg" width="20" height="6">
                <line x1="20" y1="3" x2="0" y2="3"></line>
              </svg>
              <span>公司Y</span>
            </td>
            <td data-full-text="第二条完整说明">第二条...</td>
          </tr>
        </tbody>
      </table>`;
    const dom = new JSDOM(html);
    const res = tableExtractor.extractAllTables(dom.window.document);

    expect(res[0].rows[0][0]).toBe('公司A -> 公司B <- 公司C');
    expect(res[0].rows[0][0]).not.toContain('展开');
    expect(res[0].rows[0][1]).toBe('完整说明文本包含所有内容');
    expect(res[0].rows[0][1]).not.toContain('展开');
    expect(res[0].rows[1][0]).toBe('公司X <- 公司Y');
    expect(res[0].rows[1][1]).toBe('第二条完整说明');
  });
});

describe('Table Extractor - ARIA grid', () => {
  test('extracts grid headers and rows', () => {
    const html = `
      <div id="g1" role="grid">
        <div role="row"><div role="columnheader">ID</div><div role="columnheader">Name</div></div>
        <div role="row"><div role="gridcell">1</div><div role="gridcell">Foo</div></div>
        <div role="row"><div role="gridcell">2</div><div role="gridcell">Bar</div></div>
      </div>`;
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const res = tableExtractor.extractAllTables(doc);
    expect(res.length).toBe(1);
    expect(res[0].headers).toEqual(['ID', 'Name']);
    expect(res[0].rows[0][0]).toBe(1);
    expect(res[0].rows[1][1]).toBe('Bar');
  });
});
