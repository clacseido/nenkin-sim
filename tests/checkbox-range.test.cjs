const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),test=require('node:test');
const h=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function fn(name){
  const a=h.indexOf('function '+name+'(');
  const indent=h.slice(h.lastIndexOf('\n',a)+1,a);
  return h.slice(a,h.indexOf('\n'+indent+'}',a)+indent.length+2);
}
function sandbox(over={}){
 const c={state:{},savedContributionLimit:{},fmt:x=>String(x),document:{},...over};
 vm.createContext(c); vm.runInContext(['parseNum','setContributionUse','syncAmountRange','bindContributionRangeKeys','readForwardAmount','showForwardAmount'].map(fn).join('\n'),c);return c;
}
test('all inline scripts parse',()=>{for(const m of h.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);});
test('off and on preserve independent reverse limits, including explicit zero',()=>{
 const c=sandbox();
 for(const [plan,limit] of [['ideco',23000],['small',12500],['nisa',0]]){
  c.state[plan+'Use']=true;c.state[plan+'Limit']=limit;
  c.setContributionUse(plan,false);assert.equal(c.state[plan+'Limit'],0);
  c.setContributionUse(plan,true);assert.equal(c.state[plan+'Limit'],limit);
 }
});
test('forward control input/slider and calc use separate saved amounts with off → zero → restore',()=>{
 const el=()=>({value:'0',dataset:{},addEventListener(n,cb){this[n]=cb}}), i=el(),is=el(),m=el(),ms=el();
 i.value='62000';m.value='70000';
 const c=sandbox({fIdecoEl:i,fIdecoRange:is,fSmallEl:m,fSmallRange:ms,
   ownIdecoCapMax:()=>75000,SMALL_MAX:70000,syncUseCheckboxes(){},calcReverse(){},calcForward(){
     for(const [kind,field,range] of [['ideco',i,is],['small',m,ms]]){
      const effective=c.state[kind+'Use']?c.readForwardAmount(field):0;
      c.syncAmountRange(range,effective);c.showForwardAmount(field,effective);
     }
   }});
 const a=h.indexOf('        [[fIdecoEl, fIdecoRange,');
 const b=h.indexOf('\n\n        ["IdecoMonthlyFee"',a);
 assert.ok(a>=0&&b>a);
 vm.runInContext(h.slice(a,b),c);
 for(const [plan,input,range,amount] of [['ideco',i,is,62000],['small',m,ms,70000]]){
   c.calcForward();assert.equal(Number(input.value),0);
   input.value='0';input.input();assert.ok(!c.state[plan+'Use']);
   c.setContributionUse(plan,true); c.calcForward();
   // Zero was explicitly entered above; then use the slider to supply a positive amount.
   range.value=amount;range.input();assert.equal(Number(input.value),amount);
   c.setContributionUse(plan,false);c.calcForward();
   assert.equal(Number(range.value),0);assert.equal(Number(input.value),0);
   c.setContributionUse(plan,true);c.calcForward();
   assert.equal(Number(input.value),amount);assert.equal(Number(range.value),amount);
   c.setContributionUse(plan,false);c.calcForward();
   range.value=20000;range.input();assert.equal(c.state[plan+'Use'],true);assert.equal(Number(input.value),20000);
 }
 assert.match(fn('calcForward'),/state\.attribute === "self" && state\.smallUse \? readForwardAmount/);
 assert.match(fn('calcForward'),/state\.idecoUse \? readForwardAmount/);
});
test('NISA checkbox and money sliders render only in reverse',()=>{
 const c=sandbox({$:()=>{},useLabelTexts:()=>({ideco:'iDeCo',nisa:'NISA'}),idecoCapMax:()=>75000,nisaMonthlyCeil:()=>58793,document:{getElementById:()=>({value:40})}});
 c.state={household:'single_kokumin',nisaUse:true};
 vm.runInContext(fn('idecoCommonHTML'),c);
 assert.match(c.idecoCommonHTML('r'),/id="rNisaUse"/);
 assert.doesNotMatch(c.idecoCommonHTML('f'),/NisaUse|NisaLimit/);
});
test('automatic and manual target values are represented without rounding',()=>{
 const c=sandbox(),range={value:20000000};
 c.syncAmountRange(range,78589294,200000000);assert.equal(range.value,78589294);
 assert.match(h,/id="rTargetRange"[^>]*step="1"/);
 assert.match(fn('calcReverse'),/syncAmountRange\(targetRange, target,/);
 assert.match(h,/numEl\.dispatchEvent\(new Event\("input", \{ bubbles: true \}\)\)/);
});
test('fund slider never clips an existing contribution after iDeCo is re-enabled',()=>{
 const c=sandbox({IDECO_MAX_K1:75000,reservedIdecoForFund:()=>50000,state:{kikin:40000}});
 vm.runInContext(fn('fundInputCap'),c);assert.equal(c.fundInputCap(),40000);
 c.state.kikin=0;assert.equal(c.fundInputCap(),25000);
 assert.match(fn('bindCapAdj'),/state\.kikinMax = state\.kikin >= kikinMax2/);
});
test('keyboard skips the gap between zero and the minimum',()=>{
 const Event=class {constructor(type){this.type=type}};
 const c=sandbox({Event});let n=0;
 const r={value:0,max:70000,addEventListener(n,cb){this[n]=cb},dispatchEvent(e){assert.equal(e.type,'input');n++}};
 c.bindContributionRangeKeys(r,1000);
 r.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(r.value,1000);
 r.keydown({key:'ArrowLeft',preventDefault(){}});assert.equal(r.value,0);assert.equal(n,2);
});
test('keyboard crosses the first and second saver contribution boundary',()=>{
 const c=sandbox({Event:class {constructor(type){this.type=type}}});
 const r={value:70000,max:140000,addEventListener(n,cb){this[n]=cb},dispatchEvent(){}};
 c.bindContributionRangeKeys(r,1000,()=>70000);
 r.keydown({key:'ArrowUp',preventDefault(){}});assert.equal(r.value,71000);
 r.keydown({key:'ArrowDown',preventDefault(){}});assert.equal(r.value,70000);
});

test('four pre-filled workplace amounts keep a yen-only format across panels',()=>{
  for (const field of ['corpContrib','corpOwn','spouseCorpContrib','spouseCorpOwn']) {
    const row = h.split('\n').find(line=>line.includes('class="money"')&&line.includes('Math.round(state.'+field+')'));
    assert.ok(row,field);
    const expr = row.match(/Math\.round\(state\.\w+\)\.toLocaleString\("ja-JP"\)/)[0];
    const state = {[field]:100010000};
    assert.equal(vm.runInNewContext(expr,{state}),'100,010,000');
  }
});
