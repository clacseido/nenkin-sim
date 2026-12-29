const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const printStart = html.indexOf('(function () {', html.indexOf('// 結果シート（印刷・PDF保存用'));
const printEnd = html.indexOf('// 生活費スライダーと金額入力の同期', printStart);
assert.ok(printStart >= 0 && printEnd > printStart, 'find the print sheet script');

function buildPrintSheet(blue, contribution, outInvest = false) {
  const sheet = { style: {}, scrollHeight: 1800 };
  const elements = {
    printSheet: sheet,
    rTaxBlue: { dataset: { printValue: blue }, textContent: '888' },
    rTaxContrib: { dataset: { printValue: contribution }, textContent: '999' },
    rRateVal: { dataset: {}, textContent: '5%' },
    rOutInvest: { checked: outInvest },
    rIdecoFifth: { checked: false },
    rIdecoFifthAt60: { checked: false },
    rSmallEstimateFields: { hidden: true },
    rSmallSpouseEstimateField: { hidden: true },
    rAnnuitySpouseCorpField: { hidden: true },
    rAnnuitySpouseFundField: { hidden: true },
    rSpouseIdecoGrowthField: { hidden: true },
    rPaidSpouseFields: { hidden: true },
    rAnnuityYearsWrap: { hidden: true },
    rLumpOwnInputs: { hidden: true },
    rOwnSocialPremiumField: { hidden: true },
    rSpouseSocialPremiumField: { hidden: true },
  };
  const listeners = new Map();
  const document = {
    getElementById: (id) => elements[id] || null,
    querySelector: () => null,
  };
  const window = {nenkinTaxEstimateConfirmed:()=>true,
    addEventListener: (event, callback) => listeners.set(event, callback),
  };

  vm.runInNewContext(html.slice(printStart, printEnd), { document, window });
  listeners.get('beforeprint')();
  return sheet.innerHTML;
}

const blueRow = /うち 青色申告特別控除による分<\/td><td class="v">18,000円<\/td>/;
const contributionRow = /うち 掛金の所得控除による分<\/td><td class="v">24,000円<\/td>/;

test('prints contribution savings when blue return savings are zero', () => {
  const sheet = buildPrintSheet('0', '24,000');
  assert.ok(contributionRow.test(sheet), 'print the calculated contribution savings');
  assert.ok(!sheet.includes('うち 青色申告特別控除による分'));
});

test('prints both amounts when both are positive', () => {
  const sheet = buildPrintSheet('18,000', '24,000');
  assert.ok(blueRow.test(sheet));
  assert.ok(contributionRow.test(sheet));
});

test('omits contribution savings when zero even if blue return savings are positive', () => {
  const sheet = buildPrintSheet('18,000', '0');
  assert.ok(blueRow.test(sheet));
  assert.ok(!sheet.includes('うち 掛金の所得控除による分'));
});

test('PEN-0008 prints the selected investment assumption for savings outside the schemes', () => {
  const sheet = buildPrintSheet('0', '0', true);
  assert.match(sheet, /年5%（iDeCo・NISAに適用。枠外の積立にも同じ利回りを適用。/);
});

test('PEN-0008 shows no investment return for outside savings when unchecked', () => {
  const sheet = buildPrintSheet('0', '0', false);
  assert.match(sheet, /年5%（iDeCo・NISAに適用。枠外の積立は運用益なし。/);
});
