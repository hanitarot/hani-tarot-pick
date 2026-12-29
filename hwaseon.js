/* 화선(畫宣) 오라클 50 — 상세 해석 · 조합 판독 엔진
   downloads/oracle_50_master_final.md 의 판독 규칙을 그대로 옮겨 뽑힌 배열을 해석한다.
   카드 본문 데이터는 hwaseon.json 에서 읽고, 이 파일은 규칙과 화면만 담는다. */
(function () {
  'use strict';

  /* ---------- 마스터 규칙 데이터 ---------- */
  var COND_NUMS = [9, 20, 22, 23, 25, 28, 30, 31, 34, 40, 41, 46]; // 조건부 12장 (실타래·참회 포함)
  var REL_ONLY = [17, 33, 39, 41, 42, 43, 49];                  // 관계 전용 — 돈·직장에선 판정이 아니라 보조 결
  var STUCK = [3, 5, 6, 9, 11, 24, 30];                         // 못 움직임 7종
  var HIDE = [14, 26, 34, 45];                                  // 숨김 4종
  var THIRD = [5, 10, 21, 42];                                  // 제3자 4종
  var GROW = [9, 20, 31];                                       // 성장 조건부 3종
  var MONEY_OUT = [2, 12, 26];                                  // 돈 나감·못 받음 (가뭄·머슴·시치미)
  var OFFICIAL = [1, 39, 49];                                   // 공식 3종 (옥새 확정·족두리 지위·합가 결합)
  var STRONG_NO = [50, 13, 37, 18, 44];                        // 사약·문전박대·자객·부러진 비녀·칼부림
  var MORTAL = [13, 18, 37, 44, 50];                           // 치명타·단절 5종
  /* 화선 3장 확정 배열 — 1 근본 · 2 현재 · 3 결과 */
  var POS = ['근본', '현재', '결과'];
  var ACT = [27, 47];                                          // 신문고 · 투호 (행동형)
  var SUBJECT = [3, 4, 6, 11, 14, 20, 21, 34, 42];             // 주체가 갈리는 카드
  /* 상태·심리 신호 카드 — 1장으로 실제 행동을 단정하지 않는다 (구조적 판독 규칙 v2 §2) */
  var STATE = [5, 14, 32, 11, 9, 34, 20, 26, 45, 3, 6, 7, 10, 4];
  var FAST = [15, 19, 37, 44, 47, 13, 43, 8];
  var MID = [27, 28, 35, 48, 17, 41, 46, 40, 22, 23, 30, 34, 25, 5, 10, 45, 26, 14, 21, 42, 4, 16, 38, 39, 49, 1, 36];
  var SLOW = [9, 31, 29, 11, 24, 2, 33, 3, 6, 7, 12, 20, 32, 18, 50];

  /* YES 카드의 그림자 — 판정은 열림인데 관계의 질·감정의 크기는 별개인 자리 (판독 규칙 v2 §1) */
  var QUALITY = {
    43: '첫날밤 — 설렘이 앞서는 만큼 경계와 서로의 속도를 말로 맞춰 두세요',
    33: '연리지 — 오래된 인연일수록 지금 나를 편하게 하는지, 습관처럼 붙어 있는 건지 가려 봐요',
    15: '버선발 — 빨리 달려올수록 그 열기가 식은 뒤에도 같은 태도인지 시간을 두고 봐요',
    8: '노다지 — 크게 들어온 순간일수록 오래 지킬 기준을 함께 챙겨요',
    38: '장원 — 뽑힌 뒤에 오는 기대와 질투를 나눠 보고, 내 페이스를 지켜요',
    49: '합가 — 같이 쓰는 돈과 집안일, 서로의 개인 시간 범위를 먼저 표로 정해 둬요',
    1: '옥새 — 확정됐다는 말일수록 그 안의 마음과 조건을 따로 확인해요',
    36: '은괴 — 살림이 안정돼도 마음의 거리는 따로 좁혀 가야 해요',
    39: '족두리 — 겉으로 자리가 잡혔다고 해서 속까지 편해진 건 아닐 수 있어요',
    25: '솟대 — 빌기만 하지 말고, 내가 실제로 내미는 손이 있는지 돌아봐요'
  };

  /* NO 카드의 감정 잔존 — 판정은 닫힘이지만 감정이 0이라는 뜻은 아니다 (판독 규칙 v2 §1) */
  var QUALITY_NO = {
    2: '가뭄 — 상대뿐 아니라 내 쪽 체력과 생활도 바닥났는지 돌아보고, 기다릴 기한은 짧게 잡아요',
    3: '가위눌림 — 못 움직이는 이유가 두려움인지 마음인지 갈라서 봐야 해요',
    6: '깨진 거울 — 내가 부족하다고 먼저 단정해 기회를 닫고 있진 않은지, 올라온 생각을 적어서 사실과 맞춰 봐요',
    11: '망부석 — 내가 기다리는 건 상대의 변화인지, 그때 내가 받았던 느낌인지 적어서 갈라 봐요',
    32: '아지랑이 — 머릿속 상상과 실제 사실을 갈라 놓고, 사실만 손에 쥐고 봐요',
    21: '사랑방 — 마음이 딴 데로 쏠렸다고 해서 그동안의 정도 없던 건 아니에요',
    9: '누에고치 — 닫혀 있다고 포기나 거절은 아니에요, 혼자 숙성하는 시간으로 봐 주세요',
    24: '상사화 — 서로 바쁜 시기라면 언제 시간을 낼 수 있는지 구체적인 날짜를 맞춰 봐요',
    13: '문전박대 — 거절을 내가 부족해서라며 받아들이지 말고, 상대가 그은 선인지 내가 떠민 결과인지 갈라 봐요',
    50: '사약 — 결과는 닫혔어도 마음이 곧바로 비워지는 건 아니에요'
  };

  /* 쪽이 갈리는 10장 — 인접 카드에 따라 갈리는 문장
     앞 문장("여지가 남았다"·"문이 열렸다")을 뒤집지 않고 이어지게, 모두 이어지는 말투(~는 쪽)로 쓴다 */
  var BRANCH = {
    9: { yes: '혼자 정리할 시간을 마치고 고치를 깨고 나와요', no: '혼자 문을 닫은 채 더 안으로 숨는 기색이에요' },
    20: { yes: '남은 불에 다시 불이 붙어 실제 움직임으로 이어질 여지가 보여요',
          no: '작은 여지는 남아도 실체 없이 흩어져 현실적인 진전으로 이어지긴 어려워요' },
    22: { yes: '현실 조건이 서로 맞아떨어져요', no: '계산기만 두드리다 접게 돼요' },
    23: { yes: '한쪽을 고르고 다른 길을 닫아 결정을 끝내게 돼요', no: '결단을 늦추다 둘 다 놓칠 수 있어요' },
    25: { yes: '큰 걸림돌만 없으면 기대한 쪽으로 풀릴 여지가 보여요', no: '큰 걸림돌에 꺾여 혼자만의 기대에 그칠 수 있어요' },
    28: { yes: '가장 작은 매듭부터 순서대로 풀려요', no: '한꺼번에 당겨 매듭이 더 조여져요' },
    30: { yes: '한쪽이 먼저 굽혀 팽팽한 줄다리기가 끝나요', no: '자존심만 세우다 양쪽 다 지쳐 깨질 수 있어요' },
    31: { yes: '반복되는 관리로 싹이 트기 시작해요', no: '방치돼 썩거나 자라지 못할 수 있어요' },
    34: { yes: '꺼내지 못한 말과 감정을 실제로 전하게 돼요', no: '끝내 보내지 못하고 속으로만 간직할 수 있어요' },
    40: { yes: '소개 뒤 당사자끼리 응답해 실제 만남까지 가요', no: '연결이 무산되고 말 수 있어요' },
    41: { yes: '뉘우침에 실제 사과·보상 행동이 붙어 열려요', no: '뉘우침만 있고 행동이 붙지 않아 그 자리에서 멈춰요' },
    46: { yes: '인사를 튼 뒤 후속 연락·만남으로 실제 관계로 발전해요', no: '인사만 나누고 그대로 흐지부지될 수 있어요' }
  };

  /* 불씨만 양옆 방향 네 갈래로 문장이 갈린다 (판독 규칙 v2 조건부 판정표) */
  var BRANCH_FOUR = {
    20: { yy: '양옆 모두 열림이라 재점화 의지가 살아 실제 움직임으로 이어질 여지가 보여요',
          ny: '미련에서 의지를 회복해 다시 이어 갈 여지가 보여요',
          nn: '양옆 모두 닫힘이라 행동 없는 미련으로만 남을 수 있어요',
          yn: '살리려다 다시 식을 수 있어요' }
  };

  /* 금전·직장/일 전용 조건부 판독 — 사람·관계 어휘 없이 카드 상징 그대로 */
  var BIZ_BRANCH = {
    9:  { money: { yes: '지출과 확장을 닫고 조용히 정리한 뒤 다시 움직여요', no: '지출과 확장을 닫은 채 더 숨는 기색이에요' },
          work:  { yes: '물밑에서 준비를 마치고 다시 나와요', no: '당장은 결과보다 숨는 쪽으로 기우는 기색이에요' } },
    20: { money: { yes: '끊겼던 수입이나 작은 기회가 다시 살아 움직일 여지가 보여요', no: '작은 여지만 남고 실체 없이 흩어질 수 있어요' },
          work:  { yes: '접었던 제안이나 프로젝트가 다시 살아날 여지가 보여요', no: '작은 여지만 남고 실제 움직임으로 이어지긴 어려워요' } },
    22: { money: { yes: '수익성과 계약 조건이 맞아떨어져요', no: '조건이 안 맞아 접게 돼요' },
          work:  { yes: '연봉과 근무 조건이 맞아떨어져요', no: '조건이 안 맞아 접게 돼요' } },
    23: { money: { yes: '한쪽을 고르고 다른 길을 닫아 결정을 끝내게 돼요', no: '결단을 늦추다 둘 다 놓칠 수 있어요' },
          work:  { yes: '이직이든 잔류든 한쪽을 고르고 다른 길을 닫게 돼요', no: '결단을 늦추다 둘 다 놓칠 수 있어요' } },
    25: { money: { yes: '큰 걸림돌만 없으면 돈이 들어올 여지가 보여요', no: '큰 악재에 꺾여 기대에 그칠 수 있어요' },
          work:  { yes: '큰 걸림돌만 없으면 일이 풀릴 여지가 보여요', no: '큰 악재에 꺾여 기대에 그칠 수 있어요' } },
    28: { money: { yes: '가장 작은 정산 항목부터 순서대로 풀려요', no: '한꺼번에 당겨 정산이 더 엉켜요' },
          work: { yes: '가장 작은 일부터 순서대로 풀려요', no: '한꺼번에 당겨 일이 더 엉켜요' } },
    30: { money: { yes: '한쪽이 먼저 양보해 지분·단가 싸움이 끝나요', no: '버티다 양쪽 다 지쳐 거래가 깨질 수 있어요' },
          work:  { yes: '한쪽이 먼저 양보해 주도권 싸움이 끝나요', no: '버티다 양쪽 다 지쳐 일이 깨질 수 있어요' } },
    31: { money: { yes: '꾸준히 관리하면 돈이 되는 싹이 틔어요', no: '손 놓으면 싹도 못 틔우고 말라 버릴 수 있어요' },
          work:  { yes: '꾸준히 키우면 작은 성과로 자라요', no: '방치하면 싹도 못 틔우고 사라질 수 있어요' } },
    34: { money: { yes: '미뤄 둔 제안이나 회신을 꺼내 실제로 보내게 돼요', no: '끝내 못 보내고 속에만 담아 둘 수 있어요' },
          work:  { yes: '미뤄 둔 지원서나 제안을 꺼내 실제로 내게 돼요', no: '끝내 못 내고 속에만 담아 둘 수 있어요' } },
    41: { money: { yes: '보상 행동이 붙어 금액과 지급이 문서로 정해져요', no: '보상하겠다는 말만 있고 실제 지급은 없어요' },
          work:  { yes: '시정 행동이 붙어 담당과 기한이 정해져요', no: '인정하는 말만 있고 시정은 없어요' } },
    40: { money: { yes: '중개 건이 실제 계약까지 이어져요', no: '중개 건이 중간에 끊길 수 있어요' },
          work:  { yes: '채용 연결이 실제 면접과 합격까지 이어져요', no: '채용 연결이 중간에 끊길 수 있어요' } },
    46: { money: { yes: '첫 거래를 튼 뒤 실제 계약으로 이어져요', no: '첫 접촉만 하고 흐지부지될 수 있어요' },
          work:  { yes: '첫 미팅을 튼 뒤 실제 면접·계약으로 이어져요', no: '첫 미팅만 하고 흐지부지될 수 있어요' } }
  };

  function has(list, num) { return list.indexOf(num) >= 0; }
  function byNum(cards, num) { for (var i = 0; i < cards.length; i++) if (cards[i].num === num) return cards[i]; return null; }
  function names(cards) { return cards.map(function (c) { return c.name; }).join('·'); }
  /* 카드 이름 뒤 조사 고르기 — 받침 유무에 맞춰 과/와, 은/는, 이/가 */
  function josaPick(name, a, b) {
    var s = String(name || ''); if (!s) return b;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return b;
    return ((c - 0xAC00) % 28) ? a : b;
  }
  function withGwa(n) { return n + josaPick(n, '과', '와'); }
  function withEun(n) { return n + josaPick(n, '은', '는'); }
  function withIga(n) { return n + josaPick(n, '이', '가'); }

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
          o.why = '강한 NO(' + strong[0].name + ')와 인접해 기대에 그쳐요';
          o.branch = BRANCH[25].no;
        } else {
          o.res = 'YES';
          o.why = '강한 NO 인접 없음 — YES 우위예요';
          o.branch = BRANCH[25].yes;
        }
        return;
      }

      var L = definiteNear(o.i, -1), R = definiteNear(o.i, 1);
      if (!L && !R) {
        o.res = '보류';
        o.why = '걸린 지점이 풀려야 방향이 정해져요';
        return;
      }
      var lv = L ? (L.card.verdict || 'NO') : null;
      var rv = R ? (R.card.verdict || 'NO') : null;

      if (num === 20 && lv && rv && BRANCH_FOUR[20]) {   // 불씨 — 양옆 방향 네 갈래
        o.res = (lv === rv) ? lv : rv;
        o.why = (lv === rv) ? ('양옆 ' + lv + ' — ' + L.card.name + '·' + R.card.name + ' 방향을 따라요')
                            : ('엇갈림 — 앞 ' + lv + ' · 뒤 ' + rv + ', 뒤 카드 쪽을 따라요');
        o.branch = BRANCH_FOUR[20][(lv === 'YES' ? 'y' : 'n') + (rv === 'YES' ? 'y' : 'n')];
        return;
      }
      if (lv && rv && lv !== rv) {
        o.res = rv;
        o.why = '엇갈림 — 앞 ' + lv + ' · 뒤 ' + rv + ', 뒤 카드 쪽을 따라요';
        o.branch = BRANCH[num] ? BRANCH[num][rv === 'YES' ? 'yes' : 'no'] : '';
        return;
      }

      var v = lv || rv;
      o.res = v;
      o.why = (L && R ? '양옆 ' : '옆 ') + v + ' — ' + (L ? L.card.name : '') + (L && R ? '·' : '') + (R ? R.card.name : '') + ' 방향을 따라요';
      if (BRANCH[num]) o.branch = BRANCH[num][v === 'YES' ? 'yes' : 'no'];
    });

    /* 사약 · 옥새 룰 */
    var axisPre = axisOf(opts.question, opts.subject);
    var bizAxis = isBiz(axisPre);
    var yaksa = byNum(cards, 50), seal = byNum(cards, 1);
    var yak = !!(yaksa && !seal);
    var lines = [];
    if (yaksa && seal) {
      lines.push('1 옥새가 함께 나와 50 사약이 무효화됐어요 — 어명 사약도 사면령 앞에서는 집행 취소, 확정·승인은 옥새가 우선해요');
    } else if (yaksa) {
      per.forEach(function (o) {
        if (o.c.num === 50) return;
        if (o.res === 'YES') { o.voided = true; o.res = 'NO'; o.why = '사약 상쇄로 무효'; }
      });
      lines.push('50 사약이 배열을 닫았어요 — 다른 카드의 좋은 기색은 무효가 되고 최종은 종결·손실 쪽으로 덮여요');
      if (!bizAxis) lines.push('다만 사약은 현실 결과의 종결일 뿐, 상대 감정이 완전히 소멸했다는 뜻까지 자동으로 포함하지는 않아요 — 감정 잔존은 앞 카드로 읽어요');
    }
    if (seal) {
      lines.push(bizAxis ? '1 옥새는 질문 대상인 계약·승인·합격의 공식 확정이지, 조건 자체가 좋아진다는 보장은 아니에요'
                         : '1 옥새는 질문 대상인 연락·재회·합격·계약의 공식 확정이지, 상대의 애정 자체를 보장하는 만능 카드는 아니에요');
    }

    /* 최종 판정 */
    var yes = per.filter(function (o) { return !o.voided && o.res === 'YES'; }).length;
    var no = per.filter(function (o) { return !o.voided && o.res === 'NO'; }).length;
    var hold = per.filter(function (o) { return o.res === '보류'; }).length;
    var mortal = cards.filter(function (c) { return c.verdict === 'NO' && c.grade === '치명타'; });
    var final, tone, reason;

    if (yaksa && !seal) {
      final = 'NO'; tone = 'no';
      reason = '사약 상쇄로 열린 기색이 닫혔어요 — 기다리지 말고 손을 떼야 하는 결과예요';
    } else if (seal) {
      final = 'YES'; tone = 'yes';
      reason = '옥새가 확정을 찍었어요 — 질문 대상이 공식적으로 확정되는 쪽이에요';
    } else if (mortal.length) {
      final = 'NO'; tone = 'no';
      reason = names(mortal) + ' — 치명타·단절 카드가 결과를 닫는 쪽으로 당겨요';
    } else if (yes > no) {
      final = 'YES'; tone = 'yes';
      reason = 'YES ' + yes + '장 · NO ' + no + '장 — 열린 쪽으로 기울었어요';
    } else if (no > yes) {
      final = 'NO'; tone = 'no';
      reason = 'NO ' + no + '장 · YES ' + yes + '장 — 닫힌 쪽으로 기울었어요';
    } else {
      final = '보류'; tone = 'cond';
      reason = 'YES ' + yes + '장 · NO ' + no + '장 — 어느 쪽도 우세하지 않아요';
    }
    if (hold) reason += ' 걸린 지점이 풀려야 방향이 정해지는 카드가 ' + hold + '장 있어요';

    /* ---------- 축 판독 ---------- */
    var axis = axisPre;
    var axisTitle = { contact: '연락', reunion: '재회', mind: '속마음', newlove: '새로운 연애', couple: '연애 중', money: '금전', work: '직장·일', year2027: '2027 운', today: '오늘의 운세', flow: '관계' }[axis];
    var axisLines = [];

    var hasAny = function (nums) { return nums.some(function (k) { return !!byNum(cards, k); }); };
    var resOf = function (num) { var o = per.filter(function (x) { return x.c.num === num; })[0]; return o ? o.res : null; };
    function pickNums(nums) {
      return names(nums.filter(function (k) { return byNum(cards, k); }).map(function (k) { return byNum(cards, k); }));
    }
    function pushIf(out, cond, text) { if (cond) out.push(text); }
    /* 카드별 해당 축 문장 — v2 질문별 판단 대상 분리(연락·재회·새로운 연애·연애 중·속마음·금전·직장/일) */
    function cardReadLines(key, max) {
      var out = [];
      cards.forEach(function (c) {
        if (out.length >= (max || 3)) return;
        var r = readOf(c, key);
        var txt = (r && r.t) ? readText(r.t) : coreOf(c);
        if (txt) out.push(c.name + ' — ' + txt);
      });
      return out;
    }

    /* 연락 — 연락이 오는가보다 그 연락이 무엇인지(확인·보고·허락 요구·주변 경로·정보 확인)를 본다 */
    function contactLines() {
      var out = cardReadLines('contact', 3);
      pushIf(out, byNum(cards, 4) && hasAny([45, 26]), '고삐 + ' + pickNums([45, 26]) + ' — 통제가 강할수록 거짓말·숨김이 늘어 신뢰가 깨져요');
      pushIf(out, byNum(cards, 4) && byNum(cards, 15), '고삐 + 버선발 — 상대는 빠르게 다가오는데 나는 그 손을 놓지 못하고 있어요');
      pushIf(out, byNum(cards, 4) && byNum(cards, 13), '고삐 + 문전박대 — 조일수록 문이 더 닫혀요');
      pushIf(out, byNum(cards, 5) && hasAny([14, 45, 37]), '구설 + ' + pickNums([14, 45, 37]) + ' — 주변 말이 아니라 의도적 모함·이간일 수 있어요');
      pushIf(out, byNum(cards, 14) && hasAny([17, 35, 47]), '밀정 + ' + pickNums([17, 35, 47]) + ' — 서툰 호감 표현일 수 있으니 다음 약속을 스스로 잡는지로 가려요');
      pushIf(out, byNum(cards, 32) && hasAny([20, 34, 41]), '아지랑이 + ' + pickNums([20, 34, 41]) + ' — 흔적이 아니라 상대의 실제 연락·행동이 있었는지가 기준이에요');
      pushIf(out, byNum(cards, 9) && hasAny([20, 34, 27]), '누에고치 + ' + pickNums([20, 34, 27]) + ' — 미련과 전할 말이 남아 있어요');
      pushIf(out, byNum(cards, 41) && !hasAny([27, 47, 15]), '참회 — 사과할 마음은 있어도 먼저 꺼내는 행동 카드가 없으면 실제 연락까지는 안 와요');
      pushIf(out, byNum(cards, 5) && hasAny([27, 28]), '구설 + ' + pickNums([27, 28]) + ' — 직접 확인하고 말로 풀 여지가 있어요');
      if (!out.length) out.push('연락 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 7);
    }
    /* 재회 — 상대의 실제 행동·조건과 질문자 기대를 갈라 본다 */
    function reunionLines() {
      var out = cardReadLines('reunion', 3);
      pushIf(out, byNum(cards, 41) && !hasAny([27, 47, 15, 28, 39]), '참회만 있고 신문고·버선발·실타래·족두리처럼 행동을 옮기는 카드가 없으면 미안한 마음만 있고 실제 사과·복귀 행동은 없어요');
      pushIf(out, byNum(cards, 33) && hasAny([4, 7]), '연리지 + ' + pickNums([4, 7]) + ' — 연결이 깊은 만큼 집착·애증인지 갈라 봐요');
      pushIf(out, byNum(cards, 33) && hasAny([35, 49, 39]), '연리지 + ' + pickNums([35, 49, 39]) + ' — 건강한 결합과 재회 실행으로 이어지는 쪽이에요');
      pushIf(out, byNum(cards, 11) && hasAny([15, 27, 47, 41]), '망부석 + ' + pickNums([15, 27, 47, 41]) + ' — 과거 기억에 묶인 게 아니라 실제 움직임이 붙을 여지가 있어요');
      pushIf(out, byNum(cards, 11) && hasAny([13, 37, 50]), '망부석 + ' + pickNums([13, 37, 50]) + ' — 과거에 묶인 게 아니라 이미 문이 닫힌 거예요');
      pushIf(out, byNum(cards, 32) && hasAny([20, 34, 41]), '아지랑이 + ' + pickNums([20, 34, 41]) + ' — 실제 여지가 있는지 상대의 실제 행동으로 확인해요');
      pushIf(out, byNum(cards, 32) && byNum(cards, 1), '아지랑이 + 옥새 — 공식 확인이 오는 쪽이에요');
      if (!out.length) out.push('재회 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 7);
    }
    /* 속마음 — 상대의 감정·속내·계산, 주체에 따라 달라지는 자리를 짚는다 */
    function mindLines() {
      var out = cardReadLines('mind', 3);
      pushIf(out, byNum(cards, 4), '고삐 — 속마음 질문이면 상대가 나를 손안에 두려는 욕구인지, 내가 잃을까 봐 붙드는 불안인지 주체부터 가려요');
      pushIf(out, hasAny([14, 45]), '밀정·탈 — 호감이 아예 없는 건 아닐 수 있어 의도성과 진심을 가려 봐요, 말과 행동이 따로 노는지 봐요');
      pushIf(out, byNum(cards, 32), '아지랑이 — 상대 속마음이 아니라 혼자 넘겨짚은 것일 수 있어요, 상대의 실제 발언·행동이 그런지 봐요');
      pushIf(out, byNum(cards, 41), '참회 — 후회가 있어도 재회 의사와 행동은 별개예요');
      if (!out.length) out.push('속마음 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }
    /* 새로운 연애 — 새 인연 유입과 호감 신호 오독 지점을 본다 */
    function newLoveLines() {
      var out = cardReadLines('newlove', 3);
      pushIf(out, byNum(cards, 43) && hasAny([42, 12, 14, 2]), '첫날밤 + ' + pickNums([42, 12, 14, 2]) + ' — 끌림만 앞서고 책임·상호성이 약해 몸 목적 쪽으로 흐르기 쉬워요');
      pushIf(out, byNum(cards, 43) && hasAny([39, 49, 33]), '첫날밤 + ' + pickNums([39, 49, 33]) + ' — 끌림이 공식 관계·생활 결합으로 이어지는 쪽이에요');
      pushIf(out, byNum(cards, 32), '아지랑이 — 친절·업무적 호의·예의·농담을 호감으로 바꿔 읽는 지점을 조심해요, 다음 약속·개인적 관심·자기 개방이 실제 신호예요');
      pushIf(out, byNum(cards, 23), '삼거리 — 한 명을 못 고르고 양쪽을 재면 미루는 동안 양쪽 다 상해요');
      pushIf(out, hasAny([49, 39, 33]), pickNums([49, 39, 33]) + ' — 새 만남 초반엔 과한 무게예요, 생활 결합·공식 지위·깊은 끈이 아니라 빠르게 붙으려 한다는 결로 읽어요');
      pushIf(out, byNum(cards, 41), '참회 — 새 사람에게 뉘우침은 전제가 없어요, 과거를 돌아본 뒤 조심스럽게 시작하는 조건으로만 읽어요');
      pushIf(out, byNum(cards, 29), '심마니 — 눈앞의 호감보다 오래 찾던 기준에 맞는 사람인지 천천히 확인해요');
      if (!out.length) out.push('새 인연 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }
    /* 연애 중 — 지금 연인과의 관계·갈등·안정 */
    function coupleLines() {
      var out = cardReadLines('couple', 3);
      pushIf(out, byNum(cards, 33) && hasAny([4, 7]), '연리지 + ' + pickNums([4, 7]) + ' — 정이 깊은 만큼 집착·애증으로 번지는 악연이에요');
      pushIf(out, byNum(cards, 36) && byNum(cards, 2), '은괴 + 가뭄 — 생활 조건만 남고 애정 표현은 메마른 사이예요');
      pushIf(out, byNum(cards, 38) && byNum(cards, 6), '장원 + 깨진 거울 — 밖에선 인정받는 사이지만 안에선 한쪽이 위축돼 있어요');
      pushIf(out, byNum(cards, 4) && byNum(cards, 16), '고삐 + 보쌈 — 통제와 강압이 겹쳐 위험한 구조예요');
      pushIf(out, byNum(cards, 4) && hasAny([45, 26]), '고삐 + ' + pickNums([45, 26]) + ' — 통제가 강할수록 숨김·거짓말이 늘어 신뢰가 깨져요');
      pushIf(out, byNum(cards, 4) && hasAny([2, 12]), '고삐 + ' + pickNums([2, 12]) + ' — 통제와 착취가 겹친 구조예요');
      pushIf(out, byNum(cards, 4) && byNum(cards, 15), '고삐 + 버선발 — 상대는 빠르게 다가오는데 나는 그 손을 놓지 못하고 있어요');
      pushIf(out, byNum(cards, 4) && byNum(cards, 13), '고삐 + 문전박대 — 조일수록 문이 더 닫혀요');
      pushIf(out, byNum(cards, 30), '씨름 — 자존심·주도권 밀당이 반복되는지 봐요, 대등한 싸움이지 통제(고삐)·강압(보쌈)과는 달라요');
      pushIf(out, byNum(cards, 21) && hasAny([42, 10]), '사랑방 + ' + pickNums([42, 10]) + ' — 관심이 다른 사람에게 옮겨간 자리일 수 있어요');
      pushIf(out, byNum(cards, 35) && byNum(cards, 12), '온돌 + 머슴 — 한쪽만 챙기는 온돌이 되어 돌봄이 쏠려요');
      pushIf(out, byNum(cards, 28) && byNum(cards, 19), '실타래 + 부싯돌 — 말투가 다시 부딪치면 풀림이 더뎌져요');
      pushIf(out, byNum(cards, 9), '누에고치 — 한쪽이 혼자 정리하는 거리 두기 시기라 재촉하면 더 닫혀요');
      pushIf(out, byNum(cards, 49), '합가 — 생활 결합이지 행복 보장은 아니에요, 돈·역할·시간 기대를 맞춰 봐요');
      pushIf(out, byNum(cards, 39), '족두리 — 공식 지위·소개가 이뤄지는지와 그 안의 온기를 갈라 봐요');
      if (!out.length) out.push('연애 중에 붙는 자리가 뚜렷하지 않아요');
      return out.slice(0, 7);
    }
    /* 금전 — 돈·수입·지출만 본다. 커리어·업무 이야기는 직장/일 축에서 본다 */
    function moneyLines() {
      var out = cardReadLines('money', 3);
      pushIf(out, byNum(cards, 23), '삼거리 — 이 돈을 어디에 넣을지 못 정해 묶여 있어요, 하나 골라야 성과가 모여요');
      pushIf(out, byNum(cards, 43), '첫날밤 — 새 거래·새 파트너와 빠르게 계약을 트고 지출이 앞서요, 분위기 타고 도장 찍지 말고 조건을 확인해요');
      pushIf(out, byNum(cards, 32), '아지랑이 — 겉만 번지르르한 제안이나 수익 보장 사기는 아닌지 봐요');
      pushIf(out, byNum(cards, 8) && byNum(cards, 2), '노다지 + 가뭄 — 수확은 크지만 오래 갈 기반이 메말라요');
      pushIf(out, byNum(cards, 14), '밀정 — 내 돈·투자처·소득 사정만 캐고 빠지는 건 아닌지, 조건을 다 보여 주지 마세요');
      if (!out.length) out.push('금전 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }

    /* 직장/일 — 현재 일과 이직·합격·업무를 가른다. 자금·지출 이야기는 금전 축에서 본다 */
    function workLines() {
      var out = cardReadLines('work', 3);
      pushIf(out, byNum(cards, 27), '신문고 — 요구·민원·조건은 말로 꺼내야 움직여요');
      pushIf(out, byNum(cards, 47), '투호 — 노린 자리·지원처에 정확히 던지는 실행이에요, 질문자가 주체일 때만 열려요');
      pushIf(out, hasAny([4, 16, 44]) && cards.length >= 2, pickNums([4, 16, 44]) + ' — 권한·승진·보고 체계 압박과 정면 충돌이 겹치면 퇴사 싸움까지 갈 수 있어요');
      pushIf(out, byNum(cards, 23) && byNum(cards, 12), '삼거리 + 머슴 — 이직 전에 먼저 몫을 요구하는 말을 꺼내 봐요, 그래도 그대로면 그때 옮겨요');
      if (!out.length) out.push('직장·일 쪽을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }

    /* 오늘의 운세 — 카드별 오늘의 운세 문장을 그대로 축 판독으로 보여 준다 */
    function todayLines() {
      var out = [];
      cards.forEach(function (c) {
        if (out.length >= 3) return;
        var t = trialOf(c, 'today');
        var txt = (t && t.say) ? plain(t.say) : coreOf(c);
        if (txt) out.push(c.name + ' — ' + txt);
      });
      if (!out.length) out.push('오늘 하루 챙길 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }

    /* 2027 운 — 카드별 2027년 한 해 문장을 그대로 축 판독으로 보여 준다 */
    function year2027Lines() {
      var out = [];
      cards.forEach(function (c) {
        if (out.length >= 3) return;
        var t = trialOf(c, 'year2027');
        var txt = (t && t.say) ? plain(t.say) : coreOf(c);
        if (txt) out.push(c.name + ' — ' + txt);
      });
      if (!out.length) out.push('2027년을 짚는 자리가 뚜렷하지 않아요');
      return out.slice(0, 6);
    }

    if (axis === 'contact') axisLines = contactLines();
    else if (axis === 'reunion') axisLines = reunionLines();
    else if (axis === 'mind') axisLines = mindLines();
    else if (axis === 'newlove') axisLines = newLoveLines();
    else if (axis === 'couple') axisLines = coupleLines();
    else if (axis === 'work') axisLines = workLines();
    else if (axis === 'money') axisLines = moneyLines();
    else if (axis === 'year2027') axisLines = year2027Lines();
    else if (axis === 'today') axisLines = todayLines();
    else axisLines = contactLines().concat(reunionLines()).slice(0, 4);

    /* ---------- 조합 (구조적 판독 규칙 v2 §8 카드 관계) ---------- */
    var combos = [];
    if (byNum(cards, 27)) combos.push('신문고 — 질문자가 먼저 말을 꺼내는 행동형이에요, 불편한 걸 말로 꺼낼 때만 움직임이 생겨요');
    if (byNum(cards, 47)) combos.push('투호 — 질문자가 목표를 정해 먼저 던지는 행동형이에요, 내가 먼저 던질 때만 열려요');
    var COMBO_RULES = [
      { a: [4], b: [33, 7], t: '고삐 + 연리지·낙인 — 끊기 힘든 집착·애증의 악연이에요' },
      { a: [4], b: [16], t: '고삐 + 보쌈 — 통제와 강압이 겹쳐 위험한 구조예요' },
      { a: [4], b: [15], t: '고삐 + 버선발 — 상대는 빠르게 다가오는데 나는 그 손을 놓지 못하고 있어요' },
      { a: [4], b: [13], t: '고삐 + 문전박대 — 조일수록 문이 더 닫혀요' },
      { a: [4], b: [45, 26], t: '고삐 + 탈·시치미 — 당하는 쪽의 거짓말·숨김으로 굳어 신뢰가 깨져요' },
      { a: [4], b: [2, 12], t: '고삐 + 가뭄·머슴 — 통제와 착취가 겹친 구조예요' },
      { a: [30], b: [4], t: '씨름 + 고삐 — 대등한 자존심 싸움과 위아래가 기울어진 통제는 다르니 분리해서 읽어요' },
      { a: [8], b: [2], t: '노다지 + 가뭄 — 수확은 크지만 오래 갈 기반이 메말라요' },
      { a: [33], b: [35, 49, 39], t: '연리지 + 온돌·합가·족두리 — 건강한 결합과 재회 실행으로 이어지는 쪽이에요' },
      { a: [33], b: [4, 7], t: '연리지 + 고삐·낙인 — 정이 깊은 만큼 집착·애증으로 번지는 악연일 수 있어요' },
      { a: [14], b: [5, 45, 37], t: '밀정 + 구설·탈·자객 — 주변 모함이나 의도적 이용·이간일 수 있어요' },
      { a: [14], b: [17, 35, 47], t: '밀정 + 봉선화·온돌·투호 — 서툰 호감 표현일 수 있어요, 다음 약속을 스스로 잡는지로 가려요' },
      { a: [14], b: [32], t: '밀정 + 아지랑이 — 흔적을 호감으로 키워 읽는 건 아닌지 실제 행동으로 확인해요' },
      { a: [9], b: [20, 34, 27], t: '누에고치 + 불씨·연서·신문고 — 미련과 전할 말이 남아 있어요' },
      { a: [9], b: [50, 37, 13], t: '누에고치 + 사약·자객·문전박대 — 숙성이 아니라 종결·이탈일 수 있어요' },
      { a: [20], b: [32], t: '불씨 + 아지랑이 — 없는 불을 있다고 보는 착각일 수 있어요' },
      { a: [20], b: [50], t: '불씨 + 사약 — 감정이 남아도 현실은 끝난 거예요' },
      { a: [20], b: [27, 47, 15], t: '불씨 + 신문고·투호·버선발 — 재점화를 행동으로 옮기는 쪽이에요' },
      { a: [32], b: [15, 27, 47, 34], t: '아지랑이 + 행동 카드 — 상대의 실제 행동이 확인되면 해석이 달라져요' },
      { a: [32], b: [1], t: '아지랑이 + 옥새 — 공식 확인이 오는 쪽이에요' },
      { a: [10], b: [21, 42, 43], t: '눈엣가시 + 사랑방·첩·첫날밤 — 관심이 실제로 옮겨간 자리일 수 있어요' },
      { a: [10], b: [6], t: '눈엣가시 + 깨진 거울 — 비교와 열등감이 질투를 키운 거예요' },
      { a: [21], b: [42], t: '사랑방 + 첩 — 관심이 다른 사람에게 옮겨간 자리일 수 있어요' },
      { a: [21], b: [2, 9], t: '사랑방 + 가뭄·누에고치 — 바깥이 아니라 번아웃·정리 중일 수 있어요' },
      { a: [43], b: [42, 12, 14, 2], t: '첫날밤 + 첩·머슴·밀정·가뭄 — 끌림만 앞서고 책임·상호성이 약한 쪽이에요' },
      { a: [43], b: [39, 49, 33], t: '첫날밤 + 족두리·합가·연리지 — 끌림이 공식 관계·생활 결합으로 이어지는 쪽이에요' },
      { a: [18], b: [41, 28, 1], t: '부러진 비녀 + 참회·실타래·옥새 — 봉합과 재확정의 여지가 있어요' },
      { a: [18], b: [50, 37], t: '부러진 비녀 + 사약·자객 — 최종 종결·이탈이에요' },
      { a: [11], b: [15, 27, 47, 41], t: '망부석 + 행동 카드 — 과거에 묶인 게 아니라 실제 움직임이 붙을 여지가 있어요' },
      { a: [11], b: [13, 37, 50], t: '망부석 + 문전박대·자객·사약 — 과거에 묶인 게 아니라 이미 문이 닫힌 거예요' },
      { a: [41], b: [27, 15, 28, 39], t: '참회 + 신문고·버선발·실타래·족두리 — 말이 아니라 실제 사과·복귀 행동이 붙는지 봐요' },
      { a: [41], b: [26, 9], t: '참회 + 시치미·누에고치 — 말뿐이거나 잠수로 끝날 수 있어요' },
      { a: [42], b: [39, 1, 49], t: '첩 + 족두리·옥새·합가 — 비공식 자리와 정식 자리가 부딪히는지 봐요' },
      { a: [38], b: [6], t: '장원 + 깨진 거울 — 밖에선 인정받는 사이지만 안에선 한쪽이 위축돼 있어요' },
      { a: [36], b: [2], t: '은괴 + 가뭄 — 생활 조건만 남고 애정 표현은 메마른 사이예요' },
      { a: [16], b: [13], t: '보쌈 + 문전박대 — 밀어붙일수록 상대가 문을 닫아요' },
      { a: [5], b: [27, 28], t: '구설 + 신문고·실타래 — 직접 확인하고 말로 풀 여지가 있어요' },
      { a: [5], b: [14, 45, 37], t: '구설 + 밀정·탈·자객 — 주변 모함이 아니라 상대 본인이 의도를 가지고 이간한 것일 수 있어요' },
      { a: [7], b: [41, 28, 35], t: '낙인 + 참회·실타래·온돌 — 봉합 쪽으로 갈 수 있어요' },
      { a: [19], b: [44, 50], t: '부싯돌 + 칼부림·사약 — 단순 말다툼이 아니라 파국·종결일 수 있어요' },
      { a: [19], b: [35, 28], t: '부싯돌 + 온돌·실타래 — 다툼 뒤 오해가 풀리는 쪽이에요' },
      { a: [24], b: [2, 9], t: '상사화 + 가뭄·누에고치 — 타이밍이 아니라 마음이 식었거나 닫힌 자리일 수 있어요' },
      { a: [24], b: [13, 50], t: '상사화 + 문전박대·사약 — 시기가 아니라 끝난 거예요' },
      { a: [37], b: [9, 3], t: '자객 + 누에고치·가위눌림 — 잠적인지 회피형 이탈인지 갈라 봐요' },
      { a: [37], b: [1, 41, 15], t: '자객 + 옥새·참회·버선발 — 재개 여지가 붙는지 봐요' },
      { a: [45], b: [14, 26, 50], t: '탈 + 밀정·시치미·사약 — 이용·발뺌·종결로 번져요' },
      { a: [45], b: [3, 9], t: '탈 + 가위눌림·누에고치 — 서툰 방어일 수도 있어요' },
      { a: [48], b: [35, 33, 28], t: '풍악 + 온돌·연리지·실타래 — 즐거움이 깊은 친밀감으로 이어져요' },
      { a: [48], b: [2, 44], t: '풍악 + 가뭄·칼부림 — 들뜬 분위기 뒤에 감정 고갈·충돌이 있어요' },
      { a: [22], b: [36, 49], t: '사주단자 + 은괴·합가 — 조건이 실제로 맞아 결합으로 가요' },
      { a: [22], b: [32, 2], t: '사주단자 + 아지랑이·가뭄 — 조건은 안 맞는데 감정만 앞서거나 온기가 없어요' },
      { a: [35], b: [2, 3], t: '온돌 + 가뭄·가위눌림 — 아직 지치고 얼어 회복이 더뎌요' },
      { a: [35], b: [12], t: '온돌 + 머슴 — 한쪽만 챙기는 온돌이 되어 돌봄이 쏠려요' },
      { a: [27], b: [3], t: '신문고 + 가위눌림 — 말을 꺼내고 싶은데 겁이 눌러 못 해요' },
      { a: [27], b: [13], t: '신문고 + 문전박대 — 말을 걸어도 거절이 와요' },
      { a: [47], b: [13, 2], t: '투호 + 문전박대·가뭄 — 던져도 상대가 받을 준비가 안 돼 있어요' },
      { a: [13], b: [1, 41], t: '문전박대 + 옥새·참회 — 사면·뉘우침으로 다시 열릴 여지가 있어요' },
      { a: [17], b: [32, 2], t: '봉선화 + 아지랑이·가뭄 — 혼자 부풀린 설렘일 수 있어요' },
      { a: [17], b: [35, 33, 43], t: '봉선화 + 온돌·연리지·첫날밤 — 호감이 실제로 깊어지고 있어요' },
      { a: [29], b: [2, 32], t: '심마니 + 가뭄·아지랑이 — 찾다 지치거나 헛된 기대에 머물러요' },
      { a: [29], b: [17, 15], t: '심마니 + 봉선화·버선발 — 빠른 설렘이 먼저 올 수 있어요' },
      { a: [34], b: [27, 41, 28], t: '연서 + 신문고·참회·실타래 — 전달 후 풀리는 쪽이에요' },
      { a: [34], b: [50, 13], t: '연서 + 사약·문전박대 — 전해도 거절·종결일 수 있어요' },
      { a: [31], b: [17, 35, 47], t: '씨앗 + 봉선화·온돌·투호 — 가능성이 실제 호감으로 자라요' },
      { a: [31], b: [2, 9, 50], t: '씨앗 + 가뭄·누에고치·사약 — 시들거나 끝날 수 있어요' },
      { a: [23], b: [1, 39, 43], t: '삼거리 + 옥새·족두리·첫날밤 — 이미 한쪽으로 결론이 났어요' },
      { a: [23], b: [30, 24], t: '삼거리 + 씨름·상사화 — 결정이 더 늦어지고 양쪽이 지쳐요' },
      { a: [49], b: [2, 19, 4], t: '합가 + 가뭄·부싯돌·고삐 — 생활 습관·현실 갈등이 바로 드러날 수 있어요' },
      { a: [49], b: [35, 33, 36], t: '합가 + 온돌·연리지·은괴 — 안정과 정, 기반이 받쳐 줘요' },
      { a: [16], b: [15, 35, 27], t: '보쌈 + 버선발·온돌·신문고 — 시간이 안 겹쳤던 것일 수 있어요' },
      { a: [44], b: [50, 18, 37], t: '칼부림 + 사약·부러진 비녀·자객 — 완전 종결로 갈 수 있어요' },
      { a: [44], b: [28, 35, 41], t: '칼부림 + 실타래·온돌·참회 — 진정된 뒤 풀릴 여지가 있어요' },
      { a: [1], b: [2, 6], t: '옥새 + 가뭄·깨진 거울 — 도장은 찍혔는데 속은 빈 껍데기일 수 있어요' },
      { a: [1], b: [13, 37, 18], t: '옥새 + 문전박대·자객·부러진 비녀 — 공식은 되는데 관계는 깨져 있어요' },
      { a: [1], b: [39], t: '옥새 + 족두리 — 공식 지위 확정이에요' },
      { a: [39], b: [42, 2], t: '족두리 + 첩·가뭄 — 명분만 있고 온기가 없거나 비공식 자리와 부딪혀요' },
      { a: [40], b: [17, 46, 35], t: '중매 + 봉선화·통성명·온돌 — 소개 뒤 실제 발전으로 이어져요' },
      { a: [40], b: [13, 2], t: '중매 + 문전박대·가뭄 — 자리만 스치고 무산돼요' },
      { a: [46], b: [17, 35, 47], t: '통성명 + 봉선화·온돌·투호 — 인사 뒤 실제 관계로 발전해요' },
      { a: [46], b: [13, 50], t: '통성명 + 문전박대·사약 — 인사 이후가 막혀요' },
      { a: [3], b: [13, 37], t: '가위눌림 + 문전박대·자객 — 내 공포가 아니라 상대가 문을 닫은 자리일 수 있어요' },
      { a: [3], b: [15, 35], t: '가위눌림 + 버선발·온돌 — 상대도 기다리는 쪽이에요' },
      { a: [6], b: [13, 37], t: '깨진 거울 + 문전박대·자객 — 자격지심이 아니라 상대가 실제로 선을 그었어요' },
      { a: [6], b: [35, 17, 15], t: '깨진 거울 + 온돌·봉선화·버선발 — 상대는 호감을 보이고 있어요' },
      { a: [7], b: [18, 50], t: '낙인 + 부러진 비녀·사약 — 명분 자체가 끊겼어요' },
      { a: [15], b: [43], t: '버선발 + 첫날밤 — 설렘과 친밀감이 빠르게 앞설 수 있어요' },
      { a: [15], b: [8], t: '버선발 + 노다지 — 반가운 접촉·기회예요' },
      { a: [15], b: [50, 13], t: '버선발 + 사약·문전박대 — 빠른 연락 뒤 종결·거절일 수 있어요' },
      { a: [27], b: [15, 35, 28], t: '신문고 + 버선발·온돌·실타래 — 상대도 받을 준비가 돼 있어요' },
      { a: [47], b: [17, 35, 15, 1], t: '투호 + 봉선화·온돌·버선발·옥새 — 상대가 받을 준비가 돼 있어요' },
      { a: [26], b: [3, 2], t: '시치미 + 가위눌림·가뭄 — 지쳐 기억을 놓치거나 말을 못 꺼낸 것일 수 있어요' },
      { a: [26], b: [45], t: '시치미 + 탈 — 가식과 발뺌이 겹쳐 있어요' },
      { a: [13], b: [18, 50, 37], t: '문전박대 + 부러진 비녀·사약·자객 — 최종적으로 끝난 거예요' },
      { a: [9], b: [41, 34, 27], t: '누에고치 + 참회·연서·신문고 — 미련과 전할 말이 남아 있어요' },
      { a: [50], b: [1], t: '사약 + 옥새 — 옥새가 우선해 사약이 무효화돼요' }
    ];
    COMBO_RULES.forEach(function (r) {
      if (hasAny(r.a) && hasAny(r.b)) combos.push(r.t);
    });
    var seenC = {};
    combos = combos.filter(function (t) { if (seenC[t]) return false; seenC[t] = 1; return true; });
    /* 금전·직장/일 리딩에는 연애·관계 전용 조합 문장을 싣지 않는다 */
    if (bizAxis) combos = combos.filter(function (t) { return !BIZ_BAN.test(t); });
    /* 사약이 옥새 없이 배열을 닫았으면, 무효화된 YES의 좋은 조합은 빼고 사약·종결 쪽만 남긴다.
       사약 + 풍악은 "그만큼 안 좋은 자리니 미련을 접고 새 즐거움·새 판을 찾으라"로 조언한다 */
    if (yak) {
      combos = combos.filter(function (t) { return /사약|옥새|무효|종결|답|접|끊|파국|이탈|거절|손실|실패/.test(t); });
      combos.unshift(bizAxis
        ? (byNum(cards, 48) ? '사약 + 풍악 — 웃거나 즐겁게 넘겨도 안 되는 상황이에요, 손 뗄 건 정리하고 새 기회로 눈을 돌리세요' : '사약이 배열을 닫았어요 — 무효화된 YES 카드의 좋은 기색·조언은 붙이지 않아요')
        : (byNum(cards, 48) ? '사약 + 풍악 — 웃거나 즐겁게 넘겨도 안 되는 상황이에요, 미련은 접고 새로운 즐거움·새 판을 찾으세요' : '사약이 배열을 닫았어요 — 무효화된 YES 카드의 좋은 기색·조언은 붙이지 않아요'));
    }

    /* ---------- 속도 (속도 표현만 — 개월 수·날짜 단정 없음, 규칙 v2 §4-2) ---------- */
    var fast = cards.filter(function (c) { return has(FAST, c.num); });
    var slow = cards.filter(function (c) { return has(SLOW, c.num); });
    var mid = cards.filter(function (c) { return has(MID, c.num); });
    var speed = '';
    if (fast.length && (final === 'YES' || fast.length > slow.length)) speed = bizAxis
      ? '빠르게 움직이는 쪽이에요 — ' + names(fast) + ' 쪽이라 결과가 이르게 드러나지만, 오래 이어지는지는 따로 봐요 날짜로 단정하지 않아요'
      : '빠르게 움직이는 쪽이에요 — ' + names(fast) + ' 쪽이라 반응이 이르게 드러나지만 진정성·지속은 따로 봐요 날짜로 단정하지 않아요';
    else if (slow.length > mid.length) speed = bizAxis
      ? '천천히 숙성되는 쪽이에요 — ' + names(slow) + ' 쪽이라 서두르면 더 굳어요'
      : '천천히 숙성되는 쪽이에요 — ' + names(slow) + ' 쪽이라 재촉하면 더 닫히거나 굳어요';
    else speed = '조율이 필요한 시기예요 — ' + names(mid.slice(0, 5)) + ' 쪽이라 ' + (bizAxis ? '조건과 움직임이 쪽을 바꿔요' : '대화와 행동이 쪽을 바꿔요');

    /* ---------- 주의 ---------- */
    var cautions = [];
    var act = cards.filter(function (c) { return has(ACT, c.num); });
    if (act.length) cautions.push(bizAxis
      ? names(act) + ' — 행동형 YES예요, 질문자가 직접 움직이는 일일 때만 YES이고 밖에서 먼저 들어오는 걸 묻는 질문에서는 자동 YES로 읽지 않아요'
      : names(act) + ' — 행동형 YES예요, 질문자가 행동 주체일 때만 YES이고 "상대가 먼저 연락할까"처럼 상대의 자발적 행동을 묻는 질문에서는 자동 YES로 읽지 않아요');
    var q = cards.filter(function (c) { return bizAxis ? !!BIZ_QUALITY[c.num] : !!QUALITY[c.num]; });
    if (q.length) cautions.push('YES의 질 구분 — ' + q.map(function (c) { return bizAxis ? BIZ_QUALITY[c.num] : QUALITY[c.num]; }).join(' / '));
    if (!bizAxis) {
      var qn = cards.filter(function (c) { return QUALITY_NO[c.num]; });
      if (qn.length) cautions.push('NO의 감정 잔존 — ' + qn.map(function (c) { return QUALITY_NO[c.num]; }).join(' / '));
    }
    if (mortal.length) cautions.push('치명타·단절 — ' + names(mortal) + ', 일반 장애와 등급이 달라요');
    var subj = cards.filter(function (c) { return has(SUBJECT, c.num); });
    if (subj.length) cautions.push(bizAxis
      ? '주어 기준 — ' + names(subj) + ' 쪽은 거래처·윗선 쪽으로 볼지, 내 상태·행동으로 볼지 주어를 먼저 맞춰요'
      : '주어 기준 — ' + names(subj) + ' 쪽은 속마음 배열이면 상대, 내 상태·행동 배열이면 나로 주어를 맞춰 읽어요');
    var relOnly = cards.filter(function (c) { return has(REL_ONLY, c.num); });
    if (bizAxis && relOnly.length) cautions.push('관계 전용 카드 보조 결 — ' + names(relOnly) + ' 쪽은 돈·직장에서 판정 카드가 아니라 자리·속도·연결의 보조 결로만 읽어요, 금액·시기·자리 판정은 옆 카드와 문서 조건이 해요');
    var stuck = cards.filter(function (c) { return has(STUCK, c.num); });
    if (stuck.length >= 3) cautions.push('못 움직임 ' + stuck.length + '장 겹침 — ' + names(stuck) + ', 앞 두 장은 왜 못 움직이는지 심리만 설명하고 세 번째부터는 결론 카드로 읽어요, 심리만 쌓으면 이야기가 멈춰요');
    else if (stuck.length === 2) cautions.push('못 움직임 2장 — ' + names(stuck) + ', 가위눌림은 두려움·깨진 거울은 자격지심·씨름은 자존심·구설은 남 눈치·누에고치는 동굴 방어·망부석은 과거 고착·상사화는 타이밍 어긋남으로 갈라 읽어요');
    var hide = cards.filter(function (c) { return has(HIDE, c.num); });
    if (hide.length >= 2) cautions.push('숨김 ' + hide.length + '장 겹침 — ' + names(hide) + ', 탈은 처음부터 연기·시치미는 사후 발뺌·밀정은 캐내려는 접근·연서는 못 꺼낸 진심으로 방향을 갈라 읽어요');
    var third = cards.filter(function (c) { return has(THIRD, c.num); });
    if (third.length >= 2 && axis !== 'mind' && axis !== 'couple') cautions.push('제3자 ' + third.length + '장 겹침 — ' + names(third) + ', 사랑방은 관심 이동·첩은 세컨드 지위·눈엣가시는 질투·구설은 주변 말이에요, 제3자가 없는 질문이면 억지로 삼각으로 읽지 않아요');
    var grow = cards.filter(function (c) { return has(GROW, c.num); });
    if (grow.length >= 2) cautions.push('성장 조건부 ' + grow.length + '장 겹침 — ' + names(grow) + ', 씨앗은 미래(키우면 자람)·불씨는 과거(꺼져가는 잔여)·누에고치는 현재(닫고 정리 중)로 시간 방향을 갈라 읽어요');
    var official = cards.filter(function (c) { return has(OFFICIAL, c.num); });
    if (bizAxis && official.length >= 2) cautions.push('공식 ' + official.length + '장 겹침 — ' + names(official) + ', 옥새는 결과 확정·족두리는 지위·합가는 결합이에요, 공식만 쌓이면 금액과 시기는 문서 조건으로 따로 정해요');
    if (axis === 'money') { var mout = cards.filter(function (c) { return has(MONEY_OUT, c.num); });
      if (mout.length) cautions.push('돈 나감·못 받음 축 — ' + names(mout) + ', 가뭄은 수입 마름·머슴은 몫 착취·시치미는 정산 발뺌이에요, 들어옴 판정과 갈라 읽어요'); }
    var state = cards.filter(function (c) { return has(STATE, c.num); });
    if (state.length && cards.length <= 2) cautions.push(bizAxis
      ? '카드 1장은 상태·방향까지만 말해요 — ' + names(state) + ' 하나로 실제 결정(계약·지원·투자·이직·결제)을 단정하지 말고, 확인 가능한 조건과 사실로 가려요'
      : '카드 1장은 상태·심리·방향까지만 말해요 — ' + names(state) + ' 하나로 실제 행동(연락·방문·고백·이직·계약·재회)을 단정하지 말고, 확인 가능한 사실과 행동 카드(신문고·투호·버선발·통성명·족두리)로 가려요');
    if (hold) cautions.push('방향이 갈리는 카드는 양옆 카드의 쪽과 걸린 지점이 실제로 풀리는지로 정해요 — 단독으로 열림·닫힘을 정하지 않아요');
    if (axis === 'reunion') cautions.push('재회는 상대가 실제로 움직여야 성립해요 — 카드가 좋게 나와도 확정은 일러요');
    if (has(STRONG_NO, cards.length ? cards[0].num : -1) || cards.some(function (c) { return has(STRONG_NO, c.num); })) cautions.push('강한 NO(사약·문전박대·자객·부러진 비녀·칼부림)도 차단·잠적·소송이 실제 있었다는 확인 사실이 있을 때만 그 행동으로 특정해요');
    cautions.push(bizAxis
      ? 'YES/NO 판정은 질문한 현실 사건·결과의 방향이에요 — 조건·금액·계약처럼 확인 가능한 결과와 다른 축으로 읽어요'
      : 'YES/NO 판정은 질문한 현실 사건·결과의 방향이에요 — 관계의 질·감정의 크기·진심과는 다른 축이라 YES라고 상대가 진심인 것도, NO라고 감정이 아예 없는 것도 아니에요');
    cautions.push(bizAxis
      ? '화선 오라클은 보조덱 — 축별은 타로로 보고, 여기서는 일·돈의 쪽만 잡아요, 건강·가족·임신·이사·소송은 참고 신호로만 쓰고 최종 판단은 전문가·전문 기관 영역이에요'
      : '화선 오라클은 보조덱 — 축별은 타로로 보고, 여기서는 관계만 잡아요, 건강·가족·임신·이사·소송은 참고 신호로만 쓰고 최종 판단은 전문가·전문 기관 영역이에요');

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
      yaksa: yak,
      question: opts.question || ''
    };
  }

  /* 질문 주제 — 종합 · 연락운 · 재회 · 속마음 · 새로운 연애 · 연애 중 · 금전 · 직장/일 · 2027 운 · 오늘의 운세 */
  var SUBJECTS = [
    { k:'all', t:'종합' },
    { k:'contact', t:'연락운' },
    { k:'reunion', t:'재회' },
    { k:'mind', t:'속마음' },
    { k:'newlove', t:'새로운 연애' },
    { k:'couple', t:'연애 중' },
    { k:'money', t:'금전' },
    { k:'work', t:'직장/일' },
    { k:'year2027', t:'2027 운' },
    { k:'today', t:'오늘의 운세' }
  ];

  /* 예전 링크의 subject 값도 살린다 — love(연애/속마음)는 새로운 연애로 연다 */
  var SUBJ_ALIAS = {
    love:'newlove', 'new':'newlove', 'new-love':'newlove', dating:'newlove',
    inlove:'couple', ongoing:'couple', 'in-relationship':'couple', relationship:'couple',
    '2027':'year2027', y2027:'year2027', year2027:'year2027'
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
    /* 2027 운 — 2027·새해·내년·한 해를 묻는 질문은 다른 주제보다 무겁게 둔다
       ('수술 후 2027년 잘 보낼 수 있을까요?' 같은 새해 안부 질문이 직장/일·오늘의 운세로 빠지지 않게) */
    { k:'year2027', w:8, re:/2027|이천이십칠/ },
    { k:'year2027', w:6, re:/새해|신년|내년|총운|한 ?해/ },
    /* 오늘의 운세 — '오늘의 운세·운세'는 확실히, '오늘·하루'는 다른 주제 신호가 없을 때만 잡히게 낮춘다 */
    { k:'today', w:5, re:/오늘의 ?운세|오늘 ?운세|운세/ },
    { k:'today', w:3, re:/오늘|하루/ },
    /* 속마음 — 상대의 속내를 직접 물은 경우가 가장 먼저다 ('남친 속마음' → 연애 중이 아니라 속마음) */
    { k:'mind', w:5, re:/속마음|속내|어장|마음이 ?남|남았는지|뜸해|뜸해진/ },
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
    { k:'newlove', w:5, re:/소개팅|짝사랑/ },
    { k:'newlove', w:2, re:/썸/ },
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
      return /^(contact|reunion|mind|newlove|couple|money|work|year2027|today)$/.test(key) ? key : 'flow';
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
    '.hw-sec li{white-space:pre-line;position:relative;padding-left:9px;font-size:11.5px;line-height:1.72;color:rgba(233,226,211,.66);margin:0 0 3px}',
    '.hw-sec li::before{content:"";position:absolute;left:0;top:.68em;width:3px;height:3px;border-radius:50%;background:rgba(233,226,211,.34)}',
    '.hw-sec li b{color:rgba(233,226,211,.9);font-weight:400}',
    '.hw-sec.big li{font-size:12.6px;line-height:1.82;color:rgba(233,226,211,.8);margin:0 0 7px;padding-left:10px}',
    '.hw-sec.big li::before{top:.78em}',
    '.hw-sec.big li b{color:#efe8d8}',
    '.hw-consult-note{margin:2px 0 10px;padding-top:10px;border-top:1px solid rgba(233,226,211,.1);font-size:11px;line-height:1.65;color:rgba(233,226,211,.55);letter-spacing:.005em;word-break:keep-all}',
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
     '빛 — / 그림자 —' 표기는 일반 사용자가 읽기 어려워 걷어냈다. 말머리를 붙이면
     안내문처럼 보여서, 앞줄에 자연스럽게 이어지는 조언 문장 하나로 끝낸다. */
  function cardClose(c) {
    if (!c) return '';
    return plain(c.guide || '').trim();
  }

  /* 주제가 직장/일·금전일 때 연애 전용 어휘가 새지 않게 막는다 —
     ('직장·일' 리딩에 '풋풋하고 수줍은 설렘'이 붙는 식) 카드 핵심 대신 그 카드의 금전·직장/일 문장을 쓴다. */
  var LOVEWORDS = /설렘|호감|어장|연애|썸|연인|애정|고백|스킨십|재회|삼각|환승|이별|바람 ?피|관계로|인사|사귀|만남/;
  /* 금전·직장/일 리딩에 새어 나가면 안 되는 연애·관계 전용 어휘 (조언·기색·조합·카드 상세 필터 공용) */
  var BIZ_BAN = /상대|마음|관계|연인|연애|애인|고백|데이트|설렘|호감|끌림|열기|가까워지|사귀|이성|스킨십|재회|이별|썸|연락|만남|미련|인연|삼각|환승|바람 ?피|짝사랑|소개팅|소개 ?자리|첫인상|인사|사랑|감정|서운|상처|애정|외로움|설레|질투|집착|애증|굽히|굽혀|줄다리기|자존심|궁합|위로|다독|두근|웃음|두 사람|손잡|안부|건네|대화|답장|카톡|(?:^|[^질])문자 ?(?:보|로|를|만|라|해|가)|진심|눈치|호의|정서|친밀|온기|다정|행복|그리움|보고 ?싶|정(?:이|은|을) ?(?:깊|들|남|든|커|많|쌓|붙|생|있|없)/;
  function isBiz(sKey) { return sKey === 'work' || sKey === 'money'; }
  function bizLine(c, sKey) {
    var r = readOf(c, sKey) || readOf(c, 'money') || readOf(c, 'work');
    if (r && r.t) return readText(r.t);
    var core = coreOf(c);
    return LOVEWORDS.test(core) ? '' : core;
  }
  /* 일·돈 리딩에서 연애 쪽으로 읽히는 주의 문구는 일·돈 맥락으로 바꿔 쓴다 */
  var BIZ_QUALITY = {
    1: '옥새 — 도장이 찍힌 서류 기준으로 보고, 구두 약속은 한 번 더 확인해요',
    8: '노다지 — 큰돈이 들어올수록 주변이나 다음 제안에 흔들리지 않게, 지킬 기준을 먼저 정해 두세요',
    15: '버선발 — 서두를수록 문서로 남겨 두세요, 말로 한 약속은 남지 않아요',
    25: '솟대 — 빌기만 하지 말고, 내가 갖춘 조건부터 확인해요',
    33: '연리지 — 거래가 길어질수록 단가와 갱신 시점, 계약 조건을 새로 써 두세요',
    36: '은괴 — 안정 속에서도 더 넓힐 여지를 따로 봐 두세요',
    38: '장원 — 뽑힌 뒤에 맡을 일과 대우가 실행되는지 첫 달에 확인해요',
    39: '족두리 — 직함만 생기고 실무나 권한은 그대로인지, 맡을 일과 대우를 함께 확인해요',
    41: '참회 — 미안하다는 말만으로 넘기지 말고, 무엇을 언제까지 고칠지 기한을 적어 두세요',
    43: '첫날밤 — 빠르게 진행될수록 서명 주체와 책임 소재부터 적어 두세요',
    49: '합가 — 합병이나 공동 사업 뒤 수익 배분 비율과 출구 조건을 문서로 정해 둬요'
  };
  /* 종합 리딩용 주의 문구 — 관계 방향에 치우치지 않는 일반 문장 */
  var QUALITY_GEN = {
    1: '옥새 — 확정된 사실과 그 안의 만족은 따로 확인해요',
    8: '노다지 — 크게 들어온 순간일수록 오래 지킬 기준을 챙겨요',
    15: '버선발 — 빨리 지나가는 만큼 열기가 식은 뒤의 태도를 봐요',
    25: '솟대 — 빌기만 하지 말고, 내가 준비한 근거부터 봐요',
    33: '연리지 — 오래 이어진 관계일수록 지금 나를 편하게 하는지 가려 봐요',
    36: '은괴 — 현실이 안정될수록 마음의 만족은 따로 챙겨야 해요',
    38: '장원 — 뽑힌 뒤에 오는 기대와 질투를 나눠 보고 내 페이스를 지켜요',
    39: '족두리 — 자리가 정해질수록 만족은 따로 확인해요',
    41: '참회 — 사과를 받았어도 신뢰는 다시 쌓는 시간이 필요해요',
    43: '첫날밤 — 열기가 식은 뒤에도 같은 태도인지 시간을 두고 봐요',
    49: '합가 — 같이 쓰는 돈과 집안일 범위를 먼저 표로 정해 둬요'
  };
  /* 일·돈 리딩에서는 관계·감정이 섞인 지침이 그대로 나가지 않게 막고,
     축에 맞는 카드 문장에 현실 지침 한 줄을 붙인다 */
  var BIZBAD = BIZ_BAN;
  var MONEYW = /자금|매출|현금|목돈|대출|보증금|월급|수입|지출|투자|돈|재물|자산|성과급/;
  var CAREERW = /면접|합격|승진|이직|퇴사|직장|업무|동료|연봉|회사|야근|커리어|출근/;
  var BIZ_TIP = { money: '들어오고 나가는 돈부터 정리하고, 큰 지출은 미루세요',
                  work: '조건과 대우부터 확인하고, 말로 정해 두세요' };
  var BIZ_TIP_NO = { money: '지금은 빠져나가는 돈을 지켜야 하는 시기예요 — 뺏기지 않게 조심하세요',
                     work: '지금은 새 일을 벌이지 말고, 지금 맡은 일부터 지키세요' };
  var BIZ_TIP_MIX = { money: '작은 돈부터 어떻게 굴릴지 정해 두고, 나가는 돈은 막아 가며 지켜봐요',
                      work: '한쪽으로 결론 내리기 전에, 지금 자리에서 지킬 것과 바꿀 것부터 정리해요' };
  function closeGuide(c, sKey, dir) {
    if (!isBiz(sKey)) return plain(c.guide || '').trim();
    /* 카드마다 주제·방향에 맞는 금전·직장 조언(bizGuide)이 있으면 그대로 쓴다 */
    var bg = c.bizGuide && c.bizGuide[sKey];
    if (bg) {
      var t = dir === 'no' ? bg.no : (dir === 'yes' ? (bg.yes || bg.hold) : (bg.hold || bg.yes || bg.no));
      if (t) return plain(t);
    }
    return dir === 'no' ? BIZ_TIP_NO[sKey] : (dir === 'hold' ? BIZ_TIP_MIX[sKey] : BIZ_TIP[sKey]);
  }

  /* 체험판 내담자용 직접 리딩 문장 — 카드×주제의 'say', 방향별 조언 'yes/no/hold' */
  function universalOf(c, sKey) {
    if (!c || !c.universal) return '';
    var map = { contact:'love', reunion:'love', mind:'love', newlove:'love', couple:'love', money:'money', work:'work', today:'state', all:'choice' };
    return plain(c.universal[map[sKey] || 'choice'] || '');
  }
  function trialOf(c, sKey) { return (c && c.trial && c.trial[sKey]) ? c.trial[sKey] : null; }
  /* 방향선(GUIDE)에 이미 나온 말머리는 걸러 내고 카드 고유 문장만 돌려준다 */
  var DIRHEAD = /^(?:전체로는|연락은|연락이|지금은 연락이|재회는|재회 쪽으로|상대 마음은|상대 속내는|새 인연은|새 인연이|지금은 새 인연이|관계는|지금 관계는|관계가|돈은|돈이|금전운은|일은|일이)[^—]{0,32}—\s*/;
  function trialSay(c, sKey) {
    var t = trialOf(c, sKey);
    if (t && t.say) {
      var s = plain(t.say);
      var m = s.match(DIRHEAD);
      if (m && s.length > m[0].length + 8) s = s.slice(m[0].length);
      return s;
    }
    var r = readOf(c, sKey === 'all' ? 'contact' : sKey);
    return r ? readText(r.t) : (isBiz(sKey) ? bizLine(c, sKey) : coreOf(c));
  }
  function trialTip(c, sKey, dir) {
    var t = trialOf(c, sKey);
    if (t) {
      var v = dir === 'no' ? t.no : (dir === 'yes' ? (t.yes || t.hold) : (t.hold || t.yes || t.no));
      if (v) return plain(v);
    }
    if (isBiz(sKey)) return closeGuide(c, sKey, dir);
    if (dir === 'no' && c.guide_no) return plain(c.guide_no);
    return plain(c.guide || '');
  }
  /* 카드별 체험판 주의 한 줄 — 주제에 맞는 주의가 없으면 카드 고유 watch 로 채운다 */
  function trialCaution(c, sKey) {
    if (!c) return '';
    var t = trialOf(c, sKey);
    if (t && t.caution) return plain(t.caution);
    if (isBiz(sKey)) return plain(BIZ_QUALITY[c.num] || c.watchBiz || c.watch || '');
    if (sKey === 'all') return plain(QUALITY_GEN[c.num] || c.watch || '');
    return plain(QUALITY[c.num] || QUALITY_NO[c.num] || c.watch || '');
  }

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
     괄호 안에 '카드·우선·보조'처럼 상담사 메모가 섞인 경우도 내담자 화면에서는 빼고 보여 준다
     ('기본 자금이 들어옴(반대로 여건이 마르면 식는 현실적 카드)' 처럼). */
  var NOTE = /인접|판독|구분|계열|질문|주체|YES|NO|조건부|별도|무효|배열|시점|보장|확인|판별|카드|\s옆|보조|우선/;
  function readText(s) {
    var t = plain(s);
    /* v2 리딩 문장은 이미 내담자용으로 정리돼 있다 — 괄호 상담사 메모만 덜어내고 문장은 건드리지 않는다 */
    t = t.replace(/\s*\(([^)]*)\)/g, function (_, p) { return NOTE.test(p) ? '' : '(' + p + ')'; })
         .replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
    return t;
  }

  /* 체험판 1~2장 포인트 — 판정 등급을 드러내지 않고 방향만 말한다 (주제 × 방향) */
  var GUIDE = {
    all:     { yes: '전체로는 열려요',
               no: '전체로는 열리지 않아요',
               hold: '전체로는 지금 바로 열리지 않아요, 걸린 지점이 풀려야 열려요' },
    contact: { yes: '연락이 와요',
               no: '연락은 오지 않아요',
               hold: '연락은 지금 안 와요, 상대가 먼저 움직일 이유가 생겨야 열려요' },
    reunion: { yes: '재회가 돼요',
               no: '재회는 안 돼요',
               hold: '재회는 지금 안 돼요, 상대가 돌아올 행동을 보여야 열려요' },
    mind:    { yes: '상대 마음은 있어요',
               no: '상대 마음은 움직이지 않아요',
               hold: '상대 마음은 지금 행동으로 안 나와요, 마음이 움직일 계기가 생겨야 드러나요' },
    newlove: { yes: '새 연애는 시작돼요',
               no: '아직 새 인연이 생길 시기가 아니에요',
               hold: '새 연애는 지금 바로 시작되지 않아요, 서로 닿을 계기가 생겨야 열려요' },
    couple:  { yes: '관계는 이어져요',
               no: '관계는 이어지지 않아요',
               hold: '관계는 지금 이대로는 안 풀려요, 걸린 문제가 실제로 풀려야 이어져요' },
    money:   { yes: '돈은 들어와요',
               no: '돈은 들어오지 않아요',
               hold: '돈은 지금 바로 들어오지 않아요, 입금이 실제로 확정돼야 들어와요' },
    work:    { yes: '일은 풀려요',
               no: '일은 풀리지 않아요',
               hold: '일은 지금 바로 풀리지 않아요, 막힌 지점이 실제로 풀려야 열려요' },
    year2027: { yes: '2027년은 기회가 잘 열리는 해예요',
               no: '2027년은 미리 조심하고 대비하면 넘길 수 있는 해예요',
               hold: '2027년은 서두르지 말고 하나씩 챙겨야 하는 해예요' },
    today:   { yes: '오늘은 일이 앞으로 나가는 날이에요 — 벌여 둔 일이 결실로 이어질 여지가 있어요',
               no: '오늘은 일이 막히기 쉬운 날이에요 — 새로 벌이기보다 지키는 편이 나아요',
               hold: '오늘은 방향이 아직 안 정해진 날이에요 — 어떻게 움직이느냐에 따라 갈려요' }
  };

  /* 1장 간단 리딩에서 판정 단답 줄(GUIDE)을 남겨야 하는 카드 — say 첫 절이 판정이 아니라 장면·이유로 시작하는 카드만 적는다.
     여기 없는 카드는 say 첫 절이 이미 그 주제의 판정('연락은 막혀 있어요'·'재회는 …할 때만 이뤄져요' 등)을 말하므로,
     앞의 판정 단답 불릿을 빼고 say가 결론부터 읽히게 둔다. (같은 결론이 두 줄로 겹치지 않게) */
  var SAY_NOT_VERDICT = {
    all:     [4, 5, 12, 14, 16, 19, 21, 26, 47],
    contact: [4, 5, 12, 14, 16, 19, 42, 44, 45],
    reunion: [32],
    mind:    [2, 26, 32],
    newlove: [2, 3, 4, 6, 7, 10, 12, 14, 16, 18, 19, 21, 26, 32, 42, 44, 45],
    couple:  [7, 32],
    money:   [1, 6, 7, 10, 14, 16, 19, 32, 44],
    work:    [1, 6, 7, 10, 14, 16, 19, 32, 44]
  };

  /* 솟대(25) 1장 전용 첫 줄 — 조건부·YES 우위 카드라 단정형 대신 조건을 붙여 말한다 */
  var SOL25_ONE = {
    all:     '큰 걸림돌이 없으면 열려요 — 내가 먼저 청할 때예요',
    contact: '큰 걸림돌이 없으면 연락이 올 수 있어요 — 내가 먼저 청할 때예요',
    reunion: '큰 걸림돌이 없으면 재회가 될 수 있어요 — 내가 먼저 청하고 상대가 응답할 때예요',
    mind:    '큰 걸림돌이 없으면 상대 마음이 열려요 — 내가 먼저 청할 때예요',
    newlove: '큰 걸림돌이 없으면 새 연애가 열릴 여지가 있어요 — 내가 먼저 청할 때예요',
    couple:  '큰 걸림돌이 없으면 관계가 이어질 수 있어요 — 내가 먼저 청하고 상대가 응답할 때예요',
    money:   '큰 걸림돌이 없으면 돈이 들어와요 — 내가 먼저 청할 때예요',
    work:    '큰 걸림돌이 없으면 일이 풀려요 — 내가 먼저 청할 때예요',
    year2027: '큰 걸림돌이 없으면 2027년은 열려요 — 내가 먼저 청할 때예요',
    today:   '큰 걸림돌이 없으면 풀릴 여지가 있어요 — 오늘 내가 먼저 청할 때예요'
  };
  /* 둘 다 조건부인 2장에서 두 번째 카드 문장의 '조건부' 반복을 덜어 낸다 */
  function condSoft(s) {
    return String(s || '')
      .replace(/않는 조건부예요/g, '않아요')
      .replace(/안 되는 조건부예요/g, '안 돼요')
      .replace(/되는 조건부예요/g, '돼요')
      .replace(/닫힌 조건부예요/g, '닫혀요')
      .replace(/상대 마음은 조건부예요/g, '상대 마음은 걸린 지점이 풀려야 열려요')
      .replace(/연락은 조건부예요/g, '연락은 상대가 먼저 움직일 이유가 생겨야 열려요')
      .replace(/조건부로, /g, '')
      .replace(/조건부로 /g, '걸린 지점이 풀리면 ')
      .replace(/조건부예요/g, '편이에요');
  }

  /* 질문 주제 라벨 — 리딩 줄 앞에 붙는 짧은 이름 */
  var LBL = { all: '종합', contact: '연락운', reunion: '재회', mind: '속마음',
              newlove: '새로운 연애', couple: '연애 중', money: '금전', work: '직장/일', year2027: '2027 운', today: '오늘의 운세' };
  /* 간단 리딩 박스 제목 — 축 이름 + 방향 */
  var QTITLE = { contact: '연락', reunion: '재회', mind: '속마음', newlove: '새로운 연애',
                 couple: '연애 중', money: '금전', work: '직장·일', year2027: '2027 운', today: '오늘의 운세' };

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
                  money:['금전'], work:['직장'] }[key] || [];
    if (!wants.length) return null;          // 종합 — 카드 핵심을 보여 준다
    for (var i = 0; i < wants.length; i++) {
      for (var j = 0; j < reads.length; j++) {
        if ((reads[j].k || '').indexOf(wants[i]) >= 0) return reads[j];
      }
    }
    return reads[0] || null;
  }

  function renderCardDetail(box, per, collapse, mode, sKey) {
    var wrap = collapse ? el('details', 'hw-cards') : el('div', 'hw-cards');
    if (collapse) {
      var sum = el('summary', 'hw-cards-sum', '카드별 상세 보기 (' + per.length + '장)');
      wrap.appendChild(sum);
    } else {
      wrap.appendChild(el('h4', null, '카드별 상세'));
    }
    var biz = isBiz(sKey);
    function lineOk(t) { return !!t && !(biz && BIZ_BAN.test(t)); }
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

      if (o.voided) block.appendChild(el('p', 'hw-line ls', '사약 상쇄로 무효 — 이 카드의 좋은 기색과 조언은 최종 판독에 쓰지 않아요'));
      var ttHead = (sKey === 'today') ? trialOf(c, 'today') : null;
      var todaySoft = !!(ttHead && ttHead.link);
      if (!todaySoft && lineOk(c.meaning)) block.appendChild(el('p', 'hw-line', '핵심 — ' + c.meaning));
      if (todaySoft) block.appendChild(el('p', 'hw-line', plain(ttHead.link)));
      else if (c.link) block.appendChild(el('p', 'hw-line', plain(c.link)));
      var uni = universalOf(c, sKey);
      if (!todaySoft && uni && lineOk(uni)) block.appendChild(el('p', 'hw-line', '영역 — ' + uni));
      if (sKey === 'today') {
        /* 오늘의 운세 — 관계별 reads 대신 오늘의 운세 문장(say·조언·주의)을 보여 준다 */
        var tt = trialOf(c, 'today');
        if (tt) {
          if (tt.say) block.appendChild(el('p', 'hw-line', '오늘 — ' + plain(tt.say)));
          var td = cardDir(o);
          var tipToday = trialTip(c, 'today', td);
          if (tipToday) block.appendChild(el('p', 'hw-line ls', '지침 — ' + tipToday));
          if (tt.caution) block.appendChild(el('p', 'hw-line ls', plain(tt.caution)));
        }
        wrap.appendChild(block);
        return;
      }
      if (biz) {
        /* 금전·직장/일 리딩에서는 관계·감정 문구를 덜어내고 그 축의 카드 문장만 보여 준다 */
        var bbr = '';
        if (o.branch) {
          if (BIZ_BRANCH[c.num] && BIZ_BRANCH[c.num][sKey]) {
            var bd = (o.res === 'YES') ? 'yes' : (o.res === 'NO' ? 'no' : '');
            bbr = bd ? (BIZ_BRANCH[c.num][sKey][bd] || '') : '';
          } else if (!BIZ_BAN.test(o.branch)) bbr = o.branch;
        }
        if (bbr) block.appendChild(el('p', 'hw-line', '조건 판독 — ' + bbr));
        if (mode === 'console') {
          if (lineOk(c.light)) block.appendChild(el('p', 'hw-line ls', '빛 — ' + c.light));
          if (lineOk(c.shadow)) block.appendChild(el('p', 'hw-line ls', '그림자 — ' + c.shadow));
          if (lineOk(c.checks)) block.appendChild(el('p', 'hw-line ls', '오독 방지 기준 — ' + plain(c.checks)));
        }
        var rb = readOf(c, sKey);
        if (rb && rb.t) {
          var pb = el('p', 'hw-line');
          if (rb.k) pb.appendChild(el('span', 'lb', rb.k));
          pb.appendChild(document.createTextNode(rb.t));
          block.appendChild(pb);
        }
        wrap.appendChild(block);
        return;
      }

      if (o.branch) block.appendChild(el('p', 'hw-line', '조건 판독 — ' + o.branch));
      if (c.stall) block.appendChild(el('p', 'hw-line', '안 움직이는 이유 — ' + plain(c.stall)));
      /* 상담사 콘솔 참고용으로만 빛·그림자를 남기고, 내담자 화면에서는 현실 지침 한 줄로 보여 준다 */
      if (mode === 'console') {
        if (c.light) block.appendChild(el('p', 'hw-line ls', '빛 — ' + c.light));
        if (c.shadow) block.appendChild(el('p', 'hw-line ls', '그림자 — ' + c.shadow));
        if (c.checks) block.appendChild(el('p', 'hw-line ls', '오독 방지 기준 — ' + plain(c.checks)));
      } else if (c.guide && !o.voided) {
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
        /* 맛보기 — 카드 핵심 + 주제별 방향 + 포인트로 2~3줄 (2장이면 두 장 조합까지 한 줄 더) */
        var o0 = a.cards[0], c0 = o0.c;
        /* 주제 칩이 '종합'이면 질문 키워드로 축을 맞춘다 — 직장/일을 물었는데 연락·속마음으로 읽히지 않게 */
        var sKey = resolveSubject(opts.subject, opts.question);
        if (!GUIDE[sKey]) sKey = 'all';
        if (!noV) {
          var rsn = box.querySelector('.hw-reason');
          if (rsn) rsn.textContent = c0.name + ' — ' + c0.verdict + (c0.grade ? ' · ' + c0.grade : '') + (c0.keyword ? ' · ' + c0.keyword : '');
        }
        /* 2장이면 쪽이 갈리는 카드가 어느 쪽으로 기우는지 적는 조각(comb)을 먼저 만든다 */
        var biz = isBiz(sKey);
        var comb = '';
        function branchOf(o) {
          if (!o || !o.branch) return '';
          if (biz && BIZ_BRANCH[o.c.num] && BIZ_BRANCH[o.c.num][sKey]) {
            var d = (o.res === 'YES') ? 'yes' : (o.res === 'NO' ? 'no' : '');
            return d ? BIZ_BRANCH[o.c.num][sKey][d] : '';
          }
          return o.branch;
        }
        if (cards.length === 2) {
          comb = branchOf(o0) || branchOf(a.cards[1]) || '';
        }
        /* 마지막 줄(③)에 쓸 카드와 방향 — 조언은 배열의 최종 판정(a.tone)을 따른다.
           앞줄(②)을 만든 카드가 최종 판정과 반대면, 최종 방향 쪽 카드로 조언을 옮긴다.
           (1 옥새가 YES를 찍었는데 옆의 NO 카드 조언 '손 떼세요'가 붙는 식의 충돌을 막는다.
            사약 상쇄·치명타로 닫힌 배열도 이 규칙으로 닫힌 조언을 고른다) */
        var fTone = a.tone === 'yes' ? 'yes' : (a.tone === 'no' ? 'no' : 'hold');
        /* 사약이 옥새 없이 나오면 앞이든 뒤든 최종은 사약(종결)이고, 조언도 사약 카드로만 만든다.
           사약에 밀려 무효화된 YES 카드(풍악 등)의 조언은 절대 붙이지 않는다 */
        var yak0 = !!a.yaksa;
        var lineO = o0;
        if (cards.length === 2) lineO = o0.branch ? o0 : a.cards[1];
        var mortalO = null;
        if (cards.length === 2) {
          mortalO = [o0, a.cards[1]].filter(function (x) { return !x.voided && has(MORTAL, x.c.num); })[0] || null;
        }
        var advO = lineO;
        if (yak0) {
          advO = a.cards.filter(function (o) { return o.c.num === 50; })[0] || o0;
          fTone = 'no';
        } else if (fTone !== 'hold' && resDir(advO) !== fTone) {
          var sameDir = a.cards.filter(function (o) {
            return !o.voided && resDir(o) === fTone && (o.c.verdict === 'YES' || o.c.verdict === 'NO');
          });
          if (fTone === 'no' && mortalO) advO = mortalO;
          else if (sameDir.length) advO = sameDir[0];
        }
        var tone = fTone;
        var closeCard = advO.c;
        var fdir = fTone;
        /* 최종 방향과 반대로 서 있는 카드만 '걸리는 것'으로 남긴다 (사약 배열은 사약만 남긴다) */
        var otherO = null;
        if (!yak0 && cards.length === 2 && fdir !== 'hold') {
          var otherCard = (advO === o0) ? a.cards[1] : o0;
          if (cardDir(otherCard) !== 'hold' && cardDir(otherCard) !== fdir) otherO = otherCard;
        }
        /* ① 질문 방향에 대한 답 — 되는 건 되고, 안 되는 건 안 된다 */
        var dirKey = fdir === 'yes' ? 'yes' : (fdir === 'no' ? 'no' : 'hold');
        var dirHead = (GUIDE[sKey] || GUIDE.all)[dirKey];
        /* 카드·주제별 방향선 덮어쓰기 — 32 아지랑이처럼 착각 카드는 단정 대신 결을 먼저 말한다 */
        var ovT = trialOf(c0, sKey);
        if (ovT && ovT.dir) dirHead = plain(ovT.dir);
        else if (ovT && ovT.lead) dirHead = plain(ovT.lead);   /* 2027 운 — 카드 성격별 첫 줄 */
        var dirLine = (cards.length === 1 && c0.num === 25 && c0.verdict === '조건부' && fdir === 'yes' && !(ovT && ovT.lead))
          ? (SOL25_ONE[sKey] || SOL25_ONE.all) : dirHead;
        if (otherO) dirLine += (fdir === 'yes') ? ', 중간에 걸리는 게 하나 있어요' : ', 다만 한 군데는 트여 있어요';
        var lines = [];
        /* 5박자 리딩 — 판정(위) → 장면·심리(say) → 행동(조언) → 주의 → 궁금증 한 줄(하단)
           카드 상징 링크(c.link)는 주제와 무관한 문장이라 체험판 리딩 본문에는 싣지 않는다 */
        /* ② 그렇게 읽히는 이유 — 카드×주제의 직접 리딩 문장(1장) + 두 카드가 만드는 장면 한 문장(2장) */
        var why = trialSay(c0, sKey);
        if (cards.length === 2) {
          var c1c = a.cards[1].c;
          if (yak0) {
            var base50 = trialSay(closeCard, sKey);
            var yOther = (o0.c.num === 50) ? a.cards[1] : o0;
            var yoc = yOther.c;
            if (yoc.num === 48 && !biz) why = base50 + ', 풍악의 즐거움과 나란히 놓여도 웃거나 즐겁게 덮어 넘길 자리가 아니에요';
            else if (yOther.voided) why = base50 + ', ' + withGwa(yoc.name) + ' 나란히 놓여도 좋은 기색은 사약에 밀려 무효예요';
            else why = base50 + ', ' + withGwa(yoc.name) + ' 나란히 놓여도 결과를 뒤집지 못해요';
          } else {
          /* 두 장이 만드는 장면을 한 문장으로 잇는다 — 조립식 '여기에 ~까지' 표현은 쓰지 않는다 */
          var d0 = cardDir(o0), d1 = cardDir(a.cards[1]);
          var clash = !o0.branch && !a.cards[1].branch && d0 !== 'hold' && d1 !== 'hold' && d0 !== d1;
          var bothHold = (o0.c.verdict === '조건부' && a.cards[1].c.verdict === '조건부');
          if (clash) {
            var misc = (closeCard === c0) ? a.cards[1].c : c0;
            var flowRead = trialSay(closeCard, sKey) || why;
            var miscRead = trialSay(misc, sKey);
            why = flowRead + ', ' + withGwa(misc.name) + ' 방향이 엇갈려 나란히 놓여, 지금은 ' + closeCard.name + ' 쪽으로 기울어요, ' + miscRead;
          } else if (fdir !== 'hold' && comb && (o0.branch || a.cards[1].branch)) {
            /* 방향을 정한 쪽 카드와 다른 카드를 나란히 놓고, 두 카드가 만드는 장면을 한 문장으로 잇는다 */
            var bO = o0.branch ? o0 : a.cards[1];
            var oO = (bO === o0) ? a.cards[1] : o0;
            var oSay = trialSay(oO.c, sKey);
            if (oO.c.verdict === '조건부' && !oO.branch) oSay = condSoft(oSay);
            why = oSay + ', ' + withGwa(oO.c.name) + ' 나란히 놓인 ' + withEun(bO.c.name) + ' ' + comb;
          } else if (bothHold) {
            /* 두 장 다 조건부일 때 — 카드 문장 둘을 잇되 '조건부' 반복은 덜어 낸다 */
            why = condSoft(trialSay(c0, sKey)) + ', ' + condSoft(trialSay(c1c, sKey)) + ', ' + withGwa(c0.name) + ' ' + withIga(c1c.name) + ' 나란히 놓여도 방향이 한쪽으로 정해지지 않아, 두 장 모두 열린 상태로 남아 있어요';
          } else {
            /* 솟대(열림)와 닫힘 카드가 맞서 결론이 보류된 자리 — '두 장 모두 열린 상태'로 적지 않는다 */
            why = trialSay(c0, sKey) + ', ' + trialSay(c1c, sKey) + ', ' + withGwa(c0.name) + ' ' + withIga(c1c.name) + ' 나란히 놓여도 한쪽은 열려 있고 한쪽은 닫혀 있어, 결론이 한쪽으로 서지 않아요';
          }
          }
        }
        /* 1장 리딩에서는 카드 문장(why)의 첫 절이 이미 그 주제의 판정을 말한다 — 판정 단답 줄(GUIDE)을 앞에 또 두지 않는다.
           (예: '재회가 돼요' 다음에 '재회가 크게 열려요…'가 또 나와 같은 결론이 두 줄로 겹치던 자리)
           say 첫 절이 장면·이유로 시작하는 카드(SAY_NOT_VERDICT)만 판정 줄을 남긴다. */
        var keepVerdictLine = !(cards.length === 1 && sKey !== 'year2027' && sKey !== 'today' && !otherO &&
          !(ovT && (ovT.dir || ovT.lead)) && (SAY_NOT_VERDICT[sKey] || []).indexOf(c0.num) < 0 && why);
        if (keepVerdictLine) lines.push({ t: sKey === 'year2027' ? dirLine.replace(/,\s+/g, '\n') : dirLine });
        /* 첫 줄(GUIDE)과 본문 첫머리가 같은 판정이면 본문에서 되풀이하지 않는다 */
        if (keepVerdictLine && why && dirHead && why.indexOf(dirHead + ', ') === 0) why = why.slice(dirHead.length + 2);
        else if (keepVerdictLine && why && why.indexOf(', ') > 0) {
          var wHead = why.split(', ')[0];
          if (/^(연락은|연락이|재회는|상대 마음은|속마음은|새 연애는|연애는|관계는|돈은|직장 일은|일은)/.test(wHead) &&
              /(와요|오지 않아요|안 와요|돼요|안 돼요|있어요|움직이지 않아요|시작돼요|시작되지 않아요|이어져요|이어지지 않아요|들어와요|들어오지 않아요|풀려요|풀리지 않아요|열려요|열리지 않아요|조건부예요|닫혀 있어요|따뜻해요|여유가 있어요)$/.test(wHead)) {
            why = why.slice(wHead.length + 2);
          }
        }
        if (why) lines.push({ t: sKey === 'year2027' ? why.replace(/,\s+/g, '\n') : why });
        /* ③ 현실 행동 조언 — 결론 쪽 카드의 지침, 두 장 방향이 갈리면 반대 카드 기색만 뒤에 얹는다 */
        var guide = '';
        if (yak0) {
          /* 사약 조언 — 옥새가 없으면 무효화된 YES 카드의 조언은 쓰지 않는다.
             사약 + 풍악은 웃음으로 넘길 자리가 아니라 미련을 접고 새 즐거움·새 판을 찾으라는 쪽으로 나간다 */
          if (byNum(cards, 48) && !biz) guide = '풍악이 붙어도 사약만큼 안 좋은 결과예요, 미련은 정리하고 새로운 즐거움, 새 판을 찾으세요';
          else guide = trialTip(closeCard, sKey, 'no');
        } else if (cards.length === 2 && tone === 'hold') {
          var bothHold = (o0.c.verdict === '조건부' && a.cards[1].c.verdict === '조건부');
          guide = bothHold
            ? '두 장 다 아직 방향이 안 잡혔어요 실제 1:1 상담에서 앞뒤 쪽으로 마저 짚어 봐요'
            : '두 장의 방향이 엇갈려 결론이 한쪽으로 안 서요 실제 1:1 상담에서 앞뒤 쪽으로 마저 짚어 봐요';
        } else {
          guide = trialTip(closeCard, sKey, fdir);
          var w = otherO ? plain(otherO.c.warn || '') : '';
          if (biz && BIZ_BAN.test(w)) w = '';
          if (w && fdir !== 'hold') {
            guide += ', 다만 ' + w + (fdir === 'yes'
              ? '이 함께 보이니, 그 신호가 실제로 반복되는지와 내가 감당할 수 있는 상태인지부터 확인해요'
              : '이 함께 보이니, 기대를 걸기 전에 실제로 달라진 신호가 있는지 한 번 더 확인해요');
          }
        }
        /* 조언 앞머리가 둘째 줄에서 이미 한 말이면, 카드 문장을 되풀이하지 않는다 */
        if (guide.indexOf(', ') > 0) {
          var gHead = guide.split(', ')[0];
          if (gHead.length > 6 && why && why.indexOf(gHead) >= 0) guide = guide.slice(gHead.length + 2);
        }
        if (guide) lines.push({ t: sKey === 'year2027' ? guide.replace(/,\s+/g, '\n') : guide });
        /* 문장이 두 줄로 겹치지 않게 한 번만 쓴다 */
        var seenT = {};
        lines = lines.filter(function (ln) {
          if (seenT[ln.t]) return false;
          seenT[ln.t] = 1;
          return true;
        });
        var rTitle = (sKey === 'all')
          ? (cards.length === 2 ? '두 장이 말하는 것' : '카드가 말하는 것')
          : (sKey === 'today' ? '오늘의 운세' : (QTITLE[sKey] || a.axisTitle) + ' 방향');
        section(box, rTitle, lines, true);
        /* 주의 — 뽑은 카드마다 본문에 없는 주의 하나씩(2장이면 두 장 다) */
        var cauList = [];
        var lineText = lines.map(function (ln) { return ln.t; }).join(' ');
        a.cards.forEach(function (o) {
          var ct = trialCaution(o.c, sKey);
          if (ct) {
            ct = ct.split(', ').filter(function (cl) { return cl.length <= 12 || lineText.indexOf(cl) < 0; }).join(', ');
          }
          if (ct && sKey === 'year2027') ct = ct.replace(/,\s+/g, '\n');
          if (ct && cauList.indexOf(ct) < 0) cauList.push(ct);
        });
        if (!cauList.length && !noV && c0.verdict === 'NO' && c0.grade === '치명타') cauList.push('치명타·단절 카드 — 일반 장애와 등급이 다르게 읽어요');
        if (cauList.length) section(box, '같이 볼 포인트', cauList);
        if (noV) box.appendChild(el('p', 'hw-consult-note', '내 상황에서 왜 그런지·앞으로 어떻게 달라질지는 1:1 상담에서 3장+로 자세히 봐요'));
        return a;
      }
      var compact = a.cards.map(function (o) {
        return o.pos + ' ' + o.c.name + (noV ? '' : (o.base === '조건부' ? '(조건부→' + o.res + ')' : '(' + o.base + ')'));
      }).join(' · ');
      section(box, '자리', ['1 ' + compact]);
      section(box, a.axisTitle + ' 판독', a.axisLines.slice(0, 3));
      var mortal0 = cards.filter(function (c) { return c.verdict === 'NO' && c.grade === '치명타'; });
      if (mortal0.length && !noV) section(box, '주의', ['치명타·단절 — ' + names(mortal0) + ', 일반 장애와 성격이 달라요']);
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
      var br = '';
      if (o.branch) {
        if (isBiz(a.axis) && BIZ_BRANCH[o.c.num] && BIZ_BRANCH[o.c.num][a.axis]) {
          var bd2 = (o.res === 'YES') ? 'yes' : (o.res === 'NO' ? 'no' : '');
          br = bd2 ? (BIZ_BRANCH[o.c.num][a.axis][bd2] || '') : '';
        } else if (!(isBiz(a.axis) && BIZ_BAN.test(o.branch))) br = o.branch;
      }
      br = br ? ' · ' + br : '';
      return (o.pos ? o.pos + ' · ' : '') + o.c.name + ' — 조건부 → ' + o.res + (o.why ? ' (' + o.why + ')' : '') + br;
    }));
    section(box, a.axisTitle + ' 판독', a.axisLines);
    section(box, '조합 판독', a.combos);
    section(box, '속도·시기', a.speed ? [a.speed] : []);
    section(box, '주의', a.cautions);
    renderCardDetail(box, a.cards, !!opts.collapse, opts.mode, a.axis);
    box.appendChild(el('p', 'hw-foot', isBiz(a.axis)
      ? '화선 오라클 50 · 판독 규칙은 구조적 판독 규칙 v2(2026-12-18) 기준이에요, 카드 판정은 배열 전체로 함께 읽어요'
      : '화선 오라클 50 · 판독 규칙은 구조적 판독 규칙 v2(2026-12-18) 기준이에요, 카드 판정은 배열 전체로 함께 읽어요'));
    return a;
  }

  /* 간단 리딩을 글줄로 뽑는다 — 화면 없이 계산해 상담사 콘솔 피드 요약으로 보낸다 */
  function brief(cards, opts) {
    if (!cards || !cards.length) return null;
    opts = opts || {};
    var box = document.createElement('div');
    var a = render(box, cards, {
      question: opts.question || '', subject: opts.subject || 'all',
      compact: true, noVerdict: true, title: '간단 리딩'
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
