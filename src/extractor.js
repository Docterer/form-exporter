/* eslint-disable */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FormExtractor = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  function getFieldLabel(input) {
    if (!input) return '';
    if (input.id) {
      try {
        var escapedId =
          input.ownerDocument.defaultView &&
          input.ownerDocument.defaultView.CSS &&
          input.ownerDocument.defaultView.CSS.escape
            ? input.ownerDocument.defaultView.CSS.escape(input.id)
            : String(input.id).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        var label = input.ownerDocument.querySelector('label[for="' + escapedId + '"]');
        if (label) return (label.textContent || '').trim();
      } catch (_) {
        var labels = input.ownerDocument.querySelectorAll('label[for]');
        for (var i = 0; i < labels.length; i++) {
          if (labels[i].getAttribute('for') === input.id) {
            return (labels[i].textContent || '').trim();
          }
        }
      }
    }
    var parent = input.parentElement;
    while (parent && parent.tagName && parent.tagName.toLowerCase() !== 'form') {
      if (parent.tagName.toLowerCase() === 'label') {
        var text = (parent.textContent || '').trim();
        var remove = '';
        var tag = (input.tagName || '').toLowerCase();
        if (tag === 'textarea') {
          remove = (input.value || '').trim();
        } else if (tag === 'input' && input.type !== 'checkbox' && input.type !== 'radio') {
          remove = (input.value || '').trim();
        } else if (tag === 'select') {
          if (input.multiple) {
            var selected = [];
            Array.prototype.forEach.call(input.options, function (opt) { if (opt.selected) selected.push((opt.text || '').trim()); });
            remove = selected.join('');
          } else {
            var selectedOption = input.options[input.selectedIndex];
            remove = selectedOption ? (selectedOption.text || '').trim() : '';
          }
        }
        if (remove) {
          text = text.replace(remove, '').trim();
        }
        return text;
      }
      parent = parent.parentElement;
    }
    return '';
  }

  function extractFormFields(form) {
    var fields = [];
    var inputs = form.querySelectorAll('input, select, textarea');
    inputs.forEach(function (input) {
      if ((!input.name || input.name === '') && input.type !== 'hidden') return;
      if (['button', 'submit', 'reset'].includes(input.type)) return;

      var value = '';
      var fieldType = (input.tagName || '').toLowerCase();
      switch (fieldType) {
        case 'input':
          fieldType = input.type;
          if (input.type === 'checkbox') {
            value = input.checked ? '是' : '否';
          } else if (input.type === 'radio') {
            value = input.checked ? input.value : '';
          } else {
            value = (input.value || '').trim();
          }
          break;
        case 'select':
          if (input.multiple) {
            var selected = [];
            Array.prototype.forEach.call(input.options, function (opt) {
              if (opt.selected) selected.push((opt.text || '').trim());
            });
            value = selected.join(', ');
          } else {
            var selectedOption = input.options[input.selectedIndex];
            value = selectedOption ? (selectedOption.text || '').trim() : '';
          }
          break;
        case 'textarea':
          value = (input.value || '').trim();
          break;
      }

      fields.push({
        fieldName: input.name || '(hidden)',
        fieldType: fieldType || 'unknown',
        label: getFieldLabel(input) || '无',
        value: value
      });
    });
    return fields;
  }

  function extractAllForms(doc) {
    var documentRef = doc || (typeof document !== 'undefined' ? document : null);
    if (!documentRef) return [];
    var forms = documentRef.querySelectorAll('form');
    var result = [];
    forms.forEach(function (form, idx) {
      var formId = form.id || 'form_' + (idx + 1);
      var fields = extractFormFields(form);
      if (fields.length > 0) {
        result.push({
          formId: formId,
          formAction: form.action || '无',
          formMethod: (form.method || 'GET').toUpperCase(),
          fields: fields
        });
      }
    });
    return result;
  }

  return {
    extractAllForms: extractAllForms,
    extractFormFields: extractFormFields,
    getFieldLabel: getFieldLabel
  };
});
