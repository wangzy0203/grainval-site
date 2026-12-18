'use strict';
// No tag on direct visits. Only the consent controller starts this empty document.
window.startAnalytics = (page, allowed) => {
  if (window === parent || window.dataLayer || !allowed()) return;
  const id = 'G-7NWXCLKLRE';
  const events = new Set(['page_view','inquiry_preview','inquiry_prepared','email_click','whatsapp_click']);
  const endpoint = new Set(['www.google-analytics.com','region1.google-analytics.com']);
  // Restrict the tag's transports to explicitly requested events, including batches.
  const expected = new Map();
  const keys = new Set((
    'v tid gtm _p gcs gcd npa dma_cps dma cid frm ngs pscdl rcb sr uaa uab uafvl uam uamb ' +
    'uap uapv uaw ul _s tag_exp dl dr dt sid sct seg _tu en _fv _nsi _ss _ee tfd _eu _et'
  ).split(' '));
  const fetch = window.fetch.bind(window);
  function collect(url, body) {
    if (!allowed() || typeof url !== 'string' || (body != null && typeof body !== 'string')) return;
    const target = new URL(url);
    if (target.protocol !== 'https:' || !endpoint.has(target.host) || target.pathname !== '/g/collect') return;
    const lines = [];
    for (const line of (body || '').split(/\r?\n/)) {
      const fields = new URLSearchParams(target.search + '&' + line);
      const name = fields.get('en');
      if (!expected.get(name) || fields.get('tid') !== id || fields.get('dl') !== page ||
          fields.get('dr') || fields.get('dt') !== 'GRAINVAL' || fields.get('gcs') !== 'G101' ||
          fields.get('npa') !== '1' || fields.get('ngs') !== '1' || !/^\d+\.\d+$/.test(fields.get('cid'))) continue;
      if ([...fields.keys()].some(key => !keys.has(key) || fields.getAll(key).length > 1)) continue;
      expected.set(name, expected.get(name) - 1);
      lines.push(line);
    }
    if (!lines.length) return;
    return fetch(target.href, {
      method:'POST', body:body ? lines.join('\r\n') : undefined, keepalive:true,
      mode:'no-cors', credentials:'omit', referrerPolicy:'no-referrer'
    });
  }
  // These overrides live only in the empty measurement frame.
  window.fetch = (url, options) => collect(url, options?.body) || Promise.resolve(new Response(null, {status:204}));
  navigator.sendBeacon = (url, body) => {
    collect(url, body)?.catch(() => {});
    return true;
  };
  window.XMLHttpRequest = undefined;

  window.dataLayer = [];
  function tag() { window.dataLayer.push(arguments); }
  tag('consent','default',{
    analytics_storage:'denied', ad_storage:'denied', ad_user_data:'denied',
    ad_personalization:'denied', personalization_storage:'denied'
  });
  tag('consent','update',{analytics_storage:'granted'});
  const config = {
    send_page_view:false, page_location:page, page_referrer:'', page_title:'GRAINVAL',
    allow_google_signals:false, allow_ad_personalization_signals:false,
    cookie_expires:90*86400, cookie_update:false, cookie_domain:'none'
  };
  // Apply privacy and cookie settings before the tag initializes its own defaults.
  tag('set', config);
  tag('js', new Date());
  tag('config', id, config);
  const script = document.createElement('script');
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.append(script);
  return name => {
    if (!allowed() || !events.has(name)) return;
    expected.set(name, (expected.get(name) || 0) + 1);
    tag('event', name, {send_to:id, page_location:page, page_title:'GRAINVAL', page_referrer:''});
  };
};
