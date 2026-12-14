const metrika = `<script>
    window.ym = window.ym || function () { (ym.a = ym.a || []).push(arguments); };
    ym.l = Date.now();
    ym(115068171, 'init', { ssr: true, webvisor: true, clickmap: true, referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
    window.reachGoal = name => ym(115068171, 'reachGoal', name);
    </script>
    <script async src="https://mc.yandex.ru/metrika/tag.js?id=115068171"></script>`;

const ga4 = `<script>
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-1N39KVF7VY');
    window.reachGoal = name => gtag('event', name);
    </script>
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-1N39KVF7VY"></script>`;

export function withAnalytics(html, standaloneEn) {
  return html.replace('</head>', `${standaloneEn ? ga4 : metrika}
    <script>
    document.addEventListener('click', event => {
      const target = event.target?.nodeType === 3 ? event.target.parentElement : event.target;
      const link = target?.closest?.('a[href]');
      if (!link) return;
      if (!['https:', 'http:'].includes(link.protocol)) return;
      if (!['t.me', 'telegram.me'].includes(link.hostname)) return;
      const account = link.pathname.split('/')[1].toLowerCase();
      if (account === 'tmvlabs_demo_bot') window.reachGoal('demo_bot');
      else if (account) window.reachGoal('telegram');
    }, true);
    </script>
  </head>`);
}
