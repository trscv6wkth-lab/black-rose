import assert from 'node:assert/strict';
import test from 'node:test';
import { createTimeline, petalOpening } from '../src/animation.js';
import { makePetalGeometry, makePetals } from '../src/petals.js';
import { getResolution, getSettings } from '../src/settings.js';

test('default timeline starts dark and completes at exactly 60 active seconds', () => {
  const timeline = createTimeline(60, true, false);
  assert.deepEqual(timeline.sample(), { progress: 0, light: 0, seconds: 0 });
  timeline.tick(59.999);
  assert.ok(timeline.sample().progress < 1);
  timeline.tick(.001);
  assert.deepEqual(timeline.sample(), { progress: 1, light: 1, seconds: 60 });
  timeline.tick(300);
  assert.equal(timeline.sample().progress, 1);
});

test('manual playback, optional looping and the reduced-motion pose', () => {
  const timeline = createTimeline(12, false, true);
  timeline.tick(4);
  assert.equal(timeline.elapsed, 0);
  assert.deepEqual(timeline.sample(true), { progress: 1, light: 1, seconds: 0 });
  timeline.restart();
  timeline.tick(12);
  assert.equal(timeline.sample().progress, 1);
  timeline.tick(4.5);
  assert.equal(timeline.sample().light, .5);
  timeline.tick(1);
  assert.equal(timeline.elapsed, 0);
});

test('petals have distinct trajectories and finish opening within the timeline', () => {
  const petals = makePetals();
  assert.equal(petals.length, 74);
  assert.equal(new Set(petals.map(({ start }) => start)).size, 74);
  for (const petal of petals) {
    assert.equal(petalOpening(petal, 0), 0);
    assert.equal(petalOpening(petal, 1), 1);
  }
  assert.ok(petals.some((petal) => petalOpening(petal, .25) > 0));
  assert.ok(petals.slice(-6).every((petal) => petalOpening(petal, .67) === 0));
});

test('both meshes have finite, closed poses with the same petal indexing', () => {
  const petals = makePetals();
  for (const low of [false, true]) {
    const geometry = makePetalGeometry(petals, low);
    assert.ok(Number.isFinite(geometry.boundingSphere.radius));
    for (const attribute of ['position', 'normal', 'budPosition', 'budNormal']) {
      assert.ok(geometry.getAttribute(attribute).array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every((index) => index < geometry.getAttribute('position').count));
    geometry.dispose();
  }
});

test('query defaults, supported options and landscape and portrait resolution caps', () => {
  assert.deepEqual(getSettings(''), {
    duration: 60, transparent: false, quality: 'auto', interactive: true, autoplay: true, loop: false,
  });
  assert.deepEqual(getSettings('?duration=15&background=transparent&quality=ultra&interactive=false&autoplay=false&loop=true'), {
    duration: 15, transparent: true, quality: 'ultra', interactive: false, autoplay: false, loop: true,
  });
  assert.equal(getSettings('?duration=NaN&quality=test').duration, 60);
  assert.equal(getResolution(1920, 1080, 3), 2);
  assert.equal(getResolution(1080, 1920, 3), 2);
});
