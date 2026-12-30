const E = Engine, $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const US = '\nNet Wt 2.1 oz (60 g)\nNutrition Facts: Calories 130\nDistributed by: Sample Foods Inc.\nProduct of Korea', SG = '\nNet Weight: 60 g\nLot No.: L270118\nProduct of Korea\nImported by: Sample Trading Pte Ltd';
const EX = [
  { b: '빠진 표시 찾기', name: '딸기 찹쌀떡', c: 'SG', ing: '찹쌀가루, 설탕, 딸기, 소맥분, 카제인나트륨', label: 'Strawberry Mochi\nIngredients: Glutinous rice flour, Sugar, Strawberry, Wheat flour, Sodium caseinate' + SG },
  { b: '모르면 사람에게 묻기', name: '딸기 크림 디저트', c: 'SG', ing: '유크림, 설탕, 딸기, 식물성유지', label: 'Strawberry Cream Dessert\nIngredients: Cream, Sugar, Strawberry, Vegetable oil\nContains: Milk' + SG },
  { b: '나라별 금지 성분 찾기', name: '딸기 크림바', c: 'US', ing: '유크림, 설탕, 딸기, 적색제3호', label: 'Strawberry Cream Bar\nIngredients: Cream, Sugar, Strawberry, FD&C Red No. 3\nContains: Milk' + US }
];
let n = 0, p;
const pick = i => { n = i; p = { ...EX[i], date: '2027-01-20', done: {} }; $('#ing').value = p.ing; $('#label').value = p.label; draw(); };
function draw() {
  $('#ex').innerHTML = EX.map((x, i) => `<button data-ex="${i}" class="${i === n ? 'on' : ''}"><b>${i + 1}</b>${x.b}</button>`).join('');
  $('#who').textContent = `${p.name} → ${E.C[p.c]} 수출`;
  const r = E.inspect(p, { done: p.done }), bad = r.out.filter(f => f.st !== 'ok'), memo = r.out.filter(f => f.memo);
  $('#res').innerHTML = bad.length ? bad.map(f => `<div class="card ${f.st}"><em>${f.st === 'fix' ? '고쳐야 합니다' : '사람이 확인해야 합니다'}</em><h3>${esc(f.title)}</h3><p>${esc(f.why)}</p>${f.rule ? `<p class="src">근거: <a href="${f.rule.url}" target="_blank" rel="noopener">${E.C[p.c]} ${esc(f.rule.ref)}</a></p>` : ''}${act(f)}</div>`).join('')
    : `<div class="card ok"><em>문제없음</em><h3>넣어 둔 규정에서는 걸리는 것이 없습니다</h3>${memo.map(f => `<p>담당자 확인: ${esc(f.memo)}</p>`).join('')}</div>`;
}
const act = f => f.st === 'ask' ? `<div class="act"><input id="memo" placeholder="확인한 내용" value="납품업체 자료로 해바라기유 확인"><button data-ok="${esc(f.key)}">확인했습니다</button></div>`
  : f.key === 'red3' ? '<p><b>문구로 해결되지 않습니다. 색소를 바꿔야 합니다.</b></p>'
  : f.fix ? (p.label.includes(E.suggest(p, f)) ? `<p><b>라벨의 ${E.PH}를 실제 값으로 바꿔 주세요.</b></p>` : `<div class="act"><code>${esc(E.suggest(p, f))}</code><button data-fix="${esc(f.key)}">라벨에 넣기</button></div>`) : '';
document.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.ex) pick(+d.ex);
  if (d.fix) { p.label += '\n' + E.suggest(p, E.inspect(p).out.find(f => f.key === d.fix)); $('#label').value = p.label; draw(); }
  if (d.ok) { const m = $('#memo').value.trim(), f = E.inspect(p).out.find(f => f.key === d.ok); if (!m) return $('#memo').focus(); p.done[d.ok] = { st: 'ok', memo: m, sig: f.st + f.title }; draw(); }
});
$('#ing').addEventListener('input', e => { p.ing = e.target.value; p.done = {}; draw(); });
$('#label').addEventListener('input', e => { p.label = e.target.value; draw(); });
pick(0);

const TABS = ['understand', 'structure', 'demo', 'screens'];
function show() { const k = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : TABS[0]; TABS.forEach(t => { $('#' + t).hidden = t !== k; $('#t-' + t).setAttribute('aria-selected', t === k); }); scrollTo(0, 0); }
document.querySelector('nav').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) { history.replaceState(null, '', '#' + t); show(); } });
addEventListener('hashchange', show); show();
