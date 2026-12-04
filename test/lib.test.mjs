import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  todayKey,
  normalize,
  splitList,
  pickMessage,
  normalizeTime,
  findInvalidTimes
} from '../lib.mjs';

test('群号列表按英文逗号拆开', () => {
  assert.deepEqual(splitList('123,456'), ['123', '456']);
});

test('群号列表按中文逗号也能拆开', () => {
  assert.deepEqual(splitList('123，456'), ['123', '456']);
});

test('群号列表把换行和空格也当分隔符', () => {
  assert.deepEqual(splitList('123 456\n789'), ['123', '456', '789']);
});

test('群号列表空输入返回空数组', () => {
  assert.deepEqual(splitList(''), []);
});

test('群号列表丢掉连续分隔符留下的空项', () => {
  assert.deepEqual(splitList('123,,456'), ['123', '456']);
});

test('语句池为空时没有消息可发', () => {
  assert.equal(pickMessage(''), '');
});

test('语句池只有一条时总是取这一条', () => {
  assert.equal(pickMessage('冒个泡'), '冒个泡');
});

test('随机取值落在语句池范围内', () => {
  const pool = ['甲', '乙', '丙'];
  for (let i = 0; i < 200; i += 1) {
    assert.ok(pool.includes(pickMessage(pool.join('\n'))));
  }
});

test('语句池末项也能被取到', () => {
  assert.equal(pickMessage('甲\n乙', () => 0.99), '乙');
});

test('时间点一位小时补成两位', () => {
  assert.equal(normalizeTime('9:05'), '09:05');
});

test('时间点 0 时也补成两位', () => {
  assert.equal(normalizeTime('0:00'), '00:00');
});

test('时间点 23:59 是合法上界', () => {
  assert.equal(normalizeTime('23:59'), '23:59');
});

test('小时越界的时间点被丢掉', () => {
  assert.equal(normalizeTime('25:00'), null);
});

test('分钟越界的时间点被丢掉', () => {
  assert.equal(normalizeTime('09:60'), null);
});

test('非时间文本被丢掉', () => {
  assert.equal(normalizeTime('早上九点'), null);
});

test('非法时间点会被单独挑出来告警', () => {
  assert.deepEqual(findInvalidTimes('09:00,99:99'), ['99:99']);
});

test('配置缺失时整份回落默认值', () => {
  assert.deepEqual(normalize({}), DEFAULT_CONFIG);
});

test('时间点传成数字时回落默认时间表', () => {
  assert.equal(normalize({ times: 123 }).times, '09:00,12:00,18:00');
});

test('负的随机延迟回落成 0', () => {
  assert.equal(normalize({ jitterSeconds: -5 }).jitterSeconds, 0);
});

test('表单传字符串数字也能收下', () => {
  assert.equal(normalize({ jitterSeconds: '30' }).jitterSeconds, 30);
});

test('当天 key 用本地年月日且月份从 1 开始', () => {
  assert.equal(todayKey(new Date(2026, 0, 5)), '2026-1-5');
});
