// FacePilot hero: a neon tunnel with meteors flying at you.
// The view shifts with the pointer (or device tilt), like the app's head-tracked parallax.
import * as THREE from 'three';

const canvas = document.getElementById('tunnel');
if (canvas) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06122b, 0.022);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);

  const W = 7, H = 5, DEPTH = 120, SPACING = 6;

  // tunnel frames (cyan / magenta)
  const frames = [];
  const frameGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(W * 2, H * 2));
  for (let i = 0; i < DEPTH / SPACING; i++) {
    const mat = new THREE.LineBasicMaterial({ color: i % 2 ? 0xff3ec8 : 0x3ef2ff, transparent: true, opacity: 0.75 });
    const f = new THREE.LineSegments(frameGeo, mat);
    f.position.z = -i * SPACING;
    scene.add(f);
    frames.push(f);
  }
  // long rails along the corners and edges
  const railPts = [];
  for (const x of [-W, 0, W]) for (const y of [-H, H]) railPts.push(x, y, 0, x, y, -DEPTH);
  for (const y of [-H, 0, H]) for (const x of [-W, W]) railPts.push(x, y, 0, x, y, -DEPTH);
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPts, 3));
  scene.add(new THREE.LineSegments(railGeo, new THREE.LineBasicMaterial({ color: 0x3ef2ff, transparent: true, opacity: 0.25 })));

  // stars
  const starPts = [];
  for (let i = 0; i < 900; i++) starPts.push((Math.random() - .5) * 60, (Math.random() - .5) * 40, -Math.random() * DEPTH);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  // meteors: low-poly bumpy rocks
  scene.add(new THREE.AmbientLight(0x6070ff, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.PointLight(0xff3ec8, 30, 40); rim.position.set(-4, -2, -6); scene.add(rim);
  function rockGeo() {
    const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
    const p = g.attributes.position, v = new THREE.Vector3(), cache = new Map();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = v.toArray().map(n => n.toFixed(3)).join();
      if (!cache.has(k)) cache.set(k, 0.75 + Math.random() * 0.45);
      v.multiplyScalar(cache.get(k)); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7f99, roughness: 0.9, flatShading: true });
  const rocks = [];
  const cells = [-W * 2 / 3, 0, W * 2 / 3];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(rockGeo(), rockMat);
    reset(m, -Math.random() * DEPTH);
    scene.add(m); rocks.push(m);
  }
  function reset(m, z) {
    m.position.set(cells[(Math.random() * 3) | 0], Math.random() < .5 ? -H / 2 : H / 2, z);
    m.scale.setScalar(0.9 + Math.random() * 0.8);
    m.userData.spin = new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.02);
  }

  // parallax target (pointer / tilt)
  const target = new THREE.Vector2(), look = new THREE.Vector2();
  addEventListener('pointermove', e => target.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5));
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;
    target.set(THREE.MathUtils.clamp(e.gamma / 40, -.5, .5), THREE.MathUtils.clamp((e.beta - 45) / 40, -.5, .5));
  });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const speed = reduce ? 4 : 18;
  let last = performance.now(), visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  renderer.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!visible) return;
    const dz = speed * dt;
    for (const f of frames) { f.position.z += dz; if (f.position.z > 4) f.position.z -= DEPTH; }
    for (const r of rocks) {
      r.position.z += dz * 1.6;
      r.rotation.x += r.userData.spin.x; r.rotation.y += r.userData.spin.y;
      if (r.position.z > 6) reset(r, -DEPTH + Math.random() * 10);
    }
    const sp = starGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) { let z = sp.getZ(i) + dz * 0.6; if (z > 4) z -= DEPTH; sp.setZ(i, z); }
    sp.needsUpdate = true;
    look.lerp(target, 0.06);
    camera.position.set(look.x * 5, -look.y * 3.5, 8);
    camera.lookAt(look.x * 1.5, -look.y * 1, -30);
    renderer.render(scene, camera);
  });
}
