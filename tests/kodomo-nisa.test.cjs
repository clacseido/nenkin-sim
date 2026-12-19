
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

const html = readFileSync(join(__dirname, '../kodomo-nisa/index.html'), 'utf8');
const context = { module: { exports: {} } };
runInNewContext(html.match(/<script id="calcCore">([\s\S]*?)<\/script>/)[1], context);
const { educationSavings, month, nisaSavings, schoolSavings } = context.module.exports;

const publicSchools = Array(5).fill('public');
const settings = {
  birthYear: 2020, earlyCohort: false, choices: publicSchools,
  now: month('2027-01'), start: month('2027-01'), buffer: 0, cash: 0, budget: null
};

test('public and private school totals match the published JFC figures', () => {
  const future = { ...settings, birthYear: 2026 };
  assert.equal(schoolSavings(future).total, 8225000);
  assert.equal(schoolSavings({ ...future, choices: Array(5).fill('private') }).total, 23075000);
});

test('each future school year is funded once, with the first deadline controlling the monthly amount', () => {
  const plan = schoolSavings(settings);
  assert.equal(plan.stages.length, 4);
  const first = plan.stages[0].rows[0];
  assert.equal(first.deadline, month('2027-04'));
  assert.equal(first.expense, 353000);
  assert.equal(plan.stages[0].rows.at(-1).total, 2112000);
  assert.equal(plan.total, 7752000);
  assert.equal(plan.monthly, 117667);
  const university = plan.stages.at(-1);
  assert.equal(university.rows[0].deadline, month('2039-04'));
  assert.equal(university.rows[0].expense, 872000);
});

test('one-time cash, an immediate shortfall and earlier preparation are handled separately', () => {
  const cash = 200000;
  const plan = schoolSavings({ ...settings, cash, budget: 50000, buffer: 3 });
  const first = plan.stages[0].rows[0];
  assert.equal(first.deadline, month('2027-01'));
  assert.equal(first.projected, cash);
  assert.equal(first.shortage, 153000);
  assert.equal(plan.upfront, 153000);
  assert.equal(plan.stages[0].rows[1].monthly, 29317);
});

test('April cohort boundary and skipping a stage change the correct school-year payments', () => {
  const choices = ['skip', 'public', 'skip', 'skip', 'skip'];
  const early = schoolSavings({ ...settings, choices, earlyCohort: true });
  const late = schoolSavings({ ...settings, choices });
  assert.equal(early.stages[0].rows[0].year, 2);
  assert.equal(late.stages[0].rows[0].year, 1);
  assert.equal(early.total, 1759000);
  assert.equal(late.total, 2112000);
});

test('NISA balance and the education shortfall respond only to their respective amounts', () => {
  const start = month('2027-01'), need = month('2028-01');
  const education = { goal: 400000, cash: 100000, budget: 10000, need, start, buffer: 0, now: start };
  const nisa = { start, date: need, child: { y: 2023, m: 5 }, budget: 20000, rate: 0, down: 0 };
  assert.equal(educationSavings({ ...education, nisaBudget: nisa.budget }).bank.shortfall, 180000);
  assert.equal(educationSavings({ ...education, nisaBudget: 0 }).bank.needed, 25000);
  const asset = nisaSavings({ ...nisa, ...education, budget: nisa.budget });
  assert.equal(asset.balance, 240000);
  assert.equal(asset.principal, 240000);
  assert.equal(asset.full.balance, 600000);
  assert.equal(asset.release, 'restricted');
  assert.equal(nisaSavings({ ...nisa, goal: 9000000, cash: 5000000, buffer: 12 }).balance, 240000);
  assert.equal(nisaSavings({ ...nisa, budget: 0 }).balance, 0);
  assert.equal(nisaSavings({ ...nisa, budget: null }).balance, null);
});



test('single education target counts only future deposits and preserves money already saved', () => {
  const now = month('2026-12');
  const input = { goal: 1000000, cash: 100000, budget: 10000, need: month('2027-06'),
    start: month('2024-01'), buffer: 0, now };
  const plan = educationSavings(input);
  assert.equal(plan.months, 6);
  assert.equal(plan.bank.balance, 160000);
  assert.equal(plan.bank.shortfall, 840000);
  assert.equal(plan.bank.needed, 150000);
  assert.equal(educationSavings({ ...input, need: month('2026-11') }), null);
  const overdueBuffer = educationSavings({ ...input, buffer: 12 });
  assert.equal(overdueBuffer.ready, now);
  assert.equal(overdueBuffer.months, 0);
  assert.equal(overdueBuffer.bank.balance, 100000);
});

test('an earlier missed education payment remains in total supplemental funding', () => {
  const plan = schoolSavings({ ...settings, now: month('2026-12'),
    start: month('2026-12'), budget: 60000 });
  const [first, second] = plan.stages[0].rows;
  assert.equal(first.projected, 240000);
  assert.equal(first.shortage, 113000);
  assert.equal(first.cumulativeShortage, 113000);
  assert.equal(second.projected, 720000);
  assert.equal(second.shortage, 0);
  assert.equal(second.cumulativeShortage, 113000);
});

test('each cost before the first deposit retains its own deadline', () => {
  const plan = schoolSavings({ ...settings, start: month('2029-01') });
  const [first, second, third] = plan.stages[0].rows;
  assert.equal(first.deadline, month('2027-04'));
  assert.equal(first.dueBeforeSavings, 353000);
  assert.equal(second.deadline, month('2028-04'));
  assert.equal(second.dueBeforeSavings, 351800);
  assert.equal(third.dueBeforeSavings, 0);
  assert.equal(plan.upfront, 704800);
});

test('an age without any eligible buying months leaves no projected child NISA assets', () => {
  const start = month('2027-01'), date = month('2030-01');
  const older = nisaSavings({ start, date, child: { y: 2000, m: 9 }, budget: 12000, rate: 3, down: -3 });
  assert.equal(older.plan.count, 0);
  assert.equal(older.balance, null);
  assert.equal(older.full.principal, 0);
});
