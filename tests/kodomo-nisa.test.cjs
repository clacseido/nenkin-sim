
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

const universityOnly = { ...settings, birthYear:2018, choices:['skip','skip','skip','skip','public'],
  now:month('2036-04'), start:month('2036-04') };
const nationalRental = { type:'national', residence:'rental' };

test('the nine JASSO university living costs are added without double-counting JFC tuition', () => {
  for (const [sector, values] of Object.entries({
    national:[494700,921900,1197500],
    public:[431000,798200,1169500],
    private:[504800,1077500,1298000]
  })) {
    const type = sector==='private'?'private':'public';
    for (const [i,residence] of ['home','dorm','rental'].entries()) {
      const annual = values[i], tuition = type==='private'?4690000:2481000;
      const input = {...universityOnly, choices:['skip','skip','skip','skip',type]};
      const plan = schoolSavings({...input, universityLiving:{type:sector,residence}});
      const baseline = schoolSavings(input);
      assert.equal(plan.total, tuition+4*annual, sector+' '+residence);
      for (const [j,row] of plan.stages[0].rows.entries()) {
        assert.equal(row.living, annual);
        assert.equal(row.tuition, baseline.stages[0].rows[j].expense);
        assert.equal(row.expense, row.tuition+row.living);
        assert.equal(row.deadline, baseline.stages[0].rows[j].deadline);
      }
    }
  }
});

test('missing or invalid living choices preserve the same base plan; university skipped adds zero', () => {
  const base = schoolSavings(universityOnly);
  for (const value of [null, {type:'',residence:'home'}, {type:'private',residence:'home'},
    {type:'national',residence:'invalid'}]) {
    assert.deepEqual(schoolSavings({...universityOnly, universityLiving:value}),base);
  }
  const input = {...settings, choices:['public','public','public','public','skip']};
  assert.deepEqual(schoolSavings({...input, universityLiving:nationalRental}),schoolSavings(input));
});

test('living costs raise the constant monthly estimate, independently of earlier schools', () => {
  const plan = schoolSavings({...universityOnly, universityLiving:nationalRental});
  assert.equal(plan.stages[0].rows[0].expense,2069500);
  assert.equal(plan.monthly,172459);
  const input = {...settings};
  const changed = schoolSavings({...input,universityLiving:nationalRental});
  assert.deepEqual(changed.stages.slice(0,-1),schoolSavings(input).stages.slice(0,-1));
});

test('living costs apply once for each remaining year, including the current April but not later', () => {
  const input = {...universityOnly, universityLiving:nationalRental};
  const april = schoolSavings({...input,now:month('2037-04')});
  assert.equal(april.stages[0].rows.length,4);
  assert.equal(april.upfront,2069500);
  const afterApril = schoolSavings({...input,now:month('2037-05')});
  assert.equal(afterApril.stages[0].rows[0].year,2);
  assert.equal(afterApril.stages[0].rows.length,3);
  assert.equal(afterApril.total,5201500);
  assert.equal(schoolSavings({...input,now:month('2040-05')}).total,0);
});

test('one-time cash and a buffer remain applied once, with tuition and living due separately in each year', () => {
  const plan = schoolSavings({...universityOnly, universityLiving:nationalRental,
    now:month('2037-03'), start:month('2037-03'), buffer:2, cash:200000, budget:50000});
  const [first,second] = plan.stages[0].rows;
  assert.equal(first.deadline,month('2037-03'));
  assert.equal(first.projected,200000);
  assert.equal(first.shortage,1869500);
  assert.equal(first.dueBeforeSavings,1869500);
  assert.equal(plan.upfront,1869500);
  assert.equal(second.deadline,month('2038-02'));
  assert.equal(second.projected,550000);
  assert.equal(second.shortage,1183834);
});
