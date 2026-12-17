const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
function slice(start, end) {
  const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
  assert.ok(a>=0 && b>a); return html.slice(a,b);
}
function fixture() {
  class Control {
    constructor() { this.hidden=true; this.listeners={}; }
    addEventListener(type,fn) { (this.listeners[type] ||= []).push(fn); }
    dispatchEvent(ev) { for (const fn of this.listeners[ev.type]||[]) fn.call(this,ev); }
    click() { if (!this.disabled) this.dispatchEvent({type:'click'}); }
  }
  const nodes = Object.fromEntries(['estApply','step2Title','estPanel','estApplied','rTarget','rTargetSource','modeReverse'].map(id=>[id,new Control()]));
  const $ = id => nodes[id];
  const doc = {getElementById:$, body:{dataset:{}}, querySelector:sel=>sel==='.est-panel'?nodes.estPanel:null};
  const win = {__estLast:{target:60000000,inputsValid:true}};
  const calls = [];
  nodes.modeReverse.scrollIntoView=()=>calls.push('scroll');
  const ctx=vm.createContext({
    $,document:doc,window:win,rTargetEl:nodes.rTarget,calcEst:()=>win.__estLast,
    calcReverse:()=>calls.push('auto-calc'),setMode:m=>calls.push(m),
    setTimeout:fn=>fn(),CustomEvent:class {constructor(t,opts){this.type=t;this.detail=opts.detail;}}
  });
  vm.runInContext(slice('        $("estApply").addEventListener("click", function () {','        // セグメントボタン')
    +'(function () {\n'+slice("        var title = document.getElementById('step2Title');",'      })();')+'})();',ctx);
  return {nodes,calls,edit:v=>{nodes.rTarget.value=v;nodes.rTarget.dispatchEvent({type:'input'});},
    step1:(target, valid=true)=>{win.__estLast={target,inputsValid:valid}; nodes.estApply.disabled=!valid;nodes.estPanel.dispatchEvent({type:'input'});}};
}
test('manual target stays until explicit apply; then follows changes and returns to the applied amount', () => {
  const {nodes,calls,edit,step1}=fixture();
  assert.equal(nodes.rTarget.value,60000000);
  edit(150000000); step1(61000000);
  assert.equal(nodes.rTarget.value,150000000);
  nodes.estApply.click();
  assert.equal(nodes.rTarget.value,61000000);
  assert.equal(nodes.estApplied.hidden,false);
  step1(64000000); assert.equal(nodes.rTarget.value,64000000);
  assert.equal(nodes.estApplied.hidden,true);
  step1(61000000); assert.equal(nodes.rTarget.value,61000000);
  edit(0); step1(62000000); assert.equal(nodes.rTarget.value,0);
  assert.deepEqual(calls,['auto-calc','reverse','scroll','auto-calc','auto-calc']);
});
test('invalid Step 1 cannot restore linkage; successful zero is a valid applied target', () => {
  const {nodes,calls,edit,step1}=fixture();
  edit(12345);
  step1(0,false);
  nodes.estApply.click();
  step1(0); assert.equal(nodes.rTarget.value,12345);
  nodes.estApply.click(); assert.equal(nodes.rTarget.value,0);
  step1(.3); assert.equal(nodes.rTarget.value,0);
  step1(2.3); assert.equal(nodes.rTarget.value,2);
  assert.deepEqual(calls,['auto-calc','reverse','scroll','auto-calc']);
});
test('editing Step 2 removes the prior manual-apply notice', () => {
  const {nodes,edit}=fixture();
  nodes.estApply.click(); assert.equal(nodes.estApplied.hidden,false);
  edit(12345); assert.equal(nodes.estApplied.hidden,true);
});


test('collapsed manual target keeps original ids and shows actual source switching',()=>{
  const {nodes,edit,step1}=fixture();
  assert.match(html,/<details class="income-fold" id="rTargetFold">\s*<summary>目標額を自分で設定する<\/summary>[\s\S]*?id="rTarget"[\s\S]*?id="rTargetRange"[\s\S]*?<\/details>/);
  assert.equal(nodes.rTargetSource.textContent,'ステップ1から自動反映');
  edit(60000000);assert.equal(nodes.rTargetSource.textContent,'手動設定');
  step1(61000000);assert.equal(nodes.rTarget.value,60000000);
  nodes.estApply.click();assert.equal(nodes.rTargetSource.textContent,'ステップ1から自動反映');
  assert.equal(nodes.rTarget.value,61000000);
});
