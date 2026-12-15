const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function block(start, next) {
  const a=html.indexOf(start), b=html.indexOf(next,a+start.length);
  assert.ok(a>=0 && b>a);
  return html.slice(a,b);
}
function harness(){
  const ids=['estOwn','estOwnApprox','estOwnUnit','estOwnClear','estOwnHeadroom'];
  const nodes=Object.fromEntries(ids.map(id=>[id,{}]));
  for(const id of ids) assert.match(html,new RegExp('id="'+id+'"'));
  const fmt=n=>Math.round(n).toLocaleString('ja-JP');
  const estLiving={value:'150000'},estPension={value:'100000'};
  const ctx=vm.createContext({$:id=>nodes[id],fmt,fmtHTML:fmt,estLiving,estPension});
  vm.runInContext(
    block('function parseNum(', '        function joinYearDigits(') +
    block('function monthlyLivingHeadroom(', '        function renderShortfallHeadline(') +
    block('function renderEstShortfall(', '        function renderEst()'),ctx
  );
  return {nodes, render:ctx.renderEstShortfall, estLiving, estPension};
}
test('Step 1 uses its own pension and savings balance, including surplus above total spending',()=>{
  const {nodes:n,render}=harness();
  const result=render({own:0,gross:30000000,savings:33600000,pensionCover:0,period:30},0);
  assert.ok(result.clear);
  assert.equal(n.estOwn.innerHTML,'0');
  assert.equal(n.estOwnHeadroom.textContent,'（毎月の余裕生活費：約10,000円）');
  assert.ok(!n.estOwnClear.hidden && !n.estOwnHeadroom.hidden && n.estOwnApprox.hidden);
});
test('Step 1 uses the same inflation-weighted period conversion',()=>{
  const {nodes:n,render}=harness();
  render({own:0,gross:1000000,savings:500000,pensionCover:742400,period:2},.02);
  assert.equal(n.estOwnHeadroom.textContent,'（毎月の余裕生活費：約10,000円）');
});
test('Exact coverage shows zero margin; a new positive shortage clears both labels',()=>{
  const {nodes:n,render}=harness();
  const model={own:0,gross:1000000,savings:500000,pensionCover:500000,period:2};
  render(model,0);
  assert.equal(n.estOwnHeadroom.textContent,'（毎月の余裕生活費：約0円）');
  render({...model,own:.2,gross:1000000.2},0);
  assert.equal(n.estOwn.innerHTML,'1');
  assert.ok(n.estOwnClear.hidden && n.estOwnHeadroom.hidden && !n.estOwnApprox.hidden);
  assert.equal(n.estOwnHeadroom.textContent,'');
});
test('Blank living cost does not clear; explicit zero is accepted',()=>{
  const {nodes:n,render,estLiving,estPension}=harness();
  const model={own:0,gross:0,savings:0,pensionCover:0,period:30};
  estLiving.value='';
  assert.ok(!render(model,0).valid && n.estOwnClear.hidden && n.estOwnUnit.hidden);
  assert.equal(n.estOwn.innerHTML,'生活費・年金額を確認');
  estLiving.value='０';
  estPension.value='0';
  assert.ok(render(model,0).clear);
  assert.ok(!n.estOwnUnit.hidden);
  estPension.value='';
  assert.ok(!render(model,0).valid && n.estOwnHeadroom.hidden);
});
