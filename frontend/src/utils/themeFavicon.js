const FAVICON_SPECS = [
  {
    id: 'app-favicon-ico',
    rel: 'icon',
    sizes: 'any',
    lightHref: '/favicon.ico',
    darkHref: '/favicon-dark.ico',
  },
  {
    id: 'app-favicon-32',
    rel: 'icon',
    type: 'image/png',
    sizes: '32x32',
    lightHref: '/favicon-32x32.png',
    darkHref: '/favicon-dark-32x32.png',
  },
  {
    id: 'app-favicon-16',
    rel: 'icon',
    type: 'image/png',
    sizes: '16x16',
    lightHref: '/favicon-16x16.png',
    darkHref: '/favicon-dark-16x16.png',
  },
  {
    id: 'app-apple-touch-icon',
    rel: 'apple-touch-icon',
    sizes: '180x180',
    lightHref: '/apple-touch-icon.png',
    darkHref: '/apple-touch-icon-dark.png',
  },
];

/**
 * Sync Chrome tab favicons and Apple touch icon to the active theme mode.
 * Removes pre-JS media-query fallback tags and replaces changed <link> nodes
 * so Chromium refreshes the tab icon immediately on runtime theme switches.
 */
export function applyThemeFavicon(isDark) {
  if (typeof document === 'undefined' || !document.head) return;

  const head = document.head;
  const fallbackLinks = head.querySelectorAll('link[data-theme-favicon]');
  fallbackLinks.forEach((node) => node.remove());

  for (const spec of FAVICON_SPECS) {
    const href = isDark ? spec.darkHref : spec.lightHref;
    const existing = document.getElementById(spec.id);
    if (existing && existing.getAttribute('href') === href) {
      continue;
    }

    if (existing) {
      existing.remove();
    }

    const link = document.createElement('link');
    link.id = spec.id;
    link.rel = spec.rel;
    if (spec.type) link.type = spec.type;
    if (spec.sizes) link.setAttribute('sizes', spec.sizes);
    link.href = href;
    head.appendChild(link);
  }
}
