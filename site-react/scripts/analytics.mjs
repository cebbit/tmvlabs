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
  .cookie-panel:not([hidden]) { display:flex; flex-direction:column; gap:12px; align-items:center;
    padding:12px 16px; color:#101917; background:#fff; font:14px/1.45 Inter, sans-serif; overflow-wrap:anywhere }
  .cookie-summary { display:flex; flex-wrap:wrap; gap:10px 20px; align-items:center; justify-content:center; width:100%; max-width:980px }
  .cookie-panel p { margin:0; max-width:56ch }
  .cookie-panel a { color:#c83e2b; font-weight:600; text-decoration:none }
  .cookie-panel a:hover { color:#101917 }
  .cookie-actions { display:flex; flex-wrap:wrap; gap:8px; justify-content:center }
  .cookie-actions button, .cookie-save { font:600 13px/1.25 Inter,sans-serif; min-height:44px; cursor:pointer;
    padding:8px 16px; background:#e5ece8; color:#101917; border:0; border-radius:24px }
  .cookie-actions [value="allow"] { background:#c83e2b; color:#fff }
  .cookie-save { background:#101917; color:#fff; align-self:flex-start }
  .cookie-actions button:hover, .cookie-save:hover { background:#101917; color:#fff }
  .cookie-save:hover { background:#c83e2b }
  .cookie-actions button[aria-pressed="true"] { box-shadow:0 0 0 2px #fff,0 0 0 4px #101917 }
  .cookie-settings:not([hidden]) { display:flex; flex-direction:column; gap:10px; width:100%; max-width:680px;
    padding:12px 14px; background:#f2f5f3; border:1px solid rgba(16,25,23,.14); border-radius:14px }
  .cookie-option { display:flex; align-items:flex-start; gap:10px; cursor:pointer; font-size:13px; line-height:1.4 }
  .cookie-option.is-fixed { cursor:default }
  .cookie-option input { width:18px; height:18px; margin:2px 0 0; flex:0 0 auto; accent-color:#c83e2b; cursor:pointer }
  .cookie-option.is-fixed input { cursor:not-allowed }
  .cookie-option-title { display:flex; flex-wrap:wrap; align-items:center; gap:6px 8px; font-weight:600; color:#101917 }
  .cookie-badge { font:600 11px/1.2 Inter,sans-serif; padding:2px 8px; border-radius:999px; background:#e5ece8; color:#101917 }
  .cookie-option-desc { display:block; color:#3c4b47; margin-top:2px }
  .cookie-note { font-size:12px; line-height:1.4; color:#3c4b47 }
  :is(a, button, input, textarea):focus-visible { outline:3px solid #c83e2b; outline-offset:3px; box-shadow:0 0 0 3px white }
</style>`;

export function withAnalytics(html, standaloneEn) {
  const en = html.includes('<html lang="en"');
  const lang = en ? 'en' : 'ru';
  const analyticsName = en
    ? (standaloneEn ? 'Google Analytics 4 (G-1N39KVF7VY) to measure site usage and actions.' : 'Yandex Metrica (115068171) to measure site usage and actions.')
    : (standaloneEn ? 'Google Analytics 4 (G-1N39KVF7VY) для оценки работы сайта и переходов.' : 'Яндекс.Метрика (115068171) для оценки работы сайта и переходов.');
  const copy = en ? {
    intro: 'We save your cookie choice. Essential cookies stay on; analytics loads only with your consent.',
    policy: 'Privacy policy',
    essentialOnly: 'Essential only',
    acceptAll: 'Accept all',
    customize: 'Customize',
    essentialTitle: 'Essential cookies',
    alwaysOn: 'Always on',
    essentialDesc: 'Remember your cookie choice and keep the inquiry form working.',
    analyticsTitle: 'Analytics',
    analyticsDesc: analyticsName,
    noMarketing: 'Marketing cookies and advertising trackers are not used on this site.',
    save: 'Save preferences',
  } : {
    intro: 'Сохраним выбор cookies. Технические включены всегда, аналитика работает только с вашего согласия.',
    policy: 'Политика конфиденциальности',
    essentialOnly: 'Только нужные',
    acceptAll: 'Принять все',
    customize: 'Настроить',
    essentialTitle: 'Технические cookies',
    alwaysOn: 'Всегда включены',
    essentialDesc: 'Нужны, чтобы запомнить ваш выбор cookies и обеспечить работу формы.',
    analyticsTitle: 'Аналитика',
    analyticsDesc: analyticsName,
    noMarketing: 'Маркетинговые cookies и рекламные трекеры на сайте не используются.',
    save: 'Сохранить выбор',
  };
  const panel = `<section hidden id="cookie-panel" class="cookie-panel" role="region" aria-label="${CONTENT[lang].cookies}">
    <div class="cookie-summary">
      <p>${copy.intro} <a href="${privacyPath(lang, standaloneEn)}" target="_blank" rel="noopener noreferrer">${copy.policy}</a></p>
      <div class="cookie-actions">
        <button type="button" value="essential">${copy.essentialOnly}</button>
        <button type="button" value="allow">${copy.acceptAll}</button>
        <button type="button" data-cookie-customize aria-expanded="false" aria-controls="cookie-settings-list">${copy.customize}</button>
      </div>
    </div>
    <div hidden id="cookie-settings-list" class="cookie-settings">
      <label class="cookie-option is-fixed">
        <input type="checkbox" checked disabled data-cookie-essential />
        <span>
          <span class="cookie-option-title">${copy.essentialTitle} <span class="cookie-badge">${copy.alwaysOn}</span></span>
          <span class="cookie-option-desc">${copy.essentialDesc}</span>
        </span>
      </label>
      <label class="cookie-option">
        <input type="checkbox" id="cookie-analytics" data-cookie-analytics />
        <span>
          <span class="cookie-option-title">${copy.analyticsTitle}</span>
          <span class="cookie-option-desc">${copy.analyticsDesc}</span>
        </span>
      </label>
      <p class="cookie-note">${copy.noMarketing}</p>
      <button type="button" class="cookie-save" value="save">${copy.save}</button>
    </div>
  </section>
  <script id="cookie-controls">
  (() => {
    const key = 'tmvlabs_cookie_consent_v1';
    const panel = document.getElementById('cookie-panel');
    const buttons = panel.querySelectorAll('button[value="essential"], button[value="allow"]');
    const customize = panel.querySelector('[data-cookie-customize]');
    const settingsList = document.getElementById('cookie-settings-list');
    const toggle = panel.querySelector('[data-cookie-analytics]');
    const save = panel.querySelector('[value="save"]');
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
    function setExpanded(open) {
      settingsList.hidden = !open;
      customize.setAttribute('aria-expanded', String(open));
    }
    function close() {
      panel.hidden = true;
      setExpanded(false);
      opener?.focus();
      opener = null;
    }
    function apply(value) {
      const prior = enabled;
      enabled = value === 'allow';
      toggle.checked = enabled;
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
    customize.addEventListener('click', () => {
      const open = settingsList.hidden;
      toggle.checked = enabled;
      setExpanded(open);
      if (open) toggle.focus();
    });
    save.addEventListener('click', () => {
      const next = toggle.checked ? 'allow' : 'essential';
      try { localStorage.setItem(key, next); } catch {}
      apply(next);
    });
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
        toggle.checked = enabled;
        setExpanded(true);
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
