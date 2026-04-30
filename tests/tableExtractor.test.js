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
