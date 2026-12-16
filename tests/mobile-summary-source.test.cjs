const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), {test}=require('node:test');
const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const from=h.indexOf('function syncModeSummary('), to=h.indexOf('\n        function sync() {',from);
assert.ok(from>0 && to>from);
function helpers(){
  const cells={msOwnCell:{style:{}},msActualCell:{},msGapCell:{}};
  const ctx=vm.createContext({document:{getElementById:id=>cells[id]}});
  vm.runInContext(h.slice(from,to),ctx);
  return {cells,ctx};
}
test('forward never shows reverse-only amounts and switching back restores their slots',()=>{
  const {cells,ctx}=helpers();
  ctx.syncModeSummary(true);
  assert.ok(cells.msActualCell.hidden && cells.msGapCell.hidden);
  assert.equal(cells.msOwnCell.style.gridColumn,'1 / -1');
  ctx.syncModeSummary(false);
  assert.ok(!cells.msActualCell.hidden && !cells.msGapCell.hidden);
  assert.equal(cells.msOwnCell.style.gridColumn,'');
  assert.match(h,/attributeFilter:\['hidden'\]/);
});
test('reverse mobile tax uses the same already calculated cumulative gross saving',()=>{
  const {ctx}=helpers();
  assert.equal(ctx.reverseSummaryTax({dataset:{cumulativeContribSaving:'12000',contribSaving:'5000'}}),12000);
  assert.equal(ctx.reverseSummaryTax({dataset:{cumulativeContribSaving:'0'}}),0);
  assert.equal(ctx.reverseSummaryTax({dataset:{contribSaving:'5000'}}),null);
  assert.match(h,/dataset\.cumulativeContribSaving = String\(savingTotal\)/);
  assert.doesNotMatch(h,/animate\(mx, 'tax', annual \* \(65 - age\)/);
});

test('mobile gap retains actual, outside-scheme and assumed outcomes without parsing text',()=>{
  const {ctx}=helpers();
  for(const [kind,label,amount] of [['outside','制度の枠外で用意',117196276],['actual-short','積立後の老後の不足額',1],['assumed-short','仮の積立での不足額',5000]]) {
    const display=ctx.reverseGapDisplay({kind,gap:amount});
    assert.equal(display.label,label);
    assert.equal(display.gap,amount);
  }
  assert.equal(ctx.reverseGapDisplay({kind:'invalid'}).text,'目標額を確認');
  assert.notEqual(ctx.reverseGapDisplay({kind:'reaches',actual:null}).label,ctx.reverseGapDisplay({kind:'reaches',actual:0}).label);
  assert.match(ctx.summaryYen(117196276),/1億1,719万.*6,276/);
  assert.equal(ctx.summaryYen(150000000),'1億5,000万円');
  assert.equal(ctx.summaryYen(0),'0円');
});
