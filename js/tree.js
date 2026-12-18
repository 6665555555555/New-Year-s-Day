// الشجرة نفسها: أفرع، زينة، حبل أضواء، نجمة، ونجوم توضع بالإيد
import { CONFIG } from './config.js';

const { foliageStart: FS, topY: TOP, radius: R, tiers: TIERS, groundY: GY } = CONFIG.tree;
const ease = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const randSphere = (r) => {
  const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return new THREE.Vector3(r * s * Math.cos(t), r * u, r * s * Math.sin(t));
};

function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.5;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  return s;
}
const STAR_GEO = new THREE.ExtrudeGeometry(starShape(), {
  depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1,
});
const GOLD = new THREE.MeshStandardMaterial({
  color: 0xffd54f, metalness: 1, roughness: 0.2, emissive: 0xffa000, emissiveIntensity: 0.9,
});

export class Tree {
  constructor(stage) {
    this.scene = stage.scene;
    this.tex = stage.textures;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // الحالة
    this.formed = false;
    this.progress = 0;
    this._lastP = -1;
    this.lights = true;
    this.lightLevel = 1;
    this.rotTarget = 0;
    this.rot = 0;
    this.spin = 0;
    this.idleSpin = true;
    this.placed = [];
    this.topperPlaced = false;

    this.raycaster = new THREE.Raycaster();
    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YXZ';
    this.tmpQ = new THREE.Quaternion();
    this.tmpV = new THREE.Vector3();
    this.tmpC = new THREE.Color();

    this._buildTrunk();
    this._buildFoliage();
    this._buildOrnaments();
    this._buildLights();
    this._buildStar();
    this._buildHit();
    this._buildSparks();
  }

  _buildTrunk() {
    const h = FS - GY + 0.4;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.45, h, 14),
      new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.95 })
    );
    m.position.y = (GY + FS) / 2;
    this.group.add(m);
  }

  _buildFoliage() {
    const data = [];
    for (let k = 0; k < TIERS; k++) {
      const h = k / (TIERS - 1), yT = FS + h * (TOP - FS), rT = R * (1 - h) + 0.2;
      const nb = 10 + Math.round((1 - h) * 8);
      for (let b = 0; b < nb; b++) {
        const ang = (b / nb) * Math.PI * 2 + k * 0.4 + Math.random() * 0.25;
        for (let c = 0; c < 7; c++) {
          const f = c / 7, d = 0.15 + f * rT * 0.95;
          data.push({
            home: new THREE.Vector3(Math.cos(ang) * d, yT + 0.4 * (1 - f) - 0.9 * f * f - Math.random() * 0.1, Math.sin(ang) * d),
            hq: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.6 - Math.random() * 0.5, Math.random() * Math.PI * 2, Math.random() * Math.PI, 'YXZ')),
            sq: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
            sPos: randSphere(11),
            s: 0.9 * (1 - 0.5 * f) * (0.8 + 0.4 * Math.random()),
            d: Math.random(),
          });
        }
      }
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1.1, 2.2),
      new THREE.MeshStandardMaterial({ map: this.tex.needle, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75 }),
      data.length
    );
    for (let i = 0; i < data.length; i++) {
      this.tmpC.setHSL(0.3 + Math.random() * 0.06, 0.45 + Math.random() * 0.2, 0.18 + Math.random() * 0.14);
      mesh.setColorAt(i, this.tmpC);
    }
    this.group.add(mesh);
    this.cards = mesh;
    this.cardData = data;
  }

  _buildOrnaments() {
    const COLORS = [0xffd54f, 0xffd54f, 0xc62828, 0xc0c0c0, 0x1e88e5, 0xffffff];
    this.orn = [];
    for (let i = 0; i < 130; i++) {
      const h = Math.random() * 0.92 + 0.04, yO = FS + h * (TOP - FS);
      const r = (R * (1 - h) + 0.2) * (0.75 + Math.random() * 0.2), a = Math.random() * Math.PI * 2;
      this.orn.push({
        home: new THREE.Vector3(Math.cos(a) * r, yO, Math.sin(a) * r),
        sPos: randSphere(11),
        size: 0.8 + Math.random() * 0.4,
        d: Math.random(),
        color: COLORS[(Math.random() * COLORS.length) | 0],
      });
    }
    this.ornMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.14, 20, 14),
      new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.18 }),
      this.orn.length
    );
    this.orn.forEach((o, i) => { this.tmpC.setHex(o.color); this.ornMesh.setColorAt(i, this.tmpC); });
    this.group.add(this.ornMesh);
  }

  _buildLights() {
    const N = 260, TURNS = 9;
    const palette = [0xffe9a8, 0xff5252, 0xffd740, 0x40c4ff, 0xff4081, 0x69f0ae, 0xe040fb];
    this.bulbHome = []; this.bulbS = []; this.bulbD = []; this.bulbPh = []; this.bulbBase = [];
    this.bulbE = new Float32Array(N);
    const helix = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), h = 0.02 + u * 0.96, y = FS + h * (TOP - FS);
      const r = (R * (1 - h) + 0.2) * 1.08 + 0.12, a = u * TURNS * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      this.bulbHome.push(p);
      helix.push(p);
      this.bulbS.push(randSphere(11));
      this.bulbD.push(Math.random() * 0.6);
      this.bulbPh.push(Math.random() * Math.PI * 2);
      this.bulbBase.push(new THREE.Color(palette[(Math.random() * palette.length) | 0]));
    }
    this.bulbPos = new Float32Array(N * 3);
    this.bulbCol = new Float32Array(N * 3);
    this.bulbGeo = new THREE.BufferGeometry();
    this.bulbGeo.setAttribute('position', new THREE.BufferAttribute(this.bulbPos, 3));
    this.bulbGeo.setAttribute('color', new THREE.BufferAttribute(this.bulbCol, 3));
    this.bulbs = new THREE.Points(this.bulbGeo, new THREE.PointsMaterial({
      size: 0.34, map: this.tex.glow, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.wireMat = new THREE.LineBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0 });
    this.group.add(this.bulbs, new THREE.Line(new THREE.BufferGeometry().setFromPoints(helix), this.wireMat));
  }

  _glow(size) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.glow, color: 0xffd54f, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    sp.scale.setScalar(size);
    return sp;
  }

  _buildStar() {
    this.star = new THREE.Group();
    this.star.position.set(0, TOP + 0.45, 0);
    this.star.add(new THREE.Mesh(STAR_GEO, GOLD), this._glow(3.4));
    this.group.add(this.star);
  }

  _buildHit() {
    // سطح خفي للمؤشر: نعرف وين الإصبع يشير على الشجرة
    this.hit = new THREE.Mesh(
      new THREE.ConeGeometry(3.3, TOP - FS + 0.3, 24, 1, true),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    this.hit.position.y = (FS + TOP) / 2;
    this.group.add(this.hit);
  }

  _buildSparks() {
    const N = 140, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 3.5;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = GY + Math.random() * 10;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.2, map: this.tex.glow, color: 0xffe082, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.sparks);
  }

  // تحديث مواقع الأفرع والزينة (يُستدعى فقط لما التقدم يتغير)
  _animate() {
    const P = this.progress, d = this.dummy;
    for (let i = 0; i < this.cardData.length; i++) {
      const c = this.cardData[i];
      const e = ease(clamp01((P - c.d * 0.5) / 0.5));
      d.position.lerpVectors(c.sPos, c.home, e);
      this.tmpQ.copy(c.sq).slerp(c.hq, e);
      d.quaternion.copy(this.tmpQ);
      d.scale.setScalar(Math.max(1e-4, c.s * e));
      d.updateMatrix();
      this.cards.setMatrixAt(i, d.matrix);
    }
    this.cards.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.orn.length; i++) {
      const o = this.orn[i];
      const e = ease(clamp01((P - o.d * 0.5) / 0.5));
      d.position.lerpVectors(o.sPos, o.home, e);
      d.quaternion.identity();
      d.scale.setScalar(Math.max(1e-4, o.size * e));
      d.updateMatrix();
      this.ornMesh.setMatrixAt(i, d.matrix);
    }
    this.ornMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.bulbHome.length; i++) {
      const e = ease(clamp01((P - this.bulbD[i] * 0.5) / 0.5));
      this.bulbE[i] = e;
      this.tmpV.lerpVectors(this.bulbS[i], this.bulbHome[i], e);
      this.bulbPos[i * 3] = this.tmpV.x;
      this.bulbPos[i * 3 + 1] = this.tmpV.y;
      this.bulbPos[i * 3 + 2] = this.tmpV.z;
    }
    this.bulbGeo.attributes.position.needsUpdate = true;
    this.wireMat.opacity = 0.75 * P;
  }

  _updateBulbColors(t) {
    for (let i = 0; i < this.bulbHome.length; i++) {
      const b = this.lightLevel * this.bulbE[i] * (0.45 + 0.55 * Math.sin(t * 2.4 + this.bulbPh[i] + i * 0.05));
      const c = this.bulbBase[i];
      this.bulbCol[i * 3] = c.r * b;
      this.bulbCol[i * 3 + 1] = c.g * b;
      this.bulbCol[i * 3 + 2] = c.b * b;
    }
    this.bulbGeo.attributes.color.needsUpdate = true;
  }

  // ---------- واجهة عامة ----------
  setFormed(v) { this.formed = v; }
  setLights(v) { this.lights = v; }
  setRotation(r) { this.rotTarget = r; }
  get progressValue() { return this.progress; }

  tick(dt, t) {
    this.progress += ((this.formed ? 1 : 0) - this.progress) * Math.min(1, dt * 1.6);
    if (Math.abs(this.progress - this._lastP) > 1e-4) {
      this._animate();
      this._lastP = this.progress;
    }
    this.lightLevel += ((this.lights ? 1 : 0) - this.lightLevel) * Math.min(1, dt * 6);
    this._updateBulbColors(t);

    this.rot += (this.rotTarget - this.rot) * Math.min(1, dt * 6);
    if (this.idleSpin) this.spin += dt * 0.25;
    this.group.rotation.y = this.rot + this.spin;
    this.sparks.rotation.y = -t * 0.15;

    this.star.scale.setScalar(Math.max(1e-3, ease(clamp01((this.progress - 0.7) / 0.3))));
    const ep = Math.max(1e-3, ease(clamp01(this.progress)));
    for (const s of this.placed) s.scale.setScalar(ep);
  }

  // من إحداثيات الشاشة (NDC) نرجع نقطة على سطح الشجرة
  hitTest(ndc, camera) {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObject(this.hit, false);
    if (!hits.length) return null;
    const pos = this.group.worldToLocal(hits[0].point.clone());
    const dir = new THREE.Vector3(pos.x, 0, pos.z);
    if (dir.lengthSq() < 1e-6) return null;
    return { pos, dir: dir.normalize() };
  }

  _makePlaced(size) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(STAR_GEO, GOLD), this._glow(1.2 + size));
    g.children[0].scale.setScalar(size);
    return g;
  }

  addStar(hit) {
    if (this.placed.length >= 200) return;
    const g = this._makePlaced(0.42);
    g.position.copy(hit.pos).addScaledVector(hit.dir, 0.15);
    this.group.add(g);
    g.lookAt(this.group.localToWorld(hit.pos.clone().add(hit.dir)));
    this.placed.push(g);
  }

  // النجمة فوق بالضبط وتبقى ثابتة مع دوران الشجرة
  placeTopper() {
    if (this.topperPlaced) return false;
    this.topperPlaced = true;
    this.star.visible = false;
    const g = this._makePlaced(0.85);
    g.position.set(0, TOP + 0.45, 0);
    this.group.add(g);
    this.placed.push(g);
    return true;
  }
}
