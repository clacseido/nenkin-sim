const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict'),{test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const copy=html.match(/ {10}\$\("rPeriodSync"\)\.textContent[\s\S]*?(?= {10}\$\("rMainResults"\))/)?.[0];
test('reverse display states the ordinary age span without changing period default or invalid cues',()=>{
  assert.ok(copy);
  const target={rPeriodSync:{},rPeriodBasis:{}};
  for(const [e,span] of [
    [{startAge:65,period:30},'65歳から95歳になるまで'],
    [{startAge:60,period:30},'60歳から90歳になるまで'],
    [{startAge:70,period:30},'70歳から100歳になるまで'],
    [{startAge:75,period:35},'75歳から110歳になるまで'],
    [{startAge:65,period:30,periodDefaulted:true},'65歳から95歳になるまで'],
    [{startAge:65,period:null},null],
  ]){
    vm.runInNewContext(copy,{e,periodYears:e.period,$:id=>target[id]});
    const reason='長生きに備えて、試算期間の初期設定は30年です。';
    if(span){
      const basis='通常の試算では、'+span+'の生活費と年金を比べます。';
      assert.equal(target.rPeriodBasis.textContent.slice(0,basis.length),basis);
      assert.equal(target.rPeriodBasis.textContent.slice(basis.length),e.period===30?reason:'');
    }else{
      assert.match(target.rPeriodBasis.textContent,/1〜35年/);
      assert.ok(!target.rPeriodBasis.textContent.includes(reason));
    }
    assert.equal(target.rPeriodSync.textContent,e.period===null?'受給期間を確認':e.period+'年分'+(e.periodDefaulted?'（空欄のため）':''));
  }
  assert.match(html,/<a href="#estPeriod" data-jump="estPeriod">受給期間をステップ1の「詳細設定」で再設定する<\/a>/);
  assert.match(html,/api\.calcEst\(65\)/);
});
