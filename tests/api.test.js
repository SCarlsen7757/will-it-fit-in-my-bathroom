import assert from 'node:assert/strict';
import { test } from 'vitest';
import { apiFiles } from '../scripts/api.mjs';
import { createFitModel } from '../src/features/fit/model';
import room from './room';

test('all static routes agree with the form and both sets of limits', () => {
  const model = createFitModel(room);
  const files = new Map(apiFiles(room));
  assert.equal(files.size, 50451);
  const guide = files.get('index.json');
  assert.deepEqual(guide.dimensions, { width: [1, 200], height: [1, 250] });
  for (const route of guide.routes) assert.ok(files.has(route.example));

  for (let w = 1; w <= 200; w++) {
    const { maxHeight } = files.get(`width/${w}.json`);
    for (let h = 1; h <= 250; h++) {
      const result = files.get(`fit/${w}/${h}.json`);
      const expected = model.evaluate(String(w), String(h));
      assert.equal(result.status, expected.status);
      assert.equal(result.fits, expected.status !== 'bad');
      assert.equal(result.maxHeight, maxHeight);
      assert.equal(result.fits, h <= maxHeight);
      assert.equal(result.fits, w <= files.get(`height/${h}.json`).maxWidth);
      assert.equal(result.roomDepth, room.depth);
    }
  }
  assert.deepEqual(files.get('fit/55/135.json'), {
    unit: 'cm', width: 55, height: 135, roomDepth: 46,
    fits: true, status: 'good', maxHeight: 138, clearance: 3,
    depthRanges: [{ fromDepth: 1, fits: true, status: 'good', maxHeight: 138 }]
  });
  assert.equal(files.get('fit/55/136.json').status, 'close');
  assert.equal(files.get('fit/55/138.json').status, 'warn');
  assert.equal(files.get('fit/55/139.json').clearance, -1);
  assert.equal(files.get('fit/145/70.json').clearance, null);
  assert.equal(files.get('width/80.json').maxHeight, 122.09);
  assert.equal(files.get('height/135.json').maxWidth, 59.71);
  assert.equal(files.get('height/173.json').maxWidth, 0);
  assert.equal(files.has('fit/55/251.json'), false);

  const changed = apiFiles({ leftHeight: 110, rightHeight: 210, floorWidth: 200, depth: 60 });
  for (const [file, result] of changed) {
    if (file === 'fit/1/200.json') {
      assert.equal(result.roomDepth, 60);
      assert.equal(result.maxHeight, 209.5);
      assert.equal(result.fits, true);
      break;
    }
  }
});

test('a fixture blocking the closet at flush depth limits both dimensions', () => {
  const files = new Map(apiFiles({ ...room, depth: 61, obstacles: [
    { name: 'Toilet', wall: 'right', width: 71, fromBack: 60 }
  ] }));
  assert.equal(files.get('width/80.json').maxHeight, 0);
  assert.equal(files.get('height/70.json').maxWidth, 73.57);
  const result = files.get('fit/80/100.json');
  assert.equal(result.fits, false);
  assert.equal(result.status, 'bad');
  assert.equal(result.clearance, 22.09);
  assert.deepEqual(result.depthRanges, [
    { fromDepth: 1, fits: true, status: 'good', maxHeight: 122.09 },
    { fromDepth: 58, fits: true, status: 'close', maxHeight: 122.09 },
    { fromDepth: 60, fits: true, status: 'warn', maxHeight: 122.09 },
    { fromDepth: 61, fits: false, status: 'bad', maxHeight: 0 }
  ]);
});

test('depth ranges match the form across multiple fixtures and fractional gaps', () => {
  const config = { ...room, obstacles: [
    { name: 'Bin', wall: 'left', offset: 52, width: 10, fromBack: 62.5 },
    { name: 'WC', wall: 'right', width: 71, fromBack: 60 }
  ] };
  const files = new Map(apiFiles(config));
  const model = createFitModel(config);
  for (const d of [1, 57, 58, 59, 60, 61, 62, 63, 500]) {
    const atDepth = path => files.get(path).depthRanges.findLast(r => r.fromDepth <= d);
    for (const w of [50, 52, 53, 73, 74, 145]) {
      const result = atDepth(`fit/${w}/100.json`);
      const expected = model.checkFit(w, 100, d);
      assert.equal(result.status, expected.status);
      assert.equal(result.fits, expected.status !== 'bad');
      assert.equal(result.maxHeight, atDepth(`width/${w}.json`).maxHeight);
      assert.equal(result.fits, 100 <= result.maxHeight);
      assert.equal(result.fits, w <= atDepth('height/100.json').maxWidth);
    }
  }
});
