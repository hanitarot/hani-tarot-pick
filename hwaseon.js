/* 화선(畫宣) 오라클 50 — 상세 해석 · 조합 판독 엔진
   downloads/oracle_50_master_final.md 의 판독 규칙을 그대로 옮겨 뽑힌 배열을 해석한다.
   카드 본문 데이터는 hwaseon.json 에서 읽고, 이 파일은 규칙과 화면만 담는다. */
(function () {
  'use strict';

  /* ---------- 마스터 규칙 데이터 ---------- */
  var COND_NUMS = [9, 20, 22, 23, 25, 30, 31, 34, 40, 46];   // 조건부 10장
  var STRONG_NO = [50, 13, 37, 18, 44];                        // 사약·문전박대·자객·부러진 비녀·칼부림
  var MORTAL = [13, 18, 37, 44, 50];                           // 치명타·단절 5종
  /* 화선 3장 확정 배열 — 1 근본 · 2 현재 · 3 결과 */
  var POS = ['근본', '현재', '결과'];
  var ACT = [27, 47];                                          // 신문고 · 투호 (행동형)
  var SUBJECT = [3, 4, 6, 11, 20, 34];                         // 주체가 갈리는 카드
  var FAST = [15, 19, 37, 44, 47, 13, 43, 8];
  var MID = [27, 28, 35, 48, 17, 41, 46, 40, 22, 23, 30, 34, 25, 5, 10, 45, 26, 14, 21, 42, 4, 16, 38, 39, 49, 1, 36];
  var SLOW = [9, 31, 29, 11, 24, 2, 33, 3, 6, 7, 12, 20, 32, 18, 50];

  var QUALITY = {
    43: '첫날밤 — 강한 끌림이지 진지함의 확정은 아니다',
    33: '연리지 — 깊은 연결이지 건강한 관계의 보장은 아니다',
    15: '버선발 — 빠른 접근이지 진정성의 증명은 아니다',
    8: '노다지 — 큰 수확이지 오래감의 보장은 아니다',
    38: '장원 — 최종 선택이지 갈등 없음은 아니다',
    49: '합가 — 생활 결합이지 행복 보장은 아니다'
  };

  /* 조건부 10장 — 인접 카드에 따라 갈리는 문장 */
  var BRANCH = {
    9: { yes: '숙성 뒤 고치를 깨고 나온다', no: '동굴에 더 깊이 틀어박힌다' },
    22: { yes: '현실 조건·궁합 합의를 통과한다', no: '조건 미달로 계산기 두드리다 거절한다' },
    23: { yes: '한쪽으로 정리하고 결정을 끝낸다', no: '양다리·결단 회피로 둘 다 잃는다' },
    25: { yes: '일반 장애를 넘어 긍정으로 풀린다', no: '혼자만의 기대에 그친다' },
    30: { yes: '한쪽이 굽혀 팽팽한 줄다리기가 끝난다', no: '자존심만 세우다 양쪽 다 지쳐 깨진다' },
    31: { yes: '물 주고 키우면 싹이 튼다', no: '방치돼 썩거나 자라지 못한다' },
    34: { yes: '숨겨 둔 말과 감정을 꺼내 실제로 전한다', no: '끝내 보내지 못하고 속으로만 간직한다' },
    40: { yes: '제3자·소개를 통해 실제 만남·계약이 성사된다', no: '자리만 스치고 연결이 무산된다' },
    46: { yes: '인사를 튼 뒤 실제 관계로 발전한다', no: '인사만 트고 스쳐 지나간다' }
  };

  function has(list, num) { return list.indexOf(num) >= 0; }
  function byNum(cards, num) { for (var i = 0; i < cards.length; i++) if (cards[i].num === num) return cards[i]; return null; }
  function names(cards) { return cards.map(function (c) { return c.name; }).join('·'); }

  /* 질문 주제별 카드 문장 고르기 — 속마음 / 새로운 연애 / 연애 중을 서로 다른 문장으로 가른다 */
  function newLoveRead(c) {
    var rs = c.reads || [];
    for (var i = 0; i < rs.length; i++) {
      var k = rs[i].k || '';
      if (k.indexOf('연애 중') >= 0) continue;
      if (k.indexOf('새로운 연애') >= 0 || k.indexOf('썸') >= 0 || k.indexOf('연애') >= 0) return rs[i];
    }
    return null;
  }
  function coupleRead(c) {
    var rs = c.reads || [];
    for (var i = 0; i < rs.length; i++) if ((rs[i].k || '').indexOf('연애 중') >= 0) return rs[i];
    return null;
  }
  function mindRead(c) {
    var rs = c.reads || [];
    for (var i = 0; i < rs.length; i++) if ((rs[i].k || '').indexOf('속마음') >= 0) return rs[i];
    return null;
  }

  /* ---------- 배열 판정 ---------- */
  function analyze(cards, opts) {
    opts = opts || {};
    cards = cards || [];
    var n = cards.length;
    var per = cards.map(function (c, i) {
      return {
        c: c, i: i,
        pos: POS[i] || '',
        base: c.verdict || 'NO',
        res: (c.verdict === '조건부') ? '보류' : (c.verdict || 'NO'),
        why: '', branch: '', voided: false
      };
    });

    function definiteNear(i, dir) {
      var j = i + dir;
      while (j >= 0 && j < n) {
        if ((cards[j].verdict || 'NO') !== '조건부') return { idx: j, card: cards[j] };
        j += dir;
      }
      return null;
    }

    per.forEach(function (o) {
      if (o.base !== '조건부') return;
      var num = o.c.num;

      if (num === 25) {                       // 솟대 — YES 우위, 강한 NO가 인접할 때만 꺾인다
        var strong = [o.i - 1, o.i + 1].filter(function (k) { return k >= 0 && k < n; })
          .map(function (k) { return cards[k]; })
          .filter(function (c) { return c.verdict === 'NO' && has(STRONG_NO, c.num); });
        if (strong.length) {
          o.res = 'NO';
          o.why = '강한 NO(' + strong[0].name + ')와 인접 — 기대에 그침';
          o.branch = BRANCH[25].no;
        } else {
          o.res = 'YES';
          o.why = '강한 NO 인접 없음 — YES 우위';
          o.branch = BRANCH[25].yes;
        }
        return;
      }

      var L = definiteNear(o.i, -1), R = definiteNear(o.i, 1);
      if (!L && !R) {
        o.res = '보류';
        o.why = '배열이 조건부뿐 — 보조 카드 1장을 더 뽑아 확정한다';
        return;
      }
      var lv = L ? (L.card.verdict || 'NO') : null;
      var rv = R ? (R.card.verdict || 'NO') : null;

      if (lv && rv && lv !== rv) {
        o.res = rv;
        o.why = '엇갈림(앞 ' + lv + ' · 뒤 ' + rv + ') — 뒤 카드 흐름을 따른다';
        o.branch = (num === 20)
          ? (lv === 'NO' ? '미련에서 의지 회복' : '살리려다 다시 식음')
          : (BRANCH[num] ? BRANCH[num][rv === 'YES' ? 'yes' : 'no'] : '');
        return;
      }

      var v = lv || rv;
      o.res = v;
      o.why = (L && R ? '양옆 ' : '옆 ') + v + ' (' + (L ? L.card.name : '') + (L && R ? '·' : '') + (R ? R.card.name : '') + ')';
      if (num === 20) {
        if (L && R && lv === 'YES' && rv === 'YES') o.branch = '양옆 YES — 재점화·의지 발현';
        else if (L && R && lv === 'NO' && rv === 'NO') o.branch = '양옆 NO — 행동 없는 미련';
        else if (lv === 'NO' && rv === 'YES') o.branch = '앞 NO·뒤 YES — 미련에서 의지 회복';
        else if (lv === 'YES' && rv === 'NO') o.branch = '앞 YES·뒤 NO — 살리려다 다시 식음';
        else o.branch = BRANCH[20] ? BRANCH[20][v === 'YES' ? 'yes' : 'no'] : '';
      } else if (BRANCH[num]) {
        o.branch = BRANCH[num][v === 'YES' ? 'yes' : 'no'];
      }
    });

    /* 사약 · 옥새 룰 */
    var yaksa = byNum(cards, 50), seal = byNum(cards, 1);
    var lines = [];
    if (yaksa && seal) {
      lines.push('1 옥새가 함께 나와 50 사약이 무효화됐다 — 어명 사약도 사면령 앞에서는 집행 취소. 확정·승인은 옥새가 우선한다.');
    } else if (yaksa) {
      per.forEach(function (o) {
        if (o.c.num === 50) return;
        if (o.res === 'YES') { o.voided = true; o.res = 'NO'; o.why = '사약 상쇄로 무효'; }
      });
      lines.push('50 사약이 배열을 닫았다 — 같은 배열의 일반 YES·조건부는 무효화되고 최종은 종결·손실 쪽으로 덮인다.');
      lines.push('다만 사약은 현실 결과의 종결일 뿐, 상대 감정이 완전히 소멸했다는 뜻까지 자동으로 포함하지는 않는다(감정 잔존은 앞 카드로 읽는다).');
    }
    if (seal) {
      lines.push('1 옥새는 질문 대상(연락·재회·합격·계약)의 공식 확정이지, 상대의 애정 자체를 보장하는 만능 카드는 아니다.');
    }

    /* 최종 판정 */
    var yes = per.filter(function (o) { return !o.voided && o.res === 'YES'; }).length;
    var no = per.filter(function (o) { return !o.voided && o.res === 'NO'; }).length;
    var hold = per.filter(function (o) { return o.res === '보류'; }).length;
    var mortal = cards.filter(function (c) { return c.verdict === 'NO' && c.grade === '치명타'; });
    var final, tone, reason;

    if (yaksa && !seal) {
      final = 'NO'; tone = 'no';
      reason = '사약 상쇄로 YES·조건부가 닫혔다 — 기다리지 말고 손을 떼는 쪽.';
    } else if (seal) {
      final = 'YES'; tone = 'yes';
      reason = '옥새가 확정을 찍었다 — 질문 대상이 공식적으로 확정되는 흐름.';
    } else if (mortal.length) {
      final = 'NO'; tone = 'no';
      reason = names(mortal) + ' — 치명타·단절 카드가 결과를 닫는 쪽으로 당긴다.';
    } else if (yes > no) {
      final = 'YES'; tone = 'yes';
      reason = 'YES ' + yes + '장 · NO ' + no + '장 — 열린 쪽으로 기울었다.';
    } else if (no > yes) {
      final = 'NO'; tone = 'no';
      reason = 'NO ' + no + '장 · YES ' + yes + '장 — 닫힌 쪽으로 기울었다.';
    } else {
      final = '보류'; tone = 'cond';
      reason = 'YES ' + yes + '장 · NO ' + no + '장 — 어느 쪽도 우세하지 않다.';
    }
    if (hold) reason += ' 조건부 ' + hold + '장은 인접 카드로 확정되지 않아 보류다(보조 카드 1장 추가).';

    /* ---------- 축 판독 ---------- */
    var axis = axisOf(opts.question, opts.subject);
    var axisTitle = { contact: '연락', reunion: '재회', mind: '속마음', newlove: '새로운 연애', couple: '연애 중', money: '금전·일', work: '직장·일', flow: '관계 흐름' }[axis];
    var axisLines = [];

    var hasAny = function (nums) { return nums.some(function (k) { return !!byNum(cards, k); }); };
    var resOf = function (num) { var o = per.filter(function (x) { return x.c.num === num; })[0]; return o ? o.res : null; };

    function contactLines() {
      var out = [];
      var opened = [15, 46, 34].filter(function (k) { return byNum(cards, k) && resOf(k) === 'YES'; });
      if (opened.length) out.push('연락 성립 쪽 — ' + names(opened.map(function (k) { return byNum(cards, k); })) + '은(는) 실제 연락·대화로 이어진다.');
      var closed = [13, 37, 50].filter(function (k) { return byNum(cards, k); });
      if (closed.length) out.push('연락 없음 쪽 — ' + names(closed.map(function (k) { return byNum(cards, k); })) + '은(는) 직접 답이 오지 않는 카드다.');
      if (byNum(cards, 5)) out.push('구설 — 직접 연락 대신 주변 소식·SNS 흔적이 먼저 돈다.');
      if (byNum(cards, 4)) out.push('고삐 — 연락은 오는데 간섭·통제가 섞인 연락.');
      if (byNum(cards, 16)) out.push('보쌈 — 상대 의사 무시하고 밀어붙이는 연락.');
      if (byNum(cards, 23)) out.push('삼거리 — 연락할까 말까 갈림길에서 망설이는 중.');
      if (byNum(cards, 35)) out.push('온돌 — 편안한 안부 톡, 마음 풀린 연락. 배려로 느끼기도 한다.');
      if (byNum(cards, 41)) out.push('참회 — 미안하다는 사과 연락의 여지.');
      if (hasAny([14, 32])) out.push('밀정·아지랑이 — 직접 연락 없이 염탐·SNS 흔적·주변 소식만 맴돈다.');
      return out;
    }
    function reunionLines() {
      var out = [];
      var up = [41, 49, 43, 33].filter(function (k) { return byNum(cards, k); });
      var down = [50, 18, 13].filter(function (k) { return byNum(cards, k); });
      if (up.length) out.push('재회 쪽 — ' + names(up.map(function (k) { return byNum(cards, k); })) + '. 단 재회는 조건부라 카드가 좋아도 상대가 움직여야 성립한다.');
      if (down.length) out.push('재회 없음 쪽 — ' + names(down.map(function (k) { return byNum(cards, k); })) + '은(는) 문이 닫힌 카드다.');
      if (byNum(cards, 46)) out.push('통성명 — 재회 성립이 아니라 다시 얼굴 보고 연락하게 되는 시작점까지만.');
      if (!out.length) out.push('재회를 단정할 카드가 없다 — 아래 카드별 「연락·재회」 해석으로 흐름을 본다.');
      return out;
    }
    function pickNums(nums) {
      return names(nums.filter(function (k) { return byNum(cards, k); }).map(function (k) { return byNum(cards, k); }));
    }
    /* 속마음 — 상대의 감정·속내·계산 */
    function mindLines() {
      var out = [];
      var picks = cards.filter(function (c) { return mindRead(c); }).slice(0, 4);
      picks.forEach(function (c) { out.push(c.name + ' — ' + mindRead(c).t); });
      if (byNum(cards, 14) || byNum(cards, 45)) out.push('밀정·탈이 붙었으면 애정보다 계산·연기 쪽을 먼저 의심한다 — 말과 행동이 따로 노는지 본다.');
      if (!out.length) out.push('속마음 문장이 붙은 카드가 없다 — 카드별 해석으로 대신 본다.');
      return out.slice(0, 4);
    }
    /* 새로운 연애 — 솔로·썸·새 인연 유입과 진전 가능성 */
    function newLoveLines() {
      var out = [];
      if (byNum(cards, 40)) out.push('중매 — 소개·주선으로 새 인연이 닿는 자리. 다리는 놓여도 성사는 당사자 몫이다.');
      if (byNum(cards, 46)) out.push('통성명 — 새 이성과 처음 인사를 트는 만남. YES 인접이면 썸으로 이어지고 NO 인접이면 스쳐 지나간다.');
      if (byNum(cards, 43) && hasAny([42, 12, 14, 2])) out.push('첫날밤 + ' + pickNums([42, 12, 14, 2]) + ' — 끌림이 먼저 앞서고 진지함·책임은 비어 있는 구도(어장·편의 관계)로 읽는다.');
      else if (byNum(cards, 43) && hasAny([39, 49, 33])) out.push('첫날밤 + ' + pickNums([39, 49, 33]) + ' — 끌림이 공식 관계·생활 결합으로 이어지는 쪽.');
      var picks = cards.filter(function (c) { return newLoveRead(c); }).slice(0, out.length ? 2 : 4);
      picks.forEach(function (c) { out.push(c.name + ' — ' + newLoveRead(c).t); });
      if (!out.length) out.push('새 인연 유입을 짚을 카드가 없다 — 카드별 「새로운 연애」 해석으로 본다.');
      return out.slice(0, 4);
    }
    /* 연애 중 — 지금 연인과의 관계 흐름·갈등·안정 */
    function coupleLines() {
      var out = [];
      if (byNum(cards, 33) && hasAny([4, 7])) out.push('연리지 + ' + pickNums([4, 7]) + ' — 정이 깊은 만큼 집착·애증으로 번지는 악연.');
      if (byNum(cards, 36) && byNum(cards, 2)) out.push('은괴 + 가뭄 — 생활 조건만 남고 애정 표현은 메마른 사이.');
      if (byNum(cards, 38) && byNum(cards, 6)) out.push('장원 + 깨진 거울 — 밖에선 인정받는 사이지만 안에선 한쪽이 위축돼 있다.');
      var up = [35, 36, 49, 33, 28, 39].filter(function (k) { return byNum(cards, k); });
      var down = [44, 19, 18, 50, 37, 10, 21, 42].filter(function (k) { return byNum(cards, k); });
      if (up.length) out.push('안정 쪽 — ' + pickNums(up) + '이(가) 관계를 받쳐 준다.');
      if (down.length) out.push('갈등·균열 쪽 — ' + pickNums(down) + '이(가) 관계를 흔든다.');
      var picks = cards.filter(function (c) { return coupleRead(c); }).slice(0, 2);
      picks.forEach(function (c) { out.push(c.name + ' — ' + coupleRead(c).t); });
      if (!out.length) out.push('연애 중 판독에 붙는 카드가 뚜렷하지 않다 — 카드별 해석으로 본다.');
      return out.slice(0, 4);
    }
    function moneyLines() {
      var out = [];
      var up = [8, 36, 38].filter(function (k) { return byNum(cards, k); });
      var down = [2, 12, 14].filter(function (k) { return byNum(cards, k); });
      if (up.length) out.push('돈이 들어오는 쪽 — ' + names(up.map(function (k) { return byNum(cards, k); })) + '.');
      if (down.length) out.push('돈이 새거나 착취당하는 쪽 — ' + names(down.map(function (k) { return byNum(cards, k); })) + '.');
      if (byNum(cards, 23)) out.push('삼거리 — 이직 vs 잔류 기로, 하나를 골라야 돈이 모인다.');
      if (byNum(cards, 12)) out.push('머슴 — 박봉·업무 과다·착취 직장.');
      if (byNum(cards, 38)) out.push('장원 — 면접·시험 최종 합격 쪽.');
      if (!out.length) out.push('금전 축에 붙는 카드가 뚜렷하지 않다.');
      return out;
    }

    function workLines() {
      var out = [];
      if (byNum(cards, 12)) out.push('머슴 — 박봉·업무 과다·착취당하는 자리. 내 몫과 대우부터 따져야 한다.');
      if (byNum(cards, 23)) out.push('삼거리 — 이직 vs 잔류 기로. 하나를 골라야 돈과 자리가 모인다.');
      if (byNum(cards, 38)) out.push('장원 — 면접·시험 최종 합격 쪽.');
      if (byNum(cards, 2)) out.push('가뭄 — 매출·현금 흐름이 말라 붙잡을 여력이 없다.');
      if (hasAny([8, 36])) out.push(names([8, 36].filter(function (k) { return byNum(cards, k); }).map(function (k) { return byNum(cards, k); })) + ' — 성과·수입이 실제로 들어오는 쪽.');
      if (byNum(cards, 4)) out.push('고삐 — 위약금·독소조항·갑의 통제에 발이 묶인다.');
      if (!out.length) out.push('직장·일에 붙는 카드가 뚜렷하지 않다 — 카드별 「돈·일」 해석으로 본다.');
      return out;
    }

    if (axis === 'contact') axisLines = contactLines();
    else if (axis === 'reunion') axisLines = reunionLines();
    else if (axis === 'mind') axisLines = mindLines();
    else if (axis === 'newlove') axisLines = newLoveLines();
    else if (axis === 'couple') axisLines = coupleLines();
    else if (axis === 'work') axisLines = workLines();
    else if (axis === 'money') axisLines = moneyLines();
    else axisLines = contactLines().concat(reunionLines()).slice(0, 4);

    /* ---------- 조합 ---------- */
    var combos = [];
    if (byNum(cards, 5) && hasAny([14, 45, 37])) combos.push('구설 + ' + names([14, 45, 37].filter(function (k) { return byNum(cards, k); }).map(function (k) { return byNum(cards, k); })) + ' — 단순 소문이 아니라 제3자가 의도를 가지고 말을 옮기거나 갈라놓는 개입.');
    if (byNum(cards, 8) && byNum(cards, 2)) combos.push('노다지 + 가뭄 — 수확은 크지만 오래 갈 기반이 메마르다.');
    if (byNum(cards, 27)) combos.push('신문고 — 대화·문제 제기·말로 꺼내 두드리는 행동형. 질문자가 움직일 때만 YES. (상대가 먼저 움직이는지는 보조 카드로 본다)');
    if (byNum(cards, 47)) combos.push('투호 — 목표를 정해 직접 접근·실행하는 행동형. 질문자가 움직일 때만 YES.');
    if (byNum(cards, 28) && byNum(cards, 5)) combos.push('실타래 + 구설 — 엉킨 말이 풀리는 쪽과 소문이 도는 쪽이 함께 있다. 누구 말이 도는지부터 확인.');

    /* ---------- 속도 ---------- */
    var fast = cards.filter(function (c) { return has(FAST, c.num); });
    var slow = cards.filter(function (c) { return has(SLOW, c.num); });
    var mid = cards.filter(function (c) { return has(MID, c.num); });
    var speed = '';
    if (fast.length && (final === 'YES' || fast.length > slow.length)) speed = '빠른 결 — ' + names(fast) + ' (수일~2주 안에 움직임이 보이는 쪽, 달로 단정하지 않는다)';
    else if (slow.length > mid.length) speed = '느린 결 — ' + names(slow) + ' (숙성·고착·엇갈림, 시간이 걸리는 쪽)';
    else speed = '중간 결 — ' + names(mid.slice(0, 5)) + ' (대화와 조율이 필요한 흐름)';

    /* ---------- 주의 ---------- */
    var cautions = [];
    var act = cards.filter(function (c) { return has(ACT, c.num); });
    if (act.length) cautions.push(names(act) + ' — 행동형 YES. 질문자가 행동 주체일 때만 YES이고, "상대가 먼저 연락할까"처럼 상대의 자발적 행동을 묻는 질문에서는 자동 YES로 읽지 않는다.');
    var q = cards.filter(function (c) { return QUALITY[c.num]; });
    if (q.length) cautions.push('YES의 질 구분 — ' + q.map(function (c) { return QUALITY[c.num]; }).join(' / '));
    if (mortal.length) cautions.push('치명타·단절 — ' + names(mortal) + '. 일반 장애와 등급이 다르다(문전박대·부러진 비녀·자객·칼부림·사약).');
    var subj = cards.filter(function (c) { return has(SUBJECT, c.num); });
    if (subj.length) cautions.push('주어 기준 — ' + names(subj) + '은(는) 속마음 배열이면 상대, 내 상태·행동 배열이면 나로 주어를 맞춰 읽는다.');
    cautions.push('화선 오라클은 보조덱 — 축별은 타로로 보고, 여기서는 관계 흐름만 잡는다. 건강·가족·임신·이사·소송은 억지로 끼워 넣지 않는다.');

    return {
      cards: per,
      pos: POS,
      final: final, tone: tone, reason: reason,
      counts: { yes: yes, no: no, hold: hold },
      rules: lines,
      axis: axis, axisTitle: axisTitle, axisLines: axisLines,
      combos: combos,
      speed: speed,
      cautions: cautions,
      question: opts.question || ''
    };
  }

  /* 질문 주제 — 종합 · 연락운 · 재회 · 속마음 · 새로운 연애 · 연애 중 · 금전 · 직장/일 */
  var SUBJECTS = [
    { k:'all', t:'종합' },
    { k:'contact', t:'연락운' },
    { k:'reunion', t:'재회' },
    { k:'mind', t:'속마음' },
    { k:'newlove', t:'새로운 연애' },
    { k:'couple', t:'연애 중' },
    { k:'money', t:'금전' },
    { k:'work', t:'직장/일' }
  ];

  /* 예전 링크의 subject 값도 살린다 — love(연애/속마음)는 새로운 연애로 연다 */
  var SUBJ_ALIAS = {
    love:'newlove', 'new':'newlove', 'new-love':'newlove', dating:'newlove',
    inlove:'couple', ongoing:'couple', 'in-relationship':'couple', relationship:'couple'
  };
  function subjectKey(subject) {
    var s = (subject || '').trim();
    return SUBJ_ALIAS[s] || s;
  }

  /* ---------- 질문 키워드 → 주제 자동 매칭 ----------
     주제 칩을 '종합'으로 둔 채 질문만 적었을 때, 문장의 키워드로 어느 축(직장/일·금전·연락운…)으로
     읽을지 정한다. 주제를 직접 고른 경우에는 쓰지 않는다 — 고른 주제가 언제나 우선이다.
     한 낱말이 여러 축에 걸리므로 점수를 더해 가장 높은 축을 고르고, 동점이면 아래 배열 순서를 따른다. */
  var Q_SIGNALS = [
    /* 속마음 — 상대의 속내를 직접 물은 경우가 가장 먼저다 ('남친 속마음' → 연애 중이 아니라 속마음) */
    { k:'mind', w:5, re:/속마음|속내|어장/ },
    { k:'mind', w:4, re:/무슨 ?생각|어떤 ?생각|진심|마음일까|날 ?어떻게|나를 ?어떻게|좋아하(?:는지|는 ?걸|는 ?마음|냐|니|실까|는 ?건지)/ },
    { k:'mind', w:3, re:/어떻게 ?생각|마음이 ?있|관심이 ?있|관심 ?있는/ },
    /* 연락운 */
    { k:'contact', w:5, re:/읽씹|안읽씹|차단/ },
    { k:'contact', w:4, re:/연락|답장|카톡|문자/ },
    { k:'contact', w:3, re:/전화|디엠|DM|dm|메시지|톡 ?보/ },
    /* 재회 */
    { k:'reunion', w:5, re:/재회|재결합|복연/ },
    { k:'reunion', w:4, re:/전남친|전여친|전 ?애인|전 ?연인|다시 ?만나|돌아올|돌아오/ },
    { k:'reunion', w:3, re:/헤어|이별/ },
    /* 직장·일 */
    { k:'work', w:5, re:/이직|퇴사|퇴직|취업|취직|진로/ },
    { k:'work', w:4, re:/면접|합격|직장|승진|창업|사업/ },
    { k:'work', w:3, re:/회사|부서|시험|알바|일자리|연봉|야근/ },
    { k:'work', w:2, re:/상사|동료|팀장|업무|출근|공부/ },
    /* 금전 */
    { k:'money', w:5, re:/금전|재물/ },
    { k:'money', w:4, re:/돈|월급|투자|주식|코인|대출/ },
    { k:'money', w:3, re:/수입|보너스|부동산|매매|빚|수익|장사|매출|용돈|재테크/ },
    { k:'money', w:2, re:/계약|카드값|지출|저축/ },
    /* 연애 중 */
    { k:'couple', w:5, re:/권태|양다리|바람 ?피|동거|우리 ?사이|연애 ?중/ },
    { k:'couple', w:4, re:/남자친구|여자친구|남친|여친|애인|연인/ },
    { k:'couple', w:3, re:/사귀|커플|결혼|싸웠|다퉜|다퉈|화해/ },
    /* 새로운 연애 */
    { k:'newlove', w:5, re:/소개팅|짝사랑|썸/ },
    { k:'newlove', w:4, re:/새 ?인연|새로운 ?사람|새 ?사람|솔로/ },
    { k:'newlove', w:3, re:/고백|인연|연애|만남/ }
  ];

  /* 질문 문장만 보고 주제 키를 고른다 — 걸리는 키워드가 없으면 null(종합 유지) */
  function inferSubject(q) {
    q = String(q == null ? '' : q).trim();
    if (!q) return null;
    var scores = {}, order = [], i, k;
    for (i = 0; i < Q_SIGNALS.length; i++) {
      var s = Q_SIGNALS[i];
      if (!s.re.test(q)) continue;
      if (scores[s.k] == null) { scores[s.k] = 0; order.push(s.k); }
      scores[s.k] += s.w;
    }
    var best = null, bestScore = 0;
    for (i = 0; i < order.length; i++) {
      k = order[i];
      if (scores[k] > bestScore) { best = k; bestScore = scores[k]; }
    }
    return best;
  }

  /* 실제로 읽을 주제 — 고른 주제가 '종합'일 때만 질문 키워드로 보정한다 */
  function resolveSubject(subject, q) {
    var key = subjectKey(subject);
    if (key && key !== 'all') return key;
    return inferSubject(q) || 'all';
  }

  function axisOf(q, subject) {
    var key = subjectKey(subject);
    if (key && key !== 'all') {
      return /^(contact|reunion|mind|newlove|couple|money|work)$/.test(key) ? key : 'flow';
    }
    return inferSubject(q) || 'flow';
  }

  /* ---------- 화면 ---------- */
  var CSS = [
    '.hw-read{margin-top:22px;border:1px solid rgba(233,226,211,.14);border-radius:14px;padding:14px 14px 4px;background:linear-gradient(180deg,rgba(255,255,255,.03),rgba(255,255,255,.01))}',
    '.hw-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}',
    '.hw-top h3{margin:0;font-family:var(--serif);font-size:13px;font-weight:600;letter-spacing:.12em;color:rgba(233,226,211,.72)}',
    '.hw-verdict{font-family:var(--sans);font-size:11px;letter-spacing:.08em;padding:3px 9px;border-radius:999px;border:1px solid rgba(233,226,211,.22)}',
    '.hw-verdict.yes{color:#cfe1cd;border-color:rgba(143,191,154,.5);background:rgba(143,191,154,.12)}',
    '.hw-verdict.no{color:#e2bcbc;border-color:rgba(138,63,63,.6);background:rgba(138,63,63,.16)}',
    '.hw-verdict.cond{color:#e2d8bd;border-color:rgba(203,186,141,.45);background:rgba(203,186,141,.1)}',
    '.hw-reason{font-family:var(--serif);font-weight:400;font-size:12.5px;line-height:1.7;color:rgba(233,226,211,.8);margin:0 0 12px}',
    '.hw-sec{margin:0 0 12px}',
    '.hw-sec h4{margin:0 0 5px;font-family:var(--sans);font-size:10.5px;font-weight:500;letter-spacing:.1em;color:rgba(233,226,211,.4)}',
    '.hw-sec ul{margin:0;padding:0 0 0 2px;list-style:none}',
    '.hw-sec li{position:relative;padding-left:9px;font-size:11.5px;line-height:1.72;color:rgba(233,226,211,.66);margin:0 0 3px}',
    '.hw-sec li::before{content:"";position:absolute;left:0;top:.68em;width:3px;height:3px;border-radius:50%;background:rgba(233,226,211,.34)}',
    '.hw-sec li b{color:rgba(233,226,211,.9);font-weight:400}',
    '.hw-sec.big li{font-size:12.6px;line-height:1.82;color:rgba(233,226,211,.8);margin:0 0 7px;padding-left:10px}',
    '.hw-sec.big li::before{top:.78em}',
    '.hw-sec.big li b{color:#efe8d8}',
    '.hw-cards{margin-top:14px;border-top:1px solid rgba(233,226,211,.12);padding-top:12px}',
    '.hw-cards-sum{cursor:pointer;font-size:11px;letter-spacing:.06em;color:rgba(233,226,211,.55);list-style:none;padding:2px 0}',
    '.hw-cards-sum::-webkit-details-marker{display:none}',
    '.hw-cards-sum::before{content:"▸ ";color:rgba(233,226,211,.4)}',
    '.hw-cards[open] .hw-cards-sum::before{content:"▾ "}',
    '.hw-card{margin:0 0 14px}',
    '.hw-card-h{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;margin-bottom:4px}',
    '.hw-card-h .nm{font-family:var(--serif);font-size:13px;font-weight:500;color:rgba(233,226,211,.94)}',
    '.hw-card-h .no{font-family:var(--serif);font-size:10.5px;font-weight:500;color:rgba(233,226,211,.4)}',
    '.hw-card-h .vd{font-size:9.5px;letter-spacing:.06em;padding:1px 6px;border-radius:4px;border:1px solid rgba(233,226,211,.2);color:rgba(233,226,211,.66)}',
    '.hw-card-h .vd.yes{color:#cfe1cd;border-color:rgba(143,191,154,.45);background:rgba(143,191,154,.1)}',
    '.hw-card-h .vd.no{color:#e2bcbc;border-color:rgba(138,63,63,.6);background:rgba(138,63,63,.14)}',
    '.hw-card-h .vd.cond{color:#e2d8bd;border-color:rgba(203,186,141,.42);background:rgba(203,186,141,.08)}',
    '.hw-card-h .res{font-size:10px;color:rgba(233,226,211,.44)}',
    '.hw-card-h .pos{font-size:9.5px;letter-spacing:.06em;color:rgba(233,226,211,.5);border:1px solid rgba(233,226,211,.16);border-radius:4px;padding:1px 5px}',
    '.hw-line{font-size:11.5px;line-height:1.72;color:rgba(233,226,211,.62);margin:2px 0 0}',
    '.hw-line .lb{color:rgba(233,226,211,.42);margin-right:5px}',
    '.hw-line.ls{color:rgba(233,226,211,.55)}',
    '.hw-empty{font-size:11.5px;line-height:1.7;color:rgba(233,226,211,.45);margin:0 0 12px}',
    '.hw-foot{font-size:10px;letter-spacing:.03em;line-height:1.6;color:rgba(233,226,211,.3);margin:2px 0 12px}'
  ].join('\n');

  function injectCSS() {
    if (document.getElementById('hw-style')) return;
    var s = document.createElement('style');
    s.id = 'hw-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function section(box, title, items, big) {
    if (!items || !items.length) return;
    var sec = el('div', 'hw-sec' + (big ? ' big' : ''));
    sec.appendChild(el('h4', null, title));
    var ul = el('ul');
    items.forEach(function (t) {
      var li = el('li');
      if (t && typeof t === 'object') {          // {b: 라벨, t: 문장}
        if (t.b) li.appendChild(el('b', null, t.b));
        if (t.t) li.appendChild(document.createTextNode((t.b ? ' · ' : '') + t.t));
      } else {
        li.appendChild(document.createTextNode(t));
      }
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    box.appendChild(sec);
  }

  function verdictClass(v) { return v === 'YES' ? 'yes' : v === 'NO' ? 'no' : 'cond'; }

  /* 카드 한 줄 핵심 — keyword를 바탕으로, 판독 규칙·카드 상호참조 문구는 덜어낸다 */
  var RULEY = /인접|판독|구분|계열|질문|주체|YES|NO|조건부|별도|무효|배열|시점|보장|확인|판별/;
  /* 간단 리딩 마지막 한 줄 — 그 카드에 붙은 현실 지침(hwaseon.json 의 guide)을 말머리 없이 그대로 쓴다.
     '빛 — / 그림자 —' 같은 표기는 일반 사용자가 읽기 어려워 걷어냈다. 말머리를 붙이면
     안내문처럼 보여서, 앞줄에 자연스럽게 이어지는 조언 문장 하나로 끝낸다. */
  function cardClose(c) {
    if (!c) return '';
    return plain(c.guide || '').trim();
  }

  /* 주제가 직장/일·금전일 때 연애 전용 어휘가 새지 않게 막는다 —
     ('직장·일' 리딩에 '풋풋하고 수줍은 설렘'이 붙는 식) 카드 핵심 대신 그 카드의 돈·일 문장을 쓴다. */
  var LOVEWORDS = /설렘|호감|어장|연애|썸|연인|애정|고백|스킨십|재회|삼각|환승|이별|바람 ?피/;
  function isBiz(sKey) { return sKey === 'work' || sKey === 'money'; }
  function bizLine(c, sKey) {
    var r = readOf(c, sKey) || readOf(c, 'money') || readOf(c, 'work');
    if (r && r.t) return readText(r.t);
    var core = coreOf(c);
    return LOVEWORDS.test(core) ? '' : core;
  }
  /* 일·돈 리딩에서 연애 쪽으로 읽히는 주의 문구는 일·돈 맥락으로 바꿔 쓴다 */
  var BIZ_QUALITY = {
    43: '첫날밤 — 빨리 손잡는 속도이지 조건·책임의 확정은 아니다',
    33: '연리지 — 끊기지 않는 연결이지 좋은 조건의 보장은 아니다'
  };

  /* 카드가 말하는 방향 — 조건부는 확정된 결과를 따른다 */
  function cardDir(o) {
    if (!o || !o.c) return 'hold';
    if (o.c.verdict === 'YES') return 'yes';
    if (o.c.verdict === 'NO') return 'no';
    return o.res === 'YES' ? 'yes' : (o.res === 'NO' ? 'no' : 'hold');
  }
  function resDir(o) {
    if (!o) return 'hold';
    return o.res === 'YES' ? 'yes' : (o.res === 'NO' ? 'no' : 'hold');
  }

  function coreOf(c) {
    var k = plain(c.keyword || '');
    var m = plain(c.meaning || '');
    if (!k) {
      return m.replace(/`[^`]*`/g, '').replace(/\(([^)]*)\)/g, ' · $1').replace(/\s+/g, ' ').trim();
    }
    if (m && m.indexOf(k) === 0) {
      var rest = m.slice(k.length).trim().replace(/`[^`]*`/g, '');
      rest = rest.replace(/\(([^)]*)\)/g, function (_, p) { return RULEY.test(p) ? '' : ' · ' + p; });
      rest = rest.replace(/^[\s·,\-—]+/, '').replace(/[\s·,]+$/, '').replace(/\s+/g, ' ').trim();
      if (rest && rest.length <= 60 && !RULEY.test(rest)) return k + ' · ' + rest;
    }
    return k;
  }
  function plain(s) { return String(s || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim(); }
  /* 맛보기용 문장 — 판독 규칙 괄호(YES/NO·인접 등)는 덜어내고, 긴 괄호 설명은 생략한다.
     괄호 안에 '카드·우선·보조' 같은 상담사 메모가 섞인 경우도 내담자 화면에서는 빼고 보여 준다
     ('기본 자금이 들어옴(반대로 여건이 마르면 식는 현실적 카드)' 같은). */
  var NOTE = /인접|판독|구분|계열|질문|주체|YES|NO|조건부|별도|무효|배열|시점|보장|확인|판별|카드|\s옆|보조|우선/;
  function readText(s) {
    var t = plain(s);
    var cut = t.replace(/\(([^)]*)\)/g, function (_, p) { return NOTE.test(p) ? '' : '(' + p + ')'; })
               .replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
    if (cut.length >= 8) t = cut;
    if (RULEY.test(t)) {
      var parts = t.split(/\s*[,·]\s*|\s+—\s+/).filter(function (p) { return p && !RULEY.test(p); });
      var joined = parts.join(', ').replace(/\s+/g, ' ').trim();
      if (joined.length >= 8) t = joined;
    }
    if (t.length > 70) {
      var c2 = t.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (c2.length >= 10) t = c2;
    }
    return t;
  }

  /* 체험판 1~2장 포인트 — 판정 등급을 드러내지 않고 방향만 말한다 (주제 × 흐름) */
  var GUIDE = {
    all:     { yes: '전체로는 열린 쪽 — 미뤄 둔 한 가지를 지금 꺼내면 흐름이 붙어요',
               no: '전체로는 닫힌 쪽 — 새로 벌이기보다 지금 가진 걸 지키는 쪽이 낫습니다',
               hold: '카드 한 장으로는 결론이 갈리는 자리 — 한 장 더 뽑으면 방향이 잡혀요' },
    contact: { yes: '연락은 닿는 쪽 — 길게 쓰지 말고 한 줄 안부로 문만 열어 두세요',
               no: '연락은 이 카드에서 닫힌 쪽 — 연락을 늘릴수록 소모만 남습니다',
               hold: '연락이 오갈지 갈리는 자리 — 지금 보내는 한 통이 방향을 바꿔요' },
    reunion: { yes: '재회는 열린 쪽이지만 상대가 움직여야 성립하는 조건 — 내가 먼저 조건을 맞추려 하지 마세요',
               no: '재회 문은 닫힌 쪽 — 연락부터 다시 트기보다 내 생활을 먼저 세우는 게 순서예요',
               hold: '재회는 아직 갈리는 중 — 한 장 더 뽑으면 어느 쪽으로 기우는지 보여요' },
    mind:    { yes: '상대 마음은 열려 있는 쪽 — 말보다 행동에서 먼저 드러납니다',
               no: '상대 속내는 닫힌 쪽 — 달래려 들면 오히려 계산으로 읽혀요',
               hold: '겉으로 보이는 것과 속이 다를 수 있는 자리 — 확인하지 않으면 내 추측만 남습니다' },
    newlove: { yes: '새 인연은 들어오는 쪽 — 자리를 만들어 두면 만남이 붙어요',
               no: '지금은 새 인연이 스쳐 가는 시기 — 억지로 잡으려 하면 오래 못 갑니다',
               hold: '새 인연이 붙을지 갈리는 자리 — 내가 나설지 기다릴지가 결과를 가릅니다' },
    couple:  { yes: '관계는 버티는 쪽 — 지금은 크게 건드리지 말고 생활 리듬을 맞추는 게 이득이에요',
               no: '관계가 흔들리는 쪽 — 말로 풀려 하기보다 한 번 떨어져서 보는 게 낫습니다',
               hold: '관계가 갈리는 자리 — 지금 한마디가 방향을 정합니다' },
    money:   { yes: '돈은 들어오는 쪽 — 들어올 자리는 잡되 새 지출은 미루세요',
               no: '돈이 새는 쪽 — 결제 전에 한 번 더 보고, 빌려주는 돈은 없다고 보세요',
               hold: '금전은 갈리는 자리 — 들어올 돈과 나갈 돈을 따로 계산해 보세요' },
    work:    { yes: '일은 풀리는 쪽 — 지금 잡은 자리나 제안은 밀고 나가도 됩니다',
               no: '일은 막히는 쪽 — 지금 옮기거나 새로 벌이면 손실이 먼저 옵니다',
               hold: '일은 갈리는 자리 — 결정을 미루고 조건부터 확인하세요' }
  };

  /* 질문 주제 라벨 — 리딩 줄 앞에 붙는 짧은 이름 */
  var LBL = { all: '종합', contact: '연락운', reunion: '재회', mind: '속마음',
              newlove: '새로운 연애', couple: '연애 중', money: '금전', work: '직장/일' };
  /* 간단 리딩 박스 제목 — 축 이름 + 흐름 */
  var QTITLE = { contact: '연락', reunion: '재회', mind: '속마음', newlove: '새로운 연애',
                 couple: '연애 중', money: '금전', work: '직장·일' };

  /* 질문 주제에 맞는 카드 문장 고르기 (1~2장 맛보기용) — 종합은 속마음, 없으면 첫 문장 */
  function readOf(c, subject) {
    if (subjectKey(subject) === 'all') return mindRead(c) || (c.reads || [])[0] || null;
    var r = readFor(c, subject);
    if (r && r.k) return r;
    var rs = c.reads || [];
    for (var i = 0; i < rs.length; i++) if (rs[i].k) return rs[i];
    return r || rs[0] || null;
  }

  /* 질문 주제에 맞는 카드 리딩 한 줄 고르기 (1장 맛보기용) */
  function readFor(c, subject) {
    var key = subjectKey(subject);
    var reads = c.reads || [];
    if (!reads.length) return null;
    if (key === 'mind') return mindRead(c);
    if (key === 'newlove') return newLoveRead(c);
    if (key === 'couple') return coupleRead(c);
    var wants = { contact:['연락'], reunion:['재회','연락'],
                  money:['돈','금전','일'], work:['돈','일'] }[key] || [];
    if (!wants.length) return null;          // 종합 — 카드 핵심을 보여 준다
    for (var i = 0; i < wants.length; i++) {
      for (var j = 0; j < reads.length; j++) {
        if ((reads[j].k || '').indexOf(wants[i]) >= 0) return reads[j];
      }
    }
    return reads[0] || null;
  }

  function renderCardDetail(box, per, collapse, mode) {
    var wrap = collapse ? el('details', 'hw-cards') : el('div', 'hw-cards');
    if (collapse) {
      var sum = el('summary', 'hw-cards-sum', '카드별 상세 보기 (' + per.length + '장)');
      wrap.appendChild(sum);
    } else {
      wrap.appendChild(el('h4', null, '카드별 상세'));
    }
    per.forEach(function (o) {
      var c = o.c;
      var block = el('div', 'hw-card');
      var head = el('div', 'hw-card-h');
      head.appendChild(el('span', 'no', (c.num ? c.num + '.' : '')));
      head.appendChild(el('span', 'nm', c.name));
      if (o.pos) head.appendChild(el('span', 'pos', o.pos));
      head.appendChild(el('span', 'vd ' + verdictClass(o.base), o.base + (c.grade ? ' · ' + c.grade : '')));
      if (o.base === '조건부') head.appendChild(el('span', 'res', '→ ' + o.res + (o.why ? ' · ' + o.why : '')));
      else if (o.voided) head.appendChild(el('span', 'res', '→ 무효(사약 상쇄)'));
      block.appendChild(head);

      if (c.meaning) block.appendChild(el('p', 'hw-line', '핵심 — ' + c.meaning));
      if (o.branch) block.appendChild(el('p', 'hw-line', '조건 판독 — ' + o.branch));
      /* 상담사 콘솔 참고용으로만 빛·그림자를 남기고, 내담자 화면에서는 현실 지침 한 줄로 보여 준다 */
      if (mode === 'console') {
        if (c.light) block.appendChild(el('p', 'hw-line ls', '빛 — ' + c.light));
        if (c.shadow) block.appendChild(el('p', 'hw-line ls', '그림자 — ' + c.shadow));
      } else if (c.guide) {
        block.appendChild(el('p', 'hw-line ls', plain(c.guide)));
      }
      (c.reads || []).forEach(function (r) {
        var p = el('p', 'hw-line');
        if (r.k) p.appendChild(el('span', 'lb', r.k));
        p.appendChild(document.createTextNode(r.t));
        block.appendChild(p);
      });
      wrap.appendChild(block);
    });
    box.appendChild(wrap);
  }

  /* box에 상세 해석을 그린다. opts: {question, mode:'trial'|'counsel'|'console'} */
  function render(box, cards, opts) {
    if (!box) return null;
    opts = opts || {};
    injectCSS();
    box.innerHTML = '';
    var a = analyze(cards, opts);

    /* 간단 리딩 — 3~4줄 요약만 (noVerdict: 체험판은 YES/NO·등급 배지를 띄우지 않는다) */
    var noV = !!opts.noVerdict;
    if (opts.compact) {
      var top0 = el('div', 'hw-top');
      top0.appendChild(el('h3', null, opts.title || '간단 리딩'));
      if (!noV) top0.appendChild(el('span', 'hw-verdict ' + a.tone, (cards.length === 1 ? '' : '종합 ') + a.final));
      box.appendChild(top0);
      if (!noV) box.appendChild(el('p', 'hw-reason', a.reason));
      if (cards.length <= 2) {
        /* 맛보기 — 카드 핵심 + 주제별 흐름 + 포인트로 2~3줄 (2장이면 두 장 조합까지 한 줄 더) */
        var o0 = a.cards[0], c0 = o0.c;
        /* 주제 칩이 '종합'이면 질문 키워드로 축을 맞춘다 — 직장/일을 물었는데 연락·속마음으로 읽히지 않게 */
        var sKey = resolveSubject(opts.subject, opts.question);
        if (!GUIDE[sKey]) sKey = 'all';
        var toneOf = function (o) { return o.res === 'YES' ? 'yes' : o.res === 'NO' ? 'no' : 'hold'; };
        if (!noV) {
          var rsn = box.querySelector('.hw-reason');
          if (rsn) rsn.textContent = c0.name + ' — ' + c0.verdict + (c0.grade ? ' · ' + c0.grade : '') + (c0.keyword ? ' · ' + c0.keyword : '');
        }
        /* 직장/일·금전은 연애 카드의 핵심 문구를 그대로 쓰면 말이 안 되니 그 카드의 돈·일 문장으로 대신한다 */
        var biz = isBiz(sKey);
        var lines = [{ t: biz ? bizLine(c0, sKey) : coreOf(c0) }];
        if (cards.length === 2) {
          var o1 = a.cards[1], c1 = o1.c;
          var comb;
          if (biz) {
            comb = (o0.branch && !LOVEWORDS.test(o0.branch)) ? o0.branch
                 : (o1.branch && !LOVEWORDS.test(o1.branch)) ? o1.branch
                 : bizLine(c1, sKey);
          } else {
            comb = o0.branch || o1.branch || coreOf(c1);
          }
          lines.push({ t: '거기에 ' + c1.name + '까지 붙어 — ' + comb });
        }
        if (sKey === 'all') {
          var rA = readOf(c0, 'contact');
          if (rA) lines.push({ b: LBL.contact, t: readText(rA.t) });
          if (cards.length === 1) {
            var rB = readOf(c0, 'mind');
            if (rB && rB !== rA) lines.push({ b: LBL.mind, t: readText(rB.t) });
          }
        } else {
          var r0 = readOf(c0, sKey);
          if (r0) lines.push({ b: LBL[sKey] || r0.k, t: readText(r0.t) });
        }
        /* 2장은 흐름을 정한 둘째 카드를 기준으로 마지막 한 줄을 고른다 (조건부 첫 카드는 갈린 채로 남기 때문) */
        var tone = toneOf(o0);
        var closeCard = c0;
        if (cards.length === 2) {
          var o1b = a.cards[1], t1 = toneOf(o1b);
          if (t1 !== 'hold') tone = t1;
        }
        /* 마지막 줄 — 앞줄('거기에 …') 결론과 부딪히지 않게 그 흐름을 말한 카드의 조언을 쓰고,
           두 장 방향이 갈리면 반대 카드의 기색만 뒤에 얹는다. 딱딱한 말머리는 쓰지 않는다. */
        var guide = '';
        if (cards.length === 2 && tone === 'hold') {
          guide = '두 장 모두 갈리는 카드 — 본 상담에서 앞뒤 흐름으로 확정하는 게 정확해요';
        } else if (cards.length === 2) {
          var lineO = o0.branch ? o0 : o1b;               // 앞줄을 만든 카드가 흐름을 말한다
          var lot = (lineO === o0) ? o1b : o0;
          var fdir = resDir(lineO);
          /* 치명타가 섞이면 결론은 치명타가 정한다 / 앞줄 카드의 조언이 결론과 반대면 반대 카드 조언으로 */
          var mortalO = [o0, o1b].filter(function (x) { return !x.voided && has(MORTAL, x.c.num); })[0];
          var flowO = mortalO || ((cardDir(lineO) === fdir) ? lineO : (cardDir(lot) === fdir ? lot : lineO));
          var otherO = (flowO === o0) ? o1b : o0;
          closeCard = flowO.c;
          guide = cardClose(closeCard);
          if (biz && LOVEWORDS.test(guide)) guide = bizLine(closeCard, sKey);
          /* 방향이 갈린 두 장 — 결론 쪽 조언 위에 반대 카드의 기색만 얹어 말이 부딪히지 않게 한다 */
          var w = plain(otherO.c.warn || '');
          if (w && !mortalO && fdir !== 'hold' && cardDir(otherO) !== 'hold' && cardDir(otherO) !== fdir) {
            guide += ', 다만 ' + w + (fdir === 'yes'
              ? '이 보이면 그 부분만 유의하고 원하는 방향은 놓지 말고 밀고 나가세요'
              : '이 보이면 거기 기대지 말고 한 번 더 확인하세요');
          }
        } else {
          guide = cardClose(closeCard);
          if (biz && LOVEWORDS.test(guide)) guide = bizLine(closeCard, sKey);
        }
        if (guide) lines.push({ t: guide });
        /* 주제 문장과 카드 핵심이 같은 말이면 두 줄로 겹치지 않게 한 번만 쓴다 (직장/일·금전에서 자주 겹친다) */
        var plainTexts = {};
        lines.forEach(function (ln) { if (!ln.b && ln.t) plainTexts[ln.t] = 1; });
        lines = lines.filter(function (ln) { return !(ln.b && ln.t && plainTexts[ln.t]); });
        var rTitle = (sKey === 'all')
          ? (cards.length === 2 ? '두 장이 말하는 것' : '카드가 말하는 것')
          : (QTITLE[sKey] || a.axisTitle) + ' 흐름';
        section(box, rTitle, lines, true);
        var quality0 = (!biz && QUALITY[c0.num]) ? QUALITY[c0.num] : (biz ? (BIZ_QUALITY[c0.num] || (LOVEWORDS.test(QUALITY[c0.num] || '') ? '' : QUALITY[c0.num])) : '');
        if (quality0) section(box, '주의', [quality0]);
        else if (!noV && c0.verdict === 'NO' && c0.grade === '치명타') section(box, '주의', ['치명타·단절 카드 — 일반 장애와 등급이 다르게 읽는다.']);
        return a;
      }
      var compact = a.cards.map(function (o) {
        return o.pos + ' ' + o.c.name + (noV ? '' : (o.base === '조건부' ? '(조건부→' + o.res + ')' : '(' + o.base + ')'));
      }).join(' · ');
      section(box, '자리', ['1 ' + compact]);
      section(box, a.axisTitle + ' 판독', a.axisLines.slice(0, 3));
      var mortal0 = cards.filter(function (c) { return c.verdict === 'NO' && c.grade === '치명타'; });
      if (mortal0.length && !noV) section(box, '주의', ['치명타·단절 — ' + names(mortal0) + '. 일반 장애와 등급이 다르다.']);
      return a;
    }

    var top = el('div', 'hw-top');
    top.appendChild(el('h3', null, opts.title || '화선 오라클 · 상세 해석'));
    top.appendChild(el('span', 'hw-verdict ' + a.tone, '종합 ' + a.final));
    box.appendChild(top);
    box.appendChild(el('p', 'hw-reason', a.reason));
    section(box, '배열 자리', a.cards.map(function (o) {
      return o.pos + ' — ' + o.c.name + ' (' + o.base + (o.base === '조건부' ? ' → ' + o.res : '') + ')';
    }));

    section(box, '판독 규칙에 걸린 것', a.rules);
    section(box, '카드별 방향 (조건부 인접 판정)', a.cards.filter(function (o) {
      return o.base === '조건부';
    }).map(function (o) {
      return (o.pos ? o.pos + ' · ' : '') + o.c.name + ' — 조건부 → ' + o.res + (o.why ? ' (' + o.why + ')' : '') + (o.branch ? ' · ' + o.branch : '');
    }));
    section(box, a.axisTitle + ' 판독', a.axisLines);
    section(box, '조합 판독', a.combos);
    section(box, '속도·시기', a.speed ? [a.speed] : []);
    section(box, '주의', a.cautions);
    renderCardDetail(box, a.cards, !!opts.collapse, opts.mode);
    box.appendChild(el('p', 'hw-foot', '화선 오라클 50 · 판독 규칙은 마스터본(2026-12-15) 기준. 카드 판정은 배열 전체로 함께 읽는다.'));
    return a;
  }

  /* 간단 리딩을 글줄로 뽑는다 — 화면 없이 계산해 상담사 콘솔 피드 요약으로 보낸다 */
  function brief(cards, opts) {
    if (!cards || !cards.length) return null;
    opts = opts || {};
    var box = document.createElement('div');
    var a = render(box, cards, {
      question: opts.question || '', subject: opts.subject || 'all',
      compact: true, noVerdict: true, title: '체험판 간단 리딩'
    });
    var sec = box.querySelector('.hw-sec');
    var lines = [], lis = sec ? sec.querySelectorAll('li') : [];
    for (var i = 0; i < lis.length; i++) {
      var t = (lis[i].textContent || '').replace(/\s+/g, ' ').trim();
      if (t) lines.push(t);
    }
    var head = sec ? sec.querySelector('h4') : null;
    return {
      title: head ? head.textContent : '',
      subject: resolveSubject(opts.subject, opts.question),
      axis: a ? a.axis : 'flow',
      lines: lines
    };
  }

  window.HWASEON = {
    analyze: analyze,
    render: render,
    brief: brief,
    POS: POS,
    SUBJECTS: SUBJECTS,
    axisOf: axisOf,
    subjectKey: subjectKey,
    inferSubject: inferSubject,
    resolveSubject: resolveSubject,
    readOf: readOf,
    coreOf: coreOf,
    COND_NUMS: COND_NUMS,
    STRONG_NO: STRONG_NO
  };
})();
