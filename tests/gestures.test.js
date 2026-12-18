import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFingers, classifyPose, countNumber, pinchRatio, Stable, Pinch } from '../js/gestures.js';

// يبني 21 نقطة يد تجريبية: الأصبع الممدود طرفه بعيد عن المعصم
function hand({ thumb = false, index = false, middle = false, ring = false, pinky = false } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0, y: 0 };
  lm[9] = { x: 0, y: 0.2 };
  const finger = (tip, pip, up) => {
    lm[pip] = { x: 0, y: 0.15 };
    lm[tip] = { x: 0, y: up ? 0.3 : 0.12 };
  };
  finger(8, 6, index);
  finger(12, 10, middle);
  finger(16, 14, ring);
  finger(20, 18, pinky);
  lm[5] = { x: 0.1, y: 0 };
  lm[3] = { x: 0.15, y: 0 };
  lm[4] = thumb ? { x: 0.5, y: 0 } : { x: 0.12, y: 0 };
  return lm;
}

test('الإصبع الممدود يتعرف عليه', () => {
  const f = readFingers(hand({ index: true }));
  assert.equal(f.index, true);
  assert.equal(f.middle, false);
  assert.equal(f.thumb, false);
});

test('تصنيف الوضعيات', () => {
  assert.equal(classifyPose(readFingers(hand({ thumb: true, index: true, middle: true, ring: true, pinky: true }))), 'open');
  assert.equal(classifyPose(readFingers(hand())), 'fist');
  assert.equal(classifyPose(readFingers(hand({ index: true }))), 'point');
  assert.equal(classifyPose(readFingers(hand({ index: true, middle: true }))), 'peace');
});

test('عدّ الأصابع من 1 إلى 5', () => {
  assert.equal(countNumber(readFingers(hand())), 0);
  assert.equal(countNumber(readFingers(hand({ index: true }))), 1);
  assert.equal(countNumber(readFingers(hand({ index: true, middle: true }))), 2);
  assert.equal(countNumber(readFingers(hand({ index: true, middle: true, ring: true }))), 3);
  assert.equal(countNumber(readFingers(hand({ index: true, middle: true, ring: true, pinky: true }))), 4);
  assert.equal(countNumber(readFingers(hand({ thumb: true, index: true, middle: true, ring: true, pinky: true }))), 5);
});

test('نسبة القرص تصغر لما الإبهام يلمس السبابة', () => {
  const lm = hand({ index: true });
  const open = pinchRatio(lm);
  lm[4] = { ...lm[8] };
  assert.ok(pinchRatio(lm) < open);
  assert.ok(pinchRatio(lm) < 0.01);
});

test('Stable يعطي قيمة بس بعد ما تثبت', () => {
  const s = new Stable(3);
  assert.equal(s.push('a').changed, false);
  assert.equal(s.push('a').changed, false);
  assert.deepEqual(s.push('a'), { changed: true, value: 'a' });
  assert.equal(s.push('a').changed, false);
  s.push('b'); s.push('b');
  assert.equal(s.value, 'a');
  assert.deepEqual(s.push('b'), { changed: true, value: 'b' });
});

test('Pinch يستخدم عتبتين (ما يرتعش)', () => {
  const p = new Pinch({ enter: 0.32, exit: 0.5 });
  assert.equal(p.update(0.4).on, false);
  assert.equal(p.update(0.3).pressed, true);
  assert.equal(p.update(0.4).on, true);        // بين العتبتين: يبقى مضغوط
  assert.equal(p.update(0.6).released, true);
});
