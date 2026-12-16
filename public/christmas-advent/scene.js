// =====================================================================================================================
// 圣诞倒数日历 · a pop-up advent calendar in paper
//
// PAPER SPEC
// BRIEF      a vertical (9:16) Christmas countdown calendar: 10 day cells, each opening onto a small gift, exquisite.
//            No printable craft pattern, no real folds: a digital paper diorama, interactive.
// SUBJECT    a giant die-cut advent card laid in a snowy clearing at blue hour; ten little paper gifts wait folded
//            under ten numbered doors. Opening one lifts its door to stand behind the niche and the gift pops up.
// STOCK      cool cream cardstock (#eef2f8 under the prints; snow is printed, not bleached)
// PALETTE    ground snow #e7ecf4 / drift #d5deec, page pine #2c5346 -> #1f3a31, cream #f0e4c9, gold #c89a50,
//            crimson #ac3a2e, berry #b8473a, ice #a9c2d8, plum #5c4a63, ink #33241a; shadows lilac-blue #6b7cad
// LIGHT      blue hour: warm low key #ffd4b0 (30 deg up, 40 deg off the camera axis), cool violet-blue fill #90a0cf,
//            sky #d7e0f2 over #6a7390, leak #6b7cad, lit windows and a star, gentle haze #b9c4d6
// LENS       fov 25, pitch 55, sharp band 0.30 + ramp 0.30, max blur 18 px at 1080p, haze from 26 to 95
// FORMAT     authored for 9:16, 1080x1920 (a phone page and a Reel still); the harness reframes any other shape
// GROUND     printed snowfield: blue-white washes, torn drifts, a footprint trail to the card, fir sprigs, sugar grains
// LAYOUT     the card 12.4 x 22.4 fills the sharp band, its ten niches in 2 x 5; firs and a cottage beyond the top edge,
//            a sled and a big blurred bough at the bottom edge
// MOTION     doors lift on their crease with a flap-spring overshoot; gifts pop up 0.35 s behind them; the scenery rises
//            once at the start in flat-stack order
// LIFE       falling paper snow, chimney smoke from the cottage, a robin on the signpost
// TYPES      page = printed card; door = card on a hinge (fold at its far edge, opens to stand behind the niche);
//            gift = cross cards / a folded prism on a hinge; fir = slotted cross; cottage = box fold
// SOUND      the harness's paper flaps: one per door, one per gift, soft and sparse
// BANNED     gloss, grey shadows, a sky or table edge, sticker halos, scaling or fading pieces, stamped repeats
// =====================================================================================================================
import * as THREE from 'three';
import { createHarness, MOODS } from './harness.js';
import { shape, rng, mix, shade, rgba, toRGB, spanAt, fillLeaf, accentsFor, fromDrawing } from 'papercraft/lib/paperkit-2d.js';
import { makeCard, crossCard, hinge, boxFold, prismFold } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// ---------- the palette of this world --------------------------------------------------------------------------------
const C = {
  snow: '#e7ecf4', snowLit: '#f4f6fa', snowShade: '#c9d3e4', drift: '#dbe3ef',
  pine: '#2c5346', pineDark: '#1f3a31', pineLit: '#37604f', door: '#33594a',
  cream: '#f0e4c9', creamLit: '#f8efdc', gold: '#c89a50', goldLit: '#e0bd7a',
  red: '#ac3a2e', redDark: '#8a2c24', berry: '#b8473a',
  ice: '#a9c2d8', iceDark: '#7d9ab6', plum: '#5c4a63', slate: '#4a4f6b',
  ink: '#33241a', inkSoft: '#5a4433', kraft: '#d8bf95',
};

// ---------- the page -------------------------------------------------------------------------------------------------
const PAGE = { w: 12.4, h: 26.7, th: 0.12, zNear: 9.4 };
const NICHE = { w: 4.7, h: 2.7, gx: 0.95, gy: 1.9, mx: 1.02, top: 4.6, bot: 1.0 };
const CTOP = PAGE.th;

// ---------- harness --------------------------------------------------------------------------------------------------
const H = createHarness({
  aspect: 9 / 16,            // the brief is a vertical page: keep the 9:16 frame on every screen (letterboxed on desktop)
  bounds: { x0: -34, x1: 34, z0: -36, z1: 30 },
  ground: '#dfe6f1', stock: '#eef2f8',
  view: { pitch: 55, dist: 70, fov: 25, target: [0, 0.9, -2.6], follow: [-9.3, -9] },
  light: { leak: '#6b7cad', distance: 120, shadowExtent: 56, softness: 0.24, maxPenumbra: 1.0, keyIntensity: 3.15, fillIntensity: 0.85, skyIntensity: 0.5 },
  lens: { haze: '#b9c4d6', hazeStart: 26, hazeEnd: 95, hazeAmount: 0.24, focusBand: 0.44, ramp: 0.3, maxBlur: 15, depthWeight: 0.16, exposure: 0.93,
    tint: [1.02, 0.99, 0.985], saturation: 1.0, contrast: 1.16, greenDesat: 0.16, vignette: 0.06, vignetteColor: '#1a2238',
    shadowTint: '#3a3f5e', shadowLift: 0.03, aoTint: '#5d6383', edgeLineColor: '#aeb9cc' },
  focus: [0, 0.9, -2.6], subject: [0, -2.2], autoOpen: false, mood: 'snowdusk',
  moods: { ...MOODS, snowdusk: {
    key: '#ffd4b0', ki: 2.9, dir: [-0.78, 0.58, 0.5], fill: '#90a0cf', fi: 0.95, sky: '#d7e0f2', skyG: '#6a7390', si: 0.55,
    leak: '#6b7cad', wrap: 0.35, glow: 1.05, lamp: 4.5,
    post: { exposure: 0.9, tint: [1.02, 0.99, 0.985], saturation: 1.0, haze: '#b9c4d6', hazeStart: 26, hazeEnd: 95, hazeAmount: 0.26,
      vignette: 0.07, vignetteColor: '#1a2238', shadowTint: '#3a3f5e', shadowLift: 0.03 } } },
});

// ---------- small drawing helpers ------------------------------------------------------------------------------------
function text(g, str, x, y, size, o = {}) {
  const { color = C.cream, family = 'Georgia, "Times New Roman", serif', weight = 'normal', spacing = 0, align = 'center' } = o;
  g.save(); g.translate(x, y); g.scale(1, -1);
  g.fillStyle = color; g.font = `${weight} ${size}px ${family}`; g.textAlign = align; g.textBaseline = 'middle';
  try { g.letterSpacing = `${spacing}px`; } catch { /* older engines */ }
  g.fillText(str, 0, 0); g.restore();
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function rrectPts(w, h, r, { y0 = 0 } = {}) {
  const x0 = -w / 2, x1 = w / 2, y1 = y0 + h, n = 5, out = [];
  const arc = (cx, cy, a0) => { for (let i = 1; i <= n; i++) { const a = a0 + (Math.PI / 2) * (i / n); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(x0 + r, y0 + r, Math.PI); arc(x1 - r, y0 + r, Math.PI * 1.5); arc(x1 - r, y1 - r, 0); arc(x0 + r, y1 - r, Math.PI * 0.5);
  return out;
}
function starPts(outer = 1, inner = 0.46, n = 5, rot = Math.PI / 2) {
  const out = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? inner : outer; out.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return out;
}
function circlePts(r, n = 48, cy = 0) { const out = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push([Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; }

// a fir silhouette: triangular tiers on a trunk (traced, so the tiers read as one die-cut card)
function firPts({ h = 6, w = 3, tiers = 4, seed = 1, lean = 0.06 } = {}) {
  const r = rng(seed);
  return fromDrawing((g) => {
    g.fillStyle = '#000';
    for (let k = 0; k < tiers; k++) {
      const yb = h * (k / tiers) * 0.86, yt = h * ((k + 0.92) / tiers) * 1.0 + h * 0.05;
      const hw = (w / 2) * (1 - (k / tiers) * 0.78) * (0.94 + r() * 0.12);
      const lx = (r() - 0.5) * lean * w * 0.3, rx = (r() - 0.5) * lean * w * 0.3;
      g.beginPath(); g.moveTo(-hw + lx, yb); g.lineTo(hw + rx, yb); g.quadraticCurveTo(hw * 0.12, yt * 1.02, 0, yt); g.quadraticCurveTo(-hw * 0.12, yt * 1.02, -hw + lx, yb); g.closePath(); g.fill();
    }
    g.fillRect(-w * 0.045, 0, w * 0.09, h * 0.24);
  }, { w: w * 1.2, h: h * 1.08, res: 34, name: 'fir' });
}

// ---------- the printed snowfield ------------------------------------------------------------------------------------
let TRACK = null;
H.printGround(({ g, W, H: GH, ppu, X, Z, washes, torn, drifts, line, rnd }) => {
  g.fillStyle = '#e4eaf3'; g.fillRect(0, 0, W, GH);
  washes(['#dde5f0', '#eef2f8', '#d3dcea', '#f6f8fb'], { scales: [[70, 120, 380, 0.32], [220, 40, 150, 0.2], [520, 8, 30, 0.1]] });
  // broad, soft snow patches: torn paper laid on the snow, never an airbrushed band
  const patch = (cx, cz, rx, rz, fill) => {
    const pts = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, k = 0.82 + rnd() * 0.3; pts.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]); }
    torn(pts, fill, 'rgba(255,255,255,0.55)');
  };
  patch(-9, -2, 6.5, 4.2, 'rgba(248,250,253,0.5)');
  patch(8.2, 3.5, 5.4, 3.4, 'rgba(214,224,238,0.42)');
  patch(-7, 10.5, 5, 3.2, 'rgba(250,251,253,0.42)');
  patch(6.5, -14, 6, 3.4, 'rgba(245,248,252,0.4)');
  // the card's own clearing: a paler swept rectangle, torn
  patch(0, -2, 8.6, 12.6, 'rgba(250,250,252,0.34)');
  // sled tracks: two shallow ruts curving in from the near edge to the card
  const ruts = (off) => {
    const pts = [];
    for (let t = 0; t <= 1.001; t += 0.05) {
      const z = 24 - t * 22, x = -13 + t * 11 + Math.sin(t * 3.1) * 1.5 + off;
      pts.push([x, z]);
    }
    line(pts, 0.16, 'rgba(176,190,212,0.55)');
    line(pts.map(([x, z]) => [x + 1.05, z]), 0.12, 'rgba(176,190,212,0.35)');
  };
  ruts(0);
  // a trail of footprints from the near-left corner up to the card's near edge
  const foot = (x, z, a) => { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillStyle = 'rgba(168,184,208,0.5)'; g.beginPath(); g.ellipse(0, 0, 0.19 * ppu, 0.34 * ppu, 0, 0, TAU); g.fill(); g.restore(); };
  for (let i = 0; i < 22; i++) {
    const t = i / 21, z = 22 - t * 12.5, x = -6.4 + Math.sin(t * 2.2) * 1.1 + (i % 2 ? 0.32 : -0.32) + t * 2.2;
    foot(x, z, (i % 2 ? 1 : -1) * 0.12 + 0.05);
  }
  // fir sprigs and sugar grains, gathered in drifts (never an even sprinkle)
  drifts((px, py) => {
    const x = px / ppu, z = py / ppu;
    g.save(); g.translate(px, py); g.rotate(rnd() * TAU);
    g.fillStyle = rnd() < 0.4 ? 'rgba(47,74,66,0.5)' : 'rgba(63,92,80,0.36)';
    g.beginPath(); g.ellipse(0, 0, 0.16 * ppu, 0.05 * ppu, 0, 0, TAU); g.fill();
    g.restore();
  }, { n: 900, inside: 0.55, outside: 0.02, threshold: 0.7 });
  drifts((px, py) => {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.75)' : 'rgba(196,210,230,0.6)';
    g.beginPath(); g.arc(px, py, (0.4 + rnd() * 0.9) * ppu, 0, TAU); g.fill();
  }, { n: 3200, inside: 0.5, outside: 0.04, threshold: 0.66 });
  // a few pebbles breaking the snow near the page's corners
  for (let i = 0; i < 7; i++) {
    const x = (i % 2 ? 1 : -1) * (7.6 + rnd() * 2.4), z = -12 + i * 4 + rnd() * 2;
    const s = 0.2 + rnd() * 0.28, pts = [];
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; pts.push([x + Math.cos(a) * s, z + Math.sin(a) * s * 0.8]); }
    torn(pts, `rgba(${120 + rnd() * 30},${130 + rnd() * 30},${150 + rnd() * 30},0.5)`);
  }
});

// ---------- the giant advent card ------------------------------------------------------------------------------------
const pageG = new THREE.Group();
pageG.name = 'page';
H.scene.add(pageG);

function pageOutline() {
  const { w, h } = PAGE, r = 0.42, pts = [];
  const push = (x, y) => pts.push([x, y]);
  const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (Math.PI / 2) * (i / 6); push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } };
  corner(-w / 2 + r, r, Math.PI); corner(w / 2 - r, r, Math.PI * 1.5);
  corner(w / 2 - r, h - r, 0); corner(-w / 2 + r, h - r, Math.PI * 0.5);
  return pts;
}

const cells = [];
for (let col = 0; col < 2; col++) for (let rTop = 0; rTop < 5; rTop++) {
  cells.push({
    n: rTop * 2 + col + 1, col, rTop,
    x: (col ? 1 : -1) * (NICHE.w + NICHE.gx) / 2,
    yBot: NICHE.bot + (4 - rTop) * (NICHE.h + NICHE.gy),
  });
}
for (const c of cells) { c.yTop = c.yBot + NICHE.h; c.zFar = PAGE.zNear - c.yTop; c.zNear = PAGE.zNear - c.yBot; }

// the page print: border, header, ten printed niches, footer
function paintPage(P) {
  const { box, r } = P;
  P.gradient('#2f5849', '#1e372f', 0.62);
  P.felt(0.85);
  // outer cream border + gold hairline
  P.layer((g) => { rr(g, box.x0 + 0.5, box.y0 + 0.5, box.w - 1, box.h - 1, 0.5); g.fill(); }, C.cream, { rim: 1, lip: 0.5, depth: 1.1 });
  P.layer((g) => { rr(g, box.x0 + 0.68, box.y0 + 0.68, box.w - 1.36, box.h - 1.36, 0.44); g.fill(); }, '#2b5142', { lip: 0.35, depth: 0.6 });
  P.draw((g) => {
    g.strokeStyle = 'rgba(200,154,80,0.9)'; g.lineWidth = 0.035;
    rr(g, box.x0 + 0.84, box.y0 + 0.84, box.w - 1.68, box.h - 1.68, 0.4); g.stroke();
    g.strokeStyle = 'rgba(200,154,80,0.45)'; g.lineWidth = 0.018;
    rr(g, box.x0 + 0.95, box.y0 + 0.95, box.w - 1.9, box.h - 1.9, 0.36); g.stroke();
  });
  // the title across the far band, clear of the opened top doors
  const hy = PAGE.h - 2.5;
  P.draw((g) => {
    text(g, '圣诞倒数日历', 0, hy, 0.95, { color: C.creamLit, family: '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif', weight: 'bold', spacing: 0.14 });
    g.fillStyle = '#c89a50';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 3.5, hy + 0.02, 0.05, 0, TAU); g.fill(); }
  });
  // corner snowflakes
  const flake = (g, x, y, s) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, s); g.stroke();
      for (const t of [0.55, 0.8]) { g.beginPath(); g.moveTo(0, s * t); g.lineTo(-s * 0.2, s * (t + 0.18)); g.moveTo(0, s * t); g.lineTo(s * 0.2, s * (t + 0.18)); g.stroke(); }
      g.restore();
    }
  };
  P.draw((g) => {
    g.strokeStyle = 'rgba(200,154,80,0.55)'; g.lineWidth = 0.024;
    flake(g, box.x0 + 1.5, box.y1 - 1.5, 0.42); flake(g, box.x1 - 1.5, box.y1 - 1.5, 0.42);
  });
  // the ten niches: a printed recess (seen once the door lifts)
  for (const c of cells) {
    const x0 = c.x - NICHE.w / 2 + 0.06, y0 = c.yBot + 0.06, w = NICHE.w - 0.12, h = NICHE.h - 0.12;
    P.layer((g) => { rr(g, x0, y0, w, h, 0.14); g.fill(); }, '#182e2b', { rim: 0.6, lip: 0.4, depth: 0.9 });
    P.draw((g) => {                                    // stars in the recess
      for (let i = 0; i < 14; i++) {
        const sx = x0 + 0.2 + r() * (w - 0.4), sy = y0 + 0.2 + r() * (h - 0.4), s = 0.03 + r() * 0.05;
        g.fillStyle = `rgba(240,228,201,${0.2 + r() * 0.35})`;
        g.beginPath(); g.arc(sx, sy, s, 0, TAU); g.fill();
      }
      // a pale catch of light on the near lip of the recess
      g.strokeStyle = 'rgba(240,228,201,0.35)'; g.lineWidth = 0.05;
      g.beginPath(); g.moveTo(x0 + 0.25, y0 + 0.09); g.lineTo(x0 + w - 0.25, y0 + 0.09); g.stroke();
      g.strokeStyle = 'rgba(10,20,18,0.45)'; g.lineWidth = 0.09;
      g.beginPath(); g.moveTo(x0 + 0.25, y0 + h - 0.08); g.lineTo(x0 + w - 0.25, y0 + h - 0.08); g.stroke();
    });
  }
  // a whisper at the very near edge
  P.draw((g) => {
    text(g, '轻 触 开 启 · TAP  A  D O O R', 0, 0.24, 0.2, { color: 'rgba(200,154,80,0.7)', family: '"Microsoft YaHei", "PingFang SC", sans-serif', spacing: 0.12 });
  });
  P.innerShade('#0d1b18', { alpha: 0.3, blurPx: 16 });
}

const pageMesh = makeCard(pageOutline(), { paint: paintPage, paper: H.paper, thickness: PAGE.th, edgeWidth: 0.11, pxPerUnit: 40, seed: 21, back: 'kraft', folds: [] });
pageMesh.rotation.x = -Math.PI / 2;
pageMesh.position.set(0, PAGE.th / 2, PAGE.zNear);
pageG.add(pageMesh);

// ---------- the picture frames round each niche ---------------------------------------------------------------
// one print, stamped ten times (a die-cut frame with its opening)
function framePrint(P) {
  const { box, r } = P;
  P.fill(C.cream); P.felt(0.5);
  P.gradient(C.creamLit, C.cream, 0.3);
  P.draw((g) => {
    g.strokeStyle = 'rgba(200,154,80,0.85)'; g.lineWidth = 0.045;
    rr(g, box.x0 + 0.1, box.y0 + 0.1, box.w - 0.2, box.h - 0.2, 0.2); g.stroke();
    g.strokeStyle = 'rgba(120,84,40,0.28)'; g.lineWidth = 0.02;
    rr(g, box.x0 + 0.26, box.y0 + 0.26, box.w - 0.52, box.h - 0.52, 0.16); g.stroke();
  });
  P.innerShade('#8a6a3a', { alpha: 0.18, blurPx: 8, dx: 0.01, dy: -0.02 });
}
const frameW = NICHE.w + 0.62, frameH = NICHE.h + 0.62;
const framePts = rrectPts(frameW, frameH, 0.26, { y0: -frameH / 2 });
const frameHole = rrectPts(NICHE.w + 0.03, NICHE.h + 0.03, 0.16, { y0: -(NICHE.h + 0.03) / 2 });
const frameMat = makeCard(framePts, { paint: framePrint, paper: H.paper, thickness: 0.06, edgeWidth: 0.05, pxPerUnit: 40, seed: 33, back: 'kraft', holes: [frameHole], folds: [] }).material;
for (const c of cells) {
  // a frame mesh reusing the one printed sheet (geometry from its own outline and opening)
  const f = makeCard(framePts, { paper: H.paper, materials: frameMat, thickness: 0.06, edgeWidth: 0.05, holes: [frameHole] });
  f.rotation.x = -Math.PI / 2;
  f.position.set(c.x, CTOP + 0.035, PAGE.zNear - (c.yBot + NICHE.h / 2));
  pageG.add(f);
}

// ---------- the ten doors --------------------------------------------------------------------------------------------
const doorPts = rrectPts(NICHE.w - 0.04, NICHE.h - 0.04, 0.16, { y0: 0 });
const doorW = NICHE.w - 0.04, doorH = NICHE.h - 0.04;

function wreath(P, cx, cy, rad, tone) {
  const { r } = P;
  const n = 14, leaves = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2, rr2 = rad * (0.95 + r() * 0.1);
    leaves.push([cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2, a + Math.PI / 2 + (r() - 0.5) * 0.5, 0.3 + r() * 0.08]);
  }
  P.layer((g) => { leaves.forEach(([x, y, a, l]) => { g.fillStyle = tone; fillLeaf(g, x, y, l, a); }); }, tone, { lip: 0.9, depth: 0.8 });
  P.layer((g) => {
    for (let i = 0; i < 7; i++) { const [x, y, a] = leaves[(i * 2) % leaves.length]; g.fillStyle = shade(tone, 0.16); fillLeaf(g, x + 0.02, y + 0.02, 0.22, a + 0.2); }
  }, shade(tone, 0.2), { lip: 0.7, depth: 0.6 });
  P.layer((g) => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.7; g.beginPath(); g.arc(cx + Math.cos(a) * rad * 1.02, cy + Math.sin(a) * rad * 1.02, 0.075, 0, TAU); g.fill(); }
  }, C.berry, { lip: 0.9, depth: 0.5 });
}

function doorFront(n) {
  return (P) => {
    const { box } = P, cx = 0, cy = (box.y0 + box.y1) / 2;
    P.fill(C.door); P.gradient('#3b6654', '#274a3e', 0.35); P.felt(0.8);
    P.layer((g) => { rr(g, box.x0 + 0.2, box.y0 + 0.2, box.w - 0.4, box.h - 0.4, 0.2); g.fill(); }, C.cream, { lip: 0.7, depth: 0.9 });
    P.layer((g) => { rr(g, box.x0 + 0.38, box.y0 + 0.38, box.w - 0.76, box.h - 0.76, 0.14); g.fill(); }, '#2f5647', { lip: 0.35, depth: 0.6 });
    wreath(P, 0, cy, 1.32, '#3f6d57');
    P.layer((g) => { g.beginPath(); g.arc(0, cy, 0.66, 0, TAU); g.fill(); }, C.creamLit, { rim: 1, lip: 0.8, depth: 0.9 });
    P.glow((g) => { g.beginPath(); g.arc(0, cy, 0.66, 0, TAU); g.fill(); });
    P.draw((g) => {
      g.strokeStyle = 'rgba(200,154,80,0.95)'; g.lineWidth = 0.045;
      g.beginPath(); g.arc(0, cy, 0.56, 0, TAU); g.stroke();
      text(g, String(n), 0, cy + 0.02, 0.74, { color: '#27493c', family: 'Georgia, serif', weight: 'bold' });
      text(g, 'DEC', 0, box.y0 + 0.34, 0.2, { color: 'rgba(240,228,201,0.8)', family: 'Georgia, serif', spacing: 0.1 });
      // tiny snowflakes at the corners
      g.strokeStyle = 'rgba(240,228,201,0.55)'; g.lineWidth = 0.02;
      for (const [fx, fy] of [[box.x0 + 0.52, box.y0 + 0.5], [box.x1 - 0.52, box.y0 + 0.5], [box.x0 + 0.52, box.y1 - 0.5], [box.x1 - 0.52, box.y1 - 0.5]]) {
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; g.beginPath(); g.moveTo(fx - Math.cos(a) * 0.11, fy - Math.sin(a) * 0.11); g.lineTo(fx + Math.cos(a) * 0.11, fy + Math.sin(a) * 0.11); g.stroke(); }
      }
    });
    P.innerShade('#12301f', { alpha: 0.24, blurPx: 10 });
  };
}

function doorBack(n) {
  return (P) => {
    const { box, r } = P;
    P.gradient('#2a5242', '#1a362c', 0.55); P.felt(0.8);
    // thin double gold border, inset: the inside is a quiet dark alcove, never a white card
    P.draw((g) => {
      g.strokeStyle = 'rgba(200,154,80,0.85)'; g.lineWidth = 0.045;
      rr(g, box.x0 + 0.26, box.y0 + 0.26, box.w - 0.52, box.h - 0.52, 0.16); g.stroke();
      g.strokeStyle = 'rgba(200,154,80,0.35)'; g.lineWidth = 0.022;
      rr(g, box.x0 + 0.42, box.y0 + 0.42, box.w - 0.84, box.h - 0.84, 0.12); g.stroke();
    });
    // a small gold star over the niche and the day's numeral, so an open door still says its date
    P.layer((g) => {
      g.beginPath();
      starPts(0.3, 0.13).forEach(([x, y], i) => (i ? g.lineTo(x, box.y1 - 0.72 + y) : g.moveTo(x, box.y1 - 0.72 + y)));
      g.closePath(); g.fill();
    }, C.gold, { rim: 1, lip: 0.9, depth: 0.7 });
    P.draw((g) => {
      text(g, String(n), box.x0 + 0.62, box.y1 - 0.62, 0.52, { color: C.gold, family: 'Georgia, serif', weight: 'bold' });
      text(g, 'DEC', box.x0 + 1.18, box.y1 - 0.6, 0.2, { color: 'rgba(200,154,80,0.75)', family: 'Georgia, serif', spacing: 0.08 });
      // a pale drift of snow at the foot of the alcove
      g.fillStyle = 'rgba(233,240,248,0.16)';
      g.beginPath(); g.moveTo(box.x0 + 0.3, box.y0 + 0.26);
      for (let i = 0; i <= 10; i++) { const t = i / 10; g.lineTo(box.x0 + 0.3 + t * (box.w - 0.6), box.y0 + 0.26 + Math.sin(t * 5.5 + n) * 0.14 + 0.18); }
      g.lineTo(box.x1 - 0.3, box.y0 + 0.26); g.closePath(); g.fill();
    });
    P.innerShade('#081712', { alpha: 0.34, blurPx: 12 });
  };
}

// ---------- ten gifts ------------------------------------------------------------------------------------------------
const giftMats = {};

function giftCardOpts(seed, extra = {}) {
  return { paper: H.paper, thickness: 0.035, edgeWidth: 0.04, pxPerUnit: 42, seed, back: 'mirror', rimLight: [-0.7, 0.7], ...extra };
}

function paintFlat(P, base, { shadeAmt = 0.28, lit = 0.1, mark = null } = {}) {
  P.gradient(shade(base, lit), shade(base, -shadeAmt), 0.5);
  P.felt(0.7);
  if (mark) P.marks('dot', { color: mark, alpha: 0.4, size: 0.05, density: 1 });
}

// 1 · a wrapped present (a folded prism with a printed ribbon and a bow)
function giftPresent() {
  const body = prismFold([[-0.72, -0.72], [0.72, -0.72], [0.72, 0.72], [-0.72, 0.72]], {
    h: 1.32, roof: 'flat', paper: H.paper, seed: 401, thickness: 0.06, edgeWidth: 0.045,
    print: { pxPerUnit: 42, effects: 1 },
    paints: {
      wall: (P) => {
        paintFlat(P, C.red);
        P.layer((g) => { g.fillRect(P.box.x0, P.box.y0 + P.box.h * 0.44, P.box.w, P.box.h * 0.16); }, C.gold, { lip: 0.8, depth: 0.7 });
        P.layer((g) => { g.fillRect(P.box.x0 + P.box.w * 0.44, P.box.y0, P.box.w * 0.14, P.box.h); }, C.gold, { lip: 0.8, depth: 0.6 });
        P.marks('dot', { color: '#f4e6c8', alpha: 0.35, size: 0.035, density: 0.8 });
      },
      roof: (P) => {
        paintFlat(P, C.red);
        P.layer((g) => { g.fillRect(P.box.x0 + P.box.w * 0.42, P.box.y0, P.box.w * 0.16, P.box.h); }, C.gold, { lip: 0.8, depth: 0.6 });
        P.layer((g) => { g.fillRect(P.box.x0, P.box.y0 + P.box.h * 0.42, P.box.w, P.box.h * 0.16); }, C.gold, { lip: 0.8, depth: 0.6 });
        P.layer((g) => {                                     // a paper bow: two loops and two tails, printed as appliqué
          for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.2, P.box.y0 + P.box.h * 0.58, 0.2, 0.1, s * 0.4, 0, TAU); g.fill(); }
          g.beginPath(); g.arc(0, P.box.y0 + P.box.h * 0.56, 0.07, 0, TAU); g.fill();
        }, C.goldLit, { lip: 0.9, depth: 0.7 });
      },
    },
  });
  body.scale.setScalar(0.92);
  return body;
}

// 2 · a little Christmas tree
function giftTree() {
  const pts = firPts({ h: 2.35, w: 2.0, tiers: 4, seed: 11 });
  return crossCard(pts, {
    ...giftCardOpts(402), angle: 96,
    paint: (P) => {
      P.gradient('#37624e', '#22483a', 0.5); P.felt(0.85);
      const { box } = P;
      P.layer((g) => {                                     // snow on each tier's shoulder
        for (let k = 0; k < 4; k++) {
          const y = box.y0 + 0.18 + k * 0.52, hw = box.w * (0.5 - k * 0.09);
          g.beginPath(); g.moveTo(-hw, y); g.quadraticCurveTo(0, y + 0.34, hw, y); g.quadraticCurveTo(0, y + 0.12, -hw, y); g.fill();
        }
      }, '#eef3f8', { lip: 0.9, depth: 0.7 });
      P.layer((g) => {                                     // a garland of gold beads
        for (let i = 0; i < 22; i++) {
          const t = i / 21, x = Math.sin(t * 7) * box.w * 0.4 * (1 - t * 0.55), y = box.y0 + 0.3 + t * 1.7;
          g.beginPath(); g.arc(x, y, 0.045, 0, TAU); g.fill();
        }
      }, C.goldLit, { lip: 0.8, depth: 0.5 });
      P.layer((g) => {                                     // berries
        for (let i = 0; i < 8; i++) { const a = i * 2.1; g.beginPath(); g.arc(Math.cos(a) * 0.42, box.y0 + 0.65 + (i % 4) * 0.38, 0.06, 0, TAU); g.fill(); }
      }, C.berry, { lip: 0.9, depth: 0.5 });
      P.layer((g) => { g.beginPath(); starPts(0.3, 0.13).forEach(([x, y], i) => (i ? g.lineTo(x, box.y1 - 0.22 + y) : g.moveTo(x, box.y1 - 0.22 + y))); g.closePath(); g.fill(); }, C.goldLit, { rim: 1, lip: 0.9, depth: 0.7 });
      P.innerShade('#12301f', { alpha: 0.3, blurPx: 9 });
    },
  });
}

// 3 · a glass bauble with a gold cap
function giftBauble() {
  const pts = fromDrawing((g) => {
    g.fillStyle = '#000';
    g.beginPath(); g.arc(0, 0.86, 0.8, 0, TAU); g.fill();
    g.fillRect(-0.13, 1.56, 0.26, 0.18);                       // the neck
    g.beginPath(); g.arc(0, 1.78, 0.15, 0, TAU); g.fill();      // the cap
  }, { w: 1.8, h: 2.05, res: 70, name: 'bauble' });
  return crossCard(pts, {
    ...giftCardOpts(403), angle: 92,
    paint: (P) => {
      P.gradient('#b8453a', '#8a2c26', 0.3); P.felt(0.6);
      const { box } = P;
      P.layer((g) => { g.beginPath(); g.ellipse(0, 0.86, 0.8, 0.8, 0, 0, TAU); g.fill(); }, C.red, { lip: 0.8, depth: 0.9 });
      P.layer((g) => {                                          // a painted band
        g.beginPath(); g.moveTo(-0.79, 0.7); g.quadraticCurveTo(0, 0.55, 0.79, 0.7); g.lineTo(0.79, 0.42); g.quadraticCurveTo(0, 0.27, -0.79, 0.42); g.closePath(); g.fill();
      }, C.creamLit, { lip: 0.8, depth: 0.7 });
      P.layer((g) => { g.beginPath(); g.arc(0, 1.62, 0.18, 0, TAU); g.fill(); }, C.gold, { rim: 1, lip: 0.9, depth: 0.7 });
      P.layer((g) => { g.beginPath(); g.arc(0, 1.82, 0.11, 0, TAU); g.fill(); }, C.goldLit, { lip: 0.7, depth: 0.6 });
      P.draw((g) => {                                          // a star on the glass + a lit crescent
        g.fillStyle = 'rgba(240,228,201,0.85)';
        g.beginPath(); starPts(0.2, 0.09).forEach(([x, y], i) => (i ? g.lineTo(x, 1.02 + y) : g.moveTo(x, 1.02 + y))); g.closePath(); g.fill();
        for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,250,238,0.5)'; g.beginPath(); g.arc(-0.35 + (i % 3) * 0.3, 0.9 + (i % 4) * 0.18, 0.035, 0, TAU); g.fill(); }
      });
      P.innerShade('#5a1a16', { alpha: 0.3, blurPx: 10 });
    },
  });
}

// 4 · a candy cane with a ribbon
function giftCane() {
  const pts = fromDrawing((g) => {
    g.strokeStyle = '#000'; g.lineWidth = 0.34; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0.06); g.lineTo(0, 1.5); g.arc(-0.26, 1.5, 0.26, 0, Math.PI, true); g.stroke();
  }, { w: 1.2, h: 2.2, res: 90, name: 'cane' });
  return crossCard(pts, {
    ...giftCardOpts(404), angle: 92,
    paint: (P) => {
      P.fill(C.creamLit); P.felt(0.5);
      const { box } = P;
      P.layer((g) => {                                       // the candy body
        g.lineWidth = 0.34; g.strokeStyle = C.red; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0.06); g.lineTo(0, 1.5); g.arc(-0.26, 1.5, 0.26, 0, Math.PI, true); g.stroke();
      }, C.red, { rim: 1, lip: 0.8, depth: 0.8 });
      P.draw((g) => {                                       // stripes
        g.strokeStyle = 'rgba(250,242,226,0.95)'; g.lineWidth = 0.085; g.lineCap = 'butt';
        for (let i = 0; i < 4; i++) {
          const y = 0.14 + i * 0.36;
          g.beginPath(); g.moveTo(-0.19, y); g.lineTo(0.19, y + 0.17); g.stroke();
        }
        g.strokeStyle = 'rgba(250,242,226,0.9)';
        for (let i = 0; i < 3; i++) {
          const a = Math.PI * (0.15 + i * 0.3);
          g.beginPath(); g.moveTo(-0.26 + Math.cos(a) * 0.09, 1.5 + Math.sin(a) * 0.09); g.lineTo(-0.26 + Math.cos(a) * 0.35, 1.5 + Math.sin(a) * 0.35); g.stroke();
        }
      });
      P.layer((g) => {                                       // a little gold ribbon
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.14, 1.06, 0.15, 0.08, s * 0.5, 0, TAU); g.fill(); }
        g.beginPath(); g.arc(0, 1.04, 0.06, 0, TAU); g.fill();
      }, C.goldLit, { lip: 0.9, depth: 0.6 });
      P.innerShade('#7a2a20', { alpha: 0.22, blurPx: 9 });
    },
  });
}

// 5 · a gold star on a ribbon
function giftStar() {
  const pts = starPts(1.05, 0.46, 5).map(([x, y]) => [x, y + 1.1]);
  return crossCard(pts, {
    ...giftCardOpts(405), angle: 90,
    paint: (P) => {
      P.gradient('#e0bd7a', '#b8873e', 0.4); P.felt(0.6);
      const { box, r } = P;
      P.layer((g) => { g.beginPath(); starPts(1.0, 0.43).forEach(([x, y], i) => (i ? g.lineTo(x, 1.1 + y) : g.moveTo(x, 1.1 + y))); g.closePath(); g.fill(); }, C.gold, { rim: 1, lip: 0.9, depth: 0.9 });
      P.layer((g) => { g.beginPath(); starPts(0.62, 0.27).forEach(([x, y], i) => (i ? g.lineTo(x, 1.1 + y) : g.moveTo(x, 1.1 + y))); g.closePath(); g.fill(); }, C.goldLit, { rim: 1, lip: 0.9, depth: 0.8 });
      P.draw((g) => {
        g.fillStyle = 'rgba(255,246,220,0.9)'; g.beginPath(); g.arc(0, 1.1, 0.1, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,246,220,0.5)'; g.lineWidth = 0.03;
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 0.12, 1.1 + Math.sin(a) * 0.12); g.lineTo(Math.cos(a) * 0.3, 1.1 + Math.sin(a) * 0.3); g.stroke(); }
      });
      P.layer((g) => {                                       // a crimson ribbon over the lower points
        g.beginPath(); g.moveTo(-0.72, 0.5); g.quadraticCurveTo(0, 0.34, 0.72, 0.5); g.lineTo(0.72, 0.3); g.quadraticCurveTo(0, 0.14, -0.72, 0.3); g.closePath(); g.fill();
      }, C.red, { lip: 0.8, depth: 0.7 });
      P.innerShade('#6b4a1c', { alpha: 0.28, blurPx: 10 });
    },
  });
}

// 6 · a bell with a holly sprig
function giftBell() {
  const pts = fromDrawing((g) => {
    g.fillStyle = '#000';
    g.beginPath(); g.moveTo(-0.05, 1.92); g.quadraticCurveTo(-0.72, 1.72, -0.74, 0.6);
    g.quadraticCurveTo(-0.8, 0.24, -0.28, 0.18); g.lineTo(0.28, 0.18);
    g.quadraticCurveTo(0.8, 0.24, 0.74, 0.6); g.quadraticCurveTo(0.72, 1.72, 0.05, 1.92); g.closePath(); g.fill();
    g.fillRect(-0.1, 1.86, 0.2, 0.2);
    g.beginPath(); g.arc(0, 0.12, 0.14, 0, TAU); g.fill();       // the clapper
  }, { w: 1.75, h: 2.3, res: 70, name: 'bell' });
  return crossCard(pts, {
    ...giftCardOpts(406), angle: 92,
    paint: (P) => {
      P.gradient('#d8b264', '#a97f3a', 0.35); P.felt(0.6);
      const { box } = P;
      P.layer((g) => { g.beginPath(); g.arc(0, 1.55, 0.12, 0, TAU); g.fill(); }, C.goldLit, { rim: 1, lip: 0.8, depth: 0.6 });
      P.layer((g) => {                                          // the rim band
        g.beginPath(); g.moveTo(-0.7, 0.42); g.quadraticCurveTo(0, 0.28, 0.7, 0.42); g.lineTo(0.68, 0.2); g.quadraticCurveTo(0, 0.06, -0.68, 0.2); g.closePath(); g.fill();
      }, '#8a5f2a', { lip: 0.8, depth: 0.7 });
      P.draw((g) => {
        g.strokeStyle = 'rgba(90,58,22,0.45)'; g.lineWidth = 0.035;
        g.beginPath(); g.moveTo(-0.5, 1.6); g.quadraticCurveTo(-0.55, 0.9, -0.45, 0.55); g.stroke();
        g.strokeStyle = 'rgba(255,246,220,0.6)';
        g.beginPath(); g.moveTo(-0.2, 1.7); g.quadraticCurveTo(-0.24, 1.0, -0.2, 0.6); g.stroke();
        g.beginPath(); g.arc(0, 0.13, 0.07, 0, TAU); g.fillStyle = '#6b4a1c'; g.fill();
      });
      P.layer((g) => {                                          // holly at the crown
        for (const s of [-1, 1]) { fillLeaf(g, s * 0.2, 1.86, 0.42, s * 0.5 + Math.PI / 2, 0.18); fillLeaf(g, s * 0.34, 1.7, 0.3, s * 1.1, 0.14); }
      }, '#3c6650', { lip: 0.9, depth: 0.6 });
      P.layer((g) => { for (const [bx, by] of [[-0.06, 1.72], [0.12, 1.66], [0.03, 1.58]]) { g.beginPath(); g.arc(bx, by, 0.065, 0, TAU); g.fill(); } }, C.berry, { lip: 0.9, depth: 0.5 });
      P.innerShade('#6b4a1c', { alpha: 0.3, blurPx: 9 });
    },
  });
}

// 7 · a snowman
function giftSnowman() {
  const pts = fromDrawing((g) => {
    g.fillStyle = '#000';
    g.beginPath(); g.arc(0, 0.62, 0.66, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, 1.5, 0.48, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, 2.1, 0.3, 0, TAU); g.fill();
    g.fillRect(-0.36, 2.28, 0.72, 0.1);                        // hat brim
    g.fillRect(-0.24, 2.34, 0.48, 0.34);                       // hat
    g.fillRect(-0.24, 2.34, 0.48, 0.3);
  }, { w: 1.95, h: 3.0, res: 60, name: 'snowman' });
  return crossCard(pts, {
    ...giftCardOpts(407), angle: 92,
    paint: (P) => {
      P.gradient('#f2f5fa', '#d6dfec', 0.55); P.felt(0.5);
      const { box } = P;
      P.layer((g) => { g.beginPath(); g.arc(0, 0.62, 0.66, 0, TAU); g.fill(); }, '#eef3f9', { rim: 1, lip: 0.8, depth: 0.9 });
      P.layer((g) => { g.beginPath(); g.arc(0, 1.5, 0.48, 0, TAU); g.fill(); }, '#f2f6fb', { rim: 1, lip: 0.8, depth: 0.9 });
      P.layer((g) => { g.beginPath(); g.arc(0, 2.1, 0.3, 0, TAU); g.fill(); }, '#f5f8fd', { rim: 1, lip: 0.8, depth: 0.9 });
      P.layer((g) => { g.fillRect(-0.24, 2.34, 0.48, 0.36); g.fillRect(-0.37, 2.28, 0.74, 0.09); }, C.slate, { rim: 1, lip: 0.7, depth: 0.8 });
      P.layer((g) => {                                          // scarf
        g.beginPath(); g.moveTo(-0.36, 1.76); g.quadraticCurveTo(0, 1.68, 0.36, 1.76); g.lineTo(0.36, 1.96); g.quadraticCurveTo(0, 1.88, -0.36, 1.96); g.closePath(); g.fill();
        g.fillRect(-0.34, 1.42, 0.14, 0.44);
      }, C.red, { lip: 0.8, depth: 0.7 });
      P.draw((g) => {
        g.fillStyle = '#2b2a33';
        for (const [ex, ey] of [[-0.11, 2.16], [0.11, 2.16]]) { g.beginPath(); g.arc(ex, ey, 0.045, 0, TAU); g.fill(); }
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 1.56 - i * 0.17, 0.04, 0, TAU); g.fill(); }
        g.fillStyle = '#d97a30'; g.beginPath(); g.moveTo(0, 2.02); g.lineTo(0.2, 1.96); g.lineTo(0, 1.9); g.closePath(); g.fill();
        g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.05; g.lineCap = 'round';       // twig arms
        g.beginPath(); g.moveTo(-0.42, 1.62); g.lineTo(-0.92, 1.88); g.moveTo(-0.72, 1.8); g.lineTo(-0.8, 1.98); g.stroke();
        g.beginPath(); g.moveTo(0.42, 1.62); g.lineTo(0.92, 1.86); g.moveTo(0.72, 1.78); g.lineTo(0.8, 1.96); g.stroke();
        g.fillStyle = 'rgba(240,228,201,0.75)'; g.beginPath(); g.arc(-0.05, 2.4, 0.1, 0, TAU); g.fill();
      });
      P.innerShade('#8a93ad', { alpha: 0.22, blurPx: 9 });
    },
  });
}

// 8 · a candle with a lit flame
function giftCandle() {
  const pts = fromDrawing((g) => {
    g.fillStyle = '#000';
    g.fillRect(-0.36, 0.1, 0.72, 1.5);
    g.fillRect(-0.52, 0.06, 1.04, 0.16);                       // the dish
    g.fillRect(-0.05, 1.6, 0.1, 0.14);                          // wick
    g.beginPath(); g.moveTo(0, 2.1); g.quadraticCurveTo(0.26, 1.78, 0.06, 1.72); g.quadraticCurveTo(-0.2, 1.8, 0, 2.1); g.fill();
  }, { w: 1.2, h: 2.3, res: 80, name: 'candle' });
  return crossCard(pts, {
    ...giftCardOpts(408), angle: 92,
    paint: (P) => {
      P.fill(C.creamLit); P.felt(0.5);
      const { box } = P;
      P.layer((g) => { g.fillRect(-0.36, 0.1, 0.72, 1.5); }, C.creamLit, { rim: 1, lip: 0.8, depth: 0.9 });
      P.layer((g) => { g.fillRect(-0.52, 0.02, 1.04, 0.18); }, C.gold, { rim: 1, lip: 0.8, depth: 0.7 });
      P.draw((g) => {
        for (const [wx, wy, wl] of [[-0.24, 1.56, 0.3], [0.06, 1.58, 0.42], [0.26, 1.54, 0.24]]) {   // drips
          g.fillStyle = '#f6ecd6'; g.beginPath(); g.moveTo(wx, 1.58); g.quadraticCurveTo(wx + 0.06, 1.58 - wl, wx + 0.12, 1.58); g.closePath(); g.fill();
        }
        g.strokeStyle = 'rgba(120,90,50,0.35)'; g.lineWidth = 0.04;
        g.beginPath(); g.moveTo(-0.2, 1.4); g.lineTo(-0.2, 0.3); g.stroke();
        g.fillStyle = '#3a2a1c'; g.fillRect(-0.03, 1.6, 0.06, 0.14);
      });
      P.glow((g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 2.1); g.quadraticCurveTo(0.26, 1.78, 0.06, 1.72); g.quadraticCurveTo(-0.2, 1.8, 0, 2.1); g.fill(); });
      P.layer((g) => {                                          // flame
        g.beginPath(); g.moveTo(0, 2.06); g.quadraticCurveTo(0.2, 1.8, 0.06, 1.74); g.quadraticCurveTo(-0.16, 1.82, 0, 2.06); g.fill();
      }, '#f6c264', { rim: 1, lip: 0.9, depth: 0.6 });
      P.draw((g) => { g.fillStyle = '#fff6dc'; g.beginPath(); g.ellipse(0, 1.88, 0.05, 0.1, 0, 0, TAU); g.fill(); });
      P.layer((g) => { for (const s of [-1, 1]) { fillLeaf(g, s * 0.36, 0.26, 0.34, s * 0.9 + Math.PI / 2, 0.16); } }, '#3c6650', { lip: 0.9, depth: 0.6 });
      P.layer((g) => { for (const [bx, by] of [[-0.24, 0.3], [0.22, 0.34], [0.02, 0.24]]) { g.beginPath(); g.arc(bx, by, 0.055, 0, TAU); g.fill(); } }, C.berry, { lip: 0.9, depth: 0.5 });
      P.innerShade('#8a6a3a', { alpha: 0.22, blurPx: 9 });
    },
  });
}

// 9 · a holly sprig (a single flat card)
function giftHolly() {
  const pts = fromDrawing((g) => {
    g.strokeStyle = '#000'; g.lineWidth = 0.1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0.06); g.quadraticCurveTo(0.1, 1.0, 0.02, 1.7); g.stroke();
    for (const [lx, ly, a] of [[-0.42, 0.9, 2.4], [0.42, 1.15, 0.8], [-0.3, 1.45, 2.0], [0.34, 1.55, 1.1]]) {
      g.save(); g.translate(lx, ly); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 0.42, 0.19, 0, 0, TAU); g.fill(); g.restore();
    }
    for (const [bx, by] of [[-0.16, 1.05], [0.18, 1.25], [0, 1.4]]) { g.beginPath(); g.arc(bx, by, 0.12, 0, TAU); g.fill(); }
  }, { w: 1.85, h: 2.1, res: 80, name: 'holly' });
  return makeCard(pts, {
    ...giftCardOpts(409), back: C.kraft,
    paint: (P) => {
      P.fill('#e9f0e6'); P.felt(0.4);
      const { box } = P;
      P.layer((g) => {                                           // leaves
        for (const [lx, ly, a] of [[-0.42, 0.9, 2.4], [0.42, 1.15, 0.8], [-0.3, 1.45, 2.0], [0.34, 1.55, 1.1]]) {
          g.save(); g.translate(lx, ly); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 0.44, 0.2, 0, 0, TAU); g.fill();
          g.beginPath(); g.ellipse(0, 0, 0.44, 0.2, 0, 0, TAU); g.fill(); g.restore();
        }
      }, '#3c6650', { rim: 1, lip: 0.9, depth: 0.9 });
      P.draw((g) => {
        g.strokeStyle = 'rgba(240,228,201,0.7)'; g.lineWidth = 0.035;
        for (const [lx, ly, a] of [[-0.42, 0.9, 2.4], [0.42, 1.15, 0.8], [-0.3, 1.45, 2.0], [0.34, 1.55, 1.1]]) {
          g.save(); g.translate(lx, ly); g.rotate(a); g.beginPath(); g.moveTo(-0.36, 0); g.lineTo(0.36, 0); g.stroke(); g.restore();
        }
        g.strokeStyle = 'rgba(90,60,30,0.5)'; g.lineWidth = 0.06; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0.06); g.quadraticCurveTo(0.1, 1.0, 0.02, 1.62); g.stroke();
      });
      P.layer((g) => { for (const [bx, by] of [[-0.16, 1.05], [0.18, 1.25], [0, 1.4]]) { g.beginPath(); g.arc(bx, by, 0.13, 0, TAU); g.fill(); } }, C.berry, { lip: 0.9, depth: 0.7 });
      P.draw((g) => { g.fillStyle = 'rgba(255,240,220,0.7)'; for (const [bx, by] of [[-0.19, 1.09], [0.15, 1.29], [-0.03, 1.44]]) { g.beginPath(); g.arc(bx, by, 0.035, 0, TAU); g.fill(); } });
      P.innerShade('#1f3a2a', { alpha: 0.24, blurPx: 9 });
    },
  });
}

// 10 · a robin on a twig
function giftRobin() {
  const pts = fromDrawing((g) => {
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(0, 1.0, 0.62, 0.58, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(0.3, 1.55, 0.36, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-0.45, 1.15); g.lineTo(-1.0, 1.42); g.lineTo(-0.5, 0.86); g.closePath(); g.fill();   // tail
    g.beginPath(); g.moveTo(0.62, 1.58); g.lineTo(0.9, 1.5); g.lineTo(0.62, 1.42); g.closePath(); g.fill();      // beak
    g.fillRect(-0.06, 0.28, 0.12, 0.2);
    g.beginPath(); g.ellipse(0.9, 0.14, 0.2, 0.08, 0, 0, TAU); g.fill();                                          // a twig foot
    g.fillRect(0.2, 0.1, 0.9, 0.08);
  }, { w: 2.45, h: 2.3, res: 65, name: 'robin' });
  return crossCard(pts, {
    ...giftCardOpts(410), angle: 92,
    paint: (P) => {
      P.gradient('#8a6a4a', '#6a4a32', 0.5); P.felt(0.6);
      const { box } = P;
      P.layer((g) => { g.beginPath(); g.ellipse(0, 1.0, 0.6, 0.56, 0, 0, TAU); g.fill(); }, '#8a6a4a', { rim: 1, lip: 0.8, depth: 0.9 });
      P.layer((g) => { g.beginPath(); g.arc(0.3, 1.55, 0.34, 0, TAU); g.fill(); }, '#7d5f42', { rim: 1, lip: 0.8, depth: 0.8 });
      P.layer((g) => { g.beginPath(); g.ellipse(0.06, 0.92, 0.44, 0.42, 0, 0, TAU); g.fill(); }, C.red, { rim: 1, lip: 0.8, depth: 0.8 });
      P.layer((g) => { g.beginPath(); g.ellipse(-0.05, 0.96, 0.3, 0.3, 0.2, 0, TAU); g.fill(); }, '#c25a44', { lip: 0.7, depth: 0.6 });
      P.layer((g) => { g.beginPath(); g.moveTo(-0.4, 1.2); g.lineTo(-1.0, 1.44); g.lineTo(-0.46, 0.9); g.closePath(); g.fill(); }, '#6a4a32', { rim: 1, lip: 0.7, depth: 0.7 });
      P.layer((g) => { g.beginPath(); g.moveTo(0.58, 1.6); g.lineTo(0.92, 1.52); g.lineTo(0.58, 1.44); g.closePath(); g.fill(); }, '#d9a24e', { rim: 1, lip: 0.8, depth: 0.6 });
      P.draw((g) => {
        g.fillStyle = '#241a12'; g.beginPath(); g.arc(0.38, 1.62, 0.055, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,250,240,0.85)'; g.beginPath(); g.arc(0.395, 1.635, 0.02, 0, TAU); g.fill();
        g.fillStyle = 'rgba(240,228,201,0.8)'; g.beginPath(); g.arc(0.3, 1.82, 0.12, 0, TAU); g.fill();     // snow on the head
        g.strokeStyle = 'rgba(60,40,26,0.35)'; g.lineWidth = 0.03;
        g.beginPath(); g.moveTo(-0.2, 1.1); g.quadraticCurveTo(0, 1.0, 0.16, 0.86); g.stroke();
      });
      P.innerShade('#3a2418', { alpha: 0.26, blurPx: 9 });
    },
  });
}

const GIFT_BUILDERS = [giftPresent, giftTree, giftBauble, giftCane, giftStar, giftBell, giftSnowman, giftCandle, giftHolly, giftRobin];

// ---------- assemble the doors and gifts on the page ---------------------------------------------------------------
const pops = [];           // my own hinges (doors + gifts): updated on the harness clock
const doors = [];          // { n, hinge, mesh, giftHinge, open, lit }

for (const c of cells) {
  // the door: hinged on the far edge, opens to stand behind the niche with its inside print toward the camera
  const door = makeCard(doorPts, {
    paint: doorFront(c.n), back: doorBack(c.n), paper: H.paper, thickness: 0.05, edgeWidth: 0.05,
    pxPerUnit: 42, seed: 500 + c.n * 7, backRes: 1, folds: ['bottom'],
  });
  const dh = hinge(door, { at: new THREE.Vector3(c.x, CTOP + 0.13, c.zFar), yaw: Math.PI, open: 0, size: 0.34, rest: -0.07 });
  dh.order = 0; dh.jit = 0; dh.size = 0.34;
  pageG.add(dh.group);
  door.userData.door = c.n;
  door.userData.setGlow(0.42);

  // the gift: folded flat over the niche, hinged on the near edge, pops up toward the camera
  const gift = GIFT_BUILDERS[c.n - 1]();
  const bb = new THREE.Box3().setFromObject(gift);
  const gh0 = Math.max(0.2, bb.max.y - bb.min.y), gw0 = Math.max(0.2, bb.max.x - bb.min.x);
  const gs = Math.min(1.5, 2.42 / gh0, 3.3 / gw0);
  gift.scale.setScalar(gs);
  const gh = hinge(gift, { at: new THREE.Vector3(c.x, CTOP + 0.035, c.zNear), yaw: 0, open: 0, size: 0.3, rest: -0.09 });
  gh.order = 0; gh.jit = 0; gh.size = 0.3;
  pageG.add(gh.group);

  pops.push(dh, gh);
  gh.group.visible = false;             // folded flat it lies under the door; hidden until its door lifts
  doors.push({ n: c.n, cell: c, hinge: dh, mesh: door, giftHinge: gh, open: false, hover: 0 });
}
const doorByNumber = new Map(doors.map((door) => [door.n, door]));

// ---------- the star finial -------------------------------------------------------------------------------------------
const starPtsBig = starPts(1.5, 0.66, 5).map(([x, y]) => [x, y + 1.6]);
const starCard = makeCard(starPtsBig, {
  paper: H.paper, thickness: 0.1, edgeWidth: 0.07, pxPerUnit: 44, seed: 77, back: 'kraft',
  paint: (P) => {
    const { box } = P;
    P.fill(C.gold); P.felt(0.5);
    P.layer((g) => { g.beginPath(); starPts(1.4, 0.6).forEach(([x, y], i) => (i ? g.lineTo(x, 1.6 + y) : g.moveTo(x, 1.6 + y))); g.closePath(); g.fill(); }, C.gold, { rim: 1, lip: 0.9, depth: 0.9 });
    P.layer((g) => { g.beginPath(); starPts(0.86, 0.36).forEach(([x, y], i) => (i ? g.lineTo(x, 1.6 + y) : g.moveTo(x, 1.6 + y))); g.closePath(); g.fill(); }, C.goldLit, { rim: 1, lip: 0.9, depth: 0.8 });
    P.glow((g) => { g.beginPath(); starPts(0.86, 0.36).forEach(([x, y], i) => (i ? g.lineTo(x, 1.6 + y) : g.moveTo(x, 1.6 + y))); g.closePath(); g.fill(); });
    P.draw((g) => {
      g.fillStyle = 'rgba(255,250,235,0.9)'; g.beginPath(); g.arc(0, 1.6, 0.16, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,248,228,0.45)'; g.lineWidth = 0.03;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 0.2, 1.6 + Math.sin(a) * 0.2); g.lineTo(Math.cos(a) * 0.5, 1.6 + Math.sin(a) * 0.5); g.stroke(); }
    });
    P.innerShade('#6b4a1c', { alpha: 0.3, blurPx: 10 });
  },
});
starCard.userData.setGlow(0.55);
const starH = hinge(starCard, { at: new THREE.Vector3(0, CTOP + 0.05, PAGE.zNear - PAGE.h + 0.55), yaw: 0, open: 0, size: 0.25, rest: -0.06 });
starH.order = 0; starH.jit = 0; starH.size = 0.25;
pageG.add(starH.group);
pops.push(starH);

// ---------- the world around the card --------------------------------------------------------------------------------
// a fir: three tiers of printed green with snow on the shoulders
function paintFir(seed) {
  return (P) => {
    const { box, r } = P;
    P.gradient('#356350', '#204435', 0.55); P.felt(0.9);
    P.layer((g) => {                                            // snow shoulders on each tier
      for (let k = 0; k < 4; k++) {
        const y = box.y0 + box.h * (0.06 + k * 0.2), hw = box.w * (0.46 - k * 0.075);
        g.beginPath(); g.moveTo(-hw, y); g.quadraticCurveTo(0, y + box.h * 0.1, hw, y); g.quadraticCurveTo(0, y + box.h * 0.02, -hw, y); g.fill();
      }
    }, '#eaf0f8', { lip: 0.9, depth: 0.8 });
    P.layer((g) => {                                            // needle dashes
      for (let i = 0; i < 28; i++) {
        const y = box.y0 + box.h * (0.08 + r() * 0.86), hw = box.w * (0.46 - (y - box.y0) / box.h * 0.4);
        g.fillStyle = i % 3 ? 'rgba(160,196,176,0.55)' : 'rgba(20,44,34,0.5)';
        fillLeaf(g, (r() - 0.5) * hw * 1.6, y, box.w * 0.09, -Math.PI / 2 + (r() - 0.5) * 0.8, 0.18);
      }
    }, '#9cc0a8', { lip: 0.4, depth: 0.5 });
    P.layer((g) => {                                            // berries
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((r() - 0.5) * box.w * 0.6, box.y0 + box.h * (0.18 + r() * 0.55), box.w * 0.022, 0, TAU); g.fill(); }
    }, C.berry, { lip: 0.7, depth: 0.5 });
    P.draw((g) => {                                             // trunk shadow at the foot
      g.fillStyle = 'rgba(20,36,28,0.35)'; g.fillRect(-box.w * 0.045, box.y0, box.w * 0.09, box.h * 0.16);
    });
    P.innerShade('#0d241c', { alpha: 0.3, blurPx: 11 });
  };
}
const firSeeds = [3, 8, 15, 22, 29, 36, 43];
function placeFir(x, z, h, seedIdx, cross = true) {
  const w = h * 0.62;
  return H.popup(firPts({ h, w, tiers: 4, seed: 90 + seedIdx }), paintFir(seedIdx), {
    x, z, cross, scale: 1, sway: 0.12, res: 0.85,
  });
}
// firs beyond the card
placeFir(-10.4, -15.2, 6.4, 0);
placeFir(-6.6, -17.4, 7.6, 1);
placeFir(3.6, -18.2, 8.2, 2);
placeFir(9.4, -15.8, 6.8, 3);
placeFir(12.4, -11.6, 5.6, 4);
placeFir(-13.2, -10.4, 5.4, 5);
placeFir(-9.8, -6.2, 3.6, 6);
placeFir(10.6, -5.4, 3.9, 0);
placeFir(-11.6, 3.2, 2.9, 1);
placeFir(11.4, 4.4, 3.2, 2);
placeFir(-15.6, -3.2, 7.2, 3);
placeFir(15.2, -6.4, 6.6, 4);
placeFir(-16.4, -14.0, 8.4, 5);
placeFir(15.8, -14.6, 7.8, 6);
placeFir(-8.2, -20.4, 9.2, 2);
placeFir(6.4, -21.2, 9.6, 5);
placeFir(-13.6, 8.6, 4.4, 6);
placeFir(13.8, 9.8, 4.8, 1);
// the big blurred boughs at the near edge
placeFir(-11.4, 19.4, 9.4, 3);
placeFir(-6.8, 17.6, 7.2, 1);
placeFir(9.8, 21.6, 8.2, 4);
placeFir(4.8, 19.8, 7.0, 2);
placeFir(15.4, 16.2, 6.4, 0);

// a cottage beyond the top edge
function paintCottageWall(P, { windows = 1, door = false }) {
  const { box, r } = P;
  P.gradient('#f3ead6', '#dccdb0', 0.5); P.felt(0.8);
  P.layer((g) => {                                              // plinth
    g.fillRect(box.x0, box.y0, box.w, box.h * 0.1);
  }, '#b9a888', { lip: 0.7, depth: 0.7 });
  P.layer((g) => {                                              // timber frame
    g.fillRect(box.x0 + box.w * 0.04, box.y0, box.w * 0.05, box.h);
    g.fillRect(box.x1 - box.w * 0.09, box.y0, box.w * 0.05, box.h);
    g.fillRect(box.x0, box.y1 - box.h * 0.13, box.w, box.h * 0.045);
  }, '#7a5a3c', { lip: 0.6, depth: 0.7 });
  for (let i = 0; i < windows; i++) {
    const wx = -0.9 + i * 1.5, wy = box.y0 + box.h * 0.46, ww = 0.72, wh = 0.8;
    P.layer((g) => { g.fillRect(wx - ww / 2, wy, ww, wh); }, C.slate, { rim: 1, lip: 0.6, depth: 0.7 });
    P.glow((g) => { g.fillStyle = '#fff'; g.fillRect(wx - ww / 2 + 0.06, wy + 0.06, ww - 0.12, wh - 0.12); });
    P.layer((g) => { g.fillStyle = C.gold; g.fillRect(wx - ww / 2, wy + wh * 0.46, ww, 0.05); g.fillRect(wx - 0.02, wy, 0.05, wh); }, C.goldLit, { lip: 0.7, depth: 0.5 });
  }
  if (door) {
    const dx = 0, dw = 0.72, dh = 1.35;
    P.layer((g) => { g.beginPath(); g.roundRect(dx - dw / 2, box.y0, dw, dh, 0.18); g.fill(); }, '#6a4730', { rim: 1, lip: 0.7, depth: 0.7 });
    P.draw((g) => { g.fillStyle = '#e0bd7a'; g.beginPath(); g.arc(dx + 0.22, box.y0 + dh * 0.5, 0.05, 0, TAU); g.fill(); });
  }
  P.innerShade('#8a6a44', { alpha: 0.22, blurPx: 10 });
}
function paintCottageRoof(P) {
  const { box, r } = P;
  P.fill('#e9eef7'); P.felt(0.6);
  for (let row = 0; row < 5; row++) {
    const y = box.y0 + (row / 5) * box.h;
    P.layer((g) => {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const x = box.x0 + (i + (row % 2) * 0.5) * box.w / n;
        g.beginPath(); g.arc(x + box.w / n / 2, y, box.w / n * 0.52, Math.PI, 0); g.fill();
      }
      g.fillRect(box.x0, y, box.w, box.h * 0.04);
    }, row % 2 ? '#dfe7f2' : '#eef3fa', { lip: 0.7, depth: 0.6 });
  }
  P.draw((g) => {
    g.strokeStyle = 'rgba(140,160,190,0.4)'; g.lineWidth = 0.03;
    for (let i = 0; i < 5; i++) { const y = box.y0 + (i / 5) * box.h + box.h * 0.02; g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke(); }
  });
  P.innerShade('#9aa8c0', { alpha: 0.24, blurPx: 9 });
}
const cottage = boxFold({
  w: 6.2, d: 5.0, wallH: 3.3, roofH: 2.2, overhang: 0.4, paper: H.paper, seed: 61, thickness: 0.08, edgeWidth: 0.06,
  print: { pxPerUnit: 30, effects: 1 },
  paints: {
    front: (P) => paintCottageWall(P, { windows: 2, door: true }),
    gable: (P) => paintCottageWall(P, { windows: 1, door: false }),
    roof: paintCottageRoof,
  },
});
const cottageH = hinge(cottage, { at: new THREE.Vector3(-9.2, 0.02, -15.4), yaw: -0.3, open: 0, size: 0.7, rest: 0.02 });
cottageH.order = 3; cottageH.size = 0.7; cottageH.jit = 0;
H.hinges.push(cottageH);
H.scene.add(cottageH.group);
H.glowing(cottage);
H.lamp(-9.2, 2.1, -13.9, 2.2, 9);
// a chimney on the ridge (it rides the roof, folding flat with the cottage)
const chimney = makeCard(shape.rect(0.78, 1.55), {
  paint: (P) => {
    const { box, r } = P;
    P.fill('#b9877a'); P.felt(0.7);
    P.marks('brick', { color: 'rgba(90,52,40,0.45)', alpha: 0.55, size: 0.16, density: 1 });
    P.layer((g) => { g.fillRect(box.x0, box.y1 - box.h * 0.12, box.w, box.h * 0.12); }, '#e9eef7', { rim: 1, lip: 0.8, depth: 0.7 });
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.06, box.y0, box.w * 0.88, box.h * 0.05); }, '#8a5a4a', { lip: 0.6, depth: 0.6 });
    P.innerShade('#4a2a20', { alpha: 0.25, blurPx: 8 });
  },
  paper: H.paper, thickness: 0.06, edgeWidth: 0.05, pxPerUnit: 40, seed: 63, back: 'kraft',
});
chimney.position.set(-1.45, 0.1, 0.1);
cottage.userData.ridge.add(chimney);

// a slim painted lamp post with a paper lantern and a snow cap
function paintLampPost(P) {
  const { box } = P;
  P.fill(C.cream); P.felt(0.6);
  P.gradient('#f4ead4', '#d9c8a8', 0.4);
  P.layer((g) => { g.fillRect(box.x0 + box.w * 0.38, box.y0, box.w * 0.24, box.h * 0.74); }, '#e6d8ba', { rim: 1, lip: 0.8, depth: 0.8 });
  P.layer((g) => { g.fillRect(box.x0 + box.w * 0.24, box.y0, box.w * 0.52, box.h * 0.06); g.fillRect(box.x0 + box.w * 0.3, box.y0 + box.h * 0.72, box.w * 0.4, box.h * 0.04); }, '#c9b48c', { rim: 1, lip: 0.7, depth: 0.7 });
  // the lantern: a red paper box with cream panes, lit inside
  P.layer((g) => { g.beginPath(); g.roundRect(box.x0 + box.w * 0.14, box.y0 + box.h * 0.76, box.w * 0.72, box.h * 0.2, 0.05); g.fill(); }, C.red, { rim: 1, lip: 0.8, depth: 0.8 });
  P.layer((g) => { g.beginPath(); g.roundRect(box.x0 + box.w * 0.24, box.y0 + box.h * 0.785, box.w * 0.52, box.h * 0.14, 0.03); g.fill(); }, '#f6e2b0', { rim: 1, lip: 0.8, depth: 0.6 });
  P.glow((g) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(box.x0 + box.w * 0.25, box.y0 + box.h * 0.79, box.w * 0.5, box.h * 0.13, 0.03); g.fill(); });
  // a snow cap and a little finial
  P.layer((g) => { g.beginPath(); g.moveTo(box.x0 + box.w * 0.08, box.y0 + box.h * 0.955); g.quadraticCurveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 1.03, box.x1 - box.w * 0.08, box.y0 + box.h * 0.955); g.quadraticCurveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.915, box.x0 + box.w * 0.08, box.y0 + box.h * 0.955); g.fill(); }, '#f2f6fb', { rim: 1, lip: 0.8, depth: 0.7 });
  P.innerShade('#6b4a2a', { alpha: 0.22, blurPx: 9 });
}
const lampCard = makeCard(shape.rect(1.25, 3.9), { paint: paintLampPost, paper: H.paper, thickness: 0.07, edgeWidth: 0.05, pxPerUnit: 44, seed: 71, back: 'kraft' });
const lampH = hinge(lampCard, { at: new THREE.Vector3(9.2, 0.02, -12.8), yaw: -0.2, open: 0, size: 0.5, rest: 0.01 });
lampH.order = 4; lampH.size = 0.5; lampH.jit = 0;
H.hinges.push(lampH); H.scene.add(lampH.group);
H.glowing(lampCard);
H.lamp(9.2, 3.4, -12.6, 3.0, 10);

// a stack of paper presents in the near foreground (blurred: the lens falls away at the bottom edge)
function paperGift(w, h, d, base, ribbon, seed) {
  return prismFold([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], {
    h, roof: 'flat', paper: H.paper, seed, thickness: 0.05, edgeWidth: 0.05, print: { pxPerUnit: 30, effects: 0 },
    paints: {
      wall: (P) => {
        P.gradient(shade(base, 0.08), shade(base, -0.24), 0.5); P.felt(0.6);
        P.layer((g) => { g.fillRect(P.box.x0, P.box.y0 + P.box.h * 0.42, P.box.w, P.box.h * 0.16); }, ribbon, { lip: 0.8, depth: 0.7 });
      },
      roof: (P) => {
        P.gradient(shade(base, 0.1), shade(base, -0.2), 0.5); P.felt(0.6);
        P.layer((g) => { g.fillRect(P.box.x0, P.box.y0 + P.box.h * 0.43, P.box.w, P.box.h * 0.14); g.fillRect(P.box.x0 + P.box.w * 0.43, P.box.y0, P.box.w * 0.14, P.box.h); }, ribbon, { lip: 0.8, depth: 0.7 });
      },
    },
  });
}
const stack1 = paperGift(1.5, 1.2, 1.5, C.red, C.goldLit, 811);
const stack2 = paperGift(1.15, 1.7, 1.15, C.ice, C.red, 812);
const stack3 = paperGift(0.95, 0.95, 0.95, C.plum, C.goldLit, 813);
for (const [g, x, z] of [[stack1, 6.6, 15.2], [stack2, 8.0, 14.2], [stack3, 7.1, 15.0]]) {
  const h = hinge(g, { at: new THREE.Vector3(x, 0.02, z), yaw: -0.35, open: 0, size: 0.4, rest: 0.01 });
  h.order = 6; h.jit = 0; h.size = 0.4;
  H.hinges.push(h); H.scene.add(h.group); h.group.name = 'stack';
}


// a paper lantern resting in the snow at the near left: a warm note in the blurred foreground
const lanternPts = fromDrawing((g) => {
  g.fillStyle = '#000';
  g.beginPath(); g.ellipse(0, 1.15, 0.72, 0.9, 0, 0, TAU); g.fill();
  g.fillRect(-0.36, 1.92, 0.72, 0.16); g.fillRect(-0.3, 2.02, 0.6, 0.1);
  g.fillRect(-0.42, 0.2, 0.84, 0.16);
  g.fillRect(-0.05, 0.0, 0.1, 0.24);
}, { w: 1.6, h: 2.3, res: 60, name: 'lantern' });
const lanternH = H.popup(lanternPts, (P) => {
  const { box } = P;
  P.fill(C.red); P.felt(0.6);
  P.layer((g) => { g.beginPath(); g.ellipse(0, 1.15, 0.7, 0.88, 0, 0, TAU); g.fill(); }, C.red, { rim: 1, lip: 0.8, depth: 0.9 });
  P.layer((g) => { g.fillRect(-0.38, 1.9, 0.76, 0.16); g.fillRect(-0.44, 0.2, 0.88, 0.16); }, C.gold, { rim: 1, lip: 0.8, depth: 0.7 });
  P.layer((g) => { g.beginPath(); g.ellipse(0, 1.14, 0.44, 0.62, 0, 0, TAU); g.fill(); }, '#f8d79a', { rim: 1, lip: 0.9, depth: 0.7 });
  P.glow((g) => { g.beginPath(); g.ellipse(0, 1.14, 0.44, 0.62, 0, 0, TAU); g.fill(); });
  P.draw((g) => {
    g.strokeStyle = 'rgba(140,40,30,0.5)'; g.lineWidth = 0.05;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.22, 0.4); g.quadraticCurveTo(i * 0.26, 1.15, i * 0.22, 1.9); g.stroke(); }
    g.fillStyle = '#f8e6b8'; g.beginPath(); g.ellipse(0, 0.98, 0.1, 0.2, 0, 0, TAU); g.fill();
  });
  P.innerShade('#5a1a14', { alpha: 0.26, blurPx: 9 });
}, { x: -5.4, z: 16.4, yaw: 0.35, cross: false, scale: 1.15 });
H.glowing(lanternH.group);
H.lamp(-5.4, 2.0, 16.0, 2.0, 8);
// a snowman at the card's side
const snowmanPts = fromDrawing((g) => {
  g.fillStyle = '#000';
  g.beginPath(); g.arc(0, 0.9, 0.92, 0, TAU); g.fill();
  g.beginPath(); g.arc(0, 2.2, 0.66, 0, TAU); g.fill();
  g.beginPath(); g.arc(0, 3.0, 0.44, 0, TAU); g.fill();
  g.fillRect(-0.5, 3.28, 1.0, 0.12); g.fillRect(-0.34, 3.36, 0.68, 0.46);
}, { w: 2.2, h: 4.0, res: 46, name: 'site-snowman' });
H.popup(snowmanPts, (P) => {
  const { box } = P;
  P.gradient('#f2f6fb', '#d8e1ee', 0.5); P.felt(0.5);
  P.layer((g) => { g.beginPath(); g.arc(0, 2.2, 0.64, 0, TAU); g.fill(); g.beginPath(); g.arc(0, 3.0, 0.42, 0, TAU); g.fill(); }, '#f4f8fd', { rim: 1, lip: 0.8, depth: 0.9 });
  P.layer((g) => { g.fillRect(-0.34, 3.36, 0.68, 0.48); g.fillRect(-0.52, 3.28, 1.04, 0.1); }, C.slate, { rim: 1, lip: 0.7, depth: 0.8 });
  P.layer((g) => { g.beginPath(); g.moveTo(-0.5, 2.5); g.quadraticCurveTo(0, 2.38, 0.5, 2.5); g.lineTo(0.5, 2.76); g.quadraticCurveTo(0, 2.64, -0.5, 2.76); g.closePath(); g.fill(); g.fillRect(-0.48, 2.0, 0.18, 0.6); }, C.red, { lip: 0.8, depth: 0.7 });
  P.draw((g) => {
    g.fillStyle = '#2b2a33';
    for (const [ex, ey] of [[-0.14, 3.08], [0.14, 3.08]]) { g.beginPath(); g.arc(ex, ey, 0.06, 0, TAU); g.fill(); }
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 2.28 - i * 0.24, 0.05, 0, TAU); g.fill(); }
    g.fillStyle = '#d97a30'; g.beginPath(); g.moveTo(0, 2.92); g.lineTo(0.28, 2.84); g.lineTo(0, 2.76); g.closePath(); g.fill();
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 0.07; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-0.6, 2.3); g.lineTo(-1.3, 2.62); g.moveTo(0.6, 2.3); g.lineTo(1.3, 2.6); g.stroke();
  });
  P.innerShade('#8a93ad', { alpha: 0.22, blurPx: 10 });
}, { x: 9.0, z: -3.4, cross: true, sway: 0.1 });

// a little sled by the near edge, and a signpost
const sledPts = fromDrawing((g) => {
  g.fillStyle = '#000';
  g.beginPath(); g.moveTo(-1.5, 0.1); g.quadraticCurveTo(-1.9, 0.9, -1.2, 1.02); g.lineTo(1.2, 1.02);
  g.lineTo(1.5, 0.72); g.lineTo(1.45, 0.5); g.lineTo(-0.9, 0.5); g.quadraticCurveTo(-1.2, 0.4, -1.1, 0.1); g.closePath(); g.fill();
  g.fillRect(-0.8, 1.0, 1.9, 0.12);
}, { w: 3.6, h: 1.6, res: 50, name: 'sled' });
H.popup(sledPts, (P) => {
  const { box } = P;
  P.gradient('#b86a4a', '#8a4a34', 0.4); P.felt(0.6);
  P.layer((g) => { g.beginPath(); g.moveTo(-1.5, 0.12); g.quadraticCurveTo(-1.9, 0.9, -1.2, 1.02); g.lineTo(1.2, 1.02); g.lineTo(1.5, 0.72); g.lineTo(1.45, 0.5); g.lineTo(-0.9, 0.5); g.quadraticCurveTo(-1.2, 0.4, -1.1, 0.12); g.closePath(); g.fill(); }, C.red, { rim: 1, lip: 0.8, depth: 0.9 });
  P.layer((g) => { g.fillRect(-0.85, 1.0, 1.95, 0.14); g.fillRect(-0.2, 1.12, 0.14, 0.4); }, '#c89a6a', { rim: 1, lip: 0.8, depth: 0.7 });
  P.draw((g) => { g.strokeStyle = 'rgba(60,30,20,0.4)'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(-1.2, 0.6); g.lineTo(1.2, 0.6); g.stroke(); });
  P.innerShade('#4a1e14', { alpha: 0.24, blurPx: 9 });
}, { x: -2.9, z: 14.4, cross: false, yaw: 0.5, sway: 0.05, scale: 1.25 });

// ---------- the world's life: paper snow, chimney smoke ------------------------------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 12, wind: [0.82, 0.57], box: { w: 7.2, d: 8.4, h: 1.1 } });
life.fallers({ count: 64, colors: ['#fdfbf4', '#eef3fa', '#e2e9f4'], cut: 'flake', size: [0.055, 0.11], fall: [0.5, 0.95], sway: 0.5, tumble: 2.2, land: 8 });
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// chimney smoke: each puff is a cut spiral of card, rising slowly from the cottage chimney
life.puffs({ at: [[-10.55, 6.7, -15.1]], perEmitter: 3, life: 5.5, rise: 0.5, drift: 0.26, size: [0.14, 0.28], colors: ['#f2f4f8', '#dfe5ee'] });

// my own hinges (doors, gifts, the star) run on the same fixed clock
H.onStep((t, dt) => {
  for (const h of pops) h.update(dt);
  for (const d of doors) if (!d.open && d.giftHinge.p < 0.02 && d.giftHinge.group.visible) d.giftHinge.group.visible = false;
});

// ---------- opening, closing, the count ------------------------------------------------------------------------------
let opened = 0;
function setDoor(number, on, delay = 0, notifyParent = true) {
  const d = doorByNumber.get(Number(number));
  if (!d || d.open === on) return;
  d.open = on;
  const pan = THREE.MathUtils.clamp((d.cell.x / PAGE.w) * 1.2, -0.9, 0.9);
  if (on) d.giftHinge.group.visible = true;
  d.hinge.onStart = () => H.recordFlap({ size: 0.34, up: on, pan, distance: 0.4 });
  d.hinge.set(on ? 1 : 0, delay);
  d.giftHinge.onStart = () => H.recordFlap({ size: 0.2, up: on, pan, distance: 0.3 });
  d.giftHinge.set(on ? 1 : 0, delay + (on ? 0.34 : 0.0));
  d.mesh.userData.setGlow(on ? 0.18 : 0.42);
  if (notifyParent && window.parent !== window) window.parent.postMessage({ type: 'christmas-advent-door', door: d.n, open: on }, '*');
}
function toggleDoor(number) {
  const d = doorByNumber.get(Number(number));
  if (!d) return;
  setDoor(d.n, !d.open);
  opened = doors.filter((x) => x.open).length;
  if (opened === 10) H.cue(0.9, () => starCard.userData.setGlow(2.6));
  else if (opened < 10) starCard.userData.setGlow(0.55);
}

// pointer: pick a door
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const canvas = H.renderer.domElement;
let downAt = null;
function pick(ev) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  ray.setFromCamera(ndc, H.camera);
  const hit = ray.intersectObjects(doors.map((d) => d.mesh), false)[0];
  return hit ? doors.find((d) => d.mesh === hit.object) : null;
}
// The cards are intentionally thin, hinged paper. At a steep angle a direct
// ray can pass through a visible edge or land in the gap between the card and
// its frame. Keep the 3D ray as the precise path, then fall back to the
// projected screen bounds of each visible door so every visible door remains
// tappable on scaled and narrow viewports.
function pickProjected(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = ev.clientX - rect.left, py = ev.clientY - rect.top;
  const project = (x, y, z) => {
    const point = new THREE.Vector3(x, y, z).project(H.camera);
    return { x: (point.x + 1) * 0.5 * rect.width, y: (1 - point.y) * 0.5 * rect.height };
  };
  const candidates = [];
  for (const door of doors) {
    if (!door.hinge.group.visible || !door.mesh.visible) continue;
    door.mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(door.mesh);
    if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x)) continue;
    const corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(project(x, y, z));
    const minX = Math.min(...corners.map((point) => point.x));
    const maxX = Math.max(...corners.map((point) => point.x));
    const minY = Math.min(...corners.map((point) => point.y));
    const maxY = Math.max(...corners.map((point) => point.y));
    const pad = Math.max(7, Math.min(rect.width, rect.height) * 0.012);
    if (px < minX - pad || px > maxX + pad || py < minY - pad || py > maxY + pad) continue;
    const center = project((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
    const width = Math.max(1, maxX - minX), height = Math.max(1, maxY - minY);
    const dx = (px - center.x) / width, dy = (py - center.y) / height;
    candidates.push({ door, distance: dx * dx + dy * dy });
  }
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0]?.door || null;
}
canvas.addEventListener('pointerdown', (ev) => { downAt = { x: ev.clientX, y: ev.clientY }; });
canvas.addEventListener('pointerup', (ev) => {
  if (!downAt || Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 8) return;
  const d = pick(ev) || pickProjected(ev);
  if (d) toggleDoor(d.n);
});
canvas.addEventListener('pointermove', (ev) => {
  const d = pick(ev);
  canvas.style.cursor = d ? 'pointer' : 'default';
  for (const x of doors) x.mesh.userData.setGlow(x === d ? 0.9 : (x.open ? 0.18 : 0.42));
});

// the hint, gone after the first touch
const hint = document.getElementById('hint');
function fadeHint() { if (hint) { hint.style.opacity = '0'; setTimeout(() => hint.remove(), 1200); } }
canvas.addEventListener('pointerdown', fadeHint, { once: true });
setTimeout(fadeHint, 9000);

// The React activity owns the real claim rules. The paper scene only reports taps
// and accepts the parent window's already-claimed state.
window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'christmas-advent-set-door') return;
  const number = Number(data.door);
  if (!Number.isInteger(number) || number < 1 || number > doors.length) return;
  setDoor(number, Boolean(data.open), 0, false);
});

// ---------- start ---------------------------------------------------------------------------------------------------
H.start();
// the world rises once, in flat-stack order; the star comes up last
H.cue(0.12, () => H.setOpen(true));
H.cue(1.35, () => starH.set(1, 0));

// a deterministic face for captures: ?open=3 opens door 3, ?open=all opens everything
const QS = new URLSearchParams(location.search);
window.__demo = {
  open(n) { toggleDoor(n); },
  openAll(step = 0.12) { doors.forEach((d, i) => setTimeout(() => toggleDoor(d.n), i * step * 1000)); },
  state() { return doors.map((d) => d.open); },
  count() { return doors.filter((d) => d.open).length; },
  debug() { return doors.map((d) => ({ n: d.n, dp: +d.hinge.p.toFixed(3), gp: +d.giftHinge.p.toFixed(3), grx: +d.giftHinge.pivot.rotation.x.toFixed(3), drx: +d.hinge.pivot.rotation.x.toFixed(3) })); },
  debugBox(n) {
    const b = new THREE.Box3(), r = (o) => { b.setFromObject(o); return [b.min.toArray().map((v) => +v.toFixed(2)), b.max.toArray().map((v) => +v.toFixed(2))]; };
    const d = doorByNumber.get(Number(n));
    return { door: r(d.mesh), gift: r(d.giftHinge.group), at: d.hinge.group.position.toArray().map((v) => +v.toFixed(2)), x: d.cell.x, zFar: +d.cell.zFar.toFixed(2) };
  },
  big() {
    const t = H.THREE || THREE, b = new t.Box3(), v = new t.Vector3();
    return H.hinges.map((h, i) => { b.setFromObject(h.group); b.getSize(v); return { i, x: +(h.x ?? 0).toFixed(1), z: +(h.z ?? 0).toFixed(1), sx: +v.x.toFixed(1), sy: +v.y.toFixed(1), sz: +v.z.toFixed(1) }; })
      .filter((o) => o.sx > 9 || o.sz > 9);
  },
  ground(sx, sy) { const p = H.groundAt(sx, sy); return p ? [+p.x.toFixed(1), +p.z.toFixed(1)] : null; },
  show(name, v) { let n = 0; H.scene.traverse((o) => { if (o.name === name) { o.visible = v; n++; } }); return n; },
};
if (QS.get('open') === 'all') doors.forEach((d, i) => H.cue(0.9 + i * 0.11, () => toggleDoor(d.n)));
else if (QS.get('open')) for (const n of QS.get('open').split(',')) H.cue(1.0, () => toggleDoor(Number(n)));
