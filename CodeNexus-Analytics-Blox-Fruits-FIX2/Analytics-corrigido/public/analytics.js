(function () {
  'use strict';
  if (window.__CN_ANALYTICS_LOADED__) return;
  window.__CN_ANALYTICS_LOADED__ = true;
  var src = document.currentScript && document.currentScript.src;
  var ENDPOINT = window.CN_ANALYTICS_ENDPOINT || (src ? new URL('/.netlify/functions/ingest-event', src).href : '/.netlify/functions/ingest-event');
  var STAGES = ['entrada', 'navegacao', 'escolha_fruta', 'formulario', 'concluido'];
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  var mem = {};
  function get(k) { try { return sessionStorage.getItem(k) || mem[k]; } catch (_) { return mem[k]; } }
  function set(k, v) { mem[k] = v; try { sessionStorage.setItem(k, v); } catch (_) {} }
  var sid = get('cn_analytics_session_v1');
  if (!sid) { sid = uid(); set('cn_analytics_session_v1', sid); }
  function device() { var w = Math.min(screen.width || innerWidth, innerWidth); return w < 600 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'; }
  function browser() { var u = navigator.userAgent; return /Edg/.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Outro'; }
  function post(body, retry) {
    function again() { if (retry) setTimeout(function () { post(body, false); }, 2000); }
    // text/plain: requisição "simples", sem preflight CORS
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: body, keepalive: true, mode: 'cors' })
      .then(function (r) { if (!r.ok) { console.warn('[CN Analytics] HTTP ' + r.status); if (r.status >= 500) again(); } })
      .catch(function (e) { console.warn('[CN Analytics] falha de envio', e); again(); });
  }
  function send(name, stage) {
    post(JSON.stringify({ event_id: uid(), session_id: sid, event_name: name, stage: stage || null, page_path: location.pathname.slice(0, 180), device: device(), browser: browser(), occurred_at: new Date().toISOString() }), true);
  }
  function once(key, name, stage) { if (!get(key)) { set(key, '1'); send(name, stage); } }
  function track(stage) { if (STAGES.indexOf(stage) !== -1) once('cn_stage_' + stage, 'stage', stage); }
  window.CodeNexusAnalytics = { track: track };
  once('cn_started', 'session_start');
  send('page_view');
  track('entrada');
  var last = location.pathname;
  function changed() { if (location.pathname !== last) { last = location.pathname; send('navigation'); send('page_view'); } }
  ['pushState', 'replaceState'].forEach(function (m) {
    var original = history[m];
    history[m] = function () { var r = original.apply(this, arguments); changed(); return r; };
  });
  addEventListener('popstate', changed);
  addEventListener('pagehide', function () { send('session_end'); });
})();
