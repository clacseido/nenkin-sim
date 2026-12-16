const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function block(start,end) {
  const i=html.indexOf(start), j=html.indexOf(end,i+start.length);
  assert.ok(i>=0 && j>i);
  return html.slice(i,j);
}
function harness(){
  const ids=['rShortfallApprox','rShortfallUnit','rShortfall','rShortfallNote','rCovered','rShortfallHeadroom'];
  const nodes=Object.fromEntries(ids.map(id=>[id,{}]));
  for(const id of ids) assert.match(html,new RegExp('id="'+id+'"'));
  const fmt=n=>Math.round(n).toLocaleString('ja-JP');
  const ctx=vm.createContext({$:id=>nodes[id],fmt,fmtHTML:fmt});
  vm.runInContext(block('function parseNum(', '        function joinYearDigits(') +
    block('function monthlyLivingHeadroom(', '        function calcReverse('),ctx);
  return {nodes, render:ctx.renderShortfallHeadline};
}
const visible=(n,key)=>!n[key].hidden;
test('zero deficit shows 0 yen plus monthly margin with no inflation',()=>{
  const {nodes:n,render}=harness();
  assert.equal(render(0,3600000,30,0,'12000000'),true);
  assert.equal(n.rShortfall.innerHTML,'0');
  assert.equal(n.rShortfallHeadroom.textContent,'（毎月の余裕生活費：約10,000円）');
  assert.ok(visible(n,'rShortfallNote') && visible(n,'rCovered') && !visible(n,'rShortfallApprox'));
});
test('two years and 2% inflation use year-one monthly living-cost equivalent',()=>{
  const {nodes:n,render}=harness();
  render(0,242400,2,.02,'１，２００');
  assert.equal(n.rShortfallHeadroom.textContent,'（毎月の余裕生活費：約10,000円）');
});
test('explicit target zero is valid, with zero margin at exact coverage',()=>{
  const {nodes:n,render}=harness();
  assert.equal(render(0,0,30,0,'0'),true);
  assert.ok(visible(n,'rShortfallNote'));
  assert.equal(n.rShortfallHeadroom.textContent,'（毎月の余裕生活費：約0円）');
});
test('positive shortage never shows achieved, including a fraction of a yen',()=>{
  const {nodes:n,render}=harness();
  render(0,3600000,30,0,'5000');
  render(.2,-.2,30,0,'5000');
  assert.equal(n.rShortfall.innerHTML,'1');
  for(const id of ['rShortfallNote','rShortfallHeadroom','rCovered']) assert.ok(!visible(n,id));
  assert.ok(visible(n,'rShortfallApprox'));
  assert.equal(n.rShortfallHeadroom.textContent,'');
});
test('blank, invalid and negative target never look achieved; valid restores the label',()=>{
  const {nodes:n,render}=harness();
  for(const value of ['', 'abc','1.2','1,2','-1']) {
    assert.equal(render(0,3600000,30,0,value),false);
    for(const id of ['rShortfallNote','rShortfallHeadroom','rCovered','rShortfallUnit']) assert.ok(!visible(n,id));
    assert.equal(n.rShortfall.innerHTML,'目標額を確認');
  }
  assert.equal(render(0,3600000,30,0,'12,000,000'),true);
  assert.ok(visible(n,'rShortfallUnit') && visible(n,'rShortfallNote'));
});
test('headline uses pension plus existing balances, not future contributions',()=>{
  assert.ok(html.includes('renderShortfallHeadline(shortfall, base + paidAt65 - target, periodYears, state.inflation, rTargetEl.value)'));
  assert.ok(html.includes('var difference = outlook - target;'));
  assert.ok(html.includes('row(\'現在の残高と年金でまかなった場合の余裕（受取税前）\', txt(\'rShortfallHeadroom\'))'));
});
test('missing target does not produce a tax-adjusted surplus',()=>{
  assert.ok(html.includes('netGapRow.hidden = !targetValid ||'));
  assert.ok(html.includes('if (netGapRow.hidden) {\n            netGap.textContent = "";'));
});

test('money formatting leaves malformed numbers intact outside a validated keyboard edit',()=>{
  const formatEl=vm.runInNewContext(block('function widthDigits(', '        function formatAll(') + '\nformatEl', {
    document: {activeElement:null}
  });
  for (const id of ['rTarget', 'estLiving', 'estPension', 'rOther']) {
    for (const value of ['1,2','1.5','-10000','−10000','１．５','−１，０００','ruby2', '9,007,199,254,740,992']) {
      const el={id,value}; formatEl(el,false); assert.equal(el.value,value);
    }
  }
  const valid={id:'rOther',value:'１，０００'};
  formatEl(valid,false); assert.equal(valid.value,'1,000');
  const regrouped={id:'rTarget',value:'1,00'};
  formatEl(regrouped,true); assert.equal(regrouped.value,'100');
});
