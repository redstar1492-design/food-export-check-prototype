const E = Engine, $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ST = { fix: '수정 필요', ask: '사람 확인', ok: '문제없음', done: '확정 완료' }, badge = s => `<span class="b ${s === 'done' ? 'ok' : s}">${ST[s]}</span>`;
const S = { tab: 'home', id: 'A', items: structuredClone(E.PRODUCTS).map(p => ({ ...p, done: {}, docs: {}, sealed: null })), extra: [], off: [], q: '우유 알레르기 표시', qc: '', ran: null, naive: false, photo: false, log: [] };
const cur = () => S.items.find(p => p.id === S.id), run = p => E.inspect(p, { extra: S.extra, off: S.off, done: p.done }), stat = p => p.sealed ? 'done' : run(p).st;
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
const queue = () => S.items.filter(p => !p.sealed).flatMap(p => run(p).out.filter(f => f.st === 'ask').map(f => ({ p, f })));

const V = {
  home() {
    const n = s => S.items.filter(p => stat(p) === s).length;
    return `<h2>수출 건 현황</h2><p class="lead">어느 제품이 어디에서 막혀 있는지 봅니다. 행의 「검사」를 누르면 바로 들어갑니다.</p>
    <div class="stat" data-g="stat"><div><b>${n('fix')}</b>수정 필요</div><div><b>${n('ask')}</b>사람 확인</div><div><b>${n('ok')}</b>문제없음(확정 전)</div><div><b>${n('done')}</b>확정 완료</div></div>
    <div class="tw" data-g="list"><table><thead><tr><th>제품(예시)</th><th>수출국</th><th>도착 예정</th><th>상태</th><th>막힌 이유</th><th></th></tr></thead><tbody>${S.items.map(p => { const r = run(p), bad = r.out.filter(f => f.st === 'fix').concat(r.out.filter(f => f.st === 'ask')); return `<tr><td><b>${esc(p.name)}</b></td><td>${E.C[p.c]}</td><td>${p.date}</td><td>${badge(stat(p))}</td><td>${p.sealed ? '확정 ' + p.sealed : bad.length ? esc(bad[0].title) + (bad.length > 1 ? ` 외 ${bad.length - 1}건` : '') : '없음'}</td><td><button class="btn s" data-a="open" data-v="${p.id}">검사</button></td></tr>`; }).join('')}</tbody></table></div>`;
  },
  check() {
    const p = cur(), r = run(p), n = r.items.filter(i => !i.group), need = n.filter(i => i.how !== 'exact').length;
    const card = f => `<div class="fd" data-k="${esc(f.key)}"><h4>${badge(f.st)} ${esc(f.title)}</h4><p>${esc(f.why)}</p>
      <div class="m">판정: ${f.by}${f.was ? ' → 담당자 확정' : ''}${f.rule ? ` · 근거: <a href="${f.rule.url}" target="_blank" rel="noopener">${esc(f.rule.ref)}</a> · ${f.rule.from ? '시행 ' + f.rule.from : '기존 규정'}` : ' · 근거 조항 없음'}${f.memo ? ' · 메모: ' + esc(f.memo) : ''}</div>
      ${!p.sealed && f.st !== 'ok' && f.fix ? `<div class="act">${p.label.includes(E.suggest(p, f)) ? `<b>라벨 칸의 ${E.PH}를 실제 값으로 바꿔 주세요.</b>` : `<code>${esc(E.suggest(p, f))}</code><button class="btn s" data-a="apply" data-v="${esc(f.key)}">라벨에 넣고 다시 검사</button>`}</div>` : ''}
      ${!p.sealed && f.st === 'ask' ? `<div class="act"><button class="btn s" data-a="tab" data-v="queue">담당자 확인함으로</button></div>` : ''}</div>`;
    const docs = E.DOCS.base.concat(E.DOCS[p.c]), dn = docs.filter(d => p.docs[d[0]]).length;
    return `<h2>사전점검</h2><p class="lead">성분표나 라벨을 고치면 결과가 바로 다시 계산됩니다.</p><div class="two"><div data-g="input">
      <label class="f"><span>제품(예시 배합)</span><select data-i="id">${S.items.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} · ${E.C[x.c]}</option>`).join('')}</select></label>
      <div class="row"><label class="f"><span>수출국</span><select data-i="c">${Object.entries(E.C).map(([k, v]) => `<option value="${k}" ${k === p.c ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label class="f"><span>도착 예정일</span><input type="date" data-i="date" value="${p.date}"></label></div>
      ${S.photo ? `<div class="photo"><div><b>원재료 배합표</b><br>${esc(E.PRODUCTS.find(x => x.id === p.id).ing)}</div><button class="btn s p" data-a="read">글자 읽어 아래에 넣기</button> <small>시연: 비전 언어 모델 자리</small></div>` : ''}
      <label class="f"><span>국내 성분표</span><textarea rows="5" data-i="ing">${esc(p.ing)}</textarea></label><button class="btn s" data-a="photo" style="margin:-4px 0 12px">${S.photo ? '사진 닫기' : '성분표 사진에서 읽기'}</button>
      <label class="f"><span>수출용 라벨 문구</span><textarea rows="9" data-i="label">${esc(p.label)}</textarea></label></div>
      <div id="res"><div class="pipe" data-g="pipe"><div><b>1 읽기</b>성분 ${n.length}개</div><div><b>2 이름 맞춤</b>${need ? `애매 ${need}개` : '모두 연결'}</div><div><b>3 조항 찾기</b>${E.C[p.c]} ${r.rules}개</div><div><b>4 규칙 판정</b>${r.out.length}개 항목</div><div><b>5 사람 확정</b>${p.sealed ? '완료' : r.ask + '건 대기'}</div></div>
      <div class="ver" data-g="ver">${badge(stat(p))}<strong>${p.sealed ? '담당자가 확정했습니다' : r.fix ? `고칠 것 ${r.fix}건${r.ask ? `, 확인할 것 ${r.ask}건` : ''}` : r.ask ? `확인할 것 ${r.ask}건` : `넣어 둔 조항 ${r.rules}개에서는 걸리는 것이 없습니다`}</strong><span>${p.sealed ? `<button class="btn s" data-a="unseal">확정 취소</button>` : `<button class="btn p" data-a="seal" ${r.st !== 'ok' ? 'disabled' : ''}>최종 확정</button>`}</span></div>
      ${r.out.filter(f => f.st === 'fix').map(card).join('')}${r.out.filter(f => f.st === 'ask').map(card).join('')}
      <details ${r.st === 'ok' ? 'open' : ''}><summary>문제없는 항목 ${r.ok}개</summary>${r.out.filter(f => f.st === 'ok').map(card).join('')}</details>
      <details data-g="std"><summary>성분을 어떻게 이해했나 (${n.length}개)</summary><div class="tw"><table><tr><th>적힌 이름</th><th>영문</th><th>일문</th><th>알레르기 원료</th></tr>${n.map(i => `<tr><td>${esc(i.raw)}${i.parent ? `<br><small>${esc(i.parent)} 안</small>` : ''}</td><td>${i.d ? esc(i.d.en) : '모름'}</td><td>${i.d ? esc(i.d.ja) : ''}</td><td>${i.d ? i.d.al.map(a => E.AL[a][0]).join(', ') || '없음' : '사람 확인'}</td></tr>`).join('')}</table></div></details>
      <details><summary>필요한 서류 ${dn}/${docs.length}</summary><div class="chk">${docs.map(d => `<label><input type="checkbox" data-doc="${esc(d[0])}" ${p.docs[d[0]] ? 'checked' : ''}> <b>${esc(d[0])}</b> · ${esc(d[1])}</label>`).join('')}${p.c !== 'US' ? `<p class="m">${E.C[p.c]} 현지 수입 신고 절차는 원문 확인 전이라 넣지 않았습니다.</p>` : ''}</div></details></div></div>`;
  },
  queue() {
    const q = queue();
    return `<h2>담당자 확인함</h2><p class="lead">판정 근거가 부족한 건만 모입니다. 규제 대응(RA) 담당자가 확정하고 이유를 남깁니다.</p>${q.length ? q.map(({ p, f }, i) => { const unk = /^(unk|near):/.test(f.key), raw = unk && run(p).items.find(x => !x.group && E.norm(x.raw) === f.key.split(':')[1])?.raw; return `<div class="fd" ${i ? '' : 'data-g="q1"'}><h4>${badge('ask')} ${esc(p.name)} · ${E.C[p.c]} <button class="btn s" data-a="open" data-v="${p.id}">검사 화면</button></h4><p><b>${esc(f.title)}</b><br>${esc(f.why)}</p>
      ${unk ? `<div class="act"><select class="inp" style="width:auto" id="al${i}"><option value="">골라 주세요</option><option value="none">알레르기 원료 없음</option>${Object.entries(E.AL).map(([k, v]) => `<option value="${k}">${v[0]} 들어 있음</option>`).join('')}</select><input class="inp" style="flex:1 1 200px" id="m${i}" placeholder="무엇을 보고 확인했는지"><button class="btn s p" data-a="learn" data-v="${esc(raw)}" data-n="${i}">성분 사전에 등록</button></div>` : `<div class="act"><input class="inp" style="flex:1 1 220px" id="m${i}" placeholder="확인한 내용 (예: 납품업체 자료로 해바라기유 확인)"><button class="btn s p" data-a="decide" data-st="ok" data-v="${p.id}|${esc(f.key)}" data-n="${i}">통과로 확정</button><button class="btn s" data-a="decide" data-st="fix" data-v="${p.id}|${esc(f.key)}" data-n="${i}">수정 요청</button></div>`}</div>`; }).join('') : '<div class="hint">확인할 건이 없습니다. 사전점검에서 성분표에 「모나크린」처럼 처음 보는 이름을 넣어 보세요.</div>'}
      <h3 style="margin:22px 0 6px;font-size:17px">확정 기록</h3>${S.log.length ? `<div class="tw"><table>${S.log.map(l => `<tr><td>${l.t}</td><td>${l.who}</td><td>${esc(l.x)}</td></tr>`).join('')}</table></div>` : '<p class="lead">아직 없습니다.</p>'}`;
  },
  rules() {
    const hit = E.search(S.q, S.qc, null, S.off).slice(0, 5);
    const imp = r => S.items.filter(p => p.c === r.c).filter(p => { const k = o => JSON.stringify(E.inspect({ ...p, date: p.date < r.from ? r.from : p.date }, { extra: S.extra, off: o }).out.filter(f => f.st !== 'ok' && !f.key.startsWith('off:')).map(f => f.key + f.st)); return k(S.off.filter(x => x !== r.id)) !== k(S.off.concat(r.id)); });
    return `<h2>규정 DB</h2><p class="lead">판정에 쓰는 조항과 원문 링크입니다. 끄면 판정이 어떻게 달라지는지 볼 수 있습니다.</p>
      <h3 style="font-size:17px;margin-bottom:8px">최근 바뀐 규정과 영향받는 제품</h3><div class="tw" data-g="chg"><table><tr><th>나라</th><th>바뀐 내용</th><th>시행일</th><th>영향받는 제품</th></tr>${E.RULES.filter(r => r.isNew).map(r => { const a = imp(r); return `<tr><td>${E.C[r.c]}</td><td><b>${esc(r.t)}</b><br><a href="${r.url}" target="_blank" rel="noopener">${esc(r.ref)}</a></td><td>${r.from}</td><td>${a.length ? a.map(p => `<button class="btn s" data-a="open" data-v="${p.id}">${esc(p.name)}</button>`).join(' ') : '없음'}</td></tr>`; }).join('')}</table></div>
      <h3 style="font-size:17px;margin:24px 0 8px">조항 검색</h3><div class="row" data-g="find"><input class="inp" data-i="q" value="${esc(S.q)}" aria-label="검색어"><select class="inp" data-i="qc" aria-label="나라"><option value="">모든 나라</option>${Object.entries(E.C).map(([k, v]) => `<option value="${k}" ${S.qc === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div id="hits" style="margin-top:8px">${hits(hit)}</div>
      <h3 style="font-size:17px;margin:24px 0 8px">전체 조항 ${E.RULES.length}개</h3><div class="tw" data-g="all"><table><tr><th>사용</th><th>나라</th><th>조항</th><th>시행일</th></tr>${E.RULES.map(r => `<tr><td><input type="checkbox" data-rule="${r.id}" aria-label="${esc(r.t)} 사용" ${S.off.includes(r.id) ? '' : 'checked'}></td><td>${E.C[r.c]}</td><td><b>${esc(r.t)}</b> · ${esc(r.d)}<br><a href="${r.url}" target="_blank" rel="noopener">${esc(r.ref)}</a></td><td>${r.from || '기존 규정'}</td></tr>`).join('')}</table></div>`;
  },
  test() {
    const R = S.ran, P = R && R.filter(x => x.pass).length, M = R && R.filter(x => x.miss).length;
    return `<h2>정확도 시험</h2><p class="lead">답을 아는 문제 ${E.TESTS.length}개를 다시 풀립니다. 규정이나 모델을 바꿀 때마다 돌립니다. 문제는 직접 만든 가상 사례입니다.</p>
      <div class="act" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px" data-g="run"><button class="btn p" data-a="test" data-v="0">제안한 구조로 시험</button><button class="btn" data-a="test" data-v="1">글자만 찾는 방식으로 시험</button></div>
      ${R ? `<div class="stat" data-g="score"><div><b>${P}/${R.length}</b>맞힌 문제</div><div><b style="color:${M ? 'var(--fix)' : 'inherit'}">${M}건</b>놓친 문제(가장 위험)</div><div><b>${R.filter(x => x.t.want === 'ok' && x.r.st !== 'ok').length}건</b>괜히 막은 것</div><div><b>${S.naive ? '글자 찾기' : '제안 구조'}</b>시험한 방식</div></div>
      <div class="tw"><table><tr><th>문제</th><th>나라</th><th>정답</th><th>나온 답</th><th>채점</th></tr>${R.map(x => `<tr><td>${esc(x.t.n)}</td><td>${E.C[x.t.c]}</td><td>${badge(x.t.want)}</td><td>${badge(x.r.st)}</td><td>${x.pass ? '맞음' : x.miss ? '<b style="color:var(--fix)">놓침</b>' : '다름'}</td></tr>`).join('')}</table></div>` : '<div class="hint">버튼을 눌러 두 방식을 비교해 보세요.</div>'}`;
  }
};
const hits = h => h.length ? h.map(x => `<div class="fd"><h4>${esc(x.r.t)} <span class="b no">${E.C[x.r.c]}</span> <span class="b no">비슷한 정도 ${x.s.toFixed(2)}</span></h4><p>${esc(x.r.d)}</p></div>`).join('') : '<div class="hint">맞는 조항이 없습니다. 이럴 때는 판정하지 않고 사람에게 넘깁니다.</div>';
function draw() {
  const q = queue().length, N = [['home', '현황'], ['check', '사전점검'], ['queue', '담당자 확인함', q], ['rules', '규정 DB'], ['test', '정확도 시험']];
  $('#side').innerHTML = `<b>수출 규제<br>사전점검</b>${N.map(n => `<button data-a="tab" data-v="${n[0]}" class="${S.tab === n[0] ? 'on' : ''}">${n[1]}${n[2] ? `<i>${n[2]}</i>` : ''}</button>`).join('')}<small>시제품입니다. 제품과 배합은 예시이고, 규정은 일부만 넣었습니다.</small>`;
  $('#main').innerHTML = V[S.tab]();
}
const log = x => S.log.unshift({ t: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), who: '규제 담당자(예시)', x });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v, p = cur();
  if (a === 'tab') S.tab = v; if (a === 'open') { S.id = v; S.tab = 'check'; S.photo = false; }
  if (a === 'photo') S.photo = !S.photo; if (a === 'read') { p.ing = E.PRODUCTS.find(x => x.id === p.id).ing; p.sealed = null; S.photo = false; toast('사진의 글자를 성분표에 넣었습니다'); }
  if (a === 'apply') { const f = run(p).out.find(f => f.key === v); p.label += '\n' + E.suggest(p, f); toast('라벨에 넣고 다시 검사했습니다'); }
  if (a === 'seal') { p.sealed = '규제 담당자'; log(`${p.name}(${E.C[p.c]}) 최종 확정`); toast('확정했습니다'); } if (a === 'unseal') { p.sealed = null; log(`${p.name}(${E.C[p.c]}) 확정 취소`); }
  if (a === 'decide') { const [id, ...k] = v.split('|'), t = S.items.find(x => x.id === id), m = $('#m' + b.dataset.n).value.trim(); if (!m) { toast('확인한 내용을 먼저 적어 주세요'); $('#m' + b.dataset.n).focus(); return; } const f = run(t).out.find(f => f.key === k.join('|')); t.done[f.key] = { st: b.dataset.st, memo: m, sig: f.st + f.title }; log(`${t.name}: ${f.title} → ${ST[b.dataset.st]} (${m})`); toast('확정하고 기록했습니다'); }
  if (a === 'learn') { const al0 = $('#al' + b.dataset.n).value, m = $('#m' + b.dataset.n).value.trim(); if (!al0 || !m) { toast(al0 ? '무엇을 보고 확인했는지 적어 주세요' : '알레르기 원료가 있는지 먼저 골라 주세요'); return; } const al = al0 === 'none' ? '' : al0; S.extra.push({ ko: [v], en: '(담당자 등록)', ja: '(담당자 등록)', al: al ? [al] : [] }); log(`성분 사전에 「${v}」 등록: ${al ? E.AL[al][0] + ' 들어 있음' : '알레르기 원료 없음'} (${m})`); toast('사전에 등록했습니다. 다음부터는 묻지 않습니다'); }
  if (a === 'test') { S.naive = v === '1'; S.ran = E.runTests(S.naive ? { naive: 1 } : { off: S.off, extra: S.extra }); }
  draw();
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.i, p = cur();
  if (t.dataset.doc) { p.docs[t.dataset.doc] = t.checked; const s = t.closest('details').querySelector('summary'), a = [...t.closest('.chk').querySelectorAll('input')]; s.textContent = `필요한 서류 ${a.filter(x => x.checked).length}/${a.length}`; return; }
  if (t.dataset.rule) { S.off = t.checked ? S.off.filter(x => x !== t.dataset.rule) : S.off.concat(t.dataset.rule); S.items.forEach(x => x.sealed = null); S.ran = null; toast(t.checked ? '조항을 다시 켰습니다' : '조항을 껐습니다. 사전점검 결과가 바뀝니다'); draw(); return; }
  if (!k) return;
  if (k === 'q' || k === 'qc') { S[k] = t.value; $('#hits').innerHTML = hits(E.search(S.q, S.qc, null, S.off).slice(0, 5)); return; }
  if (k === 'id') { S.id = t.value; S.photo = false; draw(); return; }
  p[k] = t.value; p.sealed = null; if (k !== 'label') p.done = {};
  if (k === 'c') draw(); else { const d = document.createElement('div'); d.innerHTML = V.check(); $('#res').innerHTML = d.querySelector('#res').innerHTML; const i = document.querySelector('#side [data-v="queue"]'); i.innerHTML = `담당자 확인함${queue().length ? `<i>${queue().length}</i>` : ''}`; }
});
draw();
