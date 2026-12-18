'use strict';
(() => {
  if (document.getElementById('cookie-panel')) return;
  const key = 'grainval.analytics.v1';
  const lifetime = 180 * 86400000;
  const panel = document.createElement('div');
  panel.id = 'cookie-panel';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-labelledby', 'cookie-title');
  panel.tabIndex = -1;
  panel.innerHTML = `
    <div>
      <h2 id="cookie-title">May we use analytics cookies?</h2>
      <p>With your permission, we use Google Analytics to see which pages people visit and how they use our quote form and contact links. We don’t send your contact details or message to Google Analytics.</p>
      <details>
        <summary>How we use your data</summary>
        <p>You can request a quote even if you decline. Your browser prepares the summary. If you choose email or WhatsApp, it passes the details to that service so you can review the message before sending it.</p>
        <p>To help us improve the site, we count page views, inquiry previews, prepared summaries and clicks on email and WhatsApp links. A click doesn’t tell us whether you sent a message.</p>
        <p>Google receives the page address without search parameters or fragments, the type of action, cookie IDs and browser and device information. It also receives your IP address when you connect. We don’t use these cookies for advertising.</p>
        <p>We save your choice in this browser for 180 days. Analytics cookies last up to 90 days each. To change your choice, open Cookie settings in the footer. Choosing Decline analytics stops tracking and removes our analytics cookies. It doesn’t erase data already sent to Google.</p>
      </details>
      <p id="cookie-status" role="status"></p>
    </div>
    <div id="cookie-actions">
      <button type="button" id="cookie-allow">Allow analytics</button>
      <button type="button" id="cookie-decline">Decline analytics</button>
    </div>`;
  const settings = document.createElement('button');
  settings.id = 'cookie-settings';
  settings.type = 'button';
  settings.textContent = 'Cookie settings';
  settings.setAttribute('aria-controls', panel.id);
  document.querySelector('footer .columns > div:last-child').append(settings);
  // Keep the sticky 3D scene at scroll offset zero and leave all controls unobstructed.
  (document.querySelector('#hero') || document.querySelector('header')).after(panel);

  const canonical = document.querySelector('link[rel="canonical"]').href;
  const status = panel.querySelector('#cookie-status');
  let disabled = false, suspended = false, timer, frame, send, pending = [];
  let view = 'idle', inFlight, deadline, retry;

  function read() {
    if (disabled) return null;
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const left = value?.until - Date.now();
      if (typeof value?.allow === 'boolean' && Number.isSafeInteger(value.until) &&
          left > 0 && left <= lifetime) return value;
    } catch { /* Unavailable or invalid storage never grants consent. */ }
    return null;
  }

  function clearCookies() {
    try {
      for (const pair of document.cookie.split(';')) {
        const name = pair.split('=')[0].trim();
        if (!/^_ga(?:_[A-Za-z0-9_]+)?$/.test(name)) continue;
        for (const domain of ['', '; Domain=grainval.com']) {
          document.cookie = name + '=; Max-Age=0; Path=/' + domain;
        }
      }
    } catch { /* Cookies may also be blocked. */ }
  }

  function stop() {
    clearTimeout(deadline);
    clearTimeout(retry);
    if (view === 'queued') view = 'cancelled';
    const old = frame;
    frame = send = null;
    pending = [];
    old?.remove();
  }

  function start(until, retried = false) {
    if (frame || suspended) return;
    const current = frame = document.createElement('iframe');
    current.hidden = true;
    current.title = 'Analytics';
    current.referrerPolicy = 'no-referrer';
    current.src = '/metrics.html';
    const allowed = () => {
      const choice = read();
      return current === frame && choice?.allow && choice.until === until;
    };
    current.allowed = allowed;
    // A queued view belongs to this grant. A dispatched view belongs to the
    // document, even if the user withdraws while the browser is sending it.
    const attempt = {};
    function progress(next) {
      if (view === 'sent' || view === next || (inFlight && inFlight !== attempt)) return;
      if (current !== frame) {
        if (inFlight !== attempt) return;
        inFlight = null;
        view = next;
        if (next === 'failed' && frame?.allowed() && !suspended) {
          stop();
          sync();
        }
        return;
      }
      inFlight = next === 'sending' ? attempt : null;
      clearTimeout(deadline);
      clearTimeout(retry);
      view = next;
      if (view === 'failed' && !retried) {
        // Allow an immediate tag fallback, then retry once in a fresh frame.
        retry = setTimeout(() => {
          if (!allowed() || suspended || view !== 'failed') return;
          stop();
          start(until, true);
        }, 1000);
      }
    }
    if (view !== 'sent' && view !== 'sending') {
      view = 'queued';
      pending.push('page_view');
      deadline = setTimeout(() => {
        if (current !== frame) return;
        const recover = !retried && allowed();
        stop();
        view = 'failed';
        if (recover) start(until, true);
      }, 15000);
    }
    current.onload = () => {
      if (!allowed() || send) return;
      send = current.contentWindow.startAnalytics?.(canonical, allowed, progress);
      if (!send) return progress('failed');
      for (const name of pending) send(name);
      pending = [];
    };
    document.body.append(current);
  }

  function sync() {
    clearTimeout(timer);
    const choice = read();
    panel.hidden = Boolean(choice) || disabled;
    status.textContent = disabled ? 'Your browser couldn’t save your choice. Analytics is off.' :
      choice?.allow ? 'Analytics is on.' : 'Analytics is off.';
    if (choice) timer = setTimeout(sync, Math.min(2147483647, choice.until - Date.now()));
    else if (!disabled) {
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved?.until <= Date.now()) localStorage.removeItem(key);
      } catch {}
    }
    if (choice?.allow) {
      if (frame && !frame.allowed()) stop();
      start(choice.until);
    } else {
      stop();
      clearCookies();
    }
  }

  function choose(allow) {
    if (allow && frame?.allowed() && view !== 'failed') {
      sync();
      return;
    }
    const value = JSON.stringify({allow, until: Date.now() + lifetime});
    try {
      localStorage.setItem(key, value);
      if (localStorage.getItem(key) !== value) throw Error();
      disabled = false;
    } catch {
      disabled = true;
      try { localStorage.removeItem(key); } catch {}
    }
    sync();
    settings.textContent = disabled ? 'Cookie settings (analytics off)' : 'Cookie settings';
    if (panel.nextElementSibling?.matches('footer')) settings.focus({preventScroll:true});
  }
  settings.onclick = () => {
    document.querySelector('footer').before(panel);
    panel.hidden = false;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'center'});
  };
  panel.querySelector('#cookie-allow').onclick = () => choose(true);
  panel.querySelector('#cookie-decline').onclick = () => choose(false);

  function count(name) {
    if (!frame?.allowed()) return;
    if (send) send(name);
    else pending.push(name);
  }

  // Existing form handlers reveal these panels only after a successful preview.
  let activated;
  document.addEventListener('submit', event => {
    if (!event.isTrusted || !event.submitter || event.submitter !== activated || !event.defaultPrevented || !event.target.hidden) return;
    if (event.target.matches('#quote form') && document.querySelector('#preview')?.hidden === false)
      count('inquiry_preview');
    if (event.target.matches('#inquiry') && document.querySelector('#prepared')?.hidden === false)
      count('inquiry_prepared');
  });
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const button = event.target.closest('button');
    if (button?.type === 'submit') {
      activated = button;
      setTimeout(() => { activated = null; }, 0);
    }
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download')) return;
    if (link.protocol === 'mailto:' && link.pathname === 'sales@grainval.com') count('email_click');
    if (link.origin === 'https://wa.me' && link.pathname === '/8617503996333') count('whatsapp_click');
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
  // Cancel unissued work before caching. Keep an active tag available to flush
  // already requested actions on navigation, subject to the live grant check.
  window.addEventListener('pagehide', () => {
    suspended = true;
    if (view === 'queued' || view === 'failed' || !frame?.allowed()) stop();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      suspended = false;
      sync();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!!frame !== !!read()?.allow)) sync();
  });
  try {
    const probe = key + '.probe';
    localStorage.setItem(probe, '');
    localStorage.removeItem(probe);
  } catch { disabled = true; }
  sync();
})();
