const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('reverse target says which amounts are subtracted from total spending',()=>{
  assert.match(html,/<label for="rTarget">老後の目標額（貯蓄・退職金を引いた後）<\/label>/);
  assert.match(html,/aria-label="老後の目標額（貯蓄・退職金を引いた後・スライダー）"/);
  assert.match(html,/老後に使うお金から貯蓄と退職金を引いた額を入れてください/);
  assert.match(html,/年金でまかなえる分は、このあと差し引きます/);
  assert.doesNotMatch(html,/初期値はステップ1の支出総額/);
});
test('handoff, reverse and print keep their amount calculation and matching copy',()=>{
  assert.match(html,/rTargetEl\.value = Math\.round\(e\.target\);/);
  assert.match(html,/var target = Math\.max\(0, gross - savings\);/);
  assert.match(html,/var shortfall = Math\.max\(0, target - base - paidAt65\);/);
  assert.match(html,/row\('老後の目標額（貯蓄・退職金を引いた後）', val\('rTarget'\)/);
});
