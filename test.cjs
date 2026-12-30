const E=require('./docs/engine.js');
for(const [n,o] of [['제안 구조',{}],['글자 찾기',{naive:1}]]){const R=E.runTests(o);console.log(n,'정답',R.filter(x=>x.pass).length+'/'+R.length,'놓침',R.filter(x=>x.miss).length);R.filter(x=>!x.pass).forEach(x=>console.log('  X',x.t.n,x.r.st,x.r.out.filter(f=>f.st!='ok').map(f=>f.key).join()))}
for(const p of E.PRODUCTS){const r=E.inspect(p);console.log(p.id,p.name,p.c,r.st,r.out.filter(f=>f.st!='ok').map(f=>f.st+' '+f.key).join(' | '));
 // 제안 문구를 붙이면 수정 필요가 사라지는지
 let q={...p};for(const f of r.out.filter(f=>f.st=='fix'&&f.fix))q.label+='\n'+E.suggest(q,f);const r2=E.inspect(q);console.log('   적용 후',r2.st,r2.out.filter(f=>f.st!='ok').map(f=>f.st+' '+f.key).join(' | '))}
console.log('검색',E.search('우유 알레르기 표시','SG').slice(0,3).map(x=>x.r.id+' '+x.s.toFixed(2)));
