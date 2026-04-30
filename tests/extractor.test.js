const { JSDOM } = require('jsdom');
const extractor = require('../src/extractor.js');

describe('Form Extractor - unit', () => {
  test('extracts labels by for attribute and parent label', () => {
    const html = `
      <form id="f1">
        <label for="i1">用户名</label>
        <input id="i1" name="username" type="text" value="alice" />
        <label>备注<textarea name="note">hello</textarea></label>
      </form>`;
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const forms = extractor.extractAllForms(doc);
    expect(forms.length).toBe(1);
    const fields = forms[0].fields;
    expect(fields.find(f => f.fieldName === 'username').label).toBe('用户名');
    expect(fields.find(f => f.fieldName === 'note').label).toBe('备注');
  });

  test('extracts labels when input id contains selector-special characters', () => {
    const html = `
      <form id="f-special">
        <label for='user"1'>特殊用户</label>
        <input id='user"1' name="username" type="text" value="alice" />
      </form>`;
    const dom = new JSDOM(html);
    const forms = extractor.extractAllForms(dom.window.document);

    expect(forms[0].fields[0].label).toBe('特殊用户');
  });

  test('handles checkbox, radio and select-multiple', () => {
    const html = `
      <form id="f2">
        <input type="checkbox" name="agree" checked />
        <input type="radio" name="gender" value="M" checked />
        <input type="radio" name="gender" value="F" />
        <select name="tags" multiple>
          <option selected>red</option>
          <option>green</option>
          <option selected>blue</option>
        </select>
      </form>`;
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const forms = extractor.extractAllForms(doc);
    const f = forms[0];
    expect(f.fields.find(x => x.fieldName === 'agree').value).toBe('是');
    expect(f.fields.find(x => x.fieldType === 'radio').value).toBe('M');
    expect(f.fields.find(x => x.fieldName === 'tags').value).toBe('red, blue');
  });
});
