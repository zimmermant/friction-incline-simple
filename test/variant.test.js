// The simplified variant (spec: ../friction_tutorial/docs/superpowers/specs/2026-12-01-simplified-variants-design.md):
// T is the only input, mu fixed at 0.40 and theta at 30°, no worked calculation, replay at stops C and D, a hand
// pulling the string up the slope.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELDS } from '../src/fields.js';
import { parsePresets, describePresets } from '../src/presets.js';
import { statusView } from '../src/controls.js';
import { MU, THETA_DEG, alongSlope, frictionMax } from '../src/physics.js';
import { MOTION_START, HOLD_S, S_MIN, S_MAX, motionCheck, motionStep } from '../src/motion.js';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { createScene, sceneHand, SCENE_GEOM } from '../src/scene.js';
import { nb } from './nb.js';

installSvgDocument();
const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const html = readFileSync(join(src, 'index.template.html'), 'utf8');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);

test('fixed: mu 0.40 and theta 30°; T is the only input', () => {
  assert.equal(MU, 0.4); assert.equal(THETA_DEG, 30);
  near(alongSlope({ t: 0 }), 49.05, 'W sin 30°'); near(frictionMax({ t: 0 }), 0.4 * 98.1 * Math.cos(Math.PI / 6), 'mu N');
  near(frictionMax({ t: 0, mu: 0.8, theta: 10 }), 33.982837, 'a mu or theta in the state is ignored');
  assert.deepEqual(FIELDS.map(f => f.key), ['t']);
  assert.ok(!html.includes('mu-slider') && !html.includes('theta-slider'));
});

test('no worked calculation, and the example link sets only T', () => {
  assert.ok(!html.includes('id="calc"') && !html.includes('calc-panel'));
  assert.ok(!readFileSync(join(src, '..', 'build.js'), 'utf8').includes("'panel.js'"));
  const m = html.match(/<a id="example-link"[^>]*href="\?([^"]*)"/);
  assert.deepEqual([...new URLSearchParams(m[1].replace(/&amp;/g, '&')).keys()], ['t']);
});

test('slides-both-ways: T 10 N slides down into D, T 90 N up into C; 25 N holds', () => {
  const run = (t) => { let m = motionCheck({ t }, MOTION_START); for (let i = 0; i < 2000 && m.mode === 'slip'; i++) m = motionStep({ t }, m, 1 / 60); return m; };
  assert.equal(run(10).mode, 'bottom'); assert.equal(run(90).mode, 'top'); assert.equal(run(25).mode, 'rest');
  assert.equal(run(10).hold, 0); assert.equal(run(90).hold, 0);
});

test('replay at both stops: 1.5 s, then back to the start with T unchanged', () => {
  assert.equal(HOLD_S, 1.5);
  for (const [t, mode, s, dir] of [[90, 'top', S_MAX, 1], [10, 'bottom', S_MIN, -1]]) {
    let m = motionStep({ t }, { mode, s, v: 0, dir: 0, hold: 0 }, 1.49);
    assert.equal(m.mode, mode);
    m = motionStep({ t }, m, 0.02);
    assert.equal(m.mode, 'slip'); assert.equal(m.dir, dir); near(m.s, MOTION_START.s, 'back at the start'); assert.equal(m.hold, null);
  }
  assert.deepEqual({ ...MOTION_START }, { mode: 'rest', s: 0.8, v: 0, dir: 0, hold: null });
});

test('replay-holds: if T now holds at the start, the block rests there', () => {
  assert.deepEqual(motionStep({ t: 25 }, { mode: 'top', s: S_MAX, v: 0, dir: 0, hold: 1.4 }, 0.2), { ...MOTION_START });
});

test('fixed-note: an old link with mu and theta gets one "Fixed here" note; T still applies', () => {
  const p = parsePresets('?t=50&mu=0.6&theta=20');
  assert.deepEqual(p.values, { t: 50 });
  assert.equal(describePresets(p), nb("From the link: T = 50.0~N. Fixed here: μ = 0.40, θ = 30° (the link's values are not used)."));
});

test('status: replay pending at C or D', () => {
  assert.deepEqual(statusView({ mode: 'top', hold: 0 }), { cls: 'wall', text: 'Hit stop C: replaying' });
  assert.deepEqual(statusView({ mode: 'bottom', hold: 0.2 }), { cls: 'wall', text: 'Hit stop D: replaying' });
  assert.deepEqual(statusView({ mode: 'top', hold: null }), { cls: 'wall', text: 'At rest against stop C' });
});

const cls = (n) => (n.attrs.class || '').split(/\s+/);
test('hand: the overhand grip at the string\'s end, rotated with the slope, decoration, clipped; no blue handle', () => {
  const svg = stubElement('svg'); createScene(svg).render({ t: 25 }, MOTION_START, {});
  const hand = svg.children.find(n => cls(n).includes('hand'));
  assert.ok(hand && cls(hand).includes('vb') && hand.attrs['clip-path']);
  const img = hand.children.find(n => n.tag === 'image');
  assert.equal(img.attrs.href, '{{asset:hand_pull.webp}}');
  assert.match(img.attrs.transform || hand.attrs.transform || '', /rotate\(-30/);
  assert.equal(svg.children.find(n => cls(n).includes('handle')), undefined);
});

const POSITIONS = [S_MIN, 0.5, MOTION_START.s, 1.5, S_MAX];   // block positions along the slope (m), stop D to stop C
test('hand-in-scene: at every block position the fist lies inside the scene (x 0-420, y 0-255) and clear of the C label', () => {
  for (const pos of POSITIONS) {
    const b = sceneHand(pos);
    for (const [x, y] of b.fistCorners) assert.ok(x >= 0 && x <= SCENE_GEOM.SCENE_W && y >= 0 && y <= SCENE_GEOM.BASE, `s ${pos}: fist corner ${x}, ${y}`);
    const C = SCENE_GEOM.cLabelBox;
    for (const [x, y] of b.samples) assert.ok(!(x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1), `s ${pos}: hand point ${x}, ${y} in the C label`);
  }
});

test('hand-moves-with-block: the hand rides at the string\'s end, a fixed string length up the slope from B (Todd)', () => {
  const at = (pos) => { const svg = stubElement('svg'); createScene(svg).render({ t: 90 }, { mode: 'slip', s: pos, v: 0.3, dir: 1, hold: null }, {});
    return svg.children.find(n => cls(n).includes('hand')).children.find(n => n.tag === 'image').attrs.transform; };
  assert.notEqual(at(0.5), at(1.5), 'the hand moved with the block');
  const g = SCENE_GEOM, d = (sceneHand(1.5).corners[0][0] - sceneHand(0.5).corners[0][0]);
  const q = (pos) => g.blockQ(pos);
  assert.ok(Math.abs(d - (q(1.5) - q(0.5)) * Math.cos(Math.PI / 6)) < 0.01, 'it moves as far as B along the slope (slope points are rounded to 3 decimals)');
});
import { fieldShow } from '../src/fields.js';
import { gaugeView } from '../src/controls.js';
test('pin-prints-one-value: T pinned at W sin 30 deg = 49.05 N reads 49.1 N in the readout, the link note and the gauge', () => {
  const t = FIELDS[0];
  assert.equal(fieldShow(t, 49.05), '49.1');
  assert.equal(gaugeView({ t: 49.05 }, MOTION_START).markText, nb('49.1~N'));
  assert.equal(fieldShow(t, 25), '25.0'); assert.equal(fieldShow(t, 0), '0.0');
});

import { presetsPinned } from '../src/presets.js';
test('fixed-note-survives-pin: a pinned T and an old theta in one link: the note still says theta is fixed', () => {
  const p = presetsPinned(parsePresets('?t=49.5&theta=20'), { t: 49.05 });
  assert.ok(describePresets(p).endsWith("Fixed here: θ = 30° (the link's value is not used)."), describePresets(p));
});

test('hand-clear-of-block: the hand image (rope stub included) never lies over block B, at any position', () => {
  const G = SCENE_GEOM, th = 30 * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th);
  for (const k of ['X0', 'BASE', 'BW', 'BH']) assert.ok(Number.isFinite(G[k]), `SCENE_GEOM.${k}`);
  for (const pos of POSITIONS) {
    const qc = G.blockQ(pos);
    for (const [x, y] of sceneHand(pos).samples) {
      const q = (x - G.X0) * c - (y - G.BASE) * sn, h = -(x - G.X0) * sn - (y - G.BASE) * c;   // along and off the slope
      const onBlock = q > qc - G.BW / 2 && q < qc + G.BW / 2 && h > 0 && h < G.BH;
      assert.ok(!onBlock, `s ${pos}: hand point ${x.toFixed(1)}, ${y.toFixed(1)} is on the block (q ${q.toFixed(1)})`);
    }
  }
});
// ---- FBD labels sit by their own arrows (Todd: at T near 60 N f_A appeared right of W) --------------------------------
const LABEL_OF = { T: 'force-T', fA: 'force-f', NA: 'force-N', W: 'force-W', NC: 'force-NC', ND: 'force-ND' };
function segDist(px, py, a) {
  const dx = a.x2 - a.x1, dy = a.y2 - a.y1, L2 = dx * dx + dy * dy;
  const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x1) * dx + (py - a.y1) * dy) / L2));
  return Math.hypot(px - (a.x1 + t * dx), py - (a.y1 + t * dy));
}
test('labels-near-arrows: every FBD label sits within 45 units of its own arrow (T 0-100 N, every state)', () => {
  let n = 0;
  for (let t = 0; t <= 100; t += 2.5) for (const m of [MOTION_START, { mode: 'slip', s: 1, v: 0.3, dir: 1, hold: null }, { mode: 'slip', s: 1, v: -0.3, dir: -1, hold: null },
    { mode: 'top', s: S_MAX, v: 0, dir: 0, hold: 0 }, { mode: 'bottom', s: S_MIN, v: 0, dir: 0, hold: 0 }]) {
    const svg = stubElement('svg'); createScene(svg).render({ t }, m, {});
    for (const tx of svg.children.filter(c => c.tag === 'text' && Number(c.attrs.x) > 440)) {
      const key = tx.textContent + (tx.children[0] ? tx.children[0].textContent : '');
      if (!LABEL_OF[key]) continue;
      const g = svg.children.find(c => cls(c).includes(LABEL_OF[key]));
      const ln = g.children[0], a = { x1: +ln.attrs.x1, y1: +ln.attrs.y1, x2: +ln.attrs.x2, y2: +ln.attrs.y2 };
      const d = segDist(+tx.attrs.x, +tx.attrs.y - 6, a);
      assert.ok(d <= 45, `T ${t} ${m.mode}: ${key} label ${d.toFixed(1)} units from its arrow`);   // worst: a tiny N_C at T 90 N, 43.9
      n++;
    }
  }
  assert.ok(n > 600, `only ${n} labels checked`);
});

import { forces } from '../src/physics.js';
test('stop-C-holding: against stop C with T inside the band the stop pushes with 0 and f = W sin theta - T', () => {
  const F = forces({ t: 70 }, { mode: 'top', s: S_MAX, v: 0, dir: 0, hold: 0.3 });
  assert.equal(F.NC, 0); near(F.f, 49.05 - 70, 'f down the slope, below its limit');
});

test('band-edges-hold: T exactly W sin theta +/- mu N still holds (the limit is static, inclusive)', () => {
  const hi = alongSlope({ t: 0 }) + frictionMax({ t: 0 }), lo = alongSlope({ t: 0 }) - frictionMax({ t: 0 });
  assert.equal(motionCheck({ t: hi }, MOTION_START).mode, 'rest'); assert.equal(motionCheck({ t: lo }, MOTION_START).mode, 'rest');
});

test('hold is pure: stepping a frozen holding state does not change it', () => {
  const h = Object.freeze({ mode: 'top', s: S_MAX, v: 0, dir: 0, hold: 0.2 });
  motionStep({ t: 90 }, h, 0.1);
});
