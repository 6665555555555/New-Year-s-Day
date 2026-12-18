// كل الأرقام والإعدادات بمكان وحد — تعدّلها من هنا بدون ما تلمس المنطق
export const CONFIG = {
  urls: {
    mediapipeHands: 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/',
    tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  },
  tree: { foliageStart: -3.6, topY: 4.2, radius: 3.0, tiers: 18, groundY: -5.0 },
  gifts: {
    xs: [-2.6, -1.3, 0, 1.3, 2.6],
    z: 5.4,
    colors: [0xc62828, 0x1e88e5, 0x2e7d32, 0x8e24aa, 0xef6c00],
  },
  gesture: {
    pinchEnter: 0.32,     // نسبة المسافة إبهام-سبابة لبداية الضغطة
    pinchExit: 0.5,       // أكبر منها بشوي لنهاية الضغطة (يمنع الرعشة)
    poseFrames: 4,        // كم إطار لازم الوضعية تثبت
    digitFrames: 8,       // كم إطار لازم الرقم يثبت لفتح الهدية
    idleMs: 1000,         // بعد هذي المدة بدون إيد نعتبرها مختفية
    formReady: 0.95,      // نسبة التشكيل اللي تسمح بوضع النجوم
    peaceCooldownMs: 1200,
  },
  stage: { maxDpr: 2 },
};
