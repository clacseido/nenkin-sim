const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.match(/<script id="couplePensionComparisonScript">([\s\S]*?)<\/script>/)[1];
const {cashPlan,pensionAt65Anchor,validAge}=vm.runInNewContext(source.replace("const host = document.getElementById('couplePensionComparison');",'return {cashPlan,pensionAt65Anchor,validAge};'));
const settings={savings:0,living:250000,horizonMonths:96,inflation:0,pensionGrowth:0,loan:0,loanMonths:0,care:0,monthly:30000,accumulationMonths:240};
test('both cases share the same retirement months, preserving the total and applying the age gap once',()=>{
 const base=pensionAt65Anchor(180000,80000,-3,[780,780],.004), chosen=pensionAt65Anchor(180000,80000,-3,[780,840],.004);
 assert.equal(base[0].start,0);assert.equal(base[1].start,36);assert.equal(chosen[1].start,96);
 const r1=cashPlan(settings,base),r2=cashPlan(settings,chosen);
 assert.equal(r1.retirementNeed,9600000);assert.equal(r2.retirementNeed,14400000);
 assert.equal(r1.additionalMonthly,40000);assert.equal(r2.additionalMonthly,60000);
 assert.equal(r1.shortage,2400000);assert.equal(r2.shortage,7200000);
 assert.equal(r1.bothMonthly,180000);assert.equal(Math.round(r2.bothMonthly),213600);
});
test('the shortage is a cash trough and does not assume later pension can pay earlier bills',()=>{
 const o={...settings,savings:50,living:100,horizonMonths:4,monthly:85,accumulationMonths:2};
 const base=[{start:0,amount:40},{start:2,amount:20}], chosen=[{start:0,amount:40},{start:3,amount:21}];
 assert.equal(cashPlan(o,base).additionalMonthly,75);
 assert.equal(cashPlan(o,chosen).additionalMonthly,85);
 assert.equal(cashPlan(o,chosen).shortage,0);
 assert.equal(cashPlan({...o,monthly:84},chosen).firstShort,3);
 assert.equal(cashPlan({...o,monthly:84},chosen).shortage,1);
 const gap=cashPlan(o,[{start:1,amount:250},{start:1,amount:0}]);
 assert.equal(gap.retirementNeed,50);assert.equal(gap.additionalMonthly,25);
});
test('unentered actual savings suppresses shortage and explicit zero reports it; retirement assets counted once',()=>{
 const pair=pensionAt65Anchor(180000,80000,-3,[780,840],.004);
 assert.equal(cashPlan({...settings,monthly:null},pair).shortage,null);
 assert.equal(cashPlan({...settings,savings:2400000,monthly:0},pair).shortage,12000000);
 assert.equal(cashPlan({...settings,savings:2400000},pair).additionalMonthly,50000);
 assert.equal(cashPlan({...settings,savings:14400000},pair).additionalMonthly,0);
});
test('early, later, older spouse, and start-month guards',()=>{
 const pair=pensionAt65Anchor(180000,80000,3,[720,780],.004);
 assert.equal(pair[0].start,-60);assert.equal(pair[1].start,-36);
 assert.equal(pair[0].amount,76000);
 assert.equal(cashPlan({...settings,living:50000},pair).retirementNeed,0);
 for(const x of [720,779,780,792,900])assert.equal(validAge(x),true);
 for(const x of [719,781,791,901,780.5])assert.equal(validAge(x),false);
});
test('care and loan amounts are included only once; age gap control lives inside the current Step 2 preset field',()=>{
 const o={...settings,living:0,loan:10,loanMonths:2,care:50,horizonMonths:4,monthly:0,accumulationMonths:1};
 assert.equal(cashPlan(o,[{start:0,amount:0}]).retirementNeed,70);
 assert.match(html,/<label>繰上げ・繰下げ受給を試す<\/label>\s*<div id="couplePensionComparison"/);
 assert.doesNotMatch(source,/type="date"|localStorage|sessionStorage|fetch\(/);
 assert.match(source,/@media print\{:host\{display:none!important\}\}/);
});
