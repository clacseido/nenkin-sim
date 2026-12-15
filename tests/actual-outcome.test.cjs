const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function between(a,b) {
  const i=html.indexOf(a),j=html.indexOf(b,i+a.length);
  assert.ok(i>=0 && j>i);
  return html.slice(i,j);
}
function setup(){
  const result={};
  const ctx=vm.createContext({$:id=>{assert.equal(id,'rActualOutcome');return result;},fmt:n=>Math.round(n).toLocaleString('ja-JP')});
  vm.runInContext(between('function monthlyLivingHeadroom(', '        function isValidShortfallTarget('),ctx);
  return {result, draw:ctx.renderActualOutcome};
}
test('entered amount visibly shows monthly headroom using the existing inflation basis',()=>{
  const {result,draw}=setup();
  draw(true,true,242400,2,.02);
  assert.ok(!result.hidden);
  assert.match(result.textContent,/受取時の税金を引く前.*毎月の余裕生活費は約10,000円/);
});
test('shortfall is cumulative and a small positive shortfall never reads as zero',()=>{
  const {result,draw}=setup();
  draw(true,true,-25000,30,0);
  assert.match(result.textContent,/老後資金の目標まで、あと約25,000円足りません/);
  draw(true,true,-.2,30,0);
  assert.match(result.textContent,/老後資金の目標まで、あと約1円足りません/);
});
test('matching target and an invalid target have different messages',()=>{
  const {result,draw}=setup();
  draw(true,true,0,30,0);
  assert.match(result.textContent,/目標額に届く/);
  draw(true,false,10000,30,0);
  assert.match(result.textContent,/目標額を入力すると/);
});
test('explicit zero may be shown; clearing the amount hides stale feedback',()=>{
  const {result,draw}=setup();
  draw(true,true,0,30,0);
  assert.ok(!result.hidden);
  draw(false,true,10000,30,0);
  assert.ok(result.hidden);
  assert.equal(result.textContent,'');
});
test('renderer is by the actual slider and consumes the already-computed before-tax gap',()=>{
  const control=between('id="rActualRange"', '            <div class="field">');
  assert.match(control,/id="rActualOutcome"/);
  assert.match(html,/var difference = outlook - target;/);
  assert.match(html,/renderActualOutcome\(hasActual, targetValid, difference, periodYears, state.inflation\);/);
});
