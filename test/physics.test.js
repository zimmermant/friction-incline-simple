import test from 'node:test';
import assert from 'node:assert/strict';
import { W, MASS, KINETIC_RATIO, FORCE_DP, RAD, normalForce, alongSlope, frictionMax, kineticFriction } from '../src/physics.js';

// The fixed physics of the block on the incline (forces in every state are tested in test/motion.test.js).
test('fixed values: W = 98.1 N for m = 10 kg, mu_k = 0.75 mu, forces printed with 1 decimal', () => {
  assert.equal(W, 98.1); assert.equal(MASS, 10); assert.equal(KINETIC_RATIO, 0.75); assert.equal(FORCE_DP, 1);
  assert.equal(RAD, Math.PI / 180);
});

test('fixed at theta 30 deg and mu 0.40: N = W cos 30, W sin 30 = 49.05 N, f_max = mu N, mu_k N = 0.75 mu N', () => {
  for (const s of [{ t: 0 }, { t: 0, theta: 10, mu: 0.8 }]) {   // a theta or mu in the state is ignored
    assert.ok(Math.abs(normalForce(s) - 98.1 * Math.cos(Math.PI / 6)) < 1e-9);
    assert.ok(Math.abs(alongSlope(s) - 49.05) < 1e-9);
    assert.ok(Math.abs(Math.hypot(normalForce(s), alongSlope(s)) - 98.1) < 1e-9);
    assert.ok(Math.abs(frictionMax(s) - 0.4 * normalForce(s)) < 1e-12);
    assert.ok(Math.abs(kineticFriction(s) - 0.3 * normalForce(s)) < 1e-12);
  }
});
