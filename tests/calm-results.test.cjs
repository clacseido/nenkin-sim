const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const main=html.match(/        var animateNum = function \(el, value, suffix, prefix\) \{[\s\S]*?\n        \};/)[0];
const cues=html.match(/        if \(!window.MutationObserver\) return;\n        var pc = [^\n]*\n        var resultSelector[\s\S]*?(?=      \}\)\(\);)/)[0];
function sample(mobile=false,reduced=false) {
  const attrs=new Map(),classes=new Set(mobile?['ms-val']:[]),timers=new Map();
  let mutated,tick=0,next=0;
  const el={nodeType:1,textContent:'約1億9,999万9,999円',classList:classes,
    closest(s){return s==='[hidden]'?null:this;},
    setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);}
  };
  classes.remove=classes.delete.bind(classes); classes.contains=classes.has.bind(classes);
  const fakeSetTimeout=(fn,delay)=>{let id=++next;timers.set(id,{fn,when:tick+delay});return id;};
  function advance(ms){
    const until=tick+ms;
    while(true) {
      const item=[...timers].sort((a,b)=>a[1].when-b[1].when)[0];if (!item||item[1].when>until) break;
      tick=item[1].when;timers.delete(item[0]);item[1].fn();
    }
    tick=until;
  }
  const c={document:{querySelectorAll:()=>[el]},window:{MutationObserver:true,matchMedia:query=>({matches:query.includes("min-width") ? !mobile : reduced})},
    MutationObserver:class{constructor(f){mutated=f;}observe(){}},setTimeout:fakeSetTimeout,clearTimeout:id=>timers.delete(id)};
  vm.runInNewContext('(function(){'+cues+'})();',c);
  return {attrs,classes,advance,change(text){el.textContent=text;mutated([{target:el}]);}};
}
test('numbers render final values immediately, preserving explicit zero and unavailable result',()=>{
  const c=vm.createContext({fmtHTML:v=>String(v)});vm.runInContext(main,c);
  const el={}; c.animateNum(el,25000000,'円','約');
  assert.equal(el.innerHTML,'約25000000円');
  c.animateNum(el,0,'円'); assert.equal(el.innerHTML,'0円');
  c.animateNum(el,null); assert.equal(el.textContent,'計算できません');
});
test('a series of operations settles once after 160 ms, showing the net direction without a bounce',()=>{
  const k=sample();
  k.change('約2億1万0,001円');
  k.advance(85); assert.equal(k.attrs.get('data-arrow'),undefined);
  k.change('約2億0,001円');
  k.advance(159); assert.equal(k.classes.has('num-anim'),false);
  k.advance(1); assert.equal(k.attrs.get('data-arrow'),'▲');
  assert.equal(k.classes.has('num-anim'),true);
  k.advance(260); assert.equal(k.classes.has('num-anim'),false);
  k.change('目標額を確認');k.advance(160);assert.equal(k.attrs.get('data-arrow'),undefined);
  assert.doesNotMatch(html,/\.num-anim\s*\{[^}]*transform/);
});
test('no highlight after returning to the original value, or with reduced motion',()=>{
  const k=sample();
  k.change('約2億1万0,001円');k.advance(50);k.change('約1億9,999万9,999円');k.advance(220);
  assert.equal(k.classes.has('num-anim'),false);assert.equal(k.attrs.size,0);
  const quiet=sample(true,true);
  quiet.change('約2億1万0,001円');quiet.advance(220);
  assert.equal(quiet.classes.has('num-anim'),false);assert.equal(quiet.attrs.size,0);
});

test('negative tax differences retain the correct direction, including sign crossings',()=>{
  const k=sample();
  k.change('約−2万1000円');k.advance(160);assert.equal(k.attrs.get('data-arrow'),'▼');
  k.change('約-1万9230円');k.advance(160);assert.equal(k.attrs.get('data-arrow'),'▲');
  k.change('約1万9230円');k.advance(160);assert.equal(k.attrs.get('data-arrow'),'▲');
});
