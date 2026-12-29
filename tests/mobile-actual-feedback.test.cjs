const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), {test}=require('node:test');
const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const a=h.indexOf('(function mobileCalculatorFeedback() {'),b=h.indexOf('      })();',a);
assert.ok(a>=0 && b>a);
const js=h.slice(a,b)+'      return {explanation,moneyKey}; })();';
function harness(e={}) {
  function events(props={}) {
    const m={};
    return Object.assign({addEventListener(n,fn,capture=false){(m[n]??=[]).push({fn,capture});},on(n,ev={},onTarget){const e={isTrusted:true,...ev}; for(const f of m[n]??[])if(f.capture)f.fn(e); if(onTarget)onTarget(); for(const f of m[n]??[])if(!f.capture)f.fn(e);}},props);
  }
  const panel={estimate:{id:''},reverse:{id:'modeReverse'},forward:{id:'modeForward'}};
  const control=(mode,id,type='text',tagName='INPUT',attrs={})=>({id,type,tagName,
    closest:s=>s==='[hidden]'?null:s==='button'?(tagName==='BUTTON'?control(mode,id,type,tagName,attrs):null):panel[mode],
    hasAttribute:n=>Object.hasOwn(attrs,n), getAttribute:n=>attrs[n]??null});
  const field=control('reverse','rActualMonthly'), range=control('reverse','rActualRange','range');
  const source={hidden:false,dataset:{},textContent:'この金額を毎月積み立てた場合（受取時の税金を引く前）：毎月の余裕生活費は約10,000円'};
  const row={hidden:true},output={textContent:'',attributes:new Set(),toggleAttribute(n,on){if(on)this.attributes.add(n);else this.attributes.delete(n);},getBoundingClientRect:()=>({height:e.noteHeight || 0})},mq={matches:true},viewport=events({height:800,offsetTop:0}),q=[];
  let pad=false;
  const estimate={dataset:{}};
  const taxes={reverse:{dataset:{}},forward:{dataset:{}}};
  const nodes={rActualOutcome:source,msActualFeedback:row,msActualFeedbackText:output,estOwn:estimate,rTaxTotal:taxes.reverse,fTotalSaving:taxes.forward};
  if(e.idle){panel.reverse.hidden=false;panel.forward.hidden=true;nodes.modeReverse=panel.reverse;nodes.modeForward=panel.forward;}
  nodes.idecoZeroSavingCopy={content:{textContent:/<template id="idecoZeroSavingCopy">([^<]+)<\/template>/.exec(h)[1]}};
  nodes.rActualMonthly={getBoundingClientRect:()=>e.budgetRect || {top:200,bottom:256,left:33,right:260,width:227,height:56}};
  if (e.launcherRect) nodes.helpFab={getBoundingClientRect:()=>e.launcherRect};
  if (e.footerRect) nodes.mobileSummary={getBoundingClientRect:()=>e.footerRect};
  if (e.stage) nodes.step2Title={getBoundingClientRect:()=>({top:e.stage.top})};
  const doc=events({querySelector:(s)=>e.stage && s==='.est-panel'?panel.estimate:null,body:{style:{setProperty(){}, removeProperty(){}},classList:{toggle(n,v){assert.equal(n,'has-mobile-actual-feedback');pad=v;}}},getElementById:id=>nodes[id]});
  const win=events({nenkinTaxEstimateConfirmed:()=>true,matchMedia:()=>mq,visualViewport:viewport,innerHeight:800,innerWidth:390});
  const helpers=vm.runInNewContext(js,{document:doc,window:win,setTimeout:f=>q.push(f)});
  const flush=()=>{while(q.length)q.shift()();};
  return {source,row,output,field,range,panel,control,doc,win,mq,viewport,flush,estimate,taxes,pad:()=>pad,explain:helpers.explanation,moneyKey:helpers.moneyKey};
}
test('reverse actual range commits once after release using the computed numerical outcome',()=>{
  const x=harness();
  x.doc.on('pointerdown',{target:x.range,pointerId:1});
  x.doc.on('input',{target:x.range});x.doc.on('change',{target:x.range});x.flush();assert.ok(x.row.hidden);
  x.doc.on('pointerup',{pointerId:2});x.flush();assert.ok(x.row.hidden);
  x.doc.on('pointerup',{pointerId:1});x.flush();assert.ok(!x.row.hidden && x.pad());
  assert.match(x.output.textContent,/積立後（受取時の税金を引く前）：.*10,000円/);
});
test('Step 1 fields, unnamed radios, and forward choices display different context',()=>{
  const x=harness();
  const living=x.control('estimate','estLivingRange','range');x.doc.on('change',{target:living});x.flush();
  assert.match(x.output.textContent,/この月額をもとに、老後に使うお金/);
  const tax=x.control('forward','','radio');tax.name='fFiling';x.doc.on('change',{target:tax});x.flush();
  assert.match(x.output.textContent,/青色申告特別控除を含めた税金/);
  const rx=x.control('reverse','rAnnuityOwnSalaryIncome');x.doc.on('change',{target:rx});x.flush();
  assert.match(x.output.textContent,/年金を受け取る人ごとに、その年の所得や保険料/);
  const dynamic=x.control('reverse','rSpouseCorpMatching','checkbox');x.doc.on('change',{target:dynamic});x.flush();
  assert.match(x.output.textContent,/iDeCoの上限は勤務先の企業年金/);
});
test('text feedback is hidden until focus and the software keyboard close',()=>{
  const x=harness();
  x.doc.activeElement=x.field;x.viewport.height=550;
  x.doc.on('input',{target:x.field});x.doc.on('change',{target:x.field});x.flush();assert.ok(x.row.hidden);
  x.doc.activeElement=null;x.doc.on('focusout');x.flush();assert.ok(x.row.hidden);
  x.viewport.height=800;x.viewport.on('resize');x.flush();assert.ok(!x.row.hidden);
});
test('cancelled slider ignores trailing change, then accepts keyboard commit',()=>{
  const x=harness();
  x.doc.on('pointerdown',{target:x.range,pointerId:1});x.doc.on('input',{target:x.range});x.doc.on('pointercancel',{pointerId:1});
  x.doc.on('change',{target:x.range});x.flush();assert.ok(x.row.hidden);
  x.doc.on('keydown',{target:x.range,key:'End'});x.doc.on('change',{target:x.range});x.flush();assert.ok(!x.row.hidden);
});
test('desktop, disabled, unrelated and synthetic inputs do not create a message',()=>{
  const x=harness();const disabled=x.control('estimate','estLiving');disabled.disabled=true;
  for(const ev of [{target:disabled},{target:x.control('elsewhere','helpInput')},{target:x.field,isTrusted:false}])x.doc.on('change',ev);
  x.flush();assert.ok(x.row.hidden);
  x.mq.matches=false;x.doc.on('change',{target:x.range});x.flush();assert.ok(x.row.hidden);
});
test('approved calculation buttons update feedback but automatic apply and navigation do not',()=>{
  const x=harness();const apply=x.control('estimate','estApply','button','BUTTON');
  x.doc.on('click',{target:apply,isTrusted:false});x.flush();assert.ok(x.row.hidden);
  x.doc.on('click',{target:x.control('estimate','','button','BUTTON',{'data-infl':'0.02'})});x.flush();
  assert.match(x.output.textContent,/物価が上がると、同じ暮らし/);
  x.doc.on('click',{target:x.control('forward','tabForward','button','BUTTON')});x.flush();assert.ok(x.row.hidden);
});
test('zero inflation and care opt-out explain the committed assumptions',()=>{
  const x=harness();
  x.doc.on('click',{target:x.control('estimate','','button','BUTTON',{'data-infl':'0'})});x.flush();
  assert.match(x.output.textContent,/物価による年金の増額も見込みません/);
  const care=x.control('estimate','estCare','checkbox');care.checked=true;
  x.doc.on('change',{target:care});x.flush();assert.match(x.output.textContent,/人数に合わせて/);
  care.checked=false;
  x.doc.on('change',{target:care});x.flush();assert.match(x.output.textContent,/足さない設定/);
});
test('clearing actual and switching layout do not restore old guidance',()=>{
  const x=harness();x.doc.on('change',{target:x.range});x.flush();assert.ok(!x.row.hidden);
  x.source.hidden=true;x.doc.on('change',{target:x.field});x.flush();assert.ok(x.row.hidden);
  x.source.hidden=false;x.doc.on('change',{target:x.range});x.flush();assert.ok(!x.row.hidden);
  x.mq.matches=false;x.win.on('resize');x.flush();x.mq.matches=true;x.win.on('resize');x.flush();assert.ok(x.row.hidden);
});
test('new notes and labels do not add navigation, and are absent from print',()=>{
  const html=h.slice(h.indexOf('id="msActualFeedback"'),h.indexOf('class="ms-row"',h.indexOf('id="msActualFeedback"')));
  assert.doesNotMatch(html,/<a\b|<button\b|tabindex|結果を見る/);
  assert.match(h,/\.mobile-summary, \.print-btn, \.mode-tabs, \.est-mode-toggle \{ display: none !important; \}/);
  assert.match(h,/id="msMonthlyLabel">老後に向けた必要月額</);assert.match(h,/ml\.textContent = '設定月額'/);
  assert.match(h,/老後に備える額/);assert.match(h,/老後の目標額との差/);
});
test('all current static calculator inputs and known dynamic controls have specific guidance',()=>{
  const x=harness();
  const inputParts=h.split('<body')[1].split('<script>')[0].match(/<(?:input|select)\b[^>]*>/gi);
  const skip=new Set(['helpInput','changelog-category']);
  const known=[];
  for(const part of inputParts){
    const m=part.match(/\b(?:id|name)="([^"]+)"/);
    if(!m || skip.has(m[1]))continue;
    const key=m[1],mode=/^(est|attr)/.test(key)?'estimate':key[0]==='r'?'reverse':'forward';
    if(!/^(est|attr|r[A-Z]|f[A-Z])/.test(key))continue;
    const desc=x.explain(key,mode);
    assert.ok(desc && !/^(老後にいくら必要か|積み立てたお金と、減る税金の目安|老後の目標に届くか)/.test(desc),key);
    known.push(key);
  }
  assert.ok(known.length>=130,known.length);
  for(const key of ['IdecoUse','IdecoLimit','IdecoLimitRange','SpouseIdeco','SpouseCorpContrib','SpouseCorpMatching','SpouseCorpOwn','CorpPension','CorpContrib','CorpOwnRange','KikinMax','KikinRange','Fuka','SmallUse','SmallLimitRange','NisaUse','NisaRemaining','NisaAnnualRemaining','NisaLimitRange']){
    for(const [prefix,mode] of [['r','reverse'],['f','forward']]){
      assert.ok(x.explain(prefix+key,mode) && !/^(積み立てたお金と、減る税金の目安|老後の目標に届くか)/.test(x.explain(prefix+key,mode)),prefix+key);
    }
  }
});

function actState(x, target, monthly, gap, explicit=true) {
  x.source.dataset.actualSnapshot = JSON.stringify([target, monthly, gap, explicit]);
  x.source.hidden = !explicit;
  x.source.textContent = 'この金額を毎月積み立てた場合（受取時の税金を引く前）：' +
    (gap < 0 ? '老後資金の目標まで、あと約' + Math.abs(gap).toLocaleString('ja-JP') + '円足りません。' : '目標額に届く計算です。');
}
test('monthly drag compares from the first input, not intermediate values; native trailing change does not overwrite',()=>{
  const x=harness();
  actState(x, 5000000, 0, -4500000);
  x.doc.on('pointerdown',{target:x.range,pointerId:4});
  x.doc.on('input',{target:x.range});actState(x,5000000,5000,-3000000);
  x.doc.on('input',{target:x.range});actState(x,5000000,10000,-1500000);
  x.flush();assert.ok(x.row.hidden);
  x.doc.on('pointerup',{pointerId:4});x.doc.on('change',{target:x.range});x.flush();
  assert.match(x.output.textContent,/月0円 → 月1万円.*足りないお金の合計が約300万円減りました.*受取時の税金を引く前.*あと約1,500,000円/);
  const msg=x.output.textContent;x.doc.on('change',{target:x.range});x.flush();
  assert.equal(x.output.textContent,msg);
});
test('blank baseline uses necessary monthly amount; equal outcome and clearing are explicit',()=>{
  const x=harness();
  actState(x,1000000,4000,-910000,false);
  x.doc.on('input',{target:x.field});actState(x,1000000,3000,-910000);x.doc.on('change',{target:x.field});x.flush();
  assert.match(x.output.textContent,/必要月額の目安（月4,000円） → 月3,000円.*見込みは変わりません/);
  x.doc.on('input',{target:x.field});actState(x,1000000,4000,-910000,false);x.doc.on('change',{target:x.field});x.flush();
  assert.match(x.output.textContent,/空欄に戻した.*月4,000円/);
});
test('increasing or decreasing across goal shows effect and current outlook; invalid or changed target never gives a delta',()=>{
  const x=harness();
  actState(x,4000000,3000,-200000);
  x.doc.on('input',{target:x.field});actState(x,4000000,4000,100000);x.doc.on('change',{target:x.field});x.flush();
  assert.match(x.output.textContent,/使えるお金の合計が約30万円増えました.*目標額に届く計算/);
  x.doc.on('input',{target:x.field});actState(x,5000000,2000,-1300000);x.doc.on('change',{target:x.field});x.flush();
  assert.doesNotMatch(x.output.textContent,/増えました|減りました/);
  x.doc.on('input',{target:x.field});x.source.dataset.actualSnapshot='';x.source.textContent='目標額を入力すると、この積立額での結果が表示されます。';
  x.doc.on('change',{target:x.field});x.flush();assert.match(x.output.textContent,/目標額を入力する/);
  assert.doesNotMatch(x.output.textContent,/増えました|減りました/);
});

function estState(x,living,age,shortage,ageValid=true) {
  x.estimate.dataset.estimateSnapshot=JSON.stringify([living,age,shortage,ageValid]);
}
test('monthly living range compares the committed value with the start of the drag',()=>{
  const x=harness(), range=x.control('estimate','estLivingRange','range');
  estState(x,160000,65,40000000);
  x.doc.on('pointerdown',{target:range,pointerId:7});
  x.doc.on('input',{target:range},()=>estState(x,165000,65,42000000));
  x.doc.on('input',{target:range},()=>estState(x,170000,65,44000000));
  x.doc.on('input',{target:x.control('estimate','estLiving'),isTrusted:false});
  x.flush();assert.ok(x.row.hidden);
  x.doc.on('pointerup',{pointerId:7});
  x.doc.on('change',{target:range});x.flush();
  assert.match(x.output.textContent,/月16万円 → 月17万円.*ステップ1.*合計が約400万円増えました/);
  const note=x.output.textContent;x.doc.on('change',{target:range});x.flush();
  assert.equal(x.output.textContent,note);
});
test('pension presets capture state before the target handler and compare only the Step 1 shortage',()=>{
  const x=harness(), b=x.control('reverse','preset70','button','BUTTON',{'data-start-age':'70'});
  estState(x,160000,65,40000000);
  x.doc.on('click',{target:b},()=>estState(x,160000,70,24000000));x.flush();
  assert.match(x.output.textContent,/65歳 → 70歳.*ステップ1.*1,600万円減りました/);
  assert.doesNotMatch(x.output.textContent,/節税|ステップ2|必要月額/);
  x.doc.on('click',{target:b},()=>estState(x,160000,70,24000000));x.flush();
  assert.doesNotMatch(x.output.textContent,/万円|→/);
});
test('text, explicit zero, invalid age/amount, and cancelling do not borrow a prior comparison',()=>{
  const x=harness(), field=x.control('estimate','estLiving'), age=x.control('estimate','estStartAgeRange','range');
  estState(x,150000,65,500000);
  x.doc.activeElement=field;
  x.doc.on('input',{target:field},()=>estState(x,0,65,0));x.doc.on('change',{target:field});x.flush();
  assert.ok(x.row.hidden); x.doc.activeElement=null;x.doc.on('focusout');x.flush();
  assert.match(x.output.textContent,/月15万円 → 月0円.*約50万円.*なくなりました/);
  x.doc.on('input',{target:age},()=>estState(x,0,75,0));x.doc.on('change',{target:age});x.flush();
  assert.doesNotMatch(x.output.textContent,/不足額|→/);
  x.doc.on('input',{target:age},()=>estState(x,0,70,50000,false));x.doc.on('change',{target:age});x.flush();
  assert.doesNotMatch(x.output.textContent,/不足額|→/);
  x.doc.on('pointerdown',{target:age,pointerId:2});
  x.doc.on('input',{target:age},()=>estState(x,0,65,0));x.doc.on('pointercancel',{pointerId:2});
  x.doc.on('change',{target:age});x.flush();assert.ok(x.row.hidden);
  x.doc.on('input',{target:field},()=>{x.estimate.dataset.estimateSnapshot='';});
  x.doc.on('change',{target:field});x.flush();assert.doesNotMatch(x.output.textContent,/万円|→/);
  x.doc.on('click',{target:x.control('forward','tabForward','button','BUTTON')});x.flush();assert.ok(x.row.hidden);
});

function taxState(x, mode, annual, ideco=0, small=0) {
  x.taxes[mode].dataset.contribFeedback=JSON.stringify([annual,ideco,small]);
  x.taxes[mode].textContent='青色控除込み 200,000円';
}
test('toggle compares only the mode-specific annual contribution reduction, including change-only events',()=>{
  const x=harness();
  const r=x.control('reverse','rIdecoUse','checkbox');
  taxState(x,'reverse',0);
  taxState(x,'forward',100000,20000);
  x.doc.on('input',{target:r});
  x.doc.on('change',{target:r},()=>taxState(x,'reverse',75000,25000));x.flush();
  assert.match(x.output.textContent,/iDeCoの掛金：月0円 → 月2万5,000円.*年約7万5,000円増えました.*年約7万5,000円/);
  assert.doesNotMatch(x.output.textContent,/20万円|累計|受取/);
  const f=x.control('forward','fSmallUse','checkbox');
  x.doc.on('change',{target:f},()=>taxState(x,'forward',145000,20000,15000));x.flush();
  assert.match(x.output.textContent,/小規模企業共済の掛金：月0円 → 月1万5,000円.*年約4万5,000円増えました/);
});
test('committed drag uses the first snapshot; cancel and consecutive operations do not reuse old tax values',()=>{
  const x=harness(),r=x.control('reverse','rSmallLimitRange','range');
  taxState(x,'reverse',45000,10000,20000);
  x.doc.on('pointerdown',{target:r,pointerId:4});
  x.doc.on('input',{target:r},()=>taxState(x,'reverse',65000,10000,30000));x.flush();assert.ok(x.row.hidden);
  x.doc.on('input',{target:r},()=>taxState(x,'reverse',85000,10000,40000));
  x.doc.on('pointerup',{pointerId:4});x.doc.on('change',{target:r});x.flush();
  assert.match(x.output.textContent,/月2万円 → 月4万円.*年約4万円増えました/);
  x.doc.on('pointerdown',{target:r,pointerId:9});
  x.doc.on('input',{target:r},()=>taxState(x,'reverse',95000,10000,45000));
  x.doc.on('pointercancel',{pointerId:9});x.doc.on('change',{target:r});x.flush();assert.ok(x.row.hidden);
  const f=x.control('forward','fIdeco');
  taxState(x,'forward',0);x.doc.on('input',{target:f},()=>taxState(x,'forward',0,5000));x.doc.on('change',{target:f});x.flush();
  assert.doesNotMatch(x.output.textContent,/年約|変更後/);
});
test('trusted keyboard shortcut that emits only synthetic input commits once at minimum',()=>{
  const x=harness(), r=x.control('forward','fIdecoRange','range');
  taxState(x,'forward',0);
  x.doc.on('keydown',{target:r,key:'ArrowUp',defaultPrevented:true},()=>{
    x.doc.on('input',{target:r,isTrusted:false},()=>taxState(x,'forward',12000,5000));
  });x.flush();
  assert.match(x.output.textContent,/月0円 → 月5,000円.*年約1万2,000円増えました/);
  const saved=x.output.textContent;x.doc.on('change',{target:r});x.flush();assert.equal(x.output.textContent,saved);
  const other=x.control('forward','fNisaRemainingRange','range');
  x.doc.on('input',{target:other});x.doc.on('change',{target:other});x.flush();assert.doesNotMatch(x.output.textContent,/年約/);
});

function moneyState(x,m,data) {
  (m==='estimate'?x.estimate:x.taxes[m]).dataset.moneyFeedback=JSON.stringify(data);
}
test('all static yen inputs, their sliders, and generated controls have money scopes, not years or months',()=>{
  const x=harness();
  const controls=[...h.matchAll(/<input\b[^>]*>/g)].map(([s])=>s);
  const known=[];
  for(const tag of controls){
    const id=/\bid="((?:est|[rf])[A-Z]\w*)"/.exec(tag)?.[1];
    if(!id)continue;
    const after=h.indexOf(tag)+tag.length;
    const monetary=/class="money"/.test(tag)||(/class="premium-input"/.test(tag)&&/^(?:<\/div>)?<span class="unit">円/.test(h.slice(after,after+100)));
    const mode=id.startsWith('est')?'estimate':id[0]==='r'?'reverse':'forward';
    if(monetary || /type="range"/.test(tag)&&!/Age|Period|Rate/.test(id)){
      assert.ok(x.moneyKey(id,mode), id); known.push(id);
    }
    if(!monetary && /JoinYear|Months|Age|Period|Rate/.test(id))assert.equal(x.moneyKey(id,mode),'',id);
  }
  for(const id of ['rNisaRemaining','rNisaAnnualRemaining','rNisaLimitRange','rIdecoLimitRange','rSmallLimitRange','rSpouseCorpContrib','rSpouseCorpOwn','rCorpContribRange','rCorpOwnRange','fSpouseCorpContrib','fSpouseCorpOwn','fCorpContribRange','fCorpOwnRange','rKikinRange','fKikinRange'])assert.ok(x.moneyKey(id,id[0]==='r'?'reverse':'forward'),id);
  assert.ok(known.length>=60,known.length);
});
test('loan, retirement, and tax fields show real scoped changes, not another field or mode',()=>{
  const x=harness();
  const report=(mode,id,before,after)=>{
    moneyState(x,mode,before);
    const t=x.control(mode,id);t.value='10,000';
    x.doc.on('input',{target:t},()=>moneyState(x,mode,after));x.doc.on('change',{target:t});x.flush();
    return x.output.textContent;
  };
  assert.match(report('estimate','estLoanMonthly',{shortfall:100000,cost:1000000},{shortfall:210000,cost:1110000}),/足りないお金の合計：10万円 → 21万円.*\n老後に使うお金の合計：100万円 → 111万円/);
  assert.match(report('reverse','rRetirement',{exit:0,net:2000000},{exit:5000,net:1995000}),/受け取るときの税金：0円 → 5,000円/);
  assert.match(report('forward','fSpouseIncome',{saving:100000,exit:0},{saving:105000,exit:100000}),/^掛金などで減る税金：年10万円 → 年10万5,000円/);
  assert.doesNotMatch(x.output.textContent,/受け取る/);
});
test('show needed monthly top-up only on the eligible savings plan, never as a promise',()=>{
  const x=harness(), field=x.field;
  moneyState(x,'reverse',{gap:-1300000, budget:5000});
  field.value='20000';
  x.doc.on('input',{target:field},()=>moneyState(x,'reverse',{gap:-500000,budget:20000,extra:1250}));
  x.doc.on('change',{target:field});x.flush();
  assert.match(x.output.textContent,/130万円不足 → 約50万円不足/);
  assert.match(x.output.textContent,/今より月約1,250円多く.*目安.*受取時の税を引く前/);
  field.value='';x.doc.on('input',{target:field},()=>moneyState(x,'reverse',{gap:0,budget:null,shortfall:750000}));x.doc.on('change',{target:field});x.flush();
  assert.match(x.output.textContent,/無理なく続けられる金額を入れて/);
  assert.doesNotMatch(x.output.textContent,/今より月/);
});
test('iDeCo-only tax estimate fixes other contributions and is shown separately from household savings',()=>{
  const x=harness(), t=x.control('forward','fIdeco');
  t.value='10,000';
  moneyState(x,'forward',{ideco:0,idecoSaving:0,saving:200000});
  x.doc.on('input',{target:t},()=>moneyState(x,'forward',{ideco:10000,idecoSaving:22000,saving:222000}));
  x.doc.on('change',{target:t});x.flush();
  assert.match(x.output.textContent,/ほかの掛金が同じなら、iDeCoに月1万円.*年約2万2,000円/);
});
test('individual early cancellation uses only own numbers; no prior result after invalid input or cancelled drag',()=>{
  const x=harness(), t=x.control('reverse','rSmallOwnCancellationOtherGain');
  t.value='－５０００';
  moneyState(x,'reverse',{ownPay:3500000,ownTax:500000,ownNet:3000000,spouseNet:100});
  x.doc.on('input',{target:t},()=>moneyState(x,'reverse',{ownPay:3500000,ownTax:400000,ownNet:3100000,spouseNet:200}));
  x.doc.on('change',{target:t});x.flush();
  assert.match(x.output.textContent,/本人の解約で増える税金：50万円 → 40万円/);
  assert.match(x.output.textContent,/本人の解約手取り：300万円 → 310万円/);
  assert.doesNotMatch(x.output.textContent,/配偶者/);
  t.value='abc';x.doc.on('input',{target:t},()=>moneyState(x,'reverse',{}));x.doc.on('change',{target:t});x.flush();
  assert.match(x.output.textContent,/入力を確認/);
  assert.doesNotMatch(x.output.textContent,/万円/);
});

test('idle guidance prompts a sustainable amount if blank and keeps saving separate from the goal',()=>{
  const x=harness({idle:true});
  moneyState(x,'reverse',{gap:0,budget:null,shortfall:3000000,ideco:10000,idecoSaving:22000});
  x.doc.on('focusout');x.flush();
  assert.match(x.output.textContent,/無理なく.*\niDeCo|無理なく.*\nほかの掛金/s);
  assert.match(x.output.textContent,/年約2万2,000円/);
  moneyState(x,'reverse',{gap:-1000000,budget:10000,shortfall:2000000,extra:4000,ideco:0});
  x.doc.on('focusout');x.flush();
  assert.match(x.output.textContent,/今より月約4,000円多く.*税を引く前/);
  x.viewport.height=450;x.viewport.on('resize');x.flush();assert.ok(x.row.hidden);
  x.viewport.height=800;x.mq.matches=false;x.win.on('resize');x.flush();assert.ok(x.row.hidden);
});
test('the real checkbox value on is not rejected as nonnumeric',()=>{
  const x=harness(), t=x.control('reverse','rIdecoUse','checkbox');t.value='on';
  moneyState(x,'reverse',{ideco:0,idecoSaving:0,saving:0});
  x.doc.on('change',{target:t},()=>moneyState(x,'reverse',{ideco:10000,idecoSaving:20000,saving:20000}));x.flush();
  assert.match(x.output.textContent,/iDeCoに月1万円.*年約2万円/);
  assert.doesNotMatch(x.output.textContent,/入力を確認/);
});

test('iDeCo zero-saving caveat is specific to an effective payment and exact zero, not a zero contribution or invalid amount',()=>{
  const a=h.indexOf('        function renderIdecoZeroSaving('), b=h.indexOf('        function spouseSavingHint(',a);
  assert.ok(a>=0 && b>a);
  const message=/<template id="idecoZeroSavingCopy">([^<]+)<\/template>/.exec(h)[1];
  const ns={rIdecoZeroSaving:{hidden:true,textContent:''},fIdecoZeroSaving:{hidden:true,textContent:''},idecoZeroSavingCopy:{content:{textContent:message}}};
  const render=vm.runInNewContext(h.slice(a,b)+'renderIdecoZeroSaving',{$:id=>ns[id]});
  for (const prefix of ['r','f']){
    const note=ns[prefix+'IdecoZeroSaving'];
    for(const [amount,saving,hidden] of [[0,0,true],[5000,16000,true],[5000,null,true],[5000,NaN,true],[5000,-1,true],[Infinity,0,true],[5000,0,false],[5000,1,true]]){
      render(prefix,amount,saving);
      assert.equal(note.hidden,hidden);
    }
    assert.match(note.textContent,/今払う税金は減りません.*iDeCoの中では税金がかかりません.*受け取るときの税金は別/);
  }
});
test('changing income to trigger zero iDeCo saving explains the distinction even when another scheme still saves tax',()=>{
  const x=harness(), t=x.control('forward','fIncome');
  t.value='0';
  moneyState(x,'forward',{ideco:5000,idecoSaving:18252,saving:130000});
  x.doc.on('input',{target:t},()=>moneyState(x,'forward',{ideco:5000,idecoSaving:0,saving:1000}));
  x.doc.on('change',{target:t});x.flush();
  assert.match(x.output.textContent,/今払う税金は減りません.*受け取るときの税金は別/);
  assert.match(x.output.textContent,/掛金などで減る税金：年13万円 → 年1,000円/);
  t.value='6000000';
  x.doc.on('input',{target:t},()=>moneyState(x,'forward',{ideco:5000,idecoSaving:18252,saving:130000}));
  x.doc.on('change',{target:t});x.flush();
  assert.doesNotMatch(x.output.textContent,/今払う税金は減りません/);
});

test('PEN-9002 savings drag or tap preserves before/after through a trailing range change',()=>{
  const x=harness(), savings=x.control('estimate','estSavingsRange','range');
  const begin=(id)=>x.doc.on('pointerdown',{target:savings,pointerId:id});
  const amount=(v)=>{savings.value=String(v);x.doc.on('input',{target:savings},()=>moneyState(x,'estimate',{shortfall:50000000-v,available:v,target:75000000-v}));};
  const end=(id)=>x.doc.on('pointerup',{target:savings,pointerId:id});
  const change=()=>x.doc.on('change',{target:savings});
  moneyState(x,'estimate',{shortfall:50000000,available:0,target:75000000});
  begin(1);amount(5000000);amount(10000000);x.flush();
  assert.ok(x.row.hidden);
  end(1);change();x.flush();
  assert.match(x.output.textContent,/老後に足りないお金の合計：5,000万円 → 4,000万円/);
  assert.match(x.output.textContent,/貯金・退職金の合計：0円 → 1,000万円/);
  // While a prior timer is still pending, the second action must use its own starting figures.
  begin(2);amount(15000000);end(2);change();
  begin(3);amount(22000000);change();end(3);change();x.flush();
  assert.match(x.output.textContent,/老後に足りないお金の合計：3,500万円 → 2,800万円/);
  const last=x.output.textContent;
  begin(4);end(4);x.flush();assert.equal(x.output.textContent,last);
});

test('PEN-9002 cancelled savings drag does not publish a false delta; trusted keyboard recovers',()=>{
  const x=harness(), savings=x.control('estimate','estSavingsRange','range');
  moneyState(x,'estimate',{shortfall:50000000,available:0,target:75000000});
  x.doc.on('pointerdown',{target:savings,pointerId:1});
  savings.value='5000000';
  x.doc.on('input',{target:savings},()=>moneyState(x,'estimate',{shortfall:45000000,available:5000000,target:70000000}));
  x.doc.on('pointercancel',{target:savings,pointerId:1});
  x.doc.on('change',{target:savings});x.flush();
  assert.ok(x.row.hidden);
  x.doc.on('keydown',{target:savings,key:'Home'});
  savings.value='0';
  x.doc.on('input',{target:savings},()=>moneyState(x,'estimate',{shortfall:50000000,available:0,target:75000000}));
  x.doc.on('change',{target:savings});x.flush();
  assert.match(x.output.textContent,/貯金・退職金の合計：500万円 → 0円/);
});

for (const [id,key,caption] of [
  ['estRetirementRange','available','貯金・退職金の合計'],
  ['estCorpRange','pension','年金でまかなう合計'],
]) test(id+' preserves exact values for a completed gesture but not a cancelled one',()=>{
  const x=harness(), range=x.control('estimate',id,'range');
  const start=(id)=>x.doc.on('pointerdown',{target:range,pointerId:id});
  const input=(value)=>{range.value=String(value);x.doc.on('input',{target:range},()=>moneyState(x,'estimate',{shortfall:0,[key]:value}));};
  const end=(type,id)=>x.doc.on(type,{target:range,pointerId:id});
  const change=()=>x.doc.on('change',{target:range});
  moneyState(x,'estimate',{shortfall:0,[key]:0});
  start(1);input(10000);input(20000);x.flush();assert.ok(x.row.hidden);
  end('pointerup',1);change();x.flush();
  assert.ok(x.output.textContent.includes(caption+'：0円 → 2万円'));
  start(2);input(30000);end('pointerup',2);change();
  start(3);input(40000);change();end('pointerup',3);change();x.flush();
  assert.ok(x.output.textContent.includes(caption+'：3万円 → 4万円'));
  start(4);input(50000);end('pointercancel',4);change();x.flush();
  assert.ok(x.row.hidden);
  x.doc.on('keydown',{target:range,key:'Home'});input(0);change();x.flush();
  assert.ok(x.output.textContent.includes(caption+'：5万円 → 0円'));
});


test('idle guidance follows the actual mobile step, not the default reverse calculation',()=>{
  const stage={top:3200}, x=harness({idle:true,stage});
  moneyState(x,'reverse',{shortfall:200000,gap:-200000,budget:null});
  x.win.on('resize');x.flush();
  assert.match(x.output.textContent,/まず、あなたの世帯に近いものを選んで/);
  assert.doesNotMatch(x.output.textContent,/無理なく続けられる/);
  stage.top=0;x.win.on('scroll');x.flush();
  assert.match(x.output.textContent,/無理なく続けられる/);
  const field=x.control('reverse','rTarget');
  x.doc.on('change',{target:field});x.flush();
  stage.top=3200;x.win.on('scroll');x.flush();
  assert.match(x.output.textContent,/まず、あなたの世帯に近いものを選んで/);
  assert.doesNotMatch(x.output.textContent,/無理なく続けられる/);
});


test('blank budget prompt waits for the field, above fixed overlays and without re-entry flicker',()=>{
  const stage={top:150}, budgetRect={left:33,right:261,width:228,height:56};
  const x=harness({idle:true,stage,budgetRect,footerRect:{top:349,height:219},
    launcherRect:{left:199,right:308,top:300,bottom:340,width:109,height:40}});
  const scroll=(top)=>{Object.assign(budgetRect,{top,bottom:top+56});x.win.on('scroll');x.flush();};
  const general=()=>assert.match(x.output.textContent,/毎月いくら備えるとよいかを試算/);
  const exact=()=>assert.match(x.output.textContent,/無理なく続けられる/);
  moneyState(x,'reverse',{shortfall:200000,gap:-200000,budget:null});
  x.win.on('resize');x.flush();
  scroll(4800);general();
  scroll(355);general();
  scroll(256);general();
  scroll(220);exact();
  scroll(240);exact();
  scroll(250);general();
  scroll(240);general();
  scroll(220);exact();
  moneyState(x,'reverse',{shortfall:200000,gap:-200000,budget:0,extra:2000});
  scroll(350);assert.match(x.output.textContent,/月約2,000円/);
});

test('second idle line reserves room before activating the blank budget prompt',()=>{
  const budgetRect={left:33,right:261,width:228,height:56,top:210,bottom:266};
  const x=harness({idle:true,noteHeight:50,budgetRect,footerRect:{top:349,height:219},
    launcherRect:{left:199,right:308,top:300,bottom:340,width:109,height:40}});
  moneyState(x,'reverse',{shortfall:200000,gap:-200000,budget:null,ideco:10000,idecoSaving:22000});
  x.win.on('resize');x.flush();
  assert.match(x.output.textContent,/毎月いくら備えるとよいかを試算/);
  assert.doesNotMatch(x.output.textContent,/iDeCo/);
  Object.assign(budgetRect,{top:150,bottom:206});x.win.on('scroll');x.flush();
  assert.match(x.output.textContent,/無理なく続けられる.*iDeCo/s);
});
