const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const h = fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const first = h.indexOf('        function smallReceiptPlacement(');
const last = h.indexOf('        function calcReverse(',first);
assert.ok(first>0&&last>first);
const c = vm.createContext({});
vm.runInContext(h.slice(first,last),c);
const item=(label,amount,balance,invalid=false)=>({label,estimate:{amount,invalid},balance});
test('the earlier gap excludes the matched balance and the later gap includes the replacement once',()=>{
 const s=c.smallReceiptPlacement([item('本人',4000000,2000000)]);
 assert.match(s,/受取見込み（本人400万円）.*上の不足額には入れず、下の「積立後の老後の目標との差」/);
 assert.match(s,/共済の今の残高（本人200万円）は足していません/);
});
test('zero is a deliberate replacement, while blank or invalid never claims a replacement',()=>{
 assert.match(c.smallReceiptPlacement([item('本人',0,2000000)]),/本人0円/);
 for(const value of [null,undefined,NaN,Infinity]) assert.equal(c.smallReceiptPlacement([item('本人',value,2000000)]),'');
 assert.equal(c.smallReceiptPlacement([item('本人',0,2000000,true)]),'');
});
test('an estimate replaces only the named person’s current balance; no omission is asserted without it',()=>{
 const spouse=c.smallReceiptPlacement([item('本人',null,2000000),item('配偶者',6500123,0)]);
 assert.match(spouse,/配偶者6,500,123円/);
 assert.doesNotMatch(spouse,/本人|足していません/);
 const both=c.smallReceiptPlacement([item('本人',4000000,2000000),item('配偶者',6000000,1500000)]);
 assert.match(both,/本人400万円・配偶者600万円/);
 assert.match(both,/本人200万円・配偶者150万円/);
});
