// رسم الاسم بالإيد على الشاشة + قراءته بـ OCR (يحمّل Tesseract عند الحاجة فقط)
const MAX_POINTS = 5000;
let tesseractPromise = null;

function loadTesseract(url) {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractPromise) {
    tesseractPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => { tesseractPromise = null; reject(new Error('load')); };
      document.head.append(s);
    });
  }
  return tesseractPromise;
}

export class Drawing {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.strokes = [];
    this.current = null;
    this.points = 0;
    this.dirty = true;
    this.dpr = 1;
    this.worker = null;
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = innerWidth * this.dpr;
    this.canvas.height = innerHeight * this.dpr;
    this.dirty = true;
  }

  get hasInk() {
    return this.strokes.some((s) => s.length > 1);
  }

  begin(x, y) {
    if (this.points >= MAX_POINTS) return;
    this.current = [{ x, y }];
    this.strokes.push(this.current);
    this.points++;
    this.dirty = true;
  }

  add(x, y) {
    if (!this.current || this.points >= MAX_POINTS) return;
    this.current.push({ x, y });
    this.points++;
    this.dirty = true;
  }

  end() { this.current = null; }

  clear() {
    this.strokes = [];
    this.current = null;
    this.points = 0;
    this.dirty = true;
  }

  render() {
    if (!this.dirty) return;
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffe082';
    ctx.shadowColor = '#ffb300';
    ctx.shadowBlur = 14;
    for (const s of this.strokes) {
      if (s.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
      ctx.stroke();
    }
    this.dirty = false;
  }

  // يحوّل الرسم لصورة أبيض وأسود بالحجم المناسب للـ OCR
  _rasterize() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of this.strokes) for (const p of s) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = 40, scale = 2;
    const c = document.createElement('canvas');
    c.width = (maxX - minX + pad * 2) * scale;
    c.height = (maxY - minY + pad * 2) * scale;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.setTransform(scale, 0, 0, scale, -(minX - pad) * scale, -(minY - pad) * scale);
    g.strokeStyle = '#000';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of this.strokes) {
      if (s.length < 2) continue;
      g.beginPath();
      g.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) g.lineTo(s[i].x, s[i].y);
      g.stroke();
    }
    return c;
  }

  async readText(url) {
    if (!this.hasInk) throw new Error('empty');
    const T = await loadTesseract(url);
    if (!this.worker) this.worker = await T.createWorker('ara');
    const { data } = await this.worker.recognize(this._rasterize());
    return (data.text || '').replace(/\s+/g, ' ').trim();
  }
}
