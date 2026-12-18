// الهدايا المرقمة (1-5) والصور اللي تطلع منها
import { CONFIG } from './config.js';

const ease = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const mesh = (geo, mat, x, y, z) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};

function numberSprite(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 96px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd54f';
  g.shadowColor = '#ffb300';
  g.shadowBlur = 18;
  g.fillText(String(n), 64, 68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthTest: false,
  }));
  s.scale.set(0.9, 0.9, 1);
  return s;
}

function heartTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  gr.addColorStop(0, '#fff3c4');
  gr.addColorStop(1, '#b8860b');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  g.font = '150px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('💛', 128, 140);
  return new THREE.CanvasTexture(c);
}

export class Gifts {
  constructor(stage, images) {
    this.scene = stage.scene;
    this.tex = stage.textures;
    this.t = 0;
    this.gold = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.2, metalness: 0.9 });
    this.gifts = [];
    this.photos = [];
    const { xs, z, colors } = CONFIG.gifts;
    xs.forEach((x, i) => this.gifts.push(this._gift(i, x, z, colors[i])));
    xs.forEach((x, i) => this.photos.push(this._photo(i, x, z, images?.[i] ?? null)));
  }

  // يرجع: ok | already | notready
  open(n) {
    const gf = this.gifts[n - 1];
    if (!gf) return 'notready';
    if (gf.target === 1) return 'already';
    gf.target = 1;
    const p = this.photos[n - 1];
    p.started = true;
    p.t = -0.9; // تأخير بسيط بعد ما يبدأ الغطاء يفتح
    return 'ok';
  }

  _gift(i, x, z, color) {
    const w = 1.1, h = 0.9, d = 1.0;
    const body = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(w, h, d), body, 0, h / 2, 0));
    g.add(mesh(new THREE.BoxGeometry(0.14, h * 1.01, d * 1.01), this.gold, 0, h / 2, 0));

    // الغطاء يدور من الخلف
    const lid = new THREE.Group();
    lid.position.set(0, h, -d / 2);
    lid.add(mesh(new THREE.BoxGeometry(w + 0.08, 0.2, d + 0.08), body, 0, 0.1, d / 2));
    lid.add(mesh(new THREE.BoxGeometry(0.14, 0.22, d + 0.1), this.gold, 0, 0.1, d / 2));
    const loop = mesh(new THREE.TorusGeometry(0.22, 0.04, 10, 20), this.gold, 0, 0.25, d / 2);
    loop.rotation.x = Math.PI / 2;
    lid.add(loop);
    g.add(lid);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.glow, color: 0xffe082, blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, opacity: 0,
    }));
    glow.position.set(0, h + 0.2, 0);
    glow.scale.set(2.4, 2.4, 1);
    g.add(glow);

    const num = numberSprite(i + 1);
    num.position.set(0, h + 1.3, 0);
    g.add(num);

    g.position.set(x, CONFIG.tree.groundY, z);
    g.scale.setScalar(1e-3);
    this.scene.add(g);
    return { g, lid, glow, i, target: 0, open: 0 };
  }

  _photo(i, x, z, img) {
    let tex, aspect = 1;
    if (img) {
      tex = new THREE.Texture(img);
      tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      aspect = (img.naturalWidth / img.naturalHeight) || 1;
    } else {
      tex = heartTexture();
    }
    const h = 2.1, w = Math.min(3, Math.max(1.4, h * aspect));
    const g = new THREE.Group();
    g.add(mesh(new THREE.PlaneGeometry(w + 0.22, h + 0.22),
      new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.6 }), 0, 0, -0.02));
    g.add(mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0));
    g.scale.setScalar(1e-3);
    this.scene.add(g);
    return {
      g, started: false, t: 0,
      from: new THREE.Vector3(x, CONFIG.tree.groundY + 1.4, z),
      target: new THREE.Vector3(x, 2.8, 6.6),
      ph: Math.random() * Math.PI * 2,
    };
  }

  tick(dt, camera) {
    this.t += dt;
    for (const gf of this.gifts) {
      const appear = ease(clamp01((this.t - gf.i * 0.15) / 0.8));
      gf.g.scale.setScalar(Math.max(1e-3, appear));
      gf.open += (gf.target - gf.open) * Math.min(1, dt * 2.2);
      gf.lid.rotation.x = -ease(clamp01(gf.open)) * 2.3;
      gf.glow.material.opacity = gf.open * 0.9;
    }
    for (const p of this.photos) {
      if (!p.started) continue;
      p.t += dt;
      const e = ease(clamp01(p.t / 1.6));
      p.g.position.lerpVectors(p.from, p.target, e);
      p.g.position.y += Math.sin(this.t * 1.5 + p.ph) * 0.12 * e;
      p.g.scale.setScalar(Math.max(1e-3, e));
      p.g.lookAt(camera.position);
    }
  }
}
