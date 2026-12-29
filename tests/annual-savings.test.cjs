const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(process.env.ANNUAL_HTML||path.join(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+a.length));
let el={}; const c=vm.createContext({$:id=>el[id]||null,fmt:n=>Math.round(n).toLocaleString('ja-JP')});
vm.runInContext(cut('function fvFactor(','        /* ================= 世帯タイプ')+cut('function annualSavingsAt(','        function calcReverse()'),c);
const v=(p={})=>({months:24,rate:.03,thisYear:0,changed:0,smallStop:0,outInvest:false,balance:0,
 account:()=>({newSavings:0,existingChange:0}),own:{},spouse:{},nisa:0,shift:0,toNisa:0,outside:0,transfer:0,smallOwn:0,smallSpouse:0,...p});
function independent(p,t) {
 let n=0,o=0,s=0;
 for(let m=1;m<=t;m++){
  n=n*(1+p.rate/12)+p.nisa-(m<=p.thisYear?p.shift:0)+(m>p.months-p.changed?p.toNisa:0);
  o=o*(1+(p.outInvest?p.rate:0)/12)+p.outside+(m<=p.thisYear?p.shift:0)+(m>p.months-p.changed?p.transfer-p.toNisa:0);
  s=s*(1+.01/12)+(m<=p.months-p.smallStop?p.smallOwn+p.smallSpouse:0);
 }
 return [n,o,s];
}
test('start-of-year NISA limitation and later redirected deposits agree with a monthly recurrence',()=>{
 for(const outInvest of [false,true]){
  const p=v({outInvest,thisYear:3,changed:12,nisa:10000,shift:7000,toNisa:4000,outside:2000,transfer:8000});
  for(const t of [0,3,4,12,13,24]){
   const q=c.annualSavingsAt(t,p);
   assert.deepEqual([q.nisa,q.outside,q.small].map(Math.round),independent(p,t).map(Math.round));
  }
  if(!outInvest)assert.deepEqual(independent(p,24).slice(0,2).map(Math.round),[273508,117000]);
 }
});
test('small business deposits stop on early receipt; a one-yen terminal mismatch hides the annual graph',()=>{
 const p=v({rate:0,months:19,smallStop:7,smallOwn:10000,smallSpouse:5000,balance:200000});
 for(const t of [0,12,13,19])assert.equal(Math.round(c.annualSavingsAt(t,p).total),Math.round(independent(p,t)[2]+200000));
 const finish=Math.round(independent(p,19)[2]+200000);
 assert.deepEqual(Array.from(c.annualSavingsSeries(p,finish),x=>x.months),[0,12,19]);
 assert.equal(c.annualSavingsSeries(p,finish+1).length,0);
});
test('the actual iDeCo account helper is passed each holder’s own late month prefix and fees',()=>{
 let calls=[];
 const p=v({months:60,changed:24,smallStop:12,balance:620000,own:{amount:75000,reduction:13000,balance:400000,fee:100},
 spouse:{amount:24000,reduction:24000,balance:220000,fee:20},account:(...a)=>{calls.push(a);return {newSavings:0,existingChange:-a[4]*a[5]}}});
 c.annualSavingsAt(42,p);
 assert.deepEqual(calls,[[75000,13000,6,400000,100,42],[24000,24000,0,220000,20,42]]);
 calls=[];assert.equal(c.annualSavingsAt(60,p).total,612800);assert.deepEqual(calls.map(x=>x[2]),[24,12]);
});
function render(p={}) {
 el=Object.fromEntries(['rAnnualSummary','rAnnualChart','rAnnualMobile','rAnnualMobileChart'].map(x=>[x,{dataset:{},innerHTML:''}]));
 c.renderAnnualSavings({valid:true,projected:300000,target:1000000,base:500000,hasActual:false,monthly:10000,age:40,tax:20000,
 points:[{months:0,amount:0},{months:300,amount:300000}],reason:'',...p});
 return [el.rAnnualSummary.innerHTML,el.rAnnualChart.innerHTML,el.rAnnualMobileChart.innerHTML,el.rAnnualMobile.hidden];
}
test('PC and phone use identical SVG bytes; tax and actual capital remain separate',()=>{
 const [s,p,m,h]=render();
 assert.match(s,/見込み：約300,000円/);assert.match(s,/目標：約500,000円/);assert.match(s,/200,000円 足りません/);
 assert.match(s,/未入力/);assert.match(s,/20,000円。積立額には足していません/);
 assert.equal(p,m);assert.match(p,/data:image\/svg\+xml,/);assert.equal(h,false);
 assert.match(render({hasActual:true,monthly:0})[0],/入力した月額0円で試算しています/);
});
test('zero target, above target, invalids and missing interim valuations are distinct',()=>{
 assert.doesNotMatch(render({target:500000})[0],/<progress/);assert.match(render({target:500000})[0],/新しい積立がなくても/);
 assert.match(render({target:600000})[0],/value="1" max="1"/);
 const [s,p,m,h]=render({reason:'共済の受取見込みは、途中の残高が分かりません。'});
 assert.match(s,/見込み：約300,000円/);assert.doesNotMatch(p,/<img/);assert.equal(m,'');assert.equal(h,true);
 assert.doesNotMatch(render({valid:false})[0],/<progress|300,000円/);
});
test('annual chart is reverse-print-only; early payouts do not populate the timeline',()=>{
 const pdf=cut('          function build() {','          function writePrintSheet(');
 assert.ok(pdf.indexOf('writePrintSheet(buildForward(date))')<pdf.indexOf("getElementById('rAnnualChart')"));
 assert.match(pdf,/annualChart\.innerHTML/);
 assert.match(src,/hasSmallEstimate \? "共済の受取見込みは、途中の残高が分からない/);
 assert.match(src,/65歳より前の受取は、途中の残高を表示できない/);
});

test('annual labels use actual intermediate points and never exceed five intervals',()=>{
 const points=Array.from({length:26},(_,i)=>({months:12*i,amount:i*120000}));
 assert.deepEqual(Array.from(c.annualMilestones(points,40),x=>40+x.months/12),[40,45,50,55,60,65]);
 const one=points.slice(0,2);
 assert.deepEqual(Array.from(c.annualMilestones(one,64),x=>64+x.months/12),[64,65]);
 const large=Array.from({length:46},(_,i)=>({months:12*i,amount:i}));
 assert.ok(c.annualMilestones(large,20).length<=6);
 const [,image,phone]=render({points});
 assert.equal(image,phone);
 for(const n of [45,50,55,60,65])assert.match(image,new RegExp('<dt>'+n+'歳</dt>'));
 assert.match(image,/<dt>45歳<\/dt><dd>約600,000円/);
 const svg=decodeURIComponent(image.match(/src="data:image\/svg\+xml,([^"]+)"/)[1]);
 for(const n of [45,50,55,60,65])assert.match(svg,new RegExp('>'+n+'歳</text>'));
});

test('chart, milestone, and PDF snapshots omit empty yen groups without changing numeric precision',()=>{
 const cases=[[0,'0円'],[1234,'1,234円'],[123456,'123,456円'],[1000000,'100万円'],[30000000,'3,000万円'],[100000000,'1億円'],[150000000,'1億5,000万円'],[150000123,'1億5,000万123円'],[150001234,'1億5,000万1,234円'],[100000001,'1億1円']];
 for(const [n,expected] of cases)assert.equal(c.annualYen(n),expected);
 const [summary,desktop,mobile]=render({projected:150000000,target:30000000,base:0,monthly:500000,tax:100000000,
   points:[{months:0,amount:0},{months:12,amount:30000000},{months:24,amount:150000000}],hasActual:true,hasOutside:true});
 assert.match(summary,/見込み：約1億5,000万円/);
 assert.match(summary,/目標：約3,000万円/);
 assert.match(summary,/約1億円。積立額には足していません/);
 assert.doesNotMatch(summary,/万0+円|億0+円/);
 assert.equal(desktop,mobile);
 assert.match(desktop,/約1億5,000万円/);
 const svg=decodeURIComponent(desktop.split('src="data:image/svg+xml,')[1].split('"')[0]);
 assert.match(svg,/約3,000万円/);
 assert.match(svg,/約1億5,000万円/);
});
