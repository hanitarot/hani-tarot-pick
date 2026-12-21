/* 하니타로 체험판 방문·뽑기 기록 — 구글 시트(Apps Script Web App)로 조용히 보낸다.
   화면에는 아무것도 표시하지 않고, 실패해도 체험판은 그대로 동작한다.
   공개 저장소에는 Web App URL만 두고 시트 ID·내담자 정보는 두지 않는다. */
(function () {
  'use strict';

  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbygRcuT42xAPDCIlctkwq_xDyo_kFHwbJjRroUi6IKksXsd4ouVMXH1kJQvykyjLkNs/exec';
  var REF_KEY = 'hani_ref_v1';
  var VISIT_KEY = 'hani_visit_logged_v1';
  var UID_KEY = 'hani_uid_v1';
  var SID_KEY = 'hani_trial_sid_v1';

  function qs(k){
    try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; }
  }
  function clip(v, n){
    var s = (v === null || v === undefined) ? '' : String(v);
    s = s.replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) : s;
  }

  /* 유입경로 — 주소의 ?ref= 를 세션에 보관하고, 없으면 referrer 호스트로 추정한다 */
  function cleanRef(v){
    return String(v || '').trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 30);
  }
  function inferRef(host){
    host = String(host || '').toLowerCase();
    if (!host) return '';
    if (host.indexOf('instagram') >= 0 || host.indexOf('ig.me') >= 0) return 'insta';
    if (host.indexOf('threads') >= 0) return 'threads';
    if (host.indexOf('daangn') >= 0 || host.indexOf('karrot') >= 0) return 'daangn';
    if (host.indexOf('naver') >= 0) return 'naver';
    if (host.indexOf('google') >= 0) return 'google';
    if (host.indexOf('kakao') >= 0) return 'kakao';
    if (host.indexOf('hanitarot.github.io') >= 0) return '';
    return cleanRef(host.replace(/^www\./, ''));
  }
  function refOf(){
    var r = cleanRef(qs('ref'));
    if (r){
      try { sessionStorage.setItem(REF_KEY, r); } catch (e) {}
      return r;
    }
    try { r = cleanRef(sessionStorage.getItem(REF_KEY) || ''); } catch (e) {}
    if (r) return r;
    var ref = '';
    try { ref = document.referrer || ''; } catch (e) {}
    if (ref){
      var host = '';
      try { host = new URL(ref).hostname; } catch (e) {}
      var guess = inferRef(host);
      if (guess) return cleanRef(guess);
    }
    return 'direct';
  }

  function deviceOf(){
    var ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
    if (/Android/i.test(ua)) return 'Android';
    return 'PC';
  }

  /* 익명 기기ID — 이 브라우저에만 남는 랜덤 씨앗을 짧은 해시로 바꾼다 */
  function hash8(s){
    var h = 2166136261;
    for (var i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function uidOf(){
    var raw = '';
    try { raw = localStorage.getItem(UID_KEY) || ''; } catch (e) {}
    if (!raw){
      raw = Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { localStorage.setItem(UID_KEY, raw); } catch (e) {}
    }
    return hash8(raw);
  }
  function sidOf(){
    var sid = '';
    try { sid = sessionStorage.getItem(SID_KEY) || ''; } catch (e) {}
    if (!sid){
      sid = '';
      for (var i = 0; i < 12; i++) sid += 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)];
      try { sessionStorage.setItem(SID_KEY, sid); } catch (e) {}
    }
    return sid;
  }
  function linkOf(){ return (qs('t') || '').trim() ? '상담' : '체험판'; }

  /* 전송 — 응답을 읽지 않는 fire-and-forget. sendBeacon 우선, 안 되면 keepalive fetch */
  function send(p){
    try {
      var body = JSON.stringify(p);
      if (navigator.sendBeacon){
        var blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
      if (window.fetch){
        fetch(ENDPOINT, {
          method: 'POST', mode: 'no-cors', cache: 'no-store', credentials: 'omit', keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body
        }).catch(function(){});
      }
    } catch (e) {}
  }

  /* 방문 — 세션(탭)마다 1회. ?unlock=hani(상담사 해제용)은 기록하지 않는다 */
  function logVisit(){
    if ((qs('unlock') || '').toLowerCase() === 'hani') return;
    try {
      if (sessionStorage.getItem(VISIT_KEY)) return;
      sessionStorage.setItem(VISIT_KEY, '1');
    } catch (e) {}
    var d = (qs('deck') || '').trim().toLowerCase();
    var deck = d === 'tarot' ? '타로' : d === 'hwaseon' ? '화선' : (linkOf() === '상담' ? '타로' : '화선');
    send({
      type: '방문', link: linkOf(), ref: refOf(),
      referrer: clip(document.referrer || '', 300), device: deviceOf(),
      deck: deck, subject: '', question: '', cards: '',
      uid: uidOf(), sid: sidOf()
    });
  }

  /* 뽑기 — 결과가 확정됐을 때(체험판 1장·추가 1장·오늘의 운세·타로·상담 링크) 한 번 */
  function logDraw(o){
    if (!o) return;
    send({
      type: '뽑기', link: linkOf(), ref: refOf(),
      referrer: clip(document.referrer || '', 300), device: deviceOf(),
      deck: clip(o.deck, 10), subject: clip(o.subject, 40),
      question: clip(o.question, 200), cards: clip(o.cards, 300),
      uid: uidOf(), sid: clip(o.sid || sidOf(), 24)
    });
  }

  window.HANILOG = { visit: logVisit, draw: logDraw, ref: refOf, device: deviceOf, uid: uidOf };
  logVisit();
})();
