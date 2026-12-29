const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const h = fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const a=h.indexOf('        (function () {',h.indexOf('// 結果シート（印刷・PDF保存用に全情報を1枚にまとめる）'));
const b=h.indexOf('        // 生活費スライダーと金額入力の同期',a);
assert.ok(a>=0 && b>a);
function prepare({valid=true, extras=false}={}) {
  const fields = {
    fMonthlyTotal:'月6,500円', fTotalSaving:'221,457', fCumulativeSaving:'593,175',
    fYearlyTotal:'78,000', fTaxPremise:'A&B < C', fIncomeTaxSaving:'148,657',
    fResidentTaxSaving:'72,800',fTaxBlue:'197,730',fTaxContrib:'23,727',
    fTaxSpouse:'6,000',fDeductionTotal:'78,000',fPrincipalTotal:'195万0000',
    fIdecoPrincipal:'150万0000',fSmallPrincipal:'450,000',fKikinPrincipal:'120,000',
    fv0:'150万0000円',fv0gain:'0円',fv1:'170万3,350円',fv1gain:'+203,350円', fv3:'223万0039円',fv3gain:'+730,039円'
  };
  const nodes=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,{dataset:{},textContent:v}]));
  const sheet={style:{},scrollHeight:600,innerHTML:''};
  Object.assign(nodes,{modeForward:{hidden:false},printSheet:sheet});
  for(const id of ['fTaxBlueRow','fTaxContribRow','fTaxSpouseRow','fSmallRow','fKikinRow']) nodes[id]={hidden:!extras};
  const doc={title:'シミュレーター',getElementById:id=>nodes[id]||null,querySelector:()=>null};
  const events={};
  const win={nenkinTaxEstimateConfirmed:()=>true,__estLast:{inputsValid:valid}, addEventListener:(type,cb)=>events[type]=cb};
  vm.runInNewContext(h.slice(a,b),{document:doc,window:win});
  events.beforeprint();
  const result={content:sheet.innerHTML,title:doc.title};
  events.afterprint();
  assert.equal(doc.title,'シミュレーター');
  return result;
}
test('forward browser print shows its own annual, lifetime, principal and three rate values',()=>{
  const {content,title}=prepare({extras:true});
  assert.match(title,/（順算）結果シート/);
  for(const text of ['掛金分の節税（65歳まで）','約221,457円','約593,175円','195万0000円','150万0000円','170万3,350円','223万0039円','約72,800円','標準税率で概算','所得控除額','入力した手数料','A&amp;B &lt; C']) {
    assert.ok(content.includes(text),text);
  }
  assert.ok(!content.includes('ステップ2・逆算'));
  assert.ok(content.includes('上の合計に含めない'));
});
test('inactive forward settlement rows do not leak into the print view',()=>{
  const {content}=prepare();
  for(const text of ['197,730円', '約6,000円','450,000円','120,000円'])assert.ok(!content.includes(text),text);
});
test('missing Step 1 input prevents stale results from printing in forward mode too',()=>{
  const {content}=prepare({valid:false});
  assert.match(content,/入力がそろうまで試算結果は印刷できません/);
  assert.doesNotMatch(content,/221,457円|毎月の掛金合計|iDeCoの運用例/);
});
