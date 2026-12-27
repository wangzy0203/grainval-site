'use strict';
/**
 * GRAINVAL Production-Gated Analytics (GA4 G-7NWXCLKLRE + Microsoft Clarity zxcp90dncm)
 * - Strictly active ONLY on production hosts (grainval.com / www.grainval.com).
 * - Zero network requests on localhost, 127.0.0.1, file://, or local previews.
 * - Preserves authentic document.title, location.href, and document.referrer (no cookie banner blocker, no iframe strip).
 * - Zero PII in all tracked events.
 */
(() => {
  const GA4_ID = 'G-7NWXCLKLRE';
  const CLARITY_ID = 'zxcp90dncm';
  const host = (location.hostname || '').toLowerCase();
  const isProd = host === 'grainval.com' || host === 'www.grainval.com';

  function track(eventName, params = {}) {
    if (!isProd || !eventName) return;
    const clean = {
      page_language: document.documentElement.lang || 'en',
      page_path: location.pathname || '/',
    };
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        clean[k] = typeof v === 'string' ? v.slice(0, 120) : v;
      }
    }
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, clean);
    }
    if (typeof window.clarity === 'function') {
      window.clarity('event', eventName);
    }
  }

  window.gvTrack = track;

  if (isProd) {
    // 1. Load GA4 directly on production document (authentic page_title, page_location, page_referrer)
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', GA4_ID, {
      transport_type: 'beacon',
    });
    const gaScript = document.createElement('script');
    gaScript.async = true;
    gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_ID);
    document.head.appendChild(gaScript);

    // 2. Load Microsoft Clarity directly on production document
    ((c, l, a, r, i) => {
      c[a] = c[a] || function clarityStub() {
        (c[a].q = c[a].q || []).push(arguments);
      };
      const t = l.createElement(r);
      t.async = true;
      t.src = 'https://www.clarity.ms/tag/' + i;
      const y = l.getElementsByTagName(r)[0];
      if (y && y.parentNode) y.parentNode.insertBefore(t, y);
      else l.head.appendChild(t);
    })(window, document, 'clarity', 'script', CLARITY_ID);
  }

  // 3. Passive, zero-PII conversion & engagement event listeners
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const loc = link.closest('#quick-contact')
      ? 'quick_dock'
      : link.closest('header')
        ? 'header'
        : link.closest('footer')
          ? 'footer'
          : 'body';

    if (link.origin === 'https://wa.me' && link.pathname === '/8617503996333') {
      track('whatsapp_click', { link_location: loc });
      return;
    }
    if (link.protocol === 'mailto:' && link.pathname === 'sales@grainval.com') {
      track('email_inquiry_click', { link_location: loc });
      return;
    }
    if (link.protocol === 'tel:' && href.includes('8617503996333')) {
      track('phone_click', { link_location: loc });
      return;
    }
    if (/\.pdf(?:$|[?#])/i.test(href)) {
      const fileName = href.split('/').pop().split('?')[0].split('#')[0];
      track('catalogue_download', { file_name: fileName, link_location: loc });
    }
  });

  // Track first play per 2D process animation video (zero PII)
  const playedVideos = new WeakSet();
  document.addEventListener('play', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || playedVideos.has(video)) return;
    playedVideos.add(video);
    const src = video.querySelector('source')?.getAttribute('src') || video.currentSrc || '';
    const videoId = src.split('/').pop().split('.')[0] || 'demo';
    track('video_demo_play', { video_id: videoId });
  }, true);

  // Track homepage quick-quote preview (zero PII)
  document.addEventListener('submit', event => {
    if (!event.isTrusted) return;
    if (event.target instanceof HTMLFormElement && event.target.closest('#quote')) {
      track('inquiry_preview', { form_id: 'home_quote_preview' });
    }
  });
})();
