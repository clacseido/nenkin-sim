const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const extract = (re) => {
  const m = html.match(re); assert.ok(m, String(re)); return m[0];
};
const parse = extract(/        function parseNum\(el\) \{[\s\S]*?\n        \}/);
const fmt = html.slice(html.indexOf('        function widthDigits('), html.indexOf('        function formatEl('));
const handler = extract(/        if \(rRetirementRange && retirementField\) rRetirementRange.addEventListener\("input", function \(\) \{[\s\S]*?\n        \}\);/);
const amount = extract(/          var retirementAmt = state.attribute !== "employee" \? 0[\s\S]*?: e.retirementEst;/);
const deduction = extract(/          var remainDed = ownDeductionEntered[^;]+;/);
const sync = extract(/              if \(document.activeElement !== retRange\) retRange.value = [^;]+;/);
for (const active of [false, true]) {
  test('reverse retirement slider matches manual input, including the million-yen boundary; focused=' + active, () => {
    for (const n of [0, 999999, 1000000, 12345678, 25000000, 50000000]) {
      const field = { value: '0', dataset: {} };
      let callback, stats;
      const range = { value: String(n), addEventListener(name, fn) { assert.equal(name,'input'); callback = fn; } };
      const c = vm.createContext({retirementField:field, retEl:field, retirementEl:field, rRetirementRange:range, retRange:range,
        document:{activeElement:active ? range : field}, state:{attribute:'employee'}, e:{retirementEst:8000000}, exitDed:11500000, ownDeductionEntered:false,
        calcReverse(){ stats=vm.runInContext(amount + deduction + sync + ';[retirementAmt,remainDed,Number(retRange.value)]',c); }});
      vm.runInContext(parse + fmt + handler,c);
      callback();
      const textAfterFormat = vm.runInContext('fmtVal(retirementField.value)',c);
      assert.equal(textAfterFormat, n.toLocaleString('ja-JP'));
      assert.deepEqual(Array.from(stats), [n,Math.max(0,11500000-n),n]);
      field.value = n.toLocaleString('ja-JP');
      c.calcReverse();
      assert.deepEqual(Array.from(stats), [n,Math.max(0,11500000-n),n]);
      field.dataset = {};
      c.calcReverse();
      assert.equal(stats[0],8000000,'untouched continues to inherit Step 1');
    }
  });
}
