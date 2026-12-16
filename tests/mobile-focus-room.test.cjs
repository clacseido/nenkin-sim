const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const h=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const a=h.indexOf('        function activeCalculatorField()'), b=h.indexOf('        var revealFrame',a);
assert.ok(a>=0&&b>a);
function env(over={}) {
  const attrs=new Set();
  const bar={getBoundingClientRect:()=>({top:745,height:155}),toggleAttribute:(n,v)=>v?attrs.add(n):attrs.delete(n),removeAttribute:n=>attrs.delete(n)};
  const field={matches:()=>true,closest:()=>true,getRootNode:()=>({}),getBoundingClientRect:()=>({top:750,bottom:806,height:56})};
  const vp={height:900,offsetTop:0,scale:1};
  const calls=[];
  const window={innerWidth:375,innerHeight:900,visualViewport:vp,scrollBy:(x,y)=>calls.push([x,y])};
  const document={activeElement:field,body:{classList:{contains:()=>false}}};
  const context={window,document,bar};
  vm.runInNewContext(h.slice(a,b),context);
  return {attrs,bar,field,vp,window,document,calls,reveal:context.revealCalculatorField};
}
test('a focused phone input scrolls just far enough to clear the results bar',()=>{
  const e=env(); e.reveal(false); assert.deepEqual(e.calls,[[0,69]]); assert.equal(e.attrs.size,0);
});
test('small keyboard viewport temporarily clears the fixed results and restores them on blur',()=>{
  const e=env();
  e.vp.height=196;e.vp.offsetTop=40;
  e.bar.getBoundingClientRect=()=>({top:53,height:155});
  e.field.getBoundingClientRect=()=>({top:170,bottom:226,height:56});
  e.reveal(true);
  assert.deepEqual(Array.from(e.attrs),['data-input-room']); assert.deepEqual(e.calls,[]);
  e.document.activeElement=null;e.reveal(false);assert.equal(e.attrs.size,0);
});
test('chat controls, desktop, pinch zoom and ordinary offscreen scrolled fields do not move',()=>{
  const e=env();
  e.field.closest=()=>null;e.reveal(true);
  e.field.closest=()=>true;e.window.innerWidth=1280;e.reveal(true);
  e.window.innerWidth=375;e.vp.scale=2;e.reveal(true);
  e.vp.scale=1;e.field.getBoundingClientRect=()=>({top:950,bottom:1006,height:56});e.reveal(false);
  assert.deepEqual(e.calls,[]);assert.equal(e.attrs.size,0);
});
test('the active input inside the spouses comparison can clear the bar too',()=>{
  const e=env();e.field.closest=()=>null;
  const host={id:'couplePensionComparison',shadowRoot:{activeElement:e.field}};
  e.document.activeElement=host;e.field.getRootNode=()=>({host});
  e.reveal(false);assert.deepEqual(e.calls,[[0,69]]);
});
