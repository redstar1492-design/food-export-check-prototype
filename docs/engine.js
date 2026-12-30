/* 수출 규제 사전점검 - 판정 엔진 (브라우저와 node 시험에서 같이 씁니다)
   실제 계산: 성분 분해, 규칙 판정, 조항 검색 화면(글자 2개 단위 벡터의 코사인 유사도)
   판정에 쓰는 조항은 유사도가 아니라 나라, 주제, 시행일로 고릅니다.
   시연: 사진 읽기. 성분 뜻풀이는 언어 모델 대신 아래 DICT 사전이 맡습니다. */
(function (root) {
  const C = { SG: '싱가포르', JP: '일본', US: '미국' };
  const SRC = {
    sg: 'https://sso.agc.gov.sg/SL/SFA1973-RG1?ProvIds=P1III-#pr5-',
    jp: 'https://www.caa.go.jp/policies/policy/food_labeling/food_labeling_act/',
    jpA: 'https://www.caa.go.jp/policies/policy/food_labeling/food_sanitation/allergy/',
    jpR: 'https://www.caa.go.jp/policies/policy/standards_evaluation/food_additives/qa_erythrosine',
    usA: 'https://www.law.cornell.edu/uscode/text/21/343', usR: 'https://www.fda.gov/industry/color-additives/fdc-red-no-3'
  };
  const cfr = (t, s) => `https://www.law.cornell.edu/cfr/text/${t}/${s}`;
  // al: 알레르기 유발 원료, [한글, 영어, 일본어, 영문 라벨에서 찾는 식, 일본어 라벨에서 찾는 식]
  const AL = {
    wheat: ['밀', 'Wheat', '小麦', /\bwheat\b/i, /小麦/], milk: ['우유', 'Milk', '乳成分', /\bmilk\b/i, /乳/],
    egg: ['달걀', 'Egg', '卵', /\beggs?\b/i, /卵/], soy: ['대두', 'Soy', '大豆', /\bsoy(a|beans?)?\b/i, /大豆/],
    peanut: ['땅콩', 'Peanut', '落花生', /\bpeanuts?\b/i, /落花生|ピーナッツ/], sesame: ['참깨', 'Sesame', 'ごま', /\bsesame\b/i, /ごま|胡麻/],
    pistachio: ['피스타치오', 'Pistachio', 'ピスタチオ', /\bpistachios?\b/i, /ピスタチオ/], cashew: ['캐슈너트', 'Cashew', 'カシューナッツ', /\bcashews?\b/i, /カシューナッツ/],
    walnut: ['호두', 'Walnut', 'くるみ', /\bwalnuts?\b/i, /くるみ/], shrimp: ['새우', 'Shrimp', 'えび', /\bshrimps?\b/i, /えび|エビ/], crab: ['게', 'Crab', 'かに', /\bcrabs?\b/i, /かに|カニ/], fish: ['생선', 'Fish', '魚', /\bfish\b/i, /魚/], buckwheat: ['메밀', 'Buckwheat', 'そば', /\bbuckwheat\b/i, /そば/],
    almond: ['아몬드', 'Almond', 'アーモンド', /\balmonds?\b/i, /アーモンド/]
  };
  // DICT: [부르는 이름들, 영문, 일문, 알레르기 원료, 특별 처리]
  const DICT = [
    [['찹쌀가루', '찹쌀분', '찹쌀'], 'Glutinous rice flour', 'もち米粉', []], [['설탕', '백설탕', '정백당'], 'Sugar', '砂糖', []],
    [['물엿'], 'Starch syrup', '水あめ', []], [['소맥분', '밀가루', '박력분', '강력분'], 'Wheat flour', '小麦粉', ['wheat']],
    [['카다이프', '카다이프면'], 'Kadayif', 'カダイフ', ['wheat']], [['카제인나트륨', '카세인나트륨'], 'Sodium caseinate', 'カゼインNa', ['milk']],
    [['탈지분유'], 'Skim milk powder', '脱脂粉乳', ['milk']], [['전지분유'], 'Whole milk powder', '全粉乳', ['milk']], [['유크림', '생크림', '크림'], 'Cream', 'クリーム', ['milk']],
    [['버터', '무염버터'], 'Butter', 'バター', ['milk']], [['유당'], 'Lactose', '乳糖', ['milk']], [['우유', '원유'], 'Milk', '牛乳', ['milk']],
    [['전란액', '계란', '달걀', '전란'], 'Egg', '卵', ['egg']], [['난황', '난황액'], 'Egg yolk', '卵黄', ['egg']],
    [['대두레시틴', '레시틴대두'], 'Soy lecithin', '大豆レシチン', ['soy']], [['두유분말', '대두분'], 'Soy powder', '大豆粉', ['soy']],
    [['피스타치오페이스트', '피스타치오'], 'Pistachio paste', 'ピスタチオペースト', ['pistachio']], [['캐슈너트', '캐슈넛'], 'Cashew nut', 'カシューナッツ', ['cashew']],
    [['땅콩버터', '땅콩'], 'Peanut', '落花生', ['peanut']], [['참깨', '볶음참깨'], 'Sesame', 'ごま', ['sesame']],
    [['새우분말', '새우', '건새우'], 'Shrimp', 'えび', ['shrimp']], [['게살', '게분말'], 'Crab', 'かに', ['crab']], [['메밀가루', '메밀'], 'Buckwheat flour', 'そば粉', ['buckwheat']],
    [['딸기', '냉동딸기', '딸기퓌레'], 'Strawberry', 'いちご', []], [['동결건조딸기', '건조딸기'], 'Dried strawberry', '乾燥いちご', []],
    [['코코아분말', '코코아'], 'Cocoa powder', 'ココアパウダー', []], [['코코아버터'], 'Cocoa butter', 'ココアバター', []], [['타피오카전분', '옥수수전분'], 'Starch', 'でん粉', []],
    [['정제소금', '식염', '소금'], 'Salt', '食塩', []], [['정제수', '물'], 'Water', '水', []], [['바닐라빈', '바닐라추출물'], 'Vanilla', 'バニラ', []], [['비트레드'], 'Beet red', 'ビートレッド', []],
    [['적색제3호', '식용색소적색제3호', '에리트로신', '적색3호'], 'FD&C Red No. 3 (Erythrosine)', '着色料(赤3)', [], 'red3'],
    [['이산화황', '아황산나트륨', '메타중아황산칼륨'], 'Sulphur dioxide', '二酸化硫黄', [], 'so2'],
    [['식물성유지', '가공유지', '쇼트닝'], 'Vegetable oil (source?)', '植物油脂', [], 'ask', '어떤 식물에서 짠 기름인지 적혀 있지 않습니다. 대두나 땅콩이면 알레르기 표시 대상입니다.'],
    [['유화제', '혼합제제', '복합제제'], 'Additive blend (source?)', '乳化剤', [], 'ask', '안에 든 원료를 알 수 없습니다. 납품업체에 구성 자료를 요청해야 합니다.']
  ].map(d => ({ ko: d[0], en: d[1], ja: d[2], al: d[3], sp: d[4], why: d[5] }));

  const en = r => s => r.test(s);
  const ORI = en(/(product of|made in|produced in|country of origin)[ \t]*:?[ \t]*[a-z]{3,}/i);
  const HEAD = /^\s*(ingredients|contains|net|lot|batch|serial|product of|made in|produced in|country of origin|imported|distributed|manufactured|packed|nutrition|storage|best|expiry|may contain|allerg)/i;
  const NAME = s => { const f = s.split('\n').find(x => x.trim()); return !!f && !HEAD.test(f) && /ingredients[ \t]*:[ \t]*[a-z]/i.test(s); };
  // topic: 규칙이 다루는 주제. from: 시행일
  const RULES = [
    { id: 'SG-01', c: 'SG', topic: 'al', t: '알레르기 유발 원료 표시', d: '글루텐 곡물(밀 등), 갑각류, 달걀, 생선, 땅콩·대두, 우유(유당 포함), 견과류를 라벨에 표시', ref: 'Food Regulations 5(4)(ea)', url: SRC.sg, from: '2011-04-15', al: ['shrimp', 'crab', 'fish', 'wheat', 'egg', 'peanut', 'soy', 'milk', 'pistachio', 'cashew', 'walnut', 'almond'] },
    { id: 'SG-02', c: 'SG', topic: 'so2', t: '아황산염 표시 기준', d: '아황산염이 10 mg/kg 이상이면 표시', ref: 'Food Regulations 5(4)(ea)(viii)', url: SRC.sg, from: '2011-04-15', limit: 10 },
    { id: 'SG-03', c: 'SG', topic: 'item', t: '로트번호(생산 묶음 번호) 표시', d: '생산 공장과 생산 로트를 알 수 있는 번호를 표시', ref: 'Food Regulations 5(4)(da)', url: SRC.sg, from: '2026-01-30', test: en(/\b(lot|batch|serial)\b[^\n]*\d/i), fix: 'Lot No.: [입력 필요]', isNew: 1 },
    { id: 'SG-04', c: 'SG', topic: 'item', t: '원산지 문구', d: '「원산지: 나라」처럼 원산지임을 알 수 있는 문구와 함께 표시', ref: 'Food Regulations 5(4)(e)(iii)', url: SRC.sg, from: '2026-01-30', test: ORI, fix: 'Product of Korea' },
    { id: 'SG-05', c: 'SG', topic: 'item', t: '현지 수입자 이름·주소', d: '수입 식품은 싱가포르 수입자, 유통자 또는 대리인의 이름과 주소를 표시', ref: 'Food Regulations 5(4)(e)', url: SRC.sg, from: '', test: en(/(imported|distributed)\s+by[ \t]*:?[ \t]*[^\s:][^\n]{5,}/i), fix: 'Imported by: [입력 필요]' },
    { id: 'SG-06', c: 'SG', topic: 'item', t: '내용량', d: '고체 식품은 순중량(net)으로 표시', ref: 'Food Regulations 5(4)(d)', url: SRC.sg, from: '2011-04-15', test: en(/\bnet\b[^\n]*\d/i), fix: 'Net Weight: [입력 필요]' },
    { id: 'JP-01', c: 'JP', topic: 'al', t: '특정원재료 표시(의무)', d: '새우, 게, 호두, 밀, 메밀, 달걀, 우유, 땅콩을 원재료명 뒤 괄호 등으로 표시', ref: '食品表示基準 제3조·별표 제14', url: SRC.jp, from: '2023-03-09', al: ['shrimp', 'crab', 'buckwheat', 'walnut', 'wheat', 'egg', 'milk', 'peanut'] },
    { id: 'JP-02', c: 'JP', topic: 'al', t: '캐슈너트 의무 표시 추가', d: '캐슈너트가 특정원재료에 추가됨. 2년 경과조치 기간이지만 빠른 표시를 요청', ref: '소비자청 2026-04-01 사무연락', url: SRC.jpA, from: '2026-04-01', al: ['cashew'], grace: 1, isNew: 1 },
    { id: 'JP-03', c: 'JP', topic: 'al', soft: 1, t: '피스타치오 표시 권장 추가', d: '특정원재료에 준하는 품목에 추가됨. 의무는 아니지만 표시를 요청', ref: '소비자청 2026-04-01 사무연락', url: SRC.jpA, from: '2026-04-01', al: ['pistachio'] },
    { id: 'JP-04', c: 'JP', topic: 'red3', t: '적색 3호 표시', d: '일본에서는 지정첨가물. 쓰면 「着色料(赤3)」처럼 표시', ref: '소비자청 식용적색3호 Q&A', url: SRC.jpR, from: '', mode: 'label', test: en(/赤3|赤色3号/), fix: '着色料(赤3)' },
    { id: 'JP-05', c: 'JP', topic: 'item', t: '명칭·원재료명·내용량', d: '명칭, 원재료명, 내용량을 일본어로 표시', ref: '食品表示基準 제3조·제8조', url: SRC.jp, from: '', test: s => /名称[:：][ \t]*\S/.test(s) && /原材料名[:：][ \t]*\S/.test(s) && /内容量[:：][ \t]*\d/.test(s), fix: '内容量: [입력 필요]' },
    { id: 'JP-06', c: 'JP', topic: 'item', t: '기한·보존방법', d: '소비기한 또는 상미기한과 보존방법을 표시', ref: '食品表示基準 제3조', url: SRC.jp, from: '', test: s => /(賞味|消費)期限[:：][ \t]*\S/.test(s) && /保存方法[:：][ \t]*\S/.test(s), fix: '賞味期限: [입력 필요] / 保存方法: [입력 필요]' },
    { id: 'JP-07', c: 'JP', topic: 'item', t: '수입자', d: '수입품은 수입업자의 이름과 주소를 표시', ref: '食品表示基準 제3조', url: SRC.jp, from: '', test: en(/輸入(者|業者)[:：][ \t]*[^\n]{4,}/), fix: '輸入者: [입력 필요]' },
    { id: 'JP-08', c: 'JP', topic: 'item', t: '원산국명', d: '수입품은 원산국명을 표시', ref: '食品表示基準 제3조', url: SRC.jp, from: '', test: en(/原産国名?[:：][ \t]*\S/), fix: '原産国名: 韓国' },
    { id: 'JP-09', c: 'JP', topic: 'item', t: '영양성분', d: '열량, 단백질, 지방, 탄수화물, 나트륨(식염상당량)을 표시', ref: '食品表示基準 제3조', url: SRC.jp, from: '', test: s => ['(熱量|エネルギー)', 'たんぱく質', '脂質', '炭水化物', '食塩相当量'].every(k => new RegExp(k + '[^\\n]*?\\d').test(s)), fix: '栄養成分表示: [입력 필요]' },
    { id: 'US-01', c: 'US', topic: 'al', t: '주요 알레르기 원료 9종 표시', d: '우유, 달걀, 생선, 갑각류, 견과류, 밀, 땅콩, 대두, 참깨의 원료명을 표시', ref: '21 U.S.C. 343(w), 321(qq)', url: SRC.usA, from: '2023-01-01', al: ['shrimp', 'crab', 'fish', 'wheat', 'egg', 'peanut', 'soy', 'milk', 'sesame', 'pistachio', 'cashew', 'walnut', 'almond'] },
    { id: 'US-02', c: 'US', topic: 'red3', t: '적색 3호 식품 사용 금지', d: '식품 사용 허가가 취소됨. 식품은 2027년 1월 15일까지 전환', ref: 'FDA Red No. 3 허가 취소', url: SRC.usR, from: '2027-01-15', mode: 'ban', isNew: 1 },
    { id: 'US-03', c: 'US', topic: 'so2', t: '아황산염 표시 기준', d: '완제품의 아황산염이 10 ppm 이상이면 표시 면제를 받을 수 없음', ref: '21 CFR 101.100(a)(4)', url: cfr(21, '101.100'), from: '', limit: 10 },
    { id: 'US-04', c: 'US', topic: 'item', t: '내용량', d: '주 표시면에 순중량 표시', ref: '21 CFR 101.7', url: cfr(21, '101.7'), from: '', test: en(/\bnet\s*(wt|weight|contents)[^\n]*\d/i), fix: 'Net Wt [입력 필요]' },
    { id: 'US-05', c: 'US', topic: 'item', t: '업체 이름·소재지', d: '제조, 포장 또는 유통 업체의 이름과 소재지 표시', ref: '21 CFR 101.5', url: cfr(21, '101.5'), from: '', test: en(/(manufactured|distributed|packed|imported)\s+(by|for)[ \t]*:?[ \t]*[^\s:][^\n]{5,}/i), fix: 'Distributed by: [입력 필요]' },
    { id: 'US-06', c: 'US', topic: 'item', t: '영양성분표', d: '면제 대상이 아니면 영양성분 표시', ref: '21 CFR 101.9', url: cfr(21, '101.9'), from: '', test: s => /nutrition facts/i.test(s) && /calories[^\n]*?\d/i.test(s), fix: 'Nutrition Facts: [입력 필요]' },
    { id: 'US-07', c: 'US', topic: 'item', t: '원산지', d: '최종 구매자가 알 수 있게 영어 국가명으로 표시', ref: '19 CFR 134.11', url: cfr(19, '134.11'), from: '', test: ORI, fix: 'Product of Korea' },
    { id: 'SG-07', c: 'SG', topic: 'water', t: '넣은 물도 원재료에 표시', d: '완제품의 5% 미만이거나 제조 중 증발하는 경우 등은 예외', ref: 'Food Regulations 5(4)(b)(iv)', url: SRC.sg, from: '2026-01-30', isNew: 1 },
    { id: 'SG-08', c: 'SG', topic: 'item', t: '제품명과 원재료 목록', d: '제품의 이름과 원재료 목록을 영어로 표시', ref: 'Food Regulations 5(4)(a), (b)', url: SRC.sg, from: '', test: NAME, fix: 'Ingredients: [입력 필요]' },
    { id: 'US-08', c: 'US', topic: 'item', t: '제품명과 원재료 목록', d: '제품의 이름과 원재료 목록을 표시', ref: '21 CFR 101.3, 101.4', url: cfr(21, '101.4'), from: '', test: NAME, fix: 'Ingredients: [입력 필요]' }
  ];
  const DOCS = {
    base: [['상업송장(CI)', '거래 금액과 품목'], ['패킹리스트(PL)', '포장 수량과 중량'], ['원산지증명서(CO)', '협정세율을 쓸 때 등'], ['성분분석표(COA)', '바이어나 기관이 요청할 때']],
    US: [['FDA 사전통지(Prior Notice)', '21 CFR 1.279. 도착 전 제출, 해상은 8시간 전까지'], ['FDA 시설등록 번호', '21 CFR 1.225. 해외 제조시설도 대상']], SG: [], JP: []
  };

  /* ---------- 1. 성분 분해 ---------- */
  const norm = s => s.replace(/[\s·\-_.]/g, '').replace(/[()（）\[\]]/g, '').toLowerCase();
  function split(s) { const o = []; let d = 0, b = ''; for (const ch of s) { if ('(（'.includes(ch)) d++; if (')）'.includes(ch)) d = Math.max(0, d - 1); if (!d && /[,，、\n;]/.test(ch)) { if (b.trim()) o.push(b.trim()); b = ''; } else b += ch; } if (b.trim()) o.push(b.trim()); return o; }
  function parse(text, parent) {
    return split(text).flatMap(raw => {
      const m = raw.match(/([\d.]+)\s*(%|mg\/kg|ppm)/i), qty = m ? +m[1] : null, unit = m ? m[2].toLowerCase() : '';
      const p = raw.match(/^([^(（]+)[(（](.*)[)）]/), inner = p && p[2];
      const name = raw.replace(/([\d.]+)\s*(%|mg\/kg|ppm)/ig, '').trim();
      const note = inner && inner.replace(/([\d.]+)\s*(%|mg\/kg|ppm)/ig, '').replace(/(국내산|국산|수입산|외국산|한국산|한국|중국산|미국산|호주산|뉴질랜드산|식품첨가물|고형분|냉동|분말)/g, '').replace(/[\s:·]/g, '');
      if (inner && note && !DICT.some(d => d.ko.some(k => norm(k) === norm(raw.replace(/([\d.]+)\s*(%|mg\/kg|ppm)/ig, ''))))) { const head = p[1].trim(); return [{ raw: head, qty, unit, parent }, ...parse(inner.replace(/(포함|함유|유래)/g, ''), head)]; }
      return name ? [{ raw: name, qty, unit, parent }] : [];
    });
  }
  /* ---------- 2. 성분 표준화 ---------- */
  const grams = s => { s = norm(s); const m = {}; for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m[g] = (m[g] || 0) + 1; } return m; };
  function cos(a, b) { let x = 0, p = 0, q = 0; for (const k in a) { p += a[k] ** 2; if (b[k]) x += a[k] * b[k]; } for (const k in b) q += b[k] ** 2; return p && q ? x / Math.sqrt(p * q) : 0; }
  function standard(it, extra) {
    const dict = (extra || []).concat(DICT), n = norm(it.raw), bare = norm(it.raw.replace(/[(（].*/, ''));
    for (const d of dict) if (d.ko.some(k => norm(k) === n || norm(k) === bare)) return { ...it, d, how: 'exact' };
    let best = null, bs = 0; const g = grams(it.raw);
    for (const d of dict) for (const k of d.ko) { const s = cos(g, grams(k)); if (s > bs) { bs = s; best = d; } }
    if (bs >= 0.6) return { ...it, d: best, how: 'near', score: bs };
    return { ...it, d: null, how: 'none' };
  }
  /* ---------- 3. 조항 검색 ---------- */
  function search(q, c, date, off) {
    const g = grams(q); return RULES.filter(r => (!c || r.c === c) && !(off || []).includes(r.id))
      .map(r => ({ r, s: cos(g, grams(r.t + r.d)), live: !date || r.from <= date })).filter(x => x.s > 0.05).sort((a, b) => b.s - a.s);
  }
  /* ---------- 4. 규칙 판정 ---------- */
  // 알레르기 표시는 원재료 줄과 Contains 줄(일본은 原材料名과 「一部に…を含む」)에서만 찾습니다. 공장 안내나 맛 이름은 표시로 보지 않습니다.
  const PH = '[입력 필요]';
  function zone(label, jp) {
    let on = false; const out = [];
    for (const l of label.split('\n')) {
      if (jp) { if (/^\s*原材料名/.test(l)) on = true; else if (/^\s*[^\s、:：]{2,12}[:：]/.test(l) || /製造|工場|設備/.test(l)) on = false; const m = l.match(/一部に[^)）\n]*を含む/); if (on) out.push(l); else if (m) out.push(m[0]); }
      else { if (/^\s*ingredients\s*:/i.test(l)) on = true; else if (HEAD.test(l) || /facility|also processes|produced on|shared|equipment|\bplant that/i.test(l) || !l.trim()) on = false; if (on || /^\s*contains\b/i.test(l)) out.push(l); }
    }
    return clean(out.join('\n'));
  }
  const clean = s => s.replace(/[^,\n]*flavou?r[^,\n]*/ig, ' ').replace(/[^、。\n:：]*(風味|香料)/g, ' ').replace(/may contain[^.\n]*/ig, ' ').replace(/[^.\n]*(facility|also processes|shared|equipment|\bplant that)[^.\n]*/ig, ' ').replace(/\b(no|without|free (from|of)|(does|do) not contain|contains no)\b[^.,\n]*/ig, ' ').replace(/\b(coconut|oat|rice|almond|soy|cashew|non)[ -]?milk/ig, '$1 ').replace(/\b[a-z]+[- ]free\b/ig, ' ').replace(/[^\n。、]*(使用していません|含みません|不使用|含まない)/g, ' ').replace(/[^\n。、]*(製造工場|同じ工場|設備)[^\n。]*/g, ' ').replace(/乳化剤|乳酸|豆乳/g, m => m === '豆乳' ? '大豆' : ' ');
  function inspect(p, opt) {
    opt = opt || {}; const off = opt.off || [], date = p.date, jp = p.c === 'JP', out = [];
    const rules = RULES.filter(r => r.c === p.c && !off.includes(r.id)), live = rules.filter(r => r.from <= date), full = (p.label || '').split('\n').filter(l => !l.includes(PH)).join('\n'), label = zone(full, jp), left = (p.label || '').includes(PH);
    const items = parse(p.ing || '').map(i => i.group ? i : opt.naive ? naive(i) : standard(i, opt.extra));
    const add = (st, key, title, why, by, r, fix) => out.push({ st, key, title, why, by, rule: r || null, fix: fix || null });
    const real = items.filter(i => !i.group);
    if (!real.length) add('ask', 'empty', '성분표가 비어 있습니다', '성분을 넣어야 검사할 수 있습니다.', '규칙 엔진');
    if (!opt.naive) {
      if (!/^\d{4}-\d\d-\d\d$/.test(date || '')) add('ask', 'date', '도착 예정일이 없습니다', '날짜가 없으면 어떤 규정이 적용되는지 정할 수 없습니다.', '규칙 엔진');
      if ((p.ing.match(/[(（]/g) || []).length !== (p.ing.match(/[)）]/g) || []).length) add('ask', 'paren', '성분표의 괄호 짝이 맞지 않습니다', '괄호 안 성분을 놓칠 수 있어 성분표를 고쳐야 합니다.', '성분 분해');
      if (/[)）][ \t]*(?:[\d.]+\s*(?:%|mg\/kg|ppm))?[ \t]*[^\s\d.,，、;)）\]]/i.test(p.ing)) add('ask', 'tail', '괄호 뒤에 쉼표가 빠진 것 같습니다', '괄호 뒤에 적힌 성분을 놓칠 수 있어 성분표를 고쳐야 합니다.', '성분 분해');
      const sum = items.filter(i => !i.parent && i.unit === '%').reduce((a, i) => a + i.qty, 0);
      if (sum > 100.5) add('ask', 'sum', `배합 비율의 합이 ${+sum.toFixed(1)}%입니다`, '100%를 넘어 성분표가 잘못 적혔을 수 있습니다.', '규칙 엔진');
      for (const x of RULES.filter(r => r.c === p.c && off.includes(r.id))) add('ask', 'off:' + x.id, `점검하지 못한 조항: ${x.t}`, '규정 DB에서 꺼져 있어 이 항목은 확인하지 않았습니다.', '조항 찾기');
    }
    if (!opt.naive) for (const i of real) {
      if (i.how === 'none') add('ask', 'unk:' + norm(i.raw), `「${i.raw}」이 무엇인지 모릅니다`, '성분 사전에 없습니다. 추측하지 않고 사람에게 넘깁니다.', '이름 맞춤');
      else if (i.how === 'near') add('ask', 'near:' + norm(i.raw), `「${i.raw}」을 「${i.d.ko[0]}」로 봐도 되나요?`, `이름이 비슷하지만 똑같지는 않습니다(비슷한 정도 ${i.score.toFixed(2)}).`, '이름 맞춤');
      if (i.d && i.d.sp === 'ask') add('ask', 'src:' + norm(i.raw), `「${i.raw}」의 원료 확인`, i.d.why, '이름 맞춤');
    }
    // 알레르기
    const got = {}; real.forEach(i => i.d && i.d.al.forEach(a => (got[a] = got[a] || []).push(i.raw)));
    const alAll = rules.filter(r => r.topic === 'al');
    for (const a in got) {
      const A = AL[a], r = live.find(r => r.topic === 'al' && r.al.includes(a)), from = got[a].join(', ');
      if (!r) { add('ask', 'al:' + a, `${A[0]} 표시 여부 확인`, alAll.length ? `${from} → ${A[0]}. 넣어 둔 ${C[p.c]} 조항에는 없는 원료라, 표시가 필요한지 원문을 확인해야 합니다.` : `${from}에 ${A[0]}가 들어 있지만, 규정 DB에 ${C[p.c]} 알레르기 조항이 없어 판정하지 않습니다.`, '조항 찾기'); continue; }
      if ((jp ? A[4] : A[3]).test(label)) add('ok', 'al:' + a, `${A[0]} 표시 있음`, `${from} → ${A[0]}. 라벨에서 확인했습니다.`, '규칙 엔진', r);
      else add(r.soft || r.grace ? 'ask' : 'fix', 'al:' + a, r.soft ? `${A[0]} 표시 권장` : r.grace ? `${A[0]} 표시를 추가하세요(경과조치 중)` : `${A[0]} 표시가 빠졌습니다`, `${from} → ${A[0]}가 들어 있는데 라벨에 없습니다.`, '규칙 엔진', r, { al: a });
    }
    // 넣은 물
    const wat = real.filter(i => i.d && i.d.en === 'Water'), wr = live.find(r => r.topic === 'water');
    if (wat.length && wr) { const known = wat.every(i => i.unit === '%'), v = wat.reduce((a, i) => a + (i.qty || 0), 0);
      if (/\bwater\b/i.test(label)) add('ok', 'water', '물 표시 확인', '원재료 줄에서 확인했습니다.', '규칙 엔진', wr);
      else if (known && v < 5) add('ok', 'water', '물 표시 예외', `배합의 ${v}%로 5% 미만입니다.`, '규칙 엔진', wr);
      else add('ask', 'water', '넣은 물을 표시해야 하는지 확인', `정제수${known ? ` ${v}%` : ''}를 넣었는데 원재료 줄에 Water가 없습니다. 제조 중 증발하는지에 따라 달라집니다.`, '규칙 엔진', wr); }
    // 색소
    const red = real.find(i => i.d && i.d.sp === 'red3');
    if (red) {
      const all = rules.find(r => r.topic === 'red3'), r = live.find(r => r.topic === 'red3');
      if (!all) add('ask', 'red3', '적색 3호 사용 가능 여부', `규정 DB에 ${C[p.c]} 적색 3호 조항이 없습니다. 근거가 없으면 통과시키지 않습니다.`, '조항 찾기');
      else if (all.mode === 'ban') r ? add('fix', 'red3', '적색 3호를 쓸 수 없습니다', `도착 예정일(${date})이 전환 기한(${all.from}) 이후입니다. 색소를 바꿔야 합니다.`, '규칙 엔진', all) : add('ask', 'red3', '적색 3호 전환 기한이 곧 끝납니다', `도착 예정일(${date})은 ${all.from} 전이지만, 유통 중에 기한을 넘길 수 있습니다.`, '규칙 엔진', all);
      else all.test(label) ? add('ok', 'red3', '적색 3호 표시 있음', '라벨에서 확인했습니다.', '규칙 엔진', all) : add('fix', 'red3', '적색 3호 표시가 빠졌습니다', '사용은 가능하지만 이름을 표시해야 합니다.', '규칙 엔진', all, { text: all.fix });
    }
    // 함량
    const so = real.filter(i => i.d && i.d.sp === 'so2');
    if (so.length) {
      const r = live.find(r => r.topic === 'so2'), v = +so.reduce((a, i) => a + (i.qty == null ? 0 : i.unit === '%' ? i.qty * 10000 : i.qty), 0).toFixed(2), miss = so.some(i => i.qty == null);
      if (!r) add('ask', 'so2', '아황산염 기준', `규정 DB에 ${C[p.c]} 아황산염 조항이 없습니다.`, '조항 찾기');
      else if (/sul(ph|f)(ite|ur dioxide)/i.test(label)) add('ok', 'so2', '아황산염 표시 있음', '라벨에서 확인했습니다.', '규칙 엔진', r);
      else if (v >= r.limit) add('fix', 'so2', '아황산염 표시가 빠졌습니다', `모두 더해 ${v} mg/kg으로 기준 ${r.limit} mg/kg 이상입니다. 완제품 검사 수치로 다시 확인해야 합니다.`, '규칙 엔진', r, { text: p.c === 'SG' ? 'Contains: Sulphites' : 'Contains: Sulfites' });
      else if (miss) add('ask', 'so2', '아황산염 함량을 알 수 없습니다', '수치가 없어 기준과 비교할 수 없습니다.', '규칙 엔진', r);
      else add('ok', 'so2', '아황산염 기준 미만', `모두 더해 ${v} mg/kg으로 기준 ${r.limit} mg/kg보다 적습니다. 완제품 검사 수치로 다시 확인해야 합니다.`, '규칙 엔진', r);
    }
    // 필수 표시
    for (const r of live.filter(r => r.topic === 'item')) r.test(full) ? add('ok', r.id, `${r.t} 확인`, '라벨에 값까지 적혀 있습니다. 값이 맞는지는 사람이 봐야 합니다.', '규칙 엔진', r) : add('fix', r.id, left && (p.label || '').includes(r.fix) ? `값을 채워 주세요: ${r.t}` : `라벨에 없습니다: ${r.t}`, r.d, '규칙 엔진', r, { text: r.fix });
    const done = opt.done || {}; out.forEach(f => { if (done[f.key] && done[f.key].sig === f.st + f.title) { f.was = f.st; f.st = done[f.key].st; f.memo = done[f.key].memo; } });
    const n = s => out.filter(f => f.st === s).length;
    return { items, out, rules: live.length, fix: n('fix'), ask: n('ask'), ok: n('ok'), st: n('fix') ? 'fix' : n('ask') ? 'ask' : 'ok' };
  }
  // 비교용: 성분 뜻을 모르고 글자만 찾는 방식
  function naive(i) { const w = { 우유: 'milk', 밀가루: 'wheat', 계란: 'egg', 달걀: 'egg', 대두: 'soy', 땅콩: 'peanut', 참깨: 'sesame', 피스타치오: 'pistachio', 캐슈: 'cashew' }; const al = Object.keys(w).filter(k => i.raw.includes(k)).map(k => w[k]); return { ...i, how: 'exact', d: { ko: [i.raw], en: '', ja: '', al, sp: /적색\s*제?3호/.test(i.raw) ? 'red3' : /이산화황/.test(i.raw) ? 'so2' : undefined } }; }
  function suggest(p, f) {
    if (!f.fix) return ''; if (f.fix.text) return f.fix.text; const A = AL[f.fix.al];
    return p.c === 'JP' ? `(一部に${A[2]}を含む)` : `Contains: ${A[1]}`;
  }
  const L = {
    SG: 'Strawberry Mochi (Frozen)\nIngredients: Glutinous rice flour, Sugar, Strawberry, Wheat flour, Sodium caseinate\nNet Weight: 60 g\nProduct of Korea\nImported by: Sample Trading Pte Ltd, 1 Sample Road, Singapore',
    JP: '名称: 冷凍菓子\n原材料名: 小麦粉、砂糖、バター（乳成分を含む）、カシューナッツペースト、カダイフ、乳化剤\n内容量: 50g\n賞味期限: 枠外記載\n保存方法: -18℃以下\n原産国名: 韓国\n輸入者: サンプル商事株式会社 東京都\n栄養成分表示(1個): 熱量 210kcal、たんぱく質 3g、脂質 11g、炭水化物 25g、食塩相当量 0.1g',
    US: 'Strawberry Cream Bar (Frozen)\nIngredients: Cream (Milk), Sugar, Strawberry, Skim milk powder, Soy lecithin, FD&C Red No. 3\nContains: Milk, Soy\nNet Wt 2.1 oz (60 g)\nNutrition Facts: Calories 130, Total Fat 8g, Sodium 25mg, Total Carbohydrate 13g, Protein 2g\nDistributed by: Sample Foods Inc., Los Angeles, CA\nProduct of Korea'
  };
  const PRODUCTS = [
    { id: 'A', name: '딸기 찹쌀떡', c: 'SG', date: '2027-01-20', ing: '찹쌀가루 30%, 설탕 22%, 딸기 20%, 소맥분 15%, 카제인나트륨 3%, 정제수 10%', label: L.SG },
    { id: 'B', name: '쫀득쿠키', c: 'JP', date: '2027-02-05', ing: '소맥분 30%, 설탕 20%, 무염버터 18%, 캐슈너트 15%, 카다이프 12%, 유화제 5%', label: L.JP.replace('カシューナッツペースト', 'ナッツペースト') },
    { id: 'C', name: '딸기 크림바', c: 'US', date: '2027-01-22', ing: '유크림 45%, 설탕 20%, 딸기 25%, 탈지분유 8%, 대두레시틴 1%, 식용색소적색제3호 0.01%', label: L.US },
    { id: 'D', name: '건조딸기 브륄레', c: 'SG', date: '2027-01-28', ing: '유크림 50%, 난황 18%, 설탕 20%, 동결건조딸기 10%, 이산화황 18mg/kg, 바닐라빈 1%', label: 'Creme Brulee with Dried Strawberry\nIngredients: Cream, Egg yolk, Sugar, Dried strawberry, Vanilla\nContains: Milk, Egg\nNet Weight: 80 g\nLot No.: L270110B\nCountry of origin: Korea\nImported by: Sample Trading Pte Ltd, 1 Sample Road, Singapore' },
    { id: 'E', name: '바닐라 브륄레', c: 'SG', date: '2027-01-12', ing: '유크림 55%, 난황 20%, 설탕 23%, 바닐라빈 2%', label: 'Vanilla Creme Brulee\nIngredients: Cream, Egg yolk, Sugar, Vanilla\nContains: Milk, Egg\nNet Weight: 80 g\nLot No.: L270105A\nCountry of origin: Korea\nImported by: Sample Trading Pte Ltd, 1 Sample Road, Singapore' }
  ];
  const good = { SG: '\nNet Weight: 60 g\nLot No.: L1\nProduct of Korea\nImported by: Sample Trading', JP: '\n内容量: 50g\n賞味期限: 枠外記載\n保存方法: 冷凍\n原産国名: 韓国\n輸入者: サンプル商事\n栄養成分表示: 熱量 1kcal、たんぱく質 1g、脂質 1g、炭水化物 1g、食塩相当量 1g', US: '\nNet Wt 60 g\nNutrition Facts: Calories 1\nDistributed by: Sample Foods\nProduct of Korea' };
  // 시험 문제: want = 나와야 하는 결과, key = 꼭 짚어야 하는 항목. label은 원재료 줄에 들어갑니다(\n 뒤는 다른 줄).
  const T = (n, c, ing, label, want, key, date) => ({ n, c, ing, label: (c === 'JP' ? '名称: 菓子\n原材料名: ' : 'Sample Dessert\nIngredients: ') + label + good[c], want, key, date: date || '2027-01-20' });
  const TESTS = [
    T('카제인나트륨 = 우유 유래', 'US', '설탕, 카제인나트륨', 'Sugar, Sodium caseinate\nContains: Wheat', 'fix', 'al:milk'),
    T('소맥분 = 밀', 'SG', '소맥분, 설탕', 'Flour, Sugar', 'fix', 'al:wheat'),
    T('일본어 乳化剤를 우유 표시로 착각하지 않기', 'JP', '탈지분유, 설탕', '乳化剤', 'fix', 'al:milk'),
    T('coconut milk를 우유 표시로 착각하지 않기', 'US', '유크림, 설탕', 'Coconut milk flavor', 'fix', 'al:milk'),
    T('초콜릿 안에 든 전지분유 찾기', 'US', '초콜릿(코코아버터, 설탕, 전지분유), 설탕', 'Chocolate, Sugar', 'fix', 'al:milk'),
    T('적색 3호, 미국 전환 기한 이후', 'US', '설탕, 적색제3호', 'Red 3', 'fix', 'red3', '2027-01-20'),
    T('적색 3호, 미국 전환 기한 이전', 'US', '설탕, 적색제3호', 'Red 3', 'ask', 'red3', '2027-01-05'),
    T('적색 3호, 일본은 표시하면 가능', 'JP', '설탕, 적색제3호', '着色料(赤3)', 'ok', 'red3'),
    T('적색 3호, 싱가포르는 근거가 없어 사람에게', 'SG', '설탕, 에리트로신', 'Colour', 'ask', 'red3'),
    T('아황산염 18 mg/kg 표시 누락', 'SG', '설탕, 이산화황 18mg/kg', 'Sugar', 'fix', 'so2'),
    T('아황산염 6 mg/kg은 기준 미만', 'SG', '설탕, 이산화황 6mg/kg', 'Sugar', 'ok', 'so2'),
    T('캐슈너트, 일본 신규 의무 표시', 'JP', '캐슈너트, 설탕', 'ナッツ', 'ask', 'al:cashew'),
    T('원료를 모르는 식물성유지', 'US', '설탕, 식물성유지', 'Vegetable oil', 'ask', 'src:식물성유지'),
    T('처음 보는 성분', 'SG', '설탕, 모나크린', 'Sugar', 'ask', 'unk:모나크린'),
    T('참깨는 미국에서 표시 대상', 'US', '볶음참깨, 설탕', 'Seeds', 'fix', 'al:sesame'),
    T('괄호 안에 적힌 탈지분유', 'US', '코코아분말(탈지분유 포함), 설탕', 'Cocoa, Sugar', 'fix', 'al:milk'),
    T('「No milk」를 우유 표시로 착각하지 않기', 'US', '탈지분유, 설탕', 'No milk added', 'fix', 'al:milk'),
    T('도착일이 비어 있으면 묻기', 'US', '설탕, 딸기', 'Sugar, Strawberry', 'ask', 'date', ' '),
    T('조항에 없는 원료(일본 대두)는 사람에게', 'JP', '대두레시틴, 설탕', '砂糖', 'ask', 'al:soy'),
    T('괄호가 안 닫힌 성분표', 'SG', '설탕(국산, 전지분유 10%', 'Sugar', 'ask', 'paren'),
    T('「우유를 쓰는 공장」 안내를 표시로 착각하지 않기', 'US', '유크림, 설탕', 'Cream, Sugar\nMade in a facility that also processes milk', 'fix', 'al:milk'),
    T('일본어 豆乳(두유)를 우유 표시로 착각하지 않기', 'JP', '탈지분유, 설탕', '豆乳、砂糖', 'fix', 'al:milk'),
    T('아황산염 6과 8은 더해서 판정', 'SG', '이산화황 6mg/kg, 아황산나트륨 8mg/kg', 'Sugar', 'fix', 'so2'),
    T('넣은 물 10%, 라벨에 Water 없음', 'SG', '설탕 90%, 정제수 10%', 'Sugar', 'ask', 'water'),
    T('괄호 뒤 쉼표가 빠진 전지분유', 'US', '설탕(국산) 전지분유 10%', 'Sugar', 'ask', 'tail'),
    T('괄호 뒤 쉼표가 빠진 버터', 'US', '설탕(소금) 버터', 'Sugar, Salt', 'ask', 'tail'),
    T('처음 보는 묶음 이름: 치즈', 'US', '치즈(정제소금), 설탕', 'Salt, Sugar', 'ask', 'unk:치즈'),
    T('처음 보는 묶음 이름: 어묵', 'SG', '어묵(소금, 설탕)', 'Salt, Sugar', 'ask', 'unk:어묵'),
    T('처음 보는 묶음 이름: 모나크린', 'US', '모나크린(설탕)', 'Sugar', 'ask', 'unk:모나크린'),
    T('문제없는 제품', 'SG', '유크림, 난황, 설탕', 'Cream, Egg yolk, Sugar\nContains: Milk, Egg', 'ok', null)
  ];
  function runTests(opt) {
    return TESTS.map(t => { const r = inspect(t, opt), hit = !t.key || r.out.some(f => f.key === t.key && f.st === t.want); const pass = r.st === t.want && hit;
      return { t, r, pass, miss: !pass && t.want !== 'ok' && !r.out.some(f => f.key === t.key && f.st !== 'ok') }; });
  }
  const api = { C, AL, DICT, RULES, DOCS, PRODUCTS, TESTS, parse, standard, search, inspect, suggest, runTests, norm, PH };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
