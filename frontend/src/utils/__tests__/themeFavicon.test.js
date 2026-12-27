// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { applyThemeFavicon } from '../themeFavicon';

describe('applyThemeFavicon', () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <link rel="icon" href="/favicon.ico" sizes="any" media="(prefers-color-scheme: light)" data-theme-favicon="light" />
      <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" media="(prefers-color-scheme: light)" data-theme-favicon="light" />
      <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" media="(prefers-color-scheme: light)" data-theme-favicon="light" />
      <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" media="(prefers-color-scheme: light)" data-theme-favicon="light" />
      <link rel="icon" href="/favicon-dark.ico" sizes="any" media="(prefers-color-scheme: dark)" data-theme-favicon="dark" />
      <link rel="icon" type="image/png" sizes="32x32" href="/favicon-dark-32x32.png" media="(prefers-color-scheme: dark)" data-theme-favicon="dark" />
      <link rel="icon" type="image/png" sizes="16x16" href="/favicon-dark-16x16.png" media="(prefers-color-scheme: dark)" data-theme-favicon="dark" />
      <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-dark.png" media="(prefers-color-scheme: dark)" data-theme-favicon="dark" />
    `;
  });

  it('removes pre-JS fallback links and sets dark favicons when isDark is true', () => {
    applyThemeFavicon(true);

    expect(document.head.querySelectorAll('link[data-theme-favicon]').length).toBe(0);
    expect(document.getElementById('app-favicon-ico')?.getAttribute('href')).toBe('/favicon-dark.ico');
    expect(document.getElementById('app-favicon-32')?.getAttribute('href')).toBe('/favicon-dark-32x32.png');
    expect(document.getElementById('app-favicon-16')?.getAttribute('href')).toBe('/favicon-dark-16x16.png');
    expect(document.getElementById('app-apple-touch-icon')?.getAttribute('href')).toBe('/apple-touch-icon-dark.png');
  });

  it('switches to light favicons when isDark changes from true to false and replaces the nodes', () => {
    applyThemeFavicon(true);
    const prevIco = document.getElementById('app-favicon-ico');
    const prev32 = document.getElementById('app-favicon-32');

    applyThemeFavicon(false);

    const nextIco = document.getElementById('app-favicon-ico');
    const next32 = document.getElementById('app-favicon-32');

    expect(nextIco).not.toBe(prevIco);
    expect(next32).not.toBe(prev32);
    expect(nextIco?.getAttribute('href')).toBe('/favicon.ico');
    expect(next32?.getAttribute('href')).toBe('/favicon-32x32.png');
    expect(document.getElementById('app-favicon-16')?.getAttribute('href')).toBe('/favicon-16x16.png');
    expect(document.getElementById('app-apple-touch-icon')?.getAttribute('href')).toBe('/apple-touch-icon.png');
  });

  it('keeps existing link elements untouched when the target theme has not changed', () => {
    applyThemeFavicon(false);
    const ico = document.getElementById('app-favicon-ico');

    applyThemeFavicon(false);

    expect(document.getElementById('app-favicon-ico')).toBe(ico);
  });
});
