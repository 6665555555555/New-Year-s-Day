// المسرح: renderer + كاميرا + إضاءة + أرض + ثلج (ما يعرف شي عن الشجرة)
import { CONFIG } from './config.js';

export function makeTextures() {
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };

  const gc = canvas(128, 128), gg = gc.getContext('2d');
  const gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = gr;
  gg.fillRect(0, 0, 128, 128);

  const sc = canvas(128, 128), sg = sc.getContext('2d');
  const sr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  sr.addColorStop(0, 'rgba(0,0,0,0.85)');
  sr.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = sr;
  sg.fillRect(0, 0, 128, 128);

  // فرع صنوبر مرسوم: ساق وإبر على الجانبين
  const nc = canvas(128, 256), ng = nc.getContext('2d');
  ng.lineCap = 'round';
  const shades = ['#1f5d2a', '#2d7a3a', '#3f9148', '#56a85c', '#154a22', '#2a6e35'];
  for (let k = 0; k < 64; k++) {
    const t = k / 64, y = 250 - t * 244;
    for (const side of [-1, 1]) {
      const L = (1 - t * 0.55) * (40 + Math.random() * 14);
      const dx = side * L * (0.85 + Math.random() * 0.25);
      const dy = L * (-0.15 + Math.random() * 0.45);
      ng.strokeStyle = shades[(Math.random() * shades.length) | 0];
      ng.lineWidth = 2.2;
      ng.beginPath();
      ng.moveTo(64, y);
      ng.quadraticCurveTo(64 + dx * 0.5, y - L * 0.1, 64 + dx, y + dy);
      ng.stroke();
    }
  }
  ng.strokeStyle = '#3b2a1a';
  ng.lineWidth = 3;
  ng.beginPath(); ng.moveTo(64, 254); ng.lineTo(64, 4); ng.stroke();

  const needle = new THREE.CanvasTexture(nc);
  needle.encoding = THREE.sRGBEncoding;
  return { glow: new THREE.CanvasTexture(gc), shadow: new THREE.CanvasTexture(sc), needle };
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03040b);
  scene.fog = new THREE.FogExp2(0x03040b, 0.018);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const textures = makeTextures();

  scene.add(new THREE.HemisphereLight(0x9ec9ff, 0x1a0f08, 0.6));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.6);
  key.position.set(6, 10, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ea8ff, 0.9);
  rim.position.set(-8, 4, -6);
  scene.add(rim);
  const warm = new THREE.PointLight(0xffb74d, 2.2, 30, 2);
  warm.position.set(0, 0, 6);
  scene.add(warm);
  const top = new THREE.PointLight(0xffd54f, 3, 12, 2);
  top.position.set(0, CONFIG.tree.topY + 1, 0.5);
  scene.add(top);

  // بيئة وهمية للانعكاسات المعدنية (الزينة تلمع)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x202630);
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xfff3d0 });
  panelMat.color.multiplyScalar(3);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), panelMat);
    const a = (i / 6) * Math.PI * 2;
    p.position.set(Math.cos(a) * 14, 6, Math.sin(a) * 14);
    p.lookAt(0, 0, 0);
    env.add(p);
  }
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshStandardMaterial({ color: 0xe6eef7, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = CONFIG.tree.groundY;
  scene.add(ground);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = CONFIG.tree.groundY + 0.02;
  scene.add(contact);

  // ثلج متساقط
  const SNOW = 1200;
  const snowPos = new Float32Array(SNOW * 3);
  for (let i = 0; i < SNOW; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 28;
    snowPos[i * 3 + 1] = CONFIG.tree.groundY + Math.random() * 18;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  scene.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({
    size: 0.07, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false,
  })));

  // نجوم الخلفية
  const starPos = new Float32Array(500 * 3);
  for (let i = 0; i < 500; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = 120;
    starPos[i * 3] = r * s * Math.cos(t);
    starPos[i * 3 + 1] = Math.abs(r * u) + 5;
    starPos[i * 3 + 2] = r * s * Math.sin(t);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.4, color: 0xffffff, sizeAttenuation: false })));

  let camDist = 19;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.stage.maxDpr);
    const w = canvas.clientWidth, h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // الزوم يتحكم بالمسافة، والشاشة الضيقة تبعّد الكاميرا تلقائياً
  function tick(dt, t, zoom) {
    const base = Math.max(17, 11 / camera.aspect);
    camDist += (base * zoom - camDist) * Math.min(1, dt * 3);
    camera.position.set(0, 1.6, camDist);
    camera.lookAt(0, 0.4, 0);

    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW; i++) {
      sp[i * 3 + 1] -= dt * (0.6 + (i % 5) * 0.08);
      sp[i * 3] += Math.sin(t + i) * dt * 0.1;
      if (sp[i * 3 + 1] < CONFIG.tree.groundY) sp[i * 3 + 1] += 18;
    }
    snowGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }

  return { renderer, scene, camera, textures, tick };
}
