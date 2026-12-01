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
import { MOTION_START, HOLD_S, S_MIN, S_MAX, motionCheck, motionStep, motionCancelHold } from '../src/motion.js';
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

test('replay at both stops: 1.5 s, then back to the start with T unchanged; a cancelled hold stays', () => {
  assert.equal(HOLD_S, 1.5);
  for (const [t, mode, s, dir] of [[90, 'top', S_MAX, 1], [10, 'bottom', S_MIN, -1]]) {
    let m = motionStep({ t }, { mode, s, v: 0, dir: 0, hold: 0 }, 1.49);
    assert.equal(m.mode, mode);
    m = motionStep({ t }, m, 0.02);
    assert.equal(m.mode, 'slip'); assert.equal(m.dir, dir); near(m.s, MOTION_START.s, 'back at the start'); assert.equal(m.hold, null);
    let c = motionCancelHold({ mode, s, v: 0, dir: 0, hold: 0.5 });
    for (let i = 0; i < 300; i++) c = motionStep({ t }, c, 1 / 60);
    assert.equal(c.mode, mode); assert.equal(c.hold, null);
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

test('hand-in-scene: the fist lies inside the scene (x 0-420, y 0-255) and clear of the C label', () => {
  const b = sceneHand();
  for (const [x, y] of b.fistCorners) assert.ok(x >= 0 && x <= SCENE_GEOM.SCENE_W && y >= 0 && y <= SCENE_GEOM.BASE, `fist corner ${x}, ${y}`);
  const C = SCENE_GEOM.cLabelBox;
  for (const [x, y] of b.samples) assert.ok(!(x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1), `hand point ${x}, ${y} in the C label`);   // the whole image rectangle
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

test('hand-clear-of-block: the hand image (rope stub included) never lies over block B, even against stop C', () => {
  const G = SCENE_GEOM, th = 30 * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th);
  for (const k of ['X0', 'BASE', 'Q_MAX', 'BW', 'BH']) assert.ok(Number.isFinite(G[k]), `SCENE_GEOM.${k}`);
  const b = sceneHand();
  for (const [x, y] of b.samples) {
    const q = (x - G.X0) * c - (y - G.BASE) * sn, h = -(x - G.X0) * sn - (y - G.BASE) * c;   // along and off the slope
    const onBlock = q > G.Q_MAX - G.BW / 2 && q < G.Q_MAX + G.BW / 2 && h > 0 && h < G.BH;
    assert.ok(!onBlock, `hand point ${x.toFixed(1)}, ${y.toFixed(1)} is on the block at stop C (q ${q.toFixed(1)})`);
  }
});
