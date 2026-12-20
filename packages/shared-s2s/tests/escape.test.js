import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../src/sanitize.js';

describe('escapeHtml anti XSS helper', () => {
  it('escapes script tags', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('escapes double quotes for attribute injection prevention', () => {
    expect(escapeHtml('" onmouseover="alert(1)')).toBe('&quot; onmouseover=&quot;alert(1)');
  });

  it('escapes single quotes', () => {
    expect(escapeHtml("O'Reilly")).toBe('O&#39;Reilly');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('A & B')).toBe('A &amp; B');
  });

  it('escapes combined HTML entities in one string', () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;'
    );
  });

  it('returns empty string for null and undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('converts numbers and booleans to string safely', () => {
    expect(escapeHtml(95000)).toBe('95000');
    expect(escapeHtml(true)).toBe('true');
  });

  it('preserves accented Vietnamese text without corruption', () => {
    expect(escapeHtml('Hành Trình Ánh Sáng 2026')).toBe('Hành Trình Ánh Sáng 2026');
  });
});
