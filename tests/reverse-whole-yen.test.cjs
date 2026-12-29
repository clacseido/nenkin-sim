const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

// Run the allocation between fixed contributions and the displayed monthly total.
const start = html.indexOf('var needNisaAndOut =');
const end = html.indexOf('var allocNote =', start);
assert.ok(start > 0 && end > start);
const plan = vm.compileFunction(html.slice(start, end) + '\nreturn {rawMonthly, plannedNisa, plannedOut, plannedNisaFV, plannedOutFV};',
  ['remainingFV', 'factor', 'factorOut', 'nisaCeil', 'nisaThisYearCeil', 'monthsThisYear',
   'nisaFactorThisYear', 'outFactorThisYear', 'mixedFactor', 'months', 'allocIdeco'],
  {parsingContext:vm.createContext({plannedTransfer:0, changedOutsideFactor:0, changedNisaFactor:0,
    transferToNisa:()=>0, allocKikin:0, allocSmall:0, $:()=>null})});

function verify(target, rate, nisaCap, thisYearCap, firstMonths) {
  const months = 36;
  const factor = Array.from({length:months},(_,m)=>(1+rate/12)**(months-1-m));
  const ideco = 8000;
  const netIdeco = factor.reduce((sum,gain,m)=>sum+(ideco-171-(m===0?2829:0))*gain,0);
  const weight = factor.reduce((sum,v)=>sum+v,0);
  const first = factor.slice(0,firstMonths).reduce((sum,v)=>sum+v,0);
  const r=plan(target-netIdeco,weight,months,nisaCap,thisYearCap,firstMonths,first,firstMonths,
    weight-first+firstMonths,months,ideco);
  function balance(amount) {
    let invested=0,cash=0;
    for(let m=0;m<months;m++){
      const nisa=Math.min(amount-ideco,m<firstMonths?thisYearCap:nisaCap);
      invested=invested*(1+rate/12)+ideco-171-(m?0:2829)+nisa;
      cash+=amount-ideco-nisa;
    }
    return invested+cash;
  }
  assert.ok(Number.isInteger(r.rawMonthly), 'monthly budget must be a whole yen amount');
  assert.ok(balance(r.rawMonthly)>=target);
  assert.ok(balance(r.rawMonthly-1)<target);
  assert.equal(Math.round(r.plannedNisaFV+r.plannedOutFV+netIdeco),Math.round(balance(r.rawMonthly)));
  return r;
}

test('a displayed monthly budget still funds the goal when entered by hand',()=>{
  const r=verify(1000000,0,100000,100000,0);
  assert.equal(r.rawMonthly,28028);
  assert.equal(r.plannedNisa,20028);
  assert.equal(r.plannedOut,0);
});
test('exact yen and a one-yen increase across the NISA allocation boundary',()=>{
  const exact=verify(999987,0,20027,20027,0);
  assert.equal(exact.rawMonthly,28027);
  assert.equal(exact.plannedOut,0);
  const higher=verify(999988,0,20027,20027,0);
  assert.equal(higher.rawMonthly,28028);
  assert.equal(higher.plannedOut,1);
});
test('future value uses the same whole-yen budget with a partial first year and cash overflow',()=>{
  for(const cap of [0,10000,100000])verify(1000000,.03,cap,Math.min(cap,2000),5);
});

test('monthly total stays integral with seven months of exhausted NISA allowance',()=>{
  const result=verify(1000000,0,100000,0,7);
  assert.equal(result.rawMonthly,28028);
});
