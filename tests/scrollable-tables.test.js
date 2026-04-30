const { JSDOM } = require('jsdom');
const tableExtractor = require('../src/tableExtractor.js');

describe('滚动表格提取 - Ant Design 固定列排除', () => {
  test('只提取主滚动区域，排除左右固定列', () => {
    // 模拟 Ant Design 带固定列的表格结构
    const html = `
      <div class="ant-table" id="antd-table-1">
        <!-- 左固定列 -->
        <div class="ant-table-fixed-left">
          <div class="ant-table-header">
            <table><thead><tr><th>固定ID</th></tr></thead></table>
          </div>
          <div class="ant-table-body">
            <table><tbody>
              <tr><td>L1</td></tr>
              <tr><td>L2</td></tr>
            </tbody></table>
          </div>
        </div>
        
        <!-- 主滚动区域 -->
        <div class="ant-table-content">
          <div class="ant-table-header">
            <table><thead><tr>
              <th class="ant-table-selection-column"><input type="checkbox" /></th>
              <th class="ant-table-row-expand-icon-cell"><button class="ant-table-row-expand-icon" aria-label="Expand row"></button></th>
              <th class="ant-table-cell">姓名</th>
              <th class="ant-table-cell">年龄</th>
              <th class="ant-table-cell">城市</th>
            </tr></thead></table>
          </div>
          <div class="ant-table-body">
            <table><tbody>
              <tr>
                <td class="ant-table-selection-column"><input type="checkbox" checked /></td>
                <td class="ant-table-row-expand-icon-cell"><button class="ant-table-row-expand-icon" aria-label="Expand row"></button></td>
                <td class="ant-table-cell">Alice</td>
                <td class="ant-table-cell">30</td>
                <td class="ant-table-cell">北京</td>
              </tr>
              <tr>
                <td class="ant-table-selection-column"><input type="checkbox" /></td>
                <td class="ant-table-row-expand-icon-cell"><button class="ant-table-row-expand-icon" aria-label="Expand row"></button></td>
                <td class="ant-table-cell">Bob</td>
                <td class="ant-table-cell">25</td>
                <td class="ant-table-cell">上海</td>
              </tr>
            </tbody></table>
          </div>
        </div>
        
        <!-- 右固定列 -->
        <div class="ant-table-fixed-right">
          <div class="ant-table-header">
            <table><thead><tr><th>操作</th></tr></thead></table>
          </div>
          <div class="ant-table-body">
            <table><tbody>
              <tr><td>编辑</td></tr>
              <tr><td>删除</td></tr>
            </tbody></table>
          </div>
        </div>
      </div>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const container = doc.querySelector('.ant-table');
    const result = tableExtractor.extractAntdFromContainer(container);
    
    // 验证只提取了主滚动区域的数据
    expect(result.headers).toEqual(['姓名', '年龄', '城市']);
    expect(result.rows.length).toBe(2);
    expect(result.rows[0]).toEqual(['Alice', 30, '北京']);
    expect(result.rows[1]).toEqual(['Bob', 25, '上海']);
    expect(result.framework).toBe('ant-design');
    
    // 确保没有提取固定列数据
    expect(result.headers).not.toContain('固定ID');
    expect(result.headers).not.toContain('操作');
    // 确保 selection/expand 列未被导出（header 文本常为空）
    expect(result.headers).not.toContain('');
  });
});

describe('滚动表格提取 - Element UI 固定列排除', () => {
  test('只提取主滚动区域，排除左右固定列', () => {
    // 模拟 Element UI 带固定列的表格结构
    const html = `
      <div class="el-table" id="element-table-1">
        <!-- 左固定列 -->
        <div class="el-table__fixed">
          <div class="el-table__header-wrapper">
            <table class="el-table__header">
              <thead><tr><th><div class="cell">ID</div></th></tr></thead>
            </table>
          </div>
          <div class="el-table__body-wrapper">
            <table class="el-table__body">
              <tbody>
                <tr><td><div class="cell">1</div></td></tr>
                <tr><td><div class="cell">2</div></td></tr>
              </tbody>
            </table>
          </div>
        </div>
        
        <!-- 主滚动区域 -->
        <div class="el-table__header-wrapper">
          <table class="el-table__header">
            <thead><tr>
              <th class="el-table-column--selection"><div class="cell"><input type="checkbox" /></div></th>
              <th class="el-table__expand-column"><div class="cell"></div></th>
              <th><div class="cell">产品名称</div></th>
              <th><div class="cell">价格</div></th>
              <th><div class="cell">库存</div></th>
            </tr></thead>
          </table>
        </div>
        <div class="el-table__body-wrapper">
          <table class="el-table__body">
            <tbody>
              <tr>
                <td class="el-table-column--selection"><div class="cell"><input type="checkbox" checked /></div></td>
                <td class="el-table__expand-column"><div class="cell"><span class="el-table__expand-icon" aria-label="Expand">+</span></div></td>
                <td><div class="cell">iPhone</div></td>
                <td><div class="cell">5999</div></td>
                <td><div class="cell">100</div></td>
              </tr>
              <tr>
                <td class="el-table-column--selection"><div class="cell"><input type="checkbox" /></div></td>
                <td class="el-table__expand-column"><div class="cell"><span class="el-table__expand-icon" aria-label="Expand">+</span></div></td>
                <td><div class="cell">MacBook</div></td>
                <td><div class="cell">9999</div></td>
                <td><div class="cell">50</div></td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <!-- 右固定列 -->
        <div class="el-table__fixed-right">
          <div class="el-table__header-wrapper">
            <table class="el-table__header">
              <thead><tr><th><div class="cell">操作</div></th></tr></thead>
            </table>
          </div>
          <div class="el-table__body-wrapper">
            <table class="el-table__body">
              <tbody>
                <tr><td><div class="cell">查看</div></td></tr>
                <tr><td><div class="cell">编辑</div></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const container = doc.querySelector('.el-table');
    const result = tableExtractor.extractElementUIFromContainer(container);
    
    // 验证只提取了主滚动区域的数据
    expect(result.headers).toEqual(['产品名称', '价格', '库存']);
    expect(result.rows.length).toBe(2);
    expect(result.rows[0]).toEqual(['iPhone', 5999, 100]);
    expect(result.rows[1]).toEqual(['MacBook', 9999, 50]);
    expect(result.framework).toBe('element-ui');
    
    // 确保没有提取固定列数据
    expect(result.headers).not.toContain('ID');
    expect(result.headers).not.toContain('操作');
  });
});

describe('数据表格验证', () => {
  test('排除单行装饰表格', () => {
    const html = `
      <table id="single-row">
        <thead><tr><th>标题</th></tr></thead>
        <tbody><tr><td>只有一行</td></tr></tbody>
      </table>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const table = doc.querySelector('table');
    
    // 单行表格应该被排除
    expect(tableExtractor.isValidDataTable(table)).toBe(false);
  });

  test('接受多行数据表格', () => {
    const html = `
      <table id="multi-row">
        <thead><tr><th>姓名</th><th>年龄</th></tr></thead>
        <tbody>
          <tr><td>Alice</td><td>30</td></tr>
          <tr><td>Bob</td><td>25</td></tr>
        </tbody>
      </table>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const table = doc.querySelector('table');
    
    // 多行数据表格应该被接受
    expect(tableExtractor.isValidDataTable(table)).toBe(true);
  });

  test('排除无表头的表格', () => {
    const html = `
      <table id="no-header">
        <tbody>
          <tr><td>数据1</td><td>数据2</td></tr>
          <tr><td>数据3</td><td>数据4</td></tr>
        </tbody>
      </table>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const table = doc.querySelector('table');
    
    // 无表头的表格应该被排除
    expect(tableExtractor.isValidDataTable(table)).toBe(false);
  });
});

describe('通用 HTML 表格提取优化', () => {
  test('只提取有效的数据表格', () => {
    const html = `
      <!-- 单行装饰表格（应被排除 - 只有表头行和1行数据） -->
      <table id="decorator">
        <thead><tr><th>标题</th></tr></thead>
        <tbody><tr><td>单行</td></tr></tbody>
      </table>
      
      <!-- 有效数据表格（应被提取 - 有表头和至少2行数据） -->
      <table id="valid-data">
        <thead><tr><th>列1</th><th>列2</th></tr></thead>
        <tbody>
          <tr><td>A1</td><td>A2</td></tr>
          <tr><td>B1</td><td>B2</td></tr>
          <tr><td>C1</td><td>C2</td></tr>
        </tbody>
      </table>`;
    
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const results = tableExtractor.extractHtmlTables(doc);
    
    // 应该只提取有效的数据表格
    expect(results.length).toBe(1);
    expect(results[0].id).toBe('valid-data');
    expect(results[0].rows.length).toBe(3);
  });
});

