(function () {
  'use strict';
  if (window.__CN_ANALYTICS_LOADED__) return;
  window.__CN_ANALYTICS_LOADED__ = true;
  var ENDPOINT = window.CN_ANALYTICS_ENDPOINT || '/.netlify/functions/ingest-event';
  var KEY = 'cn_analytics_session_v1';
  function makeSessionId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  var sid;
  try { sid = sessionStorage.getItem(KEY); if (!sid || !/^[0-9a-f-]{20,50}$/i.test(sid)) { sid = makeSessionId(); sessionStorage.setItem(KEY, sid); } } catch (_) { sid = makeSessionId(); }
  function device() { var w = Math.min(screen.width || innerWidth, innerWidth); return w < 600 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'; }
  function browser() { var u = navigator.userAgent; return /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Outro'; }
  function send(name, stage) {
    var body = { session_id: sid, event_name: name, stage: stage || null, page_path: location.pathname.slice(0,180), device: device(), browser: browser(), occurred_at: new Date().toISOString() };
    try { fetch(ENDPOINT, { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body), keepalive:true, mode:'cors' }).catch(function(){}); } catch (_) {}
  }
  window.CodeNexusAnalytics = {
    track: function(stage) {
      var allowed = ['entrada', 'navegacao', 'escolha_fruta', 'formulario', 'concluido'];
      if (typeof stage === 'string' && allowed.indexOf(stage) !== -1) send('stage', stage);
    },
    page: function() { send('page_view', null); },
    event: function(name, stage) {
      var allowedEvents = ['page_view', 'stage', 'session_end', 'navigation'];
      var allowedStages = ['entrada', 'navegacao', 'escolha_fruta', 'formulario', 'concluido'];
      if (allowedEvents.indexOf(name) !== -1 && (stage == null || allowedStages.indexOf(stage) !== -1)) send(name, stage || null);
    }
  };
  send('page_view', null);
  var lastPath = location.pathname;
  setInterval(function(){ if (location.pathname !== lastPath) { lastPath = location.pathname; send('page_view', null); } }, 1200);
  window.addEventListener('pagehide', function(){ send('session_end', null); });
})();