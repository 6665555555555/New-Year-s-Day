// المنسّق: آلة الحالات (decorate → name → reveal) وربط الإيد والواجهة
import { CONFIG } from './config.js';
import { readFingers, classifyPose, countNumber, pinchRatio, Stable, Pinch } from './gestures.js';
import { createStage } from './stage.js';
import { Tree } from './tree.js';
import { Gifts } from './gifts.js';
import { Drawing } from './drawing.js';
import { startHands } from './hands.js';

const S = Object.freeze({ DECORATE: 'decorate', NAME: 'name', REVEAL: 'reveal' });
const LETTERS = ['ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي','ء','ة'];
const $ = (id) => document.getElementById(id);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export class App {
  constructor() {
    this.phase = S.DECORATE;
    this.name = '';
    this.photoImgs = [];
    this.photoUrls = [];
    this.zoom = 1;
    this.lastSeen = 0;
    this.lastLightToggle = -Infinity;
    this.msg = '';
    this.msgUntil = 0;
    this.statusAt = 0;
    this.time = 0;
    this.last = performance.now();

    this.pointer = { x: innerWidth / 2, y: innerHeight / 2, visible: false };
    this.hovered = null;
    this.pinch = new Pinch({ enter: CONFIG.gesture.pinchEnter, exit: CONFIG.gesture.pinchExit });
    this.poseStable = new Stable(CONFIG.gesture.poseFrames);
    this.digitStable = new Stable(CONFIG.gesture.digitFrames);

    this.stage = createStage($('tree-canvas'));
    this.tree = new Tree(this.stage);
    this.drawing = new Drawing($('draw-canvas'));
    this.gifts = null;

    this.dom = {
      status: $('status'), cursor: $('cursor'), controls: $('controls'), panel: $('name-panel'),
      nameText: $('name-display'), done: $('done-name'), photoBtn: $('photo-btn'),
      photoInput: $('photo-input'), revealWrap: $('reveal-wrap'), revealName: $('reveal-name'),
      restart: $('restart'), letters: $('letters'),
    };
    this._buildLetters();
    this._bindUI();
    this._refreshName();
    requestAnimationFrame((t) => this._loop(t));
  }

  async start() {
    try {
      await startHands({ video: $('video'), canvas: $('hand-canvas'), onFrame: (lm) => this.onHand(lm) });
      this.say('افتح إيدك لتتشكل الشجرة ✋', 3000);
    } catch (err) {
      this.dom.status.textContent = 'ما قدرت أفتح الكاميرا: ' + (err.message || err.name) +
        '. تأكد إن الصفحة من HTTPS وسامح للكاميرا.';
    }
  }

  // ---------- استقبال إطارات اليد ----------
  onHand(lm) {
    if (!lm) return;
    this.lastSeen = performance.now();
    const f = readFingers(lm);

    this.pointer.x = clamp01((1 - lm[8].x - 0.1) / 0.8) * innerWidth;
    this.pointer.y = clamp01((lm[8].y - 0.1) / 0.8) * innerHeight;
    this.pointer.visible = true;

    const p = this.pinch.update(pinchRatio(lm));
    if (p.pressed) this._onPress();
    if (p.released) this.drawing.end();
    if (this.pinch.on && this.phase === S.NAME) this.drawing.add(this.pointer.x, this.pointer.y);

    if (this.phase === S.REVEAL) {
      const ev = this.digitStable.push(countNumber(f));
      if (ev.changed && ev.value > 0 && this.gifts) {
        const r = this.gifts.open(ev.value);
        if (r === 'ok') this.say(`فتحت الهدية ${ev.value} 🎁`);
        else if (r === 'already') this.say(`الهدية ${ev.value} انفتحت من قبل`, 2000);
      }
      return;
    }

    const pose = classifyPose(f);
    const ev = this.poseStable.push(pose);
    if (ev.changed) this._onPose(ev.value);

    if (pose === 'open') this.tree.setRotation((1 - lm[9].x - 0.5) * Math.PI * 1.6);
    if (pose === 'point' && !this.pinch.on) this.zoom = 1.5 - clamp01((0.85 - lm[8].y) / 0.6) * 0.9;
  }

  _onPose(pose) {
    if (this.phase !== S.DECORATE) return;
    if (pose === 'open') this.tree.setFormed(true);
    else if (pose === 'fist') this.tree.setFormed(false);
    else if (pose === 'peace') {
      const now = performance.now();
      if (now - this.lastLightToggle > CONFIG.gesture.peaceCooldownMs) {
        this.tree.setLights(!this.tree.lights);
        this.lastLightToggle = now;
      }
    }
  }

  // ضغطة جديدة: زر تحت المؤشر؟ ارسم / حط نجمة / لا شي
  _onPress() {
    if (this.hovered) { this.hovered.click(); return; }
    if (this.phase === S.NAME) {
      this.drawing.begin(this.pointer.x, this.pointer.y);
      return;
    }
    if (this.phase === S.DECORATE && this.tree.formed && this.tree.progressValue >= CONFIG.gesture.formReady) {
      const ndc = new THREE.Vector2(
        (this.pointer.x / innerWidth) * 2 - 1,
        -(this.pointer.y / innerHeight) * 2 + 1
      );
      const hit = this.tree.hitTest(ndc, this.stage.camera);
      if (hit) this.tree.addStar(hit);
    }
  }

  // ---------- الواجهة ----------
  _bindUI() {
    const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
    on('toggle', 'click', () => this.tree.setFormed(!this.tree.formed));
    on('lights', 'click', () => this.tree.setLights(!this.tree.lights));
    on('topper', 'click', () => this._placeTopper());
    on('next', 'click', () => this._goName());
    on('clear-draw', 'click', () => this.drawing.clear());
    on('read-draw', 'click', () => this._readDrawing());
    on('photo-btn', 'click', () => this.dom.photoInput.click());
    this.dom.photoInput.addEventListener('change', (e) => this._onPhotos([...e.target.files]));
    on('done-name', 'click', () => this._goReveal());
    on('restart', 'click', () => location.reload());
  }

  _buildLetters() {
    const add = (label, action, cls = '') => {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = 'hoverable ' + cls;
      b.addEventListener('click', () => { action(); this._refreshName(); });
      this.dom.letters.appendChild(b);
    };
    for (const ch of LETTERS) add(ch, () => { if (this.name.length < 20) this.name += ch; });
    add('مسافة', () => { if (this.name && !this.name.endsWith(' ') && this.name.length < 20) this.name += ' '; }, 'wide');
    add('⌫ حذف', () => { this.name = this.name.slice(0, -1); }, 'wide');
  }

  _refreshName() {
    this.dom.nameText.textContent = this.name || '…';
    this.dom.done.disabled = !this.name.trim();
  }

  say(text, ms = 2500) {
    this.msg = text;
    this.msgUntil = performance.now() + ms;
  }

  _placeTopper() {
    if (!this.tree.formed || this.tree.progressValue < CONFIG.gesture.formReady) {
      this.say('افتح إيدك أول لتتشكل الشجرة');
      return;
    }
    this.say(this.tree.placeTopper() ? 'ثبّت النجمة فوق الشجرة ⭐' : 'النجمة فوق منصوبة من قبل');
  }

  async _readDrawing() {
    if (!this.drawing.hasInk) return this.say('ارسم الاسم أولاً بالسبابة');
    this.say('⏳ جاري قراءة الرسم...', 20000);
    try {
      const text = await this.drawing.readText(CONFIG.urls.tesseract);
      if (text) {
        this.name = text.slice(0, 20);
        this._refreshName();
        this.say(`قرأت: ${this.name} (تقدر تعدّله بالحروف)`, 4000);
      } else {
        this.say('ما قدرت أقرأ الرسم، جرب ترسم أكبر أو استخدم الحروف', 4000);
      }
    } catch {
      this.say('ما قدرت أقرأ الرسم، تأكد من الإنترنت أو استخدم الحروف', 4000);
    }
  }

  async _onPhotos(files) {
    this.photoUrls.forEach((u) => URL.revokeObjectURL(u));
    this.photoUrls = [];
    this.photoImgs = [];
    for (const f of files) {
      const url = URL.createObjectURL(f);
      this.photoUrls.push(url);
      const img = new Image();
      img.src = url;
      try { await img.decode(); this.photoImgs.push(img); } catch { /* صورة ما تنقرأ */ }
    }
    this.dom.photoBtn.textContent = this.photoImgs.length ? `📷 ${this.photoImgs.length} صور ✓` : '📷 اختر صور';
  }

  // ---------- الانتقال بين المراحل ----------
  _goName() {
    this.phase = S.NAME;
    this.dom.controls.classList.add('hidden');
    this.dom.panel.classList.remove('hidden');
  }

  _goReveal() {
    if (!this.name.trim()) return;
    this.phase = S.REVEAL;
    this.dom.panel.classList.add('hidden');
    this.dom.controls.classList.add('hidden');
    this.drawing.clear();
    this.tree.setFormed(true);
    this.tree.setLights(true);
    this.gifts = new Gifts(this.stage, this.photoImgs);
    this.say('اعرض أصابعك من 1 إلى 5 لتفتح الهدية 🎁', 4000);
    setTimeout(() => {
      this.dom.revealName.textContent = this.name.trim();
      this.dom.revealWrap.classList.add('show');
      this.dom.restart.classList.remove('hidden');
    }, 2400);
  }

  // ---------- الحلقة الرئيسية ----------
  _statusText(now) {
    if (now < this.msgUntil) return this.msg;
    if (this.phase === S.NAME) return 'اكتب الاسم: ارسم بالسبابة (إبهام+سبابة واسحب) أو استخدم الحروف';
    if (this.phase === S.REVEAL) return 'اعرض أصابعك من 1 إلى 5 لتفتح الهدية 🎁';
    if (!this.pointer.visible) return 'ورّي إيدك للكاميرا 🖐️ أو استخدم الأزرار';
    if (!this.tree.formed) return 'افتح إيدك لتتشكل الشجرة ✋';
    return 'السبابة على الشجرة + (إبهام+سبابة) = نجمة ⭐\nزر «⭐ ثبّت النجمة فوق» للقمة\nلما تخلص اضغط «انتهيت ✨»';
  }

  _updateHover() {
    const el = this.pointer.visible ? this._findHoverable() : null;
    if (el === this.hovered) return;
    this.hovered?.classList.remove('hover');
    el?.classList.add('hover');
    this.hovered = el;
  }

  _findHoverable() {
    for (const el of document.elementsFromPoint(this.pointer.x, this.pointer.y)) {
      if (el.classList?.contains('hoverable') && !el.disabled) return el;
    }
    return null;
  }

  _updateCursor() {
    const c = this.dom.cursor;
    c.style.left = this.pointer.x + 'px';
    c.style.top = this.pointer.y + 'px';
    c.style.display = this.pointer.visible ? 'block' : 'none';
    c.classList.toggle('pinch', this.pinch.on);
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;

    const idle = now - this.lastSeen > CONFIG.gesture.idleMs;
    this.tree.idleSpin = idle;
    this.pointer.visible = !idle;

    this.tree.tick(dt, this.time);
    this.gifts?.tick(dt, this.stage.camera);
    this.stage.tick(dt, this.time, this.zoom);
    this.drawing.render();

    this._updateHover();
    this._updateCursor();
    if (now - this.statusAt > 250) {
      this.statusAt = now;
      this.dom.status.textContent = this._statusText(now);
    }
    requestAnimationFrame((t) => this._loop(t));
  }
}
