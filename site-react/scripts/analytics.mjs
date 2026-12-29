import { privacyPath } from '../src/i18n.js';
import { CONTENT } from '../src/data/content.js';

const metrika = `
    window.ym = window.ym || function () { (ym.a = ym.a || []).push(arguments); };
    ym.l = Date.now();
    function start() {
      ym(115068171, 'init', { clickmap: true, accurateTrackBounce: true, trackLinks: true });
      load('https://mc.yandex.ru/metrika/tag.js?id=115068171');
    }
    function stop() { ym(115068171, 'destruct'); }
    window.reachGoal = name => { if (enabled) ym(115068171, 'reachGoal', name); };`;

const ga4 = `
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { if (enabled) window.dataLayer.push(arguments); };
    function start() {
      window['ga-disable-G-1N39KVF7VY'] = false;
      gtag('js', new Date());
      gtag('config', 'G-1N39KVF7VY');
      load('https://www.googletagmanager.com/gtag/js?id=G-1N39KVF7VY');
    }
    function stop() { window['ga-disable-G-1N39KVF7VY'] = true; }
    window.reachGoal = name => { if (enabled) gtag('event', name); };`;

const style = `<style>
  .cookie-panel:not([hidden]) { display:flex; flex-wrap:wrap; gap:8px 20px; align-items:center; justify-content:center;
    padding:10px 16px; color:#101917; background:#fff; font:14px/1.45 Inter, sans-serif; overflow-wrap:anywhere }
  .cookie-panel p { margin:0; max-width:54ch }
  .cookie-panel a { color:#c83e2b; font-weight:600; text-decoration:none }
  .cookie-panel a:hover { color:#101917 }
  .cookie-actions { display:flex; flex-wrap:wrap; gap:8px; justify-content:center }
  .cookie-actions button { font:600 13px/1.25 Inter,sans-serif; min-height:44px; cursor:pointer;
    padding:8px 14px; background:#e5ece8; color:#101917; border:0; border-radius:24px }
  .cookie-actions [value="allow"] { background:#c83e2b; color:white }
  .cookie-actions button:hover { background:#101917; color:white }
  .cookie-actions button[aria-pressed="true"] { box-shadow:0 0 0 2px #fff,0 0 0 4px #101917 }
  :is(a, button, input, textarea):focus-visible { outline:3px solid #c83e2b; outline-offset:3px; box-shadow:0 0 0 3px white }
</style>`;

export function withAnalytics(html, standaloneEn) {
  const en = html.includes('<html lang="en"');
  const lang = en ? 'en' : 'ru';
  const text = en
    ? ['We save your cookie choice. Allow analytics to help us improve the site?', 'Privacy policy', 'Essential only', 'Allow analytics']
    : ['Сохраним выбор cookies. Разрешить аналитику, чтобы улучшать сайт?', 'Политика', 'Только нужные', 'С аналитикой'];
  const panel = `<section hidden id="cookie-panel" class="cookie-panel" role="region" aria-label="${CONTENT[lang].cookies}">
    <p>${text[0]} <a href="${privacyPath(lang, standaloneEn)}" target="_blank" rel="noopener noreferrer">${text[1]}</a></p>
    <div class="cookie-actions">
      <button type="button" value="essential">${text[2]}</button>
      <button type="button" value="allow">${text[3]}</button>
    </div>
  </section>
  <script id="cookie-controls">
  (() => {
    const key = 'tmvlabs_cookie_consent_v1';
    const panel = document.getElementById('cookie-panel');
    const buttons = panel.querySelectorAll('button');
    let opener = null;
    let enabled = false;
    let loaded = false;
    function load(src) {
      if (loaded) return;
      loaded = true;
      const script = document.createElement('script');
      script.async = true;
      script.src = src;
      document.head.appendChild(script);
    }
${standaloneEn ? ga4 : metrika}
    function close() {
      panel.hidden = true;
      opener?.focus();
      opener = null;
    }
    function apply(value) {
      const prior = enabled;
      enabled = value === 'allow';
      if (prior !== enabled) {
        if (enabled) start();
        else stop();
      }
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.value === value));
      if (enabled || value === 'essential') close();
      else panel.hidden = false;
    }
    let saved;
    try { saved = localStorage.getItem(key); } catch {}
    apply(saved);
    for (const button of buttons) {
      button.addEventListener('click', () => {
        try { localStorage.setItem(key, button.value); } catch {}
        apply(button.value);
      });
    }
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) apply(event.newValue);
    });
    document.addEventListener('keydown', event => {
      if (!panel.hidden && event.key === 'Escape' && (opener || panel.contains(event.target))) close();
    });
    document.addEventListener('click', event => {
      const target = event.target?.nodeType === 3 ? event.target.parentElement : event.target;
      const settings = target?.closest?.('[data-cookie-settings]');
      if (settings) {
        opener = settings;
        document.body.appendChild(panel);
        panel.hidden = false;
        buttons[0].focus();
        panel.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (!enabled) return;
      const link = target?.closest?.('a[href]');
      if (!link || !['https:', 'http:'].includes(link.protocol)) return;
      if (!['t.me', 'telegram.me'].includes(link.hostname)) return;
      const account = link.pathname.split('/')[1].toLowerCase();
      if (account === 'tmvlabs_demo_bot') window.reachGoal('demo_bot');
      else if (account) window.reachGoal('telegram');
    }, true);
  })();
  </script>`;
  return html.replace('</head>', style + '</head>').replace(/<body[^>]*>/, tag => tag + panel);
}
