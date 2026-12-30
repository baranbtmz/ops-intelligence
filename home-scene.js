/* The 3D sample shop on the home page.
 *   building  - five floors, lit windows show how well each part is doing (same scales as the app)
 *   towers    - one per ad channel: height is ROAS, floor area is spend, the gold frame is break-even
 *   vault     - 25 coins, the solid ones are already set aside for tax
 *   customers - one ball is about ten customers; the more often they buy, the higher and darker
 * It draws only when something changes, so an idle page costs nothing.
 */
import * as T from '/assets/vendor/three-home.min.js';

const C = { wall: '#F4EEE3', slab: '#FFFDF9', stone: '#F1EBE0', stoneLow: '#EAE2D4', lit: '#FFD585', unlit: '#B9AF9F', gold: '#CF9A3A', leaf: '#A3AF8F', leafDark: '#7F8F70', trunk: '#8A7256' };
const FAM = { products: '#D69A7C', marketing: '#86ABCF', tax: '#7E9CA3', finance: '#C9963A', future: '#98A2D9', customers: '#CF92A8' };
const FLOOR_FAM = ['products', 'marketing', 'tax', 'finance', 'future'];
const STOREY = 2.15, SLAB = 0.26, ROAS_H = 1.75, BAYS = 12, FOV = 24;

/* t: point looked at. az/el: camera direction in degrees. w/h: size that must stay in frame. ox/oy: where the point sits
   on screen (0 = centre, positive = right / down, in fractions of the viewport); "p" values are for portrait screens. */
// w and h are the size of what must be seen, in scene units; the page says which part of the canvas is free for it (setRegions).
// pw and ph replace them where that free part is as narrow as a phone. r: 0 = below the headline, 1 = beside the story text.
const VIEWS = {
  wide: { t: [0, 7.3, 0], az: 5, el: 9, w: 42, h: 17.4, pw: 37, ph: 19, r: 0 },
  profit: { t: [0, 6.7, 0], az: 16, el: 9, w: 21, h: 16.5, pw: 20, ph: 16.5, r: 0 },
  ads: { t: [12.6, 5.9, 0], az: 12, el: 11, w: 17, h: 12.5, pw: 15, ph: 12.5, r: 0 },
  tax: { t: [8, 2.6, 7.4], az: 6, el: 13, w: 14, h: 8, pw: 11.5, ph: 8, r: 0 },
  customers: { t: [-12.6, 4.9, 0], az: -14, el: 11, w: 17, h: 11.5, pw: 15, ph: 11.5, r: 0 },
  assistant: { t: [3.4, 11, 0], az: -7, el: 6, w: 28, h: 13, pw: 24, ph: 13, r: 0 },
  what: { t: [0, 6.7, 0], az: 19, el: 10, w: 20.5, h: 17.5, pw: 20, ph: 16.5, r: 1 },
  why: { t: [12.6, 5.6, 0], az: 9, el: 15, w: 16.5, h: 13.5, pw: 15.5, ph: 12.5, r: 1 },
  act: { t: [5.8, 6.6, 1], az: 17, el: 13, w: 28.5, h: 18, pw: 30, ph: 18, r: 1 },
  grow: { t: [-0.6, 7.4, 0], az: -22, el: 18, w: 35, h: 21.5, pw: 34, ph: 20.5, r: 1 },
};
const STORY = ['wide', 'what', 'why', 'act', 'grow'];
const KEYS = ['az', 'el', 'w', 'h', 'pw', 'ph', 'r'];
const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function mix(a, b, k) {
  const o = { t: a.t.map((v, i) => v + (b.t[i] - v) * k) };
  KEYS.forEach((q) => { o[q] = a[q] + (b[q] - a[q]) * k; });
  return o;
}
function rand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function createScene({ canvas, still, onFrame, onTooSlow }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(FOV, 1, 1, 400);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pm.dispose();
  scene.add(new T.HemisphereLight('#FFFFFF', '#E6DAC6', 0.8));
  const sun = new T.DirectionalLight('#FFF1DA', 2.7);
  sun.position.set(-17, 30, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 24, bottom: -16, near: 5, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  scene.add(sun);

  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o });
  const M = {
    wall: mat(C.wall), slab: mat(C.slab, { roughness: 0.7 }), stone: mat(C.stone), low: mat(C.stoneLow),
    gold: mat(C.gold, { roughness: 0.24, metalness: 0.92 }), goldSoft: mat('#D9AE5E', { roughness: 0.38, metalness: 0.6 }),
    leaf: mat(C.leaf, { roughness: 0.95 }), trunk: mat(C.trunk), dark: mat('#4A3E2C', { roughness: 0.6 }), glow: new T.MeshBasicMaterial({ color: '#FFDC94', toneMapped: false }),
    glass: mat('#FFFFFF', { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }),
  };
  const add = (geo, m, x, y, z, parent = scene, cast = true) => {
    const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
  };
  const rbox = (w, h, d, r = 0.12) => new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2 - 0.001, w / 2 - 0.001, d / 2 - 0.001));

  /* ── Ground ── */
  const ground = add(new T.PlaneGeometry(200, 120), new T.ShadowMaterial({ color: '#7A5B28', opacity: 0.17 }), 0, 0, 0, scene, false);
  ground.rotation.x = -Math.PI / 2;
  add(rbox(15.6, 0.5, 11.4, 0.24), M.low, 0, 0.25, 0.6); add(rbox(14, 0.45, 9.4, 0.22), M.stone, 0, 0.72, 0.1);
  add(new T.CylinderGeometry(5.6, 5.7, 0.5, 72), M.low, -12.8, 0.25, 0.4); add(new T.CylinderGeometry(4.9, 5, 0.4, 72), M.stone, -12.8, 0.7, 0.4);
  add(rbox(10.6, 0.5, 8.2, 0.24), M.low, 12.7, 0.25, -0.4); add(rbox(10, 0.75, 6.6, 0.22), M.stone, 12.7, 0.85, -0.9); add(rbox(9.6, 1.1, 5, 0.22), M.low, 12.7, 1.72, -1.1);
  add(rbox(7.4, 0.42, 5, 0.2), M.low, 8.6, 0.21, 7.5);
  for (let i = 0; i < 3; i++) add(rbox(3.4 - i * 0.2, 0.2, 0.6, 0.06), M.slab, 1.4, 0.12 + i * 0.22, 6.9 - i * 0.55);

  /* ── Building ── */
  const G0 = 0.95, floors = [], picks = [];
  const bw = [11.6, 11.2, 10.8, 10.6, 10.6], bd = 6.4, tmp = new T.Object3D(), r0 = rand(7);
  const lit = new T.Color(C.lit), unlit = new T.Color(C.unlit), col = new T.Color();
  function sign(fam) {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 392;
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    return { tex, draw(name, value) {
      const g = cv.getContext('2d');
      g.fillStyle = '#FFFCF5'; g.fillRect(0, 0, 768, 392);
      g.fillStyle = fam; g.fillRect(0, 366, 768, 26);
      g.fillStyle = '#6A6252'; g.font = "500 74px 'DM Sans', sans-serif"; g.fillText(name, 44, 128);
      g.fillStyle = '#1E1A12'; let s = 128; g.font = `600 ${s}px 'DM Sans', sans-serif`;
      while (g.measureText(value).width > 680 && s > 60) { s -= 6; g.font = `600 ${s}px 'DM Sans', sans-serif`; }
      g.fillText(value, 42, 282); tex.needsUpdate = true;
    } };
  }
  FLOOR_FAM.forEach((fam, i) => {
    const g = new T.Group(); g.position.y = G0 + i * STOREY; scene.add(g);
    const w = bw[i], H = STOREY - SLAB, front = bd / 2, x0 = -w / 2;
    add(rbox(w + 0.9, SLAB, bd + 1.1, 0.12), M.slab, 0, SLAB / 2, 0.1, g);
    add(new T.BoxGeometry(w + 0.5, 0.035, 0.04), M.glow, 0, -0.01, bd / 2 + 0.52, g, false);
    add(new T.BoxGeometry(w, H, bd - 0.9), M.wall, 0, SLAB + H / 2, -0.45, g);
    add(new T.BoxGeometry(3.5, H, 1.3), M.wall, x0 + 1.75, SLAB + H / 2, front - 0.65, g);
    add(new T.BoxGeometry(0.22, H, 1.3), M.wall, w / 2 - 0.11, SLAB + H / 2, front - 0.65, g);
    const sg = sign(FAM[fam]);
    const plate = add(new T.PlaneGeometry(3.12, 1.592), new T.MeshBasicMaterial({ map: sg.tex, toneMapped: false }), x0 + 1.75, SLAB + H / 2, front + 0.03, g, false);
    const span = w - 3.5 - 0.22, bay = span / BAYS, bx = (k) => x0 + 3.5 + bay * (k + 0.5);
    // Rooms: a coloured back wall behind each window, so moving past them shows depth.
    const back = new T.InstancedMesh(new T.PlaneGeometry(bay, H), new T.MeshBasicMaterial({ toneMapped: false }), BAYS);
    const side = new T.InstancedMesh(new T.PlaneGeometry(0.92, H * 0.62), new T.MeshBasicMaterial({ toneMapped: false }), 4);
    const post = new T.InstancedMesh(new T.BoxGeometry(0.05, H, 0.07), M.slab, BAYS + 1);
    const box = new T.InstancedMesh(rbox(0.3, 0.26, 0.3, 0.03), mat(fam === 'products' ? '#C99467' : '#D8BE93'), BAYS * 3);
    const body = new T.InstancedMesh(new T.CapsuleGeometry(0.1, 0.42, 4, 10), mat(FAM[fam]), 5);
    const head = new T.InstancedMesh(new T.SphereGeometry(0.085, 14, 10), mat('#E8C7A4'), 5);
    let nb = 0, np = 0;
    for (let k = 0; k <= BAYS; k++) { tmp.position.set(x0 + 3.5 + bay * k, SLAB + H / 2, front - 0.04); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); post.setMatrixAt(k, tmp.matrix); }
    for (let k = 0; k < BAYS; k++) {
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.position.set(bx(k), SLAB + H / 2, front - 0.88); tmp.updateMatrix(); back.setMatrixAt(k, tmp.matrix); back.setColorAt(k, unlit);
      const kind = r0();
      if (kind < 0.55) { const n = 1 + Math.floor(r0() * 3); for (let q = 0; q < n; q++) { tmp.position.set(bx(k) + (r0() - 0.5) * 0.08, SLAB + 0.14 + q * 0.27, front - 0.66); tmp.rotation.y = (r0() - 0.5) * 0.3; tmp.scale.setScalar(1 - q * 0.12); tmp.updateMatrix(); box.setMatrixAt(nb++, tmp.matrix); } }
      else if (np < 5) { tmp.rotation.y = 0; tmp.scale.setScalar(1); tmp.position.set(bx(k), SLAB + 0.34, front - 0.5); tmp.updateMatrix(); body.setMatrixAt(np, tmp.matrix); tmp.position.y = SLAB + 0.77; tmp.updateMatrix(); head.setMatrixAt(np++, tmp.matrix); }
    }
    for (let k = 0; k < 4; k++) { tmp.scale.setScalar(1); tmp.rotation.set(0, Math.PI / 2, 0); tmp.position.set(w / 2 + 0.012, SLAB + H / 2, front - 1.25 - k * 1.35); tmp.updateMatrix(); side.setMatrixAt(k, tmp.matrix); side.setColorAt(k, unlit); }
    box.count = nb; body.count = head.count = np;
    [post, box, body, head].forEach((m) => { m.castShadow = false; m.receiveShadow = true; });
    g.add(back, side, post, box, body, head);
    add(new T.PlaneGeometry(span, H), M.glass, x0 + 3.5 + span / 2, SLAB + H / 2, front + 0.01, g, false).renderOrder = 2;
    add(new T.BoxGeometry(span, 0.05, 0.06), M.slab, x0 + 3.5 + span / 2, SLAB + H * 0.36, front, g, false);
    floors.push({ g, back, side, sg, plate, now: Array(BAYS).fill(0), want: 0, z: 0 });
  });
  const roofY = G0 + 5 * STOREY;
  add(rbox(bw[4] + 0.9, SLAB, bd + 1.1, 0.12), M.slab, 0, roofY + SLAB / 2, 0.1);
  add(rbox(4.4, 1.35, 2.6, 0.14), M.wall, 0, roofY + SLAB + 0.62, -0.6);
  const logo = document.createElement('canvas'); logo.width = 640; logo.height = 224;
  const logoTex = new T.CanvasTexture(logo); logoTex.colorSpace = T.SRGBColorSpace; logoTex.anisotropy = 8;
  add(new T.PlaneGeometry(3.2, 1.12), new T.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false }), 0, roofY + SLAB + 0.64, 0.712, scene, false);

  /* ── Greenery ── */
  const spots = [[-6.9, 0.5, 5.2, 1.1], [-5.6, 0.5, 5.7, 0.7], [6.9, 0.5, 4.6, 0.8], [-7.2, 0.5, -3.4, 1.2], [7.2, 0.5, -4.2, 1.2],
    [-17.3, 0.5, 2.8, 0.95], [-8.4, 0.5, 2.6, 0.8], [-16.4, 0.5, -3.2, 1.15], [17.4, 0.5, 2.9, 0.8], [17.2, 1.22, -3.6, 1.1], [11.7, 0.42, 9.1, 0.62],
    [-3.9, roofY + SLAB, 1.7, 0.62], [-4.7, roofY + SLAB, 0.2, 0.8], [4.5, roofY + SLAB, 1.2, 0.72], [3.6, roofY + SLAB, 2, 0.5], [-3.3, roofY + SLAB, -1.4, 0.7]];
  const blobs = new T.InstancedMesh(new T.IcosahedronGeometry(0.62, 3), M.leaf, spots.length * 9), trunks = new T.InstancedMesh(new T.CylinderGeometry(0.05, 0.075, 1, 8), M.trunk, spots.length);
  const r1 = rand(41), leafA = new T.Color(C.leaf), leafB = new T.Color(C.leafDark);
  spots.forEach(([x, y, z, s], i) => {
    tmp.rotation.set(0, 0, 0); tmp.scale.set(s, s, s); tmp.position.set(x, y + 0.5 * s, z); tmp.updateMatrix(); trunks.setMatrixAt(i, tmp.matrix);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + r1() * 0.6, d = k ? 0.3 + r1() * 0.26 : 0;
      tmp.position.set(x + Math.cos(a) * d * s, y + (1.4 + (k ? (r1() - 0.3) * 0.85 : 0.2)) * s, z + Math.sin(a) * d * s);
      tmp.scale.setScalar(s * (0.42 + r1() * 0.36)); tmp.updateMatrix(); blobs.setMatrixAt(i * 9 + k, tmp.matrix); blobs.setColorAt(i * 9 + k, col.copy(leafA).lerp(leafB, r1()));
    }
  });
  M.leaf.color.set('#FFFFFF');
  blobs.castShadow = trunks.castShadow = blobs.receiveShadow = true; scene.add(blobs, trunks);

  /* ── Customers ── */
  const cx = -12.8, cz = 0.4;
  add(new T.CylinderGeometry(3.5, 3.5, 2.1, 72, 1, true), new T.MeshBasicMaterial({ color: '#FFE2A6', toneMapped: false }), cx, 1.95, cz, scene, false).scale.setScalar(0.82);
  add(new T.CylinderGeometry(3.6, 3.6, 2.1, 72, 1, true), M.glass, cx, 1.95, cz, scene, false).renderOrder = 2;
  const cols = new T.InstancedMesh(new T.CylinderGeometry(0.07, 0.07, 2.1, 10), M.slab, 22), crowd = new T.InstancedMesh(new T.CapsuleGeometry(0.15, 0.6, 4, 10), mat('#D8A9B6'), 14), r2 = rand(13);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.position.set(cx + Math.cos(a) * 3.62, 1.95, cz + Math.sin(a) * 3.62); tmp.updateMatrix(); cols.setMatrixAt(i, tmp.matrix); }
  for (let i = 0; i < 14; i++) { const a = 0.25 + (i / 14) * 2.7; tmp.position.set(cx + Math.cos(a) * (3.05 + r2() * 0.3), 1.4, cz + Math.sin(a) * (3.05 + r2() * 0.3)); tmp.scale.setScalar(0.85 + r2() * 0.25); tmp.updateMatrix(); crowd.setMatrixAt(i, tmp.matrix); }
  scene.add(cols, crowd);
  add(new T.CylinderGeometry(4.35, 4.35, 0.3, 80), M.slab, cx, 3.14, cz); add(new T.CylinderGeometry(4.2, 4.2, 0.04, 80), M.glow, cx, 2.97, cz, scene, false);
  const people = [], hub = new T.Vector3(cx, 4.5, cz);
  const PINK = { one: '#EBC6D1', few: '#CF92A8', many: '#8A4560' };
  function layoutCustomers(c) {
    const kinds = [['many', Math.round(c.many / 10), 0.5, 3.7, 0.9], ['few', Math.round(c.few / 10), 0.33, 2.5, 2.1], ['one', Math.round(c.one / 10), 0.21, 1.15, 3.5]];
    kinds.forEach(([k, n, r, h, R]) => {
      const ball = new T.InstancedMesh(new T.SphereGeometry(r, 28, 20), mat(PINK[k], { roughness: 0.45 }), n), pts = [];
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996 + R, rr = k === 'one' ? R * (0.72 + 0.34 * ((i * 0.618) % 1)) : R;
        const p = new T.Vector3(cx + Math.cos(a) * rr, 3.4 + h + ((i * 0.37) % 1 - 0.5) * 0.9, cz + Math.sin(a) * rr * 0.8);
        tmp.position.copy(p); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); ball.setMatrixAt(i, tmp.matrix); pts.push(hub, p);
      }
      ball.castShadow = true; scene.add(ball); people.push(ball);
      scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: k === 'many' ? '#B7758D' : '#DDBBC5', transparent: true, opacity: k === 'one' ? 0.6 : 0.95 })));
    });
    add(new T.SphereGeometry(0.3, 28, 20), M.gold, hub.x, hub.y, hub.z);
  }

  /* ── Ad towers ── */
  const tx = [9.6, 12.7, 15.8], tz = -1.1, TY = 2.27, towers = [];
  const blue = new T.Color('#7FA9D2'), red = new T.Color('#C9705C');
  const unit = new T.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
  tx.forEach((x) => {
    const m = new T.MeshStandardMaterial({ color: '#7FA9D2', roughness: 0.22, metalness: 0.12, transparent: true, opacity: 0.86 });
    const o = add(unit, m, x, TY, tz), e = new T.LineSegments(new T.EdgesGeometry(unit), new T.LineBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 })); o.add(e);
    const bands = new T.InstancedMesh(new T.BoxGeometry(1.006, 0.012, 1.006), new T.MeshBasicMaterial({ color: '#EAF3FB', transparent: true, opacity: 0.6 }), 9);
    for (let k = 0; k < 9; k++) { tmp.position.set(0, (k + 1) / 10, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); bands.setMatrixAt(k, tmp.matrix); } o.add(bands);
    const base = new T.LineLoop(new T.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new T.Vector3(a * 1.02, 0.02, b * 1.02))), new T.LineDashedMaterial({ color: '#A86A58', dashSize: 0.16, gapSize: 0.12 }));
    base.computeLineDistances(); base.position.set(x, TY, tz); base.visible = false; scene.add(base);
    towers.push({ o, m, base, now: { h: 0, s: 1 }, want: { h: 1, s: 1 }, loss: false });
  });
  const line = new T.Group(); scene.add(line);
  const frame = (w, d) => { const y = 0; [[0, d / 2, w, 0.06], [0, -d / 2, w, 0.06]].forEach(([x, z, a, b]) => add(new T.BoxGeometry(a, 0.07, b), M.gold, x, y, z, line, false)); [[-w / 2, 0], [w / 2, 0]].forEach(([x, z]) => add(new T.BoxGeometry(0.06, 0.07, d + 0.06), M.gold, x, y, z, line, false)); };
  frame(9.2, 3.5);
  const sheet = add(new T.PlaneGeometry(9.2, 3.5), new T.MeshBasicMaterial({ color: '#E8B84B', transparent: true, opacity: 0.17, side: T.DoubleSide, depthWrite: false, toneMapped: false }), 0, 0, 0, line, false); sheet.rotation.x = -Math.PI / 2; sheet.renderOrder = 3;
  line.position.set(12.7, TY, tz);

  /* ── Tax vault ── */
  const vx = 9.7, vz = 6.7, vy = 2.02;
  add(rbox(3.7, 3.2, 1.8, 0.5), M.stone, vx, 1.98, vz - 0.75);
  const ring = add(new T.TorusGeometry(1.18, 0.17, 20, 72), M.gold, vx, vy, vz + 0.2);
  const inside = add(new T.CylinderGeometry(1.1, 1.1, 0.1, 60), new T.MeshBasicMaterial({ color: '#F6D48C', toneMapped: false }), vx, vy, vz + 0.12, scene, false); inside.rotation.x = Math.PI / 2;
  const door = new T.Group(); door.position.set(vx + 1.22, vy, vz + 0.3); door.rotation.y = 1.05; scene.add(door);
  const leaf = add(new T.CylinderGeometry(1.14, 1.14, 0.26, 60), M.goldSoft, 1.16, 0, 0.1, door); leaf.rotation.x = Math.PI / 2;
  add(new T.TorusGeometry(0.42, 0.055, 12, 48), M.gold, 1.16, 0, 0.32, door);
  for (let i = 0; i < 3; i++) { const s = add(new T.CylinderGeometry(0.04, 0.04, 1.24, 10), M.gold, 1.16, 0, 0.32, door); s.rotation.z = (i * Math.PI) / 3; }
  const coin = new T.CylinderGeometry(0.46, 0.46, 0.17, 40), coins = [];
  const ghost = mat('#D9C9A8', { transparent: true, opacity: 0.3, depthWrite: false });
  for (let i = 0; i < 25; i++) { const s = Math.floor(i / 5); coins.push(add(coin, M.goldSoft, 5.75 + s * 0.98 + ((i * 7) % 3) * 0.015, 0.51 + (i % 5) * 0.185, 8.75 - (s % 2) * 0.35)); }

  /* ── OPS: the gold sphere every part reports to ── */
  const orbAt = new T.Vector3(8.2, 14.4, -5), orb = add(new T.SphereGeometry(1.05, 56, 40), M.gold, orbAt.x, orbAt.y, orbAt.z);
  const ends = { customers: new T.Vector3(cx, 7.6, cz), profit: new T.Vector3(0, roofY + 1.7, -0.6), ads: new T.Vector3(12.7, 9.4, tz), tax: new T.Vector3(vx, 3.6, vz - 0.7) };
  const beams = Object.entries(ends).map(([id, p]) => {
    const mid = orbAt.clone().lerp(p, 0.5); mid.y += id === 'profit' ? 0.4 : 2.4;
    const curve = new T.QuadraticBezierCurve3(orbAt, mid, p);
    const m = new T.MeshBasicMaterial({ color: '#E3B65C', transparent: true, opacity: 0.5, toneMapped: false });
    add(new T.TubeGeometry(curve, 60, 0.028, 6), m, 0, 0, 0, scene, false).receiveShadow = false;
    const dot = add(new T.SphereGeometry(0.14, 16, 12), new T.MeshBasicMaterial({ color: '#FFE3A3', toneMapped: false }), 0, 0, 0, scene, false); dot.visible = false;
    return { id, curve, m, dot, t: -1, dir: 1 };
  });

  /* ── Picking and labels ── */
  const anchors = { customers: new T.Vector3(cx, 9, cz), profit: new T.Vector3(-3.5, roofY + 0.9, 3), ads: new T.Vector3(12.7, 9.9, tz), tax: new T.Vector3(vx, 4.2, vz), breakEven: new T.Vector3(8.1, 0, tz + 1.75) };
  [0, 1, 2].forEach((i) => { anchors['tower' + i] = new T.Vector3(tx[i], 1, tz); });
  const v3 = new T.Vector3();
  function project(id) { v3.copy(anchors[id]).project(camera); return { x: (v3.x + 1) / 2 * size.w, y: (1 - v3.y) / 2 * size.h, off: v3.z > 1 }; }

  /* ── State ── */
  const size = { w: 1, h: 1 };
  let regions = [{ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }];
  let story = 0, focus = null, sway = [0, 0], view = null, on = true, raf = 0, last = 0, intro = still ? 1 : 0, slow = 0, crawl = 0, stalls = 0, ratio = 1, dirty = true, peopleReady = false;
  const speed = still ? 1e9 : 1;

  function setState(m, text) {
    if (!peopleReady) { layoutCustomers(m.customers); peopleReady = true; }
    m.lights.forEach((p, i) => { floors[i].want = Math.round((p / 100) * BAYS); floors[i].sg.draw(text.names[i], text.values[i]); });
    m.channels.forEach((c, i) => {
      const t = towers[i], full = Math.sqrt(c.full / 24000) * 1.55;
      t.want = { h: c.spend > 0 ? c.roas * ROAS_H : 0.02, s: Math.max(0.001, Math.sqrt(c.spend / 24000) * 1.55) };
      t.base.scale.setScalar(full / 2); t.loss = c.roas < m.breakEven; t.base.visible = c.spend < c.full;
      t.m.color.copy(t.loss ? red : blue);
      anchors['tower' + i].y = TY + (c.spend > 0 ? c.roas * ROAS_H : 0.1) + 0.7;
    });
    line.position.y = TY + m.breakEven * ROAS_H; anchors.breakEven.y = line.position.y;
    coins.forEach((c, i) => { const full = i < Math.round((m.taxPct / 100) * 25); c.material = full ? M.goldSoft : ghost; c.castShadow = full; });
    wake();
  }
  function drawLogo() {
    const g = logo.getContext('2d'); g.clearRect(0, 0, 640, 224); g.fillStyle = '#1E1A12'; g.textAlign = 'center'; g.font = "700 190px 'DM Sans', sans-serif"; g.fillText('OPS', 300, 180);
    const w = g.measureText('OPS').width; g.fillStyle = C.gold; g.beginPath(); g.arc(300 + w / 2 + 26, 162, 19, 0, 7); g.fill(); logoTex.needsUpdate = true;
  }
  drawLogo();
  function pulse(id, dir = 1) { beams.forEach((b) => { if ((!id || b.id === id) && !still) { b.t = 0; b.dir = dir; } }); wake(); }

  function targetView() {
    const a = Math.floor(clamp(story, 0, STORY.length - 1)), b = Math.min(a + 1, STORY.length - 1);
    // Each chapter holds still while it is being read; the camera travels in between.
    const k = ease(clamp((story - a - 0.22) / 0.56, 0, 1));
    const A = a === 0 && focus ? VIEWS[focus] : VIEWS[STORY[a]];
    return mix(A, VIEWS[STORY[b]], k);
  }
  function free() { const L = (q) => regions[0][q] + (regions[1][q] - regions[0][q]) * view.r; return { x: L('x'), y: L('y'), w: L('w'), h: L('h') }; }
  function place() {
    const R = free(), k = clamp((620 - R.w) / 160, 0, 1), w = view.w + (view.pw - view.w) * k, h = view.h + (view.ph - view.h) * k;
    const tan = Math.tan((FOV * Math.PI) / 360), dist = Math.max(h / R.h, w / R.w) * size.h / 2 / tan;
    const az = ((view.az + sway[0] * 4) * Math.PI) / 180, el = ((view.el + sway[1] * 1.6) * Math.PI) / 180;
    camera.position.set(view.t[0] + Math.sin(az) * Math.cos(el) * dist, view.t[1] + Math.sin(el) * dist, view.t[2] + Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(view.t[0], view.t[1], view.t[2]);
    camera.aspect = size.w / size.h;
    camera.setViewOffset(size.w, size.h, size.w / 2 - R.x - R.w / 2, size.h / 2 - R.y - R.h / 2, size.w, size.h);
  }
  const want = { sway: [0, 0] };
  function step(now) {
    raf = 0;
    if (!on) return;
    const raw = now - last, dt = Math.min(0.05, raw / 1000) * speed; last = now;
    let moving = false, shadow = dirty; dirty = false;
    const go = (a, b, rate, eps) => { const d = b - a; if (Math.abs(d) < eps) return b; moving = true; return a + d * Math.min(1, dt * rate); };
    const tv = targetView();
    if (!view) view = tv;
    else { view = { ...view, t: view.t.map((x, i) => go(x, tv.t[i], 5, 0.004)) }; KEYS.forEach((q) => { view[q] = go(view[q], tv[q], 5, q === 'r' ? 0.0004 : 0.006); }); }
    sway = sway.map((x, i) => go(x, want.sway[i], 3, 0.004));
    if (intro < 1) { intro = Math.min(1, intro + dt / 1.9); moving = true; }
    floors.forEach((f, i) => {
      const n = f.want * clamp(intro * 2.1 - i * 0.24, 0, 1); let changed = false;
      for (let k = 0; k < BAYS; k++) { const q = go(f.now[k], clamp(n - k, 0, 1), 7, 0.01); if (q !== f.now[k] || !f.ready) { f.now[k] = q; f.back.setColorAt(k, col.copy(unlit).lerp(lit, q)); changed = true; } }
      if (changed) { for (let k = 0; k < 4; k++) f.side.setColorAt(k, col.copy(unlit).lerp(lit, f.now[k * 3])); f.back.instanceColor.needsUpdate = f.side.instanceColor.needsUpdate = true; f.ready = true; }
    });
    towers.forEach((t) => {
      const h = t.now.h, s = t.now.s;
      t.now.h = go(h, t.want.h * ease(clamp(intro * 1.5 - 0.3, 0.01, 1)), 6, 0.004); t.now.s = go(s, t.want.s, 6, 0.004);
      if (h !== t.now.h || s !== t.now.s) shadow = true;
      t.o.scale.set(t.now.s, Math.max(0.01, t.now.h), t.now.s); t.o.visible = t.now.s > 0.02;
    });
    beams.forEach((b) => {
      if (b.t < 0) return;
      b.t += dt / 1.3; moving = true; b.dot.visible = b.t < 1; b.m.opacity = 0.5 + 0.5 * Math.sin(Math.min(1, b.t) * Math.PI);
      if (b.t >= 1) { b.t = -1; b.m.opacity = 0.5; } else b.curve.getPoint(b.dir > 0 ? b.t : 1 - b.t, b.dot.position);
    });
    if (shadow) renderer.shadowMap.needsUpdate = true;
    place();
    renderer.render(scene, camera);
    onFrame && onFrame();
    // Weak graphics: trade sharpness for smoothness instead of stuttering.
    if (moving && raw > 42 && raw < 400) { if (++slow > 14 && ratio > 1) { ratio = 1; slow = 0; renderer.setPixelRatio(1); } } else if (slow) slow--;
    // Under 10 frames a second for about 2.5 seconds without a break: no graphics chip is helping. The page shows its still picture instead.
    // Below 2.5 frames a second the page itself hardly answers, so that time counts double. The first two slow frames are the start-up and weigh less.
    const hopeless = raw > 400;
    crawl = moving && raw > 100 ? crawl + (++stalls > 2 ? Math.min(raw, 1400) * (hopeless ? 2 : 1) : Math.min(raw, 700)) : 0;
    if (crawl >= 2500) { crawl = 0; if (ratio > 1 && !hopeless) { ratio = 1; renderer.setPixelRatio(1); } else if (onTooSlow) { onTooSlow(); return; } }
    if (moving) raf = requestAnimationFrame(step);
  }
  function wake() { if (!raf && on) { last = performance.now() - 16; raf = requestAnimationFrame(step); } }
  // below, beside: the parts of the canvas, in CSS pixels, that no text covers in the opening and in the story.
  function resize(w, h, below, beside) {
    size.w = Math.max(1, w); size.h = Math.max(1, h);
    const all = { x: 0, y: 0, w: size.w, h: size.h }; regions = [below || all, beside || all];
    ratio = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.75 : 2); renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false); dirty = true; wake();
  }
  function setFree(below, beside) { regions = [below, beside]; wake(); }
  return {
    setState, resize, setFree, project, free: () => (view ? free() : regions[0]), pulse, redrawText: () => { drawLogo(); wake(); },
    setStory: (p) => { if (p !== story) { story = p; wake(); } },
    setFocus: (id) => { focus = VIEWS[id] ? id : null; if (focus && ends[id]) pulse(id, -1); if (id === 'assistant') pulse(); wake(); },
    setSway: (x, y) => { if (!still) { want.sway = [x, y]; wake(); } },
    setActive: (v) => { on = v; if (v) { last = performance.now() - 16; wake(); } },
    dispose: () => { on = false; cancelAnimationFrame(raf); renderer.dispose(); },
    ready: () => intro >= 1,
  };
}
