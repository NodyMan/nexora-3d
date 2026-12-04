/* --------------------------------------------------------------------------
   Nexora Studio — "Frost" 3D layer
   Glossy voxel snowflakes, an ice pedestal and falling voxel snow, rendered
   with three.js into the fixed .nx-3d canvas behind the page. The scene
   drifts with the scroll (parallax), tilts towards the pointer and turns the
   hero snowflake as you scroll. On the home pages the hero is the coming year
   in gold voxels with snow on top. Red and gold baubles float down the page.
   Loaded by winter.js only during the holiday window. Reduced motion: the
   shapes stand still, but the snow keeps falling, slowly.
   -------------------------------------------------------------------------- */
(() => {
  const THREE = window.THREE;
  const canvas = document.querySelector('.nx-3d');
  if (!THREE || !canvas) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { canvas.remove(); return; }

  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 0, 30);

  /* ---------- light: a soft studio sky reflected in every block ---------- */
  (function environment() {
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 32, 16);
    const col = [];
    const top = new THREE.Color(0xffffff), mid = new THREE.Color(0xdfe6f4), low = new THREE.Color(0xaebbd8), warm = new THREE.Color(0xffb48a);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50, x = p.getX(i) / 50;
      const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(low, -y);
      if (x > 0.35 && y > -0.2) c.lerp(warm, Math.min(1, (x - 0.35) * 1.4) * 0.65);
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.04).texture;
    pmrem.dispose();
  })();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb4c2e0, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-8, 12, 14); scene.add(key);
  const warm = new THREE.PointLight(0xff7a3c, 1.6, 70, 2); warm.position.set(12, 2, 12); scene.add(warm);

  /* ---------- materials ---------- */
  const snow = new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.22, metalness: 0.05, envMapIntensity: 1.1 });
  const ice = new THREE.MeshStandardMaterial({ color: 0xc9dcf7, roughness: 0.12, metalness: 0.15, envMapIntensity: 1.3 });
  const ember = new THREE.MeshStandardMaterial({ color: 0xc0121a, roughness: 0.42, metalness: 0.2, envMapIntensity: 0.55, emissive: 0x8a0a10, emissiveIntensity: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb4600a, roughness: 0.24, metalness: 0.85, envMapIntensity: 1.2, emissive: 0x7a2c00, emissiveIntensity: 0.3 });

  /* ---------- a rounded voxel ---------- */
  function roundedBox(size, radius, seg) {
    const g = new THREE.BoxGeometry(size, size, size, seg, seg, seg);
    const p = g.attributes.position, h = size / 2 - radius, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z)));
      v.sub(c).normalize().multiplyScalar(radius).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const VOXEL = roundedBox(0.94, 0.14, 4);
  const FLAKE_BIT = roundedBox(1, 0.3, 3);

  /* ---------- shapes, as lists of grid cells ---------- */
  function flakeCells() {
    const set = new Set(), add = (x, y) => set.add(x + ',' + y);
    add(0, 0);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = -dy, py = dx;
      for (let t = 1; t <= 6; t++) add(dx * t, dy * t);
      for (const s of [1, -1]) {                   // V-shaped branches
        add(dx * 3 + px * s, dy * 3 + py * s);
        add(dx * 4 + px * s * 2, dy * 4 + py * s * 2);
        add(dx * 5 + px * s, dy * 5 + py * s);
      }
    }
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let t = 1; t <= 3; t++) add(dx * t, dy * t);
      add(dx * 4, dy * 3); add(dx * 3, dy * 4);
    }
    return [...set].map(s => s.split(',').map(Number));
  }
  const FLAKE = flakeCells();
  // a plus-shaped ice floe, like a stepped pedestal
  const FLOE = [];
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
    const ax = Math.abs(x), az = Math.abs(z);
    if ((ax <= 2 || az <= 2) && ax + az <= 7) FLOE.push([x, z]);
  }
  const STAIRS = [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1], [3, 1], [2, 2], [3, 2], [3, 3]];

  function voxels(cells, mat, opts = {}) {
    const { plane = 'xy', depth = 1, accent = null, geo = VOXEL } = opts;
    const list = [];
    for (const [a, b] of cells) for (let d = 0; d < depth; d++) {
      const z = d - (depth - 1) / 2;
      list.push(plane === 'xy' ? [a, b, z] : [a, z, b]);
    }
    const group = new THREE.Group();
    const main = new THREE.InstancedMesh(geo, mat, list.length);
    const m = new THREE.Matrix4();
    let n = 0, hot = [];
    list.forEach(([x, y, z]) => {
      if (accent && accent(x, y, z)) { hot.push([x, y, z]); return; }
      m.makeTranslation(x, y, z); main.setMatrixAt(n++, m);
    });
    main.count = n;
    main.frustumCulled = false;
    group.add(main);
    if (hot.length) {
      const h = new THREE.InstancedMesh(geo, ember, hot.length);
      h.frustumCulled = false;
      hot.forEach(([x, y, z], i) => { m.makeTranslation(x, y, z); h.setMatrixAt(i, m); });
      group.add(h);
    }
    return group;
  }

  // instanced voxels from [x, y, z] cells, several materials in one group
  function voxels3(parts) {
    const group = new THREE.Group(), m = new THREE.Matrix4();
    parts.forEach(({ cells, mat, sy = 1, dy = 0 }) => {
      if (!cells.length) return;
      const mesh = new THREE.InstancedMesh(VOXEL, mat, cells.length);
      mesh.frustumCulled = false;
      cells.forEach(([x, y, z], i) => { m.makeScale(1, sy, 1).setPosition(x, y + dy, z); mesh.setMatrixAt(i, m); });
      group.add(mesh);
    });
    return group;
  }

  // a Christmas bauble: a voxel ball with a cap and a loop
  function bauble(body, cap) {
    const ball = [];
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      if (x * x + y * y + z * z <= 8.2) ball.push([x, y, z]);
    }
    return voxels3([{ cells: ball, mat: body }, { cells: [[0, 3, 0], [0, 4, 0], [-1, 5, 0], [1, 5, 0], [0, 6, 0]], mat: cap }]);
  }

  /* ---------- the coming year in gold voxels, snow on top ---------- */
  const DIGITS = {
    0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  };
  const seeded = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  function yearVoxels(text) {
    const W = text.length * 6 - 1, flat = [];
    [...text].forEach((ch, k) => (DIGITS[ch] || []).forEach((row, r) => [...row].forEach((c, cx) => {
      if (c === '#') flat.push([k * 6 + cx - (W - 1) / 2, 3 - r]);
    })));
    const has = new Set(flat.map((c) => c.join(',')));
    const body = [], caps = [];
    flat.forEach(([x, y], i) => {
      body.push([x, y, -0.5], [x, y, 0.5]);
      if (!has.has(x + ',' + (y + 1)) && seeded(i + 40) > 0.2) caps.push([x, y + 1, -0.5], [x, y + 1, 0.5]);
    });
    const g = voxels3([{ cells: body, mat: gold }, { cells: caps, mat: snow, sy: 0.55, dy: -0.24 }]);
    g.userData.box = { x: W / 2 + 0.5, y0: -3.5, y1: 4.5 };
    return g;
  }

  const isHome = document.body.dataset.page === 'Home' || /^\/(ru|uz)\/(index\.html)?$/.test(location.pathname);
  const today = new Date();
  const YEAR = String(today.getMonth() === 0 ? today.getFullYear() : today.getFullYear() + 1);

  /* ---------- the hero: a big flake on its ice floe (home: the year) ---------- */
  const hero = new THREE.Group();
  const heroFlake = voxels(FLAKE, snow, { depth: 2, accent: (x, y) => x === 0 && y === 0 });
  heroFlake.scale.setScalar(isHome ? 0.2 : 0.62);
  const year = isHome ? yearVoxels(YEAR) : null;
  if (year) { year.scale.setScalar(0.42); hero.add(year); }
  const floe = voxels(FLOE, ice, { plane: 'xz' });
  floe.scale.setScalar(0.5);
  floe.position.y = -5.6;
  const floe2 = voxels(FLOE.filter(([x, z]) => Math.abs(x) <= 3 && Math.abs(z) <= 3), snow, { plane: 'xz' });
  floe2.scale.setScalar(0.5); floe2.position.y = -5.1;
  hero.add(heroFlake, floe, floe2);
  scene.add(hero);

  /* ---------- floating pieces further down the page ---------- */
  const floaters = [];
  const kinds = [
    () => voxels(FLAKE, snow, { depth: 1 }),
    () => voxels(FLAKE, ice, { depth: 1, accent: (x, y) => x === 0 && y === 0 }),
    () => voxels(STAIRS, snow, { depth: 2 }),
    () => bauble(ember, gold),
    () => voxels(FLOE.filter(([x, z]) => Math.abs(x) <= 2 && Math.abs(z) <= 2), ice, { plane: 'xz' }),
    () => bauble(gold, ember),
  ];
  for (let i = 0; i < 16; i++) {
    const kind = i % kinds.length;
    const g = kinds[kind]();
    const flake = kind <= 1, ball = kind === 3 || kind === 5;
    g.scale.setScalar(flake ? 0.18 + seeded(i) * 0.22 : ball ? 0.28 + seeded(i + 3) * 0.16 : 0.35 + seeded(i + 3) * 0.3);
    if (ball) g.userData.ball = true;
    g.userData = { i, side: i % 2 ? 1 : -1, depth: -4 - seeded(i + 7) * 10, spin: (seeded(i + 9) - 0.5) * 0.6, phase: seeded(i + 1) * 6.28 };
    g.rotation.set(seeded(i + 2) * 1.2, seeded(i + 4) * 3, seeded(i + 5) * 0.8);
    floaters.push(g); scene.add(g);
  }

  /* ---------- falling voxel snow ---------- */
  const mobile = () => innerWidth < 760;
  const SNOW_N = mobile() ? 110 : 220;
  const bits = new THREE.InstancedMesh(FLAKE_BIT, snow, SNOW_N);
  bits.frustumCulled = false;
  const flakes = [];
  const box = { w: 44, h: 30, z0: -18, z1: 10 };
  for (let i = 0; i < SNOW_N; i++) {
    flakes.push({
      x: (Math.random() - 0.5) * box.w, y: (Math.random() - 0.5) * box.h, z: box.z0 + Math.random() * (box.z1 - box.z0),
      s: 0.07 + Math.random() * 0.13, v: 0.012 + Math.random() * 0.02, ph: Math.random() * 6.28, r: Math.random() * 3,
    });
  }
  scene.add(bits);
  let snowOn = true;
  const fall = reduced ? 0.35 : 1;   // reduced motion: slow, gentle snow

  /* ---------- layout ---------- */
  let W = 0, H = 0, unit = 1, pageH = 0;
  function layout() {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile() ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;   // world height visible at z = 0
    const viewW = viewH * camera.aspect;
    unit = viewH / H;
    pageH = document.documentElement.scrollHeight;

    // hero: right of the headline on wide screens, above it on phones
    if (W >= 860) { hero.position.set(viewW * (year ? 0.285 : 0.24), viewH * 0.08, 0); hero.scale.setScalar(1); }
    else if (year) { hero.position.set(0, viewH * 0.24, -2); hero.scale.setScalar(Math.min(0.78, viewW / 12.5)); }
    // phones: the ice floe tucks in closer under the year, clear of the text below
    if (year) { const narrow = W < 860; floe.position.y = narrow ? -3.7 : -4.6; floe2.position.y = narrow ? -3.2 : -4.1; }
    else { hero.position.set(viewW * 0.18, viewH * 0.2, -2); hero.scale.setScalar(0.62); }

    // floaters spread down the whole page, alternating sides, behind the text
    const span = Math.max(viewH * 2, pageH * unit * 0.55);
    floaters.forEach((g, k) => {
      const d = g.userData;
      const edge = W >= 860 ? viewW * 0.36 : viewW * 0.42;
      d.baseX = d.side * (edge - seeded(d.i + 6) * viewW * 0.12);
      d.baseY = -viewH * 0.9 - (k / floaters.length) * span;
      g.position.z = d.depth;
    });
  }

  /* ---------- input ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / W - 0.5; pointer.ty = e.clientY / H - 0.5; }, { passive: true });
  let scroll = scrollY, scrollS = scrollY;

  /* ---------- frame ---------- */
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  let t = 0, last = performance.now();
  let gust = 0, whirl = 0; // a short flurry when every hidden gift is found
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.7); last = now;
    if (!reduced) t += dt * 0.016;
    if (gust > 0) { gust = Math.max(0, gust - dt * 0.006); whirl += gust * 0.09 * dt; }
    scroll = scrollY;
    scrollS += (scroll - scrollS) * (reduced ? 1 : 0.12);
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    // the whole scene drifts up a little slower than the page
    camera.position.y = -scrollS * unit * 0.55;
    camera.position.x = pointer.x * 1.2;
    camera.lookAt(camera.position.x * 0.4, camera.position.y, 0);

    // hero flake: idle spin, scroll turns it, pointer tilts it
    heroFlake.rotation.y = -0.5 + t * 0.35 + whirl + scrollS * 0.0024 + pointer.x * 0.5;
    heroFlake.rotation.x = -pointer.y * 0.35 + Math.sin(t * 0.6) * 0.06;
    heroFlake.position.y = Math.sin(t * 0.9) * 0.35;
    if (year) {
      // the year stays readable: it sways, it never turns its back
      heroFlake.position.set(0, 3.6 + Math.sin(t * 0.9) * 0.25, -1);
      year.rotation.y = Math.sin(t * 0.5) * 0.22 + pointer.x * 0.45 + Math.min(0.6, scrollS * 0.0008);
      year.rotation.x = -pointer.y * 0.25 + Math.sin(t * 0.7) * 0.04;
      year.position.y = -0.7 + Math.sin(t * 0.9 + 1) * 0.22;
    }
    floe.rotation.y = -t * 0.08; floe2.rotation.y = t * 0.12;

    floaters.forEach((g) => {
      const d = g.userData;
      g.position.x = d.baseX + Math.sin(t * 0.4 + d.phase) * 0.6;
      g.position.y = d.baseY + Math.sin(t * 0.7 + d.phase) * 0.5;
      g.rotation.y += d.spin * 0.01 * dt * (reduced ? 0 : 1);
      g.rotation.z = Math.sin(t * 0.3 + d.phase) * (d.ball ? 0.12 : 0.25);
    });

    if (snowOn) {
      const cy = camera.position.y;
      flakes.forEach((f, i) => {
        f.y -= f.v * dt * 2.2 * fall * (1 + gust * 2.5);
        f.ph += 0.01 * dt * fall;
        f.x += Math.sin(f.ph) * 0.008 * dt * fall * (1 + gust * 6);
        f.r += 0.01 * dt * fall;
        // keep each flake inside the box that follows the camera
        if (f.y < cy - box.h / 2) f.y += box.h;
        if (f.y > cy + box.h / 2) f.y -= box.h;
        pos.set(f.x, f.y, f.z);
        e3.set(f.r, f.r * 0.7, 0); q.setFromEuler(e3);
        scl.setScalar(f.s);
        m4.compose(pos, q, scl);
        bits.setMatrixAt(i, m4);
      });
      bits.instanceMatrix.needsUpdate = true;
    }
    warm.position.y = camera.position.y + 2;
    renderer.render(scene, camera);
  }

  let raf = 0;
  const loop = (now) => { raf = requestAnimationFrame(loop); if (!document.hidden) frame(now); };
  layout();
  raf = requestAnimationFrame(loop);
  addEventListener('resize', layout);
  // page height changes as fonts and images load
  addEventListener('load', layout);
  if (window.ResizeObserver) new ResizeObserver(() => { const h = document.documentElement.scrollHeight; if (Math.abs(h - pageH) > 50) layout(); }).observe(document.body);

  requestAnimationFrame(() => canvas.classList.add('is-on'));

  window.nxFrost = {
    setSnow(on) { snowOn = on; bits.visible = snowOn; },
    flurry() { if (!reduced) gust = 1; },
    // where the year sits on screen, for the fireworks click (null off the home pages)
    yearRect() {
      if (!year) return null;
      const b = year.userData.box, v = new THREE.Vector3();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      year.updateWorldMatrix(true, false);
      for (const x of [-b.x, b.x]) for (const y of [b.y0, b.y1]) for (const z of [-1, 1]) {
        v.set(x, y, z).applyMatrix4(year.matrixWorld).project(camera);
        const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { left: x0, top: y0, right: x1, bottom: y1 };
    },
  };
  document.dispatchEvent(new CustomEvent('nxfrost:ready'));
})();
