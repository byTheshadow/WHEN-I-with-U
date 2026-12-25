import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { shouldReduceMoonMotion } from '../src/apps/moonViewing/useMoonMotion.js';
import { moonAt, phaseIndex, phaseDisplayName } from '../src/apps/moonViewing/moonAstronomy.js';
import { localDay, localDateKey, monthCells, chineseDate } from '../src/apps/moonViewing/moonDates.js';
import { MOON_STORIES, dailyStoryIndex } from '../src/apps/moonViewing/moonStories.js';

test('八相角度边界与盈亏', () => {
  for (let i=0;i<8;i++) assert.equal(phaseIndex(i*45), i);
  assert.equal(phaseIndex(359),0);
  assert.equal(phaseIndex(-45),7);
  const waxing=moonAt(new Date('2026-01-26T04:47:00Z'));
  const waning=moonAt(new Date('2026-01-10T15:48:00Z'));
  assert.equal(waxing.waxing,true); assert.equal(waning.waxing,false);
  assert.ok(waxing.illumination>.48 && waxing.illumination<.52);
  assert.ok(waning.distanceKm>340000 && waning.distanceKm<420000);
  assert.ok(waning.ageDays>=0);
});

test('USNO 2026 主要月相 UTC 对照', () => {
  const events=[
    '2026-01-03T10:03:00Z','2026-01-10T15:48:00Z',
    '2026-01-18T19:52:00Z','2026-01-26T04:47:00Z',
    '2026-02-01T22:09:00Z','2026-02-09T12:43:00Z',
    '2026-02-17T12:01:00Z','2026-02-24T12:27:00Z',
    '2026-03-03T11:38:00Z','2026-03-11T09:38:00Z','2026-03-19T01:23:00Z','2026-03-25T19:18:00Z',
    '2026-04-02T02:12:00Z','2026-04-10T04:51:00Z','2026-04-17T11:52:00Z','2026-04-24T02:32:00Z',
    '2026-05-01T17:23:00Z','2026-05-09T21:10:00Z','2026-05-16T20:01:00Z','2026-05-23T11:11:00Z',
    '2026-05-31T08:45:00Z','2026-06-08T10:00:00Z','2026-06-15T02:54:00Z','2026-06-21T21:55:00Z',
    '2026-06-29T23:56:00Z','2026-07-07T19:29:00Z','2026-07-14T09:43:00Z','2026-07-21T11:05:00Z',
    '2026-07-29T14:36:00Z','2026-08-06T02:21:00Z','2026-08-12T17:37:00Z','2026-08-20T02:46:00Z',
    '2026-08-28T04:18:00Z','2026-09-04T07:51:00Z','2026-09-11T03:27:00Z','2026-09-18T20:44:00Z',
    '2026-09-26T16:49:00Z','2026-10-03T13:25:00Z','2026-10-10T15:50:00Z','2026-10-18T16:12:00Z',
    '2026-10-26T04:12:00Z','2026-11-01T20:28:00Z','2026-11-09T07:02:00Z','2026-11-17T11:48:00Z',
    '2026-11-24T14:53:00Z','2026-12-01T06:08:00Z','2026-12-09T00:52:00Z','2026-12-17T05:42:00Z',
    '2026-12-24T01:28:00Z','2026-12-30T18:59:00Z',
  ];
  for(const event of events){
    const expected=Date.parse(event);
    const result=moonAt(new Date(expected-3600000));
    assert.ok(Math.abs(result.nextTime-expected)<180000, event+' '+new Date(result.nextTime).toISOString());
  }
});

test('朔望前后与视觉分类区分精确时刻', () => {
  const before=moonAt(new Date('2026-01-18T19:45:00Z'));
  const after=moonAt(new Date('2026-01-18T20:00:00Z'));
  assert.ok(before.ageDays>29 && after.ageDays<0.02);
  assert.equal(before.waxing,false);assert.equal(after.waxing,true);
  assert.equal(phaseDisplayName(4),'近满月');
});

test('本地月历处理闰年、跨年与日期键', () => {
  assert.equal(monthCells(2024,1).filter(Boolean).length,29);
  assert.equal(monthCells(2025,1).filter(Boolean).length,28);
  assert.equal(monthCells(2026,11).filter(Boolean).length,31);
  assert.equal(localDateKey(localDay(2026,12,1)),'2027-01-01');
  assert.equal(localDateKey(localDay(2026,0,0)),'2025-12-31');
  assert.doesNotThrow(()=>chineseDate(localDay(2026,0,1)));
  assert.throws(()=>moonAt(new Date(NaN)));
});

test('跨午夜和夏令时使用本地日历日', () => {
  const url=new URL('../src/apps/moonViewing/moonDates.js',import.meta.url).href;
  const script=`import {localDay,localDateKey} from '${url}';
    console.log(JSON.stringify([localDateKey(new Date('2026-01-01T00:30:00Z')),
      (localDay(2026,2,8)-localDay(2026,2,7))/3600000,
      (localDay(2026,10,1)-localDay(2026,9,31))/3600000]));`;
  const child=spawnSync(process.execPath,['--input-type=module','-e',script],
    {encoding:'utf8',env:{...process.env,TZ:'America/New_York'}});
  assert.equal(child.status,0,child.stderr);
  assert.deepEqual(JSON.parse(child.stdout),['2025-12-31',23,25]);
  const sh=spawnSync(process.execPath,['--input-type=module','-e',script],
    {encoding:'utf8',env:{...process.env,TZ:'Asia/Shanghai'}});
  assert.equal(sh.status,0,sh.stderr);
  assert.equal(JSON.parse(sh.stdout)[0],'2026-01-01');
});

test('低帧率才自动减弱动态', () => {
  assert.equal(shouldReduceMoonMotion(Array(24).fill(16.7)),false);
  assert.equal(shouldReduceMoonMotion(Array(24).fill(55)),true);
  assert.equal(shouldReduceMoonMotion([100]),false);
});

test('故事本地内容完整且推荐稳定', () => {
  assert.equal(MOON_STORIES.length,32);
  for(const category of ['月相知识','天文奇闻','月亮传说','古典艺术文学'])
    assert.equal(MOON_STORIES.filter(s=>s.category===category).length,8);
  assert.equal(new Set(MOON_STORIES.map(s=>s.id)).size,32);
  for(const story of MOON_STORIES){
    assert.ok(story.text.length>=100 && story.text.length<=180);
    assert.ok(story.sourceUrl.startsWith('https://'));
  }
  const date=localDay(2026,11,25);
  assert.equal(dailyStoryIndex(date),dailyStoryIndex(new Date(date.getTime()+3600000)));
});