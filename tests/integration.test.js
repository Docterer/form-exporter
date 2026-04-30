const { JSDOM } = require('jsdom');
const extractor = require('../src/extractor.js');

describe('Form Extractor - integration', () => {
  test('extracts multiple forms with metadata', () => {
    const html = `
      <form id="login" method="post" action="/login">
        <input name="user" value="bob"/>
        <input name="pass" type="password" value="123"/>
      </form>
      <form method="get">
        <textarea name="bio">hi</textarea>
      </form>`;
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const forms = extractor.extractAllForms(doc);
    expect(forms.length).toBe(2);
    expect(forms[0].formId).toBe('login');
    expect(forms[0].formMethod).toBe('POST');
    expect(forms[0].formAction).toBe('/login');
    expect(forms[1].formMethod).toBe('GET');
  });
});