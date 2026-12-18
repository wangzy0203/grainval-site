'use strict';
// No tag on direct visits. Only the consent controller starts this empty document.
window.startAnalytics = (page, allowed, view = () => {}) => {
  if (window === parent || window.dataLayer || !allowed()) return;
  const id = 'G-7NWXCLKLRE';
  const events = new Set(['page_view','inquiry_preview','inquiry_prepared','email_click','whatsapp_click']);
  const endpoint = new Set(['www.google-analytics.com','region1.google-analytics.com']);
  // Restrict the tag's transports to explicitly requested events, including batches.
  const expected = new Map();
  const required = new Map(Object.entries({
    tid:id, dl:page, dt:'GRAINVAL', gcs:'G101', npa:'1', ngs:'1'
  }));
  // No open text fields. Restrict optional diagnostics to known wire formats.
  const formats = new Map();
  function accept(names, pattern) {
    for (const name of names.split(' ')) formats.set(name, pattern);
  }
  accept('v', /^2$/);
  accept('gtm', /^\d{2}je\d[a-z]{2}\dv\d{6,10}z[a-z]\d{2,3}zd\d{6,10}[a-z]{2}\d$/i);
  accept('gcd', /^\d{2}[a-z]\d[a-z]\d[a-z]\d[a-z]\d[a-z]\d$/);
  accept('dma_cps', /^-$/);
  accept('dma frm uamb uaw seg _fv _nsi _ss _ee', /^[01]$/);
  accept('pscdl', /^denied$/);
  accept('sr', /^\d{1,5}x\d{1,5}$/);
  accept('uaa', /^(arm|x86)$/);
  accept('uab', /^(32|64)$/);
  accept('uap', /^(Android|Chrome OS|Chromium OS|iOS|Linux|macOS|Windows)$/);
  accept('uapv', /^\d{1,3}(\.\d{1,5}){0,3}$/);
  accept('ul', /^[a-z]{2,3}(-[a-z]{2,4}){0,2}$/i);
  accept('tag_exp', /^\d{1,9}(~\d{1,9}){0,39}$/);
  accept('_p', /^\d{13}$/);
  accept('sid', /^\d{1,10}$/);
  accept('rcb _s sct tfd _et', /^\d{1,9}$/);

  const limit = 65536;
  const nativeFetch = window.fetch.bind(window);
  function refuse() { throw new TypeError('Analytics request refused'); }

  function bodyText(body) {
    if (body == null) return '';
    if (typeof body === 'string') return body;
    if (body instanceof URLSearchParams) return body.toString();
    if (body instanceof FormData) {
      const params = new URLSearchParams();
      let size = 0;
      for (const [key, value] of body) {
        if (typeof value !== 'string' || (size += key.length + value.length + 2) > limit) refuse();
        params.append(key, value);
      }
      return params.toString();
    }
    if ((body instanceof ArrayBuffer || ArrayBuffer.isView(body)) && body.byteLength <= limit)
      return new TextDecoder('utf-8', {fatal:true}).decode(body);
    refuse();
  }

  function clean(query, line) {
    if (line && (!/^(?:&*[^&=\s{}"]+=)/.test(line) || /[\0-\x1f]/.test(line))) return;
    const extra = new URLSearchParams(line);
    if (extra.size > 128) return;
    const fields = new URLSearchParams(query);
    for (const [key, value] of extra) fields.append(key, value);
    const result = new URLSearchParams();
    for (const [key, value] of fields) {
      if (required.has(key)) {
        if (value !== required.get(key)) return;
      } else if (key === 'dr') {
        if (value !== '') return;
      } else if (key === 'cid' || key === 'en') {
        if (key === 'cid' ? !/^\d{1,10}\.\d{1,10}$/.test(value) : !events.has(value)) return;
        if (result.has(key) && result.get(key) !== value) return;
      } else {
        const format = formats.get(key);
        if (!format || !format.test(value) || fields.getAll(key).some(other => other !== value)) continue;
      }
      result.set(key, value);
    }
    for (const key of required.keys()) if (!result.has(key)) return;
    if (result.has('cid') && result.has('en')) return result;
  }

  function collect(url, body) {
    if (!allowed()) refuse();
    if (url instanceof URL) url = url.href;
    if (typeof url !== 'string' || url.length > limit) refuse();
    const target = new URL(url);
    if (target.protocol !== 'https:' || !endpoint.has(target.host) || target.pathname !== '/g/collect' ||
        target.username || target.password || target.hash) refuse();
    const text = bodyText(body);
    if (text.length > limit || new TextEncoder().encode(text).length > limit) refuse();
    const lines = text.split(/\r?\n/);
    if (lines.length > 100 || target.searchParams.size > 128) refuse();
    const rows = [], budget = new Map(expected);
    for (const line of lines) {
      if (text && !line) continue;
      const fields = clean(target.searchParams, line);
      const name = fields?.get('en');
      if (!budget.get(name)) continue;
      budget.set(name, budget.get(name) - 1);
      rows.push(fields);
    }
    if (!rows.length) refuse();

    // Rebuild both parts. A shared key appears only once across query and each row.
    const hasView = rows.some(row => row.get('en') === 'page_view');
    const common = new URLSearchParams();
    for (const [key, value] of rows[0]) {
      if (key === 'en' && rows.length > 1) continue;
      if (target.searchParams.has(key) && rows.every(row => row.get(key) === value))
        common.set(key, value);
    }
    for (const row of rows) for (const key of common.keys()) row.delete(key);
    const payload = rows.map(row => row.toString()).join('\r\n');
    if (payload.length > limit || !allowed()) refuse();
    const request = nativeFetch(target.origin + '/g/collect?' + common, {
      method:'POST', body:payload || undefined, keepalive:true,
      mode:'no-cors', credentials:'omit', referrerPolicy:'no-referrer'
    });
    for (const [name, remaining] of budget) expected.set(name, remaining);
    if (hasView) {
      view('sending');
      request.then(() => view('sent'), () => view('failed'));
    }
    return request;
  }

  // Keep rejection observable to callers, even when a tag ignores the promise.
  function rejected() {
    if (expected.get('page_view')) view('failed');
  }
  window.fetch = (url, options) => {
    let request;
    try {
      const body = options?.body;
      if (url instanceof Request) {
        if (url.body && body == null) refuse();
        url = url.url;
      }
      if (body instanceof Blob) {
        if (!allowed() || body.size > limit) refuse();
        request = body.arrayBuffer().then(bytes => collect(url, bytes));
      } else request = collect(url, body);
    } catch (error) { request = Promise.reject(error); }
    request.catch(rejected);
    return request;
  };
  navigator.sendBeacon = (url, body) => {
    // Blob reads are asynchronous. Decline synchronously so a caller can use fetch.
    try {
      collect(url, body).catch(() => {});
      return true;
    } catch {
      rejected();
      return false;
    }
  };
  // No XHR or pixels in this empty document. Reject sampled diagnostics before
  // the browser tries to load them. The frame CSP still blocks image sources.
  window.XMLHttpRequest = undefined;
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    set() { queueMicrotask(() => this.dispatchEvent(new Event('error'))); }
  });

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
  script.onerror = () => view('failed');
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
