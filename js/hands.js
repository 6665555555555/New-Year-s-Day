// تشغيل الكاميرا + MediaPipe Hands + رسم الهيكل فوق الفيديو
import { CONFIG } from './config.js';

const CONN = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17],
];

export async function startHands({ video, canvas, onFrame }) {
  if (!window.Hands) throw new Error('مكتبة تتبع اليد ما انحمّلت، تأكد من الإنترنت');

  const hands = new Hands({ locateFile: (f) => CONFIG.urls.mediapipeHands + f });
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });

  const ctx = canvas.getContext('2d');
  const fit = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * d;
    canvas.height = canvas.clientHeight * d;
  };
  new ResizeObserver(fit).observe(canvas);
  fit();

  // نفس منطق object-fit: cover + المرآة عشان الهيكل يطابق الفيديو بالضبط
  function draw(lm) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!lm || !video.videoWidth) return;
    const cw = canvas.width, ch = canvas.height;
    const vw = video.videoWidth, vh = video.videoHeight;
    const s = Math.max(cw / vw, ch / vh);
    const ox = (cw - vw * s) / 2, oy = (ch - vh * s) / 2;
    const P = (p) => ({ x: ox + (1 - p.x) * vw * s, y: oy + p.y * vh * s });
    const d = canvas.width / canvas.clientWidth;

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2 * d;
    for (const [a, b] of CONN) {
      const A = P(lm[a]), B = P(lm[b]);
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    for (const p of lm) {
      const q = P(p);
      ctx.beginPath(); ctx.arc(q.x, q.y, 3.5 * d, 0, Math.PI * 2); ctx.fill();
    }
  }

  hands.onResults((res) => {
    const lm = res.multiHandLandmarks?.[0] ?? null;
    draw(lm);
    onFrame(lm);
  });

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();

  // حلقة إرسال: ما نرسل إطار جديد قبل ما يخلص القديم
  let busy = false, stopped = false;
  const pump = async () => {
    if (stopped) return;
    if (!busy && video.readyState >= 2) {
      busy = true;
      try { await hands.send({ image: video }); } catch { /* نتجاهل إطار واحد */ }
      busy = false;
    }
    requestAnimationFrame(pump);
  };
  pump();

  return {
    stop() {
      stopped = true;
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
