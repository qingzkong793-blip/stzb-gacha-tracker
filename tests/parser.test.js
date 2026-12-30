'use strict';

const assert = require('node:assert/strict');
const { FACTIONS, DEFAULT_HEROES, INITIAL_MEMO_TEXT } = require('../js/data.js');
const { parseLine, parseBatch, computeStats, isSpecialRecord, predictNextPity } = require('../js/parser.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('faction counts match the 4 reference screenshots exactly (132 total)', () => {
  assert.equal(FACTIONS.length, 4);
  const expected = {
    qun: { small: 16, big: 13 },
    shu: { small: 16, big: 27 },
    wei: { small: 13, big: 21 },
    wu: { small: 12, big: 14 },
  };

  let totalSmall = 0;
  let totalBig = 0;
  const ids = new Set();

  for (const h of DEFAULT_HEROES) {
    assert.ok(!ids.has(h.id), `duplicate id: ${h.id}`);
    ids.add(h.id);
  }

  for (const [faction, exp] of Object.entries(expected)) {
    const small = DEFAULT_HEROES.filter((h) => h.faction === faction && h.pity === 'small').length;
    const big = DEFAULT_HEROES.filter((h) => h.faction === faction && h.pity === 'big').length;
    assert.equal(small, exp.small, `${faction} small count mismatch`);
    assert.equal(big, exp.big, `${faction} big count mismatch`);
    totalSmall += small;
    totalBig += big;
  }

  assert.equal(totalSmall, 57);
  assert.equal(totalBig, 75);
  assert.equal(DEFAULT_HEROES.length, 132);
});

test('INITIAL_MEMO_TEXT parses cleanly into 25 records with 0 unknown/ambiguous', () => {
  const items = parseBatch(INITIAL_MEMO_TEXT, DEFAULT_HEROES, { defaultYear: 2026 });
  const unknowns = items.filter((i) => i.status === 'unknown');
  const ambiguous = items.filter((i) => i.status === 'ambiguous');

  assert.equal(unknowns.length, 0, `unexpected unknowns: ${JSON.stringify(unknowns)}`);
  assert.equal(ambiguous.length, 0, `unexpected ambiguous: ${JSON.stringify(ambiguous)}`);
  assert.equal(items.length, 25);

  const stats = computeStats(
    items.map((it) => ({ heroId: it.hero.id })),
    DEFAULT_HEROES
  );
  console.log(
    `INFO  Initial memo stats: total=${stats.total}, big=${stats.big}, small=${stats.small}, unique=${stats.uniqueOwned}`
  );
  assert.equal(stats.total, 25);
  assert.equal(stats.big + stats.small, 25);
  assert.equal(stats.unknown, 0);
});

test('11月13号征服卡包 multi-quantity & typo tolerance parses accurately', () => {
  const items = parseLine('11月13号征服卡包: 2个羊沽2个刘表1周仓', DEFAULT_HEROES, {
    defaultYear: 2026,
  });
  assert.equal(items.length, 5);
  assert.deepEqual(
    items.map((i) => ({ name: i.hero.name, pity: i.hero.pity, pack: i.pack, date: i.date })),
    [
      { name: '羊祜', pity: 'big', pack: '征服卡包', date: '2026-11-13' },
      { name: '羊祜', pity: 'big', pack: '征服卡包', date: '2026-11-13' },
      { name: 'XP刘表', pity: 'small', pack: '征服卡包', date: '2026-11-13' },
      { name: 'XP刘表', pity: 'small', pack: '征服卡包', date: '2026-11-13' },
      { name: '周仓', pity: 'small', pack: '征服卡包', date: '2026-11-13' },
    ]
  );
});

test('12月7号魏关羽（大保底）flags conflictWarning against figure DB (小保底)', () => {
  const items = parseLine('12月7号:魏关羽（大保底）', DEFAULT_HEROES, { defaultYear: 2026 });
  assert.equal(items.length, 1);
  assert.equal(items[0].hero.name, '魏关羽');
  assert.equal(items[0].hero.pity, 'small');
  assert.equal(items[0].declaredPity, 'big');
  assert.ok(items[0].conflictWarning.includes('大保底') && items[0].conflictWarning.includes('小保底'));
});

test('12月17号吴孙坚，金币 and 12月22号卫瓘【活动卡包】 extract note/pack properly', () => {
  const a = parseLine('12月17号:吴孙坚，金币', DEFAULT_HEROES, { defaultYear: 2026 });
  assert.equal(a.length, 1);
  assert.equal(a[0].hero.name, '孙坚');
  assert.equal(a[0].hero.pity, 'small');
  assert.ok(a[0].note.includes('金币'));

  const b = parseLine('12月22号:卫瓘【活动卡包】', DEFAULT_HEROES, { defaultYear: 2026 });
  assert.equal(b.length, 1);
  assert.equal(b[0].hero.name, '卫瓘');
  assert.equal(b[0].hero.pity, 'small');
  assert.equal(b[0].pack, '活动卡包');
});

test('ambiguous 袁绍 and faction-qualified aliases resolve properly', () => {
  const amb = parseLine('袁绍', DEFAULT_HEROES);
  assert.equal(amb.length, 1);
  assert.equal(amb[0].status, 'ambiguous');
  assert.deepEqual(
    amb[0].candidates.map((c) => c.id).sort(),
    ['qun_b_1', 'shu_s_7']
  );

  const q = parseLine('群袁绍', DEFAULT_HEROES);
  assert.equal(q[0].status, 'matched');
  assert.equal(q[0].hero.id, 'qun_b_1');
  assert.equal(q[0].hero.pity, 'big');

  const h = parseLine('汉袁绍', DEFAULT_HEROES);
  assert.equal(h[0].status, 'matched');
  assert.equal(h[0].hero.id, 'shu_s_7');
  assert.equal(h[0].hero.pity, 'small');
});

test('XP variants win longest-token match over base heroes', () => {
  assert.equal(parseLine('XP周瑜', DEFAULT_HEROES)[0].hero.id, 'wu_b_3');
  assert.equal(parseLine('XP周瑜', DEFAULT_HEROES)[0].hero.pity, 'big');
  assert.equal(parseLine('周瑜', DEFAULT_HEROES)[0].hero.id, 'wu_s_5');
  assert.equal(parseLine('周瑜', DEFAULT_HEROES)[0].hero.pity, 'small');

  assert.equal(parseLine('XP姜维', DEFAULT_HEROES)[0].hero.id, 'shu_b_11');
  assert.equal(parseLine('姜维', DEFAULT_HEROES)[0].hero.id, 'shu_s_11');

  assert.equal(parseLine('XP荀彧', DEFAULT_HEROES)[0].hero.id, 'shu_b_3');
  assert.equal(parseLine('荀彧', DEFAULT_HEROES)[0].hero.id, 'wei_s_6');

  assert.equal(parseLine('XP司马懿', DEFAULT_HEROES)[0].hero.id, 'wei_b_4');
  assert.equal(parseLine('司马懿', DEFAULT_HEROES)[0].hero.id, 'wei_b_12');
});

test('conversational sentences strip filler cleanly', () => {
  const r1 = parseLine('我今天抽到了吕蒙', DEFAULT_HEROES);
  assert.equal(r1.length, 1);
  assert.equal(r1[0].hero.name, '吕蒙');
  assert.equal(r1[0].hero.pity, 'big');

  const r2 = parseLine('刚出了一张羊祜x2', DEFAULT_HEROES);
  assert.equal(r2.length, 2);
  assert.equal(r2[0].hero.name, '羊祜');
  assert.equal(r2[1].hero.name, '羊祜');
});

test('unknown hero is reported clearly without breaking adjacent matches', () => {
  const r = parseLine('不存在测试武将, 吕蒙', DEFAULT_HEROES);
  assert.equal(r.length, 2);
  assert.equal(r[0].status, 'unknown');
  assert.equal(r[0].rawToken, '不存在测试武将');
  assert.equal(r[1].status, 'matched');
  assert.equal(r[1].hero.name, '吕蒙');
});

test('predictNextPity follows 2-small-1-big rule on initial memo and edge cases', () => {
  const parsed = parseBatch(INITIAL_MEMO_TEXT, DEFAULT_HEROES, { defaultYear: 2026 });
  const initialRecords = parsed.map((it, idx) => ({
    id: `init_${idx + 1}`,
    seq: idx + 1,
    date: it.date,
    pack: it.pack,
    note: it.note,
    heroId: it.hero.id,
    conflictWarning: it.conflictWarning,
  }));

  // 初始数据末尾：12-26 吕蒙(大) -> 12-29 汉貂蝉(小)，连小 1，预测下一抽为小保底
  const pAll = predictNextPity(initialRecords, DEFAULT_HEROES, { excludeSpecial: false });
  assert.equal(pAll.streakSmall, 1);
  assert.equal(pAll.predicted, 'small');
  assert.equal(pAll.smallsUntilBig, 1);
  assert.equal(pAll.lastBig.name, '吕蒙');
  assert.equal(pAll.lastDraw.name, '汉貂蝉');

  // 追加 1 个小保底（卫瓘）后：连小 2，预测下一抽大保底
  const afterSecondSmall = [
    ...initialRecords,
    { id: 't1', seq: 26, date: '2026-12-30', pack: '名将/常规', heroId: 'wei_s_7' },
  ];
  const pBig = predictNextPity(afterSecondSmall, DEFAULT_HEROES, { excludeSpecial: false });
  assert.equal(pBig.streakSmall, 2);
  assert.equal(pBig.predicted, 'big');
  assert.equal(pBig.smallsUntilBig, 0);

  // 追加 1 个大保底（XP周瑜）后：连小归 0，下一抽重新从第 1 个小保底开始
  const afterBig = [
    ...afterSecondSmall,
    { id: 't2', seq: 27, date: '2026-12-31', pack: '名将/常规', heroId: 'wu_b_3' },
  ];
  const pReset = predictNextPity(afterBig, DEFAULT_HEROES, { excludeSpecial: false });
  assert.equal(pReset.streakSmall, 0);
  assert.equal(pReset.predicted, 'small');
  assert.equal(pReset.smallsUntilBig, 2);

  // excludeSpecial 默认 true，且 金币/征服/活动/天下/割据/乱世 全部归为特殊卡包不计入规则
  const allSpecials = ['金币', '征服卡包', '活动卡包', '天下卡包', '割据卡包', '乱世卡包'];
  for (const label of allSpecials) {
    assert.equal(isSpecialRecord({ pack: label, note: '' }), true, `${label} pack should be special`);
  }
  assert.equal(isSpecialRecord({ pack: '名将/常规', note: '金币' }), true, 'note=金币 should be special');
  assert.equal(isSpecialRecord({ pack: '名将/常规', note: '半价' }), false, 'regular draw should not be special');

  const pDefault = predictNextPity(initialRecords, DEFAULT_HEROES);
  assert.equal(pDefault.excludeSpecial, true);
  assert.equal(pDefault.skippedSpecialCount, 10);
  assert.equal(pDefault.totalConsidered, 15);
  assert.equal(pDefault.streakSmall, 1);
  assert.equal(pDefault.predicted, 'small');

  const specialBatch = [
    ...initialRecords,
    ...allSpecials.map((sp, i) => ({
      id: `sp_${i}`,
      seq: 30 + i,
      date: '2026-12-30',
      pack: sp === '金币' ? '名将/常规' : sp,
      note: sp === '金币' ? '金币' : '',
      heroId: 'wei_s_7',
    })),
  ];
  const pIncl = predictNextPity(specialBatch, DEFAULT_HEROES, { excludeSpecial: false });
  const pExcl = predictNextPity(specialBatch, DEFAULT_HEROES);
  assert.equal(pIncl.streakSmall, 7);
  assert.equal(pIncl.predicted, 'big');
  assert.equal(pExcl.streakSmall, 1);
  assert.equal(pExcl.predicted, 'small');
  assert.equal(pExcl.skippedSpecialCount, 16);
});

console.log(`\nSummary: ${passed} tests passed.`);
