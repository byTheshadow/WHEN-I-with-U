import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { selectStickerNames } from '../src/services/stickerSearch/selectStickerNames.js';

const source = fs.readFileSync(new URL('../src/services/stickerService.js',import.meta.url),'utf8');
const names = [...source.matchAll(/name:\s*'([^']+)'/g)].map(x=>x[1]);
const extra = fs.readFileSync(new URL('../src/services/additionalStickerPacks.js',import.meta.url),'utf8');
const extraNames = [...extra.matchAll(/"name":\s*"([^"]+)"/g)].map(x=>x[1]);
const rows = [...names,...extraNames].map(name=>({name}));
const pick = (content, more={}) => selectStickerNames(rows,{chatId:'a',messages:[{chatId:'a',sender:'user',content}],...more});

test('library, bounds, deduplication and empty',()=>{
  assert.ok(names.length >= 100);
  assert.equal(extraNames.length,54);
  assert.equal(new Set(rows.map(x=>x.name)).size,rows.length);
  assert.equal(pick('你好').length,30);
  assert.equal(new Set(pick('你好')).size,30);
  assert.deepEqual(selectStickerNames([]),[]);
  assert.deepEqual(selectStickerNames([{name:'甲'},{name:'甲'},{name:'乙'}]).sort(),['乙','甲'].sort());
});
test('comfort after negation, celebration, exact names',()=>{
  assert.ok(pick('并不开心，今天好累').some(n=>/安慰|摸摸|热毛巾|哄哄/.test(n)));
  assert.ok(pick('终于完成了，成功！').some(n=>/点赞|万岁|鞠躬|信心/.test(n)));
  assert.equal(pick('发个「给你点赞」')[0],'给你点赞');
  assert.equal(selectStickerNames([{name:'开心'},{name:'开心的鞠躬'}],{messages:[{sender:'user',content:'「开心的鞠躬」'}]})[0],'开心的鞠躬');
});
test('scope, rotation, live changes, full mode',()=>{
  const foreign={chatId:'b',sender:'user',content:'成功完成'};
  assert.deepEqual(pick('你好'),pick('你好',{messages:[foreign,{chatId:'a',sender:'user',content:'你好'}]}));
  assert.notDeepEqual(pick('你好',{turn:1}),pick('你好',{turn:2}));
  assert.equal(selectStickerNames(rows,{mode:'full'}).length,rows.length);
  assert.deepEqual(selectStickerNames([{name:'新图',tags:['安慰'],isFavorite:true}],{}),['新图']);
  assert.deepEqual(selectStickerNames([],{}),[]);
});
test('prompt size comparison using Unicode code points and UTF-8 bytes',()=>{
  const full=selectStickerNames(rows,{mode:'full'}).join('、');
  const dynamic=pick('并不开心，今天好累').join('、');
  console.log(JSON.stringify({fullNames:rows.length,dynamicNames:30,fullChars:[...full].length,dynamicChars:[...dynamic].length,fullBytes:Buffer.byteLength(full),dynamicBytes:Buffer.byteLength(dynamic)}));
  assert.ok(dynamic.length<full.length);
});
