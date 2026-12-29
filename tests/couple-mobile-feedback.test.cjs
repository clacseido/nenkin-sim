const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const script=html.match(/<script id="couplePensionComparisonScript">([\s\S]*?)<\/script>/)[1];
const {coupleFeedback,couplePensionTiming}=vm.runInNewContext(script.replace("const host = document.getElementById('couplePensionComparison');",'return {coupleFeedback,couplePensionTiming};'));
const yen=n=>Math.round(n).toLocaleString('ja-JP')+'円';
const before={additionalMonthly:40000,shortage:2400000,bothMonthly:180000};
const after={additionalMonthly:60000,shortage:7200000,bothMonthly:213600};

test('couple comment uses the visible right and mobile summary figures',()=>{
 const note=coupleFeedback(before,after,'',yen);
 assert.match(note,/月40,000円 → 月60,000円/);
 assert.match(note,/2,400,000円 → 7,200,000円/);
 assert.match(note,/月180,000円 → 月213,600円/);
 assert.match(note,/年金は税引前/);
});
test('no change, zero and not-yet-calculated are not confused',()=>{
 assert.match(coupleFeedback(after,{...after},'',yen),/変わりません/);
 assert.doesNotMatch(coupleFeedback(after,{...after},'',yen),/→/);
 assert.match(coupleFeedback(before,{...after,shortage:0},'',yen),/2,400,000円 → 0円/);
 assert.match(coupleFeedback(before,{...before,shortage:null},'',yen),/入力|空欄/);
 assert.doesNotMatch(coupleFeedback(null,after,'',yen),/→/);
 assert.equal(coupleFeedback(after,null,'指定年齢を確認してください。',yen),'指定年齢を確認してください。');
});
test('mobile mini results update from the same rightPlan, and restore the original summary on close',()=>{
 assert.match(html,/id="msCoupleResults"[^>]*hidden/);
 assert.match(html,/#mobileSummary\[data-couple-preview\] > \.ms-normal/);
 assert.match(script,/main\('msCoupleResults'\)\.hidden=!active/);
 assert.ok(script.includes("main('msCoupleShortage').textContent=value ? (value.shortage!==null ? yen(value.shortage):'積立額 未入力') : '—'"));
});

const start=html.indexOf('(function mobileCalculatorFeedback()');
const owl=html.slice(start,html.indexOf('        function editingText()',start));
const d={getElementById:id=>id==='idecoZeroSavingCopy'?{content:{textContent:'今払う税金は減りません。'}}:{}};
const generic=vm.runInNewContext(owl+'return {controlInfo,moneyKey,moneyMetrics,moneyChangeNote,moneyLabels};})()',{
  document:d,window:{nenkinTaxEstimateConfirmed:()=>true,matchMedia:()=>({matches:true})}
});
const fields=[...html.matchAll(/<input\b[^>]*>/g)].map(m=>m[0])
  .filter(x=>/class="[^"]*\bmoney\b/.test(x))
  .map(x=>x.match(/\bid="([^"]+)"/)?.[1]).filter(Boolean)
  .flatMap(id=>{const m=id.match(/prefix \+ '(\w+)$/); if(!m)return [id]; return /^(?:IdecoLimit|Nisa|SmallLimit)/.test(m[1])?['r'+m[1]]:['r'+m[1],'f'+m[1]];});
function mock(id, type='text'){
 const mode=id.startsWith('est')?'estimate':id[0]==='r'?'reverse':'forward';
 const panel={id:mode==='estimate'?'estimate':mode==='reverse'?'modeReverse':'modeForward',hidden:false};
 return generic.controlInfo({id,type,tagName:'INPUT',closest:s=>s==='[hidden]'?null:panel},false);
}
test('every existing currency input has a numerical comment route, changing and unchanged',()=>{
 assert.ok(fields.length>=56);
 for(const id of fields){
  const info=mock(id);
  assert.ok(info?.moneyKey,id);
  const metrics=generic.moneyMetrics(info.moneyKey,info.mode);
  assert.ok(metrics.length && metrics.every(k=>generic.moneyLabels[k]),id);
  const old={blue:1,budget:1,shortfall:0,ideco:0};
  const next={...old};
  for(const metric of metrics){old[metric]=1000;next[metric]=2000;}
  const entry={...info,moneyBefore:JSON.stringify(old),moneyValid:true};
  assert.match(generic.moneyChangeNote(entry,JSON.stringify(next)),/→/,id);
  assert.match(generic.moneyChangeNote(entry,JSON.stringify(old)),/変わりません/,id);
  assert.match(generic.moneyChangeNote({...entry,moneyValid:false},JSON.stringify(old)),/確認/,id);
 }
});
test('existing sliders use the same numerical feedback route as their amount inputs',()=>{
 let n=0;
 for(const id of fields){
  for(const range of [id+'Range',id==='rActualMonthly'?'rActualRange':'',id==='rPaidTotal'?'rPaidRange':'']){
   if(!range||!html.includes('id="'+range+'"'))continue;
   n++;
   assert.equal(mock(range,'range')?.moneyKey,mock(id)?.moneyKey,range);
  }
 }
 assert.ok(n>=12,n);
});
test('generic iDeCo feedback explains a new zero tax saving without presenting tax as negative',()=>{
 const info=mock('rIdecoLimit');
 const b={need:20000,projected:300000,saving:1000,gap:-300000,ideco:5000,idecoSaving:1000,blue:0};
 const a={...b,saving:0,ideco:6000,idecoSaving:0};
 assert.match(generic.moneyChangeNote({...info,moneyValid:true,moneyBefore:JSON.stringify(b)},JSON.stringify(a)),/今払う税金は減りません/);
});

test('owl puts the current shortfall first, including unchanged, blank or no shortfall',()=>{
 assert.match(coupleFeedback(before,after,'',yen),/^夫婦別の試算：この受け取り方だと、老後にあと7,200,000円足りません。/);
 assert.match(coupleFeedback(after,after,'',yen),/^夫婦別の試算：.*7,200,000円足りません。/);
 assert.match(coupleFeedback(after,{...after,shortage:0},'',yen),/^夫婦別の試算：.*まかなえる見込み/);
 assert.match(coupleFeedback(null,{...after,shortage:null},'',yen),/^夫婦別の試算：.*積み立てないなら0円/);
});
test('both pensions at the first month after the horizon are labelled outside, not inside',()=>{
 const pair=[{amount:100000,start:0},{amount:113600,start:96}];
 assert.match(couplePensionTiming(pair,96).summary,/本人73歳から（この試算期間の外）/);
 assert.doesNotMatch(couplePensionTiming(pair,97).summary,/試算期間の外/);
 assert.equal(couplePensionTiming([pair[0],{amount:0,start:96}],96).label,'年金月額（税引前）');
 assert.match(couplePensionTiming([{...pair[0],start:-6},{...pair[1],start:-1}],96).summary,/64歳11か月/);
});
