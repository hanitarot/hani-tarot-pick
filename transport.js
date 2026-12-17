/* 카드 전달 경로 — 공개 MQTT(WSS) 브로커
   ntfy.sh 가 다른 사이트 웹페이지에서의 발행을 403으로 막아, 실시간 전달을 MQTT로 옮겼다.
   - 내담자(index.html): publish() 로 JSON 한 건을 보낸다(QoS 1).
   - 상담사(admin.html): subscribe() 로 같은 토픽을 듣는다. 등록된 브로커를 모두 동시에 듣기 때문에
     발행이 어느 브로커로 가도 받는다.
   - 비밀 토픽은 기존과 같이 링크에만 실린다(브로커에는 'hanitarot/<토픽>' 으로 올라간다). */
(function () {
  'use strict';

  var PREFIX = 'hanitarot/';
  /* 체험판(공개 링크) 카드 뽑기가 흘러가는 고정 토픽 — 상담사 콘솔이 함께 듣는다.
     링크에 실리는 비밀 토픽과 달리 고정값이라 브로커에는 'hanitarot/<TRIAL_TOPIC>' 로 올라간다. */
  var TRIAL_TOPIC = 'trial-feed-2026';
  /* 443 포트가 열려 있지 않은 망도 있어 먼저 시도하고, 나머지는 동시에 붙여 둔다 */
  var BROKERS = [
    { url: 'wss://mqtt.eclipseprojects.io/mqtt', name: 'eclipse' },
    { url: 'wss://broker.emqx.io:8084/mqtt', name: 'emqx' },
    { url: 'wss://test.mosquitto.org:8081/mqtt', name: 'mosquitto' },
    { url: 'wss://broker.hivemq.com:8884/mqtt', name: 'hivemq' }
  ];

  function topicOf(t) {
    return PREFIX + String(t || '').replace(/[^A-Za-z0-9_-]/g, '');
  }
  function randomId() {
    return 'hani_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  }
  function connectOne(b) {
    return window.mqtt.connect(b.url, {
      clientId: randomId(), clean: true, keepalive: 30,
      reconnectPeriod: 3000, connectTimeout: 8000, protocolVersion: 4
    });
  }

  /* 발행 — 등록된 브로커에 동시에 보내고, 하나라도 PUBACK이 오면 성공(중복은 수신 쪽이 버린다) */
  function publish(topic, text) {
    return new Promise(function (resolve) {
      if (!window.mqtt) { resolve(false); return; }
      var left = BROKERS.length;
      var settled = false;
      var clients = [];
      var timer = setTimeout(function () { done(false); }, 10000);

      function done(ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        setTimeout(function () {
          clients.forEach(function (c) { try { c.end(true); } catch (e) {} });
        }, 200);
        resolve(ok);
      }
      BROKERS.forEach(function (b) {
        var c;
        var giveUp = setTimeout(function () { try { c && c.end(true); } catch (e) {} if (--left <= 0) done(false); }, 9000);
        try {
          c = window.mqtt.connect(b.url, {
            clientId: randomId(), clean: true, keepalive: 30,
            reconnectPeriod: 0, connectTimeout: 7000, protocolVersion: 4
          });
          clients.push(c);
          c.on('connect', function () {
            c.publish(topicOf(topic), text, { qos: 1, retain: false }, function (err) {
              clearTimeout(giveUp);
              if (!err) done(true);
              else { try { c.end(true); } catch (e) {} if (--left <= 0) done(false); }
            });
          });
          c.on('error', function () { clearTimeout(giveUp); try { c.end(true); } catch (e) {} if (--left <= 0) done(false); });
        } catch (e) {
          clearTimeout(giveUp);
          if (--left <= 0) done(false);
        }
      });
    });
  }

  /* 구독 — 모든 브로커를 동시에 듣는다 */
  function subscribe(topic, onText, onState) {
    if (!window.mqtt) { if (onState) onState('err'); return null; }
    var t = topicOf(topic);
    var clients = BROKERS.map(function (b) {
      var c = connectOne(b);
      c.on('connect', function () {
        c.subscribe(t, { qos: 1 });
        if (onState) onState('on', b.name);
      });
      c.on('reconnect', function () { if (onState) onState('wait', b.name); });
      c.on('error', function () { if (onState) onState('err', b.name); });
      c.on('close', function () { if (onState) onState('err', b.name); });
      c.on('message', function (topicIn, payload) {
        if (topicIn !== t) return;
        onText(payload.toString(), Math.floor(Date.now() / 1000));
      });
      return c;
    });
    return {
      close: function () { clients.forEach(function (c) { try { c.end(true); } catch (e) {} }); }
    };
  }

  window.HANITRANSPORT = {
    publish: publish,
    subscribe: subscribe,
    topicOf: topicOf,
    TRIAL_TOPIC: TRIAL_TOPIC,
    BROKERS: BROKERS
  };
})();
