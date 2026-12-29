export function getInitialLang() {
  const query = new URLSearchParams(window.location.search).get('lang');
  if (query === 'en' || query === 'ru') return query;
  if (/^\/en(?:\/|$)/.test(window.location.pathname) || window.location.pathname.includes('/en/')) return 'en';
  const host = window.location.hostname;
  if (host && !['localhost', '127.0.0.1'].includes(host) && !host.endsWith('.ru')) return 'en';
  const preset = document.documentElement.dataset.defaultLang;
  if (preset === 'en' || preset === 'ru') return preset;
  return 'ru';
}

export function assetUrl(relPath) {
  if (!relPath) return relPath;
  const prefix = document.documentElement.dataset.basePrefix || '.';
  return `${prefix.replace(/\/$/, '')}/${relPath.replace(/^\.?\//, '')}`;
}

export function privacyPath(lang, standaloneEn) {
  return lang === 'en' && !standaloneEn ? '/en/privacy/' : '/privacy/';
}
