// منطق الإيد الصافي (بدون DOM ولا Three) — سهل الاختبار
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// أي أصبع ممدود؟ (الإبهام له معيار خاص)
export function readFingers(lm) {
  const ext = (tip, pip) => dist(lm[0], lm[tip]) > dist(lm[0], lm[pip]) * 1.15;
  return {
    thumb: dist(lm[4], lm[5]) > dist(lm[3], lm[5]) * 1.2,
    index: ext(8, 6),
    middle: ext(12, 10),
    ring: ext(16, 14),
    pinky: ext(20, 18),
  };
}

export function countExtended(f) {
  return [f.thumb, f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;
}

// وضعية عامة للتحكم بالشجرة
export function classifyPose(f) {
  const n = countExtended(f);
  if (n >= 4) return 'open';
  if (f.index && f.middle && !f.ring && !f.pinky) return 'peace';
  if (f.index && !f.middle && !f.ring && !f.pinky) return 'point';
  if (!f.index && n <= 1) return 'fist';
  return 'other';
}

// الرقم 1-5 بالأصابع: الإبهام يحسب فقط مع الأربعة الباقية = 5
export function countNumber(f) {
  const four = [f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;
  if (four === 4) return f.thumb ? 5 : 4;
  return four;
}

// نسبة المسافة بين الإبهام والسبابة مقاسة على حجم اليد (مستقلة عن بُعد الكاميرا)
export function pinchRatio(lm) {
  return dist(lm[4], lm[8]) / Math.max(1e-3, dist(lm[0], lm[9]));
}

// يعطي قيمة فقط بعد ما تثبت N إطارات متتالية — يمنع الرعشة
export class Stable {
  constructor(frames) {
    this.frames = frames;
    this.cand = null;
    this.count = 0;
    this.value = null;
  }
  push(v) {
    if (v === this.cand) this.count++;
    else { this.cand = v; this.count = 1; }
    if (this.count === this.frames && v !== this.value) {
      this.value = v;
      return { changed: true, value: v };
    }
    return { changed: false, value: this.value };
  }
}

// Schmitt trigger: عتبتين (دخول/خروج) عشان الضغطة ما تتكرر بالغلط
export class Pinch {
  constructor({ enter, exit }) {
    this.enter = enter;
    this.exit = exit;
    this.on = false;
  }
  update(ratio) {
    const was = this.on;
    this.on = was ? ratio < this.exit : ratio < this.enter;
    return { on: this.on, pressed: !was && this.on, released: was && !this.on };
  }
}
